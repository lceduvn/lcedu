import React from 'react';
import type { LearnContentBlock } from '../types';
import {
  ListTree,
  FileText,
  Type,
  Code,
  Activity,
  Table as TableIcon,
  Sparkles,
  Image as ImageIcon,
  Video,
  Volume2,
  Paperclip,
  CheckCircle2,
  Trash2,
  Upload,
  Layers,
} from 'lucide-react';

interface LessonOutlineSidebarProps {
  blocks: LearnContentBlock[];
  activeBlockId: string | null;
  onSelectBlock: (id: string) => void;
  originalDocument: {
    fileUrl: string;
    fileName: string;
    fileType: 'pdf' | 'docx' | 'pptx' | 'doc' | 'ppt';
    fileSize?: number;
    displayMode: 'embed' | 'blocks' | 'both';
    allowDownload?: boolean;
  } | null;
  onUploadDoc: () => void;
  onAttachUrl?: (url: string) => void;
  onRemoveDoc: () => void;
  onChangeDisplayMode: (mode: 'embed' | 'blocks' | 'both') => void;
  onToggleAllowDownload?: (allowed: boolean) => void;
  isUploadingDoc?: boolean;
  uploadProgress?: { percent: number; text: string } | null;
}

export const LessonOutlineSidebar: React.FC<LessonOutlineSidebarProps> = ({
  blocks,
  activeBlockId,
  onSelectBlock,
  originalDocument,
  onUploadDoc,
  onAttachUrl,
  onRemoveDoc,
  onChangeDisplayMode,
  onToggleAllowDownload,
  isUploadingDoc = false,
  uploadProgress = null,
}) => {
  const [urlInput, setUrlInput] = React.useState('');
  // Trích xuất các mục tiêu đề H1-H3 để làm mục lục
  const headings = blocks.filter((b) => b.type === 'heading');

  const getBlockIcon = (type: string) => {
    switch (type) {
      case 'heading':
        return <Type className="w-3.5 h-3.5 text-blue-600" />;
      case 'latex':
        return <Code className="w-3.5 h-3.5 text-purple-600" />;
      case 'latex-plot':
        return <Activity className="w-3.5 h-3.5 text-indigo-600" />;
      case 'table':
        return <TableIcon className="w-3.5 h-3.5 text-emerald-600" />;
      case 'callout':
        return <Sparkles className="w-3.5 h-3.5 text-amber-600" />;
      case 'image':
        return <ImageIcon className="w-3.5 h-3.5 text-rose-600" />;
      case 'video':
        return <Video className="w-3.5 h-3.5 text-red-600" />;
      case 'audio':
        return <Volume2 className="w-3.5 h-3.5 text-cyan-600" />;
      default:
        return <FileText className="w-3.5 h-3.5 text-slate-500" />;
    }
  };

  return (
    <aside className="w-72 lg:w-80 h-full flex flex-col bg-white/95 border-r border-slate-200/90 shadow-2xs select-none">
      {/* Header Mục Lục */}
      <div className="p-3.5 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
            <ListTree className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
            Mục Lục & Khối ({blocks.length})
          </span>
        </div>
      </div>

      {/* Nội dung danh sách cuộn độc lập */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {/* Khối quản lý tệp gốc đính kèm */}
        <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200/80">
          <div className="flex items-center justify-between gap-1 mb-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <Paperclip className="w-3.5 h-3.5 text-blue-600" />
              <span>Tệp Gốc Đính Kèm</span>
            </div>
            {originalDocument && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase">
                {originalDocument.fileType}
              </span>
            )}
          </div>

          {!originalDocument ? (
            <div className="space-y-2">
              <button
                type="button"
                onClick={onUploadDoc}
                disabled={isUploadingDoc}
                className="w-full py-2 px-3 bg-white hover:bg-blue-50/50 border border-dashed border-slate-300 hover:border-blue-400 rounded-xl text-xs font-bold text-slate-600 hover:text-blue-700 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Upload className="w-3.5 h-3.5 text-blue-600" />
                <span>{isUploadingDoc ? 'Đang tải tệp lên...' : 'Tải file DOCX / PPTX / PDF'}</span>
              </button>

              {/* Thanh Loading Tiến độ tải file */}
              {isUploadingDoc && (
                <div className="p-2.5 bg-blue-50/90 border border-blue-200 rounded-xl space-y-1 animate-in fade-in duration-200">
                  <div className="flex items-center justify-between text-[11px] font-bold text-blue-900">
                    <span className="truncate max-w-[140px]">{uploadProgress?.text || 'Đang xử lý tệp...'}</span>
                    <span>{uploadProgress?.percent ?? 0}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-blue-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-blue-500 to-indigo-600 rounded-full transition-all duration-300"
                      style={{ width: `${uploadProgress?.percent ?? 5}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center gap-1">
                <input
                  type="url"
                  placeholder="Hoặc dán liên kết Google Drive, OneDrive, HTTPS..."
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && urlInput.trim()) {
                      onAttachUrl?.(urlInput.trim());
                      setUrlInput('');
                    }
                  }}
                  className="flex-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-[11px] text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  disabled={!urlInput.trim()}
                  onClick={() => {
                    if (urlInput.trim()) {
                      onAttachUrl?.(urlInput.trim());
                      setUrlInput('');
                    }
                  }}
                  className="px-2 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white rounded-lg text-[11px] font-bold cursor-pointer transition-all"
                  title="Đính kèm liên kết"
                >
                  Gắn
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-1 text-xs text-slate-800 font-semibold bg-white p-2 rounded-xl border border-slate-200">
                <span className="truncate max-w-[170px]" title={originalDocument.fileName}>
                  {originalDocument.fileName}
                </span>
                <button
                  type="button"
                  onClick={onRemoveDoc}
                  aria-label="Gỡ tệp"
                  className="p-1 text-slate-400 hover:text-rose-600 rounded-md cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">
                  Chế độ hiển thị:
                </label>
                <select
                  value={originalDocument.displayMode}
                  onChange={(e) => onChangeDisplayMode(e.target.value as any)}
                  className="w-full px-2 py-1 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none"
                >
                  <option value="both">Cả hai (Có tab chuyển)</option>
                  <option value="embed">Chỉ hiện file gốc</option>
                  <option value="blocks">Chỉ hiện bài A4</option>
                </select>
              </div>

              {/* Tùy chọn cho phép tải file */}
              <div className="pt-1 border-t border-slate-100 flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-slate-700 block">Cho phép tải tệp</span>
                  <span className="text-[9px] text-slate-400 block">Học sinh được tải file gốc về máy</span>
                </div>
                <input
                  type="checkbox"
                  checked={!!originalDocument.allowDownload}
                  onChange={(e) => onToggleAllowDownload?.(e.target.checked)}
                  className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500 cursor-pointer"
                />
              </div>
            </div>
          )}
        </div>

        {/* Mục lục tiêu đề bài giảng */}
        {headings.length > 0 && (
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block mb-2 px-1">
              Phác thảo tiêu đề (Outline)
            </span>
            <div className="space-y-1">
              {headings.map((h, i) => (
                <div
                  key={h.id}
                  onClick={() => onSelectBlock(h.id)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer transition-all ${
                    h.level === 1
                      ? 'pl-2 text-slate-900 bg-slate-100/80 font-bold'
                      : h.level === 2
                      ? 'pl-4 text-slate-700 hover:bg-slate-50'
                      : 'pl-6 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span className="text-[10px] text-blue-600 font-bold shrink-0">H{h.level}</span>
                  <span className="truncate">{h.content || `Tiêu đề ${i + 1}`}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Danh sách toàn bộ các khối nội dung */}
        <div>
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block mb-2 px-1">
            Cấu trúc khối trang A4
          </span>
          <div className="space-y-1">
            {blocks.map((b, index) => (
              <div
                key={b.id}
                onClick={() => onSelectBlock(b.id)}
                className={`px-2.5 py-2 rounded-xl text-xs flex items-center justify-between gap-2 cursor-pointer transition-all ${
                  activeBlockId === b.id
                    ? 'bg-blue-50 border border-blue-200 text-blue-900 font-bold'
                    : 'hover:bg-slate-50 text-slate-700 border border-transparent'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-4 h-4 rounded-full bg-slate-100 text-slate-500 text-[10px] font-bold flex items-center justify-center shrink-0">
                    {index + 1}
                  </span>
                  {getBlockIcon(b.type)}
                  <span className="truncate text-xs">
                    {b.content
                      ? b.content.replace(/<[^>]*>?/gm, '').slice(0, 24)
                      : `Khối ${b.type}`}
                  </span>
                </div>
                <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">
                  {b.type === 'latex-plot' ? 'Plot' : b.type}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
};
