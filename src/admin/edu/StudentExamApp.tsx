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
  submitStudentExam,
  logExamActionRealtime,
} from './services/firebaseService';
import { resolveExamStructure, type QuizRecord, type AdminUser, type ToastMessage, type StudentSubmissionRecord } from './types';
import { parseExamAny } from './engines';
import { findStaticExamByPathOrId, fetchStaticQuizData } from './services/staticExamService';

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
      if (record.isHidden) {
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

      // Check maxAttempts limit if user is logged in
      const qProctoring = record.proctoring || record.quizData?.proctoring || record.quizData?.config?.proctoring;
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
          onStartExam={(mode, sampling, variantCode) => {
            setRunnerMode(mode);
            setSamplingMode(sampling);
            if (variantCode) setSelectedVariantCode(variantCode);
            // Tạo ID phiên thi mới mỗi lần bắt đầu làm bài
            const newSessionId = `ses_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
            setExamSessionId(newSessionId);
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
      </div>
    );
  }

  // Active Runner view
  const studentNdidForLog = (user || getLocalAuthUser())?.ndid || 'anonymous';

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
                runnerMode: subData.runnerMode,
                testSamplingMode: subData.testSamplingMode,
                examSessionId,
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
