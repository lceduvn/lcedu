import React, { useState, useEffect, useMemo } from 'react';
import { ArrowLeft, AlertCircle, Lock, RefreshCw, KeyRound, LogIn } from 'lucide-react';
import { ExamReader } from './components/ExamReader';
import { ExamStartScreen } from './components/ExamStartScreen';
import { ExamCodeInputScreen } from './components/ExamCodeInputScreen';
import { Toast } from './components/Toast';
import { loadExamPrefs, examFontSizeClass, examThemeBg, type ExamPersonalization } from './services/examPersonalization';
import {
  listenToAdminAuth,
  fetchQuizById,
  canUserViewQuiz,
  canUserTakeQuiz,
  canUserSeeQuizInList,
  getStudentAttemptCount,
  checkExamBanStatus,
  fetchProgressMediaSegments,
  submitStudentExam,
  logExamActionRealtime,
} from './services/firebaseService';
import { resolveExamStructure, type QuizRecord, type AdminUser, type ToastMessage, type StudentSubmissionRecord } from './types';
import { parseExamAny } from './engines';
import { findStaticExamByPathOrId, fetchStaticQuizData } from './services/staticExamService';
import { generateProctoringEvidenceId } from './services/proctoringWatermark';
import { preloadProctoringModels } from './services/onDeviceProctoringModels';
import { resolveClientAccessTelemetry, formatExamDateTimeParts } from './services/examAccessTelemetry';

function getLocalAuthUser(): AdminUser | null {
  try {
    const raw = localStorage.getItem('nd_user') || localStorage.getItem('lc_user');
    if (raw) return JSON.parse(raw);
    if ((window as any).NDAccounts) return (window as any).NDAccounts.getActiveAccount();
    if ((window as any).LCAccounts) return (window as any).LCAccounts.getActiveAccount();
  } catch (_) {}
  return null;
}

