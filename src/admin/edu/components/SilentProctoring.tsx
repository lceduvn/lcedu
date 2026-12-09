import React, { useState, useEffect, useRef } from 'react';
import type { ExamProctoringConfig, ProctoringSystemFlags } from '../types';
import {
  appendRealtimeProctoringLog,
  recordExamBanStatus,
  subscribeToStudentProctoringCommand,
  subscribeProctoringSystemFlags,
  DEFAULT_PROCTORING_SYSTEM_FLAGS,
  updateLivePreviewFrame,
} from '../services/firebaseService';
import {
  detectFacesOnVideo,
  detectGazeOnVideo,
  classifyAudioSamples,
  analyzeFrameLiveness,
  analyzeAudioSpectrumAndVad,
  isSuspiciousVirtualDeviceLabel,
} from '../services/onDeviceProctoringModels';
import {
  embedEvidenceIdInImage,
  drawVideoBarcode,
} from '../services/proctoringWatermark';
import {
  pickOptimalRecorderConfig,
  uploadProctoringVideoSegment,
  uploadProctoringSnapshotToServer,
  flushPendingMediaSegments,
  captureLightweightPreviewFrame,
} from '../services/proctoringMediaStore';
import { formatExamDateTimeParts } from '../services/examAccessTelemetry';

interface SilentProctoringProps {
  config?: ExamProctoringConfig;
  runnerMode: 'exam' | 'practice';
  isSubmitted: boolean;
  examId?: string;
  studentNdid?: string;
  proctoringEvidenceId?: string;
  examSessionId?: string;
  baselineDb?: number;
  onViolationLog?: (log: SilentProctoringLogItem) => void;
  onBlockAccess?: (reason: string) => void;
  onAutoSubmitExam?: (banReason: string) => void;
}

export interface SilentProctoringLogItem {
  seq?: number;
  timestamp: string;
  occurredAtMs?: number;
  type:
    | 'SCREEN_FULLSCREEN_EXIT'
    | 'TAB_SWITCH'
    | 'CAMERA_CAPTURE'
    | 'AUDIO_ANALYSIS'
    | 'NO_CAMERA'
    | 'EXAM_BANNED'
    | 'FACE_NOT_FOUND'
    | 'MULTIPLE_FACES'
    | 'LOOKING_AWAY'
    | 'SPEAKING_DETECTED'
    | 'CAMERA_FROZEN'
    | 'DEVTOOLS_OPENED'
    | 'SYSTEM_TAMPER'
    | 'VIRTUAL_CAMERA'
    | 'MULTI_SCREEN'
    | 'MIC_MUTED'
    | 'IP_CHANGED'
    | 'EYE_GAZE_AWAY';
  detail: string;
  severity: 'low' | 'medium' | 'high';
  evidenceImage?: string;
  evidenceImageUrl?: string;
  evidenceId?: string;
  aiAnalysis?: any;
}

const SEGMENT_DURATION_MS = 45_000; // Cắt & tải thẳng từng đoạn 45s nhỏ gọn (~450KB–600KB) về server

