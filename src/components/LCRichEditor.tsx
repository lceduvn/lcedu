/**
 * LCRichEditor — Component soạn thảo dùng chung toàn hệ thống LC Edu
 *
 * Thiết kế: MỘT KHỐI DUY NHẤT — toolbar hiện khi focus (floating dạng pill bên trên),
 * không tách panel/frame riêng. Click vào vùng văn bản → toolbar trượt xuống nhẹ.
 *
 * Tính năng:
 * - Markdown + LaTeX realtime WYSIWYG (InlineMathMarkdownEditor)
 * - Toolbar floating xuất hiện khi focus: B / I / U / ~~ / `code` / $ / $$ / link / @
 * - @mention autocomplete
 * - Link popup nhẹ (overlay, không chiếm layout)
 */
import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Code,
  Link as LinkIcon,
  AtSign,
  X,
} from 'lucide-react';
import {
  InlineMathMarkdownEditor,
} from '../admin/edu/components/InlineMathMarkdownEditor';
import { fetchTagUserSuggestions } from '../status/services/statusService';

export interface LCRichEditorProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  minRows?: number;
  disabled?: boolean;
  variant?: 'light' | 'dark';
  className?: string;
  containerClassName?: string;
  /** Có hỗ trợ toolbar hay không (mặc định true) */
  showToolbar?: boolean;
  /** Có hỗ trợ @mention hay không (mặc định true) */
  enableMention?: boolean;
  ariaLabel?: string;
}

interface TagSuggestion { lcid: string; name: string; }

