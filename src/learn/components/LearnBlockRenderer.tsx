import React from 'react';
import type { LearnContentBlock } from '../types';
import { LatexRenderer } from '../../admin/edu/components/LatexRenderer';
import { LatexFigureRenderer } from './LatexFigureRenderer';
import { Info, Lightbulb, AlertTriangle, AlertCircle, Volume2, Video, Table as TableIcon } from 'lucide-react';

interface BlockRendererProps {
  block: LearnContentBlock;
  isEditable?: boolean;
}

/** Loại bỏ thẻ HTML thô (vd <p>...</p> từ LCRichEditor) để không bị in nguyên văn ra đề mục/đoạn văn */
function cleanHtmlText(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>\s*<p[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .trim();
}

export const LearnBlockRenderer: React.FC<BlockRendererProps> = ({ block }) => {
  switch (block.type) {
    case 'heading': {
      const level = block.level || 2;
      const alignClass = block.align ? `text-${block.align}` : 'text-left';
      const cleanContent = cleanHtmlText(block.content);
      if (level === 1) {
        return (
          <h1 className={`text-2xl sm:text-3xl font-extrabold text-slate-900 mt-6 mb-3 tracking-tight ${alignClass}`}>
            <LatexRenderer text={cleanContent} />
          </h1>
        );
      }
      if (level === 2) {
        return (
          <h2 className={`text-xl sm:text-2xl font-bold text-slate-800 mt-5 mb-2.5 border-b border-slate-200/80 pb-1.5 ${alignClass}`}>
            <LatexRenderer text={cleanContent} />
          </h2>
        );
      }
      if (level === 3) {
        return (
          <h3 className={`text-lg sm:text-xl font-semibold text-slate-800 mt-4 mb-2 ${alignClass}`}>
            <LatexRenderer text={cleanContent} />
          </h3>
        );
      }
      return (
        <h4 className={`text-base font-semibold text-slate-700 mt-3 mb-1.5 ${alignClass}`}>
          <LatexRenderer text={cleanContent} />
        </h4>
      );
    }

    case 'paragraph': {
      const alignClass = block.align ? `text-${block.align}` : 'text-left';
      const cleanContent = cleanHtmlText(block.content);
      return (
        <div className={`my-2.5 text-[15px] sm:text-base leading-relaxed text-slate-700 font-normal whitespace-pre-line ${alignClass}`}>
          <LatexRenderer text={cleanContent} />
        </div>
      );
    }

    case 'latex': {
      return (
        <div className="my-3 py-2 px-3 bg-slate-50 border border-slate-200/70 rounded-lg text-center overflow-x-auto">
          <LatexRenderer text={block.content.startsWith('$$') ? block.content : `$$${block.content}$$`} />
        </div>
      );
    }

    case 'latex-plot': {
      return (
        <LatexFigureRenderer
          code={block.content}
          diagramType={block.latexDiagramType || 'function-plot'}
          caption={block.caption}
        />
      );
    }

    case 'image': {
      return (
        <figure className="my-4 flex flex-col items-center">
          <div className="max-w-full rounded-xl overflow-hidden border border-slate-200 shadow-sm bg-slate-100">
            <img
              src={block.content}
              alt={block.altText || block.caption || 'Hình minh họa bài học'}
              className="max-h-[500px] w-auto object-contain select-none"
              loading="lazy"
              onError={(e) => {
                // Fallback nếu ảnh hỏng
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
          </div>
          {block.caption && (
            <figcaption className="text-xs text-slate-500 mt-2 font-medium italic text-center">
              {block.caption}
            </figcaption>
          )}
        </figure>
      );
    }

    case 'video': {
      const url = block.content.trim();
      let embedUrl = url;

      // Xử lý YouTube URL
      if (url.includes('youtube.com/watch') || url.includes('youtu.be/')) {
        const idMatch = url.match(/(?:v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{11})/);
        if (idMatch && idMatch[1]) {
          embedUrl = `https://www.youtube.com/embed/${idMatch[1]}`;
        }
      }

      const isIframe = embedUrl.includes('youtube.com') || embedUrl.includes('drive.google.com');

      return (
        <div className="my-4 rounded-xl overflow-hidden border border-slate-200 shadow-sm bg-black/5">
          <div className="flex items-center gap-2 px-3 py-2 bg-slate-100 border-b border-slate-200 text-xs font-semibold text-slate-600">
            <Video className="w-3.5 h-3.5 text-blue-600" />
            <span>Video Bài Giảng: {block.caption || 'Nội dung minh họa'}</span>
          </div>
          <div className="aspect-video w-full flex items-center justify-center bg-black">
            {isIframe ? (
              <iframe
                src={embedUrl}
                title={block.caption || 'Video bài giảng'}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <video
                src={embedUrl}
                controls
                className="w-full h-full max-h-[480px] object-contain"
              >
                Trình duyệt của bạn không hỗ trợ thẻ video.
              </video>
            )}
          </div>
        </div>
      );
    }

    case 'audio': {
      return (
        <div className="my-3 p-3.5 bg-gradient-to-r from-blue-50/80 to-indigo-50/80 border border-blue-200/80 rounded-xl shadow-xs">
          <div className="flex items-center gap-2 mb-2 text-xs font-semibold text-blue-800">
            <Volume2 className="w-4 h-4 text-blue-600 shrink-0" />
            <span>{block.caption || 'Âm thanh bài giảng / Phát âm mẫu'}</span>
          </div>
          <audio controls src={block.content} className="w-full h-10 outline-none">
            Trình duyệt không hỗ trợ phát âm thanh.
          </audio>
        </div>
      );
    }

    case 'table': {
      return (
        <div className="my-4 overflow-x-auto rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 border-b border-slate-200 text-xs font-semibold text-slate-600">
            <TableIcon className="w-3.5 h-3.5 text-slate-500" />
            <span>{block.caption || 'Bảng dữ liệu / Bảng so sánh'}</span>
          </div>
          <div className="p-3 bg-white">
            <LatexRenderer text={block.content} />
          </div>
        </div>
      );
    }

    case 'callout': {
      const type = block.calloutType || 'note';
      const configs = {
        note: {
          bg: 'bg-blue-50/70 border-blue-300 text-blue-900',
          icon: <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />,
          title: 'Ghi chú',
        },
        tip: {
          bg: 'bg-emerald-50/70 border-emerald-300 text-emerald-900',
          icon: <Lightbulb className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />,
          title: 'Mẹo nhớ nhanh',
        },
        important: {
          bg: 'bg-amber-50/70 border-amber-300 text-amber-900',
          icon: <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />,
          title: 'Kiến thức trọng tâm',
        },
        warning: {
          bg: 'bg-rose-50/70 border-rose-300 text-rose-900',
          icon: <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />,
          title: 'Lưu ý tránh nhầm lẫn',
        },
      };
      const cfg = configs[type] || configs.note;

      return (
        <div className={`my-3.5 p-3.5 rounded-xl border flex gap-3 ${cfg.bg}`}>
          {cfg.icon}
          <div className="flex-1 text-sm leading-relaxed">
            <div className="font-bold text-xs uppercase tracking-wider mb-1 opacity-90">
              {cfg.title}
            </div>
            <LatexRenderer text={block.content} />
          </div>
        </div>
      );
    }

    case 'code': {
      return (
        <pre className="my-3 p-3 bg-slate-900 text-slate-100 rounded-xl font-mono text-xs overflow-x-auto leading-relaxed border border-slate-800">
          <code>{block.content}</code>
        </pre>
      );
    }

    default:
      return (
        <div className="my-2 text-slate-700">
          <LatexRenderer text={block.content} />
        </div>
      );
  }
};
