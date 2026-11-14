import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  FileText,
  Save,
  CheckCircle2,
  Eye,
  Upload,
  Download,
  Share2,
  Printer,
  FileDown,
  Plus,
  Trash2,
  Copy,
  ArrowUp,
  ArrowDown,
  Shuffle,
  Calculator,
  Search,
  Filter,
  ZoomIn,
  ZoomOut,
  HelpCircle,
  Settings,
  Sparkles,
  Check,
  ChevronDown,
  ChevronUp,
  Layers,
  Clock,
  Key,
  ShieldCheck,
  X,
  ExternalLink,
  QrCode,
  Image as ImageIcon,
  Volume2,
  Video as VideoIcon,
  Table as TableIcon,
  Bold,
  Italic,
  Underline,
  AlignLeft,
  AlignCenter,
  AlignRight,
  List,
  CheckSquare,
  Code,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  MoreVertical,
  SlidersHorizontal,
  Maximize2,
  Minimize2,
  Tag,
  AlertCircle,
  Columns,
  Grid,
  Edit3,
  Wand2,
  ListOrdered,
  CheckCircle,
  FileCode,
  FolderOpen,
  Play,
} from 'lucide-react';
import { LatexRenderer } from './LatexRenderer';
import { InlineMathMarkdownEditor } from './InlineMathMarkdownEditor';
import { AudioPlayer } from './AudioPlayer';
import { VideoEmbed } from './VideoEmbed';
import { JsonCodeEditor } from './JsonCodeEditor';
import { ExamLivePreview } from './ExamLivePreview';
import { TableModal } from './modals/TableModal';
import { PassageManagerModal } from './modals/PassageManagerModal';
import { QuestionBankModal } from './modals/QuestionBankModal';
import { ExamAnalyticsModal } from './modals/ExamAnalyticsModal';
import { RubricModal } from './modals/RubricModal';
import { ProctoringConfigModal } from './modals/ProctoringConfigModal';
import { EduGuideModal } from './modals/EduGuideModal';
import { LoadExamModal } from './modals/LoadExamModal';
import { saveQuestionToBank } from '../services/firebaseService';
import {
  extractTextFromDocx,
  parseQuestionsWithRegex,
  copyTextToClipboard,
  normalizeShortDecimalAnswer,
} from '../services/aiService';
import type {
  Question,
  QuestionType,
  CognitiveLevel,
  PassageContext,
  ExamStructure,
  ExamProctoringConfig,
  AdminUser,
  EduCategoriesConfig,
  QuizRecord,
  MultipleChoiceQuestion,
  TrueFalseQuestion,
  ShortAnswerQuestion,
  EssayQuestion,
  MatchingQuestion,
  ClozeQuestion,
  OrderingQuestion,
  MultiSelectQuestion,
  GroupingQuestion,
  ErrorIdentificationQuestion,
  RubricStep,
} from '../types';

// ---------------------------------------------------------------------------
// 10 CHUẨN DẠNG CÂU HỎI LC EDU
// ---------------------------------------------------------------------------
export const ALL_QUESTION_TYPES: {
  key: QuestionType;
  label: string;
  category: 'core' | 'interactive';
  desc: string;
  badgeColor: string;
}[] = [
  // 4 Dạng cơ bản GDPT 2018
  {
    key: 'multiple',
    label: 'Trắc nghiệm (4 lựa chọn)',
    category: 'core',
    desc: 'Chọn 1 phương án đúng duy nhất (A, B, C, D)',
    badgeColor: 'bg-blue-100 text-blue-700 border-blue-200',
  },
  {
    key: 'truefalse',
    label: 'Đúng / Sai (4 ý chuẩn BGD)',
    category: 'core',
    desc: 'Xét tính đúng/sai của 4 ý a, b, c, d theo cấu trúc Đề án GDPT 2018',
    badgeColor: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  },
  {
    key: 'short',
    label: 'Điền số / Trả lời ngắn',
    category: 'core',
    desc: 'Nhập số thập phân, phân số hoặc từ khóa ngắn',
    badgeColor: 'bg-amber-100 text-amber-700 border-amber-200',
  },
  {
    key: 'essay',
    label: 'Tự luận (Barem điểm)',
    category: 'core',
    desc: 'Tự luận giải chi tiết kèm barem điểm từng bước và nộp ảnh bài làm',
    badgeColor: 'bg-purple-100 text-purple-700 border-purple-200',
  },
  // 6 Dạng tương tác & nâng cao
  {
    key: 'matching',
    label: 'Nối cặp Cột A - B',
    category: 'interactive',
    desc: 'Ghép nối các cặp thông tin, khái niệm, định nghĩa',
    badgeColor: 'bg-teal-100 text-teal-700 border-teal-200',
  },
  {
    key: 'cloze',
    label: 'Điền khuyết [1], [2]',
    category: 'interactive',
    desc: 'Điền từ thích hợp vào các vị trí trống trong câu hoặc đoạn văn',
    badgeColor: 'bg-cyan-100 text-cyan-700 border-cyan-200',
  },
  {
    key: 'ordering',
    label: 'Sắp xếp thứ tự',
    category: 'interactive',
    desc: 'Sắp xếp các bước thí nghiệm, sự kiện lịch sử theo trình tự logic',
    badgeColor: 'bg-indigo-100 text-indigo-700 border-indigo-200',
  },
  {
    key: 'multiselect',
    label: 'Nhiều đáp án đúng',
    category: 'interactive',
    desc: 'Hộp kiểm chọn tất cả các phương án đúng',
    badgeColor: 'bg-sky-100 text-sky-700 border-sky-200',
  },
  {
    key: 'grouping',
    label: 'Phân loại theo nhóm',
    category: 'interactive',
    desc: 'Phân loại các mục, đối tượng vào đúng nhóm danh mục tương ứng',
    badgeColor: 'bg-orange-100 text-orange-700 border-orange-200',
  },
  {
    key: 'error_identification',
    label: 'Tìm & sửa lỗi sai',
    category: 'interactive',
    desc: 'Xác định vị trí gạch chân có lỗi ngữ pháp / kiến thức và sửa lại đúng',
    badgeColor: 'bg-rose-100 text-rose-700 border-rose-200',
  },
];

export const COGNITIVE_LEVELS: {
  key: CognitiveLevel;
  label: string;
  shortLabel: string;
  color: string;
  bgLight: string;
}[] = [
  { key: 'nhan_biet', label: 'Nhận biết', shortLabel: 'NB', color: 'text-emerald-700', bgLight: 'bg-emerald-50 border-emerald-200' },
  { key: 'thong_hieu', label: 'Thông hiểu', shortLabel: 'TH', color: 'text-blue-700', bgLight: 'bg-blue-50 border-blue-200' },
  { key: 'van_dung', label: 'Vận dụng', shortLabel: 'VD', color: 'text-amber-700', bgLight: 'bg-amber-50 border-amber-200' },
  { key: 'van_dung_cao', label: 'Vận dụng cao', shortLabel: 'VDC', color: 'text-rose-700', bgLight: 'bg-rose-50 border-rose-200' },
];

export interface ExamSettings {
  duration: number; // Phút
  passcode: string;
  shuffleQuestions: boolean;
  shuffleAnswers: boolean;
  showResultMode: 'immediate' | 'after_close' | 'score_only';
  subject: string;
  grade: string;
  school: string;
  author: string;
  academicYear: string;
}

export interface ExamBuilderDashboardProps {
  questions?: Question[];
  setQuestions?: React.Dispatch<React.SetStateAction<Question[]>>;
  passages?: PassageContext[];
  setPassages?: React.Dispatch<React.SetStateAction<PassageContext[]>>;
  pubTitle?: string;
  setPubTitle?: (val: string) => void;
  pubSubject?: string;
  setPubSubject?: (val: string) => void;
  pubClass?: string;
  setPubClass?: (val: string) => void;
  fullDuration?: number;
  setFullDuration?: (val: number) => void;
  structure?: ExamStructure;
  setStructure?: React.Dispatch<React.SetStateAction<ExamStructure>>;
  structPoints?: {
    multiple: number;
    truefalse: number;
    short: number;
    essay: number;
    matching?: number;
    cloze?: number;
    ordering?: number;
    multiselect?: number;
    grouping?: number;
    error_identification?: number;
  };
  setStructPoints?: React.Dispatch<React.SetStateAction<any>>;
  proctoring?: ExamProctoringConfig;
  setProctoring?: React.Dispatch<React.SetStateAction<ExamProctoringConfig>>;
  user?: AdminUser | null;
  categories?: EduCategoriesConfig;
  quizzes?: QuizRecord[];
  isPublishing?: boolean;
  onPublish?: () => void;
  onTestInRunner?: () => void;
  onExportJson?: () => void;
  onOpenAIGen?: () => void;
  onOpenAIReview?: () => void;
  onOpenAIExplanation?: () => void;
  onToast?: (msg: string, isError?: boolean) => void;
  onLoadToEditor?: (id: string) => Promise<void> | void;
}

const STORAGE_KEY = 'lcedu_exam_builder_canvas_v2';

const DEFAULT_FALLBACK_QUESTIONS: Question[] = [
  {
    type: 'multiple',
    cognitiveLevel: 'nhan_biet',
    points: 0.25,
    question: 'Tập nghiệm của phương trình $2^x = 8$ là:',
    options: ['$\\{3\\}$', '$\\{2\\}$', '$\\{4\\}$', '$\\{8\\}$'],
    correct: 0,
    explanation: 'Ta có $2^x = 8 \\iff 2^x = 2^3 \\iff x = 3$. Vậy tập nghiệm là $\\{3\\}$.',
  },
  {
    type: 'truefalse',
    cognitiveLevel: 'thong_hieu',
    points: 1.0,
    question: 'Cho hàm số $y = f(x) = x^3 - 3x + 2$. Xét tính đúng/sai của các khẳng định sau:',
    options: [
      'Đạo hàm của hàm số là $f\'(x) = 3x^2 - 3$.',
      'Hàm số đồng biến trên khoảng $(-1; 1)$.',
      'Điểm cực đại của đồ thị hàm số là $(-1; 4)$.',
      'Giá trị nhỏ nhất của hàm số trên đoạn $[0; 2]$ bằng $0$.',
    ],
    correctAnswers: [true, false, true, true],
    explanation: 'Ta có $f\'(x) = 3x^2 - 3 = 0 \\iff x = \\pm 1$. Bảng biến thiên cho thấy hàm số nghịch biến trên $(-1; 1)$, cực đại tại $(-1; 4)$.',
  },
  {
    type: 'short',
    cognitiveLevel: 'van_dung',
    points: 0.5,
    question: 'Một chất điểm chuyển động với phương trình $s(t) = -t^3 + 6t^2 + 10$ ($t$ tính bằng giây, $s$ tính bằng mét). Vận tốc tức thời lớn nhất của chất điểm đạt được bằng bao nhiêu m/s?',
    correct: '12',
    explanation: 'Vận tốc tức thời $v(t) = s\'(t) = -3t^2 + 12t = -3(t - 2)^2 + 12 \\le 12$. Vận tốc cực đại bằng 12 m/s khi $t = 2$ giây.',
  },
];

