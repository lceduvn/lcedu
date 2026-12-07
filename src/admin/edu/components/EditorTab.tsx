import React, { useState, useRef } from 'react';
import {
  PlayCircle,
  Download,
  CloudUpload,
  RefreshCw,
  Plus,
  ArrowUp,
  ArrowDown,
  Trash2,
  Sliders,
  Calculator,
  CheckSquare,
  Sparkles,
  Eye,
  EyeOff,
  Flame,
  Clock,
  Layers,
  BookOpen,
  Image as ImageIcon,
  Volume2,
  Film,
  Table as TableIcon,
  Tag,
  UserCheck,
  Users,
  Code,
  Columns2,
  Maximize2,
  Minimize2,
  Copy,
  Upload,
  AlertCircle,
  Database,
  BarChart3,
  Award,
  Square,
  Search,
  Filter,
  ChevronDown,
  ChevronUp,
  Check,
  X,
  ListChecks,
  HelpCircle,
  FolderOpen,
  ShieldCheck,
  FileText,
  Settings,
  Activity,
} from 'lucide-react';
import { LatexRenderer } from './LatexRenderer';
import { InlineMathMarkdownEditor } from './InlineMathMarkdownEditor';
import { AudioPlayer } from './AudioPlayer';
import { VideoEmbed } from './VideoEmbed';
import { ExamLivePreview } from './ExamLivePreview';
import { BetaExamEditor } from './beta/BetaExamEditor';
import { isBetaExamRoute, setBetaExamRoute } from './beta/betaRouting';
import { JsonCodeEditor } from './JsonCodeEditor';
import { parseExamAny } from '../engines';
import { TableModal } from './modals/TableModal';
import { PassageManagerModal } from './modals/PassageManagerModal';
import { QuestionBankModal } from './modals/QuestionBankModal';
import { ExamAnalyticsModal } from './modals/ExamAnalyticsModal';
import { RubricModal } from './modals/RubricModal';
import { ProctoringConfigModal } from './modals/ProctoringConfigModal';
import { EduGuideModal } from './modals/EduGuideModal';
import { LoadExamModal } from './modals/LoadExamModal';
import { LessonPickerModal } from './modals/LessonPickerModal';
import { QuickAnswerSheetBuilder } from './QuickAnswerSheetBuilder';
import { ExamVariantModal } from './modals/ExamVariantModal';
import { DocumentViewer } from '../../../learn/components/DocumentViewer';
import { uploadFileToImgBB } from '../../../services/storageService';
import { saveQuestionToBank, lookupUserByNdid } from '../services/firebaseService';
import {
  extractTextFromDocx,
  parseQuestionsWithRegex,
  normalizeShortDecimalAnswer,
  isValidShortDecimalAnswer,
} from '../services/aiService';
import type {
  Question,
  ExamStructure,
  QuestionType,
  PassageContext,
  EduCategoriesConfig,
  AdminUser,
  ExamProctoringConfig,
  AttachedExamDocument,
  ExamDisplayMode,
  ExamVariant,
  VariantShuffleMode,
} from '../types';

export const ALL_QUESTION_TYPES: { key: QuestionType; label: string }[] = [
  { key: 'multiple', label: 'Trắc nghiệm (4 LC)' },
  { key: 'truefalse', label: 'Đúng / Sai (4 ý)' },
  { key: 'short', label: 'Điền số / Ngắn' },
  { key: 'essay', label: 'Tự luận (Barem)' },
  { key: 'matching', label: 'Nối cặp Cột A-B' },
  { key: 'cloze', label: 'Điền khuyết [1],[2]' },
  { key: 'ordering', label: 'Sắp xếp thứ tự' },
  { key: 'multiselect', label: 'Nhiều đáp án đúng' },
  { key: 'grouping', label: 'Phân loại nhóm' },
  { key: 'error_identification', label: 'Tìm lỗi sai' },
];

interface EditorTabProps {
  user: AdminUser | null;
  categories: EduCategoriesConfig;

  // Metadata state
  pubId: string;
  setPubId: (val: string) => void;
  pubTitle: string;
  setPubTitle: (val: string) => void;
  pubClass: string;
  setPubClass: (val: string) => void;
  pubSubject: string;
  setPubSubject: (val: string) => void;
  examType: string;
  setExamType: (val: string) => void;
  matrixDuration: number;
  setMatrixDuration: (val: number) => void;
  fullDuration: number;
  setFullDuration: (val: number) => void;
  pubTag: string;
  setPubTag: (val: string) => void;
  metaAuthor: string;
  setMetaAuthor: (val: string) => void;
  collaborators: string[];
  setCollaborators: React.Dispatch<React.SetStateAction<string[]>>;
  collaboratorCodeIds?: string[];
  setCollaboratorCodeIds?: React.Dispatch<React.SetStateAction<string[]>>;
  accessType?: 'all' | 'restricted';
  setAccessType?: (val: 'all' | 'restricted') => void;
  allowedCodeIds?: string[];
  setAllowedCodeIds?: React.Dispatch<React.SetStateAction<string[]>>;
  metaYear: string;
  setMetaYear: (val: string) => void;
  metaSchool: string;
  setMetaSchool: (val: string) => void;
  pubDesc: string;
  setPubDesc: (val: string) => void;
  pubHot: boolean;
  setPubHot: (val: boolean) => void;
  pubComingSoon: boolean;
  setPubComingSoon: (val: boolean) => void;
  pubHidden?: boolean;
  setPubHidden?: (val: boolean) => void;
  pubHideLevel?: 'standard' | 'strict';
  setPubHideLevel?: (val: 'standard' | 'strict') => void;
  pubAllowTakeWhenHidden?: boolean;
  setPubAllowTakeWhenHidden?: (val: boolean) => void;
  proctoring?: ExamProctoringConfig;
  setProctoring?: React.Dispatch<React.SetStateAction<ExamProctoringConfig>>;
  linkedLessonId?: string;
  setLinkedLessonId?: (val: string) => void;
  linkedLessonTitle?: string;
  setLinkedLessonTitle?: (val: string) => void;
  attachedDocument?: AttachedExamDocument | null;
  setAttachedDocument?: React.Dispatch<React.SetStateAction<AttachedExamDocument | null | undefined>>;
  examDisplayMode?: ExamDisplayMode;
  setExamDisplayMode?: (val: ExamDisplayMode) => void;
  examVariants?: ExamVariant[];
  setExamVariants?: React.Dispatch<React.SetStateAction<ExamVariant[]>>;
  variantShuffleMode?: VariantShuffleMode;
  setVariantShuffleMode?: (val: VariantShuffleMode) => void;

  // Structure state
  structure: ExamStructure;
  setStructure: React.Dispatch<React.SetStateAction<ExamStructure>>;
  structPoints: {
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
  setStructPoints: React.Dispatch<
    React.SetStateAction<{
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
    }>
  >;

  // Shared Passages & Questions
  passages: PassageContext[];
  setPassages: React.Dispatch<React.SetStateAction<PassageContext[]>>;
  questions: Question[];
  setQuestions: React.Dispatch<React.SetStateAction<Question[]>>;

  // Actions
  isPublishing: boolean;
  onSaveDraft?: () => void;
  onPublish: () => void;
  onTestInRunner: () => void;
  onExportJson: () => void;

  // Modals
  auditScore?: number;
  onOpenAIGen: () => void;
  onOpenAIReview: () => void;
  onOpenAIExplanation: () => void;
  onToast: (msg: string, isError?: boolean) => void;

  // View mode and clear draft props
  editorViewMode?: 'visual' | 'json';
  setEditorViewMode?: (val: 'visual' | 'json') => void;
  onClearDraft?: () => void;
  onLoadToEditor?: (id: string) => Promise<void> | void;
  quizzes?: import('../types').QuizRecord[];
}

export const EditorTab: React.FC<EditorTabProps> = ({
  user,
  categories,
  pubId,
  setPubId,
  pubTitle,
  setPubTitle,
  pubClass,
  setPubClass,
  pubSubject,
  setPubSubject,
  examType,
  setExamType,
  matrixDuration,
  setMatrixDuration,
  fullDuration,
  setFullDuration,
  pubTag,
  setPubTag,
  metaAuthor,
  setMetaAuthor,
  collaborators,
  setCollaborators,
  collaboratorCodeIds = [],
  setCollaboratorCodeIds,
  accessType = 'all',
  setAccessType,
  allowedCodeIds = [],
  setAllowedCodeIds,
  metaYear,
  setMetaYear,
  metaSchool,
  setMetaSchool,
  pubDesc,
  setPubDesc,
  pubHot,
  setPubHot,
  pubComingSoon,
  setPubComingSoon,
  pubHidden = false,
  setPubHidden,
  pubHideLevel = 'standard',
  setPubHideLevel,
  pubAllowTakeWhenHidden = false,
  setPubAllowTakeWhenHidden,
  proctoring,
  setProctoring,
  linkedLessonId,
  setLinkedLessonId,
  linkedLessonTitle,
  setLinkedLessonTitle,
  attachedDocument,
  setAttachedDocument,
  examDisplayMode = 'interactive_only',
  setExamDisplayMode,
  examVariants = [],
  setExamVariants,
  variantShuffleMode = 'fixed_variants',
  setVariantShuffleMode,
  structure,
  setStructure,
  structPoints,
  setStructPoints,
  passages,
  setPassages,
  questions,
  setQuestions,
  isPublishing,
  onSaveDraft,
  onPublish,
  onTestInRunner,
  onExportJson,
  onOpenAIGen,
  auditScore,
  onOpenAIReview,
  onOpenAIExplanation,
  onToast,
  editorViewMode,
  setEditorViewMode,
  onClearDraft,
  onLoadToEditor,
  quizzes,
}) => {
  // Mode switcher: Visual Question Canvas vs Exam Settings/Matrix vs JSON Code Editor
  const [internalEditorViewMode, setInternalEditorViewMode] = useState<'visual' | 'settings' | 'json'>('visual');
  const activeEditorViewMode = editorViewMode === 'json' ? 'json' : internalEditorViewMode;
  const handleToggleViewMode = (mode: 'visual' | 'settings' | 'json') => {
    setInternalEditorViewMode(mode);
    if (setEditorViewMode) {
      setEditorViewMode(mode === 'json' ? 'json' : 'visual');
    }
  };

  const [isLoadExamOpen, setIsLoadExamOpen] = useState(false);
  const [isLessonPickerOpen, setIsLessonPickerOpen] = useState(false);
  const [showLivePreview, setShowLivePreview] = useState(false);
  const [isBetaMode, setIsBetaMode] = useState<boolean>(() => isBetaExamRoute());

  // State Quản lý File Đề thi & Nhiều Mã Đề
  const [isVariantModalOpen, setIsVariantModalOpen] = useState(false);
  const [showDocPreview, setShowDocPreview] = useState(false);
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ percent: number; text: string } | null>(null);

  const handleUploadExamDocument = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (ext !== 'pdf' && file.type !== 'application/pdf') {
      onToast('Hệ thống hiện tại chỉ hỗ trợ tệp đề thi định dạng PDF (.pdf). Vui lòng chọn tệp PDF.', true);
      e.target.value = '';
      return;
    }

