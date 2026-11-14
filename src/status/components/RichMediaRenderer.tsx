import React, { useMemo, useState } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { Bot, Sparkles, ExternalLink, Play, Image as ImageIcon, Volume2, X } from 'lucide-react';
import type { PostMediaItem } from '../types';

interface RichMediaRendererProps {
  content: string;
  media?: PostMediaItem[];
  className?: string;
  onNavigateLcid?: (lcid: string) => void;
}

export const RichMediaRenderer: React.FC<RichMediaRendererProps> = ({
  content,
  media,
  className = '',
  onNavigateLcid,
}) => {
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);

  // Parse text content into tokens (Math, Tag, Markdown)
  const renderedHtml = useMemo(() => {
    if (!content) return '';
    try {
      return renderMixedContent(content);
    } catch {
      return escapeHtml(content);
    }
  }, [content]);

  const handleContainerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = (e.target as HTMLElement)?.closest('[data-lcid-mention]');
    if (target) {
      e.preventDefault();
      const lcid = target.getAttribute('data-lcid-mention');
      if (lcid && onNavigateLcid) {
        onNavigateLcid(lcid);
      } else if (lcid && (window as any).navigateTo) {
        (window as any).navigateTo(`/status/${lcid}`);
      }
    }
  };

  return (
    <div className={`space-y-3 ${className}`}>
      {/* Text with Math, Markdown & Mentions */}
      {content && (
        <div
          onClick={handleContainerClick}
          className="text-[14px] sm:text-[15px] leading-relaxed text-slate-800 break-words font-medium"
          dangerouslySetInnerHTML={{ __html: renderedHtml }}
        />
      )}

      {/* Media Attachments Gallery */}
      {media && media.length > 0 && (
        <div className={`grid gap-2.5 pt-1 ${media.length === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
          {media.map((item, idx) => {
            const isYt = item.type === 'youtube' || isYouTubeUrl(item.url);
            const isVid = item.type === 'video' || isVideoUrl(item.url);
            const isAud = item.type === 'audio' || isAudioUrl(item.url);

            if (isYt) {
              const embedUrl = getYouTubeEmbedUrl(item.url);
              return (
                <div key={idx} className="relative aspect-video rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-black">
                  {embedUrl ? (
                    <iframe
                      src={embedUrl}
                      title={item.caption || 'YouTube video'}
                      className="w-full h-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center w-full h-full text-white bg-slate-800 hover:bg-slate-700 transition-colors gap-2 text-sm font-bold"
                    >
                      <Play size={20} className="text-red-500 fill-red-500" />
                      <span>Xem video trên YouTube</span>
                      <ExternalLink size={14} />
                    </a>
                  )}
                </div>
              );
            }

            if (isVid) {
              return (
                <div key={idx} className="rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-black">
                  <video
                    src={item.url}
                    controls
                    className="w-full max-h-[380px] object-contain"
                    preload="metadata"
                  >
                    Trình duyệt của bạn không hỗ trợ thẻ video.
                  </video>
                  {item.caption && (
                    <p className="p-2 text-xs text-slate-500 bg-white font-medium italic border-t border-slate-100">
                      {item.caption}
                    </p>
                  )}
                </div>
              );
            }

            if (isAud) {
              return (
                <div key={idx} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 shadow-xs flex flex-col gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                    <div className="w-6 h-6 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center">
                      <Volume2 size={13} />
                    </div>
                    <span>{item.caption || 'Âm thanh đính kèm'}</span>
                  </div>
                  <audio src={item.url} controls className="w-full h-8" preload="metadata">
                    Trình duyệt không hỗ trợ audio.
                  </audio>
                </div>
              );
            }

            // Image fallback
            return (
              <div
                key={idx}
                className="relative rounded-2xl overflow-hidden border border-slate-200/80 shadow-xs bg-slate-100 group cursor-pointer"
                onClick={() => setLightboxImg(item.url)}
              >
                <img
                  src={item.url}
                  alt={item.caption || 'Hình ảnh đính kèm'}
                  className="w-full max-h-[460px] object-cover group-hover:scale-[1.01] transition-transform duration-200"
                  loading="lazy"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/15 transition-colors flex items-center justify-center">
                  <span className="opacity-0 group-hover:opacity-100 transition-opacity bg-black/70 text-white text-xs font-bold px-3 py-1.5 rounded-full flex items-center gap-1.5 shadow-md">
                    <ImageIcon size={13} />
                    <span>Xem phóng to</span>
                  </span>
                </div>
                {item.caption && (
                  <p className="p-2.5 text-xs text-slate-600 bg-white/95 backdrop-blur-xs font-medium border-t border-slate-100">
                    {item.caption}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Lightbox Modal */}
      {lightboxImg && (
        <div
          className="fixed inset-0 z-[100050] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in"
          onClick={() => setLightboxImg(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxImg(null)}
            className="absolute top-5 right-5 p-2 rounded-full bg-white/20 text-white hover:bg-white/30 transition-colors cursor-pointer"
            title="Đóng"
          >
            <X size={22} />
          </button>
          <img
            src={lightboxImg}
            alt="Enlarged"
            className="max-w-[95vw] max-h-[90vh] object-contain rounded-2xl shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
};

// ─── Helpers: URLs ────────────────────────────────────────────────────────────

export function getYouTubeEmbedUrl(url?: string): string | null {
  if (!url) return null;
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  return match && match[2].length === 11
    ? `https://www.youtube-nocookie.com/embed/${match[2]}`
    : null;
}

export function isYouTubeUrl(url?: string): boolean {
  if (!url) return false;
  return /youtube\.com|youtu\.be/i.test(url);
}

export function isVideoUrl(url?: string): boolean {
  if (!url) return false;
  return /\.(mp4|webm|ogg|mov)($|\?)/i.test(url);
}

export function isAudioUrl(url?: string): boolean {
  if (!url) return false;
  return /\.(mp3|wav|ogg|m4a|aac)($|\?)/i.test(url);
}

export function isImageUrl(url?: string): boolean {
  if (!url) return false;
  return /\.(jpg|jpeg|png|webp|gif|svg)($|\?)/i.test(url) || url.startsWith('data:image/');
}

// ─── Content Parser (Math + Markdown + Mentions) ──────────────────────────────

function renderMixedContent(input: string): string {
  const tokens: Array<{ type: 'display' | 'inline' | 'text'; content: string }> = [];
  let i = 0;

  while (i < input.length) {
    // 1. $$...$$
    if (input.startsWith('$$', i)) {
      const end = input.indexOf('$$', i + 2);
      if (end !== -1) {
        tokens.push({ type: 'display', content: input.slice(i + 2, end) });
        i = end + 2;
        continue;
      }
    }

    // 2. \[...\]
    if (input.startsWith('\\[', i)) {
      const end = input.indexOf('\\]', i + 2);
      if (end !== -1) {
        tokens.push({ type: 'display', content: input.slice(i + 2, end) });
        i = end + 2;
        continue;
      }
    }

    // 3. \(...\)
    if (input.startsWith('\\(', i)) {
      const end = input.indexOf('\\)', i + 2);
      if (end !== -1) {
        tokens.push({ type: 'inline', content: input.slice(i + 2, end) });
        i = end + 2;
        continue;
      }
    }

    // 4. $...$ (inline math)
    if (input[i] === '$' && !input.startsWith('$$', i)) {
      const end = findClosingDollar(input, i + 1);
      if (end !== -1) {
        tokens.push({ type: 'inline', content: input.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }

    // 5. Plain text
    const last = tokens[tokens.length - 1];
    if (last && last.type === 'text') {
      last.content += input[i];
    } else {
      tokens.push({ type: 'text', content: input[i] });
    }
    i++;
  }

  return tokens
    .map((token) => {
      if (token.type === 'text') {
        return processMarkdownAndMentions(token.content);
      }
      try {
        return katex.renderToString(token.content.trim(), {
          displayMode: token.type === 'display',
          throwOnError: false,
          output: 'htmlAndMathml',
        });
      } catch {
        return escapeHtml(token.content);
      }
    })
    .join('');
}

function processMarkdownAndMentions(rawText: string): string {
  if (!rawText) return '';

  let safe = escapeHtml(rawText);

  // Parse @LCAI special badge
  safe = safe.replace(
    /@LCAI\b/gi,
    '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-black bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-white shadow-xs shadow-indigo-300/40 select-none cursor-pointer"><span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>🤖 @LCAI</span>'
  );

  // Parse @username mentions -> data-lcid-mention for click event
  safe = safe.replace(
    /@([a-zA-Z0-9_.]+)/g,
    '<span data-lcid-mention="$1" class="inline-flex items-center gap-0.5 font-bold text-blue-600 hover:text-blue-700 bg-blue-50/80 hover:bg-blue-100/90 px-1.5 py-0.5 rounded-md cursor-pointer transition-colors border border-blue-200/60 select-none">@$1</span>'
  );

  // Headers
  safe = safe.replace(/^### (.*$)/gim, '<h4 class="text-xs font-black text-slate-800 mt-2 mb-1">$1</h4>');
  safe = safe.replace(/^## (.*$)/gim, '<h3 class="text-sm font-black text-slate-900 mt-2.5 mb-1">$1</h3>');
  safe = safe.replace(/^# (.*$)/gim, '<h2 class="text-base font-black text-slate-900 mt-3 mb-1.5">$1</h2>');

  // Blockquotes
  safe = safe.replace(/^> (.*$)/gim, '<blockquote class="border-l-4 border-blue-500 pl-3 my-1.5 italic text-slate-600 bg-slate-50/70 py-1 rounded-r">$1</blockquote>');

  // Bold & Italic
  safe = safe.replace(/\*\*\*(.*?)\*\*\*/g, '<strong class="font-extrabold text-slate-900"><em>$1</em></strong>');
  safe = safe.replace(/\*\*(.*?)\*\*/g, '<strong class="font-extrabold text-slate-900">$1</strong>');
  safe = safe.replace(/\*(.*?)\*/g, '<em class="italic text-slate-700">$1</em>');

  // Underline & Strikethrough
  safe = safe.replace(/__(.*?)__/g, '<u class="underline decoration-slate-400 decoration-1">$1</u>');
  safe = safe.replace(/~~(.*?)~~/g, '<del class="line-through opacity-75">$1</del>');

  // Inline code
  safe = safe.replace(/`([^`]+)`/g, '<code class="px-1.5 py-0.5 rounded-md bg-slate-100 text-rose-600 font-mono text-[12px] font-semibold border border-slate-200/60">$1</code>');

  // Bullet lists
  safe = safe.replace(/^[-*] (.*$)/gim, '<div class="flex items-start gap-2 ml-1 my-0.5"><span class="text-blue-500 font-bold select-none leading-tight">•</span><span>$1</span></div>');

  // Numbered lists
  safe = safe.replace(/^(\d+)\. (.*$)/gim, '<div class="flex items-start gap-1.5 ml-1 my-0.5"><span class="text-blue-600 font-mono font-bold text-[11px] select-none">$1.</span><span>$2</span></div>');

  // Links: [text](url)
  safe = safe.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-blue-600 hover:text-blue-700 underline font-semibold inline-flex items-center gap-0.5">$1</a>');

  // Line breaks
  safe = safe.replace(/\n/g, '<br/>');

  return safe;
}

function findClosingDollar(str: string, startIndex: number): number {
  for (let idx = startIndex; idx < str.length; idx++) {
    if (str[idx] === '$' && str[idx - 1] !== '\\') {
      if (str[idx + 1] === '$') continue;
      return idx;
    }
  }
  return -1;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
