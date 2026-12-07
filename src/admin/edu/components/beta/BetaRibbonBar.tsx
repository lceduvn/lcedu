import React, { useState } from 'react';
import {
  Sparkles,
  ShieldCheck,
  Save,
  CloudUpload,
  Eye,
  Columns2,
  Code,
  Edit3,
  PanelLeftClose,
  PanelLeftOpen,
  SlidersHorizontal,
  ArrowLeft,
  FileDown,
  Play,
  FileText,
  Image as ImageIcon,
  Table as TableIcon,
  BookOpen,
  Database,
  FileUp,
  FolderOpen,
  Film,
  Layers,
  Link2,
  ShieldAlert,
  Trash2,
  Award,
  BarChart3,
  HelpCircle,
  Download,
  Plus,
  CheckSquare,
  ListChecks,
  Wand2,
} from 'lucide-react';
import type { QuestionType } from '../../types';

export type BetaViewMode = 'edit' | 'split' | 'preview' | 'json' | 'file_sheet';
export type BetaRibbonTab = 'home' | 'insert' | 'config' | 'ai' | 'export';

interface BetaRibbonBarProps {
  pubTitle: string;
  setPubTitle: (val: string) => void;
  pubSubject: string;
  pubClass: string;
  questionCount: number;
  totalPoints: number;
  auditScore?: number;
  viewMode: BetaViewMode;
  setViewMode: (mode: BetaViewMode) => void;
  isRailOpen: boolean;
  onToggleRail: () => void;
  isPublishing?: boolean;
  hasActiveQuestion: boolean;
  onAddQuestion: (type: QuestionType) => void;
  onOpenMoreTypes: () => void;
  onOpenImageGallery: () => void;
  onOpenTableModal: () => void;
  onOpenPassageModal: () => void;
  onOpenMediaModal: () => void;
  onOpenQuestionBank: () => void;
  onTriggerDocxImport: () => void;
  onOpenLoadExam: () => void;
  onOpenMatrixSettings: () => void;
  onOpenLessonPicker: () => void;
  onOpenVariantModal: () => void;
  onOpenProctoringModal: () => void;
  onOpenClearModal: () => void;
  onOpenAIGen?: () => void;
  onOpenAIReview?: () => void;
  onOpenAIExplanation?: () => void;
  onOpenRubricModal: () => void;
  onOpenPdfPreview: () => void;
  onExportJson?: () => void;
  onTestInRunner?: () => void;
  onOpenAnalytics: () => void;
  onOpenGuide: () => void;
  onSave?: () => void;
  onPublish?: () => void;
  onExitBeta: () => void;
}

const RIBBON_TABS: { id: BetaRibbonTab; label: string }[] = [
  { id: 'home', label: 'Trang đầu' },
  { id: 'insert', label: 'Chèn & Học liệu' },
  { id: 'config', label: 'Cấu hình & Ma trận' },
  { id: 'ai', label: 'AI & Thẩm định' },
  { id: 'export', label: 'Xuất & Thống kê' },
];