export const SilentProctoring: React.FC<SilentProctoringProps> = ({
  config,
  runnerMode,
  isSubmitted,
  examId,
  studentNdid,
  proctoringEvidenceId = '',
  examSessionId = '',
  baselineDb = -55,
  onViolationLog,
  onBlockAccess,
  onAutoSubmitExam,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const videoContainerRef = useRef<HTMLDivElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const fullRecorderRef = useRef<MediaRecorder | null>(null);
  const snapshotTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const aiAbortRef = useRef<AbortController | null>(null);
  const isMountedRef = useRef<boolean>(true);
  const isSubmittedRef = useRef<boolean>(isSubmitted);
  const fullscreenExitCountRef = useRef<number>(0);
  const onViolationLogRef = useRef(onViolationLog);
  const onBlockAccessRef = useRef(onBlockAccess);
  const onAutoSubmitExamRef = useRef(onAutoSubmitExam);

  const seqRef = useRef<number>(0);
  const visionFramesRef = useRef<number>(0);
  const audioSamplesRef = useRef<number>(0);
  const prevLivenessSampleRef = useRef<Uint8Array | null>(null);
  const frozenCountRef = useRef<number>(0);
  const darkCountRef = useRef<number>(0);
  const dynamicBaselineRef = useRef<number>(baselineDb);
  const mutedTickCountRef = useRef<number>(0);
  const segmentIndexRef = useRef<number>(0);
  const segmentHasViolationRef = useRef<boolean>(false);

  const lastNoFaceAlertAtRef = useRef<number>(0);
  const lastSpeakAlertAtRef = useRef<number>(0);
  const lastDevtoolsAlertAtRef = useRef<number>(0);
  const lastMultiScreenAlertAtRef = useRef<number>(0);
  const lastTamperAlertAtRef = useRef<number>(0);
  const lastMutedAlertAtRef = useRef<number>(0);
  const currentFacingRef = useRef<'user' | 'environment'>('user');

  // Face tracker consecutive counters for debounce
  const noFaceCountRef = useRef(0);
  const multipleFaceCountRef = useRef(0);
  const lookAwayCountRef = useRef(0);
  const gazeAwayCountRef = useRef(0);
  const speakingCountRef = useRef(0);
  const systemFlagsRef = useRef<ProctoringSystemFlags>(DEFAULT_PROCTORING_SYSTEM_FLAGS);
  const watchingByTeacherAtRef = useRef<number>(0);

  // Fullscreen exit warning & ban states
  const [, setFullscreenExitCount] = useState(0);
  const [showWarningModal, setShowWarningModal] = useState(false);
  const [warningTitle, setWarningTitle] = useState('Cảnh Báo Vi Phạm Quy Chế Thi');
  const [warningMessage, setWarningMessage] = useState('');
  const [needsFullscreenAction, setNeedsFullscreenAction] = useState(false);
  const [deviceBlockedReason, setDeviceBlockedReason] = useState<string | null>(null);
  const [deviceRetryKey, setDeviceRetryKey] = useState(0);
  const [teacherNotice, setTeacherNotice] = useState<string | null>(null);

  const maxExits =
    config?.maxFullscreenExits && config.maxFullscreenExits > 0 ? config.maxFullscreenExits : 3;

  isSubmittedRef.current = isSubmitted;
  onViolationLogRef.current = onViolationLog;
  onBlockAccessRef.current = onBlockAccess;
  onAutoSubmitExamRef.current = onAutoSubmitExam;

  useEffect(() => {
    dynamicBaselineRef.current = baselineDb;
  }, [baselineDb]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (snapshotTimerRef.current) {
        clearTimeout(snapshotTimerRef.current);
        snapshotTimerRef.current = null;
      }
      if (aiAbortRef.current) {
        aiAbortRef.current.abort();
        aiAbortRef.current = null;
      }
    };
  }, []);

  // Check if current mode requires proctoring
  const isProctoringActive = Boolean(
    config?.enabled &&
      !isSubmitted &&
      (config.appliedModes === 'both' ||
        (config.appliedModes === 'exam_only' && runnerMode === 'exam') ||
        (config.appliedModes === 'practice_only' && runnerMode === 'practice'))
  );

  const captureViolationSnapshot = (): { pngDataUrl: string; thumbDataUrl: string } | undefined => {
    try {
      const video = videoRef.current;
      if (!video || video.readyState < 2) return undefined;

      const canvas = document.createElement('canvas');
      canvas.width = 360;
      canvas.height = 270;
      const ctx = canvas.getContext('2d');
      if (!ctx) return undefined;
      ctx.drawImage(video, 0, 0, 360, 270);

      // Nhúng thủy vân LSB PNG không mất dữ liệu (để giải mã kiểm chứng sau này trên Storage)
      const pngDataUrl = proctoringEvidenceId
        ? embedEvidenceIdInImage(canvas, proctoringEvidenceId)
        : canvas.toDataURL('image/png');

      // Tạo thumbnail WebP siêu nhẹ (~8-12KB) phòng trường hợp chưa có mạng để tải Storage
      let thumbDataUrl = '';
      try {
        thumbDataUrl = canvas.toDataURL('image/webp', 0.55);
      } catch {
        thumbDataUrl = pngDataUrl;
      }

      return { pngDataUrl, thumbDataUrl };
    } catch {
      return undefined;
    }
  };

  const addLog = (
    type: SilentProctoringLogItem['type'],
    detail: string,
    severity: SilentProctoringLogItem['severity'] = 'low',
    aiAnalysis?: any,
    includeSnapshot = false
  ) => {
    seqRef.current += 1;
    const seq = seqRef.current;
    if (severity === 'high') {
      segmentHasViolationRef.current = true;
    }

    const captured = includeSnapshot ? captureViolationSnapshot() : undefined;
    const dt = formatExamDateTimeParts(Date.now());

    const localItem: SilentProctoringLogItem = {
      seq,
      timestamp: dt.examDateTime,
      occurredAtMs: dt.epochMs,
      type,
      detail,
      severity,
      evidenceId: proctoringEvidenceId || undefined,
      evidenceImage: captured?.pngDataUrl,
      aiAnalysis,
    };

    if (onViolationLogRef.current) onViolationLogRef.current(localItem);

    // Đẩy ảnh bằng chứng gốc lên Firebase Storage trước để tránh nhồi Base64 nặng làm tràn Firestore 1MB
    if (examId && studentNdid && systemFlagsRef.current.enableRealtimeLogs) {
      const syncToFirestore = (evidenceImageUrl?: string) => {
        const cloudItem: SilentProctoringLogItem = {
          seq,
          timestamp: localItem.timestamp,
          occurredAtMs: localItem.occurredAtMs,
          type,
          detail,
          severity,
          evidenceId: proctoringEvidenceId || undefined,
          evidenceImageUrl,
          // Chỉ fallback thumbnail WebP siêu nhỏ (<25KB) nếu Storage chưa upload được
          evidenceImage:
            !evidenceImageUrl && captured?.thumbDataUrl && captured.thumbDataUrl.length < 32000
              ? captured.thumbDataUrl
              : undefined,
          aiAnalysis,
        };
        try {
          Promise.resolve(appendRealtimeProctoringLog(examId, studentNdid, cloudItem)).catch(() => {});
        } catch {}
      };

      if (captured?.pngDataUrl && examSessionId) {
        uploadProctoringSnapshotToServer({
          examId,
          studentNdid,
          sessionId: examSessionId,
          seq,
          dataUrl: captured.pngDataUrl,
        })
          .then((uploaded) => {
            syncToFirestore(uploaded?.url);
          })
          .catch(() => {
            syncToFirestore(undefined);
          });
      } else {
        syncToFirestore(undefined);
      }
    }
  };

  const safeRequestFullscreen = () => {
    try {
      const rootEl = document.documentElement;
      if (!document.fullscreenElement && typeof rootEl?.requestFullscreen === 'function') {
        Promise.resolve(rootEl.requestFullscreen()).catch(() => {});
      }
    } catch {}
  };

  const safeLockKeyboard = () => {
    try {
      const kb = (navigator as any)?.keyboard;
      if (typeof kb?.lock === 'function') {
        Promise.resolve(kb.lock(['Escape', 'F11'])).catch(() => {});
      }
    } catch {}
  };

  const safeUnlockKeyboard = () => {
    try {
      (navigator as any)?.keyboard?.unlock?.();
    } catch {}
  };

  const openWarning = (title: string, message: string, requireFullscreenBtn = false) => {
    if (!isMountedRef.current || isSubmittedRef.current) return;
    setWarningTitle(title);
    setWarningMessage(message);
    setNeedsFullscreenAction(requireFullscreenBtn);
    setShowWarningModal(true);
  };

  // Re-request fullscreen
  const reEnterFullscreen = () => {
    setShowWarningModal(false);
    setNeedsFullscreenAction(false);
    safeRequestFullscreen();
    safeLockKeyboard();
  };

  // 0. Lắng nghe cấu hình hạn mức hệ thống từ Owner + Lệnh điều khiển trực tiếp từ Giáo viên
  useEffect(() => {
    let unsubFlags: (() => void) | null = null;
    let active = true;
    subscribeProctoringSystemFlags((flags) => {
      if (active) systemFlagsRef.current = flags;
    }).then((u) => {
      if (active) unsubFlags = u;
      else u();
    });
    return () => {
      active = false;
      if (unsubFlags) unsubFlags();
    };
  }, []);

  useEffect(() => {
    if (!isProctoringActive || !examId || !studentNdid) return;

    let unsub: (() => void) | null = null;
    let active = true;

    subscribeToStudentProctoringCommand(
      examId,
      studentNdid,
      (cmd) => {
        if (!active || !isMountedRef.current || isSubmittedRef.current) return;

        if (cmd.action === 'warn') {
          const msg = cmd.message || 'Giáo viên đang nhắc nhở bạn tập trung làm bài đúng quy chế.';
          setTeacherNotice(msg);
          openWarning('Thông Báo Nhắc Nhở Từ Giáo Viên', msg, Boolean(config?.recordScreenLog && !document.fullscreenElement));
        } else if (cmd.action === 'force_submit') {
          const reason = cmd.message || 'Giáo viên đã thu bài thi trực tiếp từ trung tâm giám sát.';
          addLog('EXAM_BANNED', reason, 'high', undefined, true);
          if (onAutoSubmitExamRef.current) onAutoSubmitExamRef.current(reason);
        } else if (cmd.action === 'ban') {
          const reason = cmd.message || 'Bạn đã bị giáo viên đình chỉ thi do vi phạm quy chế giám sát.';
          recordExamBanStatus(examId, studentNdid, cmd.banDurationMin, reason).catch(() => {});
          addLog('EXAM_BANNED', reason, 'high', undefined, true);
          if (onAutoSubmitExamRef.current) onAutoSubmitExamRef.current(reason);
        }
      },
      (watchingAtMs) => {
        watchingByTeacherAtRef.current = watchingAtMs;
      }
    ).then((u) => {
      if (active) unsub = u;
      else u();
    });

    // Chỉ truyền khung hình camera trực tiếp siêu nhẹ (~6KB) khi có giáo viên đang mở xem
    const livePreviewTimer = setInterval(() => {
      if (!active || !isMountedRef.current || isSubmittedRef.current) return;
      if (!systemFlagsRef.current.enableLiveCameraFeed) return;
      if (Date.now() - watchingByTeacherAtRef.current > 25_000) return;
      const frame = captureLightweightPreviewFrame(videoRef.current);
      if (frame) {
        updateLivePreviewFrame(examId, studentNdid, frame).catch(() => {});
      }
    }, 2500);

    return () => {
      active = false;
      clearInterval(livePreviewTimer);
      if (unsub) unsub();
    };
  }, [isProctoringActive, examId, studentNdid, config?.recordScreenLog]);

  // 1. Enforce Fullscreen, Anti-Tamper, DevTools/Multi-Screen & Tab Switch Detection
  useEffect(() => {
    if (!isProctoringActive) return;

    const antiTamperEnabled = config?.blockDevtoolsAndCopy !== false;

    const checkWindowIntegrity = () => {
      if (!isMountedRef.current || isSubmittedRef.current) return;

      // Phát hiện màn hình mở rộng (hai màn hình) trên trình duyệt hỗ trợ Window Management API
      try {
        if ((window.screen as any)?.isExtended === true) {
          const now = Date.now();
          if (now - lastMultiScreenAlertAtRef.current > 45_000) {
            lastMultiScreenAlertAtRef.current = now;
            addLog(
              'MULTI_SCREEN',
              'Phát hiện thiết bị đang kết nối màn hình phụ mở rộng trong lúc thi.',
              'high',
              undefined,
              true
            );
            openWarning(
              'Cảnh Báo Màn Hình Phụ',
              'Hệ thống phát hiện máy tính đang kết nối thêm màn hình phụ. Vui lòng ngắt màn hình thứ hai để tiếp tục làm bài đúng quy chế.'
            );
          }
        }
      } catch {}

      // Phát hiện DevTools docked trên desktop (hạn chế báo nhầm trên mobile/zoom nhỏ)
      try {
        if (antiTamperEnabled && window.screen?.width >= 900) {
          const widthGap = Math.abs((window.outerWidth || 0) - (window.innerWidth || 0));
          const heightGap = Math.abs((window.outerHeight || 0) - (window.innerHeight || 0));
          const isDocked =
            (widthGap > 180 && window.innerWidth > 320) ||
            (heightGap > 240 && window.innerHeight > 320);

          if (isDocked) {
            const now = Date.now();
            if (now - lastDevtoolsAlertAtRef.current > 20_000) {
              lastDevtoolsAlertAtRef.current = now;
              addLog(
                'DEVTOOLS_OPENED',
                `Phát hiện nghi vấn mở Công cụ phát triển trình duyệt (chênh lệch khung nhìn ${widthGap}×${heightGap}px).`,
                'high',
                undefined,
                true
              );
              openWarning(
                'Cảnh Báo Can Thiệp Trình Duyệt',
                'Vui lòng đóng toàn bộ Công cụ phát triển (DevTools / Inspect) và đưa cửa sổ thi về kích thước tiêu chuẩn ngay.'
              );
            }
          }
        }
      } catch {}
    };

    const handleFullscreenChange = () => {
      const active = Boolean(document.fullscreenElement);
      if (!active && !isSubmittedRef.current && config?.recordScreenLog) {
        const newCount = fullscreenExitCountRef.current + 1;
        fullscreenExitCountRef.current = newCount;
        setFullscreenExitCount(newCount);

        addLog(
          'SCREEN_FULLSCREEN_EXIT',
          `Thí sinh thoát khỏi chế độ toàn màn hình (Lần ${newCount}/${maxExits}).`,
          'high',
          undefined,
          true
        );

        if (newCount >= maxExits) {
          const banDurationMin = config?.fullscreenBanDuration;
          const durationText =
            banDurationMin === 0
              ? 'VĨNH VIỄN'
              : banDurationMin && banDurationMin > 0
              ? `${banDurationMin} phút`
              : 'vĩnh viễn';

          const reason = `Bạn đã bị ĐÌNH CHỈ THI do thoát toàn màn hình ${newCount}/${maxExits} lần! Thời hạn cấm thi: ${durationText}.`;
          if (examId && studentNdid) {
            recordExamBanStatus(examId, studentNdid, banDurationMin, reason).catch(() => {});
          }
          addLog('EXAM_BANNED', reason, 'high', undefined, true);
          if (onAutoSubmitExamRef.current) onAutoSubmitExamRef.current(reason);
        } else {
          openWarning(
            'Cảnh Báo Vi Phạm Toàn Màn Hình',
            `CẢNH BÁO QUY CHẾ THI: Bạn vừa thoát toàn màn hình (Vi phạm lần ${newCount}/${maxExits}). Nếu vi phạm quá ${maxExits} lần, bài làm của bạn sẽ bị hủy và bị CẤM THI lập tức!`,
            true
          );
        }
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden && !isSubmittedRef.current && config?.recordScreenLog) {
        addLog(
          'TAB_SWITCH',
          'Thí sinh đã chuyển sang tab trình duyệt hoặc ứng dụng khác.',
          'high',
          undefined,
          true
        );
        openWarning(
          'Cảnh Báo Rời Màn Hình Thi',
          'CẢNH BÁO QUY CHẾ THI: Hệ thống phát hiện bạn vừa rời khỏi màn hình thi hoặc chuyển sang ứng dụng/tab khác. Hành vi này đã được ghi nhận vào nhật ký giám sát!',
          Boolean(!document.fullscreenElement)
        );
      }
    };

    const handleWindowBlur = () => {
      if (!isSubmittedRef.current && config?.recordScreenLog) {
        addLog(
          'TAB_SWITCH',
          'Cửa sổ thi mất tiêu điểm (chuyển sang ứng dụng khác hoặc mở cửa sổ đè lên).',
          'high'
        );
        openWarning(
          'Cảnh Báo Mất Tiêu Điểm Cửa Sổ Thi',
          'CẢNH BÁO QUY CHẾ THI: Cửa sổ thi vừa bị mất tiêu điểm do chuyển ứng dụng hoặc có cửa sổ khác đè lên. Vui lòng giữ màn hình thi luôn ở phía trước!',
          Boolean(!document.fullscreenElement)
        );
      }
    };

    const handleBlockedKeys = (e: KeyboardEvent) => {
      const key = e.key?.toLowerCase();
      const ctrlOrMeta = e.ctrlKey || e.metaKey;
      const isPrintScreen = e.key === 'PrintScreen';
      const isBlocked =
        isPrintScreen ||
        e.key === 'F12' ||
        e.key === 'F11' ||
        e.key === 'F5' ||
        (e.key === 'Escape' && config?.recordScreenLog) ||
        (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) ||
        (antiTamperEnabled && ctrlOrMeta && e.shiftKey && ['i', 'j', 'c', 'k', 's'].includes(key)) ||
        (antiTamperEnabled && ctrlOrMeta && ['u', 's', 'p', 't', 'n', 'w', 'r', 'l'].includes(key));

      if (isBlocked) {
        e.preventDefault();
        e.stopPropagation();
        if (isPrintScreen || (antiTamperEnabled && (e.key === 'F12' || (ctrlOrMeta && e.shiftKey && ['i', 'j', 'c', 's'].includes(key))))) {
          const now = Date.now();
          if (now - lastDevtoolsAlertAtRef.current > 10_000) {
            lastDevtoolsAlertAtRef.current = now;
            addLog(
              isPrintScreen ? 'SYSTEM_TAMPER' : 'DEVTOOLS_OPENED',
              `Thí sinh nhấn phím tắt bị hạn chế trong phòng thi: ${e.key}.`,
              'high'
            );
          }
        }
      }
    };

    let resizeTimer: ReturnType<typeof setTimeout> | null = null;
    const handleResize = () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(checkWindowIntegrity, 350);
    };

    // Bảo vệ phần tử <video> ẩn khỏi bị xóa/sửa DOM qua DevTools
    let domObserver: MutationObserver | null = null;
    try {
      if (antiTamperEnabled && typeof MutationObserver !== 'undefined' && document.body) {
        domObserver = new MutationObserver(() => {
          if (!isMountedRef.current || isSubmittedRef.current) return;
          if (config?.requireCamera && (!videoRef.current || !document.body.contains(videoRef.current))) {
            const now = Date.now();
            if (now - lastTamperAlertAtRef.current > 15_000) {
              lastTamperAlertAtRef.current = now;
              addLog(
                'SYSTEM_TAMPER',
                'Phát hiện dấu hiệu can thiệp hoặc xóa thành phần camera giám sát trên giao diện.',
                'high'
              );
            }
          }
        });
        domObserver.observe(document.body, { childList: true, subtree: true });
      }
    } catch {}

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('keydown', handleBlockedKeys, true);
    window.addEventListener('resize', handleResize);

    // Request fullscreen immediately & lock Escape if supported
    if (config?.recordScreenLog) {
      safeRequestFullscreen();
    }
    safeLockKeyboard();
    checkWindowIntegrity();

    return () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      if (domObserver) domObserver.disconnect();
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('keydown', handleBlockedKeys, true);
      window.removeEventListener('resize', handleResize);
      safeUnlockKeyboard();
    };
  }, [
    isProctoringActive,
    isSubmitted,
    examId,
    studentNdid,
    config?.recordScreenLog,
    config?.fullscreenBanDuration,
    config?.blockDevtoolsAndCopy,
    config?.requireCamera,
    maxExits,
  ]);

  // 2. Camera, Microphone, Server-Direct Segmented Video & Adaptive Audio VAD Setup
  useEffect(() => {
    if (!isProctoringActive) {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
      }
      return;
    }

    let isMounted = true;
    let drawInterval: ReturnType<typeof setInterval> | null = null;
    let audioWatch: ReturnType<typeof setInterval> | null = null;
    let segmentRotateTimer: ReturnType<typeof setTimeout> | null = null;
    let canvasStream: MediaStream | null = null;
    let localAudioCtx: AudioContext | null = null;
    let isStoppingForCleanup = false;

    const handleOnlineFlush = () => {
      if (examSessionId) {
        flushPendingMediaSegments(examSessionId).catch(() => {});
      }
    };
    window.addEventListener('online', handleOnlineFlush);

    const initDevices = async () => {
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('Trình duyệt không hỗ trợ Camera/Microphone.');
        }

        const devices = await navigator.mediaDevices.enumerateDevices();
        if (!isMounted) return;
        const videoInput = devices.some((d) => d.kind === 'videoinput');

        if (!videoInput) {
          const msg = 'Thiết bị không có Camera. Không được phép truy cập chế độ kiểm tra!';
          addLog('NO_CAMERA', msg, 'high');
          if (config?.requireCamera && onBlockAccessRef.current) {
            onBlockAccessRef.current(msg);
          }
          return;
        }

        const constraints: MediaStreamConstraints = {
          video: { facingMode: currentFacingRef.current },
          audio: Boolean(config?.recordAudio),
        };

        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        if (!isMounted || isSubmittedRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        // Kiểm tra camera/micro ảo (OBS Virtual Camera, Snap Camera, ManyCam...)
        const videoTracks = stream.getVideoTracks();
        const suspiciousCam = videoTracks.find((t) => isSuspiciousVirtualDeviceLabel(t.label));
        if (suspiciousCam) {
          const msg = `Phát hiện thiết bị camera ảo không hợp lệ (${suspiciousCam.label}). Vui lòng chọn camera vật lý thật để làm bài!`;
          addLog('VIRTUAL_CAMERA', msg, 'high');
          stream.getTracks().forEach((t) => t.stop());
          setDeviceBlockedReason(msg);
          if (config?.requireCamera && onBlockAccessRef.current) {
            onBlockAccessRef.current(msg);
          }
          return;
        }

        mediaStreamRef.current = stream;
        setDeviceBlockedReason(null);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          try {
            Promise.resolve(videoRef.current.play?.()).catch(() => {});
          } catch {}
        }

        // Giám sát nếu học sinh tắt cam/mic hoặc rút thiết bị giữa chừng
        videoTracks.forEach((track) => {
          track.onended = () => {
            if (!isMounted || isSubmittedRef.current) return;
            const msg = 'Camera đã bị tắt hoặc ngắt kết nối trong khi làm bài! Vui lòng bật lại Camera để tiếp tục.';
            addLog('NO_CAMERA', msg, 'high');
            setDeviceBlockedReason(msg);
          };
        });
        if (config?.recordAudio) {
          stream.getAudioTracks().forEach((track) => {
            track.onended = () => {
              if (!isMounted || isSubmittedRef.current) return;
              const msg = 'Micro đã bị tắt hoặc ngắt kết nối trong khi làm bài! Vui lòng bật lại Micro để tiếp tục.';
              addLog('NO_CAMERA', msg, 'high');
              setDeviceBlockedReason(msg);
            };
          });
        }

        // Đưa thẳng từng đoạn video WebM nén VP9/Opus dung lượng tối thiểu lên server (không lưu file trên máy HS)
        if (
          examSessionId &&
          examId &&
          studentNdid &&
          config?.streamVideoToServer !== false &&
          typeof MediaRecorder !== 'undefined'
        ) {
          try {
            const recCfg = pickOptimalRecorderConfig(config?.videoQualityPreset || 'balanced');
            const recCanvas = document.createElement('canvas');
            recCanvas.width = recCfg.width;
            recCanvas.height = recCfg.height;
            const recCtx = recCanvas.getContext('2d');
            const drawIntervalMs = Math.max(180, Math.round(1000 / recCfg.fps));

            drawInterval = setInterval(() => {
              if (!isMounted || isSubmittedRef.current) {
                if (drawInterval) {
                  clearInterval(drawInterval);
                  drawInterval = null;
                }
                return;
              }
              if (recCtx && videoRef.current && videoRef.current.readyState >= 2) {
                recCtx.drawImage(videoRef.current, 0, 0, recCfg.width, recCfg.height);
                if (proctoringEvidenceId) {
                  drawVideoBarcode(recCtx, recCfg.width, recCfg.height, proctoringEvidenceId);
                }
              }
            }, drawIntervalMs);

            canvasStream = recCanvas.captureStream(recCfg.fps);
            const combinedTracks = [
              ...canvasStream.getVideoTracks(),
              ...stream.getAudioTracks(),
            ];
            const combinedStream = new MediaStream(combinedTracks);

            const startSegmentRecorder = () => {
              if (!isMounted || isSubmittedRef.current || isStoppingForCleanup) return;
              try {
                const segChunks: Blob[] = [];
                const segIdx = segmentIndexRef.current;
                segmentIndexRef.current += 1;
                const segStartedAt = Date.now();
                const hadViolationAtStart = segmentHasViolationRef.current;
                segmentHasViolationRef.current = false;

                const recorderOptions: MediaRecorderOptions = {
                  mimeType: recCfg.mimeType,
                  videoBitsPerSecond: recCfg.videoBitsPerSecond,
                  audioBitsPerSecond: recCfg.audioBitsPerSecond,
                };

                const recorder = new MediaRecorder(combinedStream, recorderOptions);
                fullRecorderRef.current = recorder;

                recorder.ondataavailable = (e) => {
                  if (e.data && e.data.size > 0) {
                    segChunks.push(e.data);
                  }
                };

                recorder.onstop = () => {
                  const blob = new Blob(segChunks, { type: recCfg.mimeType || 'video/webm' });
                  const elapsedSec = Math.max(1, (Date.now() - segStartedAt) / 1000);
                  const hasViolation = hadViolationAtStart || segmentHasViolationRef.current;

                  if (blob.size > 0 && systemFlagsRef.current.enableVideoUpload) {
                    uploadProctoringVideoSegment({
                      examId,
                      studentNdid,
                      sessionId: examSessionId,
                      index: segIdx,
                      blob,
                      durationSec: elapsedSec,
                      codec: recCfg.codecLabel,
                      hasViolation,
                    }).catch(() => {});
                  }

                  // Xoay vòng đoạn mới liên tục nếu vẫn đang làm bài
                  if (isMounted && !isSubmittedRef.current && !isStoppingForCleanup) {
                    startSegmentRecorder();
                  }
                };

                recorder.start();
                segmentRotateTimer = setTimeout(() => {
                  if (recorder.state === 'recording') {
                    try {
                      recorder.stop();
                    } catch {}
                  }
                }, SEGMENT_DURATION_MS);
              } catch {}
            };

            startSegmentRecorder();
          } catch {}
        }

        // Phân tích âm thanh siêu nhẹ: Spectral VAD 300-3400Hz + EMA Noise Floor -> chỉ gọi YAMNet 16kHz khi thực sự có nghi vấn giọng nói
        if (config?.recordAudio && stream.getAudioTracks().length > 0) {
          try {
            const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
            if (AudioCtx) {
              const audioCtx = new AudioCtx();
              localAudioCtx = audioCtx;
              const source = audioCtx.createMediaStreamSource(stream);
              const analyser = audioCtx.createAnalyser();
              analyser.fftSize = 1024;
              source.connect(analyser);
              const timeBuf = new Float32Array(analyser.fftSize);
              const freqBuf = new Uint8Array(analyser.frequencyBinCount);

              audioWatch = setInterval(() => {
                if (!isMounted || isSubmittedRef.current) {
                  if (audioWatch) {
                    clearInterval(audioWatch);
                    audioWatch = null;
                  }
                  audioCtx.close().catch(() => {});
                  return;
                }
                if (document.hidden || !systemFlagsRef.current.enableAudioAnalysis) return;

                analyser.getFloatTimeDomainData(timeBuf);
                analyser.getByteFrequencyData(freqBuf);
                audioSamplesRef.current += 1;

                const vad = analyzeAudioSpectrumAndVad(
                  timeBuf,
                  freqBuf,
                  audioCtx.sampleRate,
                  dynamicBaselineRef.current
                );
                dynamicBaselineRef.current = vad.updatedBaselineDb;

                // Phát hiện tắt micro cứng (rms === 0 tuyệt đối kéo dài)
                if (vad.isHardMuted) {
                  mutedTickCountRef.current += 1;
                  if (mutedTickCountRef.current >= 16) {
                    const now = Date.now();
                    if (now - lastMutedAlertAtRef.current > 35_000) {
                      lastMutedAlertAtRef.current = now;
                      addLog(
                        'MIC_MUTED',
                        'Micro không thu được tín hiệu âm thanh (có thể bị tắt tiếng phần cứng/hệ thống).',
                        'medium'
                      );
                    }
                    mutedTickCountRef.current = 0;
                  }
                  return;
                }
                mutedTickCountRef.current = 0;

                if (vad.isSpeechCandidate) {
                  const yamnet = classifyAudioSamples(timeBuf, audioCtx.sampleRate);
                  if (yamnet.isSpeech || vad.db > dynamicBaselineRef.current + 20) {
                    speakingCountRef.current += 1;
                    if (speakingCountRef.current >= 3) {
                      const now = Date.now();
                      if (now - lastSpeakAlertAtRef.current > 15_000) {
                        lastSpeakAlertAtRef.current = now;
                        addLog(
                          'SPEAKING_DETECTED',
                          `Phát hiện giọng nói bất thường (${Math.round(vad.db)} dB • tỷ lệ dải thoại ${Math.round(vad.speechBandRatio * 100)}%${yamnet.label ? ` • ${yamnet.label}` : ''}).`,
                          'high',
                          {
                            db: Math.round(vad.db),
                            speechBandRatio: vad.speechBandRatio,
                            label: yamnet.label,
                            score: yamnet.score,
                          },
                          true
                        );
                      }
                      speakingCountRef.current = 0;
                    }
                  }
                } else {
                  speakingCountRef.current = Math.max(0, speakingCountRef.current - 1);
                }
              }, 600);
            }
          } catch {}
        }
      } catch (err: any) {
        if (!isMounted) return;
        const errMsg = err?.message || 'Không có quyền truy cập camera/micro.';
        addLog('NO_CAMERA', errMsg, 'high');
        if (config?.requireCamera || config?.recordAudio) {
          setDeviceBlockedReason(errMsg);
        }
        if (config?.requireCamera && onBlockAccessRef.current) {
          onBlockAccessRef.current(errMsg);
        }
      }
    };

    initDevices();

    // Kiểm tra định kỳ trạng thái quyền Camera/Micro (phát hiện thu hồi quyền trong cài đặt trình duyệt)
    const deviceWatchTimer = setInterval(async () => {
      if (!isMounted || isSubmittedRef.current) return;
      try {
        if (navigator.permissions?.query) {
          if (config?.requireCamera) {
            const camPerm = await navigator.permissions.query({ name: 'camera' as PermissionName });
            if (!isMounted || isSubmittedRef.current) return;
            if (camPerm.state === 'denied') {
              const msg = 'Quyền truy cập Camera đã bị thu hồi! Bạn không thể tiếp tục làm bài khi tắt Camera.';
              addLog('NO_CAMERA', msg, 'high');
              setDeviceBlockedReason(msg);
              return;
            }
          }
          if (config?.recordAudio) {
            const micPerm = await navigator.permissions.query({ name: 'microphone' as PermissionName });
            if (!isMounted || isSubmittedRef.current) return;
            if (micPerm.state === 'denied') {
              const msg = 'Quyền truy cập Micro đã bị thu hồi! Bạn không thể tiếp tục làm bài khi tắt Micro.';
              addLog('NO_CAMERA', msg, 'high');
              setDeviceBlockedReason(msg);
              return;
            }
          }
        }
        if (mediaStreamRef.current) {
          if (config?.requireCamera && !mediaStreamRef.current.getVideoTracks().some((t) => t.readyState === 'live')) {
            const msg = 'Camera không còn hoạt động. Vui lòng bật lại Camera để tiếp tục làm bài!';
            setDeviceBlockedReason(msg);
          }
        }
      } catch (_) {}
    }, 2500);

    return () => {
      isMounted = false;
      isStoppingForCleanup = true;
      window.removeEventListener('online', handleOnlineFlush);
      clearInterval(deviceWatchTimer);
      if (segmentRotateTimer) {
        clearTimeout(segmentRotateTimer);
        segmentRotateTimer = null;
      }
      if (drawInterval) {
        clearInterval(drawInterval);
        drawInterval = null;
      }
      if (audioWatch) {
        clearInterval(audioWatch);
        audioWatch = null;
      }
      if (fullRecorderRef.current) {
        try {
          if (fullRecorderRef.current.state !== 'inactive') {
            fullRecorderRef.current.stop();
          }
        } catch {}
        fullRecorderRef.current = null;
      }
      if (canvasStream) {
        canvasStream.getTracks().forEach((t) => t.stop());
        canvasStream = null;
      }
      if (localAudioCtx) {
        localAudioCtx.close().catch(() => {});
        localAudioCtx = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
      }
    };
  }, [
    isProctoringActive,
    config?.requireCamera,
    config?.recordAudio,
    config?.streamVideoToServer,
    config?.videoQualityPreset,
    examSessionId,
    examId,
    studentNdid,
    deviceRetryKey,
  ]);

  // 3. Phân tích hình ảnh On-Device (MediaPipe BlazeFace + Liveness Anti-Spoof + Tiết kiệm CPU máy yếu)
  useEffect(() => {
    if (!isProctoringActive || !config?.requireCamera || isSubmitted) return;

    let cancelled = false;
    let timerId: any = null;
    let currentIntervalMs = 1200;

    const livenessCanvas = document.createElement('canvas');
    livenessCanvas.width = 32;
    livenessCanvas.height = 24;
    let livenessCtx: CanvasRenderingContext2D | null = null;
    try {
      livenessCtx = livenessCanvas.getContext('2d');
    } catch {
      livenessCtx = null;
    }

    const runVisionLoop = () => {
      if (cancelled || isSubmittedRef.current) return;
      const t0 = performance.now();

      try {
        if (!document.hidden && videoRef.current && videoRef.current.readyState >= 2) {
          visionFramesRef.current += 1;

          // Frame Liveness Check (phát hiện che camera tối đen / ảnh in tĩnh / loop giả lập)
          if (livenessCtx) {
            livenessCtx.drawImage(videoRef.current, 0, 0, 32, 24);
            const px = livenessCtx.getImageData(0, 0, 32, 24).data;
            const liveRes = analyzeFrameLiveness(px, prevLivenessSampleRef.current);
            prevLivenessSampleRef.current = liveRes.nextSample;

            if (liveRes.isCoveredOrDark) {
              darkCountRef.current += 1;
              if (darkCountRef.current === 4) {
                addLog(
                  'CAMERA_FROZEN',
                  'Camera bị che tối hoặc không đủ ánh sáng để nhận diện khuôn mặt.',
                  'high',
                  { meanLuma: liveRes.meanLuma, lumaStdDev: liveRes.lumaStdDev },
                  true
                );
              }
            } else {
              darkCountRef.current = 0;
            }

            if (liveRes.isFrozenOrStaticSpoof) {
              frozenCountRef.current += 1;
              if (frozenCountRef.current === 10) {
                addLog(
                  'CAMERA_FROZEN',
                  'Phát hiện hình ảnh camera bị đứng/ảnh tĩnh bất thường (nghi vấn giả lập ảnh/video tĩnh).',
                  'high',
                  { frameDelta: liveRes.frameDelta },
                  true
                );
              }
            } else {
              frozenCountRef.current = 0;
            }
          }

          const res = detectFacesOnVideo(videoRef.current, performance.now());
          if (res) {
            if (res.faceCount === 0) {
              noFaceCountRef.current += 1;
              const now = Date.now();
              if (noFaceCountRef.current >= 3 && now - lastNoFaceAlertAtRef.current > 15_000) {
                lastNoFaceAlertAtRef.current = now;
                addLog(
                  'FACE_NOT_FOUND',
                  'Cảnh báo: Thí sinh đã rời khỏi vị trí hoặc không thấy khuôn mặt trước camera.',
                  'high',
                  res,
                  true
                );
                openWarning(
                  'Cảnh Báo Khuôn Mặt Giám Sát',
                  'CẢNH BÁO GIÁM SÁT: Hệ thống không phát hiện khuôn mặt của bạn trước camera. Vui lòng ngồi đúng vị trí ngay!'
                );
              }
            } else {
              noFaceCountRef.current = 0;

              if (res.highConfidenceFaceCount >= 2) {
                multipleFaceCountRef.current += 1;
                if (multipleFaceCountRef.current === 1) {
                  addLog(
                    'MULTIPLE_FACES',
                    `Phát hiện có ${res.highConfidenceFaceCount} người xuất hiện trong khung hình camera.`,
                    'high',
                    res,
                    true
                  );
                }
              } else {
                multipleFaceCountRef.current = 0;
              }

              if (res.headPose !== 'center' || res.isOffCenter) {
                lookAwayCountRef.current += 1;
                if (lookAwayCountRef.current === 2) {
                  const poseLabel =
                    res.headPose === 'left'
                      ? 'quay đầu sang bên trái'
                      : res.headPose === 'right'
                      ? 'quay đầu sang bên phải'
                      : res.headPose === 'down'
                      ? 'cúi xuống bất thường'
                      : res.headPose === 'up'
                      ? 'ngước ra khỏi màn hình'
                      : 'lệch khỏi vùng quan sát chính diện';
                  addLog(
                    'LOOKING_AWAY',
                    `Thí sinh ${poseLabel} khỏi màn hình thi.`,
                    'high',
                    res,
                    true
                  );
                  openWarning(
                    'Cảnh Báo Quay Người / Rời Mắt',
                    `CẢNH BÁO GIÁM SÁT: Hệ thống phát hiện bạn đang ${poseLabel}. Vui lòng giữ tư thế nhìn thẳng vào màn hình thi!`
                  );
                }
              } else {
                lookAwayCountRef.current = 0;

                // Phân tích ánh mắt (FaceLandmarker blendshapes) khi thí sinh vẫn nhìn thẳng nhưng liếc mắt
                if (systemFlagsRef.current.enableEyeGazeAnalysis) {
                  const gaze = detectGazeOnVideo(videoRef.current, performance.now());
                  if (gaze && gaze !== 'center') {
                    gazeAwayCountRef.current += 1;
                    if (gazeAwayCountRef.current === 3) {
                      const gazeLabel =
                        gaze === 'left'
                          ? 'liếc mắt sang trái'
                          : gaze === 'right'
                          ? 'liếc mắt sang phải'
                          : gaze === 'up'
                          ? 'liếc mắt lên trên'
                          : 'liếc mắt xuống dưới';
                      addLog(
                        'EYE_GAZE_AWAY',
                        `Phát hiện dấu hiệu ${gazeLabel} liên tục khỏi vùng làm bài.`,
                        'high',
                        { gaze },
                        true
                      );
                      openWarning(
                        'Cảnh Báo Ánh Mắt Giám Sát',
                        `CẢNH BÁO GIÁM SÁT: Hệ thống phát hiện ánh mắt của bạn đang ${gazeLabel}. Vui lòng tập trung nhìn vào đề thi trên màn hình!`
                      );
                    }
                  } else {
                    gazeAwayCountRef.current = 0;
                  }
                }
              }
            }
          }
        }
      } catch (visionErr) {
        console.warn('Vision loop warning:', visionErr);
      } finally {
        if (!cancelled && !isSubmittedRef.current) {
          const elapsed = performance.now() - t0;
          currentIntervalMs = elapsed > 140 ? 2400 : 1200;
          timerId = setTimeout(runVisionLoop, currentIntervalMs);
        }
      }
    };

    timerId = setTimeout(runVisionLoop, 1200);
    return () => {
      cancelled = true;
      if (timerId) {
        clearTimeout(timerId);
        timerId = null;
      }
    };
  }, [isProctoringActive, config?.requireCamera, isSubmitted]);

  // 4. Random Snapshots & AI Analysis (nén tối ưu ~20KB trước khi gửi API AI riêng của giáo viên)
  const triggerRandomSnapshot = async (isCancelled?: () => boolean) => {
    if (!isMountedRef.current || !videoRef.current || !mediaStreamRef.current || isSubmittedRef.current || isCancelled?.()) {
      return;
    }

    try {
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = 480;
      canvas.height = 360;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const cameraBase64 = canvas.toDataURL('image/jpeg', 0.6);

        addLog(
          'CAMERA_CAPTURE',
          `Ảnh kiểm tra ngẫu nhiên camera (${currentFacingRef.current}) được ghi nhận.`,
          'low'
        );

        // Chỉ gửi tới API AI riêng của giáo viên (không gọi API chung server LC Edu)
        if (config?.customAiEndpoint && config?.customApiKey) {
          analyzeProctoringFrame(cameraBase64);
        }

        // Tự động luân phiên đổi camera trước/sau nếu có nhiều cam (bỏ qua nếu cam đổi là camera ảo)
        try {
          if (!navigator.mediaDevices?.enumerateDevices) return;
          const devices = await navigator.mediaDevices.enumerateDevices();
          if (!isMountedRef.current || isSubmittedRef.current || isCancelled?.() || !mediaStreamRef.current) return;
          const realVideoInputs = devices.filter(
            (d) => d.kind === 'videoinput' && !isSuspiciousVirtualDeviceLabel(d.label)
          );
          if (realVideoInputs.length > 1) {
            currentFacingRef.current =
              currentFacingRef.current === 'user' ? 'environment' : 'user';
            const newStream = await navigator.mediaDevices.getUserMedia({
              video: { facingMode: currentFacingRef.current },
              audio: false,
            });
            if (!isMountedRef.current || isSubmittedRef.current || isCancelled?.() || !mediaStreamRef.current) {
              newStream.getTracks().forEach((t) => t.stop());
              return;
            }
            const oldTrack = mediaStreamRef.current.getVideoTracks()[0];
            const newTrack = newStream.getVideoTracks()[0];
            if (oldTrack && newTrack && !isSuspiciousVirtualDeviceLabel(newTrack.label)) {
              mediaStreamRef.current.removeTrack(oldTrack);
              oldTrack.stop();
              mediaStreamRef.current.addTrack(newTrack);
            } else {
              newStream.getTracks().forEach((t) => t.stop());
            }
          }
        } catch (_) {}
      }
    } catch (e) {
      console.warn('Snapshot error:', e);
    }
  };

  useEffect(() => {
    if (!isProctoringActive || !config?.randomSnapshots || isSubmitted) return;

    let cancelled = false;

    const scheduleNextSnapshot = () => {
      if (cancelled || isSubmittedRef.current) return;
      if (snapshotTimerRef.current) {
        clearTimeout(snapshotTimerRef.current);
        snapshotTimerRef.current = null;
      }
      // Random interval between 25s and 55s
      const randomDelay = Math.floor(Math.random() * (55000 - 25000 + 1)) + 25000;
      snapshotTimerRef.current = setTimeout(async () => {
        await triggerRandomSnapshot(() => cancelled);
        if (!cancelled && !isSubmittedRef.current) {
          scheduleNextSnapshot();
        }
      }, randomDelay);
    };

    scheduleNextSnapshot();

    return () => {
      cancelled = true;
      if (snapshotTimerRef.current) {
        clearTimeout(snapshotTimerRef.current);
        snapshotTimerRef.current = null;
      }
    };
  }, [isProctoringActive, config?.randomSnapshots, isSubmitted]);

  // 5. Send to Teacher's Custom AI for Analysis
  const analyzeProctoringFrame = async (imageBase64: string) => {
    if (!config?.customAiEndpoint || !config?.customApiKey || !isMountedRef.current || isSubmittedRef.current) return;

    let controller: AbortController | null = null;
    let fetchTimeout: ReturnType<typeof setTimeout> | null = null;

    try {
      if (aiAbortRef.current) {
        aiAbortRef.current.abort();
      }
      controller = new AbortController();
      aiAbortRef.current = controller;
      fetchTimeout = setTimeout(() => controller?.abort(), 15000);

      const endpoint = config.customAiEndpoint.trim();
      const apiKey = config.customApiKey.trim();
      const prompt = config.customAiPrompt || 'Phân tích ảnh giám sát thí sinh.';

      let payload: any = {};
      let headers: any = { 'Content-Type': 'application/json' };

      if (endpoint.includes('googleapis.com')) {
        headers['x-goog-api-key'] = apiKey;
        payload = {
          contents: [
            {
              role: 'user',
              parts: [
                { text: prompt },
                {
                  inlineData: {
                    mimeType: 'image/jpeg',
                    data: imageBase64.replace(/^data:image\/[a-z]+;base64,/, ''),
                  },
                },
              ],
            },
          ],
        };
      } else {
        headers['Authorization'] = `Bearer ${apiKey}`;
        payload = {
          model: config.customAiModel || 'gpt-4o-mini',
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: prompt },
                { type: 'image_url', image_url: { url: imageBase64 } },
              ],
            },
          ],
        };
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (!res.ok || !isMountedRef.current || isSubmittedRef.current) return;

      const data = await res.json();
      if (!isMountedRef.current || isSubmittedRef.current) return;
      const textResponse =
        data?.candidates?.[0]?.content?.parts?.[0]?.text ||
        data?.choices?.[0]?.message?.content ||
        '';

      try {
        const cleanJson = textResponse.replace(/```json/g, '').replace(/```/g, '').trim();
        const parsed = JSON.parse(cleanJson);
        if (parsed.suspicious) {
          addLog(
            'CAMERA_CAPTURE',
            `Dấu hiệu nghi vấn (${parsed.incidentType}): ${parsed.explanation}`,
            parsed.severity?.toLowerCase() || 'high',
            parsed,
            true
          );
        }
      } catch {
        if (textResponse.toLowerCase().includes('vi phạm') || textResponse.toLowerCase().includes('bất thường')) {
          addLog('CAMERA_CAPTURE', `AI cảnh báo: ${textResponse.slice(0, 100)}...`, 'medium');
        }
      }
    } catch (_) {
    } finally {
      if (fetchTimeout) clearTimeout(fetchTimeout);
      if (aiAbortRef.current === controller) {
        aiAbortRef.current = null;
      }
    }
  };

  if (!isProctoringActive) return null;

  return (
    <>
      {/* Hidden video element (không dùng display: none để trình duyệt luôn giải mã frame) */}
      <div
        ref={videoContainerRef}
        className="w-px h-px opacity-0 pointer-events-none fixed -bottom-10 -right-10 overflow-hidden"
        aria-hidden="true"
      >
        <video ref={videoRef} autoPlay playsInline muted />
      </div>

      {/* Nhắc nhở trực tiếp từ giáo viên */}
      {teacherNotice && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[100040] max-w-lg w-[92%] bg-amber-600 text-white px-4 py-3 rounded-2xl shadow-xl border border-amber-400 flex items-center justify-between gap-3">
          <div className="text-xs font-bold leading-snug">
            <span className="uppercase tracking-wide block text-[10px] text-amber-100">
              Nhắc nhở từ giáo viên coi thi
            </span>
            <span>{teacherNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setTeacherNotice(null)}
            className="px-2.5 py-1 bg-white/20 hover:bg-white/30 rounded-lg text-[11px] font-extrabold shrink-0 cursor-pointer"
          >
            Đã hiểu
          </button>
        </div>
      )}

      {/* Blocking Modal when Camera/Mic is revoked or Virtual Cam detected */}
      {deviceBlockedReason && (
        <div className="fixed inset-0 z-[100060] flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 text-center shadow-2xl border-2 border-rose-600 space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-rose-100 text-rose-600 mx-auto flex items-center justify-center text-3xl font-black shadow-inner">
              📷
            </div>
            <div className="space-y-2">
              <h3 className="text-base font-black text-rose-700 uppercase tracking-wide">
                Yêu Cầu Bật Lại Camera / Micro
              </h3>
              <p className="text-xs text-slate-700 font-medium leading-relaxed">
                {deviceBlockedReason}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setDeviceBlockedReason(null);
                setDeviceRetryKey((k) => k + 1);
              }}
              className="w-full py-3 bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-700 hover:to-red-700 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-rose-600/30 transition-all cursor-pointer"
            >
              Kiểm tra lại Camera / Micro
            </button>
          </div>
        </div>
      )}

      {/* Warning Modal when exiting fullscreen / tamper / teacher warning */}
      {showWarningModal && (
        <div className="fixed inset-0 z-[100050] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 text-center shadow-2xl border-2 border-rose-500 space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-rose-100 text-rose-600 mx-auto flex items-center justify-center text-3xl font-black shadow-inner">
              ⚠️
            </div>
            <div className="space-y-2">
              <h3 className="text-base font-black text-rose-700 uppercase tracking-wide">
                {warningTitle}
              </h3>
              <p className="text-xs text-slate-700 font-medium leading-relaxed">
                {warningMessage}
              </p>
            </div>
            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-[11px] text-amber-800 font-bold">
              {needsFullscreenAction
                ? 'Nhấn nút bên dưới để quay lại chế độ toàn màn hình và tiếp tục làm bài.'
                : 'Hệ thống đã ghi nhận cảnh báo này vào nhật ký giám sát. Vui lòng tiếp tục làm bài nghiêm túc.'}
            </div>
            <button
              type="button"
              onClick={reEnterFullscreen}
              className="w-full py-3 bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-700 hover:to-red-700 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-rose-600/30 transition-all cursor-pointer"
            >
              {needsFullscreenAction ? 'Quay lại toàn màn hình ngay' : 'Đã hiểu và tiếp tục làm bài'}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