export const StudentExamApp: React.FC = () => {
  const [user, setUser] = useState<AdminUser | null>(() => getLocalAuthUser());
  const [authLoading, setAuthLoading] = useState(() => !getLocalAuthUser());
  const [examId, setExamId] = useState<string>('');
  const [quiz, setQuiz] = useState<QuizRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Step state: 'input-code' | 'start-screen' | 'running'
  const [appStep, setAppStep] = useState<'input-code' | 'start-screen' | 'running'>('start-screen');
  const [runnerMode, setRunnerMode] = useState<'practice' | 'exam'>('practice');
  const [samplingMode, setSamplingMode] = useState<'matrix' | 'full'>('matrix');
  const [selectedVariantCode, setSelectedVariantCode] = useState<string>('');
  // ID phiên thi thời gian thực (tạo khi bắt đầu làm bài)
  const [examSessionId, setExamSessionId] = useState<string>('');
  const [proctoringEvidenceId, setProctoringEvidenceId] = useState<string>('');
  const [baselineDb, setBaselineDb] = useState<number>(-55);
  const [pendingProctoringStart, setPendingProctoringStart] = useState<{
    mode: 'practice' | 'exam';
    sampling: 'matrix' | 'full';
    variantCode?: string;
  } | null>(null);
  const [preflightStatus, setPreflightStatus] = useState<'idle' | 'checking' | 'ready' | 'error'>('idle');
  const [preflightDetail, setPreflightDetail] = useState<string>('');
  const [preflightError, setPreflightError] = useState<string>('');
  // Personalization (read-only defaults from localStorage)
  const examPrefs = loadExamPrefs();

  // Derived active exam data (ALWAYS called unconditionally at top level to comply with React Rules of Hooks)
  const qData = quiz?.quizData || (quiz as any) || {};
  const questions = qData.questions || quiz?.questions || [];
  const passages = qData.passages || quiz?.passages || [];
  const matrixDuration =
    quiz?.matrixDuration || qData.matrixDuration || quiz?.duration || qData.duration || 45;
  const fullDuration = quiz?.fullDuration || qData.fullDuration || 90;
  const struct = useMemo(() => {
    if (!quiz) return null;
    return resolveExamStructure(quiz) || resolveExamStructure(qData);
  }, [quiz, qData]);

  const addToast = (text: string, isError = false) => {
    const id = `${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    setToasts((prev) => [...prev, { id, text, type: isError ? 'error' : 'success' }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // 1. Listen to Auth
  useEffect(() => {
    let unsubAuth: (() => void) | null = null;
    listenToAdminAuth((authedUser) => {
      setUser(authedUser || getLocalAuthUser());
      setAuthLoading(false);
    }).then((u) => {
      unsubAuth = u;
    });

    return () => {
      if (unsubAuth) unsubAuth();
    };
  }, []);

  // 2. Parse Exam ID / Path from URL & load exam only after Auth is resolved
  useEffect(() => {
    if (authLoading) return;

    // Nếu trang đã có sẵn dữ liệu đề thi trên window (chế độ nhúng hoặc legacy wrapper)
    if ((window as any).quizData) {
      try {
        const { record } = parseExamAny((window as any).quizData);
        setQuiz(record);
        setExamId(record.id || 'STATIC_EXAM');
        setAppStep('start-screen');
        setLoading(false);
        return;
      } catch (err) {
        console.warn('Lỗi phân tích window.quizData:', err);
      }
    }

    const searchParams = new URLSearchParams(window.location.search);
    let id = searchParams.get('id') || searchParams.get('path') || searchParams.get('src') || '';
    if (!id) {
      const rawSearch = window.location.search.substring(1);
      if (rawSearch && !rawSearch.includes('=')) {
        id = rawSearch.split('&')[0];
      }
    }
    // Hỗ trợ cả định dạng pathname /exam/:id
    if (!id) {
      const pathSeg = window.location.pathname.replace(/^\/edu/, '').replace(/^\/exam\/?/, '').split('/')[0] || '';
      if (pathSeg && pathSeg !== 'index.html') {
        id = pathSeg;
      }
    }

    if (!id) {
      setAppStep('input-code');
      setLoading(false);
      return;
    }

    setExamId(id);
    loadExamData(id, user || getLocalAuthUser());
  }, [authLoading]);

  const loadExamData = async (id: string, currentUser?: AdminUser | null) => {
    setLoading(true);
    setError('');
    const effectiveUser = currentUser !== undefined ? currentUser : (user || getLocalAuthUser());
    try {
      let record: QuizRecord | null = null;

      // 1. Thử tải đề thi từ Firestore
      try {
        record = await fetchQuizById(id);
      } catch (fsErr) {
        console.warn('[StudentExamApp] fetchQuizById error, checking static fallback:', fsErr);
      }

      // 2. Nếu Firestore không có (hoặc id là dạng pathname / slug): Tra cứu qua Static Exam Registry
      if (!record) {
        const staticEntry = findStaticExamByPathOrId(id);
        if (staticEntry) {
          // Thử tìm theo ID chuẩn của registry trên Firestore
          if (staticEntry.id && staticEntry.id.toUpperCase() !== id.toUpperCase()) {
            try {
              record = await fetchQuizById(staticEntry.id);
            } catch (_) {}
          }

          // Nếu Firestore vẫn chưa có: Tải file data.js tĩnh trực tiếp
          if (!record && staticEntry.dataPath) {
            record = await fetchStaticQuizData(staticEntry.dataPath, staticEntry.id);
          }
        }
      }

      // 3. Nếu vẫn chưa có và id có đuôi .js hoặc chứa dấu gạch chéo: Thử nạp data.js trực tiếp
      if (!record && (id.includes('/') || id.endsWith('.js'))) {
        const dataPath = id.endsWith('data.js') ? id : (id.endsWith('/') ? `${id}data.js` : `${id}/data.js`);
        record = await fetchStaticQuizData(dataPath, id.replace(/[^a-zA-Z0-9_-]/g, '_'));
      }

      if (!record) {
        setError(`Không tìm thấy đề thi với mã "${id.toUpperCase()}".`);
        return;
      }

      // Kiểm tra guest mode: nếu đề cho phép làm không cần đăng nhập thì bỏ qua
      const allowGuestExam = Boolean(
        record.allowGuestExam ?? record.quizData?.allowGuestExam ?? record.allowGuest ?? record.quizData?.allowGuest
      );
      if (!effectiveUser && !allowGuestExam) {
        setError('Vui lòng đăng nhập tài khoản LCID để làm bài kiểm tra.');
        return;
      }

      // Check draft status (Bản nháp chưa xuất bản)
      if (record.isDraft || record.status === 'draft' || record.quizData?.isDraft) {
        const isSysAdmin =
          effectiveUser?.adminLevel === 'owner' ||
          effectiveUser?.role === 'admin' ||
          effectiveUser?.adminLevel === 'admin';
        const isCreatorOrCollab = canUserSeeQuizInList(effectiveUser, record, false);
        if (!isSysAdmin && !isCreatorOrCollab) {
          setError('Đề thi này đang ở trạng thái bản nháp và chưa được giáo viên xuất bản.');
          return;
        }
      }

      // Check hidden status (Tạm thời ẩn đề thi)
      const isQuizHidden = Boolean(record.isHidden || record.quizData?.isHidden);
      if (isQuizHidden) {
        const allowTakeWhenHidden = Boolean(
          record.allowTakeWhenHidden ?? record.quizData?.allowTakeWhenHidden
        );
        const isSysAdmin =
          effectiveUser?.adminLevel === 'owner' ||
          effectiveUser?.role === 'admin' ||
          effectiveUser?.adminLevel === 'admin';
        const isCreatorOrCollab = canUserSeeQuizInList(effectiveUser, record, false);

        // Nếu bật tùy chọn "Cho phép làm bài khi đang ẩn", học sinh vẫn được làm bài dù ẩn ở chế độ nào
        if (!allowTakeWhenHidden && !isSysAdmin && !isCreatorOrCollab) {
          setError('Đề thi này hiện đang được tạm ẩn bởi giáo viên/quản trị viên.');
          return;
        }
      }

      // Check view permissions
      if (record.visibility === 'private') {
        const canView = canUserViewQuiz(effectiveUser, record);
        if (!canView) {
          setError('Đề thi này được cài đặt ở chế độ riêng tư bởi người ra đề.');
          return;
        }
      }

      // Check access permission (giới hạn người làm đề theo CodeID)
      const canTake = canUserTakeQuiz(effectiveUser, record);
      if (!canTake) {
        setError('Đề thi này được giới hạn danh sách người làm bài. Tài khoản của bạn không nằm trong danh sách được cấp quyền.');
        return;
      }

      // Check exam ban status & maxAttempts limit if user is logged in
      const qProctoring = record.proctoring || record.quizData?.proctoring || record.quizData?.config?.proctoring;
      const studentIdentityKey = effectiveUser?.ndid || effectiveUser?.lcid || effectiveUser?.codeId;
      if (qProctoring?.enabled && studentIdentityKey) {
        try {
          const banState = await checkExamBanStatus(record.id, studentIdentityKey);
          if (banState.isBanned) {
            const expiryMsg =
              banState.bannedUntilMs && banState.bannedUntilMs > 0
                ? ` (Mở khóa vào lúc ${new Date(banState.bannedUntilMs).toLocaleString('vi-VN')})`
                : ' (Cấm thi vĩnh viễn cho tới khi giáo viên mở khóa)';
            setError(`${banState.reason || 'Bạn đang bị đình chỉ thi ở đề thi này.'}${expiryMsg}`);
            return;
          }
        } catch (_) {}
      }
      if (qProctoring?.maxAttempts && qProctoring.maxAttempts > 0 && effectiveUser?.ndid) {
        try {
          const attempts = await getStudentAttemptCount(record.id, effectiveUser.ndid);
          if (attempts >= qProctoring.maxAttempts) {
            setError(`Bạn đã làm bài thi này ${attempts}/${qProctoring.maxAttempts} lần và đã đạt giới hạn tối đa cho phép của giáo viên.`);
            return;
          }
        } catch (_) {}
      }

      const { record: normalizedRecord } = parseExamAny(record);
      setQuiz(normalizedRecord);
      setAppStep('start-screen');
      setError('');
    } catch (e: any) {
      setError('Lỗi tải dữ liệu đề thi: ' + (e?.message || e));
    } finally {
      setLoading(false);
    }
  };

  // Đồng bộ tiêu đề trang (Document Title) theo quy chuẩn: <Tên bài kiểm tra> | LC Edu (giữ nguyên cách viết hoa, thường)
  useEffect(() => {
    if (quiz) {
      const qData = quiz.quizData || (quiz as any);
      const title = (quiz.title || qData.title || '').trim();
      if (title) {
        document.title = `${title} | LC Edu`;
      } else {
        document.title = 'LC Edu | LC Edu';
      }
    } else {
      document.title = 'LC Edu | LC Edu';
    }
  }, [quiz]);

  // Loading indicator hiện đại với logo LC Edu và vòng xoay loading
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-transparent p-4 font-sans select-none">
        <div className="flex flex-col items-center text-center">
          <div className="relative flex items-center justify-center w-24 h-24 mb-5">
            <div className="absolute inset-0 border-[3px] border-slate-100 border-t-blue-600 border-r-sky-400 rounded-full animate-spin" />
            <img
              src="/assets/images/logo.svg"
              alt="LC Edu"
              className="w-14 h-14 object-contain rounded-full drop-shadow-md"
            />
          </div>
          <h2 className="text-lg font-black text-slate-900 tracking-tight mb-1.5">LC Edu</h2>
          <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
            <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
            <span>Đang nạp đề kiểm tra...</span>
          </div>
        </div>
      </div>
    );
  }

  // Code input view
  if (appStep === 'input-code') {
    return (
      <div className="min-h-screen bg-transparent text-slate-800">
        <Toast toasts={toasts} onDismiss={dismissToast} />
        <ExamCodeInputScreen
          initialError={error}
          onSelectExamId={(newId) => {
            setExamId(newId);
            if (typeof (window as any).navigateTo === 'function') {
              (window as any).navigateTo(`/exam/?id=${encodeURIComponent(newId)}`);
            } else {
              window.history.pushState({}, '', `/exam/?id=${encodeURIComponent(newId)}`);
              loadExamData(newId, user || getLocalAuthUser());
            }
          }}
        />
      </div>
    );
  }

  // Error state view
  if (error || !quiz) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-transparent p-4">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-slate-200 text-center space-y-4 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-500 mx-auto flex items-center justify-center">
            {error.includes('riêng tư') ? (
              <Lock className="w-6 h-6" />
            ) : (
              <AlertCircle className="w-6 h-6" />
            )}
          </div>
          <h2 className="text-lg font-black text-slate-800">Không thể mở phòng thi</h2>
          <p className="text-xs text-slate-500 leading-relaxed">{error}</p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-2">
            {error.includes('đăng nhập') && (
              <button
                type="button"
                onClick={() => {
                  window.dispatchEvent(
                    new CustomEvent('nd-open-auth-modal', { detail: { mode: 'login' } })
                  );
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl transition-all cursor-pointer shadow-xs"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Đăng nhập ngay</span>
              </button>
            )}
            {examId && (
              <button
                type="button"
                onClick={() => loadExamData(examId, user || getLocalAuthUser())}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl transition-all cursor-pointer shadow-xs"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Thử lại</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setError('');
                if (typeof (window as any).navigateTo === 'function') {
                  (window as any).navigateTo('/exam');
                } else {
                  setAppStep('input-code');
                  window.history.pushState({}, '', '/exam');
                }
              }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Nhập mã đề khác</span>
            </button>
          </div>
          <div className="pt-2">
            <a
              href="/exam"
              className="text-xs font-bold text-slate-400 hover:text-blue-600 transition-colors inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Về kho đề thi LC Edu</span>
            </a>
          </div>
        </div>
      </div>
    );
  }

  // Start Screen view
  if (appStep === 'start-screen') {
    return (
      <div className={`h-full w-full overflow-y-auto text-slate-800 relative ${examThemeBg(examPrefs)}`}>
        <Toast toasts={toasts} onDismiss={dismissToast} />

        <ExamStartScreen
          quiz={quiz}
          onStartExam={async (mode, sampling, variantCode) => {
            const qProctoring = quiz.proctoring || qData.proctoring || qData.config?.proctoring;
            const needsProctoring = Boolean(
              qProctoring?.enabled &&
                (qProctoring.appliedModes === 'both' ||
                  (qProctoring.appliedModes === 'exam_only' && mode === 'exam') ||
                  (qProctoring.appliedModes === 'practice_only' && mode === 'practice'))
            );

            if (needsProctoring && (qProctoring?.requireCamera || qProctoring?.recordAudio)) {
              setPendingProctoringStart({ mode, sampling, variantCode });
              setPreflightStatus('checking');
              setPreflightError('');
              setPreflightDetail('Đang xin quyền truy cập Camera / Micro...');
              try {
                const stream = await navigator.mediaDevices.getUserMedia({
                  video: Boolean(qProctoring.requireCamera),
                  audio: Boolean(qProctoring.recordAudio),
                });

                // Hiệu chỉnh nhiễu nền nếu có Micro
                if (qProctoring.recordAudio && stream.getAudioTracks().length > 0) {
                  setPreflightDetail('Đang hiệu chỉnh mức âm thanh nền phòng thi...');
                  try {
                    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
                    if (AudioCtx) {
                      const ctx = new AudioCtx();
                      const src = ctx.createMediaStreamSource(stream);
                      const analyser = ctx.createAnalyser();
                      analyser.fftSize = 512;
                      src.connect(analyser);
                      const data = new Float32Array(analyser.fftSize);
                      let sumDb = 0;
                      for (let i = 0; i < 6; i++) {
                        await new Promise((r) => setTimeout(r, 180));
                        analyser.getFloatTimeDomainData(data);
                        let rms = 0;
                        for (let j = 0; j < data.length; j++) rms += data[j] * data[j];
                        rms = Math.sqrt(rms / data.length);
                        const db = 20 * Math.log10(Math.max(rms, 1e-6));
                        sumDb += db;
                      }
                      setBaselineDb(Math.max(-70, Math.min(-25, sumDb / 6)));
                      await ctx.close().catch(() => {});
                    }
                  } catch {}
                }

                stream.getTracks().forEach((t) => t.stop());

                setPreflightDetail('Đang tải model AI giám sát trực tiếp về máy...');
                const modelRes = await preloadProctoringModels({
                  vision: Boolean(qProctoring.requireCamera),
                  audio: Boolean(qProctoring.recordAudio),
                  retries: 2,
                });
                if (!modelRes.visionReady || !modelRes.audioReady) {
                  throw new Error(modelRes.error || 'Không thể tải model AI giám sát về máy.');
                }

                setPreflightDetail('');
                setPreflightStatus('ready');
              } catch (err: any) {
                setPreflightStatus('error');
                setPreflightDetail('');
                setPreflightError(
                  err?.message || 'Bạn cần cấp quyền Camera / Micro và tải xong model AI để vào phòng thi.'
                );
              }
              return;
            }

            setRunnerMode(mode);
            setSamplingMode(sampling);
            if (variantCode) setSelectedVariantCode(variantCode);
            const newSessionId = `ses_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
            setExamSessionId(newSessionId);
            setProctoringEvidenceId(
              generateProctoringEvidenceId(quiz.id, (user || getLocalAuthUser())?.codeId || (user || getLocalAuthUser())?.uid || 'USER')
            );
            setAppStep('running');
          }}
          onEnterNewCode={() => {
            if (typeof (window as any).navigateTo === 'function') {
              (window as any).navigateTo('/exam');
            } else {
              setAppStep('input-code');
              window.history.pushState({}, '', '/exam');
            }
          }}
        />

        {pendingProctoringStart && (
          <div className="fixed inset-0 z-[100050] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 mx-auto flex items-center justify-center text-2xl font-black">
                🛡️
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-black text-slate-900">
                  Kiểm Tra Thiết Bị Giám Sát Trước Khi Thi
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Phòng thi yêu cầu cấp quyền Camera / Micro trước khi bật chế độ toàn màn hình để tránh bị gián đoạn khi đang làm bài.
                </p>
              </div>

              {preflightStatus === 'checking' && (
                <div className="p-3 rounded-xl bg-blue-50 border border-blue-100 text-xs font-bold text-blue-700">
                  {preflightDetail || 'Đang xin quyền truy cập Camera / Micro... Vui lòng nhấn "Cho phép" trên trình duyệt.'}
                </div>
              )}

              {preflightStatus === 'error' && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                  {preflightError}
                </div>
              )}

              {preflightStatus === 'ready' && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-700">
                  ✓ Đã cấp quyền thiết bị thành công! Nhấn nút bên dưới để vào phòng thi toàn màn hình.
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setPendingProctoringStart(null);
                    setPreflightStatus('idle');
                  }}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold text-xs hover:bg-slate-50 cursor-pointer"
                >
                  Hủy
                </button>
                {preflightStatus === 'error' ? (
                  <button
                    type="button"
                    onClick={async () => {
                      const qProctoring = quiz.proctoring || qData.proctoring || qData.config?.proctoring;
                      setPreflightStatus('checking');
                      setPreflightError('');
                      try {
                        const stream = await navigator.mediaDevices.getUserMedia({
                          video: Boolean(qProctoring?.requireCamera),
                          audio: Boolean(qProctoring?.recordAudio),
                        });
                        stream.getTracks().forEach((t) => t.stop());
                        setPreflightStatus('ready');
                      } catch (err: any) {
                        setPreflightStatus('error');
                        setPreflightError(err?.message || 'Không thể truy cập Camera / Micro.');
                      }
                    }}
                    className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs cursor-pointer"
                  >
                    Thử cấp quyền lại
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={preflightStatus !== 'ready'}
                    onClick={() => {
                      const target = pendingProctoringStart;
                      setPendingProctoringStart(null);
                      setPreflightStatus('idle');
                      try {
                        Promise.resolve(document.documentElement.requestFullscreen?.()).catch(() => {});
                        Promise.resolve((navigator as any).keyboard?.lock?.(['Escape', 'F11'])).catch(() => {});
                      } catch {}
                      setRunnerMode(target.mode);
                      setSamplingMode(target.sampling);
                      if (target.variantCode) setSelectedVariantCode(target.variantCode);
                      const newSessionId = `ses_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
                      setExamSessionId(newSessionId);
                      setProctoringEvidenceId(
                        generateProctoringEvidenceId(quiz.id, (user || getLocalAuthUser())?.codeId || (user || getLocalAuthUser())?.uid || 'USER')
                      );
                      setAppStep('running');
                    }}
                    className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-extrabold text-xs cursor-pointer"
                  >
                    Vào phòng thi ngay
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Active Runner view
  const activeUser = user || getLocalAuthUser();
  const studentNdidForLog = activeUser?.ndid || activeUser?.lcid || activeUser?.codeId || 'anonymous';

  return (
    <div className={`h-full w-full overflow-hidden flex flex-col min-h-0 text-slate-800 ${examThemeBg(examPrefs)}`}>
      <Toast toasts={toasts} onDismiss={dismissToast} />

      <div className={`max-w-7xl w-full mx-auto px-2 sm:px-4 py-3 md:px-8 flex-1 min-h-0 overflow-y-auto ${examFontSizeClass(examPrefs)}`}>
        <ExamReader
          quizTitle={quiz.title || qData.title || 'Đề thi trực tuyến'}
          examId={quiz.id}
          studentNdid={studentNdidForLog}
          allowShuffle={struct?.allowShuffle ?? quiz.allowShuffle ?? qData.allowShuffle ?? true}
          allowReview={struct?.allowReview ?? quiz.allowReview ?? qData.allowReview ?? true}
          allowAiSupport={struct?.allowAiSupport ?? quiz.allowAiSupport ?? qData.allowAiSupport ?? true}
          grade={quiz.grade || quiz.class || qData.grade}
          subject={quiz.subject || qData.subject}
          examType={quiz.examType || qData.examType}
          author={quiz.author || qData.author}
          school={quiz.school || qData.school}
          year={quiz.year || qData.year}
          createdAt={quiz.createdAt || qData.createdAt}
          matrixDuration={matrixDuration}
          fullDuration={fullDuration}
          structure={struct || undefined}
          passages={passages}
          questions={questions}
          proctoring={quiz.proctoring || qData.proctoring || qData.config?.proctoring}
          proctoringEvidenceId={proctoringEvidenceId}
          examSessionId={examSessionId}
          baselineDb={baselineDb}
          isStudentMode={true}
          linkedLessonId={quiz.linkedLessonId || qData.linkedLessonId}
          linkedLessonTitle={quiz.linkedLessonTitle || qData.linkedLessonTitle}
          attachedDocument={quiz.attachedDocument || qData.attachedDocument}
          examDisplayMode={quiz.examDisplayMode || qData.examDisplayMode}
          examVariants={quiz.examVariants || qData.examVariants}
          variantShuffleMode={quiz.variantShuffleMode || qData.variantShuffleMode}
          selectedVariantCode={selectedVariantCode}
          initialSamplingMode={samplingMode}
          initialRunnerMode={runnerMode}
          onBack={() => {
            setAppStep('start-screen');
          }}
          onToast={addToast}
          onExamLog={(event, detail) => {
            if (!quiz?.id || !examSessionId) return;
            logExamActionRealtime(examSessionId, quiz.id, studentNdidForLog, event, detail).catch(() => {});
          }}
          onFinishSubmission={async (subData) => {
            if (!quiz?.id) return;
            try {
              const studentNdid = user?.ndid || 'Thí sinh tự do';
              const studentName = user?.fullname || user?.displayName || user?.ndid || 'Học sinh';
              const cloudSegments = await fetchProgressMediaSegments(quiz.id, studentNdid).catch(() => []);
              const resolvedTel = subData.clientIp
                ? null
                : await resolveClientAccessTelemetry().catch(() => null);
              const submittedDt = formatExamDateTimeParts(Date.now());
              await submitStudentExam({
                examId: quiz.id,
                examTitle: quiz.title || qData.title || 'Đề thi trực tuyến',
                studentNdid,
                studentName,
                studentCodeId: user?.codeId || user?.uid || '',
                score10: parseFloat(subData.final10) || 0,
                achievedPoints: subData.achieved,
                totalPoints: subData.possible,
                correctCount: subData.correct,
                wrongCount: subData.wrong,
                totalQuestions: questions.length,
                timeSpentSecs: subData.timeSpentSecs,
                answers: subData.userAnswers,
                userAnswers: subData.userAnswers,
                proctoringLogs: subData.proctoringLogs,
                proctoringMediaSegments: cloudSegments.length > 0 ? cloudSegments : undefined,
                runnerMode: subData.runnerMode,
                testSamplingMode: subData.testSamplingMode,
                examSessionId,
                proctoringEvidenceId: proctoringEvidenceId || undefined,
                examDate: subData.examDate || submittedDt.examDate,
                startedAtMs: subData.startedAtMs,
                startedAtText: subData.startedAtText,
                submittedAtText: subData.submittedAtText || submittedDt.examDateTime,
                clientIp: subData.clientIp || resolvedTel?.clientIp,
                ipLocation: subData.ipLocation || resolvedTel?.ipLocation,
                ipIsp: subData.ipIsp || resolvedTel?.ipIsp,
                ipTimezone: subData.ipTimezone || resolvedTel?.ipTimezone,
                browserTimezone: subData.browserTimezone || resolvedTel?.browserTimezone,
                timezoneMismatch: subData.timezoneMismatch ?? resolvedTel?.timezoneMismatch,
                deviceSummary: subData.deviceSummary || resolvedTel?.deviceSummary,
                ipHistory: subData.ipHistory,
              });
              addToast('Đã lưu kết quả bài thi thành công vào hệ thống!', false);
            } catch (err: any) {
              console.warn('Lỗi lưu bài thi học sinh:', err);
            }
          }}
        />
      </div>
    </div>
  );
};
