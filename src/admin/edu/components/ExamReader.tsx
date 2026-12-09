import React, { useState, useEffect, useRef } from 'react';
import {
  Timer as TimerIcon,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Flag,
  ArrowLeft,
  ArrowRight,
  Send,
  RotateCcw,
  Sparkles,
  BookOpen,
  Layers,
  Check,
  Award,
  Trophy,
  Eye,
  Lock,
  Paperclip,
  Upload,
  Trash2,
  GraduationCap,
  ExternalLink,
} from 'lucide-react';
import { LatexRenderer } from './LatexRenderer';
import { AudioPlayer } from './AudioPlayer';
import { VideoEmbed } from './VideoEmbed';
import { RunnerResultModal } from './modals/RunnerResultModal';
import { SilentProctoring } from './SilentProctoring';
import { flushSessionMediaToServer } from '../services/proctoringMediaStore';
import {
  formatExamDateTimeParts,
  resolveClientAccessTelemetry,
  mergeClientIpHistory,
  type ClientAccessTelemetry,
  type ClientIpAccessEntry,
} from '../services/examAccessTelemetry';
import { DocumentViewer } from '../../../learn/components/DocumentViewer';
import { normalizeShortDecimalAnswer } from '../services/aiService';
import {
  saveUserExamSessionProgress,
  loadUserExamSessionProgress,
  clearUserExamSessionProgress,
  appendRealtimeProctoringLog,
} from '../services/firebaseService';
import {
  resolveExamStructure,
  type Question,
  type ExamStructure,
  type PassageContext,
  type ExamProctoringConfig,
  type AttachedExamDocument,
  type ExamDisplayMode,
  type ExamVariant,
  type VariantShuffleMode,
} from '../types';

interface ExamReaderProps {
  quizTitle: string;
  examId?: string;
  studentNdid?: string;
  allowShuffle?: boolean;
  allowReview?: boolean;
  allowAiSupport?: boolean;
  grade?: string;
  subject?: string;
  examType?: string;
  author?: string;
  school?: string;
  year?: string;
  createdAt?: any;
  matrixDuration: number;
  fullDuration?: number;
  structure?: ExamStructure;
  passages?: PassageContext[];
  questions: Question[];
  proctoring?: ExamProctoringConfig;
  proctoringEvidenceId?: string;
  examSessionId?: string;
  baselineDb?: number;
  isStudentMode?: boolean;
  isInspectionMode?: boolean; // Chế độ duyệt đề: Luôn luôn hiển thị tất cả đáp án đúng, lời giải, barem rubric, ma trận mà không cần nộp bài
  linkedLessonId?: string;
  linkedLessonTitle?: string;
  attachedDocument?: AttachedExamDocument;
  examDisplayMode?: ExamDisplayMode;
  examVariants?: ExamVariant[];
  variantShuffleMode?: VariantShuffleMode;
  selectedVariantCode?: string;
  initialSamplingMode?: 'matrix' | 'full';
  initialRunnerMode?: 'practice' | 'exam';
  onBack?: () => void;
  onToast?: (msg: string, isError?: boolean) => void;
  onExamLog?: (event: 'start' | 'answer' | 'flag' | 'navigate' | 'submit' | 'proctoring' | 'timeout', detail: Record<string, any>) => void;
  onFinishSubmission?: (data: {
    final10: string;
    achieved: number;
    possible: number;
    correct: number;
    wrong: number;
    timeSpentSecs: number;
    userAnswers: any[];
    proctoringLogs: any[];
    runnerMode: 'exam' | 'practice';
    testSamplingMode: 'matrix' | 'full';
    examDate?: string;
    startedAtMs?: number;
    startedAtText?: string;
    submittedAtText?: string;
    clientIp?: string;
    ipLocation?: string;
    ipIsp?: string;
    ipTimezone?: string;
    browserTimezone?: string;
    timezoneMismatch?: boolean;
    deviceSummary?: string;
    ipHistory?: ClientIpAccessEntry[];
  }) => void;
}

