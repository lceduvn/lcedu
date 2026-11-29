import React, { useState, useEffect, useRef } from 'react';
import type { ExamProctoringConfig } from '../types';
import { appendRealtimeProctoringLog } from '../services/firebaseService';
import {
  detectFacesOnVideo,
  classifyAudioSamples,
} from '../services/onDeviceProctoringModels';
import {
  embedEvidenceIdInImage,
  drawVideoBarcode,
} from '../services/proctoringWatermark';
import { saveMediaChunk } from '../services/proctoringMediaStore';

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
    | 'CAMERA_FROZEN';
  detail: string;
  severity: 'low' | 'medium' | 'high';
  evidenceImage?: string;
  evidenceId?: string;
  aiAnalysis?: any;
}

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
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const fullRecorderRef = useRef<MediaRecorder | null>(null);
  const snapshotTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seqRef = useRef<number>(0);
  const visionFramesRef = useRef<number>(0);
  const audioSamplesRef = useRef<number>(0);
  const lastFrameHashRef = useRef<string>('');
  const frozenCountRef = useRef<number>(0);
  const lastNoFaceAlertAtRef = useRef<number>(0);
  const lastSpeakAlertAtRef = useRef<number>(0);
  const currentFacingRef = useRef<'user' | 'environment'>('user');

  // Face tracker consecutive counters for debounce
  const noFaceCountRef = useRef(0);
  const multipleFaceCountRef = useRef(0);
  const lookAwayCountRef = useRef(0);
  const speakingCountRef = useRef(0);

  // Fullscreen exit warning & ban states
  const [fullscreenExitCount, setFullscreenExitCount] = useState(0);
  const [showWarningModal, setShowWarningModal] = useState(false);
  const [warningMessage, setWarningMessage] = useState('');
  const [deviceBlockedReason, setDeviceBlockedReason] = useState<string | null>(null);
  const [deviceRetryKey, setDeviceRetryKey] = useState(0);
  const maxExits = config?.maxFullscreenExits && config.maxFullscreenExits > 0 ? config.maxFullscreenExits : 3;

  // Check if current mode requires proctoring
  const isProctoringActive = Boolean(
    config?.enabled &&
      !isSubmitted &&
      (config.appliedModes === 'both' ||
        (config.appliedModes === 'exam_only' && runnerMode === 'exam') ||
        (config.appliedModes === 'practice_only' && runnerMode === 'practice'))
  );

  const captureViolationSnapshot = (): string | undefined => {
    try {
      const video = videoRef.current;
      if (!video || video.readyState < 2) return undefined;
      const canvas = document.createElement('canvas');
      canvas.width = 320;
      canvas.height = 240;
      const ctx = canvas.getContext('2d');
      if (!ctx) return undefined;
      ctx.drawImage(video, 0, 0, 320, 240);
      return proctoringEvidenceId
        ? embedEvidenceIdInImage(canvas, proctoringEvidenceId)
        : canvas.toDataURL('image/webp', 0.72);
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
    const item: SilentProctoringLogItem = {
      seq: seqRef.current,
      timestamp: new Date().toLocaleTimeString('vi-VN'),
      type,
      detail,
      severity,
      evidenceId: proctoringEvidenceId || undefined,
      evidenceImage: includeSnapshot ? captureViolationSnapshot() : undefined,
      aiAnalysis,
    };
    if (onViolationLog) onViolationLog(item);

    // Đồng bộ tức thời lên hệ thống giáo viên thời gian thực
    if (examId && studentNdid) {
      appendRealtimeProctoringLog(examId, studentNdid, item).catch(() => {});
    }
  };

  // Re-request fullscreen
  const reEnterFullscreen = () => {
    setShowWarningModal(false);
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
    (navigator as any).keyboard?.lock?.(['Escape', 'F11']).catch(() => {});
  };

  // 1. Enforce Fullscreen & Tab Switch Detection with automatic warnings & bans
  useEffect(() => {
    if (!isProctoringActive) return;

    const handleFullscreenChange = () => {
      const active = Boolean(document.fullscreenElement);
      if (!active && !isSubmitted && config?.recordScreenLog) {
        setFullscreenExitCount((prev) => {
          const newCount = prev + 1;
          addLog(
            'SCREEN_FULLSCREEN_EXIT',
            `Thí sinh thoát khỏi chế độ toàn màn hình (Lần ${newCount}/${maxExits}).`,
            'high'
          );

          if (newCount >= maxExits) {
            // Exceeded allowed exits -> Ban exam immediately
            const banDurationMin = config?.fullscreenBanDuration;
            const durationText = banDurationMin === 0
              ? 'VĨNH VIỄN'
              : banDurationMin && banDurationMin > 0
              ? `${banDurationMin} phút`
              : 'vĩnh viễn';

            const reason = `Bạn đã bị ĐÌNH CHỈ THI do thoát toàn màn hình ${newCount}/${maxExits} lần! Thời hạn cấm thi: ${durationText}.`;
            addLog('EXAM_BANNED', reason, 'high');
            if (onAutoSubmitExam) onAutoSubmitExam(reason);
          } else {
            // Show warning modal and force returning to fullscreen
            setWarningMessage(
              `CẢNH BÁO QUY CHẾ THI: Bạn vừa thoát toàn màn hình (Vi phạm lần ${newCount}/${maxExits}). Nếu vi phạm quá ${maxExits} lần, bài làm của bạn sẽ bị hủy và bị CẤM THI lập tức!`
            );
            setShowWarningModal(true);
          }

          return newCount;
        });
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden && !isSubmitted && config?.recordScreenLog) {
        addLog(
          'TAB_SWITCH',
          'Thí sinh đã chuyển sang tab trình duyệt hoặc ứng dụng khác.',
          'high'
        );
        setWarningMessage(
          'CẢNH BÁO QUY CHẾ THI: Hệ thống phát hiện bạn vừa rời khỏi màn hình thi hoặc chuyển sang ứng dụng/tab khác. Hành vi này đã được ghi nhận vào nhật ký giám sát!'
        );
        setShowWarningModal(true);
      }
    };

    const handleWindowBlur = () => {
      if (!isSubmitted && config?.recordScreenLog) {
        addLog(
          'TAB_SWITCH',
          'Cửa sổ thi mất tiêu điểm (chuyển sang ứng dụng khác hoặc mở cửa sổ đè lên).',
          'high'
        );
        setWarningMessage(
          'CẢNH BÁO QUY CHẾ THI: Cửa sổ thi vừa bị mất tiêu điểm do chuyển ứng dụng hoặc có cửa sổ khác đè lên. Vui lòng giữ màn hình thi luôn ở phía trước!'
        );
        setShowWarningModal(true);
      }
    };

    const handleBlockedKeys = (e: KeyboardEvent) => {
      const key = e.key?.toLowerCase();
      const ctrlOrMeta = e.ctrlKey || e.metaKey;
      const isBlocked =
        e.key === 'F12' ||
        e.key === 'F11' ||
        e.key === 'F5' ||
        (e.key === 'Escape' && config?.recordScreenLog) ||
        (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) ||
        (ctrlOrMeta && e.shiftKey && ['i', 'j', 'c', 'k'].includes(key)) ||
        (ctrlOrMeta && ['u', 's', 'p', 't', 'n', 'w', 'r', 'l'].includes(key));

      if (isBlocked) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('keydown', handleBlockedKeys, true);

    // Request fullscreen immediately & lock Escape if supported
    if (config?.recordScreenLog && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
    (navigator as any).keyboard?.lock?.(['Escape', 'F11']).catch(() => {});

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('keydown', handleBlockedKeys, true);
      (navigator as any).keyboard?.unlock?.();
    };
  }, [isProctoringActive, isSubmitted, config?.recordScreenLog, maxExits]);

  // 2. Camera & Microphone Setup (Always on silently, no PIP)
  useEffect(() => {
    if (!isProctoringActive) {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
      }
      return;
    }

    let isMounted = true;

    const initDevices = async () => {
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('Trình duyệt không hỗ trợ Camera/Microphone.');
        }

        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoInput = devices.some((d) => d.kind === 'videoinput');

        if (!videoInput) {
          const msg = 'Thiết bị không có Camera. Không được phép truy cập chế độ kiểm tra!';
          addLog('NO_CAMERA', msg, 'high');
          if (config?.requireCamera && onBlockAccess) {
            onBlockAccess(msg);
          }
          return;
        }

        // Constraints: Keep camera and mic always active without notifications
        const constraints: MediaStreamConstraints = {
          video: { facingMode: currentFacingRef.current },
          audio: Boolean(config?.recordAudio),
        };

        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        if (!isMounted) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        mediaStreamRef.current = stream;
        setDeviceBlockedReason(null);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }

        // Giám sát nếu học sinh tắt cam/mic hoặc rút thiết bị giữa chừng
        stream.getVideoTracks().forEach((track) => {
          track.onended = () => {
            if (!isMounted || isSubmitted) return;
            const msg = 'Camera đã bị tắt hoặc ngắt kết nối trong khi làm bài! Vui lòng bật lại Camera để tiếp tục.';
            addLog('NO_CAMERA', msg, 'high');
            setDeviceBlockedReason(msg);
          };
        });
        if (config?.recordAudio) {
          stream.getAudioTracks().forEach((track) => {
            track.onended = () => {
              if (!isMounted || isSubmitted) return;
              const msg = 'Micro đã bị tắt hoặc ngắt kết nối trong khi làm bài! Vui lòng bật lại Micro để tiếp tục.';
              addLog('NO_CAMERA', msg, 'high');
              setDeviceBlockedReason(msg);
            };
          });
        }

        // Ghi toàn bộ Video + Âm thanh về IndexedDB cục bộ (có nhúng Macro-block Visual Barcode)
        if (examSessionId && typeof MediaRecorder !== 'undefined') {
          try {
            const recCanvas = document.createElement('canvas');
            recCanvas.width = 480;
            recCanvas.height = 360;
            const recCtx = recCanvas.getContext('2d');
            const drawInterval = setInterval(() => {
              if (!isMounted || isSubmitted) {
                clearInterval(drawInterval);
                return;
              }
              if (recCtx && videoRef.current && videoRef.current.readyState >= 2) {
                recCtx.drawImage(videoRef.current, 0, 0, 480, 360);
                if (proctoringEvidenceId) {
                  drawVideoBarcode(recCtx, 480, 360, proctoringEvidenceId);
                }
              }
            }, 200);

            const canvasStream = recCanvas.captureStream(5);
            const combinedTracks = [
              ...canvasStream.getVideoTracks(),
              ...stream.getAudioTracks(),
            ];
            const combinedStream = new MediaStream(combinedTracks);
            const recorder = new MediaRecorder(combinedStream, {
              mimeType: MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
                ? 'video/webm;codecs=vp8,opus'
                : 'video/webm',
            });
            fullRecorderRef.current = recorder;
            recorder.ondataavailable = (e) => {
              if (e.data && e.data.size > 0) {
                saveMediaChunk(examSessionId, e.data).catch(() => {});
              }
            };
            recorder.start(10000);
          } catch {}
        }

        // Phân tích âm thanh thời gian thực (Web Audio API 300-3400Hz + YAMNet)
        if (config?.recordAudio && stream.getAudioTracks().length > 0) {
          try {
            const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
            if (AudioCtx) {
              const audioCtx = new AudioCtx();
              const source = audioCtx.createMediaStreamSource(stream);
              const analyser = audioCtx.createAnalyser();
              analyser.fftSize = 2048;
              source.connect(analyser);
              const timeBuf = new Float32Array(analyser.fftSize);

              const audioWatch = setInterval(() => {
                if (!isMounted || isSubmitted) {
                  clearInterval(audioWatch);
                  audioCtx.close().catch(() => {});
                  return;
                }
                analyser.getFloatTimeDomainData(timeBuf);
                let rms = 0;
                for (let i = 0; i < timeBuf.length; i++) rms += timeBuf[i] * timeBuf[i];
                rms = Math.sqrt(rms / timeBuf.length);
                const db = 20 * Math.log10(Math.max(rms, 1e-6));
                audioSamplesRef.current += 1;

                if (db > baselineDb + 12) {
                  const yamnet = classifyAudioSamples(timeBuf, audioCtx.sampleRate);
                  if (yamnet.isSpeech || db > baselineDb + 18) {
                    speakingCountRef.current += 1;
                    if (speakingCountRef.current >= 4) {
                      const now = Date.now();
                      if (now - lastSpeakAlertAtRef.current > 15000) {
                        lastSpeakAlertAtRef.current = now;
                        addLog(
                          'SPEAKING_DETECTED',
                          `Phát hiện âm thanh/giọng nói bất thường (${Math.round(db)} dB${yamnet.label ? ` • ${yamnet.label}` : ''}).`,
                          'high',
                          { db: Math.round(db), label: yamnet.label, score: yamnet.score },
                          true
                        );
                      }
                      speakingCountRef.current = 0;
                    }
                  }
                } else {
                  speakingCountRef.current = Math.max(0, speakingCountRef.current - 1);
                }
              }, 500);
            }
          } catch {}
        }
      } catch (err: any) {
        const errMsg = err?.message || 'Không có quyền truy cập camera/micro.';
        addLog('NO_CAMERA', errMsg, 'high');
        if (config?.requireCamera || config?.recordAudio) {
          setDeviceBlockedReason(errMsg);
        }
        if (config?.requireCamera && onBlockAccess) {
          onBlockAccess(errMsg);
        }
      }
    };

    initDevices();

    // Kiểm tra định kỳ trạng thái quyền Camera/Micro (phát hiện thu hồi quyền trong cài đặt trình duyệt)
    const deviceWatchTimer = setInterval(async () => {
      if (!isMounted || isSubmitted) return;
      try {
        if (navigator.permissions?.query) {
          if (config?.requireCamera) {
            const camPerm = await navigator.permissions.query({ name: 'camera' as PermissionName });
            if (camPerm.state === 'denied') {
              const msg = 'Quyền truy cập Camera đã bị thu hồi! Bạn không thể tiếp tục làm bài khi tắt Camera.';
              addLog('NO_CAMERA', msg, 'high');
              setDeviceBlockedReason(msg);
              return;
            }
          }
          if (config?.recordAudio) {
            const micPerm = await navigator.permissions.query({ name: 'microphone' as PermissionName });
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
      clearInterval(deviceWatchTimer);
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
      }
    };
  }, [isProctoringActive, config?.requireCamera, config?.recordAudio, deviceRetryKey]);

  // 3. Phân tích hình ảnh On-Device (MediaPipe BlazeFace) + Frame Liveness + Giãn chu kỳ máy yếu
  useEffect(() => {
    if (!isProctoringActive || !config?.requireCamera || isSubmitted) return;

    let cancelled = false;
    let timerId: any = null;
    let currentIntervalMs = 1000;

    const livenessCanvas = document.createElement('canvas');
    livenessCanvas.width = 32;
    livenessCanvas.height = 24;
    const livenessCtx = livenessCanvas.getContext('2d');

    const runVisionLoop = () => {
      if (cancelled || isSubmitted) return;
      const t0 = performance.now();

      if (videoRef.current && videoRef.current.readyState >= 2) {
        visionFramesRef.current += 1;

        // Frame Liveness Check (phát hiện ảnh tĩnh / che camera đen)
        if (livenessCtx) {
          livenessCtx.drawImage(videoRef.current, 0, 0, 32, 24);
          const px = livenessCtx.getImageData(0, 0, 32, 24).data;
          let sum = 0;
          let hash = '';
          for (let i = 0; i < px.length; i += 32) {
            sum += px[i];
            hash += (px[i] >> 4).toString(16);
          }
          if (hash === lastFrameHashRef.current || sum < 200) {
            frozenCountRef.current += 1;
            if (frozenCountRef.current === 6) {
              addLog(
                'CAMERA_FROZEN',
                'Phát hiện hình ảnh camera bị đứng/tĩnh hoặc bị che đen bất thường.',
                'high',
                undefined,
                true
              );
            }
          } else {
            frozenCountRef.current = 0;
            lastFrameHashRef.current = hash;
          }
        }

        const res = detectFacesOnVideo(videoRef.current, performance.now());
        if (res) {
          // A. Rời chỗ / Không có khuôn mặt
          if (res.faceCount === 0) {
            noFaceCountRef.current += 1;
            const now = Date.now();
            if (
              noFaceCountRef.current >= 3 &&
              now - lastNoFaceAlertAtRef.current > 15000
            ) {
              lastNoFaceAlertAtRef.current = now;
              addLog(
                'FACE_NOT_FOUND',
                'Cảnh báo: Thí sinh đã rời khỏi vị trí hoặc không thấy khuôn mặt trước camera.',
                'high',
                res,
                true
              );
              setWarningMessage(
                'CẢNH BÁO GIÁM SÁT: Hệ thống không phát hiện khuôn mặt của bạn trước camera. Vui lòng ngồi đúng vị trí ngay!'
              );
              setShowWarningModal(true);
            }
          } else {
            noFaceCountRef.current = 0;

            // B. Nhiều người (báo cáo ngay lập tức ở lần đầu tiên)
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

            // C. Quay đầu sang bên cạnh (nghiêm ngặt: 2 chu kỳ liên tiếp)
            if (res.headPose === 'left' || res.headPose === 'right') {
              lookAwayCountRef.current += 1;
              if (lookAwayCountRef.current === 2) {
                addLog(
                  'LOOKING_AWAY',
                  `Thí sinh quay đầu sang ${res.headPose === 'left' ? 'bên trái' : 'bên phải'} khỏi màn hình thi.`,
                  'high',
                  res,
                  true
                );
              }
            } else {
              lookAwayCountRef.current = 0;
            }
          }
        }
      }

      const elapsed = performance.now() - t0;
      currentIntervalMs = elapsed > 250 ? 2000 : 1000;
      timerId = setTimeout(runVisionLoop, currentIntervalMs);
    };

    timerId = setTimeout(runVisionLoop, 1000);
    return () => {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
    };
  }, [isProctoringActive, config?.requireCamera, isSubmitted]);

  // 4. Random Snapshots & AI Analysis (Silent, switches front/back cam automatically if available)
  const triggerRandomSnapshot = async () => {
    if (!videoRef.current || !mediaStreamRef.current || isSubmitted) return;

    try {
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const cameraBase64 = canvas.toDataURL('image/jpeg', 0.65);

        addLog(
          'CAMERA_CAPTURE',
          `Ảnh giám sát ngẫu nhiên camera (${currentFacingRef.current}) được ghi lại.`,
          'low'
        );

        // Gửi tới API AI riêng của giáo viên phân tích ngầm
        if (config?.customAiEndpoint && config?.customApiKey) {
          analyzeProctoringFrame(cameraBase64);
        }

        // Tự động luân phiên đổi camera trước/sau cho lần chụp kế tiếp nếu thiết bị có nhiều cam
        try {
          const devices = await navigator.mediaDevices.enumerateDevices();
          const videoInputs = devices.filter((d) => d.kind === 'videoinput');
          if (videoInputs.length > 1) {
            currentFacingRef.current =
              currentFacingRef.current === 'user' ? 'environment' : 'user';
            const newStream = await navigator.mediaDevices.getUserMedia({
              video: { facingMode: currentFacingRef.current },
              audio: false,
            });
            const oldTrack = mediaStreamRef.current?.getVideoTracks()[0];
            const newTrack = newStream.getVideoTracks()[0];
            if (oldTrack && newTrack && mediaStreamRef.current) {
              mediaStreamRef.current.removeTrack(oldTrack);
              oldTrack.stop();
              mediaStreamRef.current.addTrack(newTrack);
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

    const scheduleNextSnapshot = () => {
      // Random interval between 20s and 50s
      const randomDelay = Math.floor(Math.random() * (50000 - 20000 + 1)) + 20000;
      snapshotTimerRef.current = setTimeout(async () => {
        await triggerRandomSnapshot();
        scheduleNextSnapshot();
      }, randomDelay);
    };

    scheduleNextSnapshot();

    return () => {
      if (snapshotTimerRef.current) clearTimeout(snapshotTimerRef.current);
    };
  }, [isProctoringActive, config?.randomSnapshots, isSubmitted]);

  // 5. Send to Teacher's Custom AI for Analysis
  const analyzeProctoringFrame = async (imageBase64: string) => {
    if (!config?.customAiEndpoint || !config?.customApiKey) return;

    try {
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
      });

      if (!res.ok) return;

      const data = await res.json();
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
            parsed
          );
        }
      } catch {
        if (textResponse.toLowerCase().includes('vi phạm') || textResponse.toLowerCase().includes('bất thường')) {
          addLog('CAMERA_CAPTURE', `AI cảnh báo: ${textResponse.slice(0, 100)}...`, 'medium');
        }
      }
    } catch (_) {}
  };

  if (!isProctoringActive) return null;

  return (
    <>
      {/* Hidden video element (không dùng display: none để trình duyệt luôn giải mã frame) */}
      <div
        className="w-px h-px opacity-0 pointer-events-none fixed -bottom-10 -right-10 overflow-hidden"
        aria-hidden="true"
      >
        <video ref={videoRef} autoPlay playsInline muted />
      </div>

      {/* Blocking Modal when Camera/Mic is revoked or turned off */}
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

      {/* Warning Modal when exiting fullscreen */}
      {showWarningModal && (
        <div className="fixed inset-0 z-[100050] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 text-center shadow-2xl border-2 border-rose-500 space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-rose-100 text-rose-600 mx-auto flex items-center justify-center text-3xl font-black shadow-inner">
              ⚠️
            </div>
            <div className="space-y-2">
              <h3 className="text-base font-black text-rose-700 uppercase tracking-wide">
                Cảnh Báo Vi Phạm Toàn Màn Hình
              </h3>
              <p className="text-xs text-slate-700 font-medium leading-relaxed">
                {warningMessage}
              </p>
            </div>
            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-[11px] text-amber-800 font-bold">
              Nhấn nút bên dưới để quay lại chế độ toàn màn hình và tiếp tục làm bài.
            </div>
            <button
              type="button"
              onClick={reEnterFullscreen}
              className="w-full py-3 bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-700 hover:to-red-700 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-rose-600/30 transition-all cursor-pointer"
            >
              Quay lại toàn màn hình ngay
            </button>
          </div>
        </div>
      )}
    </>
  );
};