    try {
      setIsUploadingDoc(true);
      setUploadProgress({ percent: 10, text: `Bắt đầu xử lý "${file.name}"...` });
      onToast(`Đang tải lên tệp PDF "${file.name}"...`);
      const res = await uploadFileToImgBB(file, {
        onProgress: (percent, text) => {
          setUploadProgress({ percent, text });
        },
      });
      const cleanUrl = typeof res === 'string' ? res : (res as any)?.url || '';
      if (!cleanUrl) {
        throw new Error('Không nhận được địa chỉ liên kết tệp.');
      }

      const docObj: AttachedExamDocument = {
        fileUrl: cleanUrl,
        fileName: file.name,
        fileType: 'pdf',
        fileSize: file.size,
        allowDownload: false,
      };

      if (setAttachedDocument) {
        setAttachedDocument(docObj);
      }
      if (setExamDisplayMode && examDisplayMode === 'interactive_only') {
        setExamDisplayMode('file_only');
      }
      onToast(`Tải lên tệp đề thi thành công: ${file.name}`);
    } catch (err: any) {
      console.error('[EditorTab] Lỗi tải tệp đề thi:', err);
      onToast('Lỗi tải tệp đề thi: ' + (err?.message || err), true);
    } finally {
      setIsUploadingDoc(false);
      setUploadProgress(null);
      // Reset input để có thể chọn lại cùng một file
      e.target.value = '';
    }
  };

  // Apply JSON uploaded from file or backup
  const handleApplyJsonPayload = (payload: any) => {
    try {
      const { record } = parseExamAny(payload, categories);
      if (record.title) setPubTitle(record.title);
      if (record.id) setPubId(record.id.toLowerCase());
      if (record.grade || record.class) setPubClass(record.grade || record.class);
      if (record.subject) setPubSubject(record.subject);
      if (record.examType) setExamType(record.examType);
      if (record.linkedLessonId && setLinkedLessonId) setLinkedLessonId(record.linkedLessonId);
      if (record.linkedLessonTitle && setLinkedLessonTitle) setLinkedLessonTitle(record.linkedLessonTitle);
      if (record.author !== undefined) setMetaAuthor(record.author);
      if (record.school) setMetaSchool(record.school);
      if (Array.isArray(record.collaborators)) setCollaborators(record.collaborators);
      if (record.matrixDuration) setMatrixDuration(record.matrixDuration);
      if (record.fullDuration) setFullDuration(record.fullDuration);
      if (record.examStructure) setStructure(record.examStructure);
      if (Array.isArray(record.passages)) setPassages(record.passages);
      if (Array.isArray(record.questions) && record.questions.length > 0) {
        setQuestions(record.questions);
      }
      if (record.description) setPubDesc(record.description);
      onToast(`Đã nạp thành công ${(record.questions || []).length} câu hỏi từ dữ liệu JSON.`);
    } catch (err: any) {
      onToast('Lỗi nạp JSON: ' + err.message, true);
    }
  };

  const [isProctoringModalOpen, setIsProctoringModalOpen] = useState(false);
  const [collaboratorInput, setCollaboratorInput] = useState('');
  const [isPassageModalOpen, setIsPassageModalOpen] = useState(false);
  const [tableTargetIdx, setTableTargetIdx] = useState<number | null>(null);

  // New feature modals state
  const [isQuestionBankOpen, setIsQuestionBankOpen] = useState(false);
  const [isAnalyticsOpen, setIsAnalyticsOpen] = useState(false);
  const [rubricTargetIdx, setRubricTargetIdx] = useState<number | null>(null);
  const [isClearExamModalOpen, setIsClearExamModalOpen] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);

  // Xóa toàn bộ đề đang tạo và xóa sạch cache trình duyệt
  const handleClearExamAndCache = () => {
    setQuestions([]);
    setPassages([]);
    setPubTitle('');
    setPubDesc('');
    setPubTag('');
    setPubId('');
    setCollaborators([]);
    setStructure({
      enabled: true,
      counts: { multiple: 12, truefalse: 4, short: 6, essay: 0 },
      shuffleWithinType: true,
      matrixDuration: 90,
      fullDuration: 90,
    });

    // Xóa LocalStorage draft keys
    try {
      localStorage.removeItem('edu_admin_editor_draft_v3');
      localStorage.removeItem('edu_teacher_editor_draft_v3');
      localStorage.removeItem('edu_exam_draft');
      localStorage.removeItem('quiz_history');

      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && (k.startsWith('edu_') || k.startsWith('draft_') || k.includes('exam_draft'))) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
    } catch (_) {}

    // Xóa SessionStorage
    try {
      sessionStorage.clear();
    } catch (_) {}

    if (onClearDraft) {
      onClearDraft();
    }

    setIsClearExamModalOpen(false);
    onToast('Đã xóa toàn bộ đề thi đang soạn thảo và dọn sạch bộ nhớ cache trình duyệt.');
  };

  // Batch selection, filters, collapse & clear exam
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [showClearAllModal, setShowClearAllModal] = useState(false);
  const [showBatchDeleteModal, setShowBatchDeleteModal] = useState(false);
  const [filterQuery, setFilterQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [filterLevel, setFilterLevel] = useState<string>('all');
  const [collapsedIndices, setCollapsedIndices] = useState<Record<number, boolean>>({});
  const [isAllCollapsed, setIsAllCollapsed] = useState(false);
  const [showBatchPointsPopover, setShowBatchPointsPopover] = useState(false);
  const [showBatchCognitivePopover, setShowBatchCognitivePopover] = useState(false);
  const [showBatchPassagePopover, setShowBatchPassagePopover] = useState(false);
  const [customPointsInput, setCustomPointsInput] = useState<string>('0.5');

  // Points Customization by Mode (Exam vs Practice)
  const [pointPresetMode, setPointPresetMode] = useState<'exam' | 'practice'>('exam');
  const [examTypePoints, setExamTypePoints] = useState<Record<string, number>>({
    multiple: 0.25,
    truefalse: 1.0,
    short: 0.5,
    essay: 2.0,
    matching: 1.0,
    cloze: 1.0,
    ordering: 1.0,
    multiselect: 1.0,
    grouping: 1.0,
    error_identification: 0.5,
  });
  const [practiceTypePoints, setPracticeTypePoints] = useState<Record<string, number>>({
    multiple: 1.0,
    truefalse: 1.0,
    short: 1.0,
    essay: 2.0,
    matching: 1.0,
    cloze: 1.0,
    ordering: 1.0,
    multiselect: 1.0,
    grouping: 1.0,
    error_identification: 1.0,
  });

  // Tùy chỉnh điểm theo dạng: cập nhật trực tiếp điểm số của các câu hỏi tương ứng trong đề (không ghi vào code)
  const handleTypePointChange = (typeKey: string, newPoints: number) => {
    const safePoints = isNaN(newPoints) ? 0 : Math.max(0, newPoints);
    if (pointPresetMode === 'exam') {
      setExamTypePoints((prev) => ({ ...prev, [typeKey]: safePoints }));
    } else {
      setPracticeTypePoints((prev) => ({ ...prev, [typeKey]: safePoints }));
    }

    // Cập nhật trường points của tất cả các câu hỏi thuộc dạng này trong đề
    setQuestions((prev) =>
      prev.map((q) => (q.type === typeKey ? { ...q, points: safePoints } : q))
    );
  };

  // Áp dụng toàn bộ bảng điểm của chế độ (Kiểm tra hoặc Luyện tập) cho các câu hỏi tương ứng
  const handleApplyPresetPointsToExam = (mode: 'exam' | 'practice') => {
    const table = mode === 'exam' ? examTypePoints : practiceTypePoints;
    setQuestions((prev) =>
      prev.map((q) => {
        const pt = table[q.type] !== undefined ? table[q.type] : (q.points ?? 0.25);
        return { ...q, points: pt };
      })
    );
    onToast(`Đã cập nhật điểm cho tất cả câu hỏi theo Bảng điểm ${mode === 'exam' ? 'Loại Kiểm tra' : 'Loại Luyện tập'}.`);
  };

  // Khôi phục bảng điểm chuẩn mặc định
  const handleResetDefaultTypePoints = () => {
    if (pointPresetMode === 'exam') {
      const defaultExam: Record<string, number> = {
        multiple: 0.25,
        truefalse: 1.0,
        short: 0.5,
        essay: 2.0,
        matching: 1.0,
        cloze: 1.0,
        ordering: 1.0,
        multiselect: 1.0,
        grouping: 1.0,
        error_identification: 0.5,
      };
      setExamTypePoints(defaultExam);
      setQuestions((prev) =>
        prev.map((q) => (defaultExam[q.type] !== undefined ? { ...q, points: defaultExam[q.type] } : q))
      );
      onToast('Đã khôi phục bảng điểm chuẩn GDPT 2018 cho Loại Kiểm tra.');
    } else {
      const defaultPractice: Record<string, number> = {
        multiple: 1.0,
        truefalse: 1.0,
        short: 1.0,
        essay: 2.0,
        matching: 1.0,
        cloze: 1.0,
        ordering: 1.0,
        multiselect: 1.0,
        grouping: 1.0,
        error_identification: 1.0,
      };
      setPracticeTypePoints(defaultPractice);
      setQuestions((prev) =>
        prev.map((q) => (defaultPractice[q.type] !== undefined ? { ...q, points: defaultPractice[q.type] } : q))
      );
      onToast('Đã khôi phục bảng điểm chuẩn cho Loại Luyện tập.');
    }
  };

  // Drag & Drop / Word Upload state
  const [isProcessingDocx, setIsProcessingDocx] = useState(false);
  const docxFileInputRef = useRef<HTMLInputElement>(null);
  const jsonFileInputRef = useRef<HTMLInputElement>(null);

  // Save question to question bank
  const handleSaveQuestionToBank = async (q: Question) => {
    try {
      await saveQuestionToBank({
        question: q,
        subject: pubSubject,
        grade: pubClass,
        creatorNdid: metaAuthor || userNdid || 'Tác giả',
        topic: pubSubject,
      });
      onToast('Đã lưu câu hỏi vào ngân hàng câu hỏi dùng chung!');
    } catch (err: any) {
      onToast('Lỗi khi lưu vào ngân hàng: ' + (err?.message || err), true);
    }
  };

  // Check if current user is Admin / Owner
  const isAdmin =
    user?.adminLevel === 'owner' || user?.role === 'admin' || user?.adminLevel === 'admin';

  // NDID of current user
  const userNdid = user?.ndid || user?.uid || '';

  // Generate random slug ID
  const handleGenRandomId = () => {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let res = '';
    for (let i = 0; i < 6; i++) {
      res += chars[Math.floor(Math.random() * chars.length)];
    }
    setPubId(res);
  };

  // Tag myself as author
  const handleTagMyself = () => {
    if (userNdid) {
      setMetaAuthor(userNdid);
      onToast(`Đã gắn thẻ bản thân: ${userNdid}`);
    } else {
      onToast('Chưa xác định được tài khoản người dùng.', true);
    }
  };

  // State for allowed student input
  const [allowedUserInput, setAllowedUserInput] = useState('');
  const [isValidatingUser, setIsValidatingUser] = useState(false);

  // Add collaborator: Verify NDID exists and store CodeID
  const handleAddCollaborator = async () => {
    const trimmed = collaboratorInput.trim();
    if (!trimmed) return;

    // Quy chuẩn NDID: validate regex /^[a-zA-Z0-9_.]+$/ trên form người dùng tự nhập
    const ndidRegex = /^[a-zA-Z0-9_.]+$/;
    if (!ndidRegex.test(trimmed)) {
      onToast('NDID chỉ được chứa các ký tự chữ, số, dấu gạch dưới và dấu chấm.', true);
      return;
    }

    setIsValidatingUser(true);
    try {
      const userRes = await lookupUserByNdid(trimmed);
      if (!userRes || !userRes.exists) {
        onToast(`Không tìm thấy người dùng có NDID "${trimmed}" trong hệ thống.`, true);
        return;
      }

      const verifiedCodeId = userRes.codeId || trimmed;
      const verifiedNdid = userRes.ndid || trimmed;

      if (collaboratorCodeIds.includes(verifiedCodeId) || collaborators.includes(verifiedNdid)) {
        onToast('Cộng tác viên này đã có trong danh sách.', true);
        return;
      }

      setCollaborators((prev) => [...prev, verifiedNdid]);
      if (setCollaboratorCodeIds) {
        setCollaboratorCodeIds((prev) => [...prev, verifiedCodeId]);
      }
      setCollaboratorInput('');
      onToast(`Đã thêm cộng tác viên: ${verifiedNdid} (Mã: ${verifiedCodeId})`);
    } catch (err: any) {
      onToast('Lỗi xác thực người dùng: ' + (err?.message || err), true);
    } finally {
      setIsValidatingUser(false);
    }
  };

  const handleRemoveCollaborator = (ndid: string, index?: number) => {
    setCollaborators((prev) => prev.filter((c, idx) => (index !== undefined ? idx !== index : c !== ndid)));
    if (setCollaboratorCodeIds && index !== undefined) {
      setCollaboratorCodeIds((prev) => prev.filter((_, idx) => idx !== index));
    }
  };

  // Add allowed student: Verify NDID exists and store CodeID
  const handleAddAllowedUser = async () => {
    const trimmed = allowedUserInput.trim();
    if (!trimmed) return;

    const ndidRegex = /^[a-zA-Z0-9_.]+$/;
    if (!ndidRegex.test(trimmed)) {
      onToast('NDID chỉ được chứa các ký tự chữ, số, dấu gạch dưới và dấu chấm.', true);
      return;
    }

    setIsValidatingUser(true);
    try {
      const userRes = await lookupUserByNdid(trimmed);
      if (!userRes || !userRes.exists) {
        onToast(`Không tìm thấy người dùng có NDID "${trimmed}" trong hệ thống.`, true);
        return;
      }

      const verifiedCodeId = userRes.codeId || trimmed;
      const verifiedNdid = userRes.ndid || trimmed;

      if (allowedCodeIds.includes(verifiedCodeId)) {
        onToast('Người học này đã có trong danh sách được phép.', true);
        return;
      }

      if (setAllowedCodeIds) {
        setAllowedCodeIds((prev) => [...prev, verifiedCodeId]);
      }
      setAllowedUserInput('');
      onToast(`Đã cấp quyền làm bài cho: ${verifiedNdid} (Mã: ${verifiedCodeId})`);
    } catch (err: any) {
      onToast('Lỗi xác thực người dùng: ' + (err?.message || err), true);
    } finally {
      setIsValidatingUser(false);
    }
  };

  const handleRemoveAllowedUser = (codeId: string) => {
    if (setAllowedCodeIds) {
      setAllowedCodeIds((prev) => prev.filter((id) => id !== codeId));
    }
  };

  // Upload Word .docx via Mammoth
  const handleDocxFile = async (file: File) => {
    if (!file.name.endsWith('.docx')) {
      onToast('Vui lòng chọn tệp Word định dạng .docx.', true);
      return;
    }

    setIsProcessingDocx(true);
    try {
      onToast(`Đang đọc và phân tích tệp "${file.name}"...`, false);
      const text = await extractTextFromDocx(file);
      const parsed = parseQuestionsWithRegex(text);
      if (parsed.length === 0) {
        onToast('Không bóc tách được câu hỏi nào từ tệp. Bạn có thể dùng chế độ JSON hoặc đính kèm tệp gốc.', true);
      } else {
        setQuestions((prev) => [...prev, ...parsed]);
        onToast(`Đã nạp thành công ${parsed.length} câu hỏi từ tệp "${file.name}"!`);
      }
    } catch (e: any) {
      console.error('[EditorTab] Lỗi đọc tệp Word:', e);
      onToast('Lỗi đọc tệp Word: ' + (e?.message || e), true);
    } finally {
      setIsProcessingDocx(false);
    }
  };

  // Upload JSON file directly
  const handleJsonFileUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const { record, engineVersion } = parseExamAny(text, categories);

        if (record.title) setPubTitle(record.title);
        if (record.grade || record.class) setPubClass(record.grade || record.class);
        if (record.subject) setPubSubject(record.subject);
        if (record.examType) setExamType(record.examType);
        if (record.author) setMetaAuthor(record.author);
        if (record.school) setMetaSchool(record.school);
        if (Array.isArray(record.collaborators)) setCollaborators(record.collaborators);
        if (record.matrixDuration) setMatrixDuration(record.matrixDuration);
        if (record.fullDuration) setFullDuration(record.fullDuration);
        if (record.examStructure) {
          setStructure(record.examStructure);
        }
        if (Array.isArray(record.passages)) setPassages(record.passages);

        const qs = record.questions || [];
        if (qs.length > 0) {
          setQuestions((prev) => [...prev, ...qs]);
          onToast(`Đã nạp ${qs.length} câu hỏi [${engineVersion}] từ tệp JSON "${file.name}"!`);
        } else {
          onToast('Không tìm thấy danh sách câu hỏi trong tệp JSON.', true);
        }
      } catch (err: any) {
        onToast('Tệp không đúng định dạng JSON: ' + err.message, true);
      }
    };
    reader.readAsText(file);
  };

  // Add new question
  const handleAddQuestion = (type: QuestionType) => {
    let newQ: Question;
    if (type === 'multiple') {
      newQ = {
        type: 'multiple',
        question: 'Nội dung câu hỏi trắc nghiệm mới...',
        options: ['', '', '', ''],
        correct: 0,
        points: structPoints.multiple,
        explanation: '',
      };
    } else if (type === 'truefalse') {
      newQ = {
        type: 'truefalse',
        question: 'Xét tính đúng sai của các mệnh đề sau:',
        options: ['', '', '', ''],
        correctAnswers: [true, false, false, false],
        points: structPoints.truefalse,
        explanation: '',
      };
    } else if (type === 'short') {
      newQ = {
        type: 'short',
        question: 'Nội dung câu hỏi trả lời ngắn / điền số...',
        correct: '',
        points: structPoints.short,
        explanation: '',
      };
    } else if (type === 'matching') {
      newQ = {
        type: 'matching',
        question: 'Nối các cặp thông tin tương ứng giữa Cột A và Cột B:',
        pairs: [
          { id: '1', left: 'Khái niệm 1', right: 'Định nghĩa 1' },
          { id: '2', left: 'Khái niệm 2', right: 'Định nghĩa 2' },
          { id: '3', left: 'Khái niệm 3', right: 'Định nghĩa 3' },
        ],
        points: structPoints.matching || 1.0,
        explanation: '',
      };
    } else if (type === 'cloze') {
      newQ = {
        type: 'cloze',
        question: 'Điền từ / cụm từ thích hợp vào các chỗ trống [1], [2]:\nĐoạn văn với vị trí cần điền [1] và vị trí tiếp theo [2].',
        blanks: [
          { id: '1', options: ['Lựa chọn A', 'Lựa chọn B'], correct: 'Lựa chọn A' },
          { id: '2', options: ['Lựa chọn C', 'Lựa chọn D'], correct: 'Lựa chọn C' },
        ],
        points: structPoints.cloze || 1.0,
        explanation: '',
      };
    } else if (type === 'ordering') {
      newQ = {
        type: 'ordering',
        question: 'Sắp xếp các bước sau theo đúng trình tự logic chuẩn:',
        items: [
          { id: 'step_1', text: 'Bước thứ nhất: Chuẩn bị' },
          { id: 'step_2', text: 'Bước thứ hai: Tiến hành' },
          { id: 'step_3', text: 'Bước thứ ba: Đánh giá kết quả' },
        ],
        points: structPoints.ordering || 1.0,
        explanation: '',
      };
    } else if (type === 'multiselect') {
      newQ = {
        type: 'multiselect',
        question: 'Những phương án nào sau đây là đúng? (Chọn các phương án đúng)',
        options: ['Phương án 1', 'Phương án 2', 'Phương án 3', 'Phương án 4'],
        correct: [0, 1],
        partialCredit: true,
        points: structPoints.multiselect || 1.0,
        explanation: '',
      };
    } else if (type === 'grouping') {
      newQ = {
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
        points: structPoints.grouping || 1.0,
        explanation: '',
      };
    } else if (type === 'error_identification') {
      newQ = {
        type: 'error_identification',
        question: 'Tìm lỗi sai và sửa lại cho đúng trong câu sau:\nVí dụ câu có vị trí [A], [B], [C], [D]',
        underlines: [
          { id: 'A', text: 'từ A', isError: false },
          { id: 'B', text: 'từ B', isError: true },
          { id: 'C', text: 'từ C', isError: false },
          { id: 'D', text: 'từ D', isError: false },
        ],
        correctCorrection: 'từ sửa đúng',
        points: structPoints.error_identification || 0.5,
        explanation: '',
      };
    } else {
      newQ = {
        type: 'essay',
        question: 'Nội dung câu hỏi tự luận...',
        correct: '',
        points: structPoints.essay,
        explanation: '',
        allowAttachments: true,
      };
    }
    setQuestions((prev) => [...prev, newQ]);
  };

  const handleAddPassageQuestionGroup = () => {
    const passageId = `p_${Date.now().toString(36)}`;
    const pTitle = `Ngữ liệu ${passages.length + 1} (Đọc hiểu)`;
    const newPassage: PassageContext = {
      id: passageId,
      title: pTitle,
      content: 'Nhập nội dung bài đọc, tài liệu tình huống dùng chung cho các câu hỏi bên dưới...',
      shuffleQuestions: true,
    };
    setPassages((prev) => [...prev, newPassage]);

    const groupQs: Question[] = [
      {
        type: 'multiple',
        question: `Dựa vào ${pTitle}: Ý chính của đoạn trích là gì?`,
        options: ['Phương án A', 'Phương án B', 'Phương án C', 'Phương án D'],
        correct: 0,
        points: structPoints.multiple,
        passageId: passageId,
      },
      {
        type: 'multiple',
        question: `Dựa vào ${pTitle}: Chi tiết nào dưới đây được đề cập trong bài?`,
        options: ['Phương án A', 'Phương án B', 'Phương án C', 'Phương án D'],
        correct: 1,
        points: structPoints.multiple,
        passageId: passageId,
      },
      {
        type: 'multiple',
        question: `Dựa vào ${pTitle}: Nhận định nào sau đây có thể suy luận được?`,
        options: ['Phương án A', 'Phương án B', 'Phương án C', 'Phương án D'],
        correct: 2,
        points: structPoints.multiple,
        passageId: passageId,
      },
    ];

    setQuestions((prev) => [...prev, ...groupQs]);
    onToast(`Đã thêm ${pTitle} kèm 3 câu hỏi trắc nghiệm dùng chung ngữ liệu.`);
  };

  const handleDuplicateQuestion = (idx: number) => {
    const clone = JSON.parse(JSON.stringify(questions[idx]));
    setQuestions((prev) => {
      const next = [...prev];
      next.splice(idx + 1, 0, clone);
      return next;
    });
  };

  const handleRemoveQuestion = (idx: number) => {
    setQuestions((prev) => prev.filter((_, i) => i !== idx));
    setSelectedIndices((prev) => prev.filter((i) => i !== idx).map((i) => (i > idx ? i - 1 : i)));
  };

  // Clear entire exam
  const handleClearAllExam = () => {
    setQuestions([]);
    setPassages([]);
    setSelectedIndices([]);
    setShowClearAllModal(false);
    onToast('Đã xóa toàn bộ câu hỏi và ngữ liệu trong đề thi.');
  };

  // Selection handlers
  const handleToggleSelectQuestion = (idx: number) => {
    setSelectedIndices((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  const handleSelectAll = () => {
    setSelectedIndices(questions.map((_, i) => i));
  };

  const handleDeselectAll = () => {
    setSelectedIndices([]);
  };

  const handleInvertSelect = () => {
    setSelectedIndices((prev) =>
      questions.map((_, i) => i).filter((i) => !prev.includes(i))
    );
  };

  // Batch operations
  const handleBatchDelete = () => {
    if (selectedIndices.length === 0) return;
    const remaining = questions.filter((_, idx) => !selectedIndices.includes(idx));
    setQuestions(remaining);
    setSelectedIndices([]);
    setShowBatchDeleteModal(false);
    onToast(`Đã xóa ${selectedIndices.length} câu hỏi đã chọn.`);
  };

  const handleBatchDuplicate = () => {
    if (selectedIndices.length === 0) return;
    const toClone = selectedIndices
      .slice()
      .sort((a, b) => a - b)
      .map((i) => JSON.parse(JSON.stringify(questions[i])));
    setQuestions((prev) => [...prev, ...toClone]);
    onToast(`Đã nhân bản ${toClone.length} câu hỏi.`);
  };

  const handleBatchSetCognitiveLevel = (level: string) => {
    if (selectedIndices.length === 0) return;
    setQuestions((prev) =>
      prev.map((q, idx) =>
        selectedIndices.includes(idx)
          ? { ...q, cognitiveLevel: level ? (level as any) : undefined }
          : q
      )
    );
    setShowBatchCognitivePopover(false);
    onToast(`Đã gán mức độ nhận thức cho ${selectedIndices.length} câu hỏi.`);
  };

  const handleBatchSetPassage = (pId: string) => {
    if (selectedIndices.length === 0) return;
    setQuestions((prev) =>
      prev.map((q, idx) =>
        selectedIndices.includes(idx)
          ? { ...q, passageId: pId ? pId : undefined }
          : q
      )
    );
    setShowBatchPassagePopover(false);
    onToast(
      pId
        ? `Đã liên kết ${selectedIndices.length} câu vào ngữ liệu.`
        : `Đã tách ${selectedIndices.length} câu thành câu độc lập.`
    );
  };

  const handleBatchSetPoints = (pts: number) => {
    if (selectedIndices.length === 0) return;
    setQuestions((prev) =>
      prev.map((q, idx) =>
        selectedIndices.includes(idx) ? { ...q, points: pts } : q
      )
    );
    setShowBatchPointsPopover(false);
    onToast(`Đã gán ${pts} điểm cho ${selectedIndices.length} câu hỏi.`);
  };

  const handleBatchDistributePoints = (totalTarget: number = 10.0) => {
    if (selectedIndices.length === 0) return;
    const perQ = Math.round((totalTarget / selectedIndices.length) * 100) / 100;
    setQuestions((prev) =>
      prev.map((q, idx) =>
        selectedIndices.includes(idx) ? { ...q, points: perQ } : q
      )
    );
    setShowBatchPointsPopover(false);
    onToast(`Đã chia đều ${totalTarget} điểm cho ${selectedIndices.length} câu hỏi (~${perQ} đ/câu).`);
  };

  // Collapse / Expand
  const handleToggleCollapseAll = () => {
    if (isAllCollapsed) {
      setCollapsedIndices({});
      setIsAllCollapsed(false);
    } else {
      const allCol: Record<number, boolean> = {};
      questions.forEach((_, i) => (allCol[i] = true));
      setCollapsedIndices(allCol);
      setIsAllCollapsed(true);
    }
  };

  const handleToggleSingleCollapse = (idx: number) => {
    setCollapsedIndices((prev) => ({
      ...prev,
      [idx]: !prev[idx],
    }));
  };

  const handleMoveQuestion = (idx: number, dir: -1 | 1) => {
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

  const handleInsertTableInQuestion = (mdTable: string) => {
    if (tableTargetIdx === null) return;
    setQuestions((prev) => {
      const next = [...prev];
      const q = next[tableTargetIdx];
      if (q) {
        next[tableTargetIdx] = { ...q, question: (q.question || '') + '\n' + mdTable };
      }
      return next;
    });
    setTableTargetIdx(null);
  };

  // Auto distribute points for standard 10.0 scale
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

    setStructPoints((prev) => ({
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
    onToast('Đã tính toán và phân bổ lại điểm số chuẩn theo tỷ lệ thang điểm 10.');
  };

  // Calculate points
  const totalPoints = questions.reduce((sum, q) => {
    const p =
      q.points !== undefined
        ? Number(q.points)
        : q.type === 'truefalse'
        ? structPoints.truefalse
        : q.type === 'short'
        ? structPoints.short
        : q.type === 'matching'
        ? (structPoints.matching || 1.0)
        : q.type === 'cloze'
        ? (structPoints.cloze || 1.0)
        : q.type === 'ordering'
        ? (structPoints.ordering || 1.0)
        : q.type === 'multiselect'
        ? (structPoints.multiselect || 1.0)
        : q.type === 'grouping'
        ? (structPoints.grouping || 1.0)
        : q.type === 'error_identification'
        ? (structPoints.error_identification || 0.5)
        : q.type === 'essay'
        ? structPoints.essay
        : structPoints.multiple;
    return sum + (isNaN(p) ? 0 : p);
  }, 0);
  const roundedPoints = Math.round(totalPoints * 100) / 100;

  // Render khối Chế độ đề thi & Đề bằng Tệp (Word / PDF / Ảnh) + Phiếu trả lời
  const renderExamModeAndFileSection = () => {
    return (
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-extrabold text-slate-900 text-xs sm:text-sm flex items-center gap-2">
                <span>Định Dạng &amp; Chế Độ Đề Thi</span>
                {attachedDocument && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800">
                    Đã đính kèm tệp
                  </span>
                )}
              </h3>
              <p className="text-[11px] text-slate-500">
                Hỗ trợ ra đề bằng file Word, PDF hoặc Ảnh + Phiếu trả lời, hoặc kết hợp với câu hỏi tương tác.
              </p>
            </div>
          </div>

          {/* Nút Quản lý Nhiều Mã Đề (101, 102...) */}
          <button
            type="button"
            onClick={() => setIsVariantModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-extrabold text-xs border border-indigo-200 shadow-2xs transition-all cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5 text-indigo-600" />
            <span>
              Quản lý nhiều mã đề{' '}
              {examVariants && examVariants.length > 0 && `(${examVariants.length} mã)`}
            </span>
          </button>
        </div>

        {/* 3 Lựa chọn chế độ đề thi (tương tự /learn) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {/* Chế độ 1: Đề thi bằng Tệp + Phiếu trả lời */}
          <div
            onClick={() => setExamDisplayMode && setExamDisplayMode('file_only')}
            className={`p-3 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
              examDisplayMode === 'file_only'
                ? 'bg-blue-50/80 border-blue-600 shadow-xs ring-2 ring-blue-400/20'
                : 'bg-slate-50/70 border-slate-200 hover:bg-white'
            }`}
          >
            <div className="flex items-center gap-2 mb-1">
              <span className="text-base">📄</span>
              <span className="text-xs font-bold text-slate-900">
                Đề thi bằng Tệp + Phiếu trả lời
              </span>
            </div>
            <p className="text-[11px] text-slate-500 leading-snug">
              Học sinh đọc đề qua file (Word / PDF / Ảnh) và chấm chọn đáp án trên phiếu trả lời trực quan.
            </p>
          </div>

          {/* Chế độ 2: Đề thi Soạn thảo tương tác */}
          <div
            onClick={() => setExamDisplayMode && setExamDisplayMode('interactive_only')}
            className={`p-3 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
              examDisplayMode === 'interactive_only'
                ? 'bg-blue-50/80 border-blue-600 shadow-xs ring-2 ring-blue-400/20'
                : 'bg-slate-50/70 border-slate-200 hover:bg-white'
            }`}
          >
            <div className="flex items-center gap-2 mb-1">
              <span className="text-base">📝</span>
              <span className="text-xs font-bold text-slate-900">
                Chỉ câu hỏi biên soạn tương tác
              </span>
            </div>
            <p className="text-[11px] text-slate-500 leading-snug">
              Hiển thị từng câu hỏi độc lập với công thức toán LaTeX, đa phương tiện và barem chấm điểm.
            </p>
          </div>

          {/* Chế độ 3: Kết hợp cả hai */}
          <div
            onClick={() => setExamDisplayMode && setExamDisplayMode('both')}
            className={`p-3 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
              examDisplayMode === 'both'
                ? 'bg-blue-50/80 border-blue-600 shadow-xs ring-2 ring-blue-400/20'
                : 'bg-slate-50/70 border-slate-200 hover:bg-white'
            }`}
          >
            <div className="flex items-center gap-2 mb-1">
              <span className="text-base">🔄</span>
              <span className="text-xs font-bold text-slate-900">
                Kết hợp cả hai (Tệp + Tương tác)
              </span>
            </div>
            <p className="text-[11px] text-slate-500 leading-snug">
              Học sinh vừa có thể xem file tài liệu đề gốc, vừa có danh sách câu hỏi tương tác để làm bài.
            </p>
          </div>
        </div>

        {/* Khu vực Tải lên Tệp Đề thi khi ở chế độ file_only hoặc both */}
        {(examDisplayMode === 'file_only' || examDisplayMode === 'both' || attachedDocument) && (
          <div className="p-4 bg-slate-50/80 rounded-2xl border border-slate-200/90 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5 text-blue-600" />
                <span>Tệp đề thi đính kèm (Chỉ hỗ trợ PDF)</span>
              </span>

              <div className="flex items-center gap-2">
                {/* Nút Upload */}
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer transition-all">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{isUploadingDoc ? 'Đang tải lên...' : attachedDocument ? 'Đổi tệp PDF khác' : 'Tải tệp PDF đề thi'}</span>
                  <input
                    type="file"
                    accept=".pdf,application/pdf"
                    className="hidden"
                    onChange={handleUploadExamDocument}
                    disabled={isUploadingDoc}
                  />
                </label>

                {/* Nút Xem trước */}
                {attachedDocument?.fileUrl && (
                  <button
                    type="button"
                    onClick={() => setShowDocPreview(!showDocPreview)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-xl border border-slate-200 shadow-2xs cursor-pointer transition-all"
                  >
                    <Eye className="w-3.5 h-3.5 text-slate-600" />
                    <span>{showDocPreview ? 'Thu gọn xem trước' : 'Xem trước tệp'}</span>
                  </button>
                )}

                {/* Nút Hủy tệp */}
                {attachedDocument && (
                  <button
                    type="button"
                    onClick={() => {
                      if (setAttachedDocument) setAttachedDocument(null);
                      setShowDocPreview(false);
                    }}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                    title="Gỡ bỏ tệp đề thi này"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Thanh Loading Tiến độ tải file */}
            {isUploadingDoc && (
              <div className="p-3 bg-blue-50/90 border border-blue-200 rounded-xl space-y-1.5 animate-in fade-in duration-200">
                <div className="flex items-center justify-between text-xs font-bold text-blue-900">
                  <span className="flex items-center gap-2">
                    <span className="inline-block w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
                    <span>{uploadProgress?.text || 'Đang tải tệp lên hệ thống...'}</span>
                  </span>
                  <span>{uploadProgress?.percent ?? 0}%</span>
                </div>
                <div className="w-full h-2 bg-blue-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-blue-500 to-indigo-600 rounded-full transition-all duration-300"
                    style={{ width: `${uploadProgress?.percent ?? 5}%` }}
                  />
                </div>
              </div>
            )}

            {/* Hoặc Dán liên kết tệp trực tuyến (Google Drive, OneDrive, URL HTTPS) */}
            <div className="flex items-center gap-2 pt-1">
              <input
                type="url"
                placeholder="Hoặc dán liên kết tệp trực tuyến (Google Drive, OneDrive, URL tài liệu HTTPS...)"
                value={attachedDocument?.fileUrl?.startsWith('http') ? attachedDocument.fileUrl : ''}
                onChange={(e) => {
                  const val = e.target.value.trim();
                  if (!val) return;
                  const lower = val.toLowerCase();
                  let fType: 'pdf' | 'docx' | 'image' | 'pptx' | 'doc' = 'pdf';
                  if (lower.includes('.docx')) fType = 'docx';
                  else if (lower.includes('.doc')) fType = 'doc';
                  else if (lower.includes('.pptx')) fType = 'pptx';
                  else if (lower.match(/\.(jpg|jpeg|png|webp|gif|svg)/)) fType = 'image';

                  const nameFromUrl = val.split('/').pop()?.split('?')[0] || 'Tài liệu đề thi trực tuyến';
                  if (setAttachedDocument) {
                    setAttachedDocument({
                      fileUrl: val,
                      fileName: attachedDocument?.fileName || nameFromUrl,
                      fileType: fType,
                      allowDownload: attachedDocument?.allowDownload || false,
                    });
                  }
                  if (setExamDisplayMode && examDisplayMode === 'interactive_only') {
                    setExamDisplayMode('file_only');
                  }
                }}
                className="flex-1 px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all placeholder:text-slate-400"
              />
            </div>

            {/* Thông tin tệp đã tải */}
            {attachedDocument ? (
              <div className="flex items-center justify-between p-3 bg-white rounded-xl border border-slate-200">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-xs">
                    {attachedDocument.fileType === 'pdf' ? 'PDF' : attachedDocument.fileType === 'docx' ? 'DOC' : 'IMG'}
                  </span>
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-slate-900 block truncate">
                      {attachedDocument.fileName || 'Tệp đề thi'}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      Định dạng: {attachedDocument.fileType?.toUpperCase()}
                    </span>
                  </div>
                </div>

                <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(attachedDocument.allowDownload)}
                    onChange={(e) => {
                      if (setAttachedDocument) {
                        setAttachedDocument({
                          ...attachedDocument,
                          allowDownload: e.target.checked,
                        });
                      }
                    }}
                    className="rounded text-blue-600"
                  />
                  <span>Cho phép học sinh tải tệp</span>
                </label>
              </div>
            ) : (
              <div className="p-4 border border-dashed border-slate-200 rounded-xl text-center text-xs text-slate-500">
                Chưa có tệp đề thi nào được tải lên. Nhấn nút <strong>"Tải tệp đề thi lên"</strong> ở trên để nạp tệp Word, PDF hoặc Ảnh chụp đề thi.
              </div>
            )}

            {/* Vùng xem trước tệp tài liệu trực tiếp */}
            {showDocPreview && attachedDocument?.fileUrl && (
              <div className="pt-2 animate-in fade-in duration-200">
                <DocumentViewer
                  fileUrl={attachedDocument.fileUrl}
                  fileName={attachedDocument.fileName}
                  fileType={attachedDocument.fileType}
                  allowDownload={attachedDocument.allowDownload}
                  className="h-[460px]"
                />
              </div>
            )}
          </div>
        )}

        {/* Khi ở chế độ file_only: Nhúng trực tiếp Phiếu Trả Lời Nhanh & LCRichEditor */}
        {examDisplayMode === 'file_only' && (
          <div className="pt-2">
            <QuickAnswerSheetBuilder
              questions={questions}
              onUpdateQuestions={setQuestions}
              onToast={onToast}
            />
          </div>
        )}
      </div>
    );
  };

  if (isBetaMode) {
    return (
      <BetaExamEditor
        user={user}
        categories={categories}
        quizzes={quizzes}
        pubId={pubId}
        pubTitle={pubTitle}
        setPubTitle={setPubTitle}
        pubSubject={pubSubject}
        setPubSubject={setPubSubject}
        pubClass={pubClass}
        setPubClass={setPubClass}
        examType={examType}
        setExamType={setExamType}
        matrixDuration={matrixDuration}
        setMatrixDuration={setMatrixDuration}
        fullDuration={fullDuration}
        setFullDuration={setFullDuration}
        pubDesc={pubDesc}
        setPubDesc={setPubDesc}
        structure={structure}
        setStructure={setStructure}
        structPoints={structPoints}
        setStructPoints={setStructPoints}
        questions={questions}
        setQuestions={setQuestions}
        passages={passages}
        setPassages={setPassages}
        proctoring={proctoring}
        setProctoring={setProctoring}
        linkedLessonId={linkedLessonId}
        setLinkedLessonId={setLinkedLessonId}
        linkedLessonTitle={linkedLessonTitle}
        setLinkedLessonTitle={setLinkedLessonTitle}
        attachedDocument={attachedDocument}
        setAttachedDocument={setAttachedDocument}
        examDisplayMode={examDisplayMode}
        setExamDisplayMode={setExamDisplayMode}
        examVariants={examVariants}
        setExamVariants={setExamVariants}
        variantShuffleMode={variantShuffleMode}
        setVariantShuffleMode={setVariantShuffleMode}
        auditScore={auditScore}
        isPublishing={isPublishing}
        onOpenAIGen={onOpenAIGen}
        onOpenAIReview={onOpenAIReview}
        onOpenAIExplanation={onOpenAIExplanation}
        onTestInRunner={onTestInRunner}
        onExportJson={onExportJson}
        onLoadToEditor={onLoadToEditor}
        onClearDraft={onClearDraft}
        onSave={onSaveDraft}
        onPublish={onPublish}
        onToast={onToast}
        onExitBeta={() => {
          setBetaExamRoute(false);
          setIsBetaMode(false);
        }}
      />
    );
  }

  return (
    <div className="space-y-3.5 animate-in fade-in pb-16 font-sans">
      {/* Top Executive Action Bar: Nhóm công cụ tinh gọn & Trượt ngang mượt trên điện thoại */}
      <div className="bg-white rounded-2xl p-2 sm:p-2.5 shadow-2xs border border-slate-200/80">
        <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap scrollbar-none py-0.5">
          <button
            type="button"
            onClick={() => {
              setBetaExamRoute(true);
              setIsBetaMode(true);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition-colors shrink-0 cursor-pointer"
            title="Chuyển sang giao diện soạn đề Beta"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Beta UI</span>
          </button>
          {/* Nhóm 1: Chế độ soạn thảo */}
          <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-xl border border-slate-200/70 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (setExamDisplayMode) setExamDisplayMode('file_only');
                handleToggleViewMode('visual');
              }}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                examDisplayMode === 'file_only' && activeEditorViewMode === 'visual'
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Đề PDF &amp; Phiếu</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (examDisplayMode === 'file_only' && setExamDisplayMode) setExamDisplayMode('interactive_only');
                handleToggleViewMode('visual');
              }}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                activeEditorViewMode === 'visual' && examDisplayMode !== 'file_only'
                  ? 'bg-white text-blue-700 shadow-2xs border border-slate-200/60'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Soạn câu hỏi</span>
            </button>

            <button
              type="button"
              onClick={() => handleToggleViewMode('settings')}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                activeEditorViewMode === 'settings'
                  ? 'bg-white text-blue-700 shadow-2xs border border-slate-200/60'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Ma trận</span>
            </button>

            <button
              type="button"
              onClick={() => handleToggleViewMode('json')}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                activeEditorViewMode === 'json'
                  ? 'bg-white text-blue-700 shadow-2xs border border-slate-200/60'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Code className="w-3.5 h-3.5" />
              <span>JSON</span>
            </button>
          </div>

          {/* Huy hiệu số câu & tổng điểm */}
          <div className="flex items-center gap-1.5 px-2 py-1 bg-slate-50 border border-slate-200/80 rounded-lg text-xs font-black text-slate-700 shrink-0">
            <span>{questions.length} câu</span>
            <span className="text-slate-300">•</span>
            <span className={Math.abs(roundedPoints - 10.0) < 0.01 ? 'text-emerald-700' : 'text-blue-700'}>
              {roundedPoints}đ
            </span>
          </div>

          <div className="h-5 w-px bg-slate-200 shrink-0 mx-0.5" />

          {/* Nhóm 2: AI Trợ lý */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onOpenAIGen}
              className="flex items-center gap-1 px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs rounded-lg border border-indigo-200/80 shadow-2xs transition-all cursor-pointer shrink-0"
              title="Tạo đề bằng AI"
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
              <span>AI Tạo đề</span>
            </button>

            <button
              type="button"
              onClick={onOpenAIReview}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border shadow-2xs transition-all cursor-pointer font-bold text-xs shrink-0 ${
                auditScore !== undefined && auditScore >= 80
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                  : auditScore !== undefined
                  ? 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
                  : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
              }`}
              title="Thẩm định chất lượng đề thi theo chuẩn GDPT 2018"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-current" />
              <span>
                {auditScore !== undefined
                  ? auditScore >= 80
                    ? `Đạt ${auditScore}đ`
                    : `Sửa: ${auditScore}đ`
                  : 'AI Thẩm định'}
              </span>
            </button>
          </div>

          <div className="h-5 w-px bg-slate-200 shrink-0 mx-0.5" />

          {/* Nhóm 3: Kiểm thử & Học sinh */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setShowLivePreview(!showLivePreview)}
              className={`hidden md:flex items-center gap-1 px-2.5 py-1.5 rounded-lg border shadow-2xs transition-all cursor-pointer font-bold text-xs shrink-0 ${
                showLivePreview
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200/90'
              }`}
              title="Bật/Tắt xem trước phòng thi song song"
            >
              <Columns2 className="w-3.5 h-3.5" />
              <span>{showLivePreview ? 'Tắt xem trước' : 'Xem trước'}</span>
            </button>

            <button
              type="button"
              onClick={onTestInRunner}
              className="flex items-center gap-1 px-2.5 py-1.5 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs rounded-lg border border-slate-200/90 shadow-2xs transition-all cursor-pointer shrink-0"
              title="Thử nghiệm phòng thi với câu hỏi hiện tại"
            >
              <PlayCircle className="w-3.5 h-3.5 text-slate-600" />
              <span>Làm thử</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (!pubId) {
                  onToast('Vui lòng lưu đề hoặc nạp một đề thi để xem bài làm của học sinh.', true);
                  return;
                }
                setIsAnalyticsOpen(true);
              }}
              className="flex items-center gap-1 px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs rounded-lg border border-blue-200/80 shadow-2xs transition-all cursor-pointer shrink-0"
              title="Xem bài làm chi tiết của từng học sinh"
            >
              <Users className="w-3.5 h-3.5 text-blue-600" />
              <span>Bài nộp HS</span>
            </button>
          </div>

          <div className="h-5 w-px bg-slate-200 shrink-0 mx-0.5" />

          {/* Nhóm 4: Nạp, Xuất & Quản lý */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setIsLoadExamOpen(true)}
              className="flex items-center gap-1 px-2.5 py-1.5 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs rounded-lg border border-slate-200/90 shadow-2xs transition-all cursor-pointer shrink-0"
              title="Nạp đề thi có sẵn từ đám mây hoặc tệp JSON"
            >
              <FolderOpen className="w-3.5 h-3.5 text-indigo-600" />
              <span>Nạp đề</span>
            </button>

            <button
              type="button"
              onClick={onExportJson}
              className="flex items-center gap-1 px-2 py-1.5 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs rounded-lg border border-slate-200/90 shadow-2xs transition-all cursor-pointer shrink-0"
              title="Tải tệp JSON về máy"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>Xuất JSON</span>
            </button>

            <button
              type="button"
              onClick={() => setIsGuideOpen(true)}
              className="flex items-center gap-1 px-2 py-1.5 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs rounded-lg border border-slate-200/90 shadow-2xs transition-all cursor-pointer shrink-0"
              title="Xem hướng dẫn soạn đề"
            >
              <HelpCircle className="w-3.5 h-3.5 text-blue-600" />
              <span>Hướng dẫn</span>
            </button>

            <button
              type="button"
              onClick={() => setIsClearExamModalOpen(true)}
              className="flex items-center gap-1 px-2 py-1.5 bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-600 font-bold text-xs rounded-lg border border-slate-200/90 shadow-2xs transition-all cursor-pointer shrink-0"
              title="Xóa toàn bộ đề thi đang soạn"
            >
              <Trash2 className="w-3.5 h-3.5 text-slate-400" />
              <span>Xóa</span>
            </button>
          </div>

          <div className="h-5 w-px bg-slate-200 shrink-0 mx-0.5" />

          {/* Nhóm 5: Lưu & Xuất bản */}
          <div className="flex items-center gap-1 shrink-0 ml-auto">
            <button
              type="button"
              onClick={onPublish}
              disabled={isPublishing}
              className="flex items-center gap-1 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs rounded-lg shadow-2xs transition-all cursor-pointer disabled:opacity-50 shrink-0"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              <span>{isPublishing ? 'Đang lưu...' : 'Lưu đề'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Split View: Left (Canvas / Settings / JSON) & Right (Live Preview) */}
      <div className={`grid grid-cols-1 ${showLivePreview ? 'lg:grid-cols-2' : ''} gap-5 items-start`}>
        {/* LEFT COLUMN: Visual Builder OR Settings OR JSON Code Editor */}
        <div className="space-y-4">
          {activeEditorViewMode === 'json' ? (
            <JsonCodeEditor
              quizTitle={pubTitle}
              grade={pubClass}
              subject={pubSubject}
              examType={examType}
              author={metaAuthor}
              school={metaSchool}
              collaborators={collaborators}
              matrixDuration={matrixDuration}
              fullDuration={fullDuration}
              structure={structure}
              passages={passages}
              questions={questions}
              categories={categories}
              onApplyJson={(payload) => {
                if (payload.quizTitle) setPubTitle(payload.quizTitle);
                if (payload.grade) setPubClass(payload.grade);
                if (payload.subject) setPubSubject(payload.subject);
                if (payload.examType) setExamType(payload.examType);
                if (payload.author !== undefined) setMetaAuthor(payload.author);
                if (payload.school !== undefined) setMetaSchool(payload.school);
                if (Array.isArray(payload.collaborators)) setCollaborators(payload.collaborators);
                if (payload.matrixDuration) setMatrixDuration(payload.matrixDuration);
                if (payload.fullDuration) setFullDuration(payload.fullDuration);
                if (payload.structure) setStructure(payload.structure);
                if (Array.isArray(payload.passages)) setPassages(payload.passages);
                setQuestions(payload.questions);
              }}
              onToast={onToast}
            />
          ) : activeEditorViewMode === 'settings' ? (
            <div className="space-y-4">
              {/* Exam Metadata Card */}
              <div className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200/80 shadow-2xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <h3 className="font-extrabold text-slate-900 text-sm">Thông Tin Đề Thi</h3>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-slate-500">Mã đề:</span>
                    <input
                      type="text"
                      value={pubId}
                      onChange={(e) => setPubId(e.target.value.toLowerCase())}
                      placeholder="Mã đề (slug)..."
                      className="w-28 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono font-bold text-slate-800"
                    />
                    <button
                      type="button"
                      onClick={handleGenRandomId}
                      className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
                    >
                      Tạo ngẫu nhiên
                    </button>
              </div>
            </div>

                {/* Title */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Tiêu đề bài kiểm tra
                  </label>
                  <input
                    type="text"
                    value={pubTitle}
                    onChange={(e) => setPubTitle(e.target.value)}
                    placeholder="VD: Đề thi thử tốt nghiệp THPT Quốc gia 2026 - Môn Toán..."
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
            </div>

                {/* Dropdowns: Subject, Grade, Exam Type (Strictly selected from predefined categories) */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Môn học
                    </label>
                    <select
                      value={pubSubject}
                      onChange={(e) => setPubSubject(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">-- Chọn môn học --</option>
                      {categories.subjects.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
              </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Khối lớp
                    </label>
                    <select
                      value={pubClass}
                      onChange={(e) => setPubClass(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">-- Chọn khối lớp --</option>
                      {categories.grades.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
              </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Loại bài kiểm tra
                    </label>
                    <select
                      value={examType}
                      onChange={(e) => setExamType(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">-- Chọn loại kiểm tra --</option>
                      {categories.examTypes.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
              </div>
            </div>

                {/* Author, School & Academic Year */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  {/* Author */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <div>
                        <label className="text-[11px] font-bold text-slate-600 block">
                          Tác giả / Người ra đề
                        </label>
                        <span className="text-[9.5px] text-slate-400 block font-normal">
                          Cách hiển thị với người xem
                        </span>
                  </div>
                      <button
                        type="button"
                        onClick={handleTagMyself}
                        className="flex items-center gap-1 text-[10px] font-extrabold text-blue-600 hover:underline cursor-pointer"
                      >
                        <UserCheck className="w-3 h-3" />
                        <span>Gắn thẻ bản thân</span>
                      </button>
                </div>
                    <input
                      type="text"
                      value={metaAuthor}
                      onChange={(e) => setMetaAuthor(e.target.value)}
                      placeholder="VD: Nguyễn Văn A hoặc Nhật Đăng..."
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
              </div>

                  {/* School / Institution (Nơi tạo ra đề) */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Trường / Cơ sở (Nơi tạo ra đề)
                    </label>
                    <input
                      type="text"
                      value={metaSchool}
                      onChange={(e) => setMetaSchool(e.target.value)}
                      placeholder="VD: THPT Chuyên Hà Nội - Amsterdam hoặc LC Edu..."
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
              </div>

                  {/* Academic Year (Niên khóa) */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Niên khóa (Tùy chọn)
                    </label>
                    <input
                      type="text"
                      value={metaYear}
                      onChange={(e) => setMetaYear(e.target.value)}
                      placeholder="VD: 2026 - 2027 (có thể để trống)..."
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
              </div>
            </div>

                {/* Collaborators & Access Permission */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {/* Collaborators */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Thêm cộng tác viên (có quyền sửa đề)
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={collaboratorInput}
                        disabled={isValidatingUser}
                        onChange={(e) => setCollaboratorInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleAddCollaborator()}
                        placeholder="Nhập NDID cộng tác viên..."
                        className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      <button
                        type="button"
                        disabled={isValidatingUser}
                        onClick={handleAddCollaborator}
                        className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs rounded-xl transition-all cursor-pointer disabled:opacity-50"
                      >
                        {isValidatingUser ? 'Kiểm tra...' : 'Thêm'}
                      </button>
                </div>

                    {/* Collaborator chips */}
                    {collaborators.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {collaborators.map((c, idx) => (
                          <span
                            key={c + idx}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold"
                          >
                            <Users className="w-3 h-3 text-blue-500" />
                            <span>{c}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveCollaborator(c, idx)}
                              className="hover:text-rose-600 ml-0.5"
                            >
                              ×
                            </button>
                          </span>
                        ))}
                  </div>
                    )}
              </div>

                  {/* Who can take the exam */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Ai có thể làm đề thi này?
                    </label>
                    <div className="flex items-center gap-3 mb-2">
                      <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                        <input
                          type="radio"
                          name="accessType"
                          value="all"
                          checked={accessType === 'all'}
                          onChange={() => setAccessType && setAccessType('all')}
                          className="text-blue-600 focus:ring-blue-500"
                        />
                        <span>Tất cả người dùng</span>
                      </label>
                      <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                        <input
                          type="radio"
                          name="accessType"
                          value="restricted"
                          checked={accessType === 'restricted'}
                          onChange={() => setAccessType && setAccessType('restricted')}
                          className="text-blue-600 focus:ring-blue-500"
                        />
                        <span>Chỉ định người làm (theo NDID)</span>
                      </label>
                </div>

                    {accessType === 'restricted' && (
                      <div>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={allowedUserInput}
                            disabled={isValidatingUser}
                            onChange={(e) => setAllowedUserInput(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleAddAllowedUser()}
                            placeholder="Nhập NDID người được phép thi..."
                            className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                          <button
                            type="button"
                            disabled={isValidatingUser}
                            onClick={handleAddAllowedUser}
                            className="px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-extrabold text-xs rounded-xl transition-all cursor-pointer disabled:opacity-50"
                          >
                            Cấp quyền
                          </button>
                    </div>

                        {allowedCodeIds.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {allowedCodeIds.map((cid) => (
                              <span
                                key={cid}
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold"
                              >
                                <span>CodeID: {cid}</span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveAllowedUser(cid)}
                                  className="hover:text-rose-600 ml-0.5"
                                >
                                  ×
                                </button>
                              </span>
                            ))}
                      </div>
                        )}
                  </div>
                    )}
              </div>
            </div>

                {/* Trạng thái hiển thị & Cấp độ ẩn đề thi */}
                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-extrabold text-slate-600 uppercase tracking-wider">
                      Trạng thái hiển thị & Cấp độ ẩn đề thi
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      !pubHidden
                        ? 'bg-emerald-100 text-emerald-800'
                        : pubHideLevel === 'strict'
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}>
                      {!pubHidden ? 'Đang công khai' : pubHideLevel === 'strict' ? 'Ẩn triệt để' : 'Ẩn tiêu chuẩn'}
                    </span>
                  </div>

                  {/* 3 Lựa chọn: Hủy ẩn (Công khai), Ẩn tiêu chuẩn, Ẩn triệt để */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    {/* Option 0: Hủy ẩn (Công khai) */}
                    <label
                      className={`flex items-start gap-2 p-2.5 rounded-lg border cursor-pointer transition-all ${
                        !pubHidden
                          ? 'bg-emerald-50/70 border-emerald-300 text-emerald-950 font-bold shadow-xs'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100/60'
                      }`}
                    >
                      <input
                        type="radio"
                        name="editorHideMode"
                        checked={!pubHidden}
                        onChange={() => setPubHidden && setPubHidden(false)}
                        className="mt-0.5 text-emerald-600 focus:ring-emerald-500"
                      />
                      <div>
                        <div className="font-bold text-xs flex items-center gap-1">
                          <Eye className="w-3 h-3 text-emerald-600" />
                          <span>Hủy ẩn (Công khai)</span>
                        </div>
                        <div className="text-[11px] text-slate-500 font-normal leading-snug">
                          Hiện đề bình thường trên Cổng khảo thí cho tất cả mọi người.
                        </div>
                      </div>
                    </label>

                    {/* Option 1: Ẩn tiêu chuẩn */}
                    <label
                      className={`flex items-start gap-2 p-2.5 rounded-lg border cursor-pointer transition-all ${
                        pubHidden && pubHideLevel === 'standard'
                          ? 'bg-blue-50/70 border-blue-300 text-blue-950 font-bold shadow-xs'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100/60'
                      }`}
                    >
                      <input
                        type="radio"
                        name="editorHideMode"
                        checked={pubHidden && pubHideLevel === 'standard'}
                        onChange={() => {
                          setPubHidden && setPubHidden(true);
                          setPubHideLevel && setPubHideLevel('standard');
                        }}
                        className="mt-0.5 text-blue-600 focus:ring-blue-500"
                      />
                      <div>
                        <div className="font-bold text-xs flex items-center gap-1">
                          <EyeOff className="w-3 h-3 text-blue-600" />
                          <span>1. Ẩn tiêu chuẩn</span>
                        </div>
                        <div className="text-[11px] text-slate-500 font-normal leading-snug">
                          Chỉ ẩn với học sinh/khách. Admin và Giáo viên vẫn thấy trên Cổng khảo thí.
                        </div>
                      </div>
                    </label>

                    {/* Option 2: Ẩn triệt để (Cấp cao) */}
                    <label
                      className={`flex items-start gap-2 p-2.5 rounded-lg border cursor-pointer transition-all ${
                        pubHidden && pubHideLevel === 'strict'
                          ? 'bg-amber-50/70 border-amber-300 text-amber-950 font-bold shadow-xs'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100/60'
                      }`}
                    >
                      <input
                        type="radio"
                        name="editorHideMode"
                        checked={pubHidden && pubHideLevel === 'strict'}
                        onChange={() => {
                          setPubHidden && setPubHidden(true);
                          setPubHideLevel && setPubHideLevel('strict');
                        }}
                        className="mt-0.5 text-amber-600 focus:ring-amber-500"
                      />
                      <div>
                        <div className="font-bold text-xs flex items-center gap-1">
                          <EyeOff className="w-3 h-3 text-amber-600" />
                          <span>2. Ẩn triệt để (Cấp cao)</span>
                        </div>
                        <div className="text-[11px] text-slate-500 font-normal leading-snug">
                          Ẩn hoàn toàn khỏi Cổng khảo thí đối với tất cả mọi người.
                        </div>
                      </div>
                    </label>
                  </div>

                  {/* Allow taking when hidden checkbox */}
                  {pubHidden && (
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer pt-0.5 pl-1">
                      <input
                        type="checkbox"
                        checked={pubAllowTakeWhenHidden}
                        onChange={(e) => setPubAllowTakeWhenHidden && setPubAllowTakeWhenHidden(e.target.checked)}
                        className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                      />
                      <span className="text-slate-800">
                        Cho phép làm bài khi đang ẩn (qua đường dẫn trực tiếp hoặc mã đề)
                      </span>
                    </label>
                  )}
                </div>

                {/* Admin Only Toggles: Hot & Coming Soon */}
                {isAdmin && (
                  <div className="flex items-center gap-4 pt-2 border-t border-slate-100">
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pubHot}
                        onChange={(e) => setPubHot(e.target.checked)}
                        className="rounded text-amber-500 focus:ring-amber-500 w-4 h-4"
                      />
                      <span className="flex items-center gap-1 text-amber-600 font-extrabold">
                        <Flame className="w-3.5 h-3.5" />
                        <span>Đề thi nổi bật (Hot)</span>
                      </span>
                    </label>

                    <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pubComingSoon}
                        onChange={(e) => setPubComingSoon(e.target.checked)}
                        className="rounded text-purple-600 focus:ring-purple-500 w-4 h-4"
                      />
                      <span className="text-purple-600 font-extrabold">Sắp ra mắt</span>
                    </label>
              </div>
                )}
                {/* Quản lý giám sát thi & Chống gian lận AI */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-700">Chế độ giám sát:</span>
                    {proctoring?.enabled ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-black">
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-600 animate-pulse" />
                        <span>Đang kích hoạt ({proctoring.appliedModes === 'both' ? 'Cả hai' : proctoring.appliedModes === 'exam_only' ? 'Chỉ thi' : 'Chỉ luyện tập'})</span>
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400 font-medium">Tắt</span>
                    )}
              </div>
                  <button
                    type="button"
                    onClick={() => setIsProctoringModalOpen(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-extrabold text-xs rounded-xl transition-all cursor-pointer"
                  >
                    <span>🛡️ Cài đặt giám sát & AI riêng</span>
                  </button>
            </div>

            {/* Liên kết bài học lý thuyết từ /learn */}
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-violet-600" />
                    <span>Bài học lý thuyết liên kết (/learn)</span>
                  </span>
                  <p className="text-[10px] text-slate-400">
                    Liên kết đề thi này với một bài học có sẵn trên /learn để học sinh có thể ôn lại kiến thức
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsLessonPickerOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-extrabold text-xs shadow-xs transition-all cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Tìm & Chọn bài học (Khung to)</span>
                </button>
              </div>

              {linkedLessonId ? (
                <div className="p-3 rounded-2xl bg-violet-50/80 border border-violet-200/90 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold bg-white text-violet-700 border border-violet-200 shrink-0">
                      #{linkedLessonId}
                    </span>
                    <div className="truncate">
                      <div className="text-xs font-extrabold text-slate-800 truncate">
                        {linkedLessonTitle || `Bài học #${linkedLessonId}`}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <a
                      href={`/learn/${encodeURIComponent(linkedLessonId)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1 text-violet-700 hover:bg-violet-100/70 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition-colors"
                      title="Xem bài học"
                    >
                      <span>Xem bài học</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setLinkedLessonId?.('');
                        setLinkedLessonTitle?.('');
                      }}
                      className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer transition-colors"
                      title="Hủy liên kết bài học này"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  onClick={() => setIsLessonPickerOpen(true)}
                  className="p-3 rounded-2xl border border-dashed border-slate-200 hover:border-violet-300 hover:bg-violet-50/20 text-center text-xs text-slate-400 font-medium cursor-pointer transition-colors"
                >
                  Chưa liên kết bài học nào. Bấm vào đây hoặc nút <strong>"Tìm & Chọn bài học"</strong> để tìm từ /learn.
                </div>
              )}
            </div>
          </div>

              {/* Ma trận kiểm tra (Mặc định hiển thị, cấu hình số phút tách riêng) */}
              <div className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200/80 shadow-2xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                      <Sliders className="w-4 h-4" />
                </div>
                    <div>
                      <h3 className="font-extrabold text-slate-900 text-xs">Ma Trận Kiểm Tra</h3>
                      <p className="text-[10px] text-slate-400">
                        Cấu hình rút câu ngẫu nhiên và thời gian thi tương ứng
                      </p>
                </div>
              </div>

                  <label className="flex items-center gap-2 text-xs font-extrabold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={structure.enabled}
                      onChange={(e) =>
                        setStructure((prev) => ({ ...prev, enabled: e.target.checked }))
                      }
                      className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4"
                    />
                    <span>Kích hoạt Ma trận</span>
                  </label>
            </div>

                {/* Exam Preset Quick Selectors */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-extrabold text-slate-700">
                      Áp dụng cấu trúc chuẩn Việt Nam:
                    </span>
                    <span className="text-[10px] text-slate-400">
                      Tự động điền ma trận & thời gian thi
                    </span>
              </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        setExamType('Thi thử tốt nghiệp THPT');
                        setMatrixDuration(50);
                        setFullDuration(90);
                        setStructure((prev) => ({
                          ...prev,
                          enabled: true,
                          counts: {
                            multiple: 12,
                            truefalse: 4,
                            short: 6,
                            essay: 0,
                            matching: 0,
                            cloze: 0,
                            ordering: 0,
                          },
                        }));
                        setStructPoints((prev) => ({
                          ...prev,
                          multiple: 0.25,
                          truefalse: 1.0,
                          short: 0.5,
                          essay: 2.0,
                        }));
                        onToast('Đã áp dụng mẫu chuẩn THPT GDPT 2018 (12 TN + 4 Đ/S + 6 Điền số, 50p).');
                      }}
                      className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-[11px] rounded-lg transition-all cursor-pointer"
                    >
                      GDPT 2018 (50p)
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setExamType('ĐGNL ĐHQGHN (HSA)');
                        setMatrixDuration(75);
                        setFullDuration(120);
                        setStructure((prev) => ({
                          ...prev,
                          enabled: true,
                          counts: {
                            multiple: 35,
                            truefalse: 0,
                            short: 15,
                            essay: 0,
                            matching: 0,
                            cloze: 0,
                            ordering: 0,
                          },
                        }));
                        setStructPoints((prev) => ({
                          ...prev,
                          multiple: 0.2,
                          short: 0.2,
                        }));
                        onToast('Đã áp dụng mẫu ĐGNL ĐHQG Hà Nội (HSA: 35 TN + 15 Điền số, 75p).');
                      }}
                      className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 font-extrabold text-[11px] rounded-lg border border-blue-200 transition-all cursor-pointer"
                    >
                      ĐGNL HSA Hà Nội (75p)
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setExamType('ĐGNL ĐHQG-HCM (APT)');
                        setMatrixDuration(150);
                        setFullDuration(180);
                        setStructure((prev) => ({
                          ...prev,
                          enabled: true,
                          counts: {
                            multiple: 40,
                            truefalse: 0,
                            short: 0,
                            essay: 0,
                            matching: 0,
                            cloze: 0,
                            ordering: 0,
                          },
                        }));
                        setStructPoints((prev) => ({
                          ...prev,
                          multiple: 0.25,
                        }));
                        onToast('Đã áp dụng mẫu ĐGNL ĐHQG TP.HCM (APT: 40 câu theo cụm ngữ liệu, 150p).');
                      }}
                      className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-extrabold text-[11px] rounded-lg border border-emerald-200 transition-all cursor-pointer"
                    >
                      ĐGNL APT TP.HCM (150p)
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setExamType('ĐGTD ĐHBK Hà Nội (TSA)');
                        setMatrixDuration(60);
                        setFullDuration(90);
                        setStructure((prev) => ({
                          ...prev,
                          enabled: true,
                          counts: {
                            multiple: 20,
                            truefalse: 5,
                            short: 5,
                            essay: 0,
                            matching: 2,
                            cloze: 2,
                            ordering: 0,
                          },
                        }));
                        onToast('Đã áp dụng mẫu Đánh giá Tư duy ĐHBK Hà Nội (TSA: 60p).');
                      }}
                      className="px-2.5 py-1 bg-purple-50 hover:bg-purple-100 text-purple-700 font-extrabold text-[11px] rounded-lg border border-purple-200 transition-all cursor-pointer"
                    >
                      ĐGTD TSA Bách Khoa (60p)
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setExamType('Học sinh giỏi / Olympic');
                        setMatrixDuration(120);
                        setFullDuration(180);
                        setStructure((prev) => ({
                          ...prev,
                          enabled: true,
                          counts: {
                            multiple: 0,
                            truefalse: 0,
                            short: 0,
                            essay: 5,
                            matching: 0,
                            cloze: 0,
                            ordering: 0,
                          },
                        }));
                        setStructPoints((prev) => ({
                          ...prev,
                          essay: 2.0,
                        }));
                        onToast('Đã áp dụng mẫu Đề HSG / Olympic (5 câu tự luận chuyên sâu, 120p).');
                      }}
                      className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 font-extrabold text-[11px] rounded-lg border border-amber-200 transition-all cursor-pointer"
                    >
                      HSG / Olympic (120p)
                    </button>
              </div>
            </div>

                {/* Duration Config (Matrix duration vs Full duration) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-blue-50/50 rounded-2xl border border-blue-100">
                  <div>
                    <label className="block text-[11px] font-extrabold text-blue-900 mb-1">
                      Thời gian chế độ kiểm tra (theo ma trận)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={5}
                        max={300}
                        value={matrixDuration}
                        onChange={(e) => setMatrixDuration(parseInt(e.target.value) || 45)}
                        className="w-24 px-3 py-1.5 bg-white border border-blue-200 rounded-xl text-xs font-black text-blue-900 text-center"
                      />
                      <span className="text-xs font-bold text-blue-700">phút</span>
                </div>
                    <span className="text-[10px] text-blue-600 block mt-1 font-medium">
                      * Thời gian hiển thị ở trang chọn đề sẽ lấy theo cấu hình này.
                    </span>
              </div>

                  <div>
                    <label className="block text-[11px] font-extrabold text-slate-700 mb-1">
                      Thời gian chế độ tất cả các câu (Luyện tập)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={5}
                        max={300}
                        value={fullDuration}
                        onChange={(e) => setFullDuration(parseInt(e.target.value) || 90)}
                        className="w-24 px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-black text-slate-800 text-center"
                      />
                      <span className="text-xs font-bold text-slate-600">phút</span>
                </div>
                    <span className="text-[10px] text-slate-400 block mt-1 font-medium">
                      Dành cho học sinh làm toàn bộ câu hỏi trong kho đề.
                    </span>
              </div>
            </div>

                {/* Question Counts per Section */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 pt-1">
                  <div className="p-2 bg-slate-50 rounded-xl border border-slate-200 text-center">
                    <span className="block text-[10px] font-bold text-slate-500 uppercase">
                      I. Trắc nghiệm
                    </span>
                    <input
                      type="number"
                      min={0}
                      disabled={!structure.enabled}
                      value={structure.counts.multiple}
                      onChange={(e) =>
                        setStructure((prev) => ({
                          ...prev,
                          counts: { ...prev.counts, multiple: parseInt(e.target.value) || 0 },
                        }))
                      }
                      className="w-14 mt-1 text-center py-1 bg-white border border-slate-300 rounded-lg text-xs font-black disabled:opacity-50"
                    />
              </div>

                  <div className="p-2 bg-slate-50 rounded-xl border border-slate-200 text-center">
                    <span className="block text-[10px] font-bold text-slate-500 uppercase">
                      II. Đúng/Sai
                    </span>
                    <input
                      type="number"
                      min={0}
                      disabled={!structure.enabled}
                      value={structure.counts.truefalse}
                      onChange={(e) =>
                        setStructure((prev) => ({
                          ...prev,
                          counts: { ...prev.counts, truefalse: parseInt(e.target.value) || 0 },
                        }))
                      }
                      className="w-14 mt-1 text-center py-1 bg-white border border-slate-300 rounded-lg text-xs font-black disabled:opacity-50"
                    />
              </div>

                  <div className="p-2 bg-slate-50 rounded-xl border border-slate-200 text-center">
                    <span className="block text-[10px] font-bold text-slate-500 uppercase">
                      III. Điền số
                    </span>
                    <input
                      type="number"
                      min={0}
                      disabled={!structure.enabled}
                      value={structure.counts.short}
                      onChange={(e) =>
                        setStructure((prev) => ({
                          ...prev,
                          counts: { ...prev.counts, short: parseInt(e.target.value) || 0 },
                        }))
                      }
                      className="w-14 mt-1 text-center py-1 bg-white border border-slate-300 rounded-lg text-xs font-black disabled:opacity-50"
                    />
              </div>

                  <div className="p-2 bg-slate-50 rounded-xl border border-slate-200 text-center">
                    <span className="block text-[10px] font-bold text-slate-500 uppercase">
                      IV. Nối cặp
                    </span>
                    <input
                      type="number"
                      min={0}
                      disabled={!structure.enabled}
                      value={structure.counts.matching ?? 0}
                      onChange={(e) =>
                        setStructure((prev) => ({
                          ...prev,
                          counts: { ...prev.counts, matching: parseInt(e.target.value) || 0 },
                        }))
                      }
                      className="w-14 mt-1 text-center py-1 bg-white border border-slate-300 rounded-lg text-xs font-black disabled:opacity-50"
                    />
              </div>

                  <div className="p-2 bg-slate-50 rounded-xl border border-slate-200 text-center">
                    <span className="block text-[10px] font-bold text-slate-500 uppercase">
                      V. Điền khuyết
                    </span>
                    <input
                      type="number"
                      min={0}
                      disabled={!structure.enabled}
                      value={structure.counts.cloze ?? 0}
                      onChange={(e) =>
                        setStructure((prev) => ({
                          ...prev,
                          counts: { ...prev.counts, cloze: parseInt(e.target.value) || 0 },
                        }))
                      }
                      className="w-14 mt-1 text-center py-1 bg-white border border-slate-300 rounded-lg text-xs font-black disabled:opacity-50"
                    />
              </div>

                  <div className="p-2 bg-slate-50 rounded-xl border border-slate-200 text-center">
                    <span className="block text-[10px] font-bold text-slate-500 uppercase">
                      VI. Sắp xếp
                    </span>
                    <input
                      type="number"
                      min={0}
                      disabled={!structure.enabled}
                      value={structure.counts.ordering ?? 0}
                      onChange={(e) =>
                        setStructure((prev) => ({
                          ...prev,
                          counts: { ...prev.counts, ordering: parseInt(e.target.value) || 0 },
                        }))
                      }
                      className="w-14 mt-1 text-center py-1 bg-white border border-slate-300 rounded-lg text-xs font-black disabled:opacity-50"
                    />
              </div>

                  <div className="p-2 bg-slate-50 rounded-xl border border-slate-200 text-center">
                    <span className="block text-[10px] font-bold text-slate-500 uppercase">
                      VII. Tự luận
                    </span>
                    <input
                      type="number"
                      min={0}
                      disabled={!structure.enabled}
                      value={structure.counts.essay}
                      onChange={(e) =>
                        setStructure((prev) => ({
                          ...prev,
                          counts: { ...prev.counts, essay: parseInt(e.target.value) || 0 },
                        }))
                      }
                      className="w-14 mt-1 text-center py-1 bg-white border border-slate-300 rounded-lg text-xs font-black disabled:opacity-50"
                    />
              </div>
            </div>

                <div className="flex items-center justify-between pt-1 text-xs">
                  <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={structure.shuffleWithinType}
                      disabled={!structure.enabled}
                      onChange={(e) =>
                        setStructure((prev) => ({ ...prev, shuffleWithinType: e.target.checked }))
                      }
                      className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 disabled:opacity-50"
                    />
                    <span>Xáo trộn ngẫu nhiên thứ tự câu hỏi trong từng phần</span>
                  </label>

                  <button
                    type="button"
                    onClick={handleAutoDistributePoints}
                    className="flex items-center gap-1 font-bold text-blue-600 hover:underline cursor-pointer"
                  >
                    <Calculator className="w-3.5 h-3.5" />
                    <span>Tự chia đều điểm tròn 10.0</span>
                  </button>
            </div>

                {/* Extended Exam Matrix Controls */}
                <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {/* Allowed Sampling: Matrix vs Full */}
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
                    <label className="block text-[11px] font-extrabold text-slate-700">
                      Loại đề cho phép làm:
                    </label>
                    <select
                      value={structure.allowedSampling || 'both'}
                      onChange={(e) =>
                        setStructure((prev) => ({
                          ...prev,
                          allowedSampling: e.target.value as any,
                        }))
                      }
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
                    >
                      <option value="both">Cả hai (Ma trận thi &amp; Đầy đủ câu ôn tập)</option>
                      <option value="matrix">Chỉ loại Ma trận thi (Giống kỳ thi chính thức)</option>
                      <option value="full">Chỉ loại Đầy đủ câu (Ôn tập toàn diện đề cương)</option>
                    </select>
                    <span className="text-[10px] text-slate-500 block">
                      Kiểm soát học sinh được chọn làm đề rút gọn hay làm toàn bộ câu trong kho.
                    </span>
              </div>

                  {/* Allowed Modes: Practice vs Exam */}
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
                    <label className="block text-[11px] font-extrabold text-slate-700">
                      Chế độ kiểm tra cho phép:
                    </label>
                    <select
                      value={structure.allowedModes || 'both'}
                      onChange={(e) => {
                        const nextMode = e.target.value as 'practice' | 'exam' | 'both';
                        setStructure((prev) => ({
                          ...prev,
                          allowedModes: nextMode,
                          allowAiSupport: nextMode === 'exam' ? false : prev.allowAiSupport,
                        }));
                      }}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
                    >
                      <option value="both">Cả hai (Luyện tập &amp; Kiểm tra tính điểm)</option>
                      <option value="exam">Chỉ chế độ Kiểm tra (Tính điểm &amp; bấm giờ nghiêm ngặt)</option>
                      <option value="practice">Chỉ chế độ Luyện tập (Xem lời giải ngay)</option>
                    </select>
                    <span className="text-[10px] text-slate-500 block">
                      Giới hạn quyền chọn chế độ khi học sinh truy cập đề thi.
                    </span>
              </div>
            </div>

                <div className="pt-2 flex items-center justify-between flex-wrap gap-3 text-xs border-t border-slate-100">
                  <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={structure.allowShuffle ?? true}
                      onChange={(e) =>
                        setStructure((prev) => ({ ...prev, allowShuffle: e.target.checked }))
                      }
                      className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4"
                    />
                    <span>Cho phép đảo đề thi (xáo trộn thứ tự câu hỏi và phương án)</span>
                  </label>

                  <label className="flex items-center gap-2 font-bold text-emerald-800 cursor-pointer bg-emerald-50/70 hover:bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                    <input
                      type="checkbox"
                      checked={structure.allowReview ?? true}
                      onChange={(e) =>
                        setStructure((prev) => ({ ...prev, allowReview: e.target.checked }))
                      }
                      className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                    />
                    <span>Cho phép xem lại bài làm sau khi nộp (hiển thị câu đúng/sai &amp; lời giải)</span>
                  </label>

                  <label
                    className={`flex items-center gap-2 font-bold px-2.5 py-1 rounded-lg border ${
                      structure.allowedModes === 'exam'
                        ? 'text-slate-400 bg-slate-100 border-slate-200 cursor-not-allowed'
                        : 'text-blue-800 bg-blue-50/70 hover:bg-blue-50 border-blue-200 cursor-pointer'
                    }`}
                    title={
                      structure.allowedModes === 'exam'
                        ? 'Chế độ Kiểm tra luôn tắt trợ lý LCAI'
                        : 'Bật hoặc tắt trợ lý LCAI hỗ trợ học sinh khi làm bài ở chế độ Luyện tập'
                    }
                  >
                    <input
                      type="checkbox"
                      disabled={structure.allowedModes === 'exam'}
                      checked={structure.allowedModes === 'exam' ? false : (structure.allowAiSupport ?? true)}
                      onChange={(e) =>
                        setStructure((prev) => ({ ...prev, allowAiSupport: e.target.checked }))
                      }
                      className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 disabled:opacity-50"
                    />
                    <span>
                      {structure.allowedModes === 'exam'
                        ? 'Hỗ trợ LCAI: Tắt (Chế độ Kiểm tra luôn tắt)'
                        : 'Hỗ trợ trợ lý LCAI cho học sinh (chỉ chế độ Luyện tập)'}
                    </span>
                  </label>

                  <label className="flex items-center gap-2 font-bold text-indigo-700 cursor-pointer bg-indigo-50/60 hover:bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-200">
                    <input
                      type="checkbox"
                      checked={structure.allowClassExam ?? true}
                      onChange={(e) =>
                        setStructure((prev) => ({ ...prev, allowClassExam: e.target.checked }))
                      }
                      className="rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4"
                    />
                    <span>Cho phép giáo viên giao bài kiểm tra này vào Lớp học (/class)</span>
                  </label>
            </div>
          </div>

              {/* Tùy chỉnh Điểm theo Dạng Câu Hỏi cho 2 Loại: Kiểm Tra & Luyện Tập */}
              <div className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200/80 shadow-2xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-200 shrink-0">
                      <Calculator className="w-4 h-4" />
                </div>
                    <div>
                      <h4 className="font-extrabold text-slate-900 text-xs">
                        Tùy Chỉnh Điểm Theo Dạng (Đổi Điểm Các Câu Tương Ứng)
                      </h4>
                      <p className="text-[10px] text-slate-500 font-medium">
                        Nhập điểm vào từng dạng sẽ đổi ngay điểm của các câu tương ứng trong đề (không ghi vào code)
                      </p>
                </div>
              </div>

                  {/* Mode Switcher: Loại Kiểm tra vs Loại Luyện tập */}
                  <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPointPresetMode('exam')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        pointPresetMode === 'exam'
                          ? 'bg-white text-blue-700 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      🎯 Loại Kiểm tra
                    </button>
                    <button
                      type="button"
                      onClick={() => setPointPresetMode('practice')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        pointPresetMode === 'practice'
                          ? 'bg-white text-emerald-700 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      📚 Loại Luyện tập
                    </button>
              </div>
            </div>

                {/* Status Bar for Points */}
                <div className="flex items-center justify-between text-xs gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-700">
                      Chế độ:{' '}
                      <b className={pointPresetMode === 'exam' ? 'text-blue-700' : 'text-emerald-700'}>
                        {pointPresetMode === 'exam' ? 'Loại Kiểm tra (Chuẩn đề thi GDPT)' : 'Loại Luyện tập (Tự luyện / Ôn tập)'}
                      </b>
                    </span>
                    <span className="text-slate-300">|</span>
                    <span className="text-slate-600 font-medium">
                      Tổng điểm đề:{' '}
                      <b
                        className={`font-black ${
                          Math.abs(roundedPoints - 10.0) < 0.01 ? 'text-emerald-700' : 'text-amber-800'
                        }`}
                      >
                        {roundedPoints}
                      </b>{' '}
                      / 10.0 đ
                    </span>
              </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleResetDefaultTypePoints}
                      className="px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-all cursor-pointer border border-slate-200/80"
                      title="Khôi phục điểm chuẩn mặc định của chế độ này"
                    >
                      Khôi phục chuẩn
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyPresetPointsToExam(pointPresetMode)}
                      className="px-3 py-1 text-[11px] font-black text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition-all cursor-pointer"
                    >
                      Áp dụng bảng điểm này
                    </button>
              </div>
            </div>

                {/* Grid of point inputs for 10 types */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                  {ALL_QUESTION_TYPES.map(({ key, label }) => {
                    const currentTable = pointPresetMode === 'exam' ? examTypePoints : practiceTypePoints;
                    const pointVal =
                      currentTable[key] !== undefined
                        ? currentTable[key]
                        : key === 'truefalse'
                        ? 1.0
                        : key === 'short'
                        ? 0.5
                        : 0.25;
                    const countInExam = questions.filter((q) => q.type === key).length;
                    const totalPointsForType = Math.round(countInExam * pointVal * 100) / 100;

                    return (
                      <div
                        key={key}
                        className={`p-2.5 rounded-2xl border transition-all ${
                          countInExam > 0
                            ? 'bg-amber-50/40 border-amber-200 ring-1 ring-amber-100'
                            : 'bg-slate-50 border-slate-200/80 opacity-70'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1 gap-1">
                          <span className="text-[10px] font-extrabold text-slate-800 truncate" title={label}>
                            {label}
                          </span>
                          <span
                            className={`text-[9px] font-black px-1.5 py-0.5 rounded-full shrink-0 ${
                              countInExam > 0 ? 'bg-amber-200 text-amber-900' : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {countInExam} câu
                          </span>
                    </div>

                        <div className="flex items-center justify-between gap-1 pt-0.5">
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              step="0.05"
                              min="0"
                              max="100"
                              value={pointVal}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value);
                                handleTypePointChange(key, val);
                              }}
                              className="w-16 px-1.5 py-1 text-center bg-white border border-slate-300 focus:border-amber-500 rounded-lg text-xs font-black text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500 shadow-2xs"
                            />
                            <span className="text-[10px] font-bold text-slate-500">đ</span>
                      </div>
                          {countInExam > 0 && (
                            <span className="text-[10px] font-black text-amber-900 shrink-0">
                              ={totalPointsForType}đ
                            </span>
                          )}
                    </div>
                  </div>
                    );
                  })}
            </div>
          </div>

              {/* KHỐI ĐẶC QUYỀN: CHẾ ĐỘ ĐỀ THI, TỆP ĐÍNH KÈM (DOCX/PDF/ẢNH) & QUẢN LÝ NHIỀU MÃ ĐỀ */}
              {renderExamModeAndFileSection()}

              {/* Import & Tools Bar */}
              <div className="bg-white rounded-xl p-3 sm:p-3.5 border border-slate-200/80 shadow-2xs flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {/* Upload JSON file */}
                  <label className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-lg cursor-pointer transition-all">
                    <Upload className="w-3.5 h-3.5 text-slate-600" />
                    <span>Tải tệp JSON</span>
                    <input
                      ref={jsonFileInputRef}
                      type="file"
                      accept=".json"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleJsonFileUpload(f);
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                  </label>

                  {/* Upload Word .docx */}
                  <label className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-lg cursor-pointer transition-all">
                    <Upload className="w-3.5 h-3.5 text-slate-600" />
                    <span>{isProcessingDocx ? 'Đang đọc Word...' : 'Tải Word .docx'}</span>
                    <input
                      ref={docxFileInputRef}
                      type="file"
                      accept=".docx"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleDocxFile(f);
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                  </label>

                  {/* Manage Shared Passages */}
                  <button
                    type="button"
                    onClick={() => setIsPassageModalOpen(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-lg border border-slate-200/90 shadow-2xs transition-all cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-slate-600" />
                    <span>Ngữ liệu ({passages.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleAddPassageQuestionGroup}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg shadow-2xs transition-all cursor-pointer"
                    title="Tạo mới một ngữ liệu kèm 3 câu hỏi trắc nghiệm dùng chung"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-slate-300" />
                    <span>+ Chùm câu theo ngữ liệu</span>
                  </button>
            </div>

                {/* AI Tools */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onOpenAIGen}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs rounded-lg border border-blue-200/80 shadow-2xs transition-all cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                    <span>AI Sinh đề</span>
                  </button>

                  <button
                    type="button"
                    onClick={onOpenAIReview}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-lg border border-slate-200/90 shadow-2xs transition-all cursor-pointer"
                  >
                    <span>Thẩm định AI</span>
                  </button>
            </div>
          </div>

              {/* Bottom Navigation from Settings to Question Canvas */}
              <div className="p-4 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-2xl flex items-center justify-between">
                <div>
                  <h4 className="font-extrabold text-blue-950 text-xs">Cấu hình hoàn tất?</h4>
                  <p className="text-[11px] text-blue-700">Chuyển sang khung soạn thảo câu hỏi chi tiết</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleViewMode('visual')}
                  className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow-xs transition-all cursor-pointer"
                >
                  <span>Chuyển sang Soạn câu hỏi</span>
                  <FileText className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* KHỐI ĐẶC QUYỀN: CHẾ ĐỘ ĐỀ THI, TỆP ĐÍNH KÈM (DOCX/PDF/ẢNH) & QUẢN LÝ NHIỀU MÃ ĐỀ */}
              {renderExamModeAndFileSection()}

              {examDisplayMode !== 'file_only' && (
                <>
                  {/* Executive Quick Info & Navigator */}
                  <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-black px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200">
                      {pubId || 'CHƯA ĐẶT MÃ'}
                    </span>
                    <h3 className="font-extrabold text-slate-900 text-sm">
                      {pubTitle || 'Đề thi chưa đặt tên'}
                    </h3>
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-bold text-xs">
                      {pubSubject || 'Môn học'} • {pubClass || 'Khối'}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleViewMode('settings')}
                    className="flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-blue-600 hover:bg-blue-50 rounded-lg transition-all cursor-pointer"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>Sửa Cài đặt &amp; Ma trận</span>
                  </button>
                </div>

                {/* Quick Question Jump Navigator */}
                {questions.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-extrabold text-slate-700 flex items-center gap-1.5">
                        <ListChecks className="w-3.5 h-3.5 text-blue-600" />
                        <span>Điều hướng nhanh câu hỏi ({questions.length} câu)</span>
                      </span>
                      <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500">
                        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500"></span>Nhận biết</span>
                        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-500"></span>Thông hiểu</span>
                        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500"></span>Vận dụng</span>
                        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-purple-500"></span>VDC</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap max-h-24 overflow-y-auto pr-1">
                      {questions.map((q, idx) => {
                        const levelColor =
                          q.level === 'vdc'
                            ? 'bg-purple-50 text-purple-700 border-purple-300 hover:bg-purple-100'
                            : q.level === 'vd'
                            ? 'bg-amber-50 text-amber-700 border-amber-300 hover:bg-amber-100'
                            : q.level === 'th'
                            ? 'bg-blue-50 text-blue-700 border-blue-300 hover:bg-blue-100'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100';

                        return (
                          <button
                            key={q.id || idx}
                            type="button"
                            onClick={() => {
                              const el = document.getElementById(`question-card-${idx}`);
                              if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                            }}
                            className={`w-7 h-7 rounded-lg font-black text-[11px] border flex items-center justify-center transition-all cursor-pointer hover:scale-110 shadow-2xs ${levelColor}`}
                            title={`Câu ${idx + 1}: ${q.type} • ${q.level || 'Nhận biết'}`}
                          >
                            {idx + 1}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Questions List Header */}
              {/* Questions List Header */}
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-extrabold text-slate-900 text-sm">
                      Danh Sách Câu Hỏi ({questions.length})
                    </h3>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-black ${
                        Math.abs(roundedPoints - 10.0) < 0.01
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      Tổng: {roundedPoints} / 10.0 điểm
                    </span>
                    {questions.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowClearAllModal(true)}
                        className="flex items-center gap-1.5 px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-extrabold rounded-lg transition-all cursor-pointer"
                        title="Xóa toàn bộ câu hỏi và ngữ liệu đang soạn"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                        <span>Xóa toàn bộ đề</span>
                      </button>
                    )}
              </div>

                  {/* Quick Add Buttons */}
                  <div className="flex items-center gap-1 flex-wrap">
                    <button
                      type="button"
                      onClick={() => handleAddQuestion('multiple')}
                      className="px-2 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 font-extrabold text-[11px] rounded-lg cursor-pointer"
                    >
                      + Trắc nghiệm
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddQuestion('truefalse')}
                      className="px-2 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-extrabold text-[11px] rounded-lg cursor-pointer"
                    >
                      + Đúng/Sai
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddQuestion('short')}
                      className="px-2 py-1 bg-purple-50 hover:bg-purple-100 text-purple-700 font-extrabold text-[11px] rounded-lg cursor-pointer"
                    >
                      + Điền số
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddQuestion('matching')}
                      className="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 font-extrabold text-[11px] rounded-lg border border-amber-200 cursor-pointer"
                    >
                      + Nối cặp
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddQuestion('cloze')}
                      className="px-2 py-1 bg-teal-50 hover:bg-teal-100 text-teal-800 font-extrabold text-[11px] rounded-lg border border-teal-200 cursor-pointer"
                    >
                      + Điền khuyết
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddQuestion('ordering')}
                      className="px-2 py-1 bg-cyan-50 hover:bg-cyan-100 text-cyan-800 font-extrabold text-[11px] rounded-lg border border-cyan-200 cursor-pointer"
                    >
                      + Sắp xếp
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddQuestion('essay')}
                      className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-extrabold text-[11px] rounded-lg cursor-pointer"
                    >
                      + Tự luận
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddQuestion('multiselect')}
                      className="px-2 py-1 bg-violet-50 hover:bg-violet-100 text-violet-700 font-extrabold text-[11px] rounded-lg border border-violet-200 cursor-pointer"
                    >
                      + Nhiều đáp án
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddQuestion('grouping')}
                      className="px-2 py-1 bg-orange-50 hover:bg-orange-100 text-orange-700 font-extrabold text-[11px] rounded-lg border border-orange-200 cursor-pointer"
                    >
                      + Phân loại
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddQuestion('error_identification')}
                      className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 font-extrabold text-[11px] rounded-lg border border-rose-200 cursor-pointer"
                    >
                      + Tìm lỗi sai
                    </button>
              </div>
            </div>

                {/* Search, Filter & Quick Selection Toolbar */}
                {questions.length > 0 && (
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs">
                    {/* Left: Search & Filter */}
                    <div className="flex items-center gap-2 flex-wrap flex-1">
                      <div className="relative flex-1 min-w-[180px] max-w-xs">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={filterQuery}
                          onChange={(e) => setFilterQuery(e.target.value)}
                          placeholder="Tìm kiếm nội dung..."
                          className="w-full pl-8 pr-2.5 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        {filterQuery && (
                          <button
                            type="button"
                            onClick={() => setFilterQuery('')}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                  </div>

                      <select
                        value={filterType}
                        onChange={(e) => setFilterType(e.target.value)}
                        className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-700 cursor-pointer"
                      >
                        <option value="all">Mọi dạng câu hỏi</option>
                        <option value="multiple">Trắc nghiệm</option>
                        <option value="truefalse">Đúng / Sai</option>
                        <option value="short">Điền số</option>
                        <option value="matching">Nối cặp</option>
                        <option value="cloze">Điền khuyết</option>
                        <option value="ordering">Sắp xếp</option>
                        <option value="essay">Tự luận</option>
                        <option value="multiselect">Nhiều đáp án</option>
                        <option value="grouping">Phân loại</option>
                        <option value="error_identification">Tìm lỗi sai</option>
                      </select>

                      <select
                        value={filterLevel}
                        onChange={(e) => setFilterLevel(e.target.value)}
                        className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-700 cursor-pointer"
                      >
                        <option value="all">Mọi mức độ nhận thức</option>
                        <option value="nhan_biet">Nhận biết</option>
                        <option value="thong_hieu">Thông hiểu</option>
                        <option value="van_dung">Vận dụng</option>
                        <option value="van_dung_cao">Vận dụng cao</option>
                      </select>
                </div>

                    {/* Right: Select & Collapse controls */}
                    <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                      <button
                        type="button"
                        onClick={handleToggleCollapseAll}
                        className="px-2.5 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold rounded-xl flex items-center gap-1 text-[11px] cursor-pointer"
                      >
                        {isAllCollapsed ? (
                          <>
                            <ChevronDown className="w-3.5 h-3.5 text-blue-600" />
                            <span>Mở rộng tất cả</span>
                          </>
                        ) : (
                          <>
                            <ChevronUp className="w-3.5 h-3.5 text-slate-500" />
                            <span>Thu gọn tất cả</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={selectedIndices.length === questions.length ? handleDeselectAll : handleSelectAll}
                        className="px-2.5 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold rounded-xl flex items-center gap-1.5 text-[11px] cursor-pointer"
                      >
                        {selectedIndices.length === questions.length ? (
                          <>
                            <CheckSquare className="w-3.5 h-3.5 text-blue-600" />
                            <span>Bỏ chọn tất cả</span>
                          </>
                        ) : (
                          <>
                            <Square className="w-3.5 h-3.5 text-slate-400" />
                            <span>Chọn tất cả ({questions.length})</span>
                          </>
                        )}
                      </button>

                      {selectedIndices.length > 0 && selectedIndices.length < questions.length && (
                        <button
                          type="button"
                          onClick={handleInvertSelect}
                          className="px-2 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-600 font-bold rounded-xl text-[11px] cursor-pointer"
                        >
                          Đảo chọn
                        </button>
                      )}
                </div>
              </div>
                )}

                {/* Batch Actions Bar (when at least 1 question is selected) */}
                {selectedIndices.length > 0 && (
                  <div className="p-3 bg-gradient-to-r from-blue-50 to-indigo-50 border-2 border-blue-400/80 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-sm animate-in fade-in slide-in-from-top-2">
                    <div className="flex items-center gap-2">
                      <span className="w-7 h-7 rounded-xl bg-blue-600 text-white font-black text-xs flex items-center justify-center shadow-xs">
                        {selectedIndices.length}
                      </span>
                      <span className="font-extrabold text-blue-950 text-xs">
                        Đang chọn {selectedIndices.length} câu hỏi
                      </span>
                      <button
                        type="button"
                        onClick={handleDeselectAll}
                        className="text-[11px] text-blue-600 hover:text-blue-800 font-bold underline ml-1 cursor-pointer"
                      >
                        Hủy chọn
                      </button>
                </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {/* Batch Cognitive Level */}
                      <select
                        onChange={(e) => {
                          if (e.target.value !== '') {
                            handleBatchSetCognitiveLevel(e.target.value === '__none__' ? '' : e.target.value);
                            e.target.value = '';
                          }
                        }}
                        defaultValue=""
                        className="px-2.5 py-1.5 bg-white border border-blue-300 text-blue-900 rounded-xl text-xs font-bold cursor-pointer hover:border-blue-500 shadow-xs"
                      >
                        <option value="" disabled>🎯 Gán mức độ nhận thức...</option>
                        <option value="nhan_biet">Nhận biết</option>
                        <option value="thong_hieu">Thông hiểu</option>
                        <option value="van_dung">Vận dụng</option>
                        <option value="van_dung_cao">Vận dụng cao</option>
                        <option value="__none__">Xóa gán mức độ</option>
                      </select>

                      {/* Batch Passage Assignment */}
                      <select
                        onChange={(e) => {
                          if (e.target.value !== '') {
                            handleBatchSetPassage(e.target.value === '__independent__' ? '' : e.target.value);
                            e.target.value = '';
                          }
                        }}
                        defaultValue=""
                        className="px-2.5 py-1.5 bg-white border border-indigo-300 text-indigo-900 rounded-xl text-xs font-bold cursor-pointer hover:border-indigo-500 shadow-xs"
                      >
                        <option value="" disabled>📖 Gán ngữ liệu...</option>
                        <option value="__independent__">Tách thành câu độc lập</option>
                        {passages.map((p) => (
                          <option key={p.id} value={p.id}>
                            Gán vào: {p.title || p.id}
                          </option>
                        ))}
                      </select>

                      {/* Batch Points */}
                      <select
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === '__distribute__') {
                            handleBatchDistributePoints(10.0);
                          } else if (val !== '') {
                            handleBatchSetPoints(Number(val));
                          }
                          e.target.value = '';
                        }}
                        defaultValue=""
                        className="px-2.5 py-1.5 bg-white border border-amber-300 text-amber-900 rounded-xl text-xs font-bold cursor-pointer hover:border-amber-500 shadow-xs"
                      >
                        <option value="" disabled>⚖️ Gán điểm số...</option>
                        <option value="0.25">0.25 điểm</option>
                        <option value="0.5">0.5 điểm</option>
                        <option value="1.0">1.0 điểm</option>
                        <option value="2.0">2.0 điểm</option>
                        <option value="__distribute__">Chia đều tổng 10.0 điểm</option>
                      </select>

                      {/* Batch Duplicate */}
                      <button
                        type="button"
                        onClick={handleBatchDuplicate}
                        className="flex items-center gap-1 px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-extrabold text-xs rounded-xl shadow-xs cursor-pointer"
                        title="Nhân bản các câu đang chọn"
                      >
                        <Copy className="w-3.5 h-3.5 text-blue-600" />
                        <span>Nhân bản ({selectedIndices.length})</span>
                      </button>

                      {/* Batch Delete */}
                      <button
                        type="button"
                        onClick={() => setShowBatchDeleteModal(true)}
                        className="flex items-center gap-1 px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs rounded-xl shadow-xs shadow-rose-600/20 cursor-pointer"
                        title="Xóa các câu đang chọn"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Xóa ({selectedIndices.length})</span>
                      </button>
                </div>
              </div>
                )}
          </div>

              {/* Question Cards */}
              <div className="space-y-4">
                {(() => {
                  const filteredQuestions = questions
                    .map((q, originalIdx) => ({ q, originalIdx }))
                    .filter(({ q }) => {
                      if (filterType !== 'all' && q.type !== filterType) return false;
                      if (filterLevel !== 'all' && (q.cognitiveLevel || '') !== filterLevel) return false;
                      if (filterQuery.trim()) {
                        const query = filterQuery.toLowerCase();
                        const matchQ = (q.question || '').toLowerCase().includes(query);
                        const matchExp = (q.explanation || '').toLowerCase().includes(query);
                        if (!matchQ && !matchExp) return false;
                      }
                      return true;
                    });

                  if (filteredQuestions.length === 0 && questions.length > 0) {
                    return (
                      <div className="p-8 text-center bg-white rounded-xl border border-slate-200/80 shadow-2xs space-y-3">
                        <p className="text-xs font-bold text-slate-600">
                          Không tìm thấy câu hỏi nào phù hợp với từ khóa hoặc bộ lọc đã chọn.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setFilterQuery('');
                            setFilterType('all');
                            setFilterLevel('all');
                          }}
                          className="px-3.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-extrabold rounded-xl transition-all cursor-pointer"
                        >
                          Xóa bộ lọc
                        </button>
                  </div>
                    );
                  }

                  return filteredQuestions.map(({ q, originalIdx }) => {
                    const idx = originalIdx;
                    const isSelected = selectedIndices.includes(idx);
                    const isCollapsed = Boolean(collapsedIndices[idx]);

                    return (
                      <div
                        key={idx}
                        id={`question-card-${idx}`}
                        className={`bg-white rounded-xl p-4 sm:p-5 border shadow-2xs space-y-3 transition-all ${
                          isSelected
                            ? 'border-blue-500 ring-2 ring-blue-400/80 bg-blue-50/10'
                            : q.passageId
                            ? 'border-indigo-200 ring-1 ring-indigo-100'
                            : 'border-slate-200/90'
                        }`}
                      >
                        {/* Header banner if question belongs to a passage */}
                        {q.passageId && (
                          <div className="flex items-center justify-between px-4 py-2 bg-indigo-50/90 border-b border-indigo-100 text-xs font-bold text-indigo-950 -mx-5 -mt-5 mb-3 rounded-t-3xl">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <BookOpen className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                              <span>
                                Thuộc ngữ liệu: <b>{passages.find((p) => p.id === q.passageId)?.title || q.passageId}</b>
                              </span>
                              <span className="text-[10px] text-indigo-600 bg-indigo-100 px-2 py-0.5 rounded-full font-semibold">
                                Hiển thị chung một trang cùng bài đọc
                              </span>
                        </div>
                            <button
                              type="button"
                              onClick={() => {
                                setQuestions((prev) => {
                                  const next = [...prev];
                                  next[idx] = { ...next[idx], passageId: undefined };
                                  return next;
                                });
                              }}
                              className="text-[10px] text-indigo-600 hover:text-rose-600 font-bold underline cursor-pointer"
                            >
                              Tách thành câu độc lập
                            </button>
                      </div>
                        )}

                        {/* Header of question card */}
                        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            {/* Checkbox select question */}
                            <button
                              type="button"
                              onClick={() => handleToggleSelectQuestion(idx)}
                              className="cursor-pointer text-slate-400 hover:text-blue-600 transition-colors"
                              title={isSelected ? 'Bỏ chọn câu này' : 'Chọn câu này'}
                            >
                              {isSelected ? (
                                <CheckSquare className="w-5 h-5 text-blue-600" />
                              ) : (
                                <Square className="w-5 h-5 text-slate-300 hover:text-slate-500" />
                              )}
                            </button>

                            <span className="w-6 h-6 rounded-lg bg-blue-600 text-white font-black text-xs flex items-center justify-center">
                              {idx + 1}
                            </span>
                            <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md text-[10px] font-extrabold uppercase">
                              {q.type === 'multiple'
                                ? 'Trắc nghiệm'
                                : q.type === 'truefalse'
                            ? 'Đúng / Sai'
                            : q.type === 'short'
                            ? 'Điền số'
                            : q.type === 'matching'
                            ? 'Nối cặp'
                            : q.type === 'cloze'
                            ? 'Điền khuyết'
                            : q.type === 'ordering'
                            ? 'Sắp xếp'
                            : q.type === 'multiselect'
                            ? 'Nhiều đáp án'
                            : q.type === 'grouping'
                            ? 'Phân loại nhóm'
                            : q.type === 'error_identification'
                            ? 'Tìm lỗi sai'
                            : 'Tự luận'}
                        </span>

                        {q.cognitiveLevel && (
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase border ${
                              q.cognitiveLevel === 'nhan_biet'
                                ? 'bg-blue-50 text-blue-700 border-blue-200'
                                : q.cognitiveLevel === 'thong_hieu'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : q.cognitiveLevel === 'van_dung'
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : 'bg-purple-50 text-purple-700 border-purple-200'
                            }`}
                          >
                            {q.cognitiveLevel === 'nhan_biet'
                              ? 'Nhận biết'
                              : q.cognitiveLevel === 'thong_hieu'
                              ? 'Thông hiểu'
                              : q.cognitiveLevel === 'van_dung'
                              ? 'Vận dụng'
                              : 'Vận dụng cao'}
                          </span>
                        )}

                        {/* Passage Picker: always available */}
                        <select
                          value={q.passageId || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === '__new__') {
                              setIsPassageModalOpen(true);
                              return;
                            }
                            setQuestions((prev) => {
                              const next = [...prev];
                              next[idx] = { ...next[idx], passageId: val || undefined };
                              return next;
                            });
                          }}
                          className={`px-2 py-1 text-[10px] font-extrabold rounded-lg border transition-all cursor-pointer ${
                            q.passageId
                              ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                              : 'bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-700'
                          }`}
                        >
                          <option value="">(Câu độc lập - Không dùng ngữ liệu)</option>
                          {passages.map((p) => (
                            <option key={p.id} value={p.id}>
                              📖 {p.title || p.id}
                            </option>
                          ))}
                          <option value="__new__">+ Quản lý / Tạo ngữ liệu mới...</option>
                        </select>

                        {/* Tùy chỉnh điểm của từng câu */}
                        <div className="flex items-center gap-1 bg-amber-50 border border-amber-200/90 px-2 py-0.5 rounded-lg text-xs font-bold text-amber-900 shadow-2xs">
                          <span className="text-[10px] text-amber-700 font-extrabold uppercase">Điểm:</span>
                          <input
                            type="number"
                            step="0.05"
                            min="0"
                            max="100"
                            value={q.points !== undefined ? q.points : 0.25}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value);
                              const safeVal = isNaN(val) ? 0 : Math.max(0, val);
                              setQuestions((prev) => {
                                const next = [...prev];
                                next[idx] = { ...next[idx], points: safeVal };
                                return next;
                              });
                            }}
                            className="w-12 text-center bg-white border border-amber-300 rounded text-xs font-black text-amber-950 py-0.5 focus:outline-none focus:ring-1 focus:ring-amber-500"
                          />
                          <span className="text-[10px] text-amber-600 font-bold">đ</span>
                    </div>
                  </div>

                      {/* Card manipulation buttons */}
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleMoveQuestion(idx, -1)}
                          disabled={idx === 0}
                          className="w-7 h-7 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveQuestion(idx, 1)}
                          disabled={idx === questions.length - 1}
                          className="w-7 h-7 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        {/* Essay Rubric button */}
                        {q.type === 'essay' && (
                          <button
                            type="button"
                            onClick={() => setRubricTargetIdx(idx)}
                            title="Tiêu chí chấm điểm (Rubric)"
                            className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-all ${
                              q.rubrics && q.rubrics.length > 0
                                ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                            }`}
                          >
                            <Award className="w-3.5 h-3.5 text-amber-600" />
                            <span>{q.rubrics && q.rubrics.length > 0 ? `Rubric (${q.rubrics.length})` : 'Rubric'}</span>
                          </button>
                        )}

                        {/* Save to question bank */}
                        <button
                          type="button"
                          onClick={() => handleSaveQuestionToBank(q)}
                          title="Lưu câu hỏi này vào ngân hàng câu hỏi dùng chung"
                          className="w-7 h-7 rounded-lg hover:bg-indigo-50 text-slate-400 hover:text-indigo-600 flex items-center justify-center cursor-pointer"
                        >
                          <Database className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDuplicateQuestion(idx)}
                          className="w-7 h-7 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveQuestion(idx)}
                          className="w-7 h-7 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleSingleCollapse(idx)}
                          className="w-7 h-7 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer ml-1"
                          title={isCollapsed ? 'Mở rộng chi tiết' : 'Thu gọn câu hỏi'}
                        >
                          {isCollapsed ? (
                            <ChevronDown className="w-4 h-4 text-blue-600" />
                          ) : (
                            <ChevronUp className="w-4 h-4" />
                          )}
                        </button>
                  </div>
                </div>

                    {isCollapsed ? (
                      <div
                        onClick={() => handleToggleSingleCollapse(idx)}
                        className="py-1.5 px-3 bg-slate-50/70 hover:bg-slate-100 rounded-2xl transition-all flex items-center justify-between gap-3 cursor-pointer border border-slate-100"
                      >
                        <p className="text-xs text-slate-700 font-medium truncate flex-1">
                          {q.question ? q.question.replace(/\n/g, ' ') : '(Chưa nhập nội dung câu hỏi)'}
                        </p>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="px-1.5 py-0.5 bg-amber-100 text-amber-900 border border-amber-200 rounded text-[10px] font-black">
                            {q.points !== undefined ? q.points : 0.25}đ
                          </span>
                          {q.explanation && (
                            <span className="text-[10px] text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200 font-bold">
                              💡 Có giải thích
                            </span>
                          )}
                          <span className="text-[11px] text-blue-600 font-extrabold">
                            Mở rộng ▼
                          </span>
                    </div>
                  </div>
                    ) : (
                      <>
                    {/* Question Content & Insertion Tools */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-bold text-slate-600">
                          Nội dung câu hỏi
                        </label>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setTableTargetIdx(idx)}
                            className="flex items-center gap-1 px-2 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-600 text-[10px] font-bold rounded-lg cursor-pointer"
                          >
                            <TableIcon className="w-3 h-3 text-blue-600" />
                            <span>Bảng</span>
                          </button>
                    </div>
                  </div>

                      <InlineMathMarkdownEditor
                        rows={3}
                        isTextarea={true}
                        value={q.question}
                        onChange={(val) => {
                          setQuestions((prev) => {
                            const next = [...prev];
                            next[idx] = { ...next[idx], question: val };
                            return next;
                          });
                        }}
                        placeholder="Nội dung câu hỏi, công thức KaTeX ($...$)..."
                      />
                </div>

                    {/* Media attachments */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-xs">
                      {/* Image */}
                      <div>
                        <input
                          type="text"
                          value={q.imageUrl || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setQuestions((prev) => {
                              const next = [...prev];
                              next[idx] = { ...next[idx], imageUrl: val };
                              return next;
                            });
                          }}
                          placeholder="Link ảnh (https://...)"
                          className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-800"
                        />
                  </div>

                      {/* Audio + Limit */}
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          value={q.audioUrl || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setQuestions((prev) => {
                              const next = [...prev];
                              next[idx] = { ...next[idx], audioUrl: val };
                              return next;
                            });
                          }}
                          placeholder="Link âm thanh (.mp3)"
                          className="flex-1 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-800"
                        />
                        <input
                          type="number"
                          min={0}
                          max={10}
                          value={q.maxAudioPlays ?? 0}
                          onChange={(e) => {
                            const val = parseInt(e.target.value) || 0;
                            setQuestions((prev) => {
                              const next = [...prev];
                              next[idx] = { ...next[idx], maxAudioPlays: val };
                              return next;
                            });
                          }}
                          title="Số lần nghe tối đa (0 = Không giới hạn)"
                          placeholder="Lần"
                          className="w-12 px-1 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-[11px] font-bold text-center"
                        />
                  </div>

                      {/* Video */}
                      <div>
                        <input
                          type="text"
                          value={q.videoUrl || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setQuestions((prev) => {
                              const next = [...prev];
                              next[idx] = { ...next[idx], videoUrl: val };
                              return next;
                            });
                          }}
                          placeholder="Link video (YouTube/MP4)"
                          className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-800"
                        />
                  </div>
                </div>

                    {/* Question Options / Details based on type */}
                    {q.type === 'multiple' && (
                      <div className="space-y-2 pt-1">
                        <span className="text-[11px] font-bold text-slate-500 block">
                          Các phương án lựa chọn (Click radio để chọn đáp án đúng):
                        </span>
                        {(q.options || ['', '', '', '']).map((opt, oIdx) => {
                          const letter = ['A', 'B', 'C', 'D'][oIdx] || `${oIdx + 1}`;
                          return (
                            <div key={oIdx} className="flex items-center gap-2">
                              <input
                                type="radio"
                                name={`correct_${idx}`}
                                checked={q.correct === oIdx}
                                onChange={() => {
                                  setQuestions((prev) => {
                                    const next = [...prev];
                                    next[idx] = { ...next[idx], correct: oIdx };
                                    return next;
                                  });
                                }}
                                className="w-4 h-4 text-blue-600 focus:ring-blue-500 cursor-pointer"
                              />
                              <span className="w-5 font-black text-xs text-slate-600">
                                {letter}.
                              </span>
                              <div className="flex-1 min-w-0">
                                <InlineMathMarkdownEditor
                                  value={opt}
                                  onChange={(val) => {
                                    setQuestions((prev) => {
                                      const next = [...prev];
                                      const curOpts = [...((next[idx] as any).options || [])];
                                      curOpts[oIdx] = val;
                                      next[idx] = { ...next[idx], options: curOpts };
                                      return next;
                                    });
                                  }}
                                  isTextarea={false}
                                  placeholder={`Nội dung lựa chọn ${letter}...`}
                                  containerClassName="border-0 bg-transparent p-0"
                                />
                              </div>
                        </div>
                          );
                        })}
                  </div>
                    )}

                    {q.type === 'truefalse' && (
                      <div className="space-y-2 pt-1">
                        <span className="text-[11px] font-bold text-slate-500 block">
                          4 mệnh đề con a, b, c, d (Bật/tắt Đúng - Sai):
                        </span>
                        {(q.options || ['', '', '', '']).map((stmt, sIdx) => {
                          const letter = ['a', 'b', 'c', 'd'][sIdx] || `${sIdx + 1}`;
                          const isTrue = (q as any).correctAnswers?.[sIdx] === true;
                          return (
                            <div key={sIdx} className="flex items-center gap-2">
                              <span className="w-5 font-extrabold text-xs text-indigo-600 uppercase">
                                {letter})
                              </span>
                              <input
                                type="text"
                                value={stmt}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setQuestions((prev) => {
                                    const next = [...prev];
                                    const curOpts = [...((next[idx] as any).options || [])];
                                    curOpts[sIdx] = val;
                                    next[idx] = { ...next[idx], options: curOpts };
                                    return next;
                                  });
                                }}
                                placeholder={`Nội dung mệnh đề ${letter}...`}
                                className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  setQuestions((prev) => {
                                    const next = [...prev];
                                    const curAnswers = [
                                      ...((next[idx] as any).correctAnswers || [
                                        true,
                                        false,
                                        false,
                                        false,
                                      ]),
                                    ];
                                    curAnswers[sIdx] = !curAnswers[sIdx];
                                    next[idx] = { ...next[idx], correctAnswers: curAnswers };
                                    return next;
                                  });
                                }}
                                className={`px-2.5 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${
                                  isTrue
                                    ? 'bg-emerald-600 text-white shadow-sm'
                                    : 'bg-rose-600 text-white shadow-sm'
                                }`}
                              >
                                {isTrue ? 'Đúng' : 'Sai'}
                              </button>
                        </div>
                          );
                        })}
                  </div>
                    )}

                    {q.type === 'short' && (
                      <div className="pt-1 flex items-center gap-2">
                        <span className="text-[11px] font-bold text-slate-600">
                          Đáp án chuẩn (số thập phân):
                        </span>
                        <input
                          type="text"
                          value={(q as any).correct || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setQuestions((prev) => {
                              const next = [...prev];
                              next[idx] = { ...next[idx], correct: val };
                              return next;
                            });
                          }}
                          placeholder="VD: 3.14 hoặc 3,14"
                          className="w-36 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 text-center"
                        />
                  </div>
                    )}

                    {q.type === 'matching' && (
                      <div className="space-y-2 pt-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-slate-500">
                            Các cặp nối tương ứng (Cột A - Cột B):
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setQuestions((prev) => {
                                const next = [...prev];
                                const curPairs = [...((next[idx] as any).pairs || [])];
                                curPairs.push({
                                  id: `${curPairs.length + 1}`,
                                  left: `Khái niệm ${curPairs.length + 1}`,
                                  right: `Nội dung ${curPairs.length + 1}`,
                                });
                                next[idx] = { ...next[idx], pairs: curPairs } as any;
                                return next;
                              });
                            }}
                            className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
                          >
                            + Thêm cặp nối
                          </button>
                    </div>

                        {((q as any).pairs || []).map((pair: any, pIdx: number) => (
                          <div key={pIdx} className="flex items-center gap-2">
                            <span className="w-5 font-extrabold text-xs text-amber-600">
                              {pIdx + 1}.
                            </span>
                            <input
                              type="text"
                              value={pair.left || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                setQuestions((prev) => {
                                  const next = [...prev];
                                  const curPairs = [...((next[idx] as any).pairs || [])];
                                  curPairs[pIdx] = { ...curPairs[pIdx], left: val };
                                  next[idx] = { ...next[idx], pairs: curPairs } as any;
                                  return next;
                                });
                              }}
                              placeholder="Nội dung Cột A..."
                              className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800"
                            />
                            <span className="text-slate-400 font-bold">⇄</span>
                            <input
                              type="text"
                              value={pair.right || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                setQuestions((prev) => {
                                  const next = [...prev];
                                  const curPairs = [...((next[idx] as any).pairs || [])];
                                  curPairs[pIdx] = { ...curPairs[pIdx], right: val };
                                  next[idx] = { ...next[idx], pairs: curPairs } as any;
                                  return next;
                                });
                              }}
                              placeholder="Nội dung Cột B tương ứng..."
                              className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                setQuestions((prev) => {
                                  const next = [...prev];
                                  const curPairs = ((next[idx] as any).pairs || []).filter(
                                    (_: any, i: number) => i !== pIdx
                                  );
                                  next[idx] = { ...next[idx], pairs: curPairs } as any;
                                  return next;
                                });
                              }}
                              className="w-7 h-7 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                      </div>
                        ))}
                  </div>
                    )}

                    {q.type === 'cloze' && (
                      <div className="space-y-2 pt-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-slate-500">
                            Danh sách vị trí điền khuyết (dùng [1], [2] trong đề bài):
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setQuestions((prev) => {
                                const next = [...prev];
                                const curBlanks = [...((next[idx] as any).blanks || [])];
                                curBlanks.push({
                                  id: `${curBlanks.length + 1}`,
                                  options: [],
                                  correct: '',
                                });
                                next[idx] = { ...next[idx], blanks: curBlanks } as any;
                                return next;
                              });
                            }}
                            className="text-[11px] font-bold text-teal-600 hover:underline cursor-pointer"
                          >
                            + Thêm vị trí điền khuyết
                          </button>
                    </div>

                        {((q as any).blanks || []).map((blank: any, bIdx: number) => (
                          <div
                            key={bIdx}
                            className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-black text-teal-700">
                                Chỗ trống [{blank.id || bIdx + 1}]:
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setQuestions((prev) => {
                                    const next = [...prev];
                                    const curBlanks = ((next[idx] as any).blanks || []).filter(
                                      (_: any, i: number) => i !== bIdx
                                    );
                                    next[idx] = { ...next[idx], blanks: curBlanks } as any;
                                    return next;
                                  });
                                }}
                                className="w-6 h-6 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                        </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <div>
                                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                  Đáp án chuẩn đúng
                                </label>
                                <input
                                  type="text"
                                  value={blank.correct || ''}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setQuestions((prev) => {
                                      const next = [...prev];
                                      const curBlanks = [...((next[idx] as any).blanks || [])];
                                      curBlanks[bIdx] = { ...curBlanks[bIdx], correct: val };
                                      next[idx] = { ...next[idx], blanks: curBlanks } as any;
                                      return next;
                                    });
                                  }}
                                  placeholder="Đáp án đúng..."
                                  className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-800"
                                />
                          </div>

                              <div>
                                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                  Danh sách lựa chọn gợi ý (phân cách bởi dấu phẩy, để trống nếu nhập tự do)
                                </label>
                                <input
                                  type="text"
                                  value={Array.isArray(blank.options) ? blank.options.join(', ') : ''}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    const opts = val
                                      .split(',')
                                      .map((s) => s.trim())
                                      .filter(Boolean);
                                    setQuestions((prev) => {
                                      const next = [...prev];
                                      const curBlanks = [...((next[idx] as any).blanks || [])];
                                      curBlanks[bIdx] = { ...curBlanks[bIdx], options: opts };
                                      next[idx] = { ...next[idx], blanks: curBlanks } as any;
                                      return next;
                                    });
                                  }}
                                  placeholder="VD: CO2, O2, H2O..."
                                  className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800"
                                />
                          </div>
                        </div>
                      </div>
                        ))}
                  </div>
                    )}

                    {q.type === 'ordering' && (
                      <div className="space-y-2 pt-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-slate-500">
                            Các bước cần sắp xếp (theo đúng thứ tự chuẩn từ trên xuống dưới):
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setQuestions((prev) => {
                                const next = [...prev];
                                const curItems = [...((next[idx] as any).items || [])];
                                curItems.push({
                                  id: `step_${curItems.length + 1}`,
                                  text: `Bước ${curItems.length + 1}`,
                                });
                                next[idx] = { ...next[idx], items: curItems } as any;
                                return next;
                              });
                            }}
                            className="text-[11px] font-bold text-cyan-600 hover:underline cursor-pointer"
                          >
                            + Thêm bước
                          </button>
                    </div>

                        {((q as any).items || []).map((item: any, iIdx: number) => (
                          <div key={iIdx} className="flex items-center gap-2">
                            <span className="w-6 font-extrabold text-xs text-cyan-700">
                              {iIdx + 1}.
                            </span>
                            <input
                              type="text"
                              value={item.text || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                setQuestions((prev) => {
                                  const next = [...prev];
                                  const curItems = [...((next[idx] as any).items || [])];
                                  curItems[iIdx] = { ...curItems[iIdx], text: val };
                                  next[idx] = { ...next[idx], items: curItems } as any;
                                  return next;
                                });
                              }}
                              placeholder={`Nội dung bước ${iIdx + 1}...`}
                              className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800"
                            />
                            <button
                              type="button"
                              disabled={iIdx === 0}
                              onClick={() => {
                                setQuestions((prev) => {
                                  const next = [...prev];
                                  const curItems = [...((next[idx] as any).items || [])];
                                  const temp = curItems[iIdx - 1];
                                  curItems[iIdx - 1] = curItems[iIdx];
                                  curItems[iIdx] = temp;
                                  next[idx] = { ...next[idx], items: curItems } as any;
                                  return next;
                                });
                              }}
                              className="w-7 h-7 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={iIdx === ((q as any).items || []).length - 1}
                              onClick={() => {
                                setQuestions((prev) => {
                                  const next = [...prev];
                                  const curItems = [...((next[idx] as any).items || [])];
                                  const temp = curItems[iIdx + 1];
                                  curItems[iIdx + 1] = curItems[iIdx];
                                  curItems[iIdx] = temp;
                                  next[idx] = { ...next[idx], items: curItems } as any;
                                  return next;
                                });
                              }}
                              className="w-7 h-7 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setQuestions((prev) => {
                                  const next = [...prev];
                                  const curItems = ((next[idx] as any).items || []).filter(
                                    (_: any, i: number) => i !== iIdx
                                  );
                                  next[idx] = { ...next[idx], items: curItems } as any;
                                  return next;
                                });
                              }}
                              className="w-7 h-7 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                      </div>
                        ))}
                  </div>
                    )}

                    {q.type === 'essay' && (
                      <div className="pt-1 space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="block text-[11px] font-bold text-slate-600">
                            Hướng dẫn chấm / Lời giải mẫu
                          </label>
                          <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={(q as any).allowAttachments ?? true}
                              onChange={(e) => {
                                const val = e.target.checked;
                                setQuestions((prev) => {
                                  const next = [...prev];
                                  next[idx] = { ...next[idx], allowAttachments: val } as any;
                                  return next;
                                });
                              }}
                              className="rounded text-blue-600 focus:ring-blue-500 w-3.5 h-3.5"
                            />
                            <span>Cho phép nộp ảnh bài viết tay</span>
                          </label>
                    </div>
                        <textarea
                          rows={2}
                          value={(q as any).correct || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setQuestions((prev) => {
                              const next = [...prev];
                              next[idx] = { ...next[idx], correct: val };
                              return next;
                            });
                          }}
                          placeholder="Hướng dẫn chấm chi tiết..."
                          className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800"
                        />
                  </div>
                    )}

                    {q.type === 'multiselect' && (
                      <div className="space-y-2 pt-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-slate-500">
                            Các lựa chọn (tích chọn các đáp án ĐÚNG):
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setQuestions((prev) => {
                                const next = [...prev];
                                const curOpts = [...((next[idx] as any).options || [])];
                                curOpts.push(`Phương án ${String.fromCharCode(65 + curOpts.length)}`);
                                next[idx] = { ...next[idx], options: curOpts } as any;
                                return next;
                              });
                            }}
                            className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
                          >
                            + Thêm lựa chọn
                          </button>
                    </div>

                        {((q as any).options || []).map((opt: string, oIdx: number) => {
                          const curCorrect: number[] = Array.isArray((q as any).correct)
                            ? (q as any).correct
                            : [];
                          const isCorrect = curCorrect.includes(oIdx);

                          return (
                            <div key={oIdx} className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setQuestions((prev) => {
                                    const next = [...prev];
                                    const nextCorrect = isCorrect
                                      ? curCorrect.filter((c) => c !== oIdx)
                                      : [...curCorrect, oIdx].sort((a, b) => a - b);
                                    next[idx] = { ...next[idx], correct: nextCorrect } as any;
                                    return next;
                                  });
                                }}
                                className={`w-6 h-6 rounded-lg text-xs font-black flex items-center justify-center transition-all cursor-pointer ${
                                  isCorrect
                                    ? 'bg-emerald-600 text-white shadow-sm'
                                    : 'bg-slate-100 text-slate-400 hover:bg-slate-200'
                                }`}
                                title={isCorrect ? 'Đáp án đúng' : 'Nhấn để chọn là đáp án đúng'}
                              >
                                {String.fromCharCode(65 + oIdx)}
                              </button>
                              <input
                                type="text"
                                value={opt}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setQuestions((prev) => {
                                    const next = [...prev];
                                    const curOpts = [...((next[idx] as any).options || [])];
                                    curOpts[oIdx] = val;
                                    next[idx] = { ...next[idx], options: curOpts } as any;
                                    return next;
                                  });
                                }}
                                placeholder={`Phương án ${String.fromCharCode(65 + oIdx)}...`}
                                className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800"
                              />
                              {((q as any).options || []).length > 2 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setQuestions((prev) => {
                                      const next = [...prev];
                                      const curOpts = ((next[idx] as any).options || []).filter(
                                        (_: any, i: number) => i !== oIdx
                                      );
                                      const nextCorrect = curCorrect
                                        .filter((c) => c !== oIdx)
                                        .map((c) => (c > oIdx ? c - 1 : c));
                                      next[idx] = {
                                        ...next[idx],
                                        options: curOpts,
                                        correct: nextCorrect,
                                      } as any;
                                      return next;
                                    });
                                  }}
                                  className="w-7 h-7 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                        </div>
                          );
                        })}
                  </div>
                    )}

                    {q.type === 'grouping' && (
                      <div className="space-y-3 pt-1">
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-[11px] font-bold text-slate-500">
                              Các nhóm phân loại:
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setQuestions((prev) => {
                                  const next = [...prev];
                                  const curCats = [...((next[idx] as any).categories || [])];
                                  curCats.push({
                                    id: `cat_${curCats.length + 1}`,
                                    name: `Nhóm ${curCats.length + 1}`,
                                  });
                                  next[idx] = { ...next[idx], categories: curCats } as any;
                                  return next;
                                });
                              }}
                              className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
                            >
                              + Thêm nhóm
                            </button>
                      </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {((q as any).categories || []).map((cat: any, cIdx: number) => (
                              <div key={cat.id || cIdx} className="flex items-center gap-1.5">
                                <span className="w-5 font-bold text-xs text-orange-600">
                                  N{cIdx + 1}:
                                </span>
                                <input
                                  type="text"
                                  value={cat.name || ''}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setQuestions((prev) => {
                                      const next = [...prev];
                                      const curCats = [...((next[idx] as any).categories || [])];
                                      curCats[cIdx] = { ...curCats[cIdx], name: val };
                                      next[idx] = { ...next[idx], categories: curCats } as any;
                                      return next;
                                    });
                                  }}
                                  placeholder="Tên nhóm..."
                                  className="flex-1 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-800"
                                />
                          </div>
                            ))}
                      </div>
                    </div>

                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-[11px] font-bold text-slate-500">
                              Các thẻ phần tử cần phân loại:
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setQuestions((prev) => {
                                  const next = [...prev];
                                  const curItems = [...((next[idx] as any).items || [])];
                                  const cats = (next[idx] as any).categories || [];
                                  curItems.push({
                                    id: `item_${curItems.length + 1}`,
                                    text: `Mục ${curItems.length + 1}`,
                                    categoryId: cats[0]?.id || '',
                                  });
                                  next[idx] = { ...next[idx], items: curItems } as any;
                                  return next;
                                });
                              }}
                              className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
                            >
                              + Thêm thẻ
                            </button>
                      </div>
                          <div className="space-y-1.5">
                            {((q as any).items || []).map((item: any, iIdx: number) => (
                              <div key={item.id || iIdx} className="flex items-center gap-2">
                                <span className="w-5 font-bold text-xs text-slate-500">
                                  {iIdx + 1}.
                                </span>
                                <input
                                  type="text"
                                  value={item.text || ''}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setQuestions((prev) => {
                                      const next = [...prev];
                                      const curItems = [...((next[idx] as any).items || [])];
                                      curItems[iIdx] = { ...curItems[iIdx], text: val };
                                      next[idx] = { ...next[idx], items: curItems } as any;
                                      return next;
                                    });
                                  }}
                                  placeholder="Nội dung thẻ..."
                                  className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800"
                                />
                                <span className="text-[10px] font-bold text-slate-500">Thuộc:</span>
                                <select
                                  value={item.categoryId || ''}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setQuestions((prev) => {
                                      const next = [...prev];
                                      const curItems = [...((next[idx] as any).items || [])];
                                      curItems[iIdx] = { ...curItems[iIdx], categoryId: val };
                                      next[idx] = { ...next[idx], items: curItems } as any;
                                      return next;
                                    });
                                  }}
                                  className="px-2 py-1 bg-white border border-slate-200 rounded-lg text-xs font-bold text-orange-700"
                                >
                                  {((q as any).categories || []).map((cat: any) => (
                                    <option key={cat.id} value={cat.id}>
                                      {cat.name}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setQuestions((prev) => {
                                      const next = [...prev];
                                      const curItems = ((next[idx] as any).items || []).filter(
                                        (_: any, i: number) => i !== iIdx
                                      );
                                      next[idx] = { ...next[idx], items: curItems } as any;
                                      return next;
                                    });
                                  }}
                                  className="w-7 h-7 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                          </div>
                            ))}
                      </div>
                    </div>
                  </div>
                    )}

                    {q.type === 'error_identification' && (
                      <div className="space-y-2 pt-1">
                        <span className="text-[11px] font-bold text-slate-500 block">
                          Các vị trí gạch chân (chọn vị trí BỊ SAI và nhập từ sửa đúng):
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {((q as any).underlines || []).map((und: any, uIdx: number) => (
                            <div
                              key={uIdx}
                              className={`p-2 rounded-xl border flex items-center gap-2 ${
                                und.isError
                                  ? 'bg-rose-50/70 border-rose-300'
                                  : 'bg-slate-50 border-slate-200'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setQuestions((prev) => {
                                    const next = [...prev];
                                    const curUnds = (
                                      (next[idx] as any).underlines || []
                                    ).map((u: any, i: number) => ({
                                      ...u,
                                      isError: i === uIdx,
                                    }));
                                    next[idx] = { ...next[idx], underlines: curUnds } as any;
                                    return next;
                                  });
                                }}
                                className={`w-6 h-6 rounded-lg text-xs font-black flex items-center justify-center transition-all cursor-pointer ${
                                  und.isError
                                    ? 'bg-rose-600 text-white shadow-sm'
                                    : 'bg-white text-slate-600 border border-slate-300'
                                }`}
                                title={und.isError ? 'Vị trí lỗi sai' : 'Đánh dấu là vị trí sai'}
                              >
                                {und.id || ['A', 'B', 'C', 'D'][uIdx]}
                              </button>
                              <input
                                type="text"
                                value={und.text || ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setQuestions((prev) => {
                                    const next = [...prev];
                                    const curUnds = [...((next[idx] as any).underlines || [])];
                                    curUnds[uIdx] = { ...curUnds[uIdx], text: val };
                                    next[idx] = { ...next[idx], underlines: curUnds } as any;
                                    return next;
                                  });
                                }}
                                placeholder="Từ / cụm từ gạch chân..."
                                className="flex-1 px-2 py-1 bg-white border border-slate-200 rounded-lg text-xs text-slate-800"
                              />
                        </div>
                          ))}
                    </div>

                        <div className="flex items-center gap-2 pt-1">
                          <span className="text-[11px] font-bold text-rose-700">
                            Từ / cụm từ sửa lại cho đúng:
                          </span>
                          <input
                            type="text"
                            value={(q as any).correctCorrection || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setQuestions((prev) => {
                                const next = [...prev];
                                next[idx] = { ...next[idx], correctCorrection: val } as any;
                                return next;
                              });
                            }}
                            placeholder="Nhập từ hoặc cách sửa đúng..."
                            className="flex-1 px-3 py-1.5 bg-rose-50/50 border border-rose-200 rounded-xl text-xs font-bold text-rose-900"
                          />
                    </div>
                  </div>
                    )}

                    {/* Ô Giải thích chi tiết cho từng câu hỏi */}
                    <div className="pt-3 border-t border-slate-100 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-extrabold text-slate-700 flex items-center gap-1.5">
                          <HelpCircle className="w-3.5 h-3.5 text-blue-600" />
                          <span>Lời giải thích / Hướng dẫn giải chi tiết</span>
                        </label>
                        <span className="text-[10px] text-slate-400 font-medium">
                          Hỗ trợ KaTeX $...$ (dùng nháy đơn '...', không dùng ngoặc kép ")
                        </span>
                  </div>
                      <InlineMathMarkdownEditor
                        rows={2}
                        isTextarea={true}
                        value={q.explanation || ''}
                        onChange={(val) => {
                          setQuestions((prev) => {
                            const next = [...prev];
                            next[idx] = { ...next[idx], explanation: val };
                            return next;
                          });
                        }}
                        placeholder="Nhập lời giải thích chi tiết, đáp án mẫu hoặc lưu ý sư phạm cho học sinh xem sau khi làm bài..."
                      />
                </div>
                      </>
                    )}
              </div>
                );
              });
            })()}
      </div>
                </>
              )}
            </div>
          )}
    </div>

        {/* RIGHT COLUMN: Live Interactive Exam Preview (Only when showLivePreview is enabled) */}
        {showLivePreview && (
          <div className="sticky top-4">
            <div className="flex items-center justify-between pb-2 px-1">
              <span className="text-xs font-extrabold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-blue-600" />
                <span>Xem trực quan thời gian thực</span>
              </span>
              <span className="text-[10px] text-slate-400 font-bold">
                Hiển thị đúng như học sinh nhìn thấy khi làm bài
              </span>
            </div>

            <div className="max-h-[82vh] overflow-y-auto p-1 custom-scrollbar">
              <ExamLivePreview
                title={pubTitle}
                grade={pubClass}
                subject={pubSubject}
                examType={examType}
                author={metaAuthor}
                matrixDuration={matrixDuration}
                fullDuration={fullDuration}
                structure={structure}
                passages={passages}
                questions={questions}
              />
            </div>
          </div>
        )}
  </div>

      {/* Table Generator Modal */}
      <TableModal
        isOpen={tableTargetIdx !== null}
        onClose={() => setTableTargetIdx(null)}
        onInsertTable={handleInsertTableInQuestion}
      />

      {/* Shared Passage Manager Modal */}
      <PassageManagerModal
        isOpen={isPassageModalOpen}
        onClose={() => setIsPassageModalOpen(false)}
        passages={passages}
        questions={questions}
        onSavePassages={(newPassages, updatedQuestions) => {
          setPassages(newPassages);
          if (updatedQuestions) setQuestions(updatedQuestions);
          onToast(`Đã lưu ${newPassages.length} ngữ liệu chung thành công.`);
        }}
      />

      {/* Question Bank Modal */}
      <QuestionBankModal
        isOpen={isQuestionBankOpen}
        onClose={() => setIsQuestionBankOpen(false)}
        currentSubject={pubSubject}
        currentGrade={pubClass}
        onAddQuestionToExam={(q) => {
          setQuestions((prev) => [...prev, q]);
          onToast('Đã thêm 1 câu hỏi từ ngân hàng vào đề thi!');
        }}
        onToast={onToast}
      />

      {/* Load Exam Modal */}
      <LoadExamModal
        isOpen={isLoadExamOpen}
        onClose={() => setIsLoadExamOpen(false)}
        quizzes={quizzes}
        onSelectQuiz={async (selectedId) => {
          if (onLoadToEditor) {
            await onLoadToEditor(selectedId);
          } else {
            onToast(`Đã chọn mã đề: ${selectedId}`);
          }
        }}
        onUploadJson={handleApplyJsonPayload}
      />

      {/* Exam Analytics / Bell Curve Modal */}
      <ExamAnalyticsModal
        isOpen={isAnalyticsOpen}
        onClose={() => setIsAnalyticsOpen(false)}
        examId={pubId}
        examTitle={pubTitle}
        questions={questions}
      />

      {/* Essay Rubric Modal */}
      {rubricTargetIdx !== null && (
        <RubricModal
          isOpen={true}
          onClose={() => setRubricTargetIdx(null)}
          questionNumber={rubricTargetIdx + 1}
          questionPoints={Number(questions[rubricTargetIdx]?.points || structPoints.essay || 2.0)}
          rubrics={questions[rubricTargetIdx]?.rubrics}
          onSaveRubrics={(newRubrics) => {
            setQuestions((prev) => {
              const next = [...prev];
              next[rubricTargetIdx] = {
                ...next[rubricTargetIdx],
                rubrics: newRubrics,
              };
              return next;
            });
            onToast('Đã cập nhật tiêu chí chấm Rubric cho câu hỏi!');
          }}
        />
      )}
      {/* Clear All Exam & Browser Cache Confirmation Modal */}
      {(showClearAllModal || isClearExamModalOpen) && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl p-6 shadow-xl border border-slate-100 animate-in fade-in zoom-in-95 duration-150 space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-11 h-11 rounded-2xl bg-rose-50 flex items-center justify-center shrink-0">
                <Trash2 className="w-6 h-6 text-rose-600" />
          </div>
              <div>
                <h3 className="text-base font-black text-slate-900">Xóa Toàn Bộ Đề &amp; Dọn Sạch Cache</h3>
                <p className="text-[11px] text-slate-500 font-medium">Hành động này không thể hoàn tác</p>
          </div>
        </div>

            <div className="p-3.5 bg-rose-50/70 border border-rose-200/80 rounded-2xl text-xs text-rose-900 space-y-1.5 leading-relaxed">
              <p className="font-extrabold text-xs">Hệ thống sẽ thực hiện xóa sạch:</p>
              <ul className="list-disc list-inside space-y-1 text-[11px] text-rose-800 font-medium">
                <li>Toàn bộ <b>{questions.length} câu hỏi</b> đang soạn</li>
                <li>Toàn bộ <b>{passages.length} bài đọc hiểu / ngữ liệu</b></li>
                <li>Tiêu đề, mô tả, thẻ phân loại đề thi</li>
                <li>Toàn bộ bản nháp lưu tự động (cache) trong trình duyệt (localStorage &amp; sessionStorage)</li>
              </ul>
        </div>

            <div className="flex items-center gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setShowClearAllModal(false);
                  setIsClearExamModalOpen(false);
                }}
                className="flex-1 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs rounded-xl transition-all cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleClearExamAndCache}
                className="flex-1 px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs rounded-xl shadow-md shadow-rose-600/20 transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Xác nhận xóa sạch</span>
              </button>
        </div>
      </div>
    </div>
      )}

      {/* Batch Delete Confirmation Modal */}
      {showBatchDeleteModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-xl border border-slate-100 text-center animate-in fade-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-500 mx-auto flex items-center justify-center mb-3">
              <Trash2 className="w-6 h-6" />
        </div>
            <h3 className="text-base font-black text-slate-900 mb-2">Xóa {selectedIndices.length} câu hỏi đã chọn?</h3>
            <p className="text-xs text-slate-500 mb-4 leading-relaxed">
              Bạn có chắc chắn muốn xóa <b>{selectedIndices.length}</b> câu hỏi đang được chọn khỏi đề thi không?
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowBatchDeleteModal(false)}
                className="flex-1 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs rounded-xl transition-all cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleBatchDelete}
                className="flex-1 px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs rounded-xl shadow-md shadow-rose-600/20 transition-all cursor-pointer"
              >
                Xác nhận xóa
              </button>
        </div>
      </div>
    </div>
      )}

      {/* Proctoring Configuration Modal */}
      {isProctoringModalOpen && (
        <ProctoringConfigModal
          isOpen={isProctoringModalOpen}
          onClose={() => setIsProctoringModalOpen(false)}
          config={
            proctoring || {
              enabled: false,
              appliedModes: 'exam_only',
              requireLogin: true,
              requireCamera: true,
              recordAudio: true,
              recordScreenLog: true,
              randomSnapshots: true,
            }
          }
          onChange={(newConf) => {
            if (setProctoring) {
              setProctoring(newConf);
            }
          }}
        />
      )}

      {/* Modal tìm kiếm & chọn bài học liên kết từ /learn */}
      <LessonPickerModal
        isOpen={isLessonPickerOpen}
        onClose={() => setIsLessonPickerOpen(false)}
        currentLinkedLessonId={linkedLessonId}
        onSelectLesson={(lesson) => {
          if (setLinkedLessonId) setLinkedLessonId(lesson.lessonId);
          if (setLinkedLessonTitle) setLinkedLessonTitle(lesson.title);
          onToast?.(`Đã liên kết với bài học #${lesson.lessonId}: ${lesson.title}`);
        }}
      />

      {/* Modal Quản lý Nhiều Mã Đề (101, 102...) */}
      <ExamVariantModal
        isOpen={isVariantModalOpen}
        onClose={() => setIsVariantModalOpen(false)}
        variants={examVariants || []}
        onUpdateVariants={(newVariants) => {
          if (setExamVariants) setExamVariants(newVariants);
        }}
        variantShuffleMode={variantShuffleMode}
        onUpdateShuffleMode={(mode) => {
          if (setVariantShuffleMode) setVariantShuffleMode(mode);
        }}
        baseQuestions={questions}
        baseDocumentUrl={attachedDocument?.fileUrl}
        onToast={onToast}
      />
    </div>
  );
};
