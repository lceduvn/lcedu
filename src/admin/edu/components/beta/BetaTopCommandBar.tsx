import React from 'react';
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
} from 'lucide-react';

export type BetaViewMode = 'edit' | 'split' | 'preview' | 'json';

interface BetaTopCommandBarProps {
  pubTitle: string;
  setPubTitle: (val: string) => void;
  pubSubject: string;
  pubClass: string;
  questionCount: number;
  viewMode: BetaViewMode;
  setViewMode: (mode: BetaViewMode) => void;
  isRailOpen: boolean;
  onToggleRail: () => void;
  isMetaOpen: boolean;
  onToggleMeta: () => void;
  onOpenAIGen?: () => void;
  onOpenAIReview?: () => void;
  onOpenPdfPreview?: () => void;
  onTestInRunner?: () => void;
  onSave?: () => void;
  onPublish?: () => void;
  isPublishing?: boolean;
  onExitBeta: () => void;
}

export const BetaTopCommandBar: React.FC<BetaTopCommandBarProps> = ({
  pubTitle,
  setPubTitle,
  pubSubject,
  pubClass,
  questionCount,
  viewMode,
  setViewMode,
  isRailOpen,
  onToggleRail,
  isMetaOpen,
  onToggleMeta,
  onOpenAIGen,
  onOpenAIReview,
  onOpenPdfPreview,
  onTestInRunner,
  onSave,
  onPublish,
  isPublishing = false,
  onExitBeta,
}) => {
  const viewModes: { id: BetaViewMode; label: string; icon: React.ReactNode }[] = [
    { id: 'edit', label: 'Soạn thảo', icon: <Edit3 className="w-3.5 h-3.5" /> },
    { id: 'split', label: 'Chia đôi', icon: <Columns2 className="w-3.5 h-3.5" /> },
    { id: 'preview', label: 'Xem trước', icon: <Eye className="w-3.5 h-3.5" /> },
    { id: 'json', label: 'JSON', icon: <Code className="w-3.5 h-3.5" /> },
  ];

  return (
    <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
      {/* Left: Rail toggle, Beta badge, Title */}
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <button
          type="button"
          onClick={onToggleRail}
          aria-label={isRailOpen ? 'Thu gọn danh sách câu hỏi' : 'Mở danh sách câu hỏi'}
          className="p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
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
          className="min-w-0 flex-1 max-w-sm px-2.5 py-1 text-sm font-semibold text-slate-900 bg-transparent border border-transparent hover:border-slate-200 focus:border-indigo-400 focus:bg-white rounded-lg outline-none transition-colors truncate"
        />

        <div className="hidden xl:flex items-center gap-1.5 text-xs text-slate-500 shrink-0">
          {pubSubject && (
            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium">
              {pubSubject}
            </span>
          )}
          {pubClass && (
            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium">
              {pubClass}
            </span>
          )}
          <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-semibold">
            {questionCount} câu
          </span>
        </div>
      </div>

      {/* Center: View Mode Segmented Control */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100/90 border border-slate-200/70">
        {viewModes.map((m) => {
          const active = viewMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setViewMode(m.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                active
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {m.icon}
              <span className="hidden sm:inline">{m.label}</span>
            </button>
          );
        })}
      </div>

      {/* Right: Meta, PDF, AI, Save, Publish, Exit Beta */}
      <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
        <button
          type="button"
          onClick={onToggleMeta}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
            isMetaOpen
              ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Thông tin nhanh</span>
        </button>

        {onOpenPdfPreview && (
          <button
            type="button"
            onClick={onOpenPdfPreview}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5 text-rose-600" />
            <span className="hidden md:inline">Xuất PDF</span>
          </button>
        )}

        {onOpenAIGen && (
          <button
            type="button"
            onClick={onOpenAIGen}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-violet-50 text-violet-700 border border-violet-200 hover:bg-violet-100 transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Tạo đề AI</span>
          </button>
        )}

        {onOpenAIReview && (
          <button
            type="button"
            onClick={onOpenAIReview}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Thẩm định</span>
          </button>
        )}

        {onTestInRunner && (
          <button
            type="button"
            onClick={onTestInRunner}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 text-emerald-600" />
            <span className="hidden lg:inline">Làm thử</span>
          </button>
        )}

        {onSave && (
          <button
            type="button"
            disabled={isPublishing}
            onClick={onSave}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Lưu</span>
          </button>
        )}

        {onPublish && (
          <button
            type="button"
            disabled={isPublishing}
            onClick={onPublish}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 shadow-xs disabled:opacity-50 transition-colors cursor-pointer"
          >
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
    </header>
  );
};