export const BetaRibbonBar: React.FC<BetaRibbonBarProps> = ({
  pubTitle,
  setPubTitle,
  pubSubject,
  pubClass,
  questionCount,
  totalPoints,
  auditScore,
  viewMode,
  setViewMode,
  isRailOpen,
  onToggleRail,
  isPublishing = false,
  hasActiveQuestion,
  onAddQuestion,
  onOpenMoreTypes,
  onOpenImageGallery,
  onOpenTableModal,
  onOpenPassageModal,
  onOpenMediaModal,
  onOpenQuestionBank,
  onTriggerDocxImport,
  onOpenLoadExam,
  onOpenMatrixSettings,
  onOpenLessonPicker,
  onOpenVariantModal,
  onOpenProctoringModal,
  onOpenClearModal,
  onOpenAIGen,
  onOpenAIReview,
  onOpenAIExplanation,
  onOpenRubricModal,
  onOpenPdfPreview,
  onExportJson,
  onTestInRunner,
  onOpenAnalytics,
  onOpenGuide,
  onSave,
  onPublish,
  onExitBeta,
}) => {
  const [activeTab, setActiveTab] = useState<BetaRibbonTab>('home');

  const btnCls = (active = false, tone: 'default' | 'primary' | 'violet' | 'emerald' | 'rose' = 'default') => {
    const base =
      'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 disabled:opacity-45 disabled:cursor-not-allowed';
    if (active) return `${base} bg-indigo-600 text-white shadow-xs`;
    if (tone === 'primary') return `${base} bg-indigo-600 text-white hover:bg-indigo-700 shadow-xs`;
    if (tone === 'violet') return `${base} bg-violet-50 text-violet-700 border border-violet-200 hover:bg-violet-100`;
    if (tone === 'emerald') return `${base} bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100`;
    if (tone === 'rose') return `${base} bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100`;
    return `${base} bg-white text-slate-700 border border-slate-200/90 hover:bg-slate-50 hover:border-slate-300`;
  };

  const groupWrap = (label: string, children: React.ReactNode) => (
    <div className="flex flex-col justify-between px-2.5 py-1 border-r border-slate-200/80 last:border-r-0 shrink-0">
      <div className="flex items-center gap-1.5">{children}</div>
      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 text-center mt-1 select-none">
        {label}
      </span>
    </div>
  );

  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
      {/* Row 1: Quick Title, Status Pills, Primary Save/Publish & Exit Beta */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 border-b border-slate-100">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={onToggleRail}
            aria-label={isRailOpen ? 'Thu gọn danh sách câu hỏi' : 'Mở danh sách câu hỏi'}
            className="p-1.5 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            {isRailOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
          </button>

          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide uppercase bg-indigo-600 text-white shadow-xs shrink-0">
            BETA
          </span>

          <input
            type="text"
            value={pubTitle}
            onChange={(e) => setPubTitle(e.target.value)}
            placeholder="Nhập tiêu đề đề thi..."
            className="min-w-0 flex-1 max-w-md px-2.5 py-1 text-sm font-bold text-slate-900 bg-transparent border border-transparent hover:border-slate-200 focus:border-indigo-400 focus:bg-white rounded-lg outline-none transition-colors truncate"
          />

          <div className="hidden lg:flex items-center gap-1.5 text-xs text-slate-500 shrink-0">
            {pubSubject && (
              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold">
                {pubSubject}
              </span>
            )}
            {pubClass && (
              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold">
                {pubClass}
              </span>
            )}
            <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-bold">
              {questionCount} câu · {Math.round(totalPoints * 100) / 100}đ
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onTestInRunner && (
            <button type="button" onClick={onTestInRunner} className={btnCls()}>
              <Play className="w-3.5 h-3.5 text-emerald-600" />
              <span className="hidden sm:inline">Làm thử</span>
            </button>
          )}
          {onSave && (
            <button type="button" disabled={isPublishing} onClick={onSave} className={btnCls()}>
              <Save className="w-3.5 h-3.5 text-amber-600" />
              <span>Lưu</span>
            </button>
          )}
          {onPublish && (
            <button type="button" disabled={isPublishing} onClick={onPublish} className={btnCls(false, 'primary')}>
              <CloudUpload className="w-3.5 h-3.5" />
              <span>{isPublishing ? 'Đang lưu...' : 'Xuất bản'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onExitBeta}
            title="Quay lại giao diện cũ"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Bản cũ</span>
          </button>
        </div>
      </div>

      {/* Row 2: Word/Excel-style Ribbon Tab Strip */}
      <div className="flex items-center gap-1 px-3.5 pt-1.5 bg-slate-50/80 border-b border-slate-200/70 overflow-x-auto scrollbar-none">
        {RIBBON_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-t-xl border-t border-x transition-all cursor-pointer shrink-0 -mb-px ${
                isActive
                  ? 'bg-white text-indigo-700 border-slate-200/90 shadow-2xs'
                  : 'bg-transparent text-slate-600 border-transparent hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Row 3: Active Tab Ribbon Groups */}
      <div className="flex items-stretch gap-1 px-3 py-2 bg-white overflow-x-auto scrollbar-none">
        {activeTab === 'home' && (
          <>
            {groupWrap(
              'Chế độ hiển thị',
              <>
                <button type="button" onClick={() => setViewMode('edit')} className={btnCls(viewMode === 'edit')}>
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Soạn thảo</span>
                </button>
                <button type="button" onClick={() => setViewMode('split')} className={btnCls(viewMode === 'split')}>
                  <Columns2 className="w-3.5 h-3.5" />
                  <span>Chia đôi</span>
                </button>
                <button type="button" onClick={() => setViewMode('preview')} className={btnCls(viewMode === 'preview')}>
                  <Eye className="w-3.5 h-3.5" />
                  <span>Xem trước</span>
                </button>
                <button type="button" onClick={() => setViewMode('file_sheet')} className={btnCls(viewMode === 'file_sheet')}>
                  <ListChecks className="w-3.5 h-3.5" />
                  <span>Đề PDF &amp; Phiếu</span>
                </button>
                <button type="button" onClick={() => setViewMode('json')} className={btnCls(viewMode === 'json')}>
                  <Code className="w-3.5 h-3.5" />
                  <span>JSON</span>
                </button>
              </>
            )}
            {groupWrap(
              'Thêm câu hỏi',
              <>
                <button type="button" onClick={() => onAddQuestion('multiple')} className={btnCls()}>
                  <Plus className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Trắc nghiệm</span>
                </button>
                <button type="button" onClick={() => onAddQuestion('truefalse')} className={btnCls()}>
                  <CheckSquare className="w-3.5 h-3.5 text-purple-600" />
                  <span>Đúng / Sai</span>
                </button>
                <button type="button" onClick={() => onAddQuestion('short')} className={btnCls()}>
                  <Plus className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Điền ngắn</span>
                </button>
                <button type="button" onClick={() => onAddQuestion('essay')} className={btnCls()}>
                  <FileText className="w-3.5 h-3.5 text-amber-600" />
                  <span>Tự luận</span>
                </button>
                <button type="button" onClick={onOpenMoreTypes} className={btnCls(false, 'violet')}>
                  <Layers className="w-3.5 h-3.5" />
                  <span>Dạng khác (6)</span>
                </button>
              </>
            )}
          </>
        )}

        {activeTab === 'insert' && (
          <>
            {groupWrap(
              'Học liệu & Bố cục',
              <>
                <button type="button" onClick={onOpenImageGallery} className={btnCls()}>
                  <ImageIcon className="w-3.5 h-3.5 text-sky-600" />
                  <span>Ảnh (ImgBB)</span>
                </button>
                <button
                  type="button"
                  disabled={!hasActiveQuestion}
                  onClick={onOpenTableModal}
                  className={btnCls()}
                  title="Chèn bảng Markdown vào câu hỏi đang chọn"
                >
                  <TableIcon className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Bảng biểu</span>
                </button>
                <button type="button" onClick={onOpenPassageModal} className={btnCls()}>
                  <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Ngữ liệu đọc hiểu</span>
                </button>
                <button
                  type="button"
                  disabled={!hasActiveQuestion}
                  onClick={onOpenMediaModal}
                  className={btnCls()}
                >
                  <Film className="w-3.5 h-3.5 text-purple-600" />
                  <span>Âm thanh / Video</span>
                </button>
              </>
            )}
            {groupWrap(
              'Ngân hàng & Nhập đề',
              <>
                <button type="button" onClick={onOpenQuestionBank} className={btnCls()}>
                  <Database className="w-3.5 h-3.5 text-blue-600" />
                  <span>Ngân hàng câu hỏi</span>
                </button>
                <button type="button" onClick={onTriggerDocxImport} className={btnCls()}>
                  <FileUp className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Nhập Word (.docx)</span>
                </button>
                <button type="button" onClick={onOpenLoadExam} className={btnCls()}>
                  <FolderOpen className="w-3.5 h-3.5 text-amber-600" />
                  <span>Nạp đề / JSON</span>
                </button>
              </>
            )}
          </>
        )}

        {activeTab === 'config' && (
          <>
            {groupWrap(
              'Thông tin & Ma trận',
              <>
                <button type="button" onClick={onOpenMatrixSettings} className={btnCls()}>
                  <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Thông tin &amp; Ma trận</span>
                </button>
                <button type="button" onClick={onOpenLessonPicker} className={btnCls()}>
                  <Link2 className="w-3.5 h-3.5 text-sky-600" />
                  <span>Liên kết bài học</span>
                </button>
              </>
            )}
            {groupWrap(
              'Tệp & Mã đề',
              <>
                <button type="button" onClick={() => setViewMode('file_sheet')} className={btnCls(viewMode === 'file_sheet')}>
                  <FileText className="w-3.5 h-3.5 text-blue-600" />
                  <span>Tệp PDF &amp; Phiếu đáp án</span>
                </button>
                <button type="button" onClick={onOpenVariantModal} className={btnCls()}>
                  <Layers className="w-3.5 h-3.5 text-purple-600" />
                  <span>Nhiều mã đề</span>
                </button>
              </>
            )}
            {groupWrap(
              'An toàn & Dọn dẹp',
              <>
                <button type="button" onClick={onOpenProctoringModal} className={btnCls()}>
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                  <span>Giám sát thi</span>
                </button>
                <button type="button" onClick={onOpenClearModal} className={btnCls(false, 'rose')}>
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Xóa sạch đề</span>
                </button>
              </>
            )}
          </>
        )}

        {activeTab === 'ai' && (
          <>
            {groupWrap(
              'Sáng tạo nội dung AI',
              <>
                {onOpenAIGen && (
                  <button type="button" onClick={onOpenAIGen} className={btnCls(false, 'violet')}>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>AI Tạo đề</span>
                  </button>
                )}
                {onOpenAIExplanation && (
                  <button type="button" onClick={onOpenAIExplanation} className={btnCls()}>
                    <Wand2 className="w-3.5 h-3.5 text-indigo-600" />
                    <span>AI Tạo lời giải</span>
                  </button>
                )}
              </>
            )}
            {groupWrap(
              'Kiểm định & Chấm điểm',
              <>
                {onOpenAIReview && (
                  <button type="button" onClick={onOpenAIReview} className={btnCls(false, 'emerald')}>
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>
                      AI Thẩm định{auditScore !== undefined ? ` (${auditScore}/100)` : ''}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={!hasActiveQuestion}
                  onClick={onOpenRubricModal}
                  className={btnCls()}
                >
                  <Award className="w-3.5 h-3.5 text-amber-600" />
                  <span>Barem (Rubric)</span>
                </button>
              </>
            )}
          </>
        )}

        {activeTab === 'export' && (
          <>
            {groupWrap(
              'Xuất & Bản in',
              <>
                <button type="button" onClick={onOpenPdfPreview} className={btnCls()}>
                  <FileDown className="w-3.5 h-3.5 text-rose-600" />
                  <span>Xuất PDF / Bản in</span>
                </button>
                {onExportJson && (
                  <button type="button" onClick={onExportJson} className={btnCls()}>
                    <Download className="w-3.5 h-3.5 text-slate-600" />
                    <span>Tải JSON</span>
                  </button>
                )}
                {onTestInRunner && (
                  <button type="button" onClick={onTestInRunner} className={btnCls()}>
                    <Play className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Làm thử phòng thi</span>
                  </button>
                )}
              </>
            )}
            {groupWrap(
              'Theo dõi & Hỗ trợ',
              <>
                <button type="button" onClick={onOpenAnalytics} className={btnCls()}>
                  <BarChart3 className="w-3.5 h-3.5 text-blue-600" />
                  <span>Bài nộp &amp; Phổ điểm</span>
                </button>
                <button type="button" onClick={onOpenGuide} className={btnCls()}>
                  <HelpCircle className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Hướng dẫn</span>
                </button>
              </>
            )}
          </>
        )}
      </div>
    </header>
  );
};
