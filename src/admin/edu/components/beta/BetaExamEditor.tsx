import React, { useRef, useState } from 'react';
import {
  Plus,
  Sparkles,
  Printer,
  FileText,
  Upload,
  Trash2,
  Image as ImageIcon,
  Volume2,
  Film,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { LCFloatingModal } from '../../../../components/LCFloatingModal';
import { printElementInIframe } from '../../../../utils/printDocument';
import { uploadFileToImgBB, uploadImageToImgBB } from '../../../../services/storageService';
import { DocumentViewer } from '../../../../learn/components/DocumentViewer';
import { BetaRibbonBar, type BetaViewMode } from './BetaRibbonBar';
import { BetaQuestionRail } from './BetaQuestionRail';
import {
  BetaQuestionEditor,
  ALL_BETA_QUESTION_TYPES,
  createCanonicalQuestion,
} from './BetaQuestionEditor';
import { ExamLivePreview } from '../ExamLivePreview';
import { JsonCodeEditor } from '../JsonCodeEditor';
import { LatexRenderer } from '../LatexRenderer';
import { QuickAnswerSheetBuilder } from '../QuickAnswerSheetBuilder';
import { TableModal } from '../modals/TableModal';
import { PassageManagerModal } from '../modals/PassageManagerModal';
import { QuestionBankModal } from '../modals/QuestionBankModal';
import { LoadExamModal } from '../modals/LoadExamModal';
import { LessonPickerModal } from '../modals/LessonPickerModal';
import { ExamVariantModal } from '../modals/ExamVariantModal';
import { ProctoringConfigModal } from '../modals/ProctoringConfigModal';
import { RubricModal } from '../modals/RubricModal';
import { ExamAnalyticsModal } from '../modals/ExamAnalyticsModal';
import { EduGuideModal } from '../modals/EduGuideModal';
import { parseExamAny } from '../../engines';
import { saveQuestionToBank } from '../../services/firebaseService';
import { extractTextFromDocx, parseQuestionsWithRegex } from '../../services/aiService';
import type {
  AdminUser,
  AttachedExamDocument,
  EduCategoriesConfig,
  ExamDisplayMode,
  ExamProctoringConfig,
  ExamStructure,
  ExamVariant,
  PassageContext,
  Question,
  QuestionType,
  QuizRecord,
  VariantShuffleMode,
} from '../../types';

export interface BetaExamEditorProps {
  user?: AdminUser | null;
  categories?: EduCategoriesConfig;
  quizzes?: QuizRecord[];
  pubId?: string;
  pubTitle: string;
  setPubTitle: (val: string) => void;
  pubSubject: string;
  setPubSubject: (val: string) => void;
  pubClass: string;
  setPubClass: (val: string) => void;
  examType?: string;
  setExamType?: (val: string) => void;
  matrixDuration: number;
  setMatrixDuration: (val: number) => void;
  fullDuration?: number;
  setFullDuration?: (val: number) => void;
  pubDesc: string;
  setPubDesc: (val: string) => void;
  structure: ExamStructure;
  setStructure: React.Dispatch<React.SetStateAction<ExamStructure>>;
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
  questions: Question[];
  setQuestions: React.Dispatch<React.SetStateAction<Question[]>>;
  passages: PassageContext[];
  setPassages: React.Dispatch<React.SetStateAction<PassageContext[]>>;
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
  auditScore?: number;
  isPublishing?: boolean;
  onOpenAIGen?: () => void;
  onOpenAIReview?: () => void;
  onOpenAIExplanation?: () => void;
  onTestInRunner?: () => void;
  onExportJson?: () => void;
  onLoadToEditor?: (id: string) => Promise<void> | void;
  onClearDraft?: () => void;
  onSave?: () => void;
  onPublish?: () => void;
  onToast?: (msg: string, isError?: boolean) => void;
  onExitBeta: () => void;
}

export const BetaExamEditor: React.FC<BetaExamEditorProps> = ({
  user = null,
  categories,
  quizzes = [],
  pubId = '',
  pubTitle,
  setPubTitle,
  pubSubject,
  setPubSubject,
  pubClass,
  setPubClass,
  examType = 'Kiểm tra định kỳ',
  setExamType,
  matrixDuration,
  setMatrixDuration,
  fullDuration = 90,
  setFullDuration,
  pubDesc,
  setPubDesc,
  structure,
  setStructure,
  structPoints = { multiple: 0.25, truefalse: 1.0, short: 0.5, essay: 2.0 },
  setStructPoints,
  questions,
  setQuestions,
  passages,
  setPassages,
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
  auditScore,
  isPublishing = false,
  onOpenAIGen,
  onOpenAIReview,
  onOpenAIExplanation,
  onTestInRunner,
  onExportJson,
  onLoadToEditor,
  onClearDraft,
  onSave,
  onPublish,
  onToast,
  onExitBeta,
}) => {
  const [viewMode, setViewMode] = useState<BetaViewMode>(() =>
    examDisplayMode === 'file_only' ? 'file_sheet' : 'edit'
  );
  const [isRailOpen, setIsRailOpen] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);

  // Floating Modals
  const [isMoreTypesOpen, setIsMoreTypesOpen] = useState(false);
  const [isMatrixModalOpen, setIsMatrixModalOpen] = useState(false);
  const [isPdfPreviewOpen, setIsPdfPreviewOpen] = useState(false);
  const [isMediaModalOpen, setIsMediaModalOpen] = useState(false);
  const [isClearModalOpen, setIsClearModalOpen] = useState(false);

  const [isTableModalOpen, setIsTableModalOpen] = useState(false);
  const [isPassageModalOpen, setIsPassageModalOpen] = useState(false);
  const [isQuestionBankOpen, setIsQuestionBankOpen] = useState(false);
  const [isLoadExamOpen, setIsLoadExamOpen] = useState(false);
  const [isLessonPickerOpen, setIsLessonPickerOpen] = useState(false);
  const [isVariantModalOpen, setIsVariantModalOpen] = useState(false);
  const [isProctoringModalOpen, setIsProctoringModalOpen] = useState(false);
  const [isRubricModalOpen, setIsRubricModalOpen] = useState(false);
  const [isAnalyticsOpen, setIsAnalyticsOpen] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);

  const [isUploadingDoc, setIsUploadingDoc] = useState(false);
  const [isUploadingMediaImg, setIsUploadingMediaImg] = useState(false);

  const pdfSheetRef = useRef<HTMLDivElement>(null);
  const docxInputRef = useRef<HTMLInputElement>(null);
  const pdfUploadRef = useRef<HTMLInputElement>(null);
  const mediaImageRef = useRef<HTMLInputElement>(null);

  const safeIndex = Math.min(activeIndex, Math.max(0, questions.length - 1));
  const activeQuestion = questions[safeIndex];

  const totalPoints = questions.reduce((sum, q) => {
    const fallback = (structPoints as any)[q.type] ?? 0.25;
    const pt = q.points !== undefined ? Number(q.points) : Number(fallback);
    return sum + (isNaN(pt) ? 0 : pt);
  }, 0);

  const handleSetViewMode = (mode: BetaViewMode) => {
    setViewMode(mode);
    if (mode === 'file_sheet' && setExamDisplayMode) {
      setExamDisplayMode('file_only');
    } else if (examDisplayMode === 'file_only' && setExamDisplayMode) {
      setExamDisplayMode('interactive_only');
    }
  };

  const handleAddQuestion = (type: QuestionType) => {
    const newQ = createCanonicalQuestion(type);
    setQuestions((prev) => [...prev, newQ]);
    setActiveIndex(questions.length);
    if (viewMode === 'preview' || viewMode === 'json') {
      setViewMode('edit');
    }
  };

  const handleUpdateQuestion = (updated: Question) => {
    setQuestions((prev) => {
      const next = [...prev];
      next[safeIndex] = updated;
      return next;
    });
  };

  const handleMoveQuestion = (index: number, direction: 'up' | 'down') => {
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= questions.length) return;
    setQuestions((prev) => {
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    setActiveIndex(target);
  };

  const handleDeleteQuestion = (index: number) => {
    setQuestions((prev) => prev.filter((_, i) => i !== index));
    if (safeIndex >= index && safeIndex > 0) {
      setActiveIndex(safeIndex - 1);
    }
  };

  const handleSaveToBank = async (q: Question) => {
    try {
      const cleanQuestion: Question = {
        ...q,
        explanation: q.explanation ?? '',
      };
      await saveQuestionToBank({
        creatorNdid: user?.ndid || user?.codeId || 'lcedu',
        ownerUid: user?.uid || '',
        ownerCodeId: user?.codeId || user?.ndid || '',
        subject: pubSubject || 'Tổng hợp',
        grade: pubClass || 'Lớp 12',
        question: cleanQuestion,
      });
      onToast?.('Đã lưu câu hỏi vào kho cá nhân thành công!');
    } catch (err: any) {
      onToast?.(`Không thể lưu câu hỏi: ${err?.message || err}`, true);
    }
  };

  const handleDocxImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.docx')) {
      onToast?.('Vui lòng chọn tệp Word định dạng .docx.', true);
      return;
    }
    try {
      onToast?.(`Đang trích xuất câu hỏi từ "${file.name}"...`);
      const text = await extractTextFromDocx(file);
      const parsed = parseQuestionsWithRegex(text);
      if (parsed.length === 0) {
        onToast?.('Không tìm thấy câu hỏi chuẩn trong tệp Word.', true);
        return;
      }
      setQuestions((prev) => [...prev, ...parsed]);
      onToast?.(`Đã nhập thành công ${parsed.length} câu hỏi từ tệp Word!`);
    } catch (err: any) {
      onToast?.(`Lỗi đọc tệp Word: ${err?.message || err}`, true);
    }
  };

  const handleUploadPdfFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      onToast?.('Hiện tại chỉ hỗ trợ tải lên tệp đề thi PDF (.pdf).', true);
      return;
    }
    setIsUploadingDoc(true);
    try {
      const res = await uploadFileToImgBB(file);
      setAttachedDocument?.({
        fileUrl: res.url,
        fileName: res.name || file.name,
        fileType: 'pdf',
        fileSize: file.size,
        allowDownload: true,
      });
      onToast?.(`Đã đính kèm tệp PDF "${file.name}" thành công!`);
    } catch (err: any) {
      onToast?.(`Lỗi tải tệp PDF: ${err?.message || err}`, true);
    } finally {
      setIsUploadingDoc(false);
    }
  };

  const handleApplyJsonPayload = (rawJson: any) => {
    const parsed = parseExamAny(rawJson);
    if (!parsed) {
      onToast?.('Dữ liệu JSON đề thi không hợp lệ.', true);
      return;
    }
    if (parsed.title) setPubTitle(parsed.title);
    if (parsed.subject) setPubSubject(parsed.subject);
    if (parsed.grade) setPubClass(parsed.grade);
    if (parsed.duration) setMatrixDuration(parsed.duration);
    if (parsed.fullDuration && setFullDuration) setFullDuration(parsed.fullDuration);
    if (parsed.description) setPubDesc(parsed.description);
    if (parsed.structure) setStructure(parsed.structure);
    if (Array.isArray(parsed.passages)) setPassages(parsed.passages);
    if (Array.isArray(parsed.questions)) setQuestions(parsed.questions);
    onToast?.(`Đã nạp ${parsed.questions?.length || 0} câu hỏi từ dữ liệu đề thi.`);
  };

  const handleClearExam = () => {
    setQuestions([]);
    setPassages([]);
    setPubTitle('');
    setPubDesc('');
    setAttachedDocument?.(null);
    onClearDraft?.();
    setIsClearModalOpen(false);
    onToast?.('Đã xóa sạch dữ liệu đề thi hiện tại.');
  };

  return (
    <div className="relative flex flex-col flex-1 h-full min-h-0 w-full bg-transparent overflow-hidden text-slate-900">
      {/* Nền CaroLC được cung cấp đồng bộ từ AppShell (tránh fixed overlay che phủ thanh điều hướng) */}

      {/* Hidden inputs */}
      <input ref={docxInputRef} type="file" accept=".docx" className="hidden" onChange={handleDocxImport} />
      <input ref={pdfUploadRef} type="file" accept=".pdf,application/pdf" className="hidden" onChange={handleUploadPdfFile} />

      <div className="relative z-10 flex flex-col h-full min-h-0">
        <BetaRibbonBar
          pubTitle={pubTitle}
          setPubTitle={setPubTitle}
          pubSubject={pubSubject}
          pubClass={pubClass}
          questionCount={questions.length}
          totalPoints={totalPoints}
          auditScore={auditScore}
          viewMode={viewMode}
          setViewMode={handleSetViewMode}
          isRailOpen={isRailOpen}
          onToggleRail={() => setIsRailOpen((v) => !v)}
          isPublishing={isPublishing}
          hasActiveQuestion={Boolean(activeQuestion)}
          onAddQuestion={handleAddQuestion}
          onOpenMoreTypes={() => setIsMoreTypesOpen(true)}
          onOpenImageGallery={() => {
            if (!activeQuestion) {
              onToast?.('Vui lòng thêm hoặc chọn 1 câu hỏi trước khi chèn ảnh.', true);
              return;
            }
            window.dispatchEvent(
              new CustomEvent('lc-editor-open-image-modal', {
                detail: { targetId: 'beta-active-prompt' },
              })
            );
          }}
          onOpenTableModal={() => setIsTableModalOpen(true)}
          onOpenPassageModal={() => setIsPassageModalOpen(true)}
          onOpenMediaModal={() => setIsMediaModalOpen(true)}
          onOpenQuestionBank={() => setIsQuestionBankOpen(true)}
          onTriggerDocxImport={() => docxInputRef.current?.click()}
          onOpenLoadExam={() => setIsLoadExamOpen(true)}
          onOpenMatrixSettings={() => setIsMatrixModalOpen(true)}
          onOpenLessonPicker={() => setIsLessonPickerOpen(true)}
          onOpenVariantModal={() => setIsVariantModalOpen(true)}
          onOpenProctoringModal={() => setIsProctoringModalOpen(true)}
          onOpenClearModal={() => setIsClearModalOpen(true)}
          onOpenAIGen={onOpenAIGen}
          onOpenAIReview={onOpenAIReview}
          onOpenAIExplanation={onOpenAIExplanation}
          onOpenRubricModal={() => setIsRubricModalOpen(true)}
          onOpenPdfPreview={() => setIsPdfPreviewOpen(true)}
          onExportJson={onExportJson}
          onTestInRunner={onTestInRunner}
          onOpenAnalytics={() => {
            if (!pubId) {
              onToast?.('Vui lòng lưu đề hoặc nạp đề thi để xem bài nộp của học sinh.', true);
              return;
            }
            setIsAnalyticsOpen(true);
          }}
          onOpenGuide={() => setIsGuideOpen(true)}
          onSave={onSave}
          onPublish={onPublish}
          onExitBeta={onExitBeta}
        />

        {/* 3-Zone Studio Body */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {isRailOpen && viewMode !== 'json' && viewMode !== 'file_sheet' && (
            <BetaQuestionRail
              questions={questions}
              activeIndex={safeIndex}
              onSelect={setActiveIndex}
              onAdd={handleAddQuestion}
              onMove={handleMoveQuestion}
              onDelete={handleDeleteQuestion}
            />
          )}

          {/* Main Workspace */}
          <main className="flex-1 flex h-full min-h-0 min-w-0 overflow-hidden">
            {(viewMode === 'edit' || viewMode === 'split') && (
              <div className="flex-1 h-full min-h-0 overflow-y-auto p-4 sm:p-5">
                {activeQuestion ? (
                  <BetaQuestionEditor
                    question={activeQuestion}
                    index={safeIndex}
                    passages={passages}
                    defaultPoints={Number((structPoints as any)[activeQuestion.type] ?? 0.25)}
                    onChange={handleUpdateQuestion}
                    onSaveToBank={handleSaveToBank}
                    onOpenTable={() => setIsTableModalOpen(true)}
                    onOpenMedia={() => setIsMediaModalOpen(true)}
                    onOpenRubric={() => setIsRubricModalOpen(true)}
                    onToast={onToast}
                  />
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto bg-white/90 backdrop-blur-sm rounded-3xl border border-slate-200/80 p-8 shadow-xs my-auto">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-3">
                      <Sparkles className="w-6 h-6" />
                    </div>
                    <h3 className="text-base font-bold text-slate-900">Bắt đầu soạn đề thi</h3>
                    <p className="text-xs text-slate-500 mt-1 mb-4">
                      Thêm câu hỏi từ thanh Ribbon phía trên, nhập từ Word/Ngân hàng câu hỏi, hoặc dùng AI Tạo đề.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleAddQuestion('multiple')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 shadow-xs cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        Thêm câu trắc nghiệm
                      </button>
                      {onOpenAIGen && (
                        <button
                          type="button"
                          onClick={onOpenAIGen}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-violet-50 text-violet-700 border border-violet-200 hover:bg-violet-100 cursor-pointer"
                        >
                          <Sparkles className="w-4 h-4" />
                          AI Tạo đề
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {(viewMode === 'preview' || viewMode === 'split') && (
              <div
                className={`${
                  viewMode === 'split'
                    ? 'w-1/2 border-l border-slate-200/80 bg-white/95'
                    : 'flex-1 bg-white/95'
                } h-full min-h-0 overflow-y-auto p-5`}
              >
                <ExamLivePreview
                  title={pubTitle || 'Đề thi chưa đặt tên'}
                  grade={pubClass || ''}
                  subject={pubSubject || ''}
                  examType={examType}
                  matrixDuration={matrixDuration || 45}
                  fullDuration={fullDuration}
                  structure={structure}
                  passages={passages}
                  questions={questions}
                />
              </div>
            )}

            {viewMode === 'json' && (
              <div className="flex-1 overflow-y-auto p-5 bg-white/95">
                <JsonCodeEditor
                  quizTitle={pubTitle}
                  grade={pubClass}
                  subject={pubSubject}
                  examType={examType}
                  description={pubDesc}
                  matrixDuration={matrixDuration}
                  fullDuration={fullDuration}
                  structure={structure}
                  structPoints={structPoints}
                  passages={passages}
                  questions={questions}
                  categories={categories}
                  onToast={onToast}
                  onSaveQuestions={(qs) => setQuestions(qs)}
                  onApplyJson={(payload) => {
                    if (payload.quizTitle !== undefined) setPubTitle(payload.quizTitle);
                    if (payload.grade !== undefined) setPubClass(payload.grade);
                    if (payload.subject !== undefined) setPubSubject(payload.subject);
                    if (payload.examType !== undefined && setExamType) setExamType(payload.examType);
                    if (payload.description !== undefined) setPubDesc(payload.description);
                    if (payload.matrixDuration !== undefined) setMatrixDuration(payload.matrixDuration);
                    if (payload.fullDuration !== undefined && setFullDuration) setFullDuration(payload.fullDuration);
                    if (payload.structure) setStructure(payload.structure);
                    if (payload.passages) setPassages(payload.passages);
                    setQuestions(payload.questions);
                  }}
                />
              </div>
            )}

            {viewMode === 'file_sheet' && (
              <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-white/90 backdrop-blur-sm">
                <div className="max-w-5xl mx-auto space-y-5">
                  <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">Đề thi PDF &amp; Phiếu trả lời nhanh</h3>
                      <p className="text-xs text-slate-500">
                        {attachedDocument?.fileName
                          ? `Đang đính kèm: ${attachedDocument.fileName}`
                          : 'Tải tệp PDF đề thi gốc và cấu hình phiếu đáp án cho học sinh.'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isUploadingDoc}
                        onClick={() => pdfUploadRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {isUploadingDoc ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                        <span>{attachedDocument ? 'Đổi tệp PDF' : 'Tải tệp PDF đề thi'}</span>
                      </button>
                      {attachedDocument && (
                        <button
                          type="button"
                          onClick={() => setAttachedDocument?.(null)}
                          className="px-3 py-2 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100 cursor-pointer"
                        >
                          Gỡ tệp
                        </button>
                      )}
                    </div>
                  </div>

                  {attachedDocument?.fileUrl && (
                    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden h-[420px]">
                      <DocumentViewer
                        fileUrl={attachedDocument.fileUrl}
                        fileName={attachedDocument.fileName}
                        fileType="pdf"
                      />
                    </div>
                  )}

                  <QuickAnswerSheetBuilder
                    questions={questions}
                    onUpdateQuestions={setQuestions}
                    onToast={onToast}
                  />
                </div>
              </div>
            )}
          </main>
        </div>
      </div>

      {/* ========================================================= */}
      {/* FLOATING PANELS / MODALS (SHARED LCFloatingModal + MODALS) */}
      {/* ========================================================= */}

      {/* 1. Floating Panel: Mở rộng 10 dạng câu hỏi */}
      <LCFloatingModal
        isOpen={isMoreTypesOpen}
        onClose={() => setIsMoreTypesOpen(false)}
        title="Chọn dạng câu hỏi"
        subtitle="Bấm để thêm câu hỏi mới theo đúng cấu trúc dữ liệu chuẩn"
        maxWidthClass="max-w-3xl"
        heightClass="h-auto max-h-[80vh]"
      >
        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 overflow-y-auto">
          {ALL_BETA_QUESTION_TYPES.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => {
                handleAddQuestion(item.value);
                setIsMoreTypesOpen(false);
              }}
              className="text-left p-3.5 rounded-2xl border border-slate-200 bg-white hover:border-indigo-400 hover:bg-indigo-50/40 transition-all cursor-pointer space-y-1"
            >
              <div className="text-sm font-bold text-slate-900">{item.label}</div>
              <div className="text-xs text-slate-500">{item.desc}</div>
            </button>
          ))}
        </div>
      </LCFloatingModal>

      {/* 2. Floating Panel: Thông tin đề thi & Ma trận */}
      <LCFloatingModal
        isOpen={isMatrixModalOpen}
        onClose={() => setIsMatrixModalOpen(false)}
        title="Thông tin đề thi & Ma trận cấu trúc"
        subtitle="Cập nhật môn học, khối lớp, thời gian làm bài và mẫu ma trận chuẩn"
        maxWidthClass="max-w-4xl"
        heightClass="h-[82vh] max-h-[760px]"
      >
        <div className="p-5 sm:p-6 space-y-6 overflow-y-auto h-full">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Môn học</label>
              <input
                type="text"
                value={pubSubject}
                onChange={(e) => setPubSubject(e.target.value)}
                placeholder="Chọn bên dưới hoặc nhập tên môn..."
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-400"
              />
              {categories?.subjects && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {categories.subjects.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setPubSubject(s)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                        pubSubject === s ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Khối / Lớp</label>
              <input
                type="text"
                value={pubClass}
                onChange={(e) => setPubClass(e.target.value)}
                placeholder="Chọn bên dưới hoặc nhập khối lớp..."
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-400"
              />
              {categories?.grades && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {categories.grades.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setPubClass(g)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                        pubClass === g ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Thời gian kiểm tra (phút)</label>
              <input
                type="number"
                min={5}
                value={matrixDuration}
                onChange={(e) => setMatrixDuration(Number(e.target.value) || 45)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Thời gian luyện tập (phút)</label>
              <input
                type="number"
                min={5}
                value={fullDuration}
                onChange={(e) => setFullDuration?.(Number(e.target.value) || 90)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Mô tả ngắn</label>
              <input
                type="text"
                value={pubDesc}
                onChange={(e) => setPubDesc(e.target.value)}
                placeholder="Ghi chú đề thi..."
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
          </div>
        </div>
      </LCFloatingModal>

      {/* 3. Floating Panel: Media cho câu hỏi đang chọn */}
      <LCFloatingModal
        isOpen={isMediaModalOpen && Boolean(activeQuestion)}
        onClose={() => setIsMediaModalOpen(false)}
        title={`Đính kèm Media — Câu ${safeIndex + 1}`}
        subtitle="Gắn hình ảnh, âm thanh nghe hoặc video minh họa trực tiếp vào câu hỏi"
        maxWidthClass="max-w-2xl"
        heightClass="h-auto max-h-[82vh]"
      >
        {activeQuestion && (
          <div className="p-5 sm:p-6 space-y-4 overflow-y-auto">
            <input
              ref={mediaImageRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                setIsUploadingMediaImg(true);
                try {
                  const url = await uploadImageToImgBB(file);
                  handleUpdateQuestion({ ...activeQuestion, imageUrl: url });
                  onToast?.('Đã tải ảnh minh họa lên ImgBB!');
                } catch (err: any) {
                  onToast?.(`Lỗi tải ảnh: ${err?.message || err}`, true);
                } finally {
                  setIsUploadingMediaImg(false);
                }
              }}
            />

            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <ImageIcon className="w-3.5 h-3.5 text-sky-600" />
                <span>Hình ảnh (URL hoặc tải lên ImgBB)</span>
              </label>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={activeQuestion.imageUrl || ''}
                  onChange={(e) => handleUpdateQuestion({ ...activeQuestion, imageUrl: e.target.value || undefined })}
                  placeholder="https://i.ibb.co/..."
                  className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                />
                <button
                  type="button"
                  disabled={isUploadingMediaImg}
                  onClick={() => mediaImageRef.current?.click()}
                  className="px-3 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-700 cursor-pointer disabled:opacity-50"
                >
                  {isUploadingMediaImg ? 'Đang tải...' : 'Tải ảnh'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1.5">
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <Volume2 className="w-3.5 h-3.5 text-purple-600" />
                  <span>Liên kết Audio (MP3 / Drive)</span>
                </label>
                <input
                  type="url"
                  value={activeQuestion.audioUrl || ''}
                  onChange={(e) => handleUpdateQuestion({ ...activeQuestion, audioUrl: e.target.value || undefined })}
                  placeholder="https://..."
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">Số lần nghe tối đa</label>
                <input
                  type="number"
                  min={0}
                  value={activeQuestion.maxAudioPlays ?? ''}
                  placeholder="0 = Không giới hạn"
                  onChange={(e) =>
                    handleUpdateQuestion({
                      ...activeQuestion,
                      maxAudioPlays: e.target.value === '' ? undefined : Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <Film className="w-3.5 h-3.5 text-rose-600" />
                <span>Liên kết Video (YouTube / MP4)</span>
              </label>
              <input
                type="url"
                value={activeQuestion.videoUrl || ''}
                onChange={(e) => handleUpdateQuestion({ ...activeQuestion, videoUrl: e.target.value || undefined })}
                placeholder="https://youtube.com/watch?v=..."
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setIsMediaModalOpen(false)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Hoàn tất</span>
              </button>
            </div>
          </div>
        )}
      </LCFloatingModal>

      {/* 4. Floating Panel: Xem trước bản in & Xuất PDF */}
      <LCFloatingModal
        isOpen={isPdfPreviewOpen}
        onClose={() => setIsPdfPreviewOpen(false)}
        title="Xem trước bản in & Xuất PDF"
        subtitle={`${pubTitle || 'Đề kiểm tra chưa đặt tên'} · ${questions.length} câu hỏi`}
        icon={<FileText className="w-5 h-5 text-rose-600" />}
        headerActions={
          <button
            type="button"
            onClick={() => printElementInIframe(pdfSheetRef.current, pubTitle || 'Đề kiểm tra LC Edu')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>In / Lưu PDF</span>
          </button>
        }
      >
        <div className="h-full overflow-y-auto bg-slate-100 p-4 sm:p-8">
          <div
            ref={pdfSheetRef}
            className="max-w-[794px] mx-auto bg-white rounded-xl shadow-sm border border-slate-200 p-8 sm:p-10 space-y-6 text-slate-900"
          >
            <div className="border-b-2 border-slate-300 pb-4 text-center space-y-1.5">
              <h2 className="text-xl font-extrabold uppercase tracking-wide">
                {pubTitle || 'ĐỀ KIỂM TRA'}
              </h2>
              <p className="text-xs text-slate-600">
                Môn: <strong>{pubSubject || '—'}</strong> · Khối: <strong>{pubClass || '—'}</strong> · Thời gian:{' '}
                <strong>{matrixDuration || 45} phút</strong> · Số câu: <strong>{questions.length}</strong>
                {pubId ? ` · Mã đề: ${pubId.toUpperCase()}` : ''}
              </p>
            </div>

            {questions.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-8">
                Chưa có câu hỏi nào trong đề thi để xuất PDF.
              </p>
            ) : (
              <div className="space-y-5">
                {questions.map((q, idx) => (
                  <div key={q.id || idx} className="space-y-2 break-inside-avoid">
                    <div className="text-sm leading-relaxed">
                      <span className="font-bold mr-1.5">Câu {idx + 1}:</span>
                      <LatexRenderer text={q.question || ''} />
                    </div>
                    {q.type === 'multiple' && Array.isArray((q as any).options) && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pl-4 text-sm">
                        {(q as any).options.map((opt: string, optIdx: number) => (
                          <div key={optIdx} className="flex items-start gap-1.5">
                            <span className="font-bold">{String.fromCharCode(65 + optIdx)}.</span>
                            <LatexRenderer text={opt || ''} />
                          </div>
                        ))}
                      </div>
                    )}
                    {q.type === 'truefalse' && Array.isArray((q as any).options) && (
                      <div className="space-y-1 pl-4 text-sm">
                        {(q as any).options.map((opt: string, optIdx: number) => (
                          <div key={optIdx} className="flex items-start gap-1.5">
                            <span className="font-bold">{String.fromCharCode(97 + optIdx)})</span>
                            <LatexRenderer text={opt || ''} />
                          </div>
                        ))}
                      </div>
                    )}
                    {q.type === 'short' && (
                      <div className="pl-4 text-xs text-slate-500 italic">
                        Trả lời: ........................................
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </LCFloatingModal>

      {/* 5. Floating Panel: Xác nhận xóa sạch đề */}
      <LCFloatingModal
        isOpen={isClearModalOpen}
        onClose={() => setIsClearModalOpen(false)}
        title="Xóa toàn bộ đề & Dọn cache"
        subtitle="Hành động này sẽ xóa toàn bộ câu hỏi và ngữ liệu đang soạn"
        icon={<Trash2 className="w-5 h-5 text-rose-600" />}
        maxWidthClass="max-w-md"
        heightClass="h-auto"
      >
        <div className="p-5 space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            Hệ thống sẽ xóa sạch <strong>{questions.length} câu hỏi</strong>, <strong>{passages.length} ngữ liệu</strong> và bản nháp tự động trong trình duyệt.
          </p>
          <div className="flex items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setIsClearModalOpen(false)}
              className="flex-1 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
            >
              Hủy bỏ
            </button>
            <button
              type="button"
              onClick={handleClearExam}
              className="flex-1 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
            >
              Xác nhận xóa
            </button>
          </div>
        </div>
      </LCFloatingModal>

      {/* 6. Existing Shared Modals */}
      <TableModal
        isOpen={isTableModalOpen && Boolean(activeQuestion)}
        onClose={() => setIsTableModalOpen(false)}
        onInsertTable={(mdTable) => {
          if (!activeQuestion) return;
          const cur = activeQuestion.question || '';
          handleUpdateQuestion({
            ...activeQuestion,
            question: cur ? `${cur}\n${mdTable}` : mdTable,
          });
          setIsTableModalOpen(false);
          onToast?.('Đã chèn bảng biểu Markdown vào câu hỏi.');
        }}
      />

      <PassageManagerModal
        isOpen={isPassageModalOpen}
        onClose={() => setIsPassageModalOpen(false)}
        passages={passages}
        questions={questions}
        onSavePassages={(newPassages, updatedQuestions) => {
          setPassages(newPassages);
          if (updatedQuestions) setQuestions(updatedQuestions);
          onToast?.(`Đã lưu ${newPassages.length} ngữ liệu đọc hiểu.`);
        }}
      />

      <QuestionBankModal
        isOpen={isQuestionBankOpen}
        onClose={() => setIsQuestionBankOpen(false)}
        currentSubject={pubSubject}
        currentGrade={pubClass}
        personalOnly={true}
        ownerUid={user?.uid || ''}
        ownerCodeId={user?.codeId || ''}
        ownerNdid={user?.ndid || ''}
        onAddQuestionToExam={(q) => {
          setQuestions((prev) => [...prev, q]);
          setActiveIndex(questions.length);
          onToast?.('Đã thêm 1 câu hỏi từ kho cá nhân vào đề thi!');
        }}
        onToast={onToast}
      />

      <LoadExamModal
        isOpen={isLoadExamOpen}
        onClose={() => setIsLoadExamOpen(false)}
        quizzes={quizzes}
        onSelectQuiz={async (selectedId) => {
          if (onLoadToEditor) {
            await onLoadToEditor(selectedId);
          } else {
            onToast?.(`Đã chọn mã đề: ${selectedId}`);
          }
        }}
        onUploadJson={handleApplyJsonPayload}
      />

      <LessonPickerModal
        isOpen={isLessonPickerOpen}
        onClose={() => setIsLessonPickerOpen(false)}
        currentLinkedLessonId={linkedLessonId}
        onSelectLesson={(lesson) => {
          setLinkedLessonId?.(lesson.lessonId);
          setLinkedLessonTitle?.(lesson.title);
          onToast?.(`Đã liên kết bài học #${lesson.lessonId}: ${lesson.title}`);
        }}
      />

      <ExamVariantModal
        isOpen={isVariantModalOpen}
        onClose={() => setIsVariantModalOpen(false)}
        variants={examVariants}
        onUpdateVariants={(next) => setExamVariants?.(next)}
        variantShuffleMode={variantShuffleMode}
        onUpdateShuffleMode={(mode) => setVariantShuffleMode?.(mode)}
        baseQuestions={questions}
        baseDocumentUrl={attachedDocument?.fileUrl}
        onToast={onToast}
      />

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
        onChange={(nextConf) => setProctoring?.(nextConf)}
      />

      {isRubricModalOpen && activeQuestion && (
        <RubricModal
          isOpen={true}
          onClose={() => setIsRubricModalOpen(false)}
          questionNumber={safeIndex + 1}
          questionPoints={Number(activeQuestion.points || structPoints.essay || 2.0)}
          rubrics={activeQuestion.rubrics}
          onSaveRubrics={(newRubrics) => {
            handleUpdateQuestion({ ...activeQuestion, rubrics: newRubrics });
            onToast?.('Đã cập nhật barem chấm điểm Rubric!');
          }}
        />
      )}

      <ExamAnalyticsModal
        isOpen={isAnalyticsOpen}
        onClose={() => setIsAnalyticsOpen(false)}
        examId={pubId}
        examTitle={pubTitle}
        questions={questions}
      />

      <EduGuideModal
        isOpen={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
      />
    </div>
  );
};