export const ExamBuilderDashboard: React.FC<ExamBuilderDashboardProps> = ({
  questions: propQuestions,
  setQuestions: propSetQuestions,
  passages: propPassages,
  setPassages: propSetPassages,
  pubTitle: propPubTitle,
  setPubTitle: propSetPubTitle,
  pubSubject: propPubSubject,
  setPubSubject: propSetPubSubject,
  pubClass: propPubClass,
  setPubClass: propSetPubClass,
  fullDuration: propFullDuration,
  setFullDuration: propSetFullDuration,
  structure: propStructure,
  setStructure: propSetStructure,
  structPoints: propStructPoints,
  setStructPoints: propSetStructPoints,
  proctoring: propProctoring,
  setProctoring: propSetProctoring,
  user,
  categories,
  quizzes,
  isPublishing = false,
  onPublish,
  onTestInRunner,
  onExportJson,
  onOpenAIGen,
  onOpenAIReview,
  onOpenAIExplanation,
  onToast,
  onLoadToEditor,
}) => {
  // ---------------------------------------------------------------------------
  // STATE SYNC HOOKS (Sử dụng props từ TeacherEduApp hoặc fallback local state)
  // ---------------------------------------------------------------------------
  const [localQuestions, setLocalQuestions] = useState<Question[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch (_) {}
    return DEFAULT_FALLBACK_QUESTIONS;
  });

  const questions = propQuestions !== undefined ? propQuestions : localQuestions;
  const setQuestions = propSetQuestions !== undefined ? propSetQuestions : setLocalQuestions;

  const [localPassages, setLocalPassages] = useState<PassageContext[]>([]);
  const passages = propPassages !== undefined ? propPassages : localPassages;
  const setPassages = propSetPassages !== undefined ? propSetPassages : setLocalPassages;

  const [localTitle, setLocalTitle] = useState<string>('Đề Kiểm Tra Chuẩn Hóa Học Kỳ I - Năm Học 2026-2027');
  const pubTitle = propPubTitle !== undefined ? propPubTitle : localTitle;
  const setPubTitle = propSetPubTitle !== undefined ? propSetPubTitle : setLocalTitle;

  const [localSubject, setLocalSubject] = useState<string>('Toán học');
  const pubSubject = propPubSubject !== undefined ? propPubSubject : localSubject;
  const setPubSubject = propSetPubSubject !== undefined ? propSetPubSubject : setLocalSubject;

  const [localClass, setLocalClass] = useState<string>('Lớp 12');
  const pubClass = propPubClass !== undefined ? propPubClass : localClass;
  const setPubClass = propSetPubClass !== undefined ? propSetPubClass : setLocalClass;

  const [localDuration, setLocalDuration] = useState<number>(50);
  const fullDuration = propFullDuration !== undefined ? propFullDuration : localDuration;
  const setFullDuration = propSetFullDuration !== undefined ? propSetFullDuration : setLocalDuration;

  const [localStructure, setLocalStructure] = useState<ExamStructure>(() => ({
    enabled: true,
    shuffleWithinType: false,
    counts: { multiple: 12, truefalse: 4, short: 6, essay: 0 },
  }));
  const structure = propStructure !== undefined ? propStructure : localStructure;
  const setStructure = propSetStructure !== undefined ? propSetStructure : setLocalStructure;

  // Local Settings & Metadata
  const [settings, setSettings] = useState<ExamSettings>({
    duration: fullDuration || 50,
    passcode: '',
    shuffleQuestions: false,
    shuffleAnswers: false,
    showResultMode: 'immediate',
    subject: pubSubject || 'Toán học',
    grade: pubClass || 'Lớp 12',
    school: 'Trường THPT Chuyên',
    author: user ? user.name || user.lcid : 'Tổ Chuyên Môn LC Edu',
    academicYear: '2026 - 2027',
  });

  // UI state
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'unsaved'>('saved');
  const [zoomLevel, setZoomLevel] = useState<number>(100); // 75%, 90%, 100%, 110%, 125%
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [rightPanelTab, setRightPanelTab] = useState<'matrix' | 'settings'>('matrix');
  const [rightPanelOpen, setRightPanelOpen] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<'canvas' | 'json'>('canvas');

  // Filter & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [filterLevel, setFilterLevel] = useState<string>('all');
  const [filterType, setFilterType] = useState<string>('all');

  // Active Dropdown state (Quản lý sổ ra menu tinh gọn theo yêu cầu)
  // Chỉ 1 dropdown được mở tại 1 thời điểm; click bên ngoài tự đóng
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);

  // Modals state
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [showDocxImportModal, setShowDocxImportModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [showClearConfirmModal, setShowClearConfirmModal] = useState(false);

  // Sub-modals từ hệ thống LC Edu
  const [isPassageModalOpen, setIsPassageModalOpen] = useState(false);
  const [isQuestionBankOpen, setIsQuestionBankOpen] = useState(false);
  const [isAnalyticsOpen, setIsAnalyticsOpen] = useState(false);
  const [isRubricOpen, setIsRubricOpen] = useState(false);
  const [rubricTargetIdx, setRubricTargetIdx] = useState<number | null>(null);
  const [isProctoringOpen, setIsProctoringOpen] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [isLoadExamOpen, setIsLoadExamOpen] = useState(false);
  const [tableTargetIdx, setTableTargetIdx] = useState<number | null>(null);

  // Media edit popup
  const [mediaDialogTarget, setMediaDialogTarget] = useState<{
    idx: number;
    type: 'image' | 'audio' | 'video';
  } | null>(null);
  const [mediaInputUrl, setMediaInputUrl] = useState('');

  // Formula picker
  const [formulaPickerIdx, setFormulaPickerIdx] = useState<number | null>(null);

  // References
  const canvasRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Helper hiển thị thông báo Toast
  const showToast = (msg: string, isError = false) => {
    if (onToast) {
      onToast(msg, isError);
    } else {
      alert(msg);
    }
  };

  // Close dropdown on click outside or Escape
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.dropdown-container')) {
        setActiveDropdown(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveDropdown(null);
        setFormulaPickerIdx(null);
        setMediaDialogTarget(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Auto-save to LocalStorage nếu không có props
  useEffect(() => {
    if (propQuestions === undefined) {
      setSaveStatus('saving');
      const timer = setTimeout(() => {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(questions));
          setSaveStatus('saved');
        } catch (_) {
          setSaveStatus('unsaved');
        }
      }, 600);
      return () => clearTimeout(timer);
    } else {
      setSaveStatus('saved');
    }
  }, [questions, propQuestions]);

  // Sync duration
  useEffect(() => {
    setSettings((prev) => ({ ...prev, duration: fullDuration || 50 }));
  }, [fullDuration]);

  // ---------------------------------------------------------------------------
  // THỐNG KÊ VÀ TÍNH TOÁN MA TRẬN
  // ---------------------------------------------------------------------------
  const stats = useMemo(() => {
    const totalQ = questions.length;
    let totalWords = 0;
    let totalScore = 0;

    const levelCounts: Record<CognitiveLevel, number> = {
      nhan_biet: 0,
      thong_hieu: 0,
      van_dung: 0,
      van_dung_cao: 0,
    };

    const typeCounts: Record<QuestionType, number> = {
      multiple: 0,
      truefalse: 0,
      short: 0,
      essay: 0,
      matching: 0,
      cloze: 0,
      ordering: 0,
      multiselect: 0,
      grouping: 0,
      error_identification: 0,
    };

    questions.forEach((q) => {
      // Đếm từ
      if (q.question) totalWords += q.question.trim().split(/\s+/).length;
      if ('options' in q && Array.isArray((q as any).options)) {
        (q as any).options.forEach((opt: string) => {
          if (opt) totalWords += opt.trim().split(/\s+/).length;
        });
      }
      // Điểm số
      const pts = q.points !== undefined ? Number(q.points) : 0.25;
      totalScore += pts;

      // Phân bổ mức độ
      const lvl = q.cognitiveLevel || 'nhan_biet';
      if (levelCounts[lvl] !== undefined) {
        levelCounts[lvl] += 1;
      }

      // Phân bổ dạng câu
      if (typeCounts[q.type] !== undefined) {
        typeCounts[q.type] += 1;
      }
    });

    return {
      totalQ,
      totalWords,
      totalScore: Math.round(totalScore * 100) / 100,
      levelCounts,
      typeCounts,
    };
  }, [questions]);

  // Lọc câu hỏi hiển thị
  const filteredQuestions = useMemo(() => {
    return questions.filter((q, idx) => {
      if (filterLevel !== 'all' && q.cognitiveLevel !== filterLevel) return false;
      if (filterType !== 'all' && q.type !== filterType) return false;
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const textMatch = (q.question || '').toLowerCase().includes(query);
        const indexMatch = `câu ${idx + 1}`.includes(query) || `${idx + 1}` === query;
        if (!textMatch && !indexMatch) return false;
      }
      return true;
    });
  }, [questions, filterLevel, filterType, searchQuery]);

  // Cuộn đến câu hỏi trên canvas
  const scrollToQuestion = (idx: number) => {
    const el = document.getElementById(`q-card-${idx}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('ring-4', 'ring-blue-400', 'transition-all');
      setTimeout(() => {
        el.classList.remove('ring-4', 'ring-blue-400');
      }, 1500);
    }
  };

  // ---------------------------------------------------------------------------
  // CÁC HÀM XỬ LÝ CÂU HỎI (10 DẠNG CÂU HỎI CHUẨN)
  // ---------------------------------------------------------------------------
  const handleAddQuestion = (type: QuestionType) => {
    let newQ: Question;

    const baseData = {
      cognitiveLevel: 'nhan_biet' as CognitiveLevel,
      points: 0.25,
      explanation: '',
    };

    switch (type) {
      case 'multiple':
        newQ = {
          ...baseData,
          type: 'multiple',
          question: 'Nội dung câu hỏi trắc nghiệm mới...',
          options: ['Phương án A', 'Phương án B', 'Phương án C', 'Phương án D'],
          correct: 0,
          points: propStructPoints?.multiple ?? 0.25,
        };
        break;
      case 'truefalse':
        newQ = {
          ...baseData,
          type: 'truefalse',
          question: 'Xét tính đúng sai của các khẳng định sau:',
          options: ['Khẳng định a', 'Khẳng định b', 'Khẳng định c', 'Khẳng định d'],
          correctAnswers: [true, false, false, false],
          points: propStructPoints?.truefalse ?? 1.0,
        };
        break;
      case 'short':
        newQ = {
          ...baseData,
          type: 'short',
          question: 'Nội dung câu hỏi điền số / trả lời ngắn...',
          correct: '0',
          points: propStructPoints?.short ?? 0.5,
        };
        break;
      case 'essay':
        newQ = {
          ...baseData,
          type: 'essay',
          question: 'Nội dung câu hỏi tự luận...',
          correct: 'Hướng dẫn chấm và biểu điểm chi tiết...',
          points: propStructPoints?.essay ?? 2.0,
          allowAttachments: true,
        };
        break;
      case 'matching':
        newQ = {
          ...baseData,
          type: 'matching',
          question: 'Nối các cặp thông tin tương ứng giữa Cột A và Cột B:',
          pairs: [
            { id: '1', left: 'Khái niệm 1', right: 'Định nghĩa 1' },
            { id: '2', left: 'Khái niệm 2', right: 'Định nghĩa 2' },
            { id: '3', left: 'Khái niệm 3', right: 'Định nghĩa 3' },
          ],
          points: propStructPoints?.matching ?? 1.0,
        };
        break;
      case 'cloze':
        newQ = {
          ...baseData,
          type: 'cloze',
          question: 'Điền từ thích hợp vào các chỗ trống sau:\nĐoạn văn với vị trí cần điền [1] và vị trí tiếp theo [2].',
          blanks: [
            { id: '1', options: ['Lựa chọn A', 'Lựa chọn B'], correct: 'Lựa chọn A' },
            { id: '2', options: ['Lựa chọn C', 'Lựa chọn D'], correct: 'Lựa chọn C' },
          ],
          points: propStructPoints?.cloze ?? 1.0,
        };
        break;
      case 'ordering':
        newQ = {
          ...baseData,
          type: 'ordering',
          question: 'Sắp xếp các bước sau theo đúng trình tự logic chuẩn:',
          items: [
            { id: 'step_1', text: 'Bước thứ nhất: Chuẩn bị' },
            { id: 'step_2', text: 'Bước thứ hai: Tiến hành' },
            { id: 'step_3', text: 'Bước thứ ba: Đánh giá kết quả' },
          ],
          points: propStructPoints?.ordering ?? 1.0,
        };
        break;
      case 'multiselect':
        newQ = {
          ...baseData,
          type: 'multiselect',
          question: 'Những phương án nào sau đây là đúng? (Chọn các phương án đúng)',
          options: ['Phương án 1', 'Phương án 2', 'Phương án 3', 'Phương án 4'],
          correct: [0, 1],
          partialCredit: true,
          points: propStructPoints?.multiselect ?? 1.0,
        };
        break;
      case 'grouping':
        newQ = {
          ...baseData,
          type: 'grouping',
          question: 'Phân loại các mục sau vào đúng nhóm tương ứng:',
          categories: [
            { id: 'cat_1', name: 'Nhóm A' },
            { id: 'cat_2', name: 'Nhóm B' },
          ],
          items: [
            { id: 'item_1', text: 'Mục 1', categoryId: 'cat_1' },
            { id: 'item_2', text: 'Mục 2', categoryId: 'cat_2' },
          ],
          points: propStructPoints?.grouping ?? 1.0,
        };
        break;
      case 'error_identification':
        newQ = {
          ...baseData,
          type: 'error_identification',
          question: 'Tìm lỗi sai và sửa lại cho đúng trong câu sau:\nVí dụ câu chứa các vị trí [A], [B], [C], [D]',
          underlines: [
            { id: 'A', text: 'từ A', isError: false },
            { id: 'B', text: 'từ B', isError: true },
            { id: 'C', text: 'từ C', isError: false },
            { id: 'D', text: 'từ D', isError: false },
          ],
          correctCorrection: 'từ sửa đúng',
          points: propStructPoints?.error_identification ?? 0.5,
        };
        break;
      default:
        return;
    }

    setQuestions((prev) => [...prev, newQ]);
    setActiveDropdown(null);
    showToast(`Đã thêm 1 câu hỏi dạng: ${ALL_QUESTION_TYPES.find((t) => t.key === type)?.label}`);

    // Tự động cuộn đến câu mới thêm
    setTimeout(() => {
      scrollToQuestion(questions.length);
    }, 150);
  };

  // Cập nhật câu hỏi
  const updateQuestion = (idx: number, patch: Partial<Question>) => {
    setQuestions((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], ...patch } as Question;
      return next;
    });
  };

  // Xóa câu hỏi
  const removeQuestion = (idx: number) => {
    setQuestions((prev) => prev.filter((_, i) => i !== idx));
    showToast('Đã xóa câu hỏi khỏi đề thi.');
  };

  // Nhân bản câu hỏi
  const duplicateQuestion = (idx: number) => {
    const clone = JSON.parse(JSON.stringify(questions[idx]));
    setQuestions((prev) => {
      const next = [...prev];
      next.splice(idx + 1, 0, clone);
      return next;
    });
    showToast('Đã nhân bản câu hỏi thành công.');
  };

  // Di chuyển thứ tự câu hỏi
  const moveQuestion = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= questions.length) return;
    setQuestions((prev) => {
      const next = [...prev];
      const temp = next[idx];
      next[idx] = next[target];
      next[target] = temp;
      return next;
    });
  };

  // Lưu câu hỏi vào Ngân hàng câu hỏi cá nhân
  const handleSaveToBank = async (q: Question) => {
    try {
      const subject = pubSubject || 'Chung';
      const grade = pubClass || 'Chung';
      const authorId = user?.codeId || user?.lcid || 'teacher';
      const authorLcid = user?.lcid || 'Giáo viên';

      await saveQuestionToBank({
        subject,
        grade,
        chapter: 'Tổng hợp',
        question: q,
        authorId,
        authorLcid,
      });
      showToast('Đã lưu câu hỏi vào Ngân hàng câu hỏi của bạn!');
    } catch (err: any) {
      showToast('Lỗi khi lưu vào ngân hàng: ' + err.message, true);
    }
  };

  // ---------------------------------------------------------------------------
  // THAO TÁC NHANH (QUICK OPERATIONS)
  // ---------------------------------------------------------------------------
  // Tự động chia đều điểm thang 10 chuẩn
  const handleAutoDistributePoints = () => {
    if (questions.length === 0) return;
    const mCount = questions.filter((q) => q.type === 'multiple').length;
    const tfCount = questions.filter((q) => q.type === 'truefalse').length;
    const sCount = questions.filter((q) => q.type === 'short').length;
    const matchCount = questions.filter((q) => q.type === 'matching').length;
    const clozeCount = questions.filter((q) => q.type === 'cloze').length;
    const orderCount = questions.filter((q) => q.type === 'ordering').length;
    const multiSelCount = questions.filter((q) => q.type === 'multiselect').length;
    const groupCount = questions.filter((q) => q.type === 'grouping').length;
    const errIdCount = questions.filter((q) => q.type === 'error_identification').length;
    const eCount = questions.filter((q) => q.type === 'essay').length;

    let targetM = 0.25;
    let targetTf = 1.0;
    let targetS = 0.5;
    let targetMatch = 1.0;
    let targetCloze = 1.0;
    let targetOrder = 1.0;
    let targetMultiSel = 1.0;
    let targetGroup = 1.0;
    let targetErrId = 0.5;
    let targetE = 2.0;

    const standardTotal =
      mCount * targetM +
      tfCount * targetTf +
      sCount * targetS +
      matchCount * targetMatch +
      clozeCount * targetCloze +
      orderCount * targetOrder +
      multiSelCount * targetMultiSel +
      groupCount * targetGroup +
      errIdCount * targetErrId +
      eCount * targetE;

    if (standardTotal > 0) {
      const ratio = 10.0 / standardTotal;
      targetM = Math.round(targetM * ratio * 100) / 100;
      targetTf = Math.round(targetTf * ratio * 100) / 100;
      targetS = Math.round(targetS * ratio * 100) / 100;
      targetMatch = Math.round(targetMatch * ratio * 100) / 100;
      targetCloze = Math.round(targetCloze * ratio * 100) / 100;
      targetOrder = Math.round(targetOrder * ratio * 100) / 100;
      targetMultiSel = Math.round(targetMultiSel * ratio * 100) / 100;
      targetGroup = Math.round(targetGroup * ratio * 100) / 100;
      targetErrId = Math.round(targetErrId * ratio * 100) / 100;
      targetE = Math.round(targetE * ratio * 100) / 100;
    }

    if (propSetStructPoints) {
      propSetStructPoints((prev: any) => ({
        ...prev,
        multiple: targetM,
        truefalse: targetTf,
        short: targetS,
        essay: targetE,
        matching: targetMatch,
        cloze: targetCloze,
        ordering: targetOrder,
        multiselect: targetMultiSel,
        grouping: targetGroup,
        error_identification: targetErrId,
      }));
    }

    setQuestions((prev) =>
      prev.map((q) => {
        let p = targetM;
        if (q.type === 'truefalse') p = targetTf;
        else if (q.type === 'short') p = targetS;
        else if (q.type === 'matching') p = targetMatch;
        else if (q.type === 'cloze') p = targetCloze;
        else if (q.type === 'ordering') p = targetOrder;
        else if (q.type === 'multiselect') p = targetMultiSel;
        else if (q.type === 'grouping') p = targetGroup;
        else if (q.type === 'error_identification') p = targetErrId;
        else if (q.type === 'essay') p = targetE;
        return { ...q, points: p };
      })
    );

    setActiveDropdown(null);
    showToast('Đã tự động tính toán và phân bổ đều điểm số chuẩn thang điểm 10.0!');
  };

  // Trộn đề tự động
  const handleShuffleExam = () => {
    if (questions.length <= 1) return;
    setQuestions((prev) => {
      const shuffled = [...prev];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      return shuffled;
    });
    setActiveDropdown(null);
    showToast('Đã trộn ngẫu nhiên thứ tự câu hỏi!');
  };

  // Gán nhanh đáp án đồng loạt
  const handleQuickSetAll = (optIndex: number) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.type === 'multiple') {
          return { ...q, correct: optIndex };
        }
        return q;
      })
    );
    setActiveDropdown(null);
    const label = ['A', 'B', 'C', 'D'][optIndex];
    showToast(`Đã gán nhanh tất cả câu trắc nghiệm sang đáp án [${label}]!`);
  };

  // Xóa trắng toàn bộ đề thi
  const handleClearAllQuestions = () => {
    setQuestions([]);
    setShowClearConfirmModal(false);
    setActiveDropdown(null);
    showToast('Đã xóa toàn bộ câu hỏi. Bạn có thể bắt đầu tạo đề mới!');
  };

  // ---------------------------------------------------------------------------
  // NHẬP TỆP WORD (.DOCX) & DÁN TỪ BỘ NHỚ TẠM
  // ---------------------------------------------------------------------------
  const handleImportDocx = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      showToast('Đang đọc và phân tích cấu trúc đề từ tệp Word...');
      const rawText = await extractTextFromDocx(file);
      const parsed = parseQuestionsWithRegex(rawText);

      if (parsed.length > 0) {
        setQuestions((prev) => [...prev, ...parsed]);
        showToast(`Đã trích xuất thành công ${parsed.length} câu hỏi từ tệp "${file.name}"!`);
      } else {
        showToast('Không tìm thấy câu hỏi đúng mẫu trong tệp Word.', true);
      }
    } catch (err: any) {
      showToast('Lỗi khi đọc tệp Word: ' + err.message, true);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
      setShowDocxImportModal(false);
    }
  };

  const handlePasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text || !text.trim()) {
        showToast('Bộ nhớ tạm (Clipboard) đang trống.', true);
        return;
      }
      const parsed = parseQuestionsWithRegex(text);
      if (parsed.length > 0) {
        setQuestions((prev) => [...prev, ...parsed]);
        showToast(`Đã nhận diện và thêm ${parsed.length} câu hỏi từ bộ nhớ tạm!`);
      } else {
        showToast('Không nhận diện được định dạng câu hỏi (Ví dụ: "Câu 1: ... A. ... B. ...")', true);
      }
    } catch (err: any) {
      showToast('Không thể đọc clipboard: ' + err.message, true);
    } finally {
      setActiveDropdown(null);
    }
  };

  // Chèn ký hiệu Toán KaTeX nhanh
  const insertFormulaTemplate = (template: string) => {
    if (formulaPickerIdx === null) return;
    const q = questions[formulaPickerIdx];
    if (q) {
      updateQuestion(formulaPickerIdx, {
        question: (q.question || '') + ' ' + template + ' ',
      });
      showToast(`Đã chèn công thức ${template}`);
    }
    setFormulaPickerIdx(null);
  };

  // Chèn ảnh / Audio / Video
  const handleConfirmMedia = () => {
    if (!mediaDialogTarget) return;
    const { idx, type } = mediaDialogTarget;
    const url = mediaInputUrl.trim();

    if (type === 'image') updateQuestion(idx, { imageUrl: url || undefined });
    if (type === 'audio') updateQuestion(idx, { audioUrl: url || undefined });
    if (type === 'video') updateQuestion(idx, { videoUrl: url || undefined });

    setMediaDialogTarget(null);
    setMediaInputUrl('');
    showToast(`Đã cập nhật ${type} cho câu hỏi!`);
  };

  // ---------------------------------------------------------------------------
  // XUẤT FILE & IN ĐỀ THI
  // ---------------------------------------------------------------------------
  const handlePrintExam = () => {
    window.print();
  };

  const handleExportJson = () => {
    if (onExportJson) {
      onExportJson();
      return;
    }
    const data = {
      title: pubTitle,
      subject: pubSubject,
      grade: pubClass,
      duration: fullDuration,
      questions,
      passages,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${pubTitle || 'de_thi'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Đã tải xuống tệp dữ liệu đề thi JSON!');
  };

  const handleExportDocxText = () => {
    let content = `${pubTitle}\nMôn: ${pubSubject} - Khối: ${pubClass} - Thời gian: ${fullDuration} phút\n\n`;
    questions.forEach((q, i) => {
      content += `Câu ${i + 1} (${q.points ?? 0.25} điểm): ${q.question}\n`;
      if (q.type === 'multiple' && 'options' in q) {
        (q as MultipleChoiceQuestion).options.forEach((opt, oIdx) => {
          content += `  ${String.fromCharCode(65 + oIdx)}. ${opt}\n`;
        });
      }
      if (q.type === 'truefalse' && 'options' in q) {
        (q as TrueFalseQuestion).options.forEach((opt, oIdx) => {
          content += `  ${String.fromCharCode(97 + oIdx)}) ${opt}\n`;
        });
      }
      content += '\n';
    });

    const blob = new Blob([content], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${pubTitle || 'de_thi'}.doc`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Đã xuất file Word (.doc) thành công!');
  };

  // ---------------------------------------------------------------------------
  // NẾU ĐANG Ở CHẾ ĐỘ SOẠN THẢO JSON CODE TOÀN MÀN HÌNH
  // ---------------------------------------------------------------------------
  if (viewMode === 'json') {
    return (
      <div className="bg-slate-900 min-h-screen text-slate-100 p-4">
        <JsonCodeEditor
          quizTitle={pubTitle}
          grade={pubClass}
          subject={pubSubject}
          examType="Kiểm tra định kỳ (1 tiết / Giữa kỳ)"
          author={settings.author || user?.displayName || user?.name || user?.lcid || 'Giáo viên'}
          school={settings.school || 'Trường THPT Chuyên'}
          academicYear={settings.academicYear || '2026 - 2027'}
          collaborators={[]}
          matrixDuration={fullDuration || 45}
          fullDuration={fullDuration || 90}
          structure={structure}
          passages={passages}
          questions={questions}
          categories={categories}
          onApplyJson={(payload) => {
            if (payload.quizTitle) setPubTitle(payload.quizTitle);
            if (payload.grade) setPubClass(payload.grade);
            if (payload.subject) setPubSubject(payload.subject);
            if (payload.passages) setPassages(payload.passages);
            if (payload.structure) setStructure(payload.structure);
            if (payload.fullDuration) setFullDuration(payload.fullDuration);

            // BẢO TOÀN VÀ ĐỒNG BỘ THUỘC TÍNH ĐỀ THI KỂ CẢ KHI JSON KHÔNG CÓ
            setSettings((prev) => ({
              ...prev,
              school: payload.school || prev.school,
              author: payload.author || prev.author,
              academicYear: payload.academicYear || prev.academicYear,
              subject: payload.subject || prev.subject,
              grade: payload.grade || prev.grade,
              duration: payload.fullDuration || prev.duration,
            }));

            if (Array.isArray(payload.questions)) {
              setQuestions(payload.questions);
            }
            showToast(`Đã đồng bộ ${(payload.questions || []).length} câu hỏi và bảo toàn toàn bộ thuộc tính đề thi!`);
            setViewMode('canvas');
          }}
          onSaveQuestions={(newQs) => {
            setQuestions(newQs);
            showToast(`Đã đồng bộ ${newQs.length} câu hỏi từ JSON Code!`);
            setViewMode('canvas');
          }}
          onClose={() => setViewMode('canvas')}
          onToast={showToast}
        />
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // GIAO DIỆN CHÍNH: DASHBOARD A4 CANVAS
  // ---------------------------------------------------------------------------
  return (
    <div className="bg-slate-100/90 text-slate-800 min-h-screen flex flex-col font-sans select-none print:bg-white print:p-0">
      {/* ----------------------------------------------------------------- */}
      {/* 1. TOP NAVIGATION / HEADER BAR                                     */}
      {/* ----------------------------------------------------------------- */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs px-4 py-2.5 flex items-center justify-between gap-4 print:hidden">
        {/* Góc trái: Logo & Đổi tên đề & Trạng thái lưu */}
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="w-9 h-9 rounded-xl bg-linear-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20 shrink-0">
            <FileText className="w-5 h-5" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              {isEditingTitle ? (
                <input
                  type="text"
                  value={pubTitle}
                  onChange={(e) => setPubTitle(e.target.value)}
                  onBlur={() => setIsEditingTitle(false)}
                  onKeyDown={(e) => e.key === 'Enter' && setIsEditingTitle(false)}
                  autoFocus
                  className="px-2 py-0.5 text-sm font-black text-slate-900 bg-white border border-blue-500 rounded-md focus:outline-hidden w-full max-w-lg shadow-inner"
                />
              ) : (
                <div
                  onClick={() => setIsEditingTitle(true)}
                  className="group flex items-center gap-1.5 cursor-pointer max-w-lg truncate"
                  title="Nhấp để đổi tên đề thi"
                >
                  <h1 className="text-sm font-black text-slate-900 truncate tracking-tight group-hover:text-blue-600 transition-colors">
                    {pubTitle || 'Đề Thi Chưa Đặt Tên'}
                  </h1>
                  <Edit3 className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-500 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
              )}

              {/* Huy hiệu trạng thái lưu */}
              <div className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200 shrink-0">
                {saveStatus === 'saved' ? (
                  <>
                    <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                    <span className="text-emerald-700">Đã lưu</span>
                  </>
                ) : saveStatus === 'saving' ? (
                  <>
                    <Clock className="w-3 h-3 text-amber-500 animate-spin" />
                    <span className="text-amber-700">Đang lưu...</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-3 h-3 text-rose-500" />
                    <span className="text-rose-700">Chưa lưu</span>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-500 font-semibold truncate mt-0.5">
              <span>{pubSubject || 'Toán học'}</span>
              <span>•</span>
              <span>{pubClass || 'Lớp 12'}</span>
              <span>•</span>
              <span>{fullDuration || 50} phút</span>
              <span>•</span>
              <span className="text-blue-600 font-bold">{questions.length} câu hỏi ({stats.totalScore} đ)</span>
            </div>
          </div>
        </div>

        {/* Góc phải: CÁC NÚT SỔ RA TINH GỌN (Menu Popover Dropdowns) */}
        <div className="flex items-center gap-2 shrink-0">
          {/* DROPDOWN 1: ✨ Trợ lý AI */}
          <div className="relative dropdown-container">
            <button
              type="button"
              onClick={() => setActiveDropdown(activeDropdown === 'ai' ? null : 'ai')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                activeDropdown === 'ai'
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-500/20'
                  : 'bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Trợ lý AI</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${activeDropdown === 'ai' ? 'rotate-180' : ''}`} />
            </button>

            {activeDropdown === 'ai' && (
              <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl shadow-2xl border border-slate-200 p-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                <div className="px-2 py-1.5 border-b border-slate-100 mb-1">
                  <div className="text-[11px] font-black uppercase tracking-wider text-slate-400">Trợ Lý AI Thông Minh</div>
                  <div className="text-xs font-semibold text-slate-600">Tạo đề thi và tối ưu hóa ma trận tự động</div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setActiveDropdown(null);
                    if (onOpenAIGen) onOpenAIGen();
                    else showToast('Mở cửa sổ AI Soạn đề...');
                  }}
                  className="w-full flex items-start gap-2.5 p-2 rounded-xl hover:bg-purple-50 text-left transition-colors group"
                >
                  <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                    <Wand2 className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-800 group-hover:text-purple-700">🤖 AI Soạn đề tự động</div>
                    <div className="text-[11px] text-slate-500 leading-tight">Sinh đề theo chuyên đề, ma trận hoặc tài liệu Word/PDF</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveDropdown(null);
                    if (onOpenAIReview) onOpenAIReview();
                    else showToast('Mở cửa sổ AI Thẩm định ma trận...');
                  }}
                  className="w-full flex items-start gap-2.5 p-2 rounded-xl hover:bg-blue-50 text-left transition-colors group"
                >
                  <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-800 group-hover:text-blue-700">🔍 AI Thẩm định ma trận đề</div>
                    <div className="text-[11px] text-slate-500 leading-tight">Đánh giá tỷ lệ nhận thức, phát hiện câu sai logic</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveDropdown(null);
                    if (onOpenAIExplanation) onOpenAIExplanation();
                    else showToast('Mở cửa sổ AI Viết giải thích...');
                  }}
                  className="w-full flex items-start gap-2.5 p-2 rounded-xl hover:bg-emerald-50 text-left transition-colors group"
                >
                  <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                    <CheckSquare className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-800 group-hover:text-emerald-700">💡 AI Viết lời giải chi tiết</div>
                    <div className="text-[11px] text-slate-500 leading-tight">Tự động viết bước giải KaTeX cho tất cả câu hỏi</div>
                  </div>
                </button>
              </div>
            )}
          </div>

          {/* DROPDOWN 2: 📥 Nhập đề */}
          <div className="relative dropdown-container">
            <button
              type="button"
              onClick={() => setActiveDropdown(activeDropdown === 'import' ? null : 'import')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                activeDropdown === 'import'
                  ? 'bg-slate-800 text-white shadow-md'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Nhập đề</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${activeDropdown === 'import' ? 'rotate-180' : ''}`} />
            </button>

            {activeDropdown === 'import' && (
              <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-2xl border border-slate-200 p-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                <div className="px-2 py-1.5 border-b border-slate-100 mb-1">
                  <div className="text-[11px] font-black uppercase tracking-wider text-slate-400">Nguồn Nhập Dữ Liệu</div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setActiveDropdown(null);
                    setShowDocxImportModal(true);
                  }}
                  className="w-full flex items-center gap-2 p-2 rounded-xl hover:bg-slate-50 text-xs font-bold text-slate-700 hover:text-blue-600 transition-colors"
                >
                  <FileText className="w-4 h-4 text-blue-500" />
                  <span>Nhập từ tệp Word (.docx)</span>
                </button>

                <button
                  type="button"
                  onClick={handlePasteFromClipboard}
                  className="w-full flex items-center gap-2 p-2 rounded-xl hover:bg-slate-50 text-xs font-bold text-slate-700 hover:text-indigo-600 transition-colors"
                >
                  <Copy className="w-4 h-4 text-indigo-500" />
                  <span>Dán văn bản từ Clipboard</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveDropdown(null);
                    setIsLoadExamOpen(true);
                  }}
                  className="w-full flex items-center gap-2 p-2 rounded-xl hover:bg-slate-50 text-xs font-bold text-slate-700 hover:text-emerald-600 transition-colors"
                >
                  <FolderOpen className="w-4 h-4 text-emerald-500" />
                  <span>Nạp từ Kho đề thi đã lưu</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveDropdown(null);
                    setIsQuestionBankOpen(true);
                  }}
                  className="w-full flex items-center gap-2 p-2 rounded-xl hover:bg-slate-50 text-xs font-bold text-slate-700 hover:text-amber-600 transition-colors"
                >
                  <BookOpen className="w-4 h-4 text-amber-500" />
                  <span>Lấy từ Ngân hàng câu hỏi</span>
                </button>
              </div>
            )}
          </div>

          {/* DROPDOWN 3: 📤 Xuất & Chia sẻ */}
          <div className="relative dropdown-container">
            <button
              type="button"
              onClick={() => setActiveDropdown(activeDropdown === 'export' ? null : 'export')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                activeDropdown === 'export'
                  ? 'bg-slate-800 text-white shadow-md'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200'
              }`}
            >
              <Download className="w-3.5 h-3.5" />
              <span>Xuất & Chia sẻ</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${activeDropdown === 'export' ? 'rotate-180' : ''}`} />
            </button>

            {activeDropdown === 'export' && (
              <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-2xl border border-slate-200 p-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                <div className="px-2 py-1.5 border-b border-slate-100 mb-1">
                  <div className="text-[11px] font-black uppercase tracking-wider text-slate-400">Xuất File & Công Bố</div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setActiveDropdown(null);
                    setShowPreviewModal(true);
                  }}
                  className="w-full flex items-center gap-2 p-2 rounded-xl hover:bg-slate-50 text-xs font-bold text-slate-700 hover:text-blue-600 transition-colors"
                >
                  <Eye className="w-4 h-4 text-blue-500" />
                  <span>Xem trước bài thi học sinh</span>
                </button>

                {onTestInRunner && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveDropdown(null);
                      onTestInRunner();
                    }}
                    className="w-full flex items-center gap-2 p-2 rounded-xl hover:bg-slate-50 text-xs font-bold text-slate-700 hover:text-emerald-600 transition-colors"
                  >
                    <Play className="w-4 h-4 text-emerald-500" />
                    <span>Thử làm bài ngay (Runner)</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setActiveDropdown(null);
                    handlePrintExam();
                  }}
                  className="w-full flex items-center gap-2 p-2 rounded-xl hover:bg-slate-50 text-xs font-bold text-slate-700 hover:text-slate-900 transition-colors"
                >
                  <Printer className="w-4 h-4 text-slate-600" />
                  <span>In đề / Xuất PDF chuẩn A4</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveDropdown(null);
                    handleExportDocxText();
                  }}
                  className="w-full flex items-center gap-2 p-2 rounded-xl hover:bg-slate-50 text-xs font-bold text-slate-700 hover:text-indigo-600 transition-colors"
                >
                  <FileDown className="w-4 h-4 text-indigo-500" />
                  <span>Xuất file Word (.doc)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveDropdown(null);
                    handleExportJson();
                  }}
                  className="w-full flex items-center gap-2 p-2 rounded-xl hover:bg-slate-50 text-xs font-bold text-slate-700 hover:text-cyan-600 transition-colors"
                >
                  <Code className="w-4 h-4 text-cyan-500" />
                  <span>Tải tệp đề JSON</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveDropdown(null);
                    setShowShareModal(true);
                  }}
                  className="w-full flex items-center gap-2 p-2 rounded-xl hover:bg-slate-50 text-xs font-bold text-slate-700 hover:text-amber-600 transition-colors"
                >
                  <Share2 className="w-4 h-4 text-amber-500" />
                  <span>Lấy link chia sẻ bài thi</span>
                </button>
              </div>
            )}
          </div>

          {/* NÚT CHÍNH: LƯU & XUẤT BẢN */}
          <button
            type="button"
            onClick={() => {
              if (onPublish) onPublish();
              else showToast('Đã lưu bài thi vào bộ nhớ máy!');
            }}
            disabled={isPublishing}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-linear-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold shadow-md shadow-blue-500/20 active:scale-95 transition-all disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isPublishing ? 'Đang lưu...' : 'Xuất bản đề thi'}</span>
          </button>
        </div>
      </header>

      {/* ----------------------------------------------------------------- */}
      {/* 2. THANH CÔNG CỤ SOẠN THẢO CỐ ĐỊNH (STICKY EDITOR TOOLBAR)       */}
      {/* ----------------------------------------------------------------- */}
      <div className="sticky top-[53px] z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 py-2 flex flex-wrap items-center justify-between gap-2 shadow-xs print:hidden">
        {/* Nhóm công cụ menu sổ ra chính */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* MENU 1: ➕ THÊM CÂU HỎI (Sổ ra 10 dạng câu) */}
          <div className="relative dropdown-container">
            <button
              type="button"
              onClick={() => setActiveDropdown(activeDropdown === 'add_q' ? null : 'add_q')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black transition-all ${
                activeDropdown === 'add_q'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                  : 'bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200'
              }`}
            >
              <Plus className="w-4 h-4" />
              <span>Thêm câu hỏi</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${activeDropdown === 'add_q' ? 'rotate-180' : ''}`} />
            </button>

            {activeDropdown === 'add_q' && (
              <div className="absolute left-0 mt-2 w-[480px] bg-white rounded-2xl shadow-2xl border border-slate-200 p-3 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                <div className="grid grid-cols-2 gap-3">
                  {/* Cột 1: Chuẩn GDPT 2018 */}
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 px-2 py-0.5 border-b border-slate-100">
                      Cơ Bản GDPT 2018
                    </div>
                    {ALL_QUESTION_TYPES.filter((t) => t.category === 'core').map((t) => (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => handleAddQuestion(t.key)}
                        className="w-full flex items-start gap-2 p-2 rounded-xl hover:bg-blue-50 text-left transition-colors group"
                      >
                        <div className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 font-bold text-xs group-hover:scale-105 transition-transform">
                          {t.key === 'multiple' ? 'TN' : t.key === 'truefalse' ? 'Đ/S' : t.key === 'short' ? 'Số' : 'TL'}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-800 group-hover:text-blue-700 truncate">{t.label}</div>
                          <div className="text-[10px] text-slate-500 line-clamp-1">{t.desc}</div>
                        </div>
                      </button>
                    ))}
                  </div>

                  {/* Cột 2: Tương tác & Nâng cao */}
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 px-2 py-0.5 border-b border-slate-100">
                      Tương Tác & Nâng Cao
                    </div>
                    {ALL_QUESTION_TYPES.filter((t) => t.category === 'interactive').map((t) => (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => handleAddQuestion(t.key)}
                        className="w-full flex items-start gap-2 p-2 rounded-xl hover:bg-emerald-50 text-left transition-colors group"
                      >
                        <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 font-bold text-xs group-hover:scale-105 transition-transform">
                          {t.key === 'matching' ? 'Nối' : t.key === 'cloze' ? 'Điền' : t.key === 'ordering' ? 'Xếp' : t.key === 'multiselect' ? 'N-Đ' : t.key === 'grouping' ? 'Nhóm' : 'Lỗi'}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-800 group-hover:text-emerald-700 truncate">{t.label}</div>
                          <div className="text-[10px] text-slate-500 line-clamp-1">{t.desc}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* MENU 2: 📐 CHÈN NỘI DUNG (Sổ ra) */}
          <div className="relative dropdown-container">
            <button
              type="button"
              onClick={() => setActiveDropdown(activeDropdown === 'insert' ? null : 'insert')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                activeDropdown === 'insert'
                  ? 'bg-slate-800 text-white shadow-md'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Chèn nội dung</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${activeDropdown === 'insert' ? 'rotate-180' : ''}`} />
            </button>

            {activeDropdown === 'insert' && (
              <div className="absolute left-0 mt-2 w-64 bg-white rounded-2xl shadow-2xl border border-slate-200 p-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                <div className="px-2 py-1.5 border-b border-slate-100 mb-1">
                  <div className="text-[11px] font-black uppercase tracking-wider text-slate-400">Đa Phương Tiện & Toán Học</div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setActiveDropdown(null);
                    setFormulaPickerIdx(0);
                  }}
                  className="w-full flex items-center gap-2 p-2 rounded-xl hover:bg-slate-50 text-xs font-bold text-slate-700 hover:text-blue-600 transition-colors"
                >
                  <Code className="w-4 h-4 text-blue-500" />
                  <span>Công thức Toán KaTeX</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveDropdown(null);
                    setTableTargetIdx(0);
                  }}
                  className="w-full flex items-center gap-2 p-2 rounded-xl hover:bg-slate-50 text-xs font-bold text-slate-700 hover:text-emerald-600 transition-colors"
                >
                  <TableIcon className="w-4 h-4 text-emerald-500" />
                  <span>Bảng biểu dữ liệu (Markdown)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveDropdown(null);
                    setIsPassageModalOpen(true);
                  }}
                  className="w-full flex items-center gap-2 p-2 rounded-xl hover:bg-slate-50 text-xs font-bold text-slate-700 hover:text-purple-600 transition-colors"
                >
                  <BookOpen className="w-4 h-4 text-purple-500" />
                  <span>Đoạn văn đọc hiểu chung (Passage)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveDropdown(null);
                    setMediaDialogTarget({ idx: 0, type: 'image' });
                  }}
                  className="w-full flex items-center gap-2 p-2 rounded-xl hover:bg-slate-50 text-xs font-bold text-slate-700 hover:text-amber-600 transition-colors"
                >
                  <ImageIcon className="w-4 h-4 text-amber-500" />
                  <span>Hình ảnh minh họa</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveDropdown(null);
                    setMediaDialogTarget({ idx: 0, type: 'audio' });
                  }}
                  className="w-full flex items-center gap-2 p-2 rounded-xl hover:bg-slate-50 text-xs font-bold text-slate-700 hover:text-cyan-600 transition-colors"
                >
                  <Volume2 className="w-4 h-4 text-cyan-500" />
                  <span>Tệp âm thanh nghe (Listening)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveDropdown(null);
                    setMediaDialogTarget({ idx: 0, type: 'video' });
                  }}
                  className="w-full flex items-center gap-2 p-2 rounded-xl hover:bg-slate-50 text-xs font-bold text-slate-700 hover:text-rose-600 transition-colors"
                >
                  <VideoIcon className="w-4 h-4 text-rose-500" />
                  <span>Video bài giảng minh họa</span>
                </button>
              </div>
            )}
          </div>

          {/* MENU 3: ⚡ THAO TÁC NHANH (Sổ ra) */}
          <div className="relative dropdown-container">
            <button
              type="button"
              onClick={() => setActiveDropdown(activeDropdown === 'quick_ops' ? null : 'quick_ops')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                activeDropdown === 'quick_ops'
                  ? 'bg-slate-800 text-white shadow-md'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200'
              }`}
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>Thao tác nhanh</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${activeDropdown === 'quick_ops' ? 'rotate-180' : ''}`} />
            </button>

            {activeDropdown === 'quick_ops' && (
              <div className="absolute left-0 mt-2 w-64 bg-white rounded-2xl shadow-2xl border border-slate-200 p-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                <div className="px-2 py-1.5 border-b border-slate-100 mb-1">
                  <div className="text-[11px] font-black uppercase tracking-wider text-slate-400">Tiện Ích Đề Thi</div>
                </div>

                <button
                  type="button"
                  onClick={handleAutoDistributePoints}
                  className="w-full flex items-center gap-2 p-2 rounded-xl hover:bg-blue-50 text-xs font-bold text-slate-700 hover:text-blue-600 transition-colors"
                >
                  <Calculator className="w-4 h-4 text-blue-500" />
                  <span>Tự động chia điểm (Thang 10)</span>
                </button>

                <button
                  type="button"
                  onClick={handleShuffleExam}
                  className="w-full flex items-center gap-2 p-2 rounded-xl hover:bg-purple-50 text-xs font-bold text-slate-700 hover:text-purple-600 transition-colors"
                >
                  <Shuffle className="w-4 h-4 text-purple-500" />
                  <span>Trộn đề tự động (Đảo câu)</span>
                </button>

                <div className="pt-1 border-t border-slate-100">
                  <div className="text-[10px] font-bold text-slate-400 px-2 py-1">Gán nhanh đáp án trắc nghiệm:</div>
                  <div className="grid grid-cols-4 gap-1 px-1">
                    {['A', 'B', 'C', 'D'].map((label, idx) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => handleQuickSetAll(idx)}
                        className="py-1 rounded-lg bg-slate-100 hover:bg-blue-600 hover:text-white text-xs font-black text-slate-700 transition-colors text-center"
                      >
                        All {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-1 mt-1 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveDropdown(null);
                      setShowClearConfirmModal(true);
                    }}
                    className="w-full flex items-center gap-2 p-2 rounded-xl hover:bg-rose-50 text-xs font-bold text-rose-600 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Xóa toàn bộ câu hỏi</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* MENU 4: 🛠️ TIỆN ÍCH & NÂNG CAO (Sổ ra) */}
          <div className="relative dropdown-container">
            <button
              type="button"
              onClick={() => setActiveDropdown(activeDropdown === 'tools' ? null : 'tools')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                activeDropdown === 'tools'
                  ? 'bg-slate-800 text-white shadow-md'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Tiện ích & Cấu hình</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${activeDropdown === 'tools' ? 'rotate-180' : ''}`} />
            </button>

            {activeDropdown === 'tools' && (
              <div className="absolute left-0 mt-2 w-64 bg-white rounded-2xl shadow-2xl border border-slate-200 p-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                <div className="px-2 py-1.5 border-b border-slate-100 mb-1">
                  <div className="text-[11px] font-black uppercase tracking-wider text-slate-400">Công Cụ Quản Trị</div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setActiveDropdown(null);
                    setIsPassageModalOpen(true);
                  }}
                  className="w-full flex items-center gap-2 p-2 rounded-xl hover:bg-slate-50 text-xs font-bold text-slate-700 hover:text-blue-600 transition-colors"
                >
                  <BookOpen className="w-4 h-4 text-blue-500" />
                  <span>Quản lý Ngữ liệu đọc hiểu</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveDropdown(null);
                    setIsQuestionBankOpen(true);
                  }}
                  className="w-full flex items-center gap-2 p-2 rounded-xl hover:bg-slate-50 text-xs font-bold text-slate-700 hover:text-emerald-600 transition-colors"
                >
                  <BookOpen className="w-4 h-4 text-emerald-500" />
                  <span>Ngân hàng câu hỏi cá nhân</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveDropdown(null);
                    setIsProctoringOpen(true);
                  }}
                  className="w-full flex items-center gap-2 p-2 rounded-xl hover:bg-slate-50 text-xs font-bold text-slate-700 hover:text-purple-600 transition-colors"
                >
                  <ShieldCheck className="w-4 h-4 text-purple-500" />
                  <span>Cấu hình Chống gian lận</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveDropdown(null);
                    setIsAnalyticsOpen(true);
                  }}
                  className="w-full flex items-center gap-2 p-2 rounded-xl hover:bg-slate-50 text-xs font-bold text-slate-700 hover:text-amber-600 transition-colors"
                >
                  <SlidersHorizontal className="w-4 h-4 text-amber-500" />
                  <span>Thống kê ma trận & Phổ điểm</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveDropdown(null);
                    setViewMode('json');
                  }}
                  className="w-full flex items-center gap-2 p-2 rounded-xl hover:bg-slate-50 text-xs font-bold text-slate-700 hover:text-indigo-600 transition-colors"
                >
                  <FileCode className="w-4 h-4 text-indigo-500" />
                  <span>Soạn thảo mã JSON trực tiếp</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveDropdown(null);
                    setIsGuideOpen(true);
                  }}
                  className="w-full flex items-center gap-2 p-2 rounded-xl hover:bg-slate-50 text-xs font-bold text-slate-700 hover:text-cyan-600 transition-colors"
                >
                  <HelpCircle className="w-4 h-4 text-cyan-500" />
                  <span>Hướng dẫn & Quy chuẩn đề thi</span>
                </button>
              </div>
            )}
          </div>

          {/* NÚT HƯỚNG DẪN 1-CHẠM TRỰC QUAN TRÊN HEADER */}
          <button
            type="button"
            onClick={() => {
              setActiveDropdown(null);
              setIsGuideOpen(true);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all bg-sky-50 text-sky-700 hover:bg-sky-100 hover:text-sky-800 border border-sky-200 cursor-pointer shadow-2xs"
            title="Xem Sổ tay Hướng dẫn Khảo thí, Cú pháp KaTeX, Markdown & Cấu trúc Đề thi"
          >
            <BookOpen className="w-3.5 h-3.5 text-sky-600" />
            <span>Hướng dẫn</span>
          </button>
        </div>

        {/* Nhóm định dạng nhanh & Toggle View Panels */}
        <div className="flex items-center gap-2">
          {/* Zoom In / Zoom Out */}
          <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => setZoomLevel((z) => Math.max(75, z - 10))}
              title="Thu nhỏ canvas"
              className="p-1 text-slate-600 hover:bg-white rounded-lg transition-colors"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono font-bold text-slate-700 px-1">{zoomLevel}%</span>
            <button
              type="button"
              onClick={() => setZoomLevel((z) => Math.min(130, z + 10))}
              title="Phóng to canvas"
              className="p-1 text-slate-600 hover:bg-white rounded-lg transition-colors"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Toggle Sidebar Outline */}
          <button
            type="button"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className={`p-1.5 rounded-xl border transition-colors ${
              !sidebarCollapsed ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-slate-100 text-slate-600 border-slate-200'
            }`}
            title="Đóng / Mở mục lục câu hỏi bên trái"
          >
            <Columns className="w-4 h-4" />
          </button>

          {/* Toggle Right Panel Inspector */}
          <button
            type="button"
            onClick={() => setRightPanelOpen(!rightPanelOpen)}
            className={`p-1.5 rounded-xl border transition-colors ${
              rightPanelOpen ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-slate-100 text-slate-600 border-slate-200'
            }`}
            title="Đóng / Mở bảng thông số & cài đặt bên phải"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ----------------------------------------------------------------- */}
      {/* 3. KHÔNG GIAN LÀM VIỆC CHÍNH (3 CỘT: OUTLINE - CANVAS - INSPECTOR) */}
      {/* ----------------------------------------------------------------- */}
      <div className="flex-1 flex overflow-hidden">
        {/* --------------------------------------------------------------- */}
        {/* CỘT TRÁI: OUTLINE & DANH SÁCH CÂU HỎI                           */}
        {/* --------------------------------------------------------------- */}
        {!sidebarCollapsed && (
          <aside className="w-64 bg-white border-r border-slate-200 flex flex-col shrink-0 print:hidden z-10 transition-all">
            {/* Thanh tìm kiếm & Bộ lọc */}
            <div className="p-3 border-b border-slate-100 space-y-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Tìm câu hỏi..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:border-blue-500 font-medium"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Bộ lọc mức độ nhận thức */}
              <div className="flex items-center gap-1 overflow-x-auto py-0.5 custom-scrollbar text-[10px]">
                <button
                  type="button"
                  onClick={() => setFilterLevel('all')}
                  className={`px-2 py-0.5 rounded-lg font-bold shrink-0 transition-colors ${
                    filterLevel === 'all' ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Tất cả ({questions.length})
                </button>
                {COGNITIVE_LEVELS.map((lvl) => (
                  <button
                    key={lvl.key}
                    type="button"
                    onClick={() => setFilterLevel(lvl.key)}
                    className={`px-2 py-0.5 rounded-lg font-bold shrink-0 transition-colors ${
                      filterLevel === lvl.key ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {lvl.shortLabel} ({stats.levelCounts[lvl.key]})
                  </button>
                ))}
              </div>
            </div>

            {/* Danh sách các câu hỏi (Outline Buttons) */}
            <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
              {filteredQuestions.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-400 font-medium">
                  Không tìm thấy câu hỏi phù hợp.
                </div>
              ) : (
                filteredQuestions.map((q, idx) => {
                  const actualIdx = questions.indexOf(q);
                  const lvlObj = COGNITIVE_LEVELS.find((l) => l.key === q.cognitiveLevel) || COGNITIVE_LEVELS[0];

                  return (
                    <button
                      key={actualIdx}
                      type="button"
                      onClick={() => scrollToQuestion(actualIdx)}
                      className="w-full text-left p-2 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-200 transition-all group flex items-start gap-2"
                    >
                      <div className="w-6 h-6 rounded-lg bg-slate-100 text-slate-700 font-black text-[11px] flex items-center justify-center shrink-0 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                        {actualIdx + 1}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1 mb-0.5">
                          <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded-md ${lvlObj.bgLight} ${lvlObj.color}`}>
                            {lvlObj.shortLabel}
                          </span>
                          <span className="text-[10px] font-mono font-bold text-slate-400">
                            {q.points ?? 0.25}đ
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-slate-700 line-clamp-1 leading-snug">
                          {q.question || 'Chưa nhập đề bài...'}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Chân cột trái: Tổng số câu */}
            <div className="p-3 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between text-xs font-bold text-slate-600">
              <span>Tổng câu: {questions.length}</span>
              <button
                type="button"
                onClick={() => handleAddQuestion('multiple')}
                className="text-blue-600 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm nhanh
              </button>
            </div>
          </aside>
        )}

        {/* --------------------------------------------------------------- */}
        {/* CỘT GIỮA: TRANG GIẤY A4 CANVAS (CENTER EDITOR WORKSPACE)        */}
        {/* --------------------------------------------------------------- */}
        <main
          ref={canvasRef}
          className="flex-1 overflow-y-auto p-4 md:p-8 flex justify-center custom-scrollbar print:p-0 print:overflow-visible"
        >
          {/* Vùng canvas A4 mô phỏng trang in */}
          <div
            style={{ zoom: `${zoomLevel}%` }}
            className="w-full max-w-[850px] bg-white shadow-2xl rounded-2xl border border-slate-200/80 p-6 md:p-10 space-y-6 transition-all min-h-[1100px] print:shadow-none print:border-none print:p-0 print:rounded-none"
          >
            {/* Header Đề thi trang in A4 */}
            <div className="border-b-2 border-slate-900 pb-4 mb-6">
              <div className="flex items-start justify-between gap-4">
                <div className="text-center font-bold text-xs uppercase tracking-wider space-y-0.5">
                  <div className="text-slate-700">{settings.school || 'SỞ GIÁO DỤC VÀ ĐÀO TẠO'}</div>
                  <div className="text-slate-900 font-black">TRƯỜNG THPT CHUYÊN</div>
                  <div className="text-[10px] text-slate-500 font-mono">MÃ ĐỀ: 101</div>
                </div>

                <div className="text-center font-bold space-y-1 flex-1 px-4">
                  <div className="text-sm md:text-base font-black text-slate-900 uppercase">
                    {pubTitle}
                  </div>
                  <div className="text-xs text-slate-600 font-semibold">
                    Môn: <span className="font-bold text-slate-900">{pubSubject}</span> - Lớp: <span className="font-bold text-slate-900">{pubClass}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 italic">
                    Thời gian làm bài: {fullDuration} phút (Không kể thời gian phát đề)
                  </div>
                </div>

                <div className="text-center text-xs space-y-1 font-semibold border border-slate-300 rounded-xl p-2 bg-slate-50 min-w-[120px]">
                  <div className="text-[10px] text-slate-500">ĐIỂM SỐ</div>
                  <div className="text-base font-black text-blue-600">/ 10.0</div>
                </div>
              </div>
            </div>

            {/* DANH SÁCH CARD CÂU HỎI TRÊN CANVAS */}
            {questions.length === 0 ? (
              <div className="text-center py-24 space-y-4 border-2 border-dashed border-slate-200 rounded-3xl p-8">
                <div className="w-16 h-16 rounded-3xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto shadow-inner">
                  <FileText className="w-8 h-8" />
                </div>
                <div className="space-y-1 max-w-sm mx-auto">
                  <h3 className="text-base font-black text-slate-800">Đề thi chưa có câu hỏi nào</h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Bấm nút <span className="font-bold text-blue-600">"Thêm câu hỏi"</span> ở thanh công cụ phía trên hoặc nhập từ tệp Word (.docx) để bắt đầu.
                  </p>
                </div>
                <div className="flex justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleAddQuestion('multiple')}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md shadow-blue-500/20"
                  >
                    + Thêm câu trắc nghiệm
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDocxImportModal(true)}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold border border-slate-200"
                  >
                    Nhập từ Word (.docx)
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {questions.map((q, idx) => {
                  const qTypeMeta = ALL_QUESTION_TYPES.find((t) => t.key === q.type) || ALL_QUESTION_TYPES[0];
                  const qLvlMeta = COGNITIVE_LEVELS.find((l) => l.key === q.cognitiveLevel) || COGNITIVE_LEVELS[0];

                  return (
                    <div
                      key={idx}
                      id={`q-card-${idx}`}
                      className="group relative bg-white rounded-2xl border border-slate-200/90 hover:border-blue-400 p-5 space-y-4 shadow-xs hover:shadow-md transition-all print:border-none print:shadow-none print:p-0 print:space-y-2"
                    >
                      {/* HEADER CARD CÂU HỎI */}
                      <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3 print:border-none print:pb-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          {/* Badge STT */}
                          <div className="px-2.5 py-1 rounded-xl bg-slate-900 text-white font-black text-xs shrink-0 shadow-xs">
                            Câu {idx + 1}
                          </div>

                          {/* Badge Loại câu hỏi */}
                          <span className={`text-[11px] font-bold px-2 py-0.5 rounded-lg border ${qTypeMeta.badgeColor}`}>
                            {qTypeMeta.label}
                          </span>

                          {/* Dropdown Mức độ nhận thức (Click sổ ra để đổi) */}
                          <div className="relative dropdown-container">
                            <button
                              type="button"
                              onClick={() => setActiveDropdown(activeDropdown === `lvl_${idx}` ? null : `lvl_${idx}`)}
                              className={`text-[11px] font-bold px-2 py-0.5 rounded-lg border flex items-center gap-1 transition-colors ${qLvlMeta.bgLight} ${qLvlMeta.color}`}
                              title="Nhấp để đổi mức độ nhận thức"
                            >
                              <span>{qLvlMeta.label}</span>
                              <ChevronDown className="w-3 h-3 opacity-60" />
                            </button>

                            {activeDropdown === `lvl_${idx}` && (
                              <div className="absolute left-0 mt-1 w-36 bg-white rounded-xl shadow-xl border border-slate-200 p-1 z-40">
                                {COGNITIVE_LEVELS.map((lvl) => (
                                  <button
                                    key={lvl.key}
                                    type="button"
                                    onClick={() => {
                                      updateQuestion(idx, { cognitiveLevel: lvl.key });
                                      setActiveDropdown(null);
                                    }}
                                    className={`w-full text-left px-2 py-1.5 rounded-lg text-xs font-bold flex items-center justify-between ${
                                      q.cognitiveLevel === lvl.key ? 'bg-slate-100 text-slate-900' : 'text-slate-600 hover:bg-slate-50'
                                    }`}
                                  >
                                    <span>{lvl.label}</span>
                                    {q.cognitiveLevel === lvl.key && <Check className="w-3.5 h-3.5 text-blue-600" />}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Nhập điểm số */}
                          <div className="flex items-center gap-1 text-xs font-bold text-slate-600 bg-slate-50 px-2 py-0.5 rounded-lg border border-slate-200">
                            <span>Điểm:</span>
                            <input
                              type="number"
                              step="0.05"
                              min="0"
                              value={q.points ?? 0.25}
                              onChange={(e) => updateQuestion(idx, { points: parseFloat(e.target.value) || 0 })}
                              className="w-12 text-center bg-white font-mono font-bold text-slate-800 rounded border border-slate-200 py-0.5"
                            />
                          </div>
                        </div>

                        {/* MENU 3 CHẤM SỔ RA CỦA TỪNG CÂU HỎI (Menu Dropdown gọn gàng) */}
                        <div className="flex items-center gap-1 print:hidden">
                          {/* Nút di chuyển lên / xuống */}
                          <button
                            type="button"
                            onClick={() => moveQuestion(idx, -1)}
                            disabled={idx === 0}
                            title="Di chuyển lên"
                            className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg disabled:opacity-30"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveQuestion(idx, 1)}
                            disabled={idx === questions.length - 1}
                            title="Di chuyển xuống"
                            className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg disabled:opacity-30"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>

                          {/* Dropdown Menu 3 chấm */}
                          <div className="relative dropdown-container">
                            <button
                              type="button"
                              onClick={() => setActiveDropdown(activeDropdown === `q_menu_${idx}` ? null : `q_menu_${idx}`)}
                              className={`p-1.5 rounded-lg transition-colors ${
                                activeDropdown === `q_menu_${idx}`
                                  ? 'bg-slate-800 text-white'
                                  : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
                              }`}
                              title="Tùy chọn nâng cao"
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>

                            {activeDropdown === `q_menu_${idx}` && (
                              <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-2xl border border-slate-200 p-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                                <div className="px-2 py-1 text-[10px] font-black uppercase tracking-wider text-slate-400 border-b border-slate-100 mb-1">
                                  Thao Tác Câu {idx + 1}
                                </div>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveDropdown(null);
                                    setFormulaPickerIdx(idx);
                                  }}
                                  className="w-full flex items-center gap-2 p-1.5 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-blue-600"
                                >
                                  <Code className="w-3.5 h-3.5 text-blue-500" />
                                  <span>Chèn công thức KaTeX</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveDropdown(null);
                                    setTableTargetIdx(idx);
                                  }}
                                  className="w-full flex items-center gap-2 p-1.5 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-emerald-600"
                                >
                                  <TableIcon className="w-3.5 h-3.5 text-emerald-500" />
                                  <span>Chèn bảng dữ liệu</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveDropdown(null);
                                    setMediaDialogTarget({ idx, type: 'image' });
                                    setMediaInputUrl(q.imageUrl || '');
                                  }}
                                  className="w-full flex items-center gap-2 p-1.5 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-amber-600"
                                >
                                  <ImageIcon className="w-3.5 h-3.5 text-amber-500" />
                                  <span>{q.imageUrl ? 'Sửa ảnh minh họa' : 'Chèn ảnh minh họa'}</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveDropdown(null);
                                    setMediaDialogTarget({ idx, type: 'audio' });
                                    setMediaInputUrl(q.audioUrl || '');
                                  }}
                                  className="w-full flex items-center gap-2 p-1.5 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-cyan-600"
                                >
                                  <Volume2 className="w-3.5 h-3.5 text-cyan-500" />
                                  <span>{q.audioUrl ? 'Sửa tệp âm thanh' : 'Chèn âm thanh bài nghe'}</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveDropdown(null);
                                    setMediaDialogTarget({ idx, type: 'video' });
                                    setMediaInputUrl(q.videoUrl || '');
                                  }}
                                  className="w-full flex items-center gap-2 p-1.5 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-rose-600"
                                >
                                  <VideoIcon className="w-3.5 h-3.5 text-rose-500" />
                                  <span>{q.videoUrl ? 'Sửa video' : 'Chèn video minh họa'}</span>
                                </button>

                                {q.type === 'essay' && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveDropdown(null);
                                      setRubricTargetIdx(idx);
                                      setIsRubricOpen(true);
                                    }}
                                    className="w-full flex items-center gap-2 p-1.5 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-purple-600"
                                  >
                                    <CheckSquare className="w-3.5 h-3.5 text-purple-500" />
                                    <span>Thiết lập Barem điểm</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveDropdown(null);
                                    handleSaveToBank(q);
                                  }}
                                  className="w-full flex items-center gap-2 p-1.5 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-emerald-600"
                                >
                                  <BookOpen className="w-3.5 h-3.5 text-emerald-500" />
                                  <span>Lưu vào Ngân hàng</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveDropdown(null);
                                    duplicateQuestion(idx);
                                  }}
                                  className="w-full flex items-center gap-2 p-1.5 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-indigo-600"
                                >
                                  <Copy className="w-3.5 h-3.5 text-indigo-500" />
                                  <span>Nhân bản câu này</span>
                                </button>

                                <div className="pt-1 mt-1 border-t border-slate-100">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveDropdown(null);
                                      removeQuestion(idx);
                                    }}
                                    className="w-full flex items-center gap-2 p-1.5 rounded-lg text-xs font-bold text-rose-600 hover:bg-rose-50"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Xóa câu hỏi này</span>
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* ĐA PHƯƠNG TIỆN PREVIEW NẾU CÓ */}
                      {q.imageUrl && (
                        <div className="relative group/media inline-block max-w-md">
                          <img
                            src={q.imageUrl}
                            alt={`Minh họa câu ${idx + 1}`}
                            className="max-h-56 rounded-xl border border-slate-200 object-contain shadow-xs"
                          />
                          <button
                            type="button"
                            onClick={() => updateQuestion(idx, { imageUrl: undefined })}
                            className="absolute top-2 right-2 bg-slate-900/80 hover:bg-rose-600 text-white p-1 rounded-lg opacity-0 group-hover/media:opacity-100 transition-opacity print:hidden"
                            title="Xóa ảnh"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      {q.audioUrl && (
                        <div className="p-2 bg-slate-50 border border-slate-200 rounded-xl max-w-md space-y-1">
                          <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
                            <span className="flex items-center gap-1 text-cyan-600"><Volume2 className="w-3.5 h-3.5" /> File nghe Audio:</span>
                            <button
                              type="button"
                              onClick={() => updateQuestion(idx, { audioUrl: undefined })}
                              className="text-rose-500 hover:underline print:hidden"
                            >
                              Xóa audio
                            </button>
                          </div>
                          <AudioPlayer url={q.audioUrl} maxPlays={q.maxAudioPlays} />
                        </div>
                      )}

                      {q.videoUrl && (
                        <div className="p-2 bg-slate-50 border border-slate-200 rounded-xl max-w-md space-y-1">
                          <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
                            <span className="flex items-center gap-1 text-rose-600"><VideoIcon className="w-3.5 h-3.5" /> Video bài giảng:</span>
                            <button
                              type="button"
                              onClick={() => updateQuestion(idx, { videoUrl: undefined })}
                              className="text-rose-500 hover:underline print:hidden"
                            >
                              Xóa video
                            </button>
                          </div>
                          <VideoEmbed url={q.videoUrl} />
                        </div>
                      )}

                      {/* THÂN CARD: ĐỀ BÀI RICH TEXT (LOAD TRỰC TIẾP LATEX & MARKDOWN, BẤM VÀO ĐỂ SỬA KÝ TỰ) */}
                      <div className="space-y-1.5">
                        <InlineMathMarkdownEditor
                          value={q.question}
                          onChange={(val) => updateQuestion(idx, { question: val })}
                          placeholder="Nhấp vào để nhập nội dung câu hỏi (hỗ trợ công thức Toán dạng $x^2 + 1 = 0$ và Markdown)..."
                          isTextarea={true}
                          rows={2}
                          className="font-medium text-slate-800"
                        />
                      </div>

                      {/* ------------------------------------------------------------- */}
                      {/* KHU VỰC ĐÁP ÁN CHUYÊN BIỆT CHO TỪNG LOẠI TRONG 10 DẠNG CÂU HỎI */}
                      {/* ------------------------------------------------------------- */}
                      {/* 1. DẠNG TRẮC NGHIỆM (MULTIPLE CHOICE) */}
                      {q.type === 'multiple' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
                          {((q as MultipleChoiceQuestion).options || []).map((opt, oIdx) => {
                            const isCorrect = (q as MultipleChoiceQuestion).correct === oIdx;
                            const label = String.fromCharCode(65 + oIdx);

                            return (
                              <div
                                key={oIdx}
                                className={`flex items-start gap-2.5 p-2 rounded-xl border transition-all ${
                                  isCorrect
                                    ? 'bg-blue-50/80 border-blue-400 text-blue-900 shadow-xs'
                                    : 'bg-white border-slate-200 hover:border-slate-300 text-slate-800'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => updateQuestion(idx, { correct: oIdx })}
                                  className={`w-6 h-6 rounded-full flex items-center justify-center font-black text-xs shrink-0 transition-all cursor-pointer ${
                                    isCorrect ? 'bg-blue-600 text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-blue-100 hover:text-blue-700'
                                  }`}
                                  title={`Chọn phương án ${label} là đáp án đúng`}
                                >
                                  {label}
                                </button>
                                <div className="flex-1 min-w-0">
                                  <InlineMathMarkdownEditor
                                    value={opt}
                                    onChange={(val) => {
                                      const nextOpts = [...(q as MultipleChoiceQuestion).options];
                                      nextOpts[oIdx] = val;
                                      updateQuestion(idx, { options: nextOpts });
                                    }}
                                    placeholder={`Phương án ${label}...`}
                                    isTextarea={false}
                                    containerClassName="p-0.5"
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* 2. DẠNG ĐÚNG / SAI 4 Ý (TRUE / FALSE) */}
                      {q.type === 'truefalse' && (
                        <div className="space-y-2 pt-1">
                          {((q as TrueFalseQuestion).options || []).map((opt, oIdx) => {
                            const isCorrect = (q as TrueFalseQuestion).correctAnswers?.[oIdx] ?? false;
                            const label = String.fromCharCode(97 + oIdx);

                            return (
                              <div
                                key={oIdx}
                                className="flex items-center gap-2 p-2 rounded-xl bg-slate-50/80 border border-slate-200"
                              >
                                <span className="font-black text-xs text-slate-700 w-5 shrink-0">{label})</span>
                                <div className="flex-1 min-w-0">
                                  <InlineMathMarkdownEditor
                                    value={opt}
                                    onChange={(val) => {
                                      const nextOpts = [...(q as TrueFalseQuestion).options];
                                      nextOpts[oIdx] = val;
                                      updateQuestion(idx, { options: nextOpts });
                                    }}
                                    placeholder={`Mệnh đề / khẳng định ${label}...`}
                                    isTextarea={false}
                                    containerClassName="bg-white rounded-lg border border-slate-200/80 px-1"
                                  />
                                </div>
                                <div className="flex items-center gap-1 shrink-0 print:hidden">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const nextAns = [...((q as TrueFalseQuestion).correctAnswers || [false, false, false, false])];
                                      nextAns[oIdx] = true;
                                      updateQuestion(idx, { correctAnswers: nextAns });
                                    }}
                                    className={`px-2.5 py-1 rounded-lg text-xs font-black transition-colors cursor-pointer ${
                                      isCorrect ? 'bg-emerald-600 text-white shadow-xs' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                                    }`}
                                  >
                                    Đúng
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const nextAns = [...((q as TrueFalseQuestion).correctAnswers || [false, false, false, false])];
                                      nextAns[oIdx] = false;
                                      updateQuestion(idx, { correctAnswers: nextAns });
                                    }}
                                    className={`px-2.5 py-1 rounded-lg text-xs font-black transition-colors cursor-pointer ${
                                      !isCorrect ? 'bg-rose-600 text-white shadow-xs' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                                    }`}
                                  >
                                    Sai
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* 3. DẠNG ĐIỀN SỐ / TRẢ LỜI NGẮN (SHORT ANSWER) */}
                      {q.type === 'short' && (
                        <div className="flex items-center gap-2 pt-1 max-w-sm">
                          <span className="text-xs font-bold text-slate-600 shrink-0">Đáp án chuẩn:</span>
                          <input
                            type="text"
                            value={(q as ShortAnswerQuestion).correct || ''}
                            onChange={(e) => updateQuestion(idx, { correct: e.target.value })}
                            placeholder="Ví dụ: 12 hoặc -3.5 hoặc 3/4"
                            className="flex-1 px-3 py-1.5 rounded-xl border border-blue-400 bg-blue-50/50 text-xs font-mono font-bold text-blue-900 focus:outline-hidden shadow-inner"
                          />
                        </div>
                      )}

                      {/* 4. DẠNG TỰ LUẬN (ESSAY) */}
                      {q.type === 'essay' && (
                        <div className="space-y-2 pt-1">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-purple-700">Hướng dẫn chấm & Barem điểm:</span>
                            <button
                              type="button"
                              onClick={() => {
                                setRubricTargetIdx(idx);
                                setIsRubricOpen(true);
                              }}
                              className="text-xs font-bold text-purple-600 hover:underline flex items-center gap-1 cursor-pointer print:hidden"
                            >
                              <CheckSquare className="w-3.5 h-3.5" /> Barem từng bước ({q.rubrics?.length || 0})
                            </button>
                          </div>
                          <InlineMathMarkdownEditor
                            rows={3}
                            isTextarea={true}
                            value={(q as EssayQuestion).correct || ''}
                            onChange={(val) => updateQuestion(idx, { correct: val })}
                            placeholder="Nhập hướng dẫn giải, biểu điểm barem hoặc lời giải mẫu (hỗ trợ $...$ và Markdown)..."
                            className="text-xs font-medium text-slate-700 bg-purple-50/30 border-purple-200"
                          />
                        </div>
                      )}

                      {/* 5. DẠNG NỐI CẶP (MATCHING) */}
                      {q.type === 'matching' && (
                        <div className="space-y-2 pt-1">
                          <div className="text-xs font-bold text-teal-700">Các cặp ghép Cột A và Cột B:</div>
                          {((q as MatchingQuestion).pairs || []).map((pair, pIdx) => (
                            <div key={pair.id || pIdx} className="flex items-center gap-2">
                              <div className="flex-1 min-w-0">
                                <InlineMathMarkdownEditor
                                  value={pair.left}
                                  onChange={(val) => {
                                    const nextPairs = [...(q as MatchingQuestion).pairs];
                                    nextPairs[pIdx] = { ...nextPairs[pIdx], left: val };
                                    updateQuestion(idx, { pairs: nextPairs });
                                  }}
                                  placeholder={`Cột A - Mục ${pIdx + 1}`}
                                  isTextarea={false}
                                  containerClassName="border border-slate-200 rounded-lg px-1.5 py-0.5 bg-white"
                                />
                              </div>
                              <span className="text-slate-400 font-bold">⇄</span>
                              <div className="flex-1 min-w-0">
                                <InlineMathMarkdownEditor
                                  value={pair.right}
                                  onChange={(val) => {
                                    const nextPairs = [...(q as MatchingQuestion).pairs];
                                    nextPairs[pIdx] = { ...nextPairs[pIdx], right: val };
                                    updateQuestion(idx, { pairs: nextPairs });
                                  }}
                                  placeholder={`Cột B - Mục ${pIdx + 1}`}
                                  isTextarea={false}
                                  containerClassName="border border-slate-200 rounded-lg px-1.5 py-0.5 bg-white"
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* 6. DẠNG ĐIỀN KHUYẾT (CLOZE) */}
                      {q.type === 'cloze' && (
                        <div className="space-y-2 pt-1">
                          <div className="text-xs font-bold text-cyan-700">Danh sách các chỗ trống điền khuyết:</div>
                          {((q as ClozeQuestion).blanks || []).map((blank, bIdx) => (
                            <div key={blank.id || bIdx} className="flex items-center gap-2">
                              <span className="font-bold text-xs text-slate-700 w-8">[{blank.id}]:</span>
                              <div className="flex-1 min-w-0">
                                <InlineMathMarkdownEditor
                                  value={blank.correct}
                                  onChange={(val) => {
                                    const nextBlanks = [...(q as ClozeQuestion).blanks];
                                    nextBlanks[bIdx] = { ...nextBlanks[bIdx], correct: val };
                                    updateQuestion(idx, { blanks: nextBlanks });
                                  }}
                                  placeholder={`Đáp án cho vị trí [${blank.id}]`}
                                  isTextarea={false}
                                  containerClassName="border border-slate-200 rounded-lg px-1.5 py-0.5 bg-white"
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* 7. DẠNG SẮP XẾP THỨ TỰ (ORDERING) */}
                      {q.type === 'ordering' && (
                        <div className="space-y-1.5 pt-1">
                          <div className="text-xs font-bold text-indigo-700">Các bước theo đúng trình tự chuẩn:</div>
                          {((q as OrderingQuestion).items || []).map((item, itIdx) => (
                            <div key={item.id || itIdx} className="flex items-center gap-2">
                              <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-800 font-bold text-xs flex items-center justify-center shrink-0">
                                {itIdx + 1}
                              </span>
                              <div className="flex-1 min-w-0">
                                <InlineMathMarkdownEditor
                                  value={item.text}
                                  onChange={(val) => {
                                    const nextItems = [...(q as OrderingQuestion).items];
                                    nextItems[itIdx] = { ...nextItems[itIdx], text: val };
                                    updateQuestion(idx, { items: nextItems });
                                  }}
                                  placeholder={`Nội dung bước ${itIdx + 1}`}
                                  isTextarea={false}
                                  containerClassName="border border-slate-200 rounded-lg px-1.5 py-0.5 bg-white"
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* 8. DẠNG NHIỀU ĐÁP ÁN ĐÚNG (MULTISELECT) */}
                      {q.type === 'multiselect' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
                          {((q as MultiSelectQuestion).options || []).map((opt, oIdx) => {
                            const isChecked = ((q as MultiSelectQuestion).correct || []).includes(oIdx);
                            const label = String.fromCharCode(65 + oIdx);

                            return (
                              <div
                                key={oIdx}
                                onClick={() => {
                                  const cur = (q as MultiSelectQuestion).correct || [];
                                  const next = isChecked ? cur.filter((i) => i !== oIdx) : [...cur, oIdx];
                                  updateQuestion(idx, { correct: next });
                                }}
                                className={`flex items-start gap-2.5 p-2 rounded-xl border transition-all cursor-pointer ${
                                  isChecked
                                    ? 'bg-sky-50 border-sky-400 text-sky-900'
                                    : 'bg-white border-slate-200 hover:border-slate-300'
                                }`}
                              >
                                <div
                                  className={`w-5 h-5 rounded-md flex items-center justify-center font-bold text-xs shrink-0 ${
                                    isChecked ? 'bg-sky-600 text-white' : 'border border-slate-300'
                                  }`}
                                >
                                  {isChecked ? <Check className="w-3.5 h-3.5" /> : label}
                                </div>
                                <div className="flex-1 min-w-0" onClick={(e) => e.stopPropagation()}>
                                  <InlineMathMarkdownEditor
                                    value={opt}
                                    onChange={(val) => {
                                      const nextOpts = [...(q as MultiSelectQuestion).options];
                                      nextOpts[oIdx] = val;
                                      updateQuestion(idx, { options: nextOpts });
                                    }}
                                    placeholder={`Phương án ${label}...`}
                                    isTextarea={false}
                                    containerClassName="p-0.5"
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* 9. DẠNG PHÂN LOẠI NHÓM (GROUPING) */}
                      {q.type === 'grouping' && (
                        <div className="space-y-2 pt-1">
                          <div className="text-xs font-bold text-orange-700">Các mục phân loại:</div>
                          {((q as GroupingQuestion).items || []).map((item, itIdx) => (
                            <div key={item.id || itIdx} className="flex items-center gap-2">
                              <input
                                type="text"
                                value={item.text}
                                onChange={(e) => {
                                  const nextItems = [...(q as GroupingQuestion).items];
                                  nextItems[itIdx] = { ...nextItems[itIdx], text: e.target.value };
                                  updateQuestion(idx, { items: nextItems });
                                }}
                                placeholder={`Mục ${itIdx + 1}`}
                                className="flex-1 px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs font-semibold"
                              />
                            </div>
                          ))}
                        </div>
                      )}

                      {/* 10. DẠNG TÌM LỖI SAI (ERROR IDENTIFICATION) */}
                      {q.type === 'error_identification' && (
                        <div className="space-y-2 pt-1">
                          <div className="text-xs font-bold text-rose-700">Vị trí gạch chân & Sửa lại:</div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-slate-600">Sửa lại cho đúng:</span>
                            <input
                              type="text"
                              value={(q as ErrorIdentificationQuestion).correctCorrection || ''}
                              onChange={(e) => updateQuestion(idx, { correctCorrection: e.target.value })}
                              placeholder="Từ hoặc cụm từ viết lại cho chuẩn..."
                              className="flex-1 px-2.5 py-1 bg-rose-50/50 border border-rose-200 rounded-lg text-xs font-bold text-rose-900"
                            />
                          </div>
                        </div>
                      )}

                      {/* LỜI GIẢI CHI TIẾT (LOAD TRỰC TIẾP LATEX & MARKDOWN, BẤM VÀO ĐỂ SỬA KÝ TỰ) */}
                      <div className="pt-2 border-t border-slate-100">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[11px] font-black uppercase text-emerald-700 tracking-wider">
                            Lời giải chi tiết / Hướng dẫn giải:
                          </span>
                        </div>
                        <InlineMathMarkdownEditor
                          value={q.explanation || ''}
                          onChange={(val) => updateQuestion(idx, { explanation: val })}
                          placeholder="Nhấp vào để nhập lời giải chi tiết (hỗ trợ công thức Toán $...$ và Markdown)..."
                          isTextarea={true}
                          rows={2}
                          className="text-xs font-serif text-emerald-950"
                          containerClassName="bg-emerald-50/30 rounded-xl"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </main>

        {/* --------------------------------------------------------------- */}
        {/* CỘT PHẢI: INSPECTOR & CÀI ĐẶT ĐỀ THI                            */}
        {/* --------------------------------------------------------------- */}
        {rightPanelOpen && (
          <aside className="w-72 bg-white border-l border-slate-200 flex flex-col shrink-0 print:hidden z-10">
            {/* Tabs chọn giữa Ma trận & Cài đặt */}
            <div className="flex items-center border-b border-slate-200 p-1 bg-slate-50/80">
              <button
                type="button"
                onClick={() => setRightPanelTab('matrix')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  rightPanelTab === 'matrix' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Ma trận đề ({questions.length})
              </button>
              <button
                type="button"
                onClick={() => setRightPanelTab('settings')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  rightPanelTab === 'settings' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Thiết lập đề
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-5 custom-scrollbar">
              {rightPanelTab === 'matrix' ? (
                <>
                  {/* Phân bổ Mức độ nhận thức GDPT 2018 */}
                  <div className="space-y-2.5">
                    <div className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                      Tỷ Lệ Mức Độ Nhận Thức
                    </div>
                    <div className="space-y-2">
                      {COGNITIVE_LEVELS.map((lvl) => {
                        const count = stats.levelCounts[lvl.key];
                        const pct = stats.totalQ > 0 ? Math.round((count / stats.totalQ) * 100) : 0;
                        return (
                          <div key={lvl.key} className="space-y-1">
                            <div className="flex justify-between text-xs font-bold">
                              <span className={lvl.color}>{lvl.label}</span>
                              <span className="font-mono text-slate-600">{count} câu ({pct}%)</span>
                            </div>
                            <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                              <div
                                style={{ width: `${pct}%` }}
                                className={`h-full rounded-full transition-all duration-300 ${
                                  lvl.key === 'nhan_biet'
                                    ? 'bg-emerald-500'
                                    : lvl.key === 'thong_hieu'
                                    ? 'bg-blue-500'
                                    : lvl.key === 'van_dung'
                                    ? 'bg-amber-500'
                                    : 'bg-rose-500'
                                }`}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Phân bổ các dạng câu hỏi */}
                  <div className="space-y-2 pt-3 border-t border-slate-100">
                    <div className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                      Cơ Cấu Dạng Câu Hỏi
                    </div>
                    <div className="space-y-1 text-xs font-semibold">
                      {ALL_QUESTION_TYPES.map((t) => {
                        const count = stats.typeCounts[t.key] || 0;
                        if (count === 0) return null;
                        return (
                          <div key={t.key} className="flex justify-between py-1 border-b border-slate-50">
                            <span className="text-slate-700">{t.label}</span>
                            <span className="font-bold font-mono text-slate-900">{count}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Tổng điểm & Điểm chuẩn */}
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1 text-xs">
                    <div className="flex justify-between font-bold">
                      <span>Tổng điểm hiện tại:</span>
                      <span className={`font-mono ${stats.totalScore === 10 ? 'text-emerald-600' : 'text-blue-600'}`}>
                        {stats.totalScore} / 10.0
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-500">
                      <span>Tổng số từ đề bài:</span>
                      <span className="font-mono">{stats.totalWords} từ</span>
                    </div>
                  </div>
                </>
              ) : (
                /* TAB CÀI ĐẶT ĐỀ THI */
                <div className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600">Thời gian làm bài (phút):</label>
                    <input
                      type="number"
                      value={fullDuration}
                      onChange={(e) => setFullDuration(parseInt(e.target.value) || 50)}
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600">Môn học:</label>
                    <input
                      type="text"
                      value={pubSubject}
                      onChange={(e) => setPubSubject(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600">Khối lớp:</label>
                    <input
                      type="text"
                      value={pubClass}
                      onChange={(e) => setPubClass(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600">Trường / Đơn vị tổ chức:</label>
                    <input
                      type="text"
                      value={settings.school}
                      onChange={(e) => setSettings({ ...settings, school: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600">Năm học:</label>
                    <input
                      type="text"
                      value={settings.academicYear}
                      onChange={(e) => setSettings({ ...settings, academicYear: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold"
                    />
                  </div>

                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.shuffleQuestions}
                        onChange={(e) => setSettings({ ...settings, shuffleQuestions: e.target.checked })}
                        className="rounded text-blue-600"
                      />
                      <span>Đảo ngẫu nhiên thứ tự câu hỏi</span>
                    </label>

                    <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.shuffleAnswers}
                        onChange={(e) => setSettings({ ...settings, shuffleAnswers: e.target.checked })}
                        className="rounded text-blue-600"
                      />
                      <span>Đảo ngẫu nhiên phương án A, B, C, D</span>
                    </label>
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* ----------------------------------------------------------------- */}
      {/* 4. THANH TRẠNG THÁI DƯỚI CÙNG (BOTTOM STATUS BAR)                 */}
      {/* ----------------------------------------------------------------- */}
      <footer className="bg-white border-t border-slate-200 px-4 py-1.5 flex items-center justify-between text-[11px] font-bold text-slate-500 print:hidden z-20">
        <div className="flex items-center gap-3">
          <span>{questions.length} câu hỏi</span>
          <span>•</span>
          <span className="text-blue-600 font-bold">{stats.totalScore} / 10.0 điểm</span>
          <span>•</span>
          <span>{stats.totalWords} từ</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowHelpModal(true)}
            className="flex items-center gap-1 hover:text-slate-800 cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Phím tắt & Hướng dẫn</span>
          </button>
        </div>
      </footer>

      {/* ----------------------------------------------------------------- */}
      {/* MODAL 1: BẢNG CHỌN KÝ HIỆU TOÁN KATEX                             */}
      {/* ----------------------------------------------------------------- */}
      {formulaPickerIdx !== null && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-slate-800 uppercase flex items-center gap-1.5">
                <Code className="w-4 h-4 text-blue-600" /> Chèn Công Thức Toán KaTeX
              </h3>
              <button
                type="button"
                onClick={() => setFormulaPickerIdx(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-500 font-medium">
              Nhấp vào mẫu ký hiệu bên dưới để chèn trực tiếp vào câu hỏi:
            </p>

            <div className="grid grid-cols-3 gap-2">
              {[
                { label: 'Phân số', code: '$\\frac{a}{b}$' },
                { label: 'Căn bậc hai', code: '$\\sqrt{x}$' },
                { label: 'Số mũ', code: '$x^2$' },
                { label: 'Chỉ số dưới', code: '$x_1$' },
                { label: 'Tích phân', code: '$\\int_{a}^{b} f(x)dx$' },
                { label: 'Tổng sigma', code: '$\\sum_{i=1}^{n}$' },
                { label: 'Hệ phương trình', code: '$\\begin{cases} x + y = 1 \\\\ x - y = 0 \\end{cases}$' },
                { label: 'Góc / Pi', code: '$\\pi, \\alpha, \\beta$' },
                { label: 'Vectơ', code: '$\\vec{u}$' },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => insertFormulaTemplate(item.code)}
                  className="p-2.5 rounded-xl border border-slate-200 hover:border-blue-500 hover:bg-blue-50 text-center transition-all group"
                >
                  <div className="text-xs font-mono font-bold text-slate-800 group-hover:text-blue-600 truncate">{item.code}</div>
                  <div className="text-[10px] text-slate-400 mt-1">{item.label}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------------------- */}
      {/* MODAL 2: DIALOG CHÈN LINK ẢNH / AUDIO / VIDEO                     */}
      {/* ----------------------------------------------------------------- */}
      {mediaDialogTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-slate-800 uppercase">
                {mediaDialogTarget.type === 'image'
                  ? 'Chèn Hình Ảnh Minh Họa'
                  : mediaDialogTarget.type === 'audio'
                  ? 'Chèn Tệp Âm Thanh (Audio)'
                  : 'Chèn Video Bài Giảng'}
              </h3>
              <button
                type="button"
                onClick={() => setMediaDialogTarget(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Đường dẫn URL trực tiếp:</label>
              <input
                type="text"
                value={mediaInputUrl}
                onChange={(e) => setMediaInputUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-hidden focus:border-blue-500"
              />
              <p className="text-[10px] text-slate-400">
                {mediaDialogTarget.type === 'video'
                  ? 'Hỗ trợ link YouTube (ví dụ: https://www.youtube.com/watch?v=...) hoặc tệp MP4.'
                  : mediaDialogTarget.type === 'audio'
                  ? 'Hỗ trợ tệp MP3 trực tuyến.'
                  : 'Hỗ trợ link ảnh PNG, JPG, WebP.'}
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setMediaDialogTarget(null)}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleConfirmMedia}
                className="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white shadow-md shadow-blue-500/20"
              >
                Lưu liên kết
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------------------- */}
      {/* MODAL 3: XÁC NHẬN XÓA TOÀN BỘ CÂU HỎI                            */}
      {/* ----------------------------------------------------------------- */}
      {showClearConfirmModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-2xl border border-slate-200 text-center">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-black text-slate-900 uppercase">Xác nhận xóa toàn bộ?</h3>
              <p className="text-xs text-slate-500">
                Thao tác này sẽ xóa sạch tất cả {questions.length} câu hỏi hiện có trong đề thi và không thể hoàn tác.
              </p>
            </div>
            <div className="flex justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowClearConfirmModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleClearAllQuestions}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white shadow-md shadow-rose-500/20"
              >
                Đồng ý xóa hết
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------------------- */}
      {/* MODAL 4: NHẬP TỪ TỆP WORD (.DOCX)                                */}
      {/* ----------------------------------------------------------------- */}
      {showDocxImportModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-slate-800 uppercase flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-blue-600" /> Nhập Đề Từ File Word (.docx)
              </h3>
              <button
                type="button"
                onClick={() => setShowDocxImportModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <p className="text-xs text-slate-600 leading-relaxed font-medium">
                Hệ thống tự động nhận diện câu hỏi theo quy chuẩn Bộ GD&ĐT:
                <br />• Trắc nghiệm: <span className="font-mono text-blue-600">Câu 1: ... A. ... B. ...</span>
                <br />• Đúng/Sai: <span className="font-mono text-blue-600">a) ... b) ...</span>
                <br />• Điền số: <span className="font-mono text-blue-600">Đáp án: 12</span>
              </p>

              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-blue-300 hover:border-blue-500 bg-blue-50/30 hover:bg-blue-50/60 rounded-2xl p-6 text-center cursor-pointer transition-colors space-y-2"
              >
                <Upload className="w-8 h-8 text-blue-600 mx-auto" />
                <div className="text-xs font-bold text-slate-700">Chọn tệp .docx từ máy tính</div>
                <div className="text-[10px] text-slate-400">Dung lượng tối đa 20MB</div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".docx"
                  onChange={handleImportDocx}
                  className="hidden"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------------------- */}
      {/* MODAL 5: XEM TRƯỚC ĐỀ THI LIVE PREVIEW                            */}
      {/* ----------------------------------------------------------------- */}
      {showPreviewModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-800 uppercase flex items-center gap-2">
                <Eye className="w-4 h-4 text-blue-600" /> Xem Trước Giao Diện Học Sinh
              </h3>
              <button
                type="button"
                onClick={() => setShowPreviewModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 custom-scrollbar bg-slate-50">
              <ExamLivePreview
                title={pubTitle}
                grade={pubClass}
                subject={pubSubject}
                duration={fullDuration}
                questions={questions}
              />
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------------------- */}
      {/* MODAL 6: LẤY LINK CHIA SẺ BÀI THI                                 */}
      {/* ----------------------------------------------------------------- */}
      {showShareModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-slate-800 uppercase flex items-center gap-2">
                <Share2 className="w-4 h-4 text-blue-600" /> Chia Sẻ Liên Kết Làm Bài
              </h3>
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <p className="text-xs text-slate-600 font-medium">
                Sao chép liên kết này để gửi cho học sinh hoặc nhúng vào nhóm Zalo/Google Classroom:
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={typeof window !== 'undefined' ? `${window.location.origin}/exam` : ''}
                  className="flex-1 px-3 py-2 rounded-xl bg-slate-100 text-xs font-mono font-bold text-slate-700 border border-slate-200"
                />
                <button
                  type="button"
                  onClick={() => {
                    copyTextToClipboard(window.location.origin + '/exam');
                    showToast('Đã sao chép liên kết vào clipboard!');
                  }}
                  className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-xs"
                >
                  Sao chép
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------------------- */}
      {/* MODAL 7: HƯỚNG DẪN & PHÍM TẮT                                     */}
      {/* ----------------------------------------------------------------- */}
      {showHelpModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-slate-800 uppercase flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-blue-600" /> Hướng Dẫn & Phím Tắt
              </h3>
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs font-semibold text-slate-700">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span>Công thức Toán KaTeX:</span>
                <span className="font-mono text-blue-600">$x^2 + 1 = 0$</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span>Phân số:</span>
                <span className="font-mono text-blue-600">{"$\\frac{a}{b}$"}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span>Căn bậc hai:</span>
                <span className="font-mono text-blue-600">{"$\\sqrt{x}$"}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span>Đóng popup nhanh:</span>
                <span className="font-mono text-slate-500">Phím Escape (Esc)</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span>Tự động lưu:</span>
                <span className="text-emerald-600 font-bold">Bật sẵn sau mỗi thao tác</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------------------- */}
      {/* CÁC SUB-MODALS HỆ THỐNG DÙNG CHUNG CỦA LC EDU                     */}
      {/* ----------------------------------------------------------------- */}
      {/* Table Generator Modal */}
      <TableModal
        isOpen={tableTargetIdx !== null}
        onClose={() => setTableTargetIdx(null)}
        onInsertTable={(mdTable) => {
          if (tableTargetIdx !== null) {
            const q = questions[tableTargetIdx];
            if (q) {
              updateQuestion(tableTargetIdx, {
                question: (q.question || '') + '\n' + mdTable,
              });
              showToast('Đã chèn bảng dữ liệu Markdown vào câu hỏi!');
            }
          }
          setTableTargetIdx(null);
        }}
      />

      {/* Shared Passage Manager Modal */}
      <PassageManagerModal
        isOpen={isPassageModalOpen}
        onClose={() => setIsPassageModalOpen(false)}
        passages={passages}
        onSavePassages={(newPassages) => {
          setPassages(newPassages);
          showToast(`Đã lưu ${newPassages.length} đoạn ngữ liệu đọc hiểu!`);
        }}
      />

      {/* Question Bank Modal */}
      <QuestionBankModal
        isOpen={isQuestionBankOpen}
        onClose={() => setIsQuestionBankOpen(false)}
        currentSubject={pubSubject}
        onSelectQuestion={(bankQ) => {
          setQuestions((prev) => [...prev, bankQ]);
          showToast('Đã thêm 1 câu hỏi từ Ngân hàng vào đề thi!');
        }}
      />

      {/* Exam Analytics Modal */}
      <ExamAnalyticsModal
        isOpen={isAnalyticsOpen}
        onClose={() => setIsAnalyticsOpen(false)}
        questions={questions}
        targetSubject={pubSubject}
      />

      {/* Rubric Modal */}
      <RubricModal
        isOpen={isRubricOpen}
        onClose={() => {
          setIsRubricOpen(false);
          setRubricTargetIdx(null);
        }}
        questionIndex={rubricTargetIdx !== null ? rubricTargetIdx : undefined}
        initialRubrics={rubricTargetIdx !== null ? questions[rubricTargetIdx]?.rubrics || [] : []}
        onSaveRubrics={(rubrics) => {
          if (rubricTargetIdx !== null) {
            updateQuestion(rubricTargetIdx, { rubrics });
            showToast('Đã lưu biểu điểm barem cho câu tự luận!');
          }
          setIsRubricOpen(false);
          setRubricTargetIdx(null);
        }}
      />

      {/* Proctoring Config Modal */}
      {propProctoring && propSetProctoring && (
        <ProctoringConfigModal
          isOpen={isProctoringOpen}
          onClose={() => setIsProctoringOpen(false)}
          config={propProctoring}
          onSaveConfig={(cfg) => {
            propSetProctoring(cfg);
            showToast('Đã cập nhật cấu hình chống gian lận!');
          }}
        />
      )}

      {/* Edu Guide Modal */}
      <EduGuideModal
        isOpen={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
        onToast={showToast}
      />

      {/* Load Exam Modal */}
      <LoadExamModal
        isOpen={isLoadExamOpen}
        onClose={() => setIsLoadExamOpen(false)}
        quizzes={quizzes}
        onLoadToEditor={onLoadToEditor}
      />
    </div>
  );
};