export const LCRichEditor: React.FC<LCRichEditorProps> = ({
  value,
  onChange,
  placeholder = 'Nhập nội dung (hỗ trợ $LaTeX$ và **Markdown**)...',
  minRows = 3,
  disabled = false,
  variant = 'light',
  className = '',
  containerClassName = '',
  showToolbar = true,
  enableMention = true,
  ariaLabel,
}) => {
  const [focused, setFocused] = useState(false);
  const [linkPopupOpen, setLinkPopupOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkText, setLinkText] = useState('');

  // @mention autocomplete
  const [mentionSuggestions, setMentionSuggestions] = useState<TagSuggestion[]>([]);
  const [showMentionMenu, setShowMentionMenu] = useState(false);
  const [mentionQuery, setMentionQuery] = useState('');
  const [mentionAtIndex, setMentionAtIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const isDark = variant === 'dark';

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setFocused(false);
        setLinkPopupOpen(false);
        setShowMentionMenu(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Insert wrap (append to end for now — works with token-based editor)
  const insertWrap = (open: string, close: string, sample = 'nội dung') => {
    const cur = value || '';
    const snippet = `${open}${sample}${close}`;
    onChange(cur ? `${cur} ${snippet}` : snippet);
  };

  const handleInsertLink = () => {
    if (!linkUrl.trim()) return;
    const display = linkText.trim() || linkUrl.trim();
    const md = `[${display}](${linkUrl.trim()})`;
    const cur = value || '';
    onChange(cur ? `${cur} ${md}` : md);
    setLinkUrl('');
    setLinkText('');
    setLinkPopupOpen(false);
  };

  // Detect @ mention
  const handleChange = useCallback(async (newVal: string) => {
    onChange(newVal);
    if (!enableMention) return;
    const atMatch = newVal.match(/@([a-zA-Z0-9_.]*)$/);
    if (atMatch) {
      const q = atMatch[1];
      setMentionQuery(q);
      setMentionAtIndex(newVal.lastIndexOf('@'));
      setShowMentionMenu(true);
      const suggestions = await fetchTagUserSuggestions(q);
      setMentionSuggestions(suggestions.slice(0, 6));
    } else {
      setShowMentionMenu(false);
      setMentionSuggestions([]);
    }
  }, [onChange, enableMention]);

  const handleSelectMention = (lcid: string) => {
    const before = value.slice(0, mentionAtIndex);
    const after = value.slice(mentionAtIndex + 1 + mentionQuery.length);
    onChange(before + '@' + lcid + ' ' + after);
    setShowMentionMenu(false);
    setMentionSuggestions([]);
  };

  // Toolbar button style (compact pill buttons)
  const tbBtn = (active = false) =>
    `inline-flex items-center justify-center w-6 h-6 rounded text-[11px] font-bold transition-all cursor-pointer shrink-0 ${
      active
        ? isDark ? 'bg-blue-600 text-white' : 'bg-blue-100 text-blue-700'
        : isDark
          ? 'text-slate-300 hover:bg-slate-700 hover:text-white'
          : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
    }`;

  const divider = <div className={`w-px h-3.5 mx-0.5 ${isDark ? 'bg-slate-700' : 'bg-slate-200'}`} />;

  const showBar = showToolbar && !disabled && (focused || linkPopupOpen);

  return (
    <div
      ref={containerRef}
      onFocus={() => setFocused(true)}
      className={`relative flex flex-col rounded-xl border transition-all ${
        isDark
          ? 'bg-slate-900 border-slate-700 text-slate-100'
          : focused
            ? 'bg-white border-blue-400 ring-2 ring-blue-100'
            : 'bg-white border-slate-200 hover:border-slate-300'
      } ${containerClassName}`}
    >
      {/* ── FLOATING TOOLBAR (xuất hiện khi focus) ── */}
      {showBar && (
        <div className={`flex items-center gap-0.5 px-2 py-1 border-b flex-wrap ${
          isDark ? 'bg-slate-800/80 border-slate-700' : 'bg-slate-50/90 border-slate-100'
        } rounded-t-xl`}>
          {/* Text formatting */}
          <button type="button" title="In đậm (**...**)" className={tbBtn()} onMouseDown={e => { e.preventDefault(); insertWrap('**', '**', 'đậm'); }}>
            <Bold size={12} />
          </button>
          <button type="button" title="In nghiêng (*...*)" className={tbBtn()} onMouseDown={e => { e.preventDefault(); insertWrap('*', '*', 'nghiêng'); }}>
            <Italic size={12} />
          </button>
          <button type="button" title="Gạch chân (__...__)  " className={tbBtn()} onMouseDown={e => { e.preventDefault(); insertWrap('__', '__', 'gạch chân'); }}>
            <Underline size={12} />
          </button>
          <button type="button" title="Gạch ngang (~~...~~)" className={tbBtn()} onMouseDown={e => { e.preventDefault(); insertWrap('~~', '~~', 'gạch ngang'); }}>
            <Strikethrough size={12} />
          </button>

          {divider}

          <button type="button" title="Code nội tuyến (`...`)" className={tbBtn()} onMouseDown={e => { e.preventDefault(); insertWrap('`', '`', 'code'); }}>
            <Code size={12} />
          </button>
          <button
            type="button"
            title="Công thức nội tuyến ($...$)"
            className={`${tbBtn()} font-mono`}
            onMouseDown={e => { e.preventDefault(); insertWrap('$', '$', 'x^2'); }}
          >
            $
          </button>
          <button
            type="button"
            title="Công thức khối ($$...$$)"
            className={`${tbBtn()} font-mono text-[10px]`}
            onMouseDown={e => { e.preventDefault(); insertWrap('$$\n', '\n$$', '\\frac{a}{b}'); }}
          >
            $$
          </button>

          {divider}

          <button
            type="button"
            title="Chèn liên kết [text](url)"
            className={tbBtn(linkPopupOpen)}
            onMouseDown={e => { e.preventDefault(); setLinkPopupOpen(p => !p); }}
          >
            <LinkIcon size={12} />
          </button>

          {enableMention && (
            <button
              type="button"
              title="Tag người dùng @lcid"
              className={tbBtn()}
              onMouseDown={e => {
                e.preventDefault();
                const cur = value || '';
                onChange(cur ? cur + ' @' : '@');
              }}
            >
              <AtSign size={12} />
            </button>
          )}

          {/* Link popup — inline trong toolbar */}
          {linkPopupOpen && (
            <>
              {divider}
              <div className="flex items-center gap-1 ml-1">
                <input
                  type="url"
                  value={linkUrl}
                  onChange={e => setLinkUrl(e.target.value)}
                  placeholder="https://..."
                  className={`px-2 py-0.5 rounded border text-[11px] w-36 focus:outline-none ${
                    isDark
                      ? 'bg-slate-900 border-slate-600 text-slate-100'
                      : 'bg-white border-slate-200 text-slate-800'
                  }`}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleInsertLink(); } }}
                />
                <input
                  type="text"
                  value={linkText}
                  onChange={e => setLinkText(e.target.value)}
                  placeholder="Nhãn (tuỳ chọn)"
                  className={`px-2 py-0.5 rounded border text-[11px] w-28 focus:outline-none ${
                    isDark
                      ? 'bg-slate-900 border-slate-600 text-slate-100'
                      : 'bg-white border-slate-200 text-slate-800'
                  }`}
                />
                <button
                  type="button"
                  onMouseDown={e => { e.preventDefault(); handleInsertLink(); }}
                  className="px-2 py-0.5 rounded bg-blue-600 text-white text-[11px] font-bold hover:bg-blue-700 cursor-pointer"
                >
                  Chèn
                </button>
                <button
                  type="button"
                  onMouseDown={e => { e.preventDefault(); setLinkPopupOpen(false); setLinkUrl(''); setLinkText(''); }}
                  className={`p-0.5 rounded cursor-pointer ${isDark ? 'text-slate-400' : 'text-slate-400 hover:text-slate-600'}`}
                >
                  <X size={11} />
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* ── EDITOR BODY ── */}
      <div className="relative">
        <InlineMathMarkdownEditor
          value={value}
          onChange={handleChange}
          placeholder={placeholder}
          isTextarea={true}
          rows={minRows}
          disabled={disabled}
          variant={variant}
          ariaLabel={ariaLabel}
          showQuickPreview={false}
          className={className}
          containerClassName="!border-0 !rounded-none !shadow-none !ring-0 focus-within:!ring-0"
        />

        {/* ── @MENTION DROPDOWN ── */}
        {showMentionMenu && mentionSuggestions.length > 0 && (
          <div className="absolute z-50 left-2 bottom-full mb-1 w-72 bg-white rounded-2xl shadow-lg border border-slate-200/80 overflow-hidden">
            <div className="px-3 py-1 text-[10px] font-black text-slate-400 uppercase tracking-wider border-b border-slate-100">
              Tag người dùng
            </div>
            {mentionSuggestions.map(s => (
              <button
                key={s.lcid}
                type="button"
                onMouseDown={e => { e.preventDefault(); handleSelectMention(s.lcid); }}
                className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-blue-50 text-left transition-colors"
              >
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-xs font-black shrink-0">
                  {s.lcid === 'LCAI' ? '🤖' : (s.lcid[0] || '?').toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-800 truncate">{s.name}</div>
                  <div className="text-[10px] text-slate-400 font-mono truncate">{s.lcid}</div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default LCRichEditor;
