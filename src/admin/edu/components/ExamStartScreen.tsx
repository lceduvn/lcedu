import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  BookOpen,
  Timer,
  Layers,
  ArrowRight,
  ArrowLeft,
  Share2,
  QrCode,
  Copy,
  Check,
  HelpCircle,
  History,
  Trash2,
  X,
  KeyRound,
  Home,
  CheckCircle2,
  GraduationCap,
  ExternalLink,
} from 'lucide-react';
import { resolveExamStructure, type QuizRecord } from '../types';
import { updatePageOpenGraphMeta } from '../../../services/bannerGenerator';

interface ExamStartScreenProps {
  quiz: QuizRecord;
  onStartExam: (mode: 'practice' | 'exam', sampling: 'matrix' | 'full', variantCode?: string) => void;
  onEnterNewCode: () => void;
}

interface QuizHistoryItem {
  date: string;
  title: string;
  score: string;
  correct: string;
  mode: string;
}

export const ExamStartScreen: React.FC<ExamStartScreenProps> = ({
  quiz,
  onStartExam,
  onEnterNewCode,
}) => {
  const [step, setStep] = useState<'start' | 'sampling-select' | 'mode-select'>('start');
  const [selectedSampling, setSelectedSampling] = useState<'matrix' | 'full'>('matrix');
  const [selectedMode, setSelectedMode] = useState<'practice' | 'exam'>('practice');

  // Multi-variant & Display mode
  const qDataRaw = quiz.quizData || (quiz as any) || {};
  const examVariants = quiz.examVariants || qDataRaw.examVariants || [];
  const variantShuffleMode = quiz.variantShuffleMode || qDataRaw.variantShuffleMode || 'fixed_variants';
  const attachedDoc = quiz.attachedDocument || qDataRaw.attachedDocument;
  const examDisplayMode = quiz.examDisplayMode || qDataRaw.examDisplayMode || (attachedDoc ? 'file_only' : 'interactive_only');

  const [selectedVariantCode, setSelectedVariantCode] = useState<string>(() => {
    if (examVariants.length > 0) {
      if (variantShuffleMode === 'fixed_variants') {
        const rand = examVariants[Math.floor(Math.random() * examVariants.length)];
        return rand?.code || examVariants[0].code;
      }
      return examVariants[0].code;
    }
    return '';
  });

  // Modals state
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [historyList, setHistoryList] = useState<QuizHistoryItem[]>([]);

  // Load history from localStorage
  const loadHistory = () => {
    try {
      const raw = localStorage.getItem('quiz_history');
      if (raw) {
        setHistoryList(JSON.parse(raw));
      } else {
        setHistoryList([]);
      }
    } catch {
      setHistoryList([]);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const handleClearHistory = () => {
    try {
      localStorage.removeItem('quiz_history');
      setHistoryList([]);
    } catch (e) {
      console.error(e);
    }
  };

  // Extract quiz metadata
  const qData = quiz.quizData || (quiz as any);
  const examInfo = qData.examInfo || (quiz as any).examInfo || {};
  const author = quiz.author || qData.author || examInfo.author || '';
  let rawSchool = quiz.school || qData.school || examInfo.school || '';
  if (!rawSchool || rawSchool === 'LC Edu') {
    rawSchool = 'LC Edu';
  }
  const school = rawSchool;
  const grade =
    quiz.grade || quiz.class || qData.grade || qData.class || examInfo.grade || examInfo.class || '';
  const subject = quiz.subject || qData.subject || examInfo.subject || '';
  const lesson = quiz.lesson || qData.lesson || examInfo.lesson || '';
  const year = quiz.year || qData.year || examInfo.year || '';
  const department = quiz.department || qData.department || examInfo.department || '';
  const examName = quiz.examName || qData.examName || examInfo.examName || '';
  const attempt = quiz.attempt || qData.attempt || examInfo.attempt || '';

  // Format created date
  let createdDateStr = '';
  const rawCreatedAt = quiz.createdAt || qData.createdAt || quiz.updatedAt || qData.updatedAt;
  if (rawCreatedAt) {
    try {
      if (typeof rawCreatedAt.toDate === 'function') {
        createdDateStr = rawCreatedAt.toDate().toLocaleDateString('vi-VN');
      } else if (rawCreatedAt.seconds) {
        createdDateStr = new Date(rawCreatedAt.seconds * 1000).toLocaleDateString('vi-VN');
      } else {
        const d = new Date(rawCreatedAt);
        if (!isNaN(d.getTime())) {
          createdDateStr = d.toLocaleDateString('vi-VN');
        }
      }
    } catch {
      createdDateStr = '';
    }
  }

  const metaFields = [
    { label: 'Tác giả', value: author, icon: '👤' },
    { label: 'Nơi tạo đề', value: school, icon: '🏫' },
    { label: 'Đơn vị', value: department, icon: '🏛️' },
    { label: 'Kỳ thi', value: examName, icon: '📋' },
    { label: 'Loại đề', value: attempt, icon: '📄' },
    { label: 'Lớp / Khối', value: grade, icon: '🎒' },
    { label: 'Môn học', value: subject, icon: '📚' },
    { label: 'Bài học', value: lesson, icon: '📝' },
    { label: 'Niên khóa', value: year, icon: '📅' },
    { label: 'Ngày tạo đề', value: createdDateStr, icon: '🕒' },
  ].filter((f) => f.value && String(f.value).trim() !== '');

  const questions = qData.questions || quiz.questions || [];
  const struct = resolveExamStructure(quiz) || resolveExamStructure(qData);
  const matrixDuration =
    quiz.matrixDuration || qData.matrixDuration || quiz.duration || qData.duration || 45;
  const fullDuration = quiz.fullDuration || qData.fullDuration || 90;

  const auditScore = quiz.auditScore ?? qData.auditScore;
  const auditRemarks = quiz.auditRemarks ?? qData.auditRemarks;
  const auditSignature = quiz.auditSignature ?? qData.auditSignature;
  const allowedModes = struct?.allowedModes || quiz.allowedModes || qData.allowedModes || 'both';
  const allowedSampling = struct?.allowedSampling || quiz.allowedSampling || qData.allowedSampling || 'both';
  const allowAiInPractice =
    allowedModes !== 'exam' &&
    (struct?.allowAiSupport ?? quiz.allowAiSupport ?? qData.allowAiSupport ?? true) !== false;
  const proctoringConfig = quiz.proctoring || qData.proctoring || qData.config?.proctoring;

  const hasConfiguredCounts = Boolean(
    struct &&
      struct.counts &&
      Object.values(struct.counts).some((v) => Number(v) > 0)
  );

  const matrixCount = hasConfiguredCounts
    ? (Number(struct!.counts.multiple) || 0) +
      (Number(struct!.counts.truefalse) || 0) +
      (Number(struct!.counts.short) || 0) +
      (Number(struct!.counts.matching) || 0) +
      (Number(struct!.counts.cloze) || 0) +
      (Number(struct!.counts.ordering) || 0) +
      (Number(struct!.counts.multiselect) || 0) +
      (Number(struct!.counts.grouping) || 0) +
      (Number(struct!.counts.error_identification) || 0) +
      (Number(struct!.counts.essay) || 0)
    : questions.length;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href).then(() => {
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    });
  };

  // Cập nhật động thẻ Open Graph Meta cho bài thi
  useEffect(() => {
    const examTitle = quiz.title || qData.title || 'Đề kiểm tra trực tuyến';
    const examCode = quiz.code || (quiz as any).id || '';
    const shareUrl = typeof window !== 'undefined' ? window.location.href : 'https://lcedu-vn.web.app/exam';
    updatePageOpenGraphMeta({
      title: `${examTitle} - #${examCode}`,
      description: quiz.description || qData.description || `Đề thi khảo thí trực tuyến môn ${subject || 'học'} trên LC Edu.`,
      url: shareUrl,
    });
  }, [quiz.title, quiz.code, qData.title, qData.description, subject]);

  return (
    <div className="relative min-h-[90vh] flex flex-col justify-center items-center py-6 px-4">
      {/* Background ambient decorative blobs */}
      <div className="absolute top-10 right-10 w-80 h-80 bg-blue-400/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 left-10 w-80 h-80 bg-indigo-400/10 rounded-full blur-3xl pointer-events-none" />

      {/* Main Start Screen */}
      {step === 'start' && (
        <div className="w-full max-w-3xl bg-white/95 backdrop-blur-xl border border-white/80 shadow-2xl shadow-blue-500/10 rounded-3xl p-6 md:p-10 text-center relative overflow-hidden transition-all duration-300">
          {/* Badge */}
          <div className="flex flex-wrap items-center justify-center gap-2 mb-5">
            <div className="inline-flex items-center gap-2 bg-blue-50 px-4 py-1.5 rounded-full border border-blue-100/80 shadow-xs">
              <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
              <span className="text-xs font-black text-blue-600 uppercase tracking-widest">
                LC Edu Exam
              </span>
            </div>

            {examDisplayMode === 'file_only' && (
              <div className="inline-flex items-center gap-1.5 bg-indigo-50 px-3.5 py-1.5 rounded-full border border-indigo-100 text-xs font-bold text-indigo-700 shadow-xs">
                <span>📄 Đề thi bằng tệp + Phiếu trả lời</span>
              </div>
            )}

            {selectedVariantCode && (
              <div className="inline-flex items-center gap-1.5 bg-amber-50 px-3.5 py-1.5 rounded-full border border-amber-200 text-xs font-black text-amber-800 shadow-xs">
                <span>MÃ ĐỀ: {selectedVariantCode}</span>
              </div>
            )}
          </div>

          {/* Chọn Mã Đề Thi nếu giáo viên cho phép học sinh tự chọn */}
          {examVariants.length > 0 && variantShuffleMode === 'student_choice' && (
            <div className="w-full max-w-md mx-auto mb-5 p-3.5 bg-slate-50 rounded-2xl border border-slate-200 text-left">
              <label className="block text-xs font-extrabold text-slate-800 mb-2">
                Chọn mã đề thi của bạn (được phát tại phòng thi):
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {examVariants.map((v) => (
                  <button
                    key={v.code}
                    type="button"
                    onClick={() => setSelectedVariantCode(v.code)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
                      selectedVariantCode === v.code
                        ? 'bg-amber-600 text-white border-amber-600 shadow-xs scale-105'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Mã {v.code}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quiz Title */}
          <h1 className="text-2xl md:text-4xl font-black text-slate-900 mb-3 leading-tight tracking-tight">
            {quiz.title || qData.title || 'Đề kiểm tra trực tuyến'}
          </h1>

          {/* Description */}
          <p className="text-slate-500 text-xs md:text-sm mb-6 max-w-xl mx-auto leading-relaxed">
            {quiz.description ||
              qData.description ||
              'Hệ thống đã chuẩn bị đầy đủ câu hỏi và cấu trúc đề thi. Chúc bạn hoàn thành bài kiểm tra với kết quả tốt nhất.'}
          </p>

          {/* Metadata Section (if available) */}
          {metaFields.length > 0 && (
            <div className="w-full max-w-md mx-auto my-5 p-4.5 bg-slate-50/90 rounded-2xl border border-slate-200/60 shadow-xs text-left">
              <div className="space-y-2 text-xs">
                {metaFields.map((f, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-2.5 py-1 border-b border-slate-200/50 last:border-0"
                  >
                    <span className="text-slate-400 font-semibold shrink-0">
                      {f.icon} {f.label}:
                    </span>
                    <span className="font-extrabold text-slate-800 break-words">{f.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Transparent AI Audit Certificate Card */}
          {auditScore !== undefined && (
            <div className="w-full max-w-md mx-auto my-4 p-4 rounded-2xl border text-left bg-emerald-50/70 border-emerald-200 text-slate-800 shadow-xs">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-black text-xs shadow-xs">
                    ✓
                  </span>
                  <div>
                    <div className="text-xs font-black text-emerald-950 uppercase tracking-wide">
                      Thẩm định Chuẩn GDPT 2018
                    </div>
                    <div className="text-[10px] font-mono text-emerald-700 truncate max-w-[220px]">
                      {auditSignature || 'LCAUD-VERIFIED-EXAM'}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-xl font-black font-mono text-emerald-700">{auditScore}</span>
                  <span className="text-xs font-bold text-slate-500">/100</span>
                </div>
              </div>
              {auditRemarks && (
                <p className="mt-2 text-[11px] text-slate-600 border-t border-emerald-200/60 pt-2 italic line-clamp-2">
                  "{auditRemarks}"
                </p>
              )}
            </div>
          )}

          {/* Stats Bar */}
          <div className="my-6 py-4 px-6 bg-slate-50/70 rounded-2xl border border-slate-100 flex items-center justify-center gap-4 md:gap-8 text-slate-400 flex-wrap">
            <div className="flex flex-col items-center">
              <span className="text-base md:text-lg font-black text-slate-800">
                {matrixCount} câu <span className="text-xs font-bold text-blue-600">({matrixDuration}p)</span>
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Theo ma trận
              </span>
            </div>
            <div className="w-px h-8 bg-slate-200 hidden sm:block" />
            <div className="flex flex-col items-center">
              <span className="text-base md:text-lg font-black text-slate-800">
                {questions.length} câu <span className="text-xs font-bold text-indigo-600">({fullDuration}p)</span>
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Tất cả câu
              </span>
            </div>
            <div className="w-px h-8 bg-slate-200 hidden sm:block" />
            <div className="flex flex-col items-center">
              <span className={`text-base md:text-lg font-black ${allowAiInPractice ? 'text-blue-600' : 'text-slate-500'}`}>
                {allowAiInPractice ? 'AI' : 'Không AI'}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {allowAiInPractice ? 'Hỗ trợ Luyện tập' : 'Tắt trợ lý AI'}
              </span>
            </div>
            {proctoringConfig?.enabled && (
              <>
                <div className="w-px h-8 bg-slate-200 hidden sm:block" />
                <div className="flex flex-col items-center">
                  <span className="text-base md:text-lg font-black text-rose-600">Giám sát</span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {proctoringConfig.requireCamera ? 'Camera & Nhật ký' : 'Ghi nhận thao tác'}
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Linked Lesson Card if available */}
          {(quiz.linkedLessonId || qData.linkedLessonId) && (
            <div className="w-full max-w-md mx-auto my-4 p-4 rounded-2xl border text-left bg-gradient-to-r from-emerald-50/90 to-teal-50/70 border-emerald-200 text-slate-800 shadow-xs">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <GraduationCap className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-black uppercase tracking-wider text-emerald-800">
                      Bài học lý thuyết liên kết (/learn)
                    </div>
                    <div className="text-xs font-bold text-slate-900 truncate">
                      {quiz.linkedLessonTitle || qData.linkedLessonTitle || 'Bài học lý thuyết chuẩn'}
                    </div>
                  </div>
                </div>

                <a
                  href={`/learn/${encodeURIComponent(quiz.linkedLessonId || qData.linkedLessonId)}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-xl shadow-xs transition-all cursor-pointer ml-auto shrink-0"
                >
                  <span>Xem bài học</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mt-6">
            <button
              type="button"
              onClick={() => setStep('mode-select')}
              className="w-full sm:w-auto px-8 py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-black text-sm rounded-2xl shadow-xl shadow-blue-500/25 transition-all hover:scale-105 active:scale-95 cursor-pointer flex items-center justify-center gap-2"
            >
              <span>Bắt đầu làm bài</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                loadHistory();
                setShowHistoryModal(true);
              }}
              className="w-full sm:w-auto px-6 py-3.5 bg-white border-2 border-slate-200 hover:border-slate-300 text-slate-700 font-bold text-sm rounded-2xl hover:bg-slate-50 transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <History className="w-4 h-4 text-slate-500" />
              <span>Lịch sử làm bài</span>
            </button>
          </div>

          {/* Quick Utility Links */}
          <div className="mt-6 pt-6 border-t border-slate-100 flex flex-wrap items-center justify-center gap-2 md:gap-3 text-xs">
            <button
              type="button"
              onClick={onEnterNewCode}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100/90 hover:bg-blue-50 text-slate-600 hover:text-blue-600 font-bold transition-all cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Quay lại Nhập mã đề</span>
            </button>
            <a
              href="/"
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100/90 hover:bg-blue-50 text-slate-600 hover:text-blue-600 font-bold transition-all"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Về Trang chủ LC Edu</span>
            </a>
            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100/90 hover:bg-blue-50 text-slate-600 hover:text-blue-600 font-bold transition-all cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>Chia sẻ / Mã QR</span>
            </button>
          </div>

          {/* Guide link */}
          <div className="mt-6 flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={() => setShowHelpModal(true)}
              className="text-blue-600 hover:underline text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Hướng dẫn sử dụng</span>
            </button>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-1">
              © 2026 LC Edu.
            </p>
          </div>
        </div>
      )}

      {/* Bước 1 / 2: Chọn Chế độ làm bài (Luyện tập hoặc Thi thử) */}
      {step === 'mode-select' && (
        <div className="w-full max-w-2xl bg-white/95 backdrop-blur-xl border border-white/80 shadow-2xl shadow-blue-500/10 rounded-3xl p-6 md:p-10 text-center relative overflow-hidden transition-all duration-300">
          <div className="inline-flex items-center gap-2 bg-purple-50 px-3.5 py-1 rounded-full border border-purple-100 text-xs font-black text-purple-700 uppercase mb-3">
            <span>Bước 1 / 2 • Chế độ làm bài</span>
          </div>

          <h2 className="text-2xl font-black text-slate-900 mb-2">Chọn dạng làm bài</h2>
          <p className="text-slate-500 text-xs md:text-sm mb-6">
            Chọn mục tiêu ôn tập hoặc thi thử của bạn trước khi chọn cấu trúc đề
          </p>

          <div className="grid md:grid-cols-2 gap-4 text-left">
            {/* Practice Mode */}
            <div
              onClick={() => {
                if (allowedModes === 'exam') return;
                setSelectedMode('practice');
                if (allowedSampling === 'matrix') {
                  onStartExam('practice', 'matrix');
                } else if (allowedSampling === 'full') {
                  onStartExam('practice', 'full');
                } else {
                  setStep('sampling-select');
                }
              }}
              className={`p-5 rounded-3xl border-2 transition-all flex flex-col justify-between ${
                allowedModes === 'exam'
                  ? 'border-slate-200 bg-slate-50 opacity-40 cursor-not-allowed'
                  : 'border-slate-200 hover:border-emerald-500 bg-white hover:bg-emerald-50/30 hover:shadow-xl hover:shadow-emerald-500/10 cursor-pointer group'
              }`}
            >
              <div>
                <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center mb-4 text-2xl group-hover:scale-110 transition-transform">
                  📖
                </div>
                <h3 className="text-lg font-black text-slate-900 mb-1.5">Luyện tập</h3>
                <p className="text-slate-500 text-xs leading-relaxed mb-4">
                  {allowAiInPractice
                    ? 'Kiểm tra đáp án ngay từng câu. Có hỗ trợ trợ lý LCAI giải thích và làm lại câu chưa đúng.'
                    : 'Kiểm tra đáp án ngay từng câu, xem lời giải có sẵn và làm lại câu chưa đúng. Đề thi này tắt trợ lý LCAI.'}
                </p>
                {allowedModes === 'exam' && (
                  <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-md">
                    🔒 Giáo viên chỉ cho phép làm bài kiểm tra
                  </span>
                )}
              </div>
              <div className="flex items-center text-emerald-600 font-extrabold text-xs">
                <span>{allowedModes === 'exam' ? 'Không khả dụng' : 'Chọn chế độ Luyện tập'}</span>
                {allowedModes !== 'exam' && <span className="ml-2 group-hover:translate-x-1.5 transition-transform">→</span>}
              </div>
            </div>

            {/* Exam Mode */}
            <div
              onClick={() => {
                if (allowedModes === 'practice') return;
                setSelectedMode('exam');
                if (allowedSampling === 'matrix') {
                  onStartExam('exam', 'matrix');
                } else if (allowedSampling === 'full') {
                  onStartExam('exam', 'full');
                } else {
                  setStep('sampling-select');
                }
              }}
              className={`p-5 rounded-3xl border-2 transition-all flex flex-col justify-between ${
                allowedModes === 'practice'
                  ? 'border-slate-200 bg-slate-50 opacity-40 cursor-not-allowed'
                  : 'border-slate-200 hover:border-rose-500 bg-white hover:bg-rose-50/30 hover:shadow-xl hover:shadow-rose-500/10 cursor-pointer group'
              }`}
            >
              <div>
                <div className="w-12 h-12 bg-rose-50 rounded-2xl flex items-center justify-center mb-4 text-2xl group-hover:scale-110 transition-transform">
                  ⏱️
                </div>
                <h3 className="text-lg font-black text-slate-900 mb-1.5">Thi thử</h3>
                <p className="text-slate-500 text-xs leading-relaxed mb-4">
                  Mô phỏng kỳ thi nghiêm túc. Bấm giờ tự động, tắt hoàn toàn trợ lý AI (LCAI) và khóa đáp án cho đến khi nộp bài.
                </p>
                {allowedModes === 'practice' && (
                  <span className="text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-md">
                    🔒 Giáo viên chỉ cho phép luyện tập
                  </span>
                )}
              </div>
              <div className="flex items-center text-rose-600 font-extrabold text-xs">
                <span>{allowedModes === 'practice' ? 'Không khả dụng' : 'Chọn chế độ Thi thử'}</span>
                {allowedModes !== 'practice' && <span className="ml-2 group-hover:translate-x-1.5 transition-transform">→</span>}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setStep('start')}
            className="mt-6 text-slate-400 hover:text-slate-700 font-bold text-xs transition-colors cursor-pointer inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Quay lại thông tin đề</span>
          </button>
        </div>
      )}

      {/* Bước 2 / 2: Chọn Cách kiểm tra (Ma trận hoặc Tất cả câu) */}
      {step === 'sampling-select' && (
        <div className="w-full max-w-2xl bg-white/95 backdrop-blur-xl border border-white/80 shadow-2xl shadow-blue-500/10 rounded-3xl p-6 md:p-10 text-center relative overflow-hidden transition-all duration-300">
          <div className="inline-flex items-center gap-2 bg-blue-50 px-3.5 py-1 rounded-full border border-blue-100 text-xs font-black text-blue-700 uppercase mb-3">
            <span>Bước 2 / 2 • Cấu trúc đề</span>
          </div>

          <div className="mb-3">
            <span className={`text-xs font-extrabold px-3.5 py-1 rounded-full border ${
              selectedMode === 'exam'
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
            }`}>
              Chế độ đã chọn: {selectedMode === 'exam' ? '⏱️ Thi thử nghiêm túc' : '📖 Luyện tập tự do'}
            </span>
          </div>

          <h2 className="text-2xl font-black text-slate-900 mb-2">Chọn loại ma trận câu hỏi</h2>
          <p className="text-slate-500 text-xs md:text-sm mb-6">
            Bạn muốn làm bài rút gọn theo ma trận chuẩn hay toàn bộ câu hỏi?
          </p>

          <div className="grid md:grid-cols-2 gap-4 text-left">
            {/* Matrix */}
            <div
              onClick={() => {
                if (allowedSampling === 'full') return;
                setSelectedSampling('matrix');
                onStartExam(selectedMode, 'matrix', selectedVariantCode);
              }}
              className={`p-5 rounded-3xl border-2 transition-all flex flex-col justify-between ${
                allowedSampling === 'full'
                  ? 'border-slate-200 bg-slate-50 opacity-40 cursor-not-allowed'
                  : 'border-slate-200 hover:border-blue-500 bg-white hover:bg-blue-50/30 hover:shadow-xl hover:shadow-blue-500/10 cursor-pointer group'
              }`}
            >
              <div>
                <div className="w-12 h-12 bg-blue-50 rounded-2xl flex items-center justify-center mb-4 text-2xl group-hover:scale-110 transition-transform">
                  📋
                </div>
                <div className="flex items-center justify-between mb-1.5 flex-wrap gap-1">
                  <h3 className="text-lg font-black text-slate-900">Theo ma trận đề</h3>
                  <span className="text-xs font-extrabold text-blue-700 bg-blue-100/80 px-2.5 py-0.5 rounded-full">
                    {matrixCount} câu • {matrixDuration}p
                  </span>
                </div>
                <p className="text-slate-500 text-xs leading-relaxed mb-4">
                  Rút trích số lượng câu theo cấu hình ma trận chuẩn. Thời gian làm bài theo cấu hình kiểm tra ({matrixDuration} phút).
                </p>
                {allowedSampling === 'full' && (
                  <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md">
                    🔒 Yêu cầu làm toàn bộ câu hỏi
                  </span>
                )}
              </div>
              <div className="flex items-center text-blue-600 font-extrabold text-xs">
                <span>{allowedSampling === 'full' ? 'Không khả dụng' : 'Vào làm bài ngay'}</span>
                {allowedSampling !== 'full' && <span className="ml-2 group-hover:translate-x-1.5 transition-transform">→</span>}
              </div>
            </div>

            {/* All Questions */}
            <div
              onClick={() => {
                if (allowedSampling === 'matrix') return;
                setSelectedSampling('full');
                onStartExam(selectedMode, 'full', selectedVariantCode);
              }}
              className={`p-5 rounded-3xl border-2 transition-all flex flex-col justify-between ${
                allowedSampling === 'matrix'
                  ? 'border-slate-200 bg-slate-50 opacity-40 cursor-not-allowed'
                  : 'border-slate-200 hover:border-indigo-500 bg-white hover:bg-indigo-50/30 hover:shadow-xl hover:shadow-indigo-500/10 cursor-pointer group'
              }`}
            >
              <div>
                <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center mb-4 text-2xl group-hover:scale-110 transition-transform">
                  ♾️
                </div>
                <div className="flex items-center justify-between mb-1.5 flex-wrap gap-1">
                  <h3 className="text-lg font-black text-slate-900">Tất cả câu hỏi</h3>
                  <span className="text-xs font-extrabold text-indigo-700 bg-indigo-100/80 px-2.5 py-0.5 rounded-full">
                    {questions.length} câu • {fullDuration}p
                  </span>
                </div>
                <p className="text-slate-500 text-xs leading-relaxed mb-4">
                  Làm toàn bộ {questions.length} câu hỏi có trong ngân hàng đề. Thời gian làm bài theo chế độ tất cả câu ({fullDuration} phút).
                </p>
                {allowedSampling === 'matrix' && (
                  <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md">
                    🔒 Chỉ cho phép làm theo ma trận thi
                  </span>
                )}
              </div>
              <div className="flex items-center text-indigo-600 font-extrabold text-xs">
                <span>{allowedSampling === 'matrix' ? 'Không khả dụng' : 'Vào làm bài ngay'}</span>
                {allowedSampling !== 'matrix' && <span className="ml-2 group-hover:translate-x-1.5 transition-transform">→</span>}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setStep('mode-select')}
            className="mt-6 text-slate-400 hover:text-slate-700 font-bold text-xs transition-colors cursor-pointer inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Quay lại chọn dạng làm bài</span>
          </button>
        </div>
      )}

      {/* History Modal */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-3xl p-6 shadow-2xl border border-slate-100 flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-blue-600" />
                <h3 className="text-base font-black text-slate-900">Lịch sử làm bài</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-3">
              {historyList.length === 0 ? (
                <div className="text-center py-10 text-slate-400 text-xs">
                  Chưa có lịch sử làm bài nào được lưu.
                </div>
              ) : (
                historyList.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-4 bg-slate-50 rounded-2xl border border-slate-200/70 hover:border-blue-400 transition-all text-xs"
                  >
                    <div className="flex justify-between items-start mb-1.5">
                      <span className="text-[10px] font-black text-blue-600 uppercase">
                        {item.date}
                      </span>
                      <span className="text-sm font-black text-slate-900">{item.score}đ</span>
                    </div>
                    <p className="font-bold text-slate-800 line-clamp-1 mb-1">{item.title}</p>
                    <div className="flex justify-between text-[10px] font-bold text-slate-500">
                      <span>Chế độ: {item.mode === 'practice' ? 'Luyện tập' : 'Thi thử'}</span>
                      <span>Đúng: {item.correct}</span>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              {historyList.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearHistory}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-500 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Xóa lịch sử</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="ml-auto px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QR Code & Share Modal */}
      {showQrModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl border border-slate-100 text-center">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h3 className="text-base font-black text-slate-900">Mã QR & Chia sẻ</h3>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-500 mb-4 leading-relaxed">
              Quét mã QR dưới đây bằng điện thoại hoặc máy tính bảng để truy cập nhanh bài thi này
            </p>

            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/60 mb-4 flex items-center justify-center">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(
                  window.location.href
                )}`}
                alt="QR Code"
                className="w-48 h-48 rounded-xl object-contain bg-white p-2 shadow-xs"
              />
            </div>

            <div className="space-y-2">
              <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-[11px] font-mono text-slate-600 truncate select-all">
                {window.location.href}
              </div>
              <button
                type="button"
                onClick={handleCopyLink}
                className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-md shadow-blue-500/20 active:scale-95"
              >
                {isCopied ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-300" />
                    <span>Đã sao chép!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Sao chép liên kết</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Help / Guidance Modal */}
      {showHelpModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-slate-100 text-left">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div className="flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-blue-600" />
                <h3 className="text-base font-black text-slate-900">Hướng dẫn làm bài</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs text-slate-600 leading-relaxed max-h-[60vh] overflow-y-auto pr-1">
              <div className="p-3 bg-emerald-50/70 rounded-2xl border border-emerald-100">
                <span className="font-black text-emerald-900 block mb-1">📖 Chế độ Luyện tập</span>
                <p className="text-emerald-950">
                  {allowAiInPractice
                    ? 'Bạn có thể nhấn nút Kiểm tra sau khi chọn phương án để xem đáp án đúng, đọc lời giải chi tiết và hỏi trợ lý LCAI.'
                    : 'Bạn có thể nhấn nút Kiểm tra sau khi chọn phương án để xem đáp án đúng và đọc lời giải có sẵn (đề thi này không bật trợ lý AI).'}
                </p>
              </div>

              <div className="p-3 bg-rose-50/70 rounded-2xl border border-rose-100">
                <span className="font-black text-rose-900 block mb-1">⏱️ Chế độ Thi thử</span>
                <p className="text-rose-950">
                  Thời gian làm bài sẽ đếm ngược liên tục. Điểm số và lời giải chỉ hiển thị sau khi bạn bấm <strong>Nộp bài</strong> hoặc khi hết thời gian.
                </p>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200">
                <span className="font-black text-slate-800 block mb-1">🚩 Tiện ích trong phòng thi</span>
                <ul className="list-disc list-inside space-y-1">
                  <li>Sử dụng bản đồ câu hỏi bên phải để di chuyển nhanh giữa các câu.</li>
                  <li>Bấm <strong>Đặt cờ</strong> để lưu ý các câu chưa chắc chắn.</li>
                  <li>Hệ thống tự động lưu bài làm và tự động nộp bài khi hết giờ.</li>
                </ul>
              </div>

              <div className="p-3 bg-indigo-50/70 rounded-2xl border border-indigo-100">
                <span className="font-black text-indigo-900 block mb-1">⌨️ Phím tắt & Điều hướng nhanh</span>
                <ul className="space-y-1 text-indigo-950">
                  <li>• <kbd className="px-1.5 py-0.5 bg-white rounded border border-indigo-200 font-mono text-[10px] font-bold">←</kbd> / <kbd className="px-1.5 py-0.5 bg-white rounded border border-indigo-200 font-mono text-[10px] font-bold">→</kbd>: Chuyển câu trước / câu kế.</li>
                  <li>• <kbd className="px-1.5 py-0.5 bg-white rounded border border-indigo-200 font-mono text-[10px] font-bold">Enter</kbd>: Chuyển nhanh sang câu kế tiếp.</li>
                  <li>• <kbd className="px-1.5 py-0.5 bg-white rounded border border-indigo-200 font-mono text-[10px] font-bold">1</kbd>, <kbd className="px-1.5 py-0.5 bg-white rounded border border-indigo-200 font-mono text-[10px] font-bold">2</kbd>, <kbd className="px-1.5 py-0.5 bg-white rounded border border-indigo-200 font-mono text-[10px] font-bold">3</kbd>, <kbd className="px-1.5 py-0.5 bg-white rounded border border-indigo-200 font-mono text-[10px] font-bold">4</kbd>: Chọn nhanh đáp án A, B, C, D.</li>
                  <li>• <kbd className="px-1.5 py-0.5 bg-white rounded border border-indigo-200 font-mono text-[10px] font-bold">F</kbd>: Đặt hoặc hủy cờ đánh dấu câu hỏi.</li>
                  <li>• <kbd className="px-1.5 py-0.5 bg-white rounded border border-indigo-200 font-mono text-[10px] font-bold">Ctrl + Enter</kbd>: Mở nhanh hộp thoại nộp bài thi.</li>
                </ul>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 mt-4 text-right">
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl cursor-pointer"
              >
                Đã hiểu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