export const ExamReader: React.FC<ExamReaderProps> = ({
  quizTitle,
  examId,
  studentNdid,
  allowShuffle = true,
  allowReview = true,
  allowAiSupport,
  grade,
  subject,
  examType,
  author,
  school,
  year,
  createdAt,
  matrixDuration,
  fullDuration = 90,
  structure,
  passages = [],
  questions,
  proctoring,
  proctoringEvidenceId,
  examSessionId,
  baselineDb,
  isStudentMode = false,
  isInspectionMode = false,
  linkedLessonId,
  linkedLessonTitle,
  attachedDocument,
  examDisplayMode = 'interactive_only',
  examVariants = [],
  variantShuffleMode = 'fixed_variants',
  selectedVariantCode,
  initialSamplingMode,
  initialRunnerMode,
  onBack,
  onToast,
  onExamLog,
  onFinishSubmission,
}) => {
  const [testSamplingMode, setTestSamplingMode] = useState<'matrix' | 'full'>(
    initialSamplingMode || 'matrix'
  );
  const [runnerMode, setRunnerMode] = useState<'practice' | 'exam'>(
    initialRunnerMode || 'exam'
  );
  const [checkedPractice, setCheckedPractice] = useState<boolean[]>([]);
  const [showExitConfirmModal, setShowExitConfirmModal] = useState(false);
  const [showSubmitConfirmModal, setShowSubmitConfirmModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [restoreCandidate, setRestoreCandidate] = useState<any | null>(null);
  const [showRestoreModal, setShowRestoreModal] = useState(false);
  const [mapFilter, setMapFilter] = useState<'all' | 'unanswered' | 'flagged'>('all');
  const [activeQuestions, setActiveQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [sessionProctoringLogs, setSessionProctoringLogs] = useState<
    { timestamp: string; type: string; detail: string; severity: 'low' | 'medium' | 'high' }[]
  >([]);
  const sessionProctoringLogsRef = useRef<
    { timestamp: string; type: string; detail: string; severity: 'low' | 'medium' | 'high' }[]
  >([]);

  const sessionStartedAtRef = useRef(formatExamDateTimeParts(Date.now()));
  const accessTelemetryRef = useRef<ClientAccessTelemetry | null>(null);
  const ipHistoryRef = useRef<ClientIpAccessEntry[]>([]);

  useEffect(() => {
    let cancelled = false;
    resolveClientAccessTelemetry()
      .then((info) => {
        if (cancelled) return;
        accessTelemetryRef.current = info;
        const merged = mergeClientIpHistory(ipHistoryRef.current, info);
        ipHistoryRef.current = merged.history;
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [examSessionId]);

  const recordActivityLog = (
    type: string,
    detail: string,
    severity: 'low' | 'medium' | 'high' = 'low'
  ) => {
    const dt = formatExamDateTimeParts(Date.now());
    const item = {
      timestamp: dt.examDateTime,
      occurredAtMs: dt.epochMs,
      type,
      detail,
      severity,
    };
    const next = [...sessionProctoringLogsRef.current, item].slice(-150);
    sessionProctoringLogsRef.current = next;
    setSessionProctoringLogs(next);
    if (examId && studentNdid) {
      if (navigator.onLine) {
        appendRealtimeProctoringLog(examId, studentNdid, item as any).catch(() => {
          offlineLogQueueRef.current.push(item);
        });
      } else {
        offlineLogQueueRef.current.push(item);
      }
    }
    return item;
  };

  const emitStudentActionLog = (
    event: 'start' | 'answer' | 'flag' | 'navigate' | 'submit' | 'timeout',
    detail: Record<string, any>
  ) => {
    onExamLog?.(event, detail);

    if (event === 'start') {
      recordActivityLog(
        'EXAM_START',
        `Bắt đầu làm bài (${detail.samplingMode === 'full' ? 'Tất cả câu' : 'Theo ma trận'} • ${detail.totalQuestions || 0} câu • ${detail.durationMinutes || 0} phút).`,
        'low'
      );
    } else if (event === 'answer') {
      const qNum = typeof detail.questionIndex === 'number' ? detail.questionIndex + 1 : '?';
      const letterMap = ['A', 'B', 'C', 'D', 'E', 'F'];
      const ansIdx = detail.selectedIndex ?? detail.answer;
      const ansText =
        typeof ansIdx === 'number' && detail.subIndex === undefined
          ? letterMap[ansIdx] || String(ansIdx)
          : detail.subIndex !== undefined
          ? `Ý ${letterMap[detail.subIndex] || detail.subIndex + 1}: ${detail.answer ? 'Đúng' : 'Sai'}`
          : String(ansIdx ?? '');
      recordActivityLog('answer', `Chọn đáp án Câu ${qNum}${ansText ? ` (${ansText})` : ''}.`, 'low');
    } else if (event === 'flag') {
      const qNum = typeof detail.questionIndex === 'number' ? detail.questionIndex + 1 : '?';
      recordActivityLog(
        'FLAG_QUESTION',
        `${detail.flagged ? 'Đặt cờ' : 'Bỏ cờ'} đánh dấu Câu ${qNum}.`,
        'low'
      );
    } else if (event === 'navigate') {
      const toNum = typeof detail.to === 'number' ? detail.to + 1 : '?';
      recordActivityLog('NAVIGATE', `Chuyển sang Câu ${toNum}.`, 'low');
    } else if (event === 'submit') {
      recordActivityLog(
        'EXAM_SUBMIT',
        `Nộp bài thi (${detail.final10 ?? '0.00'}/10 điểm • Đúng ${detail.correct ?? 0} câu).`,
        'low'
      );
    } else if (event === 'timeout') {
      recordActivityLog('EXAM_TIMEOUT', 'Hết thời gian làm bài, hệ thống tự động thu bài.', 'medium');
    }
  };

  // User answers & state
  const [userAnswers, setUserAnswers] = useState<any[]>([]);
  const [essayAttachments, setEssayAttachments] = useState<Record<number, string>>({});
  const [flagged, setFlagged] = useState<boolean[]>([]);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isReviewMode, setIsReviewMode] = useState(false);
  const effectiveAllowReview = structure?.allowReview !== undefined ? structure.allowReview : allowReview;
  const effectiveAllowAiSupport =
    (allowAiSupport !== undefined ? allowAiSupport : structure?.allowAiSupport) !== false &&
    structure?.allowedModes !== 'exam';
  const isAiAllowedNow = runnerMode === 'practice' && effectiveAllowAiSupport;
  const isInitialMount = useRef(true);

  // Quản lý Mã Đề (Variant) & Chế độ xem Đề thi bằng File
  const [currentVariantCode, setCurrentVariantCode] = useState<string>(() => {
    if (selectedVariantCode) return selectedVariantCode;
    if (examVariants && examVariants.length > 0) {
      if (variantShuffleMode === 'fixed_variants') {
        const rand = examVariants[Math.floor(Math.random() * examVariants.length)];
        return rand?.code || examVariants[0].code;
      }
      return examVariants[0].code;
    }
    return '';
  });

  const activeVariant = examVariants?.find((v) => v.code === currentVariantCode);
  const isFileExam = Boolean(
    (examDisplayMode === 'file_only' || examDisplayMode === 'both') &&
    (attachedDocument?.fileUrl || (examVariants && examVariants.some((v) => v.documentUrl)))
  );

  const [activeExamViewMode, setActiveExamViewMode] = useState<'file_sheet' | 'interactive'>(() => {
    if (examDisplayMode === 'file_only') return 'file_sheet';
    if (examDisplayMode === 'both' && isFileExam) return 'file_sheet';
    return 'interactive';
  });

  const [mobileActiveTab, setMobileActiveTab] = useState<'document' | 'sheet'>('sheet');

  const activeDocumentUrl = activeVariant?.documentUrl || attachedDocument?.fileUrl || '';
  const activeDocumentName = activeVariant?.fileName || attachedDocument?.fileName || 'Tài liệu đề thi';
  const activeDocumentType = activeVariant?.fileType || attachedDocument?.fileType || 'pdf';

  // Keyboard navigation shortcuts
  const currentIndexRef = useRef(currentIndex);
  useEffect(() => { currentIndexRef.current = currentIndex; }, [currentIndex]);

  useEffect(() => {
    if (isSubmitted) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      const idx = currentIndexRef.current;

      if (e.key === 'ArrowLeft') {
        setCurrentIndex((prev) => {
          const next = Math.max(0, prev - 1);
          emitStudentActionLog('navigate', { from: prev, to: next, method: 'keyboard' });
          return next;
        });
      } else if (e.key === 'ArrowRight' || e.key === 'Enter' && !e.ctrlKey) {
        if (e.key === 'Enter') e.preventDefault();
        setCurrentIndex((prev) => {
          const next = Math.min(activeQuestions.length - 1, prev + 1);
          emitStudentActionLog('navigate', { from: prev, to: next, method: 'keyboard' });
          return next;
        });
      } else if (e.key === 'Enter' && e.ctrlKey) {
        e.preventDefault();
        setShowSubmitConfirmModal(true);
      } else if (e.key === 'f' || e.key === 'F') {
        setFlagged((prev) => {
          const next = [...prev];
          next[idx] = !next[idx];
          return next;
        });
      } else if (['1', '2', '3', '4'].includes(e.key)) {
        const optIdx = parseInt(e.key) - 1;
        const q = activeQuestions[idx];
        if (q?.type === 'multiple' && q.options && optIdx < q.options.length) {
          setUserAnswers((prev) => {
            const next = [...prev];
            next[idx] = optIdx;
            return next;
          });
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeQuestions.length, isSubmitted]);

  // Timer
  const [secondsRemaining, setSecondsRemaining] = useState(matrixDuration * 60);
  const timerRef = useRef<any>(null);
  const [isNetworkOffline, setIsNetworkOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const isNetworkOfflineRef = useRef<boolean>(isNetworkOffline);
  const offlineLogQueueRef = useRef<any[]>([]);
  const offlineStartAtRef = useRef<number | null>(null);
  const offlineCountRef = useRef<number>(0);
  const totalOfflineMsRef = useRef<number>(0);
  const progressWriteInFlightRef = useRef(false);
  const progressSnapshotRef = useRef<any>(null);
  progressSnapshotRef.current = {
    answers: userAnswers,
    secondsRemaining,
    currentIndex,
    flagged,
    activeQuestions,
    testSamplingMode,
    runnerMode,
    logs: sessionProctoringLogsRef.current,
  };

  // Results
  const [showResultModal, setShowResultModal] = useState(false);
  const [finalScore10, setFinalScore10] = useState('0.00');
  const [totalAchieved, setTotalAchieved] = useState(0);
  const [totalPossible, setTotalPossible] = useState(10);
  const [countCorrect, setCountCorrect] = useState(0);
  const [countWrong, setCountWrong] = useState(0);
  const [timeSpentStr, setTimeSpentStr] = useState('00:00');

  // Prepare questions for session
  const prepareQuestionsForSession = (
    rawList: Question[],
    struct?: ExamStructure,
    samplingMode: 'matrix' | 'full' = 'matrix'
  ): Question[] => {
    if (!rawList || rawList.length === 0) return [];

    // 0. Nếu đang áp dụng một mã đề cụ thể từ danh sách examVariants
    const variantCandidate = examVariants?.find((v) => v.code === currentVariantCode);
    if (variantCandidate && variantCandidate.questionOrder && variantCandidate.questionOrder.length > 0) {
      const orderedQuestions: Question[] = [];
      variantCandidate.questionOrder.forEach((origIdx, newIdx) => {
        const baseQ = rawList[origIdx];
        if (!baseQ) return;
        const qClone = JSON.parse(JSON.stringify(baseQ));

        if (qClone.type === 'multiple') {
          const optOrder = variantCandidate.optionOrders?.[origIdx];
          if (Array.isArray(optOrder) && Array.isArray(qClone.options)) {
            const reorderedOptions = optOrder.map((oi: number) => qClone.options[oi]).filter((o: any) => o !== undefined);
            const ansObj = variantCandidate.answers?.find((a) => a.questionIndex === newIdx);
            qClone.options = reorderedOptions;
            if (ansObj && typeof ansObj.correct === 'number') {
              qClone.correct = ansObj.correct;
            }
          }
        } else if (variantCandidate.answers) {
          const ansObj = variantCandidate.answers.find((a) => a.questionIndex === newIdx);
          if (ansObj && ansObj.correct !== undefined) {
            qClone.correct = ansObj.correct;
          }
        }

        orderedQuestions.push(qClone);
      });

      if (orderedQuestions.length > 0) {
        return orderedQuestions;
      }
    }

    let mList = rawList.filter((q) => q.type === 'multiple').map((q) => ({ ...q }));
    let tfList = rawList.filter((q) => q.type === 'truefalse').map((q) => ({ ...q }));
    let sList = rawList.filter((q) => q.type === 'short').map((q) => ({ ...q }));
    let matchingList = rawList.filter((q) => q.type === 'matching').map((q) => ({ ...q }));
    let clozeList = rawList.filter((q) => q.type === 'cloze').map((q) => ({ ...q }));
    let orderingList = rawList.filter((q) => q.type === 'ordering').map((q) => ({ ...q }));
    let msList = rawList.filter((q) => q.type === 'multiselect').map((q) => ({ ...q }));
    let groupList = rawList.filter((q) => q.type === 'grouping').map((q) => ({ ...q }));
    let errList = rawList.filter((q) => q.type === 'error_identification').map((q) => ({ ...q }));
    let eList = rawList.filter((q) => q.type === 'essay').map((q) => ({ ...q }));

    const shuffleArray = <T,>(arr: T[]): T[] => {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };

    /**
     * Đảo thứ tự các đáp án (options) trong câu trắc nghiệm 4 lựa chọn (multiple).
     * Cập nhật lại chỉ số correct tương ứng với vị trí mới sau khi đảo.
     */
    const shuffleMultipleChoiceOptions = (q: any): any => {
      if (!Array.isArray(q.options) || q.options.length < 2) return q;
      const originalCorrectText = q.options[q.correct];
      const shuffledOptions = shuffleArray([...q.options]);
      const newCorrectIndex = shuffledOptions.indexOf(originalCorrectText);
      return { ...q, options: shuffledOptions, correct: newCorrectIndex };
    };

    /**
     * Đảo thứ tự các đáp án trong câu nhiều lựa chọn (multiselect).
     * Cập nhật lại mảng correct (index) tương ứng với vị trí mới.
     */
    const shuffleMultiSelectOptions = (q: any): any => {
      if (!Array.isArray(q.options) || q.options.length < 2) return q;
      const originalOptions: string[] = [...q.options];
      const shuffledOptions = shuffleArray([...q.options]);
      const oldCorrectIndices: number[] = Array.isArray(q.correct) ? q.correct : [];
      const correctTexts = oldCorrectIndices.map((i: number) => originalOptions[i]).filter((t: string | undefined) => t !== undefined);
      const newCorrectIndices = correctTexts
        .map((text: string) => shuffledOptions.indexOf(text))
        .filter((i: number) => i !== -1);
      return { ...q, options: shuffledOptions, correct: newCorrectIndices };
    };

    const normalizedStruct = resolveExamStructure(struct);
    const canShuffle = allowShuffle !== false && (normalizedStruct?.allowShuffle !== false);

    if (samplingMode === 'matrix' && normalizedStruct && (normalizedStruct.enabled ?? true)) {
      if (canShuffle && (normalizedStruct.shuffleWithinType ?? true)) {
        mList = shuffleArray(mList);
        tfList = shuffleArray(tfList);
        sList = shuffleArray(sList);
        matchingList = shuffleArray(matchingList);
        clozeList = shuffleArray(clozeList);
        orderingList = shuffleArray(orderingList);
        msList = shuffleArray(msList);
        groupList = shuffleArray(groupList);
        errList = shuffleArray(errList);
        eList = shuffleArray(eList);
      }
      const c = normalizedStruct.counts;
      if (c) {
        mList = mList.slice(0, Math.max(0, c.multiple ?? 0));
        tfList = tfList.slice(0, Math.max(0, c.truefalse ?? 0));
        sList = sList.slice(0, Math.max(0, c.short ?? 0));
        matchingList = matchingList.slice(0, Math.max(0, c.matching ?? 0));
        clozeList = clozeList.slice(0, Math.max(0, c.cloze ?? 0));
        orderingList = orderingList.slice(0, Math.max(0, c.ordering ?? 0));
        msList = msList.slice(0, Math.max(0, c.multiselect ?? 0));
        groupList = groupList.slice(0, Math.max(0, c.grouping ?? 0));
        errList = errList.slice(0, Math.max(0, c.error_identification ?? 0));
        eList = eList.slice(0, Math.max(0, c.essay ?? 0));
      }
    }

    // Đảo đáp án câu trắc nghiệm (multiple) và câu nhiều đáp án (multiselect) nếu cho phép đảo
    if (canShuffle) {
      mList = mList.map(shuffleMultipleChoiceOptions);
      msList = msList.map(shuffleMultiSelectOptions);
    }

    const allSelected = [
      ...mList,
      ...tfList,
      ...sList,
      ...matchingList,
      ...clozeList,
      ...orderingList,
      ...msList,
      ...groupList,
      ...errList,
      ...eList,
    ];

    // Group questions by passageId so questions of the same passage remain contiguous
    // If passage.shuffleQuestions is true, shuffle questions within that passage among themselves
    const passageMap = new Map<string, Question[]>();
    passages.forEach((p) => {
      let group = allSelected.filter((q) => q.passageId === p.id);
      if (group.length > 0) {
        if (p.shuffleQuestions) {
          group = shuffleArray(group);
        }
        passageMap.set(p.id, group);
      }
    });

    const resultList: Question[] = [];
    const processedPassages = new Set<string>();

    allSelected.forEach((q) => {
      if (!q.passageId) {
        resultList.push(q);
      } else if (!processedPassages.has(q.passageId)) {
        processedPassages.add(q.passageId);
        const pQuestions = passageMap.get(q.passageId) || [];
        resultList.push(...pQuestions);
      }
    });

    return resultList;
  };

  const initSession = (samplingMode: 'matrix' | 'full') => {
    const prepared = prepareQuestionsForSession(questions, structure, samplingMode);
    const duration = samplingMode === 'matrix' ? matrixDuration : fullDuration;

    setActiveQuestions(prepared);
    setCurrentIndex(0);
    const initialAnswers = prepared.map((q) => {
      if (q.type === 'ordering' && Array.isArray((q as any).items)) {
        const ids = (q as any).items.map((it: any) => it.id);
        const shuffled = [...ids];
        for (let i = shuffled.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        return shuffled;
      }
      if (q.type === 'multiselect') {
        return [];
      }
      if (q.type === 'grouping') {
        return {};
      }
      if (q.type === 'error_identification') {
        return { selectedUnderline: '', correction: '' };
      }
      return null;
    });
    setUserAnswers(initialAnswers);
    setEssayAttachments({});
    setFlagged(new Array(prepared.length).fill(false));
    setCheckedPractice(new Array(prepared.length).fill(false));
    setIsSubmitted(false);
    setShowResultModal(false);
    setSecondsRemaining(duration * 60);

    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      // Chỉ tạm dừng đồng hồ khi mất mạng ở chế độ luyện tập / đề không giám sát; đề thi có giám sát vẫn tính giờ thực để tránh ngắt Wi-Fi câu giờ
      if (isNetworkOfflineRef.current && !(proctoring?.enabled && runnerMode === 'exam')) return;
      setSecondsRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    // Ghi log sự kiện bắt đầu phiên thi
    emitStudentActionLog('start', { samplingMode, totalQuestions: prepared.length, durationMinutes: duration });
  };

  useEffect(() => {
    if (initialSamplingMode && initialSamplingMode !== testSamplingMode) {
      setTestSamplingMode(initialSamplingMode);
    }
  }, [initialSamplingMode]);

  // Giám sát kết nối mạng: tạm dừng & khóa làm bài ngay khi mất mạng, đồng bộ hàng đợi khi có mạng lại
  useEffect(() => {
    if (isSubmitted) return;

    const handleOffline = () => {
      isNetworkOfflineRef.current = true;
      setIsNetworkOffline(true);
      offlineStartAtRef.current = Date.now();
      offlineCountRef.current += 1;
      recordActivityLog(
        'NETWORK_DISCONNECTED',
        `Mất kết nối mạng (Lần ${offlineCountRef.current}). Hệ thống đã tạm dừng và khóa thao tác làm bài.`,
        'high'
      );
    };

    const handleOnline = () => {
      isNetworkOfflineRef.current = false;
      setIsNetworkOffline(false);
      if (offlineStartAtRef.current) {
        totalOfflineMsRef.current += Date.now() - offlineStartAtRef.current;
        offlineStartAtRef.current = null;
      }
      if (examId && studentNdid && offlineLogQueueRef.current.length > 0) {
        const queued = [...offlineLogQueueRef.current];
        offlineLogQueueRef.current = [];
        queued.forEach((qItem) => {
          appendRealtimeProctoringLog(examId, studentNdid, qItem).catch(() => {});
        });
      }
      if (offlineCountRef.current > 3 || totalOfflineMsRef.current > 300000) {
        recordActivityLog(
          'NETWORK_ABUSE',
          `Nghi vấn lạm dụng ngắt mạng (${offlineCountRef.current} lần, tổng ${Math.round(totalOfflineMsRef.current / 1000)}s). Hệ thống tự động thu bài.`,
          'high'
        );
        handleSubmitExam();
      } else {
        // Kiểm tra lại IP sau khi khôi phục kết nối để phát hiện đổi mạng / VPN giữa giờ
        resolveClientAccessTelemetry(true)
          .then((info) => {
            accessTelemetryRef.current = info;
            const merged = mergeClientIpHistory(ipHistoryRef.current, info);
            ipHistoryRef.current = merged.history;
            if (merged.ipChanged && merged.previousIp) {
              recordActivityLog(
                'IP_CHANGED',
                `Phát hiện thay đổi địa chỉ IP truy cập giữa phiên thi (${merged.previousIp} → ${info.clientIp} • ${info.ipLocation}).`,
                'high'
              );
            }
          })
          .catch(() => {});
      }
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [isSubmitted, examId, studentNdid]);

  // Kiểm tra phiên làm bài dở dang trước đó để hỏi học sinh có khôi phục không
  useEffect(() => {
    if (!examId || !studentNdid || isSubmitted) return;

    loadUserExamSessionProgress(examId, studentNdid)
      .then((saved) => {
        if (
          saved &&
          !saved.isSubmitted &&
          saved.secondsRemaining > 15 &&
          Array.isArray(saved.answers) &&
          saved.answers.some((a: any) => a !== null && a !== '' && (Array.isArray(a) ? a.length > 0 : true))
        ) {
          setRestoreCandidate(saved);
          setShowRestoreModal(true);
        }
      })
      .catch(() => {});
  }, [examId, studentNdid]);

  const handleAcceptRestore = () => {
    if (!restoreCandidate) return;
    if (Array.isArray(restoreCandidate.activeQuestions) && restoreCandidate.activeQuestions.length > 0) {
      setActiveQuestions(restoreCandidate.activeQuestions);
    }
    if (Array.isArray(restoreCandidate.answers)) {
      setUserAnswers(restoreCandidate.answers);
    }
    if (typeof restoreCandidate.secondsRemaining === 'number') {
      setSecondsRemaining(restoreCandidate.secondsRemaining);
    }
    if (typeof restoreCandidate.currentIndex === 'number') {
      setCurrentIndex(restoreCandidate.currentIndex);
    }
    if (Array.isArray(restoreCandidate.flagged)) {
      setFlagged(restoreCandidate.flagged);
    }
    if (Array.isArray(restoreCandidate.logs)) {
      sessionProctoringLogsRef.current = restoreCandidate.logs;
      setSessionProctoringLogs(restoreCandidate.logs);
    }
    setShowRestoreModal(false);
    onToast?.('Đã khôi phục thành công toàn bộ tiến trình làm bài dở dang!');
  };

  const handleDeclineRestore = () => {
    if (examId && studentNdid) {
      clearUserExamSessionProgress(examId, studentNdid);
    }
    setRestoreCandidate(null);
    setShowRestoreModal(false);
    initSession(testSamplingMode);
  };

  // Đồng bộ tiến trình định kỳ. Dùng ref để timer không bị hủy mỗi khi đồng hồ đếm lùi.
  useEffect(() => {
    if (!examId || !studentNdid || isSubmitted) return;

    const persistProgress = () => {
      const snapshot = progressSnapshotRef.current;
      if (!snapshot || snapshot.activeQuestions.length === 0 || progressWriteInFlightRef.current) return;

      const durationTotal = (snapshot.testSamplingMode === 'matrix' ? matrixDuration : fullDuration) * 60;
      const spentSecs = Math.max(0, durationTotal - snapshot.secondsRemaining);
      const tel = accessTelemetryRef.current;
      progressWriteInFlightRef.current = true;
      saveUserExamSessionProgress(examId, studentNdid, {
        examSessionId: examSessionId || `sess_${examId}_${studentNdid}`,
        ...snapshot,
        timeSpentSecs: spentSecs,
        examDate: sessionStartedAtRef.current.examDate,
        startedAtMs: sessionStartedAtRef.current.epochMs,
        startedAtText: sessionStartedAtRef.current.examDateTime,
        clientIp: tel?.clientIp,
        ipLocation: tel?.ipLocation,
        ipIsp: tel?.ipIsp,
        ipTimezone: tel?.ipTimezone,
        browserTimezone: tel?.browserTimezone,
        timezoneMismatch: tel?.timezoneMismatch,
        deviceSummary: tel?.deviceSummary,
        ipHistory: ipHistoryRef.current,
      }).catch(() => {}).finally(() => {
        progressWriteInFlightRef.current = false;
      });
    };

    persistProgress();
    const timer = window.setInterval(persistProgress, 5000);
    return () => window.clearInterval(timer);
  }, [examId, studentNdid, isSubmitted, matrixDuration, fullDuration]);

  // Giám sát hành vi người dùng trên màn hình (Telemetry)
  useEffect(() => {
    if (isSubmitted) return;

    const logItem = (type: string, detail: string, severity: 'low' | 'medium' | 'high' = 'low') => {
      const item = recordActivityLog(type, detail, severity);
      onExamLog?.('proctoring', item);
    };

    const handleWindowBlur = () => {
      logItem('FOCUS_LOST', 'Thí sinh rời khỏi màn hình làm bài hoặc chuyển sang tab/ứng dụng khác.', 'medium');
    };

    const handleWindowFocus = () => {
      logItem('FOCUS_RESTORED', 'Thí sinh đã quay trở lại màn hình làm bài.', 'low');
    };

    const strictBlock = Boolean(
      proctoring?.enabled &&
      runnerMode === 'exam' &&
      proctoring?.blockDevtoolsAndCopy !== false
    );

    const handleCopy = (e: ClipboardEvent) => {
      if (strictBlock) e.preventDefault();
      logItem('CLIPBOARD_COPY', 'Thí sinh cố gắng sao chép nội dung bài thi.', 'medium');
    };

    const handleCut = (e: ClipboardEvent) => {
      if (strictBlock) e.preventDefault();
      logItem('CLIPBOARD_COPY', 'Thí sinh cố gắng cắt nội dung bài thi.', 'medium');
    };

    const handlePaste = (e: ClipboardEvent) => {
      if (strictBlock) e.preventDefault();
      logItem('CLIPBOARD_PASTE', 'Thí sinh dán nội dung từ clipboard vào bài làm.', 'high');
    };

    const handleContextMenu = (e: MouseEvent) => {
      if (strictBlock) e.preventDefault();
      logItem('RIGHT_CLICK', 'Thí sinh mở menu chuột phải trên giao diện thi.', 'low');
    };

    const handleDragStart = (e: DragEvent) => {
      if (strictBlock) e.preventDefault();
    };

    const handleKeyDownTelemetry = (e: KeyboardEvent) => {
      if (
        e.key === 'F12' ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'I' || e.key === 'C' || e.key === 'J')) ||
        ((e.ctrlKey || e.metaKey) && e.key === 'u')
      ) {
        logItem('DEVTOOLS_SHORTCUT', `Thí sinh bấm phím tắt nghi vấn can thiệp trình duyệt: ${e.key}`, 'high');
      }
    };

    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('focus', handleWindowFocus);
    document.addEventListener('copy', handleCopy);
    document.addEventListener('cut', handleCut);
    document.addEventListener('paste', handlePaste);
    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('dragstart', handleDragStart);
    window.addEventListener('keydown', handleKeyDownTelemetry);

    return () => {
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('focus', handleWindowFocus);
      document.removeEventListener('copy', handleCopy);
      document.removeEventListener('cut', handleCut);
      document.removeEventListener('paste', handlePaste);
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('dragstart', handleDragStart);
      window.removeEventListener('keydown', handleKeyDownTelemetry);
    };
  }, [isSubmitted, onExamLog, proctoring?.enabled, proctoring?.blockDevtoolsAndCopy, runnerMode]);

  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      initSession(testSamplingMode);
      return;
    }
    // Only re-init if sampling mode changed AND user has not submitted or entered review
    if (isSubmitted || isReviewMode) return;
    initSession(testSamplingMode);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [testSamplingMode]);

  useEffect(() => {
    // Tắt hoàn toàn LCAI ở chế độ kiểm tra (exam mode) hoặc khi đề thi tắt hỗ trợ AI
    if (!isAiAllowedNow) {
      (window as any).eduAIShowOverride = false;
      (window as any).eduAIExamModeGate = true;
    } else {
      (window as any).eduAIShowOverride = true;
      (window as any).eduAIExamModeGate = false;
    }

    window.dispatchEvent(
      new CustomEvent('edu-ai-gate-changed', { detail: { disabled: !isAiAllowedNow } })
    );

    if (typeof (window as any).LCAI_Assistant?.updateVisibility === 'function') {
      (window as any).LCAI_Assistant.updateVisibility();
    }

    return () => {
      (window as any).eduAIShowOverride = undefined;
      (window as any).eduAIExamModeGate = false;
      window.dispatchEvent(
        new CustomEvent('edu-ai-gate-changed', { detail: { disabled: false } })
      );
      if (typeof (window as any).LCAI_Assistant?.updateVisibility === 'function') {
        (window as any).LCAI_Assistant.updateVisibility();
      }
    };
  }, [isAiAllowedNow]);

  useEffect(() => {
    if (secondsRemaining === 0 && !isSubmitted && activeQuestions.length > 0) {
      emitStudentActionLog('timeout', { totalQuestions: activeQuestions.length });
      if (onToast) onToast('Hết thời gian làm bài! Hệ thống tự động thu bài.', true);
      handleSubmitExam();
    }
  }, [secondsRemaining, isSubmitted, activeQuestions.length]);

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Submit and grade
  const handleSubmitExam = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setIsSubmitted(true);

    let achieved = 0;
    let possible = 0;
    let correct = 0;
    let wrong = 0;

    activeQuestions.forEach((q, idx) => {
      const qType = q.type;
      const ua = userAnswers[idx];
      const qPoints =
        q.points !== undefined
          ? Number(q.points)
          : qType === 'truefalse'
          ? 1.0
          : qType === 'short'
          ? 0.5
          : qType === 'essay'
          ? 2.0
          : 0.25;

      if (qType === 'multiple') {
        possible += qPoints;
        if (ua === q.correct) {
          achieved += qPoints;
          correct++;
        } else if (ua !== null && ua !== undefined) {
          wrong++;
        }
      } else if (qType === 'truefalse') {
        possible += qPoints;
        const cAnswers = (q as any).correctAnswers || [];
        let numCorrectSub = 0;
        let hasAnsweredAny = false;

        if (Array.isArray(ua)) {
          cAnswers.forEach((ans: boolean, i: number) => {
            if (ua[i] !== null && ua[i] !== undefined) hasAnsweredAny = true;
            if (ua[i] === ans) numCorrectSub++;
          });
        }

        let ratio = 0;
        if (numCorrectSub === 1) ratio = 0.1;
        else if (numCorrectSub === 2) ratio = 0.25;
        else if (numCorrectSub === 3) ratio = 0.5;
        else if (numCorrectSub === 4) ratio = 1.0;

        achieved += qPoints * ratio;
        if (numCorrectSub === 4) correct++;
        else if (hasAnsweredAny) wrong++;
      } else if (qType === 'short') {
        possible += qPoints;
        const normUser = normalizeShortDecimalAnswer(String(ua || ''));
        const normKey = normalizeShortDecimalAnswer(String((q as any).correct || ''));

        if (normUser && normKey && normUser === normKey) {
          achieved += qPoints;
          correct++;
        } else if (ua && String(ua).trim() !== '') {
          wrong++;
        }
      } else if (qType === 'matching') {
        possible += qPoints;
        const pairs = (q as any).pairs || [];
        let numCorrectPairs = 0;
        let hasAnsweredAny = false;
        pairs.forEach((pair: any) => {
          const chosen = ua?.[pair.id];
          if (chosen) hasAnsweredAny = true;
          if (chosen === pair.id) numCorrectPairs++;
        });
        const ratio = pairs.length > 0 ? numCorrectPairs / pairs.length : 0;
        achieved += qPoints * ratio;
        if (ratio === 1) correct++;
        else if (hasAnsweredAny) wrong++;
      } else if (qType === 'cloze') {
        possible += qPoints;
        const blanks = (q as any).blanks || [];
        let numCorrectBlanks = 0;
        let hasAnsweredAny = false;
        blanks.forEach((blank: any) => {
          const userText = String(ua?.[blank.id] || '').trim().toLowerCase();
          const keyText = String(blank.correct || '').trim().toLowerCase();
          if (userText) hasAnsweredAny = true;
          if (userText && userText === keyText) numCorrectBlanks++;
        });
        const ratio = blanks.length > 0 ? numCorrectBlanks / blanks.length : 0;
        achieved += qPoints * ratio;
        if (ratio === 1) correct++;
        else if (hasAnsweredAny) wrong++;
      } else if (qType === 'ordering') {
        possible += qPoints;
        const items = (q as any).items || [];
        const correctOrder = items.map((it: any) => it.id).join(',');
        const userOrder = Array.isArray(ua) ? ua.join(',') : '';
        if (userOrder && userOrder === correctOrder) {
          achieved += qPoints;
          correct++;
        } else if (userOrder) {
          wrong++;
        }
      } else if (qType === 'multiselect') {
        possible += qPoints;
        const correctIndices: number[] = Array.isArray((q as any).correct) ? (q as any).correct : [];
        const userSelected: number[] = Array.isArray(ua) ? ua : [];
        const hasAnsweredAny = userSelected.length > 0;

        const isExactMatch =
          userSelected.length === correctIndices.length &&
          userSelected.every((idx) => correctIndices.includes(idx));

        if (isExactMatch) {
          achieved += qPoints;
          correct++;
        } else if ((q as any).partialCredit && correctIndices.length > 0) {
          let cCount = 0;
          let wCount = 0;
          userSelected.forEach((idx) => {
            if (correctIndices.includes(idx)) cCount++;
            else wCount++;
          });
          const net = Math.max(0, cCount - wCount);
          const ratio = net / correctIndices.length;
          achieved += qPoints * ratio;
          if (hasAnsweredAny) wrong++;
        } else if (hasAnsweredAny) {
          wrong++;
        }
      } else if (qType === 'grouping') {
        possible += qPoints;
        const items = (q as any).items || [];
        let numCorrectItems = 0;
        let hasAnsweredAny = false;
        items.forEach((item: any) => {
          const chosenCategory = ua?.[item.id];
          if (chosenCategory) hasAnsweredAny = true;
          if (chosenCategory === item.categoryId) numCorrectItems++;
        });
        const ratio = items.length > 0 ? numCorrectItems / items.length : 0;
        achieved += qPoints * ratio;
        if (ratio === 1) correct++;
        else if (hasAnsweredAny) wrong++;
      } else if (qType === 'error_identification') {
        possible += qPoints;
        const underlines = (q as any).underlines || [];
        const errorUnd = underlines.find((u: any) => u.isError);
        const userChoice = ua?.selectedUnderline;
        const userCorrection = String(ua?.correction || '').trim().toLowerCase();
        const keyCorrection = String((q as any).correctCorrection || '').trim().toLowerCase();

        let earned = 0;
        let hasAnsweredAny = false;
        if (userChoice) hasAnsweredAny = true;

        if (errorUnd && userChoice === errorUnd.id) {
          earned += 0.5 * qPoints;
          if (keyCorrection) {
            if (userCorrection && userCorrection === keyCorrection) {
              earned += 0.5 * qPoints;
            }
          } else {
            earned += 0.5 * qPoints;
          }
        }
        achieved += earned;
        if (earned === qPoints) correct++;
        else if (hasAnsweredAny) wrong++;
      } else if (qType === 'essay') {
        possible += qPoints;
      }
    });

    achieved = Math.round(achieved * 100) / 100;
    possible = Math.round(possible * 100) / 100;

    const final10 = possible > 0 ? ((achieved / possible) * 10).toFixed(2) : '0.00';
    setFinalScore10(final10);
    setTotalAchieved(achieved);
    setTotalPossible(possible);
    setCountCorrect(correct);
    setCountWrong(wrong);

    const totalSeconds = (testSamplingMode === 'matrix' ? matrixDuration : fullDuration) * 60;
    const spentSecs = Math.max(0, totalSeconds - secondsRemaining);
    setTimeSpentStr(formatTimer(spentSecs));

    setShowResultModal(true);

    if (examId && studentNdid) {
      clearUserExamSessionProgress(examId, studentNdid).catch(() => {});
    }
    if (proctoring?.enabled && examSessionId) {
      flushSessionMediaToServer(examSessionId).catch(() => {});
    }

    // Ghi log sự kiện nộp bài
    emitStudentActionLog('submit', {
      final10,
      correct,
      wrong,
      timeSpentSecs: spentSecs,
      runnerMode,
      testSamplingMode,
    });

    // Save to localStorage history
    try {
      const history = JSON.parse(localStorage.getItem('quiz_history') || '[]');
      const newEntry = {
        date: new Date().toLocaleString('vi-VN'),
        title: quizTitle || 'Đề thi trực tuyến',
        score: final10,
        correct: `${correct}/${activeQuestions.length}`,
        mode: runnerMode,
      };
      const updated = [newEntry, ...history.filter((h: any) => h && h.date !== newEntry.date)].slice(0, 50);
      localStorage.setItem('quiz_history', JSON.stringify(updated));
    } catch (e) {
      console.error('Failed to save to localStorage history', e);
    }

    if (onFinishSubmission) {
      const submittedDt = formatExamDateTimeParts(Date.now());
      const tel = accessTelemetryRef.current;
      onFinishSubmission({
        final10,
        achieved,
        possible,
        correct,
        wrong,
        timeSpentSecs: spentSecs,
        userAnswers,
        proctoringLogs: sessionProctoringLogsRef.current,
        runnerMode,
        testSamplingMode,
        examDate: sessionStartedAtRef.current.examDate,
        startedAtMs: sessionStartedAtRef.current.epochMs,
        startedAtText: sessionStartedAtRef.current.examDateTime,
        submittedAtText: submittedDt.examDateTime,
        clientIp: tel?.clientIp,
        ipLocation: tel?.ipLocation,
        ipIsp: tel?.ipIsp,
        ipTimezone: tel?.ipTimezone,
        browserTimezone: tel?.browserTimezone,
        timezoneMismatch: tel?.timezoneMismatch,
        deviceSummary: tel?.deviceSummary,
        ipHistory: ipHistoryRef.current,
      });
    }
  };

  const isQuestionAnswered = (idx: number) => {
    return Boolean(essayAttachments[idx]) ||
      (userAnswers[idx] !== null &&
        userAnswers[idx] !== undefined &&
        (Array.isArray(userAnswers[idx])
          ? userAnswers[idx].some((v: any) => v !== null && v !== undefined)
          : typeof userAnswers[idx] === 'object'
          ? Object.values(userAnswers[idx]).some((v: any) => v !== null && v !== '')
          : String(userAnswers[idx]).trim() !== ''));
  };

  const countAnswered = activeQuestions.filter((_, i) => isQuestionAnswered(i)).length;
  const countUnanswered = activeQuestions.length - countAnswered;
  const countFlagged = flagged.filter(Boolean).length;
  const isAllAnswered = activeQuestions.length > 0 && countAnswered === activeQuestions.length;

  const currentQ = activeQuestions[currentIndex];
  const currentPassage = currentQ?.passageId
    ? passages.find((p) => p.id === currentQ.passageId)
    : null;
  const passageQuestions = currentPassage
    ? activeQuestions
        .map((q, idx) => ({ q, idx }))
        .filter((item) => item.q.passageId === currentPassage.id)
    : [];

  const renderSingleQuestion = (q: Question, qIdx: number) => {
    const canShowAnswer = isInspectionMode || (isSubmitted && effectiveAllowReview) || (runnerMode === 'practice' && checkedPractice[qIdx]);
    return (
      <div
        key={qIdx}
        id={`question-card-${qIdx}`}
        className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-sm space-y-4 scroll-mt-6"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-3 py-1 rounded-xl bg-blue-600 text-white font-black text-xs">
              Câu {qIdx + 1} / {activeQuestions.length}
            </span>
            <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-[10px] font-extrabold uppercase">
              {q.type === 'multiple'
                ? 'Trắc nghiệm 4 lựa chọn'
                : q.type === 'truefalse'
                ? 'Đúng / Sai'
                : q.type === 'short'
                ? 'Trả lời ngắn'
                : q.type === 'matching'
                ? 'Nối cặp'
                : q.type === 'cloze'
                ? 'Điền khuyết'
                : q.type === 'ordering'
                ? 'Sắp xếp'
                : q.type === 'multiselect'
                ? 'Nhiều đáp án'
                : q.type === 'grouping'
                ? 'Phân nhóm'
                : q.type === 'error_identification'
                ? 'Tìm lỗi sai'
                : 'Tự luận'}
            </span>
            {q.cognitiveLevel && (
              <span className={`px-2 py-0.5 text-[10px] font-extrabold rounded-lg uppercase ${
                q.cognitiveLevel === 'nhan_biet' ? 'bg-sky-100 text-sky-700' :
                q.cognitiveLevel === 'thong_hieu' ? 'bg-emerald-100 text-emerald-700' :
                q.cognitiveLevel === 'van_dung' ? 'bg-amber-100 text-amber-700' :
                'bg-purple-100 text-purple-700'
              }`}>
                {q.cognitiveLevel === 'nhan_biet' ? 'Nhận biết' :
                 q.cognitiveLevel === 'thong_hieu' ? 'Thông hiểu' :
                 q.cognitiveLevel === 'van_dung' ? 'Vận dụng' : 'Vận dụng cao'}
              </span>
            )}
            {q.points !== undefined && (
              <span className="text-xs font-bold text-slate-400">
                ({q.points} điểm)
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setFlagged((prev) => {
                const next = [...prev];
                next[qIdx] = !next[qIdx];
                emitStudentActionLog('flag', { questionIndex: qIdx, flagged: next[qIdx] });
                return next;
              });
            }}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              flagged[qIdx]
                ? 'bg-amber-100 text-amber-800 border border-amber-300'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
            }`}
          >
            <Flag className="w-3.5 h-3.5" />
            <span>{flagged[qIdx] ? 'Đã đặt cờ' : 'Đặt cờ'}</span>
          </button>
        </div>

        <div className="text-slate-900 font-semibold text-sm leading-relaxed">
          <LatexRenderer text={q.question} />
        </div>

        {q.imageUrl && (
          <div className="rounded-xl overflow-hidden border border-slate-200 max-h-72 bg-slate-50 flex items-center justify-center">
            <img
              src={q.imageUrl}
              alt="Hình ảnh câu hỏi"
              className="max-h-72 object-contain"
            />
          </div>
        )}
        {q.audioUrl && (
          <AudioPlayer url={q.audioUrl} maxPlays={q.maxAudioPlays} />
        )}
        {q.videoUrl && <VideoEmbed url={q.videoUrl} />}

        {/* Options / Input based on question type */}
        <div className="pt-2">
          {q.type === 'multiple' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(q.options || []).map((opt, oIdx) => {
                const letter = ['A', 'B', 'C', 'D'][oIdx] || `${oIdx + 1}`;
                const isSelected = userAnswers[qIdx] === oIdx;
                const isCorrectAnswer = (q as any).correct === oIdx;

                let styleClass =
                  'bg-slate-50/70 hover:bg-slate-100 border-slate-200 text-slate-700';
                if (canShowAnswer) {
                  if (isCorrectAnswer) {
                    styleClass =
                      'bg-emerald-50 border-emerald-500 font-bold text-emerald-900';
                  } else if (isSelected && !isCorrectAnswer) {
                    styleClass = 'bg-rose-50 border-rose-500 font-bold text-rose-900';
                  }
                } else if (isSelected) {
                  styleClass =
                    'bg-blue-50 border-blue-600 font-bold text-blue-900 shadow-sm';
                }

                return (
                  <button
                    key={oIdx}
                    type="button"
                    disabled={isSubmitted}
                    onClick={() => {
                      setUserAnswers((prev) => {
                        const next = [...prev];
                        next[qIdx] = oIdx;
                        return next;
                      });
                      emitStudentActionLog('answer', { questionIndex: qIdx, questionType: 'multiple', selectedIndex: oIdx });
                    }}
                    className={`flex items-start gap-3 p-3 rounded-2xl border text-left text-xs transition-all cursor-pointer ${styleClass}`}
                  >
                    <span
                      className={`w-6 h-6 rounded-lg font-black text-xs flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-blue-600 text-white'
                          : 'bg-white border border-slate-300 text-slate-600'
                      }`}
                    >
                      {letter}
                    </span>
                    <div className="flex-1 pt-0.5 leading-snug">
                      <LatexRenderer text={opt} />
                    </div>
                    {canShowAnswer && (
                      <div className="shrink-0 pt-0.5">
                        {isCorrectAnswer ? (
                          <span className="flex items-center gap-1 text-[11px] font-black text-emerald-700 bg-emerald-100/80 px-2 py-0.5 rounded-lg">
                            <Check className="w-3.5 h-3.5" /> Đúng
                          </span>
                        ) : isSelected ? (
                          <span className="flex items-center gap-1 text-[11px] font-black text-rose-700 bg-rose-100/80 px-2 py-0.5 rounded-lg">
                            <XCircle className="w-3.5 h-3.5" /> Đã chọn sai
                          </span>
                        ) : null}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {q.type === 'truefalse' && (
            <div className="space-y-2.5">
              {(q.options || []).map((stmt, sIdx) => {
                const letter = ['a', 'b', 'c', 'd'][sIdx] || `${sIdx + 1}`;
                const curVal = userAnswers[qIdx]?.[sIdx];
                const isRevealed = canShowAnswer;
                const correctVal = Array.isArray((q as any).correctAnswers) ? (q as any).correctAnswers[sIdx] : undefined;
                const isUserCorrect = isRevealed && curVal !== undefined && curVal !== null && curVal === correctVal;
                const isUserWrong = isRevealed && curVal !== undefined && curVal !== null && curVal !== correctVal;

                return (
                  <div
                    key={sIdx}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3.5 rounded-2xl border text-xs transition-all ${
                      isRevealed
                        ? isUserCorrect
                          ? 'bg-emerald-50/70 border-emerald-400 text-emerald-950'
                          : isUserWrong
                          ? 'bg-rose-50/70 border-rose-400 text-rose-950'
                          : 'bg-slate-50 border-slate-200 text-slate-800'
                        : 'bg-slate-50 border-slate-200 text-slate-800'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 flex-1">
                      <span className="font-extrabold text-blue-600 uppercase text-xs pt-0.5 shrink-0">
                        {letter})
                      </span>
                      <div className="text-slate-800 font-medium leading-relaxed">
                        <LatexRenderer text={stmt} />
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center flex-wrap">
                      <button
                        type="button"
                        disabled={isSubmitted}
                        onClick={() => {
                          setUserAnswers((prev) => {
                            const next = [...prev];
                            const cur = Array.isArray(next[qIdx])
                              ? [...next[qIdx]]
                              : [null, null, null, null];
                            cur[sIdx] = true;
                            next[qIdx] = cur;
                            return next;
                          });
                        }}
                        className={`px-4 py-1.5 rounded-xl font-extrabold text-xs transition-all cursor-pointer ${
                          curVal === true
                            ? isRevealed
                              ? isUserCorrect
                                ? 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-300'
                                : 'bg-rose-600 text-white shadow-sm ring-2 ring-rose-300'
                              : 'bg-emerald-600 text-white shadow-sm'
                            : 'bg-white hover:bg-slate-100 text-slate-600 border border-slate-300'
                        }`}
                      >
                        Đúng
                      </button>
                      <button
                        type="button"
                        disabled={isSubmitted}
                        onClick={() => {
                          setUserAnswers((prev) => {
                            const next = [...prev];
                            const cur = Array.isArray(next[qIdx])
                              ? [...next[qIdx]]
                              : [null, null, null, null];
                            cur[sIdx] = false;
                            next[qIdx] = cur;
                            return next;
                          });
                        }}
                        className={`px-4 py-1.5 rounded-xl font-extrabold text-xs transition-all cursor-pointer ${
                          curVal === false
                            ? isRevealed
                              ? isUserCorrect
                                ? 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-300'
                                : 'bg-rose-600 text-white shadow-sm ring-2 ring-rose-300'
                              : 'bg-rose-600 text-white shadow-sm'
                            : 'bg-white hover:bg-slate-100 text-slate-600 border border-slate-300'
                        }`}
                      >
                        Sai
                      </button>

                      {isRevealed && correctVal !== undefined && (
                        <span className={`px-2.5 py-1 rounded-lg text-[11px] font-black flex items-center gap-1 ${
                          isUserCorrect
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-900'
                        }`}>
                          {isUserCorrect ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Chính xác</span>
                            </>
                          ) : (
                            <>
                              <XCircle className="w-3.5 h-3.5 text-rose-600" />
                              <span>Đáp án đúng: <strong>{correctVal ? 'Đúng' : 'Sai'}</strong></span>
                            </>
                          )}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {q.type === 'short' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-slate-700">Điền câu trả lời:</span>
                <input
                  type="text"
                  disabled={isSubmitted}
                  value={userAnswers[qIdx] || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setUserAnswers((prev) => {
                      const next = [...prev];
                      next[qIdx] = val;
                      return next;
                    });
                  }}
                  placeholder="Nhập số kết quả (dấu . hoặc ,)..."
                  className={`w-48 px-3.5 py-2 border rounded-xl text-xs font-bold text-slate-900 text-center focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    canShowAnswer
                      ? normalizeShortDecimalAnswer(String(userAnswers[qIdx] || '')) === normalizeShortDecimalAnswer(String((q as any).correct || ''))
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                        : 'bg-rose-50 border-rose-500 text-rose-900'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                />
              </div>
              {canShowAnswer && (
                <div className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center justify-between ${
                  normalizeShortDecimalAnswer(String(userAnswers[qIdx] || '')) === normalizeShortDecimalAnswer(String((q as any).correct || ''))
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}>
                  <div className="flex items-center gap-1.5">
                    {normalizeShortDecimalAnswer(String(userAnswers[qIdx] || '')) === normalizeShortDecimalAnswer(String((q as any).correct || '')) ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>Bạn đã trả lời đúng!</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4 text-rose-600" />
                        <span>Bạn đã trả lời chưa chính xác.</span>
                      </>
                    )}
                  </div>
                  <div>
                    Đáp án chuẩn:{' '}
                    <span className="font-mono text-sm underline font-black">{(q as any).correct}</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {q.type === 'matching' && (
            <div className="space-y-3">
              <p className="text-xs font-bold text-slate-600">
                Nối từng mục ở Cột A với nội dung phù hợp ở Cột B:
              </p>
              <div className="space-y-2">
                {(q.pairs || []).map((pair, pIdx) => {
                  const userChoice = userAnswers[qIdx]?.[pair.id];
                  const isCorrect = isSubmitted && userChoice === pair.id;
                  const isWrong = isSubmitted && userChoice && userChoice !== pair.id;

                  return (
                    <div
                      key={pair.id || pIdx}
                      className={`p-3 rounded-2xl border transition-all ${
                        isSubmitted
                          ? isCorrect
                            ? 'bg-emerald-50/70 border-emerald-300'
                            : isWrong
                            ? 'bg-rose-50/70 border-rose-300'
                            : 'bg-slate-50 border-slate-200'
                          : 'bg-slate-50/70 border-slate-200'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-start gap-2 flex-1">
                          <span className="w-6 h-6 rounded-lg bg-amber-100 text-amber-800 font-black text-xs flex items-center justify-center shrink-0">
                            {pIdx + 1}
                          </span>
                          <div className="text-xs font-bold text-slate-800 pt-0.5">
                            <LatexRenderer text={pair.left} />
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-slate-400 font-bold text-xs">⇄</span>
                          <select
                            disabled={isSubmitted}
                            value={userChoice || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setUserAnswers((prev) => {
                                const next = [...prev];
                                const cur = { ...(next[qIdx] || {}) };
                                cur[pair.id] = val;
                                next[qIdx] = cur;
                                return next;
                              });
                            }}
                            className="px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 max-w-[240px]"
                          >
                            <option value="">-- Chọn nội dung ghép --</option>
                            {(q.pairs || []).map((pRight, rIdx) => (
                              <option key={rIdx} value={pRight.id}>
                                {pRight.right}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {canShowAnswer && (
                        <div className="mt-2 pt-2 border-t border-slate-200/60 flex items-center justify-between text-xs">
                          <div className="flex items-center gap-1.5">
                            {isCorrect ? (
                              <span className="text-emerald-700 font-bold flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Ghép đúng
                              </span>
                            ) : (
                              <span className="text-rose-700 font-bold flex items-center gap-1">
                                <XCircle className="w-3.5 h-3.5" /> Ghép sai
                              </span>
                            )}
                          </div>
                          <div className="text-slate-600 font-medium">
                            Đáp án chuẩn: <span className="font-bold text-slate-900">{pair.right}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {q.type === 'cloze' && (
            <div className="space-y-3">
              <p className="text-xs font-bold text-slate-600">
                Điền hoặc chọn từ thích hợp vào các chỗ trống bên dưới:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(q.blanks || []).map((blank, bIdx) => {
                  const blankKey = blank.id || `${bIdx + 1}`;
                  const userChoice = userAnswers[qIdx]?.[blankKey] || '';
                  const isCorrect =
                    canShowAnswer &&
                    String(userChoice).trim().toLowerCase() ===
                      String(blank.correct || '').trim().toLowerCase();
                  const isWrong = canShowAnswer && userChoice && !isCorrect;
                  const hasOptions = Array.isArray(blank.options) && blank.options.length > 0;

                  return (
                    <div
                      key={blankKey}
                      className={`p-3 rounded-2xl border transition-all ${
                        canShowAnswer
                          ? isCorrect
                            ? 'bg-emerald-50/70 border-emerald-300'
                            : isWrong
                            ? 'bg-rose-50/70 border-rose-300'
                            : 'bg-slate-50 border-slate-200'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-7 h-7 rounded-lg bg-teal-100 text-teal-800 font-black text-xs flex items-center justify-center shrink-0">
                          [{bIdx + 1}]
                        </span>
                        {hasOptions ? (
                          <select
                            disabled={isSubmitted}
                            value={userChoice}
                            onChange={(e) => {
                              const val = e.target.value;
                              setUserAnswers((prev) => {
                                const next = [...prev];
                                const cur = { ...(next[qIdx] || {}) };
                                cur[blankKey] = val;
                                next[qIdx] = cur;
                                return next;
                              });
                            }}
                            className="flex-1 px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                          >
                            <option value="">-- Chọn từ phù hợp --</option>
                            {blank.options.map((opt, oIdx) => (
                              <option key={oIdx} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            disabled={isSubmitted}
                            value={userChoice}
                            onChange={(e) => {
                              const val = e.target.value;
                              setUserAnswers((prev) => {
                                const next = [...prev];
                                const cur = { ...(next[qIdx] || {}) };
                                cur[blankKey] = val;
                                next[qIdx] = cur;
                                return next;
                              });
                            }}
                            placeholder="Nhập từ..."
                            className="flex-1 px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                        )}
                      </div>

                      {canShowAnswer && (
                        <div className="mt-2 pt-1.5 border-t border-slate-200/60 flex items-center justify-between text-xs">
                          <span
                            className={`font-bold flex items-center gap-1 ${
                              isCorrect ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {isCorrect ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5" /> Đúng
                              </>
                            ) : (
                              <>
                                <XCircle className="w-3.5 h-3.5" /> Sai
                              </>
                            )}
                          </span>
                          <span className="text-slate-600 font-medium">
                            Chuẩn: <span className="font-bold text-slate-900">{blank.correct}</span>
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {q.type === 'ordering' && (
            <div className="space-y-3">
              <p className="text-xs font-bold text-slate-600">
                Sắp xếp các bước/nội dung dưới đây theo đúng trình tự lô-gic:
              </p>
              <div className="space-y-2">
                {(
                  (Array.isArray(userAnswers[qIdx]) && userAnswers[qIdx].length > 0
                    ? userAnswers[qIdx]
                    : (q.items || []).map((it) => it.id)) as string[]
                ).map((itemId, oIdx, arr) => {
                  const itemObj = (q.items || []).find((it) => it.id === itemId);
                  return (
                    <div
                      key={itemId || oIdx}
                      className="flex items-center justify-between gap-3 p-3 bg-slate-50 rounded-2xl border border-slate-200 text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded-lg bg-cyan-100 text-cyan-800 font-black text-xs flex items-center justify-center shrink-0">
                          {oIdx + 1}
                        </span>
                        <span className="font-bold text-slate-800">
                          <LatexRenderer text={itemObj?.text || itemId} />
                        </span>
                      </div>

                      {!isSubmitted && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={oIdx === 0}
                            onClick={() => {
                              const nextArr = [...arr];
                              const temp = nextArr[oIdx - 1];
                              nextArr[oIdx - 1] = nextArr[oIdx];
                              nextArr[oIdx] = temp;
                              setUserAnswers((prev) => {
                                const next = [...prev];
                                next[qIdx] = nextArr;
                                return next;
                              });
                            }}
                            className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs font-black text-slate-700 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                          >
                            ▲
                          </button>
                          <button
                            type="button"
                            disabled={oIdx === arr.length - 1}
                            onClick={() => {
                              const nextArr = [...arr];
                              const temp = nextArr[oIdx + 1];
                              nextArr[oIdx + 1] = nextArr[oIdx];
                              nextArr[oIdx] = temp;
                              setUserAnswers((prev) => {
                                const next = [...prev];
                                next[qIdx] = nextArr;
                                return next;
                              });
                            }}
                            className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs font-black text-slate-700 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                          >
                            ▼
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {canShowAnswer && (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs space-y-1.5">
                  <span className="font-bold text-slate-700 block">Thứ tự đúng chuẩn:</span>
                  <div className="space-y-1 pl-2">
                    {(q.items || []).map((it, idx) => (
                      <div key={idx} className="flex items-center gap-2 text-slate-800">
                        <span className="font-black text-cyan-700">{idx + 1}.</span>
                        <span>{it.text}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {q.type === 'essay' && (
            <div className="space-y-3">
              <textarea
                rows={5}
                disabled={isSubmitted}
                value={userAnswers[qIdx] || ''}
                onChange={(e) => {
                  const val = e.target.value;
                  setUserAnswers((prev) => {
                    const next = [...prev];
                    next[qIdx] = val;
                    return next;
                  });
                }}
                placeholder="Thí sinh trình bày bài làm tự luận trực tiếp tại đây..."
                className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-800 leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
              />

              {/* Attachments for handwritten paper (HSG / Olympic / Teacher allowed) */}
              {(q.allowAttachments ||
                examType?.includes('HSG') ||
                examType?.includes('Olympic')) && (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <Paperclip className="w-3.5 h-3.5 text-blue-600" />
                      <span>Ảnh chụp bài làm viết tay</span>
                    </span>
                    {!isSubmitted && (
                      <label className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 font-extrabold text-xs rounded-xl cursor-pointer transition-all">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Tải ảnh bài làm</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              const reader = new FileReader();
                              reader.onload = () => {
                                setEssayAttachments((prev) => ({
                                  ...prev,
                                  [qIdx]: reader.result as string,
                                }));
                              };
                              reader.readAsDataURL(file);
                            }
                          }}
                        />
                      </label>
                    )}
                  </div>

                  {essayAttachments[qIdx] && (
                    <div className="relative inline-block border border-slate-200 rounded-2xl overflow-hidden shadow-sm bg-slate-50">
                      <img
                        src={essayAttachments[qIdx]}
                        alt="Ảnh bài làm viết tay"
                        className="max-h-60 rounded-2xl object-contain"
                      />
                      {!isSubmitted && (
                        <button
                          type="button"
                          onClick={() =>
                            setEssayAttachments((prev) => {
                              const next = { ...prev };
                              delete next[qIdx];
                              return next;
                            })
                          }
                          className="absolute top-2 right-2 p-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl shadow-md cursor-pointer transition-all"
                          title="Xóa ảnh đính kèm"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Rubric */}
              {q.rubric && q.rubric.length > 0 && (
                <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                  <span className="text-[11px] font-extrabold text-slate-700 block uppercase tracking-wider">
                    Tiêu chí chấm điểm tự luận (Barem Rubric):
                  </span>
                  <div className="space-y-1.5">
                    {q.rubric.map((r) => (
                      <div
                        key={r.step}
                        className="flex items-center justify-between text-xs p-2 bg-white rounded-xl border border-slate-200/80"
                      >
                        <span className="text-slate-700 font-medium">
                          <b>Bước {r.step}:</b> {r.description}
                        </span>
                        <span className="font-black text-blue-600 shrink-0 ml-2">
                          +{r.points} điểm
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {q.type === 'multiselect' && (
            <div className="space-y-3">
              <p className="text-xs font-bold text-slate-600">
                Chọn một hoặc nhiều đáp án đúng (tối đa {q.options?.length || 4}):
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(q.options || []).map((opt, oIdx) => {
                  const letter = ['A', 'B', 'C', 'D', 'E', 'F'][oIdx] || `${oIdx + 1}`;
                  const userArr: number[] = Array.isArray(userAnswers[qIdx]) ? userAnswers[qIdx] : [];
                  const isSelected = userArr.includes(oIdx);
                  const correctArr: number[] = Array.isArray((q as any).correct) ? (q as any).correct : [];
                  const isCorrectAnswer = correctArr.includes(oIdx);

                  let styleClass =
                    'bg-slate-50/70 hover:bg-slate-100 border-slate-200 text-slate-700';
                  if (canShowAnswer) {
                    if (isCorrectAnswer) {
                      styleClass =
                        'bg-emerald-50 border-emerald-500 font-bold text-emerald-900';
                    } else if (isSelected && !isCorrectAnswer) {
                      styleClass = 'bg-rose-50 border-rose-500 font-bold text-rose-900';
                    }
                  } else if (isSelected) {
                    styleClass =
                      'bg-indigo-50 border-indigo-600 font-bold text-indigo-900 shadow-sm';
                  }

                  return (
                    <button
                      key={oIdx}
                      type="button"
                      disabled={isSubmitted}
                      onClick={() => {
                        const nextArr = isSelected
                          ? userArr.filter((i) => i !== oIdx)
                          : [...userArr, oIdx];
                        setUserAnswers((prev) => {
                          const next = [...prev];
                          next[qIdx] = nextArr;
                          return next;
                        });
                      }}
                      className={`flex items-start gap-3 p-3 rounded-2xl border text-left text-xs transition-all cursor-pointer ${styleClass}`}
                    >
                      <span
                        className={`w-6 h-6 rounded-lg font-black text-xs flex items-center justify-center shrink-0 ${
                          isSelected
                            ? 'bg-indigo-600 text-white'
                            : 'bg-white border border-slate-300 text-slate-600'
                        }`}
                      >
                        {isSelected ? '✓' : letter}
                      </span>
                      <div className="flex-1 pt-0.5 leading-snug">
                        <LatexRenderer text={opt} />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {q.type === 'grouping' && (
            <div className="space-y-3">
              <p className="text-xs font-bold text-slate-600">
                Phân loại các mục dưới đây vào đúng nhóm tương ứng:
              </p>
              <div className="space-y-2.5">
                {((q as any).items || []).map((item: any, itIdx: number) => {
                  const userChosen = userAnswers[qIdx]?.[item.id];
                  const isCorrect = userChosen === item.categoryId;
                  const isRevealed = canShowAnswer;

                  const correctCategoryName =
                    ((q as any).categories || []).find((c: any) => c.id === item.categoryId)?.name ||
                    item.categoryId;

                  return (
                    <div
                      key={itIdx}
                      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-2xl border text-xs transition-all ${
                        isRevealed
                          ? isCorrect
                            ? 'bg-emerald-50/70 border-emerald-400 text-emerald-950'
                            : 'bg-rose-50/70 border-rose-300 text-rose-950'
                          : 'bg-slate-50 border-slate-200 text-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-2 flex-1">
                        <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
                        <span className="font-semibold text-slate-800">
                          <LatexRenderer text={item.text} />
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          disabled={isSubmitted}
                          value={userChosen || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setUserAnswers((prev) => {
                              const next = [...prev];
                              next[qIdx] = { ...(next[qIdx] || {}), [item.id]: val };
                              return next;
                            });
                          }}
                          className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${
                            isRevealed
                              ? isCorrect
                                ? 'bg-white border-emerald-500 text-emerald-800'
                                : 'bg-white border-rose-400 text-rose-800'
                              : 'bg-white border-slate-300 text-slate-700'
                          }`}
                        >
                          <option value="">-- Chọn nhóm phân loại --</option>
                          {((q as any).categories || []).map((cat: any) => (
                            <option key={cat.id} value={cat.id}>
                              {cat.name}
                            </option>
                          ))}
                        </select>

                        {isRevealed && !isCorrect && (
                          <span className="text-[11px] font-bold text-emerald-700 bg-emerald-100/80 px-2 py-0.5 rounded-lg">
                            Đúng: {correctCategoryName}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {q.type === 'error_identification' && (
            <div className="space-y-3">
              <p className="text-xs font-bold text-slate-600">
                Nhấp chọn phần gạch chân bị sai trong câu và điền phương án sửa lại:
              </p>
              <div className="flex flex-wrap gap-2.5 pt-1">
                {((q as any).underlines || []).map((und: any, uIdx: number) => {
                  const isSelected = userAnswers[qIdx]?.selectedUnderline === und.id;
                  const isCheckedPractice = runnerMode === 'practice' && checkedPractice[qIdx];
                  const isRevealed = isSubmitted || isCheckedPractice;

                  let btnStyle = 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100';
                  if (isRevealed) {
                    if (und.isError) {
                      btnStyle = 'bg-emerald-50 border-emerald-500 text-emerald-900 font-extrabold shadow-sm';
                    } else if (isSelected && !und.isError) {
                      btnStyle = 'bg-rose-50 border-rose-500 text-rose-900 line-through';
                    }
                  } else if (isSelected) {
                    btnStyle = 'bg-rose-50 border-rose-500 text-rose-700 font-bold shadow-sm';
                  }

                  return (
                    <button
                      key={uIdx}
                      type="button"
                      disabled={isSubmitted}
                      onClick={() => {
                        setUserAnswers((prev) => {
                          const next = [...prev];
                          next[qIdx] = { ...(next[qIdx] || {}), selectedUnderline: und.id };
                          return next;
                        });
                      }}
                      className={`px-3 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${btnStyle}`}
                    >
                      <span className="font-black mr-1.5 text-slate-400">[{und.id}]</span>
                      <span className="underline decoration-slate-400 underline-offset-4 font-bold">{und.text}</span>
                    </button>
                  );
                })}
              </div>

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <span className="text-xs font-bold text-slate-700 shrink-0">
                    Sửa lại thành:
                  </span>
                  <input
                    type="text"
                    disabled={isSubmitted}
                    placeholder="Điền từ/cụm từ đúng sau khi sửa..."
                    value={userAnswers[qIdx]?.correction || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setUserAnswers((prev) => {
                        const next = [...prev];
                        next[qIdx] = { ...(next[qIdx] || {}), correction: val };
                        return next;
                      });
                    }}
                    className="flex-1 max-w-sm px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {canShowAnswer &&
                  (q as any).correctCorrection && (
                    <div className="text-xs pt-1 flex items-center gap-1.5 text-emerald-800 font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Đáp án sửa chuẩn: {(q as any).correctCorrection}</span>
                    </div>
                  )}
              </div>
            </div>
          )}
        </div>

        {/* Practice Mode check button */}
        {runnerMode === 'practice' && !isSubmitted && (
          <div className="pt-2 flex items-center justify-between gap-3 border-t border-slate-100">
            {!checkedPractice[qIdx] ? (
              <button
                type="button"
                onClick={() => {
                  setCheckedPractice((prev) => {
                    const next = [...prev];
                    next[qIdx] = true;
                    return next;
                  });
                }}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Kiểm tra đáp án</span>
              </button>
            ) : (
              <div className="flex items-center gap-3">
                <span className="px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 font-extrabold text-xs flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" />
                  <span>Đã kiểm tra</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setCheckedPractice((prev) => {
                      const next = [...prev];
                      next[qIdx] = false;
                      return next;
                    });
                  }}
                  className="text-xs font-bold text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  Làm lại câu này
                </button>

                {/* Nút Hỏi LCAI trợ giúp học sinh (chỉ khả dụng ở chế độ luyện tập khi đề cho phép, cấm ở thi thử) */}
                {isAiAllowedNow && (
                <button
                  type="button"
                  onClick={() => {
                    const letterMap = ['A', 'B', 'C', 'D'];
                    const userAns = userAnswers[qIdx];
                    let userAnsText = '';
                    if (q.type === 'multiple') {
                      userAnsText = userAns !== null && userAns !== undefined ? `${letterMap[userAns] || userAns}` : 'Chưa chọn';
                    } else if (q.type === 'truefalse') {
                      userAnsText = Array.isArray(userAns) ? userAns.map((v, i) => `${letterMap[i]}: ${v ? 'Đúng' : 'Sai'}`).join(', ') : 'Chưa chọn';
                    } else {
                      userAnsText = String(userAns || 'Chưa nhập');
                    }

                    let promptText = `Em cần giải thích chi tiết câu hỏi này:\n`;
                    promptText += `• Câu hỏi: ${q.question}\n`;
                    if (q.options && q.options.length > 0) {
                      promptText += `• Các lựa chọn: ${q.options.map((opt, i) => `${letterMap[i]}. ${opt}`).join(' | ')}\n`;
                    }
                    if ((q as any).correct !== undefined) {
                      const corr = (q as any).correct;
                      const corrText = typeof corr === 'number' ? (letterMap[corr] || corr) : JSON.stringify(corr);
                      promptText += `• Đáp án chuẩn của đề: ${corrText}\n`;
                    }
                    promptText += `• Lựa chọn/câu trả lời của em: ${userAnsText}\n`;
                    if (q.explanation) {
                      promptText += `• Lời giải có sẵn: ${q.explanation}\n`;
                    }
                    promptText += `Nhờ LCAI hướng dẫn phương pháp giải, phân tích vì sao đáp án đúng và giúp em củng cố kiến thức nhé!`;

                    const doAsk = () => {
                      if (typeof (window as any).LCAI_Assistant?.toggle === 'function') {
                        (window as any).LCAI_Assistant.toggle();
                        const inp = (document.getElementById('ai-input') || document.getElementById('nd-ai-input')) as HTMLInputElement;
                        if (inp) {
                          inp.value = promptText;
                          (window as any).LCAI_Assistant.send?.();
                        }
                      } else if (typeof (window as any).eduAI_ask === 'function') {
                        (window as any).eduAI_ask(promptText);
                      } else {
                        window.dispatchEvent(new CustomEvent('lcai-open-assistant', { detail: { prompt: promptText } }));
                        if (onToast) onToast('Đã gửi câu hỏi sang Trợ lý LCAI!', true);
                      }
                    };

                    doAsk();
                  }}
                  className="px-3 py-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-extrabold text-xs rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
                  title="Gửi câu hỏi và kết quả làm bài sang LCAI để được hướng dẫn giải chi tiết"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span>Hỏi LCAI</span>
                </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Explanation in review mode or practice checked mode */}
        {canShowAnswer && q.explanation && (
          <div className="p-4 bg-indigo-50/80 rounded-2xl border border-indigo-100 text-xs space-y-1 animate-in fade-in">
            <span className="font-extrabold text-indigo-900 block">Lời giải chi tiết:</span>
            <div className="text-indigo-950 leading-relaxed font-normal">
              <LatexRenderer text={q.explanation} />
            </div>
          </div>
        )}
      </div>
    );
  };

  // Display school fallback
  let displaySchool = school || '';
  if (!displaySchool || displaySchool === 'LC Edu') {
    displaySchool = 'LC Edu';
  }

  // Format created date
  let createdDateFormatted = '';
  if (createdAt) {
    try {
      if (typeof createdAt.toDate === 'function') {
        createdDateFormatted = createdAt.toDate().toLocaleDateString('vi-VN');
      } else if (createdAt.seconds) {
        createdDateFormatted = new Date(createdAt.seconds * 1000).toLocaleDateString('vi-VN');
      } else {
        const d = new Date(createdAt);
        if (!isNaN(d.getTime())) {
          createdDateFormatted = d.toLocaleDateString('vi-VN');
        }
      }
    } catch {
      createdDateFormatted = '';
    }
  }

  return (
    <div className={`space-y-4 animate-in fade-in ${!isSubmitted ? 'pb-32 md:pb-28' : 'pb-16'}`}>
      {/* Top Banner */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-black uppercase">
              {isStudentMode ? 'Phòng thi trực tuyến' : 'Chế độ thử làm đề'}
            </span>
            {currentVariantCode && (
              <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-black uppercase tracking-wider">
                MÃ ĐỀ: {currentVariantCode}
              </span>
            )}
            {subject && <span className="text-xs font-bold text-slate-500">• {subject}</span>}
            {grade && <span className="text-xs font-bold text-slate-500">• {grade}</span>}
            {examType && <span className="text-xs font-bold text-slate-500">• {examType}</span>}
            {year && <span className="text-xs font-bold text-slate-500">• Năm học {year}</span>}
          </div>
          <h1 className="text-lg md:text-2xl font-black text-slate-900 leading-tight">
            {quizTitle || 'Đề kiểm tra trực tuyến'}
          </h1>
          <div className="flex items-center gap-3 text-xs text-slate-400 font-medium mt-1.5 flex-wrap">
            {author && (
              <span>
                Người ra đề: <strong className="text-slate-700 font-bold">{author}</strong>
              </span>
            )}
            {displaySchool && (
              <>
                <span>•</span>
                <span>
                  Nơi tạo đề: <strong className="text-slate-700 font-bold">{displaySchool}</strong>
                </span>
              </>
            )}
            {createdDateFormatted && (
              <>
                <span>•</span>
                <span>
                  Ngày tạo: <strong className="text-slate-700 font-bold">{createdDateFormatted}</strong>
                </span>
              </>
            )}
          </div>
        </div>

        {/* Mode Indicators (Khóa chuyển chế độ giữa chừng) */}
        <div className="flex items-center gap-3 flex-wrap">
          {/* Switcher giữa Đề tệp + Phiếu và Soạn tương tác nếu có chế độ both */}
          {examDisplayMode === 'both' && isFileExam && (
            <div className="flex items-center bg-slate-100 p-0.5 rounded-2xl border border-slate-200 text-xs font-bold">
              <button
                type="button"
                onClick={() => setActiveExamViewMode('file_sheet')}
                className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                  activeExamViewMode === 'file_sheet'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                📄 Đề tệp + Phiếu
              </button>
              <button
                type="button"
                onClick={() => setActiveExamViewMode('interactive')}
                className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                  activeExamViewMode === 'interactive'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                📝 Câu hỏi tương tác
              </button>
            </div>
          )}

          <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-2xl text-xs font-bold">
            <span
              className={`px-3 py-1.5 rounded-xl ${
                runnerMode === 'exam'
                  ? 'bg-rose-50 text-rose-700 font-extrabold border border-rose-200'
                  : 'bg-emerald-50 text-emerald-700 font-extrabold border border-emerald-200'
              }`}
            >
              {runnerMode === 'exam' ? '⏱️ Thi thử' : '📖 Luyện tập'}
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-white text-blue-600 shadow-xs font-extrabold border border-slate-200">
              {testSamplingMode === 'matrix' ? `Ma trận (${matrixDuration}p)` : `Tất cả câu (${fullDuration}p)`}
            </span>
          </div>

          {isSubmitted ? (
            <div className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-2xl font-black text-sm shadow-sm">
              <Trophy className="w-4 h-4 text-amber-300" />
              <span>{finalScore10}/10đ</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-2xl font-mono text-sm font-black shadow-inner">
              <TimerIcon className="w-4 h-4 text-amber-400" />
              <span>{formatTimer(secondsRemaining)}</span>
            </div>
          )}

          {!isSubmitted ? (
            <button
              type="button"
              onClick={() => setShowSubmitConfirmModal(true)}
              className="flex items-center gap-1.5 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl shadow-md shadow-emerald-500/20 transition-all cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Nộp bài</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowResultModal(true)}
                className="flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs rounded-xl transition-all cursor-pointer shadow-xs"
              >
                <Trophy className="w-3.5 h-3.5 text-amber-400" />
                <span>Bảng điểm</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsReviewMode(false);
                  initSession(testSamplingMode);
                }}
                className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl transition-all cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Làm lại</span>
              </button>
            </div>
          )}

          {linkedLessonId && (
            <a
              href={`/learn/${encodeURIComponent(linkedLessonId)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-extrabold text-xs rounded-xl border border-emerald-200 shadow-xs transition-all cursor-pointer"
              title={`Xem bài học lý thuyết liên kết: ${linkedLessonTitle || linkedLessonId}`}
            >
              <GraduationCap className="w-4 h-4 text-emerald-600" />
              <span>Xem bài học</span>
              <ExternalLink className="w-3 h-3 text-emerald-500" />
            </a>
          )}

          {onBack && (
            <button
              type="button"
              onClick={() => {
                if (!isSubmitted && activeQuestions.length > 0) {
                  setShowExitConfirmModal(true);
                } else if (onBack) {
                  onBack();
                }
              }}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all cursor-pointer"
            >
              Quay lại
            </button>
          )}
        </div>
      </div>

      {/* Review / Result Banner after submission */}
      {isSubmitted && (
        <div className={`p-4 rounded-3xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
          effectiveAllowReview
            ? 'bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200 text-blue-950'
            : 'bg-amber-50 border-amber-200 text-amber-950'
        }`}>
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
              effectiveAllowReview ? 'bg-blue-600 text-white' : 'bg-amber-500 text-white'
            }`}>
              {effectiveAllowReview ? <Eye className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
            </div>
            <div>
              <div className="font-black text-sm">
                {effectiveAllowReview
                  ? 'Chế độ xem lại bài làm chi tiết'
                  : 'Đã hoàn thành bài thi • Xem điểm số'}
              </div>
              <div className="opacity-80 mt-0.5">
                {effectiveAllowReview
                  ? `Điểm đạt: ${finalScore10}/10 • Đúng: ${countCorrect}/${activeQuestions.length} câu • Thời gian hoàn thành: ${timeSpentStr}`
                  : 'Đề thi này không cho phép xem lại chi tiết bài làm & lời giải theo thiết lập của giáo viên.'}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 self-end sm:self-center shrink-0 flex-wrap">
            {linkedLessonId && (
              <a
                href={`/learn/${encodeURIComponent(linkedLessonId)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
                title={`Ôn tập bài học lý thuyết liên kết: ${linkedLessonTitle || linkedLessonId}`}
              >
                <GraduationCap className="w-3.5 h-3.5 text-white" />
                <span>Xem bài học</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => setShowResultModal(true)}
              className="px-3.5 py-1.5 bg-white text-slate-800 font-extrabold rounded-xl border border-slate-200 shadow-xs hover:bg-slate-50 transition-all cursor-pointer"
            >
              Bảng điểm
            </button>
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="px-3.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-extrabold rounded-xl border border-rose-200 transition-all cursor-pointer"
              >
                Thoát phòng thi
              </button>
            )}
          </div>
        </div>
      )}

      {activeQuestions.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-slate-200 text-slate-400 space-y-3">
          <Layers className="w-10 h-10 mx-auto text-slate-300" />
          <p className="font-extrabold text-sm text-slate-700">Đề thi chưa có câu hỏi nào.</p>
        </div>
      ) : activeExamViewMode === 'file_sheet' && isFileExam ? (
        /* GIAO DIỆN ĐẶC QUYỀN: ĐỀ THI DẠNG TỆP (WORD/PDF/ẢNH) + PHIẾU TRẢ LỜI CỐ ĐỊNH TRANG, CUỘN NỘI BỘ THÀNH PHẦN */
        <div className="flex flex-col gap-3">
          {/* Thanh chuyển Tab trên Mobile */}
          <div className="flex md:hidden items-center p-1 bg-slate-100 rounded-2xl border border-slate-200 text-xs font-bold">
            <button
              type="button"
              onClick={() => setMobileActiveTab('document')}
              className={`flex-1 py-2 rounded-xl text-center transition-all cursor-pointer ${
                mobileActiveTab === 'document' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600'
              }`}
            >
              📄 Đề thi ({activeDocumentType?.toUpperCase()})
            </button>
            <button
              type="button"
              onClick={() => setMobileActiveTab('sheet')}
              className={`flex-1 py-2 rounded-xl text-center transition-all cursor-pointer ${
                mobileActiveTab === 'sheet' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600'
              }`}
            >
              📝 Phiếu trả lời ({userAnswers.filter((a) => a !== null && a !== undefined).length}/{activeQuestions.length})
            </button>
          </div>

          {/* Khung chia 2 cột Split View: Trái là File Đề, Phải là Phiếu Trả Lời */}
          <div className="h-[calc(100vh-175px)] min-h-[580px] flex flex-col md:flex-row gap-4 overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm">
            {/* Cột Trái: Trình đọc File đề thi (DOCX / PDF / Ảnh) cuộn nội bộ */}
            <div
              className={`flex-1 min-h-0 h-full overflow-hidden flex flex-col ${
                mobileActiveTab === 'sheet' ? 'hidden md:flex' : 'flex'
              }`}
            >
              <DocumentViewer
                fileUrl={activeDocumentUrl}
                fileName={activeDocumentName}
                fileType={activeDocumentType as any}
                allowDownload={attachedDocument?.allowDownload}
                className="w-full h-full border-none rounded-none"
              />
            </div>

            {/* Cột Phải: Phiếu Trả Lời (Answer Sheet / Bubble Sheet) cuộn nội bộ */}
            <div
              className={`w-full md:w-[420px] lg:w-[460px] shrink-0 h-full min-h-0 flex flex-col overflow-hidden bg-slate-50/70 border-t md:border-t-0 md:border-l border-slate-200 ${
                mobileActiveTab === 'document' ? 'hidden md:flex' : 'flex'
              }`}
            >
              {/* Header Phiếu Trả Lời */}
              <div className="p-4 bg-white border-b border-slate-200/80 shrink-0">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-sm text-slate-900">Phiếu Trả Lời</span>
                    {currentVariantCode && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-50 text-amber-800 border border-amber-200">
                        Mã {currentVariantCode}
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-bold text-slate-500">
                    Đã làm: <strong className="text-blue-600">{userAnswers.filter((a) => a !== null && a !== undefined).length}</strong> / {activeQuestions.length} câu
                  </span>
                </div>

                {/* Thanh Progress Bar */}
                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 transition-all duration-300 rounded-full"
                    style={{
                      width: `${(userAnswers.filter((a) => a !== null && a !== undefined).length / (activeQuestions.length || 1)) * 100}%`,
                    }}
                  />
                </div>
              </div>

              {/* Danh sách câu hỏi cuộn nội bộ bên trong Phiếu trả lời */}
              <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3">
                {activeQuestions.map((q, qIdx) => {
                  const isMultiple = q.type === 'multiple';
                  const mQ = q as any;
                  const userChoice = userAnswers[qIdx];
                  const hasAnswered = userChoice !== null && userChoice !== undefined;
                  const isFlagged = Boolean(flagged[qIdx]);

                  const canShowAnswer =
                    isInspectionMode ||
                    (isSubmitted && effectiveAllowReview) ||
                    (runnerMode === 'practice' && checkedPractice[qIdx]);

                  const isCorrect = isMultiple
                    ? userChoice === mQ.correct
                    : false;

                  return (
                    <div
                      key={qIdx}
                      className={`p-3 bg-white rounded-2xl border transition-all shadow-2xs space-y-2.5 ${
                        isFlagged
                          ? 'border-amber-300 ring-2 ring-amber-400/20'
                          : hasAnswered
                          ? 'border-blue-200/90'
                          : 'border-slate-200/80 hover:border-slate-300'
                      }`}
                    >
                      {/* Hàng trên: Số câu + Nút cắm cờ + Nút kiểm tra (Luyện tập) */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="w-7 h-7 rounded-xl bg-slate-900 text-white text-xs font-extrabold flex items-center justify-center">
                            {qIdx + 1}
                          </span>
                          <span className="text-xs font-bold text-slate-800">
                            Câu {qIdx + 1}
                          </span>
                          {q.points !== undefined && (
                            <span className="text-[10px] font-semibold text-slate-400">
                              ({q.points}đ)
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          {/* Nút Cắm cờ */}
                          <button
                            type="button"
                            onClick={() => {
                              setFlagged((prev) => {
                                const next = [...prev];
                                next[qIdx] = !next[qIdx];
                                return next;
                              });
                            }}
                            className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                              isFlagged
                                ? 'bg-amber-100 text-amber-700'
                                : 'text-slate-400 hover:text-amber-600 hover:bg-slate-100'
                            }`}
                            title={isFlagged ? 'Bỏ cắm cờ' : 'Cắm cờ xem lại'}
                          >
                            <Flag className="w-3.5 h-3.5" />
                          </button>

                          {/* Nút Kiểm tra (Chỉ ở chế độ Luyện tập) */}
                          {runnerMode === 'practice' && !isSubmitted && hasAnswered && (
                            <button
                              type="button"
                              onClick={() => {
                                setCheckedPractice((prev) => {
                                  const next = [...prev];
                                  next[qIdx] = true;
                                  return next;
                                });
                              }}
                              className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-all cursor-pointer ${
                                checkedPractice[qIdx]
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100'
                              }`}
                            >
                              {checkedPractice[qIdx] ? 'Đã kiểm tra' : 'Kiểm tra'}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Các lựa chọn làm bài trên phiếu trả lời (Hỗ trợ tất cả các dạng) */}
                      {isMultiple ? (
                        <div className="flex items-center justify-between gap-2 pt-1">
                          {['A', 'B', 'C', 'D'].map((letter, optIdx) => {
                            const isSelected = userChoice === optIdx;
                            const isCorrectOpt = mQ.correct === optIdx;

                            let btnStyle = 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100';

                            if (canShowAnswer) {
                              if (isCorrectOpt) {
                                btnStyle = 'bg-emerald-600 text-white border-emerald-600 font-black shadow-xs ring-2 ring-emerald-400/30';
                              } else if (isSelected && !isCorrectOpt) {
                                btnStyle = 'bg-rose-600 text-white border-rose-600 font-black shadow-xs ring-2 ring-rose-400/30';
                              } else {
                                btnStyle = 'bg-slate-100 text-slate-400 border-slate-200 opacity-60';
                              }
                            } else if (isSelected) {
                              btnStyle = 'bg-blue-600 text-white border-blue-600 font-black shadow-xs ring-2 ring-blue-400/30 scale-102';
                            }

                            return (
                              <button
                                key={letter}
                                type="button"
                                disabled={isSubmitted}
                                onClick={() => {
                                  setUserAnswers((prev) => {
                                    const next = [...prev];
                                    next[qIdx] = optIdx;
                                    return next;
                                  });
                                  emitStudentActionLog('answer', { questionIndex: qIdx, answer: optIdx });
                                }}
                                className={`flex-1 py-2 rounded-xl text-xs font-black border transition-all cursor-pointer text-center ${btnStyle}`}
                              >
                                {letter}
                              </button>
                            );
                          })}
                        </div>
                      ) : q.type === 'truefalse' ? (
                        /* ĐÚNG / SAI 4 Ý a, b, c, d CHUẨN GDPT 2018 */
                        <div className="space-y-1.5 pt-1">
                          <div className="grid grid-cols-2 gap-1.5">
                            {['a', 'b', 'c', 'd'].map((sub, sIdx) => {
                              const curAns = Array.isArray(userChoice) ? userChoice[sIdx] : undefined;
                              const correctAnswers = (q as any).correctAnswers || [];
                              const isTrueCorrect = correctAnswers[sIdx] === true;
                              const isFalseCorrect = correctAnswers[sIdx] === false;

                              let trueBtnStyle = 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100';
                              let falseBtnStyle = 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100';

                              if (canShowAnswer) {
                                if (isTrueCorrect) {
                                  trueBtnStyle = 'bg-emerald-600 text-white border-emerald-600 font-black shadow-xs';
                                } else if (curAns === true && !isTrueCorrect) {
                                  trueBtnStyle = 'bg-rose-600 text-white border-rose-600 font-black shadow-xs';
                                }
                                if (isFalseCorrect) {
                                  falseBtnStyle = 'bg-emerald-600 text-white border-emerald-600 font-black shadow-xs';
                                } else if (curAns === false && !isFalseCorrect) {
                                  falseBtnStyle = 'bg-rose-600 text-white border-rose-600 font-black shadow-xs';
                                }
                              } else {
                                if (curAns === true) {
                                  trueBtnStyle = 'bg-purple-600 text-white border-purple-600 font-black shadow-xs ring-2 ring-purple-400/30';
                                }
                                if (curAns === false) {
                                  falseBtnStyle = 'bg-rose-600 text-white border-rose-600 font-black shadow-xs ring-2 ring-rose-400/30';
                                }
                              }

                              return (
                                <div key={sIdx} className="flex items-center justify-between p-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs">
                                  <span className="font-mono font-bold text-slate-700 pl-1">{sub})</span>
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={isSubmitted}
                                      onClick={() => {
                                        setUserAnswers((prev) => {
                                          const next = [...prev];
                                          const currentArr = Array.isArray(next[qIdx]) ? [...next[qIdx]] : [null, null, null, null];
                                          currentArr[sIdx] = true;
                                          next[qIdx] = currentArr;
                                          return next;
                                        });
                                        emitStudentActionLog('answer', { questionIndex: qIdx, subIndex: sIdx, answer: true });
                                      }}
                                      className={`px-2 py-1 rounded-lg text-[11px] font-black border transition-all cursor-pointer ${trueBtnStyle}`}
                                    >
                                      Đúng
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isSubmitted}
                                      onClick={() => {
                                        setUserAnswers((prev) => {
                                          const next = [...prev];
                                          const currentArr = Array.isArray(next[qIdx]) ? [...next[qIdx]] : [null, null, null, null];
                                          currentArr[sIdx] = false;
                                          next[qIdx] = currentArr;
                                          return next;
                                        });
                                        emitStudentActionLog('answer', { questionIndex: qIdx, subIndex: sIdx, answer: false });
                                      }}
                                      className={`px-2 py-1 rounded-lg text-[11px] font-black border transition-all cursor-pointer ${falseBtnStyle}`}
                                    >
                                      Sai
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ) : q.type === 'short' ? (
                        /* ĐIỀN SỐ / TRẢ LỜI NGẮN */
                        <div className="space-y-1.5 pt-1">
                          <input
                            type="text"
                            disabled={isSubmitted}
                            value={userAnswers[qIdx] || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setUserAnswers((prev) => {
                                const next = [...prev];
                                next[qIdx] = val;
                                return next;
                              });
                            }}
                            placeholder="Nhập số kết quả (Ví dụ: 3.14, -5, 1/2)..."
                            className="w-full px-3 py-1.5 bg-white border border-emerald-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                          />
                        </div>
                      ) : q.type === 'multiselect' ? (
                        /* NHIỀU ĐÁP ÁN ĐÚNG */
                        <div className="space-y-1.5 pt-1">
                          <div className="flex items-center gap-2">
                            {['A', 'B', 'C', 'D'].map((letter, optIdx) => {
                              const curArr = Array.isArray(userChoice) ? userChoice : [];
                              const isSelected = curArr.includes(optIdx);
                              const correctList = Array.isArray((q as any).correct) ? (q as any).correct : [];
                              const isCorrectOpt = correctList.includes(optIdx);

                              let btnStyle = 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100';
                              if (canShowAnswer) {
                                if (isCorrectOpt) {
                                  btnStyle = 'bg-emerald-600 text-white border-emerald-600 font-black shadow-xs ring-2 ring-emerald-400/30';
                                } else if (isSelected && !isCorrectOpt) {
                                  btnStyle = 'bg-rose-600 text-white border-rose-600 font-black shadow-xs ring-2 ring-rose-400/30';
                                }
                              } else if (isSelected) {
                                btnStyle = 'bg-indigo-600 text-white border-indigo-600 font-black shadow-xs ring-2 ring-indigo-400/30';
                              }

                              return (
                                <button
                                  key={letter}
                                  type="button"
                                  disabled={isSubmitted}
                                  onClick={() => {
                                    setUserAnswers((prev) => {
                                      const next = [...prev];
                                      const list = Array.isArray(next[qIdx]) ? [...next[qIdx]] : [];
                                      const pos = list.indexOf(optIdx);
                                      if (pos > -1) list.splice(pos, 1);
                                      else list.push(optIdx);
                                      list.sort((a, b) => a - b);
                                      next[qIdx] = list;
                                      return next;
                                    });
                                  }}
                                  className={`flex-1 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer text-center ${btnStyle}`}
                                >
                                  {letter}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : q.type === 'essay' ? (
                        /* TỰ LUẬN */
                        <div className="space-y-1.5 pt-1">
                          <textarea
                            rows={3}
                            disabled={isSubmitted}
                            value={userAnswers[qIdx] || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setUserAnswers((prev) => {
                                const next = [...prev];
                                next[qIdx] = val;
                                return next;
                              });
                            }}
                            placeholder="Nhập bài làm tự luận hoặc lời giải của em tại đây..."
                            className="w-full p-2.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                        </div>
                      ) : q.type === 'matching' ? (
                        /* NỐI CẶP */
                        <div className="space-y-1.5 pt-1">
                          <div className="grid grid-cols-2 gap-1.5">
                            {((q as any).pairs || []).map((p: any, pIdx: number) => {
                              const chosen = userChoice?.[p.id] || '';
                              return (
                                <div key={p.id || pIdx} className="flex items-center gap-1.5 bg-slate-50 p-1.5 rounded-xl border border-slate-200 text-xs">
                                  <span className="font-bold text-slate-700 pl-1">{p.left || pIdx + 1} ➔</span>
                                  <input
                                    type="text"
                                    disabled={isSubmitted}
                                    value={chosen}
                                    onChange={(e) => {
                                      const val = e.target.value.toUpperCase();
                                      setUserAnswers((prev) => {
                                        const next = [...prev];
                                        const curObj = typeof next[qIdx] === 'object' && next[qIdx] !== null ? { ...next[qIdx] } : {};
                                        curObj[p.id] = val;
                                        next[qIdx] = curObj;
                                        return next;
                                      });
                                    }}
                                    placeholder="Chọn..."
                                    className="w-full px-2 py-0.5 text-xs font-bold text-center bg-white border border-orange-200 rounded-lg focus:outline-none"
                                  />
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ) : q.type === 'cloze' ? (
                        /* ĐIỀN KHUYẾT */
                        <div className="space-y-1.5 pt-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {((q as any).blanks || []).map((b: any, bIdx: number) => {
                              const textVal = userChoice?.[b.id] || '';
                              return (
                                <div key={b.id || bIdx} className="flex items-center gap-1 bg-slate-50 p-1.5 rounded-xl border border-slate-200 text-xs flex-1 min-w-[110px]">
                                  <span className="font-bold text-teal-700">[{b.id || bIdx + 1}]:</span>
                                  <input
                                    type="text"
                                    disabled={isSubmitted}
                                    value={textVal}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setUserAnswers((prev) => {
                                        const next = [...prev];
                                        const curObj = typeof next[qIdx] === 'object' && next[qIdx] !== null ? { ...next[qIdx] } : {};
                                        curObj[b.id] = val;
                                        next[qIdx] = curObj;
                                        return next;
                                      });
                                    }}
                                    placeholder="Từ điền..."
                                    className="w-full px-2 py-0.5 text-xs font-bold bg-white border border-teal-200 rounded-lg focus:outline-none"
                                  />
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <div className="text-[11px] text-slate-500 italic py-1">
                          Dạng câu: <strong className="text-slate-700">{q.type}</strong>
                        </div>
                      )}

                      {/* Hiển thị Đáp án đúng & Lời giải chi tiết khi được phép */}
                      {canShowAnswer && (() => {
                        let isAnswerCorrect = false;
                        let answerSummary = '';

                        if (q.type === 'multiple') {
                          isAnswerCorrect = userChoice === mQ.correct;
                          answerSummary = `Đáp án đúng: ${['A', 'B', 'C', 'D'][mQ.correct] || mQ.correct}`;
                        } else if (q.type === 'truefalse') {
                          const cAns = (q as any).correctAnswers || [];
                          isAnswerCorrect = Array.isArray(userChoice) && cAns.every((ans: boolean, i: number) => userChoice[i] === ans);
                          answerSummary = `Đáp án: ${['a', 'b', 'c', 'd'].map((k, i) => `${k}: ${cAns[i] ? 'Đ' : 'S'}`).join(' • ')}`;
                        } else if (q.type === 'short') {
                          const normUser = normalizeShortDecimalAnswer(String(userChoice || ''));
                          const normKey = normalizeShortDecimalAnswer(String((q as any).correct || ''));
                          isAnswerCorrect = Boolean(normUser && normKey && normUser === normKey);
                          answerSummary = `Đáp án chuẩn: ${(q as any).correct || 'Chưa đặt'}`;
                        } else if (q.type === 'multiselect') {
                          const cList = Array.isArray((q as any).correct) ? [...(q as any).correct].sort() : [];
                          const uList = Array.isArray(userChoice) ? [...userChoice].sort() : [];
                          isAnswerCorrect = cList.length > 0 && cList.length === uList.length && cList.every((v, i) => v === uList[i]);
                          answerSummary = `Đáp án đúng: ${cList.map((i: number) => ['A', 'B', 'C', 'D'][i] || i).join(', ')}`;
                        } else if (q.type === 'essay') {
                          isAnswerCorrect = true;
                          answerSummary = `Barem / Hướng dẫn: ${(q as any).correct || 'Giáo viên chấm bài'}`;
                        } else if (q.type === 'matching') {
                          const pairs = (q as any).pairs || [];
                          isAnswerCorrect = pairs.length > 0 && pairs.every((p: any) => userChoice?.[p.id] === p.right);
                          answerSummary = `Đáp án: ${pairs.map((p: any) => `${p.left}➔${p.right}`).join(', ')}`;
                        } else if (q.type === 'cloze') {
                          const blanks = (q as any).blanks || [];
                          isAnswerCorrect = blanks.length > 0 && blanks.every((b: any) => String(userChoice?.[b.id] || '').trim().toLowerCase() === String(b.correct || '').trim().toLowerCase());
                          answerSummary = `Đáp án: ${blanks.map((b: any) => `[${b.id}]: ${b.correct}`).join(' • ')}`;
                        } else {
                          answerSummary = `Dạng câu: ${q.type}`;
                        }

                        return (
                          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/90 text-xs space-y-1.5 animate-in fade-in duration-150">
                            <div className="flex items-center justify-between flex-wrap gap-1">
                              <span className="font-bold text-slate-700 flex items-center gap-1.5">
                                {isAnswerCorrect ? (
                                  <span className="text-emerald-600 flex items-center gap-1 font-extrabold">
                                    <CheckCircle2 className="w-4 h-4" /> Đúng
                                  </span>
                                ) : (
                                  <span className="text-rose-600 flex items-center gap-1 font-extrabold">
                                    <XCircle className="w-4 h-4" /> Sai
                                  </span>
                                )}
                              </span>
                              <span className="font-extrabold text-blue-700">
                                {answerSummary}
                              </span>
                            </div>

                            {/* Lời giải chi tiết từ giáo viên */}
                            {q.explanation && q.explanation.trim().length > 0 && (
                              <div className="pt-2 border-t border-slate-200/80">
                                <span className="font-extrabold text-indigo-900 block mb-1 text-[11px]">
                                  💡 Lời giải chi tiết:
                                </span>
                                <div className="text-slate-800 leading-relaxed font-normal text-xs bg-white p-2.5 rounded-xl border border-slate-100">
                                  <LatexRenderer text={q.explanation} />
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  );
                })}
              </div>

              {/* Footer Phiếu Trả Lời: Nút Nộp Bài */}
              <div className="p-3 bg-white border-t border-slate-200 shrink-0">
                {!isSubmitted ? (
                  <button
                    type="button"
                    onClick={() => setShowSubmitConfirmModal(true)}
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Send className="w-4 h-4" />
                    <span>Nộp bài thi ngay</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowResultModal(true)}
                    className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Trophy className="w-4 h-4 text-amber-400" />
                    <span>Xem lại bảng điểm</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-5 items-start">
          {/* Main Question Display (3 cols) */}
          <div className="lg:col-span-3 space-y-4">
            {currentPassage && passageQuestions.length > 0 ? (
              <div className="space-y-4">
                {/* Shared Passage Box */}
                <div className="p-6 bg-gradient-to-b from-indigo-50/70 to-white rounded-3xl border-2 border-indigo-200/90 shadow-sm space-y-4">
                  <div className="flex items-center justify-between border-b border-indigo-100 pb-3 flex-wrap gap-2">
                    <span className="flex items-center gap-2 text-xs font-black uppercase text-indigo-900 tracking-wider">
                      <BookOpen className="w-4 h-4 text-indigo-600" />
                      <span>{currentPassage.title || 'Ngữ liệu chung'}</span>
                    </span>
                    <span className="text-[11px] font-bold text-indigo-700 bg-indigo-100/90 px-3 py-1 rounded-full">
                      Áp dụng cho các câu từ {passageQuestions[0].idx + 1} đến{' '}
                      {passageQuestions[passageQuestions.length - 1].idx + 1} ({passageQuestions.length} câu)
                    </span>
                  </div>

                  <div className="text-xs text-slate-800 leading-relaxed font-normal">
                    <LatexRenderer text={currentPassage.content} />
                  </div>

                  {currentPassage.imageUrl && (
                    <div className="rounded-xl overflow-hidden border border-indigo-100 max-h-72 bg-white flex items-center justify-center">
                      <img
                        src={currentPassage.imageUrl}
                        alt="Hình ngữ liệu"
                        className="max-h-72 object-contain"
                      />
                    </div>
                  )}
                  {currentPassage.audioUrl && (
                    <AudioPlayer
                      url={currentPassage.audioUrl}
                      maxPlays={currentPassage.maxAudioPlays}
                    />
                  )}
                  {currentPassage.videoUrl && <VideoEmbed url={currentPassage.videoUrl} />}
                </div>

                {/* All Questions belonging to this Passage rendered on the SAME page (không tách trang) */}
                <div className="space-y-4">
                  {passageQuestions.map(({ q, idx }) => renderSingleQuestion(q, idx))}
                </div>

                {/* Navigation for Passage Group (Khi đã nộp bài hiển thị inline) */}
                {isSubmitted && (
                  <div className="bg-white rounded-2xl p-4 border border-slate-200 flex items-center justify-between">
                    <button
                      type="button"
                      disabled={passageQuestions[0].idx === 0}
                      onClick={() => setCurrentIndex(Math.max(0, passageQuestions[0].idx - 1))}
                      className="flex items-center gap-1.5 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl disabled:opacity-40 transition-all cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Phần trước</span>
                    </button>

                    <span className="text-xs font-extrabold text-indigo-900">
                      Chùm câu theo ngữ liệu ({passageQuestions[0].idx + 1} -{' '}
                      {passageQuestions[passageQuestions.length - 1].idx + 1} / {activeQuestions.length})
                    </span>

                    <button
                      type="button"
                      disabled={
                        passageQuestions[passageQuestions.length - 1].idx === activeQuestions.length - 1
                      }
                      onClick={() =>
                        setCurrentIndex(
                          Math.min(
                            activeQuestions.length - 1,
                            passageQuestions[passageQuestions.length - 1].idx + 1
                          )
                        )
                      }
                      className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl disabled:opacity-40 transition-all cursor-pointer"
                    >
                      <span>Phần kế tiếp</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ) : (
              currentQ && (
                <div className="space-y-4">
                  {renderSingleQuestion(currentQ, currentIndex)}

                  {/* Single Question Navigation (Khi đã nộp bài hiển thị inline) */}
                  {isSubmitted && (
                    <div className="bg-white rounded-2xl p-4 border border-slate-200 flex items-center justify-between">
                      <button
                        type="button"
                        disabled={currentIndex === 0}
                        onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
                        className="flex items-center gap-1.5 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl disabled:opacity-40 transition-all cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Câu trước</span>
                      </button>

                      <span className="text-xs font-bold text-slate-400">
                        {currentIndex + 1} / {activeQuestions.length}
                      </span>

                      <button
                        type="button"
                        disabled={currentIndex === activeQuestions.length - 1}
                        onClick={() =>
                          setCurrentIndex((prev) => Math.min(activeQuestions.length - 1, prev + 1))
                        }
                        className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl disabled:opacity-40 transition-all cursor-pointer"
                      >
                        <span>Câu kế tiếp</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              )
            )}
          </div>

          {/* Right Question Map (1 col) */}
          <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-sm space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-extrabold text-slate-900 text-xs uppercase tracking-wider">
                Bản đồ câu hỏi
              </h3>
              <span className="text-[10px] font-bold text-slate-400">
                {countAnswered} / {activeQuestions.length} đã làm
              </span>
            </div>

            {/* Filter tabs on Question Map */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl text-[10px] font-bold text-slate-600">
              <button
                type="button"
                onClick={() => setMapFilter('all')}
                className={`flex-1 py-1 rounded-lg transition-all cursor-pointer text-center ${
                  mapFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-xs font-black'
                    : 'hover:text-slate-900'
                }`}
              >
                Tất cả ({activeQuestions.length})
              </button>
              <button
                type="button"
                onClick={() => setMapFilter('unanswered')}
                className={`flex-1 py-1 rounded-lg transition-all cursor-pointer text-center ${
                  mapFilter === 'unanswered'
                    ? 'bg-white text-amber-900 shadow-xs font-black'
                    : 'hover:text-amber-800'
                }`}
              >
                Chưa làm ({countUnanswered})
              </button>
              <button
                type="button"
                onClick={() => setMapFilter('flagged')}
                className={`flex-1 py-1 rounded-lg transition-all cursor-pointer text-center ${
                  mapFilter === 'flagged'
                    ? 'bg-white text-indigo-900 shadow-xs font-black'
                    : 'hover:text-indigo-800'
                }`}
              >
                Cờ ({countFlagged})
              </button>
            </div>

            <div className="grid grid-cols-5 gap-2 max-h-[55vh] overflow-y-auto pr-1">
              {activeQuestions.map((q, idx) => {
                const isCurrent = currentIndex === idx;
                const isFlag = flagged[idx];
                const hasPassage = Boolean(q.passageId);
                const hasAnswer = isQuestionAnswered(idx);

                // Filter opacity
                const isDimmed =
                  (mapFilter === 'unanswered' && hasAnswer) ||
                  (mapFilter === 'flagged' && !isFlag);

                let bgClass = 'bg-slate-100 text-slate-600 border-slate-200';
                if (isCurrent) {
                  bgClass = 'bg-blue-600 text-white border-blue-600 shadow-sm font-black';
                } else if (hasAnswer) {
                  bgClass = 'bg-emerald-50 text-emerald-700 border-emerald-300 font-bold';
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setCurrentIndex(idx);
                      setTimeout(() => {
                        document.getElementById('question-card-' + idx)?.scrollIntoView({
                          behavior: 'smooth',
                          block: 'center',
                        });
                      }, 50);
                    }}
                    className={`relative h-9 rounded-xl border flex items-center justify-center text-xs font-bold transition-all cursor-pointer ${bgClass} ${
                      isDimmed ? 'opacity-25' : 'opacity-100'
                    }`}
                  >
                    {idx + 1}
                    {isFlag && (
                      <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-500 ring-2 ring-white" />
                    )}
                    {hasPassage && (
                      <span
                        className={`absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-3 h-1 rounded-full ${
                          isCurrent ? 'bg-amber-300' : 'bg-indigo-500'
                        }`}
                        title="Câu thuộc chùm ngữ liệu"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-1.5 text-[11px] font-semibold text-slate-500">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-md bg-emerald-50 border border-emerald-300" />
                <span>Đã trả lời</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-md bg-slate-100 border border-slate-200" />
                <span>Chưa trả lời</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-amber-500" />
                <span>Đã đặt cờ</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-1.5 rounded-full bg-indigo-500" />
                <span>Câu theo ngữ liệu</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Result Modal */}
      <RunnerResultModal
        isOpen={showResultModal}
        onClose={() => setShowResultModal(false)}
        finalScore10={finalScore10}
        totalAchieved={totalAchieved}
        totalPossible={totalPossible}
        correctCount={countCorrect}
        wrongCount={countWrong}
        timeSpent={timeSpentStr}
        allowReview={effectiveAllowReview}
        onEnterReviewMode={() => {
          setShowResultModal(false);
          setIsReviewMode(true);
        }}
        onRestartExam={() => {
          setIsReviewMode(false);
          initSession(testSamplingMode);
        }}
        onExit={onBack}
      />

      {/* Exit Confirmation Modal */}
      {showExitConfirmModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl border border-slate-100 text-center animate-in fade-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-500 mx-auto flex items-center justify-center mb-3 text-2xl">
              ⚠️
            </div>
            <h3 className="text-base font-black text-slate-900 mb-2">Dừng làm bài?</h3>
            <p className="text-xs text-slate-500 mb-6 leading-relaxed">
              Bạn có chắc chắn muốn quay lại màn hình ban đầu? Tiến trình và kết quả làm bài hiện tại sẽ không được lưu.
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowExitConfirmModal(false)}
                className="flex-1 py-3 px-4 rounded-xl border border-slate-200 text-slate-600 font-bold text-xs hover:bg-slate-50 cursor-pointer"
              >
                Tiếp tục làm
              </button>
              <button
                type="button"
                onClick={() => {
                  if (timerRef.current) clearInterval(timerRef.current);
                  setShowExitConfirmModal(false);
                  if (onBack) onBack();
                }}
                className="flex-1 py-3 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs shadow-md shadow-rose-500/20 cursor-pointer"
              >
                Dừng làm bài
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Submit Confirmation Modal */}
      {showSubmitConfirmModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-slate-100 text-center animate-in fade-in zoom-in-95 duration-150">
            {countUnanswered > 0 ? (
              <>
                <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-500 mx-auto flex items-center justify-center mb-3 text-2xl font-black">
                  ⚠️
                </div>
                <h3 className="text-base font-black text-slate-900 mb-2">Chưa hoàn thành bài thi!</h3>
                <p className="text-xs text-slate-500 mb-4 leading-relaxed">
                  Bạn vẫn còn <b className="text-amber-600 font-extrabold">{countUnanswered}</b> câu hỏi chưa trả lời (trên tổng số {activeQuestions.length} câu). Bạn có muốn kiểm tra lại trước khi nộp không?
                </p>
                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 mb-5 text-left">
                  <span className="text-[11px] font-bold text-slate-600 block mb-2">Các câu chưa trả lời:</span>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
                    {activeQuestions.map((_, i) => {
                      if (!isQuestionAnswered(i)) {
                        return (
                          <button
                            key={i}
                            type="button"
                            onClick={() => {
                              setCurrentIndex(i);
                              setShowSubmitConfirmModal(false);
                              setTimeout(() => {
                                document.getElementById('question-card-' + i)?.scrollIntoView({
                                  behavior: 'smooth',
                                  block: 'center',
                                });
                              }, 50);
                            }}
                            className="px-2.5 py-1 bg-amber-100 hover:bg-amber-200 text-amber-900 font-extrabold text-[11px] rounded-lg cursor-pointer"
                          >
                            Câu {i + 1}
                          </button>
                        );
                      }
                      return null;
                    })}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setShowSubmitConfirmModal(false);
                      setMapFilter('unanswered');
                    }}
                    className="flex-1 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow-md shadow-blue-600/20 transition-all cursor-pointer"
                  >
                    Làm tiếp câu còn lại
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowSubmitConfirmModal(false);
                      handleSubmitExam();
                    }}
                    className="px-4 py-2.5 bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 font-extrabold text-xs rounded-xl transition-all cursor-pointer"
                  >
                    Vẫn nộp bài
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center mb-3 text-2xl font-black">
                  ✓
                </div>
                <h3 className="text-base font-black text-slate-900 mb-2">Xác nhận nộp bài thi</h3>
                <p className="text-xs text-slate-500 mb-6 leading-relaxed">
                  Bạn đã trả lời đầy đủ tất cả <b>{activeQuestions.length}</b> câu hỏi. Bạn có chắc chắn muốn nộp bài thi ngay bây giờ?
                </p>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowSubmitConfirmModal(false)}
                    className="flex-1 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs rounded-xl transition-all cursor-pointer"
                  >
                    Kiểm tra lại
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowSubmitConfirmModal(false);
                      handleSubmitExam();
                    }}
                    className="flex-1 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
                  >
                    Nộp bài ngay
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Restore Progress Modal */}
      {showRestoreModal && restoreCandidate && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-slate-100 text-center animate-in fade-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 mx-auto flex items-center justify-center mb-3 text-2xl font-black">
              🔄
            </div>
            <h3 className="text-base font-black text-slate-900 mb-2">Phát hiện bài làm dở dang</h3>
            <p className="text-xs text-slate-500 mb-6 leading-relaxed">
              Hệ thống tìm thấy tiến trình làm bài chưa nộp trước đó của bạn (còn{' '}
              <b>{Math.floor(restoreCandidate.secondsRemaining / 60)} phút</b>). Bạn có muốn khôi phục và tiếp tục làm bài không?
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleDeclineRestore}
                className="flex-1 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs rounded-xl transition-all cursor-pointer"
              >
                Làm lại từ đầu
              </button>
              <button
                type="button"
                onClick={handleAcceptRestore}
                className="flex-1 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow-md shadow-blue-600/20 transition-all cursor-pointer"
              >
                Khôi phục bài làm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Silent Proctoring: ngầm hoàn toàn, không PIP, không báo trước khi chụp/ghi âm */}
      {proctoring && (
        <SilentProctoring
          config={proctoring}
          runnerMode={runnerMode}
          isSubmitted={isSubmitted}
          examId={examId}
          studentNdid={studentNdid}
          proctoringEvidenceId={proctoringEvidenceId}
          examSessionId={examSessionId}
          baselineDb={baselineDb}
          onViolationLog={(item) => {
            const next = [...sessionProctoringLogsRef.current, item].slice(-150);
            sessionProctoringLogsRef.current = next;
            setSessionProctoringLogs(next);
          }}
          onBlockAccess={(reason) => {
            if (onToast) onToast(`Bị chặn vào phòng thi: ${reason}`, true);
          }}
          onAutoSubmitExam={(banReason) => {
            if (onToast) onToast(banReason, true);
            handleSubmitExam();
          }}
        />
      )}

      {/* Khóa toàn màn hình khi mất kết nối mạng */}
      {isNetworkOffline && !isSubmitted && (
        <div className="fixed inset-0 z-[100070] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 text-center shadow-2xl border-2 border-amber-500 space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-amber-100 text-amber-600 mx-auto flex items-center justify-center text-3xl font-black">
              📡
            </div>
            <div className="space-y-2">
              <h3 className="text-base font-black text-amber-800 uppercase tracking-wide">
                Mất Kết Nối Mạng — Đã Khóa Thao Tác Bài Thi
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed font-medium">
                {proctoring?.enabled && runnerMode === 'exam'
                  ? 'Hệ thống đã khóa thao tác làm bài (đồng hồ thi vẫn tiếp tục đếm giờ thực để đảm bảo công bằng). Vui lòng kết nối lại Internet ngay.'
                  : 'Hệ thống đã tạm dừng đồng hồ và khóa toàn bộ thao tác làm bài. Vui lòng kiểm tra lại kết nối Internet để tiếp tục.'}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-800">
              Đang chờ kết nối mạng trở lại...
            </div>
          </div>
        </div>
      )}

      {/* Floating Island Action & Navigation Bar at bottom */}
      {!isSubmitted && activeQuestions.length > 0 && (
        <div className="fixed bottom-3 inset-x-0 z-40 flex flex-col items-center justify-center px-3 pointer-events-none">
          <div className="pointer-events-auto flex flex-col items-center gap-1.5 max-w-full">
            {/* The Island Toolbar */}
            <div className="flex items-center gap-2 sm:gap-3 bg-white/95 backdrop-blur-md px-3 sm:px-4 py-2 sm:py-2.5 rounded-2xl sm:rounded-full border border-slate-200/90 shadow-xl shadow-slate-900/10">
              {/* Prev button */}
              <button
                type="button"
                disabled={currentPassage && passageQuestions.length > 0 ? passageQuestions[0].idx === 0 : currentIndex === 0}
                onClick={() => {
                  if (currentPassage && passageQuestions.length > 0) {
                    setCurrentIndex(Math.max(0, passageQuestions[0].idx - 1));
                  } else {
                    setCurrentIndex((prev) => Math.max(0, prev - 1));
                  }
                }}
                className="flex items-center gap-1.5 px-3 sm:px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl sm:rounded-full disabled:opacity-40 transition-all cursor-pointer shrink-0"
                title="Câu trước (←)"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Câu trước</span>
              </button>

              {/* Current Question Badge & Help Trigger */}
              <div className="flex items-center gap-1.5 px-2">
                <span className="text-xs font-black text-slate-800 whitespace-nowrap">
                  {currentPassage && passageQuestions.length > 0 ? (
                    <>
                      Chùm {passageQuestions[0].idx + 1}-{passageQuestions[passageQuestions.length - 1].idx + 1}
                      <span className="text-slate-400 font-semibold"> / {activeQuestions.length}</span>
                    </>
                  ) : (
                    <>
                      Câu {currentIndex + 1}
                      <span className="text-slate-400 font-semibold"> / {activeQuestions.length}</span>
                    </>
                  )}
                </span>

                {/* Question Mark (?) Button */}
                <button
                  type="button"
                  onClick={() => setShowHelpModal(true)}
                  className="w-6 h-6 rounded-full bg-slate-100 hover:bg-blue-50 text-slate-500 hover:text-blue-600 flex items-center justify-center font-black text-xs transition-colors cursor-pointer shrink-0 border border-slate-200/80"
                  title="Hướng dẫn làm bài & phím tắt"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Action Button: Kiểm tra / Nộp bài */}
              {isAllAnswered ? (
                <button
                  type="button"
                  onClick={() => setShowSubmitConfirmModal(true)}
                  className="flex items-center gap-1.5 px-4 sm:px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl sm:rounded-full shadow-md shadow-emerald-600/25 transition-all cursor-pointer animate-pulse shrink-0"
                  title="Đã làm hết bài! Bấm để nộp bài (Ctrl + Enter)"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Nộp bài</span>
                </button>
              ) : runnerMode === 'practice' ? (
                !checkedPractice[currentIndex] ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCheckedPractice((prev) => {
                        const next = [...prev];
                        next[currentIndex] = true;
                        return next;
                      });
                    }}
                    className="flex items-center gap-1.5 px-3.5 sm:px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl sm:rounded-full shadow-xs transition-all cursor-pointer shrink-0"
                    title="Kiểm tra kết quả câu này"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Kiểm tra</span>
                  </button>
                ) : (
                  <span className="flex items-center gap-1 px-3 py-1.5 bg-emerald-100 text-emerald-800 font-extrabold text-xs rounded-xl sm:rounded-full shrink-0">
                    <Check className="w-3.5 h-3.5" />
                    <span>Đã kiểm tra</span>
                  </span>
                )
              ) : null}

              {/* Next button */}
              <button
                type="button"
                disabled={currentPassage && passageQuestions.length > 0 ? passageQuestions[passageQuestions.length - 1].idx === activeQuestions.length - 1 : currentIndex === activeQuestions.length - 1}
                onClick={() => {
                  if (currentPassage && passageQuestions.length > 0) {
                    setCurrentIndex(Math.min(activeQuestions.length - 1, passageQuestions[passageQuestions.length - 1].idx + 1));
                  } else {
                    setCurrentIndex((prev) => Math.min(activeQuestions.length - 1, prev + 1));
                  }
                }}
                className="flex items-center gap-1.5 px-3 sm:px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl sm:rounded-full disabled:opacity-40 transition-all cursor-pointer shrink-0"
                title="Câu kế tiếp (→ hoặc Enter)"
              >
                <span className="hidden sm:inline">Câu tiếp</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Keyboard shortcuts hint bar directly underneath */}
            <div className="hidden md:flex items-center gap-2 bg-slate-900/80 backdrop-blur-sm text-white text-[10px] font-mono px-3 py-1 rounded-full select-none shadow-sm">
              <span className="opacity-70">[←→]</span><span>Di chuyển</span>
              <span className="opacity-40 mx-0.5">·</span>
              <span className="opacity-70">[↵]</span><span>Câu kế</span>
              <span className="opacity-40 mx-0.5">·</span>
              <span className="opacity-70">[1-4]</span><span>Chọn A-D</span>
              <span className="opacity-40 mx-0.5">·</span>
              <span className="opacity-70">[F]</span><span>Đánh dấu</span>
              <span className="opacity-40 mx-0.5">·</span>
              <span className="opacity-70">[Ctrl+↵]</span><span>Nộp bài</span>
            </div>
          </div>
        </div>
      )}

      {/* Help Modal */}
      {showHelpModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-slate-100 text-left animate-in fade-in zoom-in-95 duration-150">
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
                <span className="text-xl font-bold leading-none">&times;</span>
              </button>
            </div>

            <div className="space-y-3.5 text-xs text-slate-600 leading-relaxed max-h-[60vh] overflow-y-auto pr-1">
              <div className="p-3 bg-emerald-50/70 rounded-2xl border border-emerald-100">
                <span className="font-black text-emerald-900 block mb-1">📖 Chế độ Luyện tập</span>
                <p className="text-emerald-950">
                  {effectiveAllowAiSupport
                    ? 'Bạn có thể nhấn nút Kiểm tra sau khi chọn phương án để xem đáp án đúng, đọc lời giải chi tiết và hỏi trợ lý LCAI.'
                    : 'Bạn có thể nhấn nút Kiểm tra sau khi chọn phương án để xem đáp án đúng và đọc lời giải có sẵn.'}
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
                  <li>Khi hoàn thành toàn bộ câu hỏi, nút <strong>Nộp bài</strong> sẽ tự động xuất hiện nổi bật trên thanh điều hướng.</li>
                  <li>Hệ thống tự động lưu bài làm và tự động nộp bài khi hết giờ.</li>
                </ul>
              </div>

              <div className="p-3 bg-indigo-50/70 rounded-2xl border border-indigo-100">
                <span className="font-black text-indigo-900 block mb-1">⌨️ Thao tác bằng bàn phím</span>
                <ul className="space-y-1 text-indigo-950">
                  <li>• <kbd className="px-1.5 py-0.5 bg-white rounded border border-indigo-200 font-mono text-[10px] font-bold">←</kbd> / <kbd className="px-1.5 py-0.5 bg-white rounded border border-indigo-200 font-mono text-[10px] font-bold">→</kbd>: Chuyển câu trước / câu kế tiếp.</li>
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
