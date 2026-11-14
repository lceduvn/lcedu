import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import {
  Code,
  Eye,
  Check,
  Edit3,
} from 'lucide-react';

export type RichTokenType =
  | 'latex_block'   // $$...$$ or \[...\]
  | 'latex_inline'  // $...$ or \(...\)
  | 'md_bold'       // **...** or ***...***
  | 'md_italic'     // *...*
  | 'md_strike'     // ~~...~~
  | 'md_code'       // `...`
  | 'md_underline'  // __...__
  | 'text';         // plain text

export interface RichToken {
  id: string;
  type: RichTokenType;
  raw: string;      // Raw characters including delimiters, e.g. "$x^2$", "**đúng**"
  content: string;  // Inner content without delimiters, e.g. "x^2", "đúng"
}

export interface InlineMathMarkdownEditorProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  isTextarea?: boolean;
  rows?: number;
  className?: string;
  containerClassName?: string;
  showQuickPreview?: boolean;
  ariaLabel?: string;
  variant?: 'light' | 'dark';
  disabled?: boolean;
}

/**
 * Tokenize string into LaTeX formulas ($...$, $$...$$), Markdown tags, and plain text.
 * Bijective & 100% lossless: tokens.map(t => t.raw).join('') === text
 */
export function tokenizeRichContent(text: string): RichToken[] {
  if (!text) return [];
  const tokens: RichToken[] = [];
  let i = 0;
  let textBuffer = '';
  let tokenCounter = 0;

  const flushText = () => {
    if (textBuffer) {
      tokens.push({
        id: `txt_${tokenCounter++}_${Math.random().toString(36).slice(2, 6)}`,
        type: 'text',
        raw: textBuffer,
        content: textBuffer,
      });
      textBuffer = '';
    }
  };

  while (i < text.length) {
    // 1. Block Math: $$...$$
    if (text.startsWith('$$', i)) {
      const end = text.indexOf('$$', i + 2);
      if (end !== -1 && end > i + 1) {
        flushText();
        const raw = text.slice(i, end + 2);
        tokens.push({
          id: `math_blk_${tokenCounter++}`,
          type: 'latex_block',
          raw,
          content: text.slice(i + 2, end),
        });
        i = end + 2;
        continue;
      }
    }

    // 2. Display Math: \[...\]
    if (text.startsWith('\\[', i)) {
      const end = text.indexOf('\\]', i + 2);
      if (end !== -1) {
        flushText();
        const raw = text.slice(i, end + 2);
        tokens.push({
          id: `math_blk_${tokenCounter++}`,
          type: 'latex_block',
          raw,
          content: text.slice(i + 2, end),
        });
        i = end + 2;
        continue;
      }
    }

    // 3. Inline Math: \(...\)
    if (text.startsWith('\\(', i)) {
      const end = text.indexOf('\\)', i + 2);
      if (end !== -1) {
        flushText();
        const raw = text.slice(i, end + 2);
        tokens.push({
          id: `math_inl_${tokenCounter++}`,
          type: 'latex_inline',
          raw,
          content: text.slice(i + 2, end),
        });
        i = end + 2;
        continue;
      }
    }

    // 4. Inline Math: $...$
    if (text[i] === '$' && (i === 0 || text[i - 1] !== '\\')) {
      const end = findClosingDollar(text, i + 1);
      if (end !== -1 && end > i + 1) {
        flushText();
        const raw = text.slice(i, end + 1);
        tokens.push({
          id: `math_inl_${tokenCounter++}`,
          type: 'latex_inline',
          raw,
          content: text.slice(i + 1, end),
        });
        i = end + 1;
        continue;
      }
    }

    // 5. Markdown Bold: **...**
    if (text.startsWith('**', i)) {
      const end = text.indexOf('**', i + 2);
      if (end !== -1 && end > i + 2) {
        flushText();
        const raw = text.slice(i, end + 2);
        tokens.push({
          id: `md_bold_${tokenCounter++}`,
          type: 'md_bold',
          raw,
          content: text.slice(i + 2, end),
        });
        i = end + 2;
        continue;
      }
    }

    // 6. Markdown Underline: __...__
    if (text.startsWith('__', i)) {
      const end = text.indexOf('__', i + 2);
      if (end !== -1 && end > i + 2) {
        flushText();
        const raw = text.slice(i, end + 2);
        tokens.push({
          id: `md_un_${tokenCounter++}`,
          type: 'md_underline',
          raw,
          content: text.slice(i + 2, end),
        });
        i = end + 2;
        continue;
      }
    }

    // 7. Markdown Strikethrough: ~~...~~
    if (text.startsWith('~~', i)) {
      const end = text.indexOf('~~', i + 2);
      if (end !== -1 && end > i + 2) {
        flushText();
        const raw = text.slice(i, end + 2);
        tokens.push({
          id: `md_st_${tokenCounter++}`,
          type: 'md_strike',
          raw,
          content: text.slice(i + 2, end),
        });
        i = end + 2;
        continue;
      }
    }

    // 8. Inline Code: `...`
    if (text[i] === '`') {
      const end = text.indexOf('`', i + 1);
      if (end !== -1 && end > i + 1) {
        flushText();
        const raw = text.slice(i, end + 1);
        tokens.push({
          id: `md_cd_${tokenCounter++}`,
          type: 'md_code',
          raw,
          content: text.slice(i + 1, end),
        });
        i = end + 1;
        continue;
      }
    }

    // 9. Italic: *...*
    if (text[i] === '*' && text[i + 1] !== '*' && (i === 0 || text[i - 1] !== '*')) {
      let end = -1;
      for (let j = i + 1; j < text.length; j++) {
        if (text[j] === '*' && text[j - 1] !== '\\' && text[j + 1] !== '*' && text[j - 1] !== '*') {
          end = j;
          break;
        }
      }
      if (end !== -1 && end > i + 1) {
        flushText();
        const raw = text.slice(i, end + 1);
        tokens.push({
          id: `md_it_${tokenCounter++}`,
          type: 'md_italic',
          raw,
          content: text.slice(i + 1, end),
        });
        i = end + 1;
        continue;
      }
    }

    textBuffer += text[i];
    i++;
  }

  flushText();
  return tokens;
}

function findClosingDollar(str: string, startIndex: number): number {
  for (let idx = startIndex; idx < str.length; idx++) {
    if (str[idx] === '$' && str[idx - 1] !== '\\') {
      if (str[idx + 1] === '$') continue;
      if (idx === startIndex) continue;
      return idx;
    }
  }
  return -1;
}

function renderKatexSafe(formula: string, displayMode: boolean): string {
  try {
    return katex.renderToString(formula.trim(), {
      displayMode,
      throwOnError: false,
      output: 'htmlAndMathml',
    });
  } catch {
    return escapeHtml(formula);
  }
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * InlineMathMarkdownEditor:
 * - Load trực tiếp LaTeX ($...$, $$...$$) và Markdown (**đậm**, *nghiêng*, `code`) ngay khi viết xong cú pháp.
 * - Khi bấm vào đúng chỗ LaTeX hay Markdown đó thì mới chuyển thành ký tự thô để chỉnh sửa.
 * - Tự động render trở lại khi bấm ra ngoài hoặc nhấn Enter/Escape.
 * - Hỗ trợ cả chế độ gõ mã nguồn thô (Raw) cho giáo viên dán dữ liệu hàng loạt.
 */
export const InlineMathMarkdownEditor: React.FC<InlineMathMarkdownEditorProps> = ({
  value,
  onChange,
  placeholder = 'Bấm để nhập nội dung (hỗ trợ công thức $...$ và Markdown)...',
  isTextarea = false,
  rows = 2,
  className = '',
  containerClassName = '',
  showQuickPreview = true,
  ariaLabel,
  variant = 'light',
  disabled = false,
}) => {
  // Mode: 'live' (WYSIWYG click-to-edit) vs 'raw' (raw textarea)
  const [mode, setMode] = useState<'live' | 'raw'>('live');

  // Currently active token index being edited as raw characters
  const [editingTokenIndex, setEditingTokenIndex] = useState<number | null>(null);
  const [editingRawValue, setEditingRawValue] = useState<string>('');

  // Trailing input for typing continuous text at the end
  const [trailingInput, setTrailingInput] = useState<string>('');
  const [isTrailingActive, setIsTrailingActive] = useState<boolean>(false);

  // References
  const inlineInputRef = useRef<HTMLInputElement>(null);
  const trailingInputRef = useRef<HTMLInputElement>(null);
  const rawTextareaRef = useRef<HTMLTextAreaElement>(null);

  // Tokenize value
  const tokens = useMemo(() => tokenizeRichContent(value || ''), [value]);

  // Focus inline input when editing token changes
  useEffect(() => {
    if (editingTokenIndex !== null && inlineInputRef.current) {
      inlineInputRef.current.focus();
      const len = editingRawValue.length;
      inlineInputRef.current.setSelectionRange(0, len);
    }
  }, [editingTokenIndex]);

  // Click on rendered token (LaTeX or Markdown or text)
  const handleTokenClick = (idx: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (disabled) return;
    setEditingTokenIndex(idx);
    setEditingRawValue(tokens[idx].raw);
    setIsTrailingActive(false);
  };

  // Commit editing token back into raw string
  const handleCommitToken = useCallback(
    (newRaw: string) => {
      if (editingTokenIndex === null) return;
      const nextTokens = [...tokens];
      if (newRaw === '') {
        // Deleted
        nextTokens.splice(editingTokenIndex, 1);
      } else {
        nextTokens[editingTokenIndex] = {
          ...nextTokens[editingTokenIndex],
          raw: newRaw,
        };
      }
      const fullText = nextTokens.map((t) => t.raw).join('');
      onChange(fullText);
      setEditingTokenIndex(null);
      setEditingRawValue('');
    },
    [editingTokenIndex, tokens, onChange]
  );

  // Keydown on inline token input
  const handleTokenKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleCommitToken(editingRawValue);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setEditingTokenIndex(null);
      setEditingRawValue('');
    }
  };

  // Handle typing in trailing input
  const handleTrailingInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVal = e.target.value;
    setTrailingInput(newVal);

    // If newVal contains completed syntax, immediately tokenize and render!
    const subTokens = tokenizeRichContent(newVal);
    const hasCompletedFormattedToken = subTokens.some((t) => t.type !== 'text');
    if (hasCompletedFormattedToken) {
      const newFull = (value || '') + newVal;
      onChange(newFull);
      setTrailingInput('');
    }
  };

  // Blur trailing input
  const handleTrailingBlur = () => {
    if (trailingInput) {
      const newFull = (value || '') + trailingInput;
      onChange(newFull);
      setTrailingInput('');
    }
    setIsTrailingActive(false);
  };

  // Trailing input keydown
  const handleTrailingKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      if (trailingInput) {
        e.preventDefault();
        const newFull = (value || '') + trailingInput + (isTextarea ? '\n' : '');
        onChange(newFull);
        setTrailingInput('');
      }
    } else if (e.key === 'Backspace' && trailingInput === '' && tokens.length > 0) {
      // Backspace on empty trailing input: open last token for editing
      e.preventDefault();
      const lastIdx = tokens.length - 1;
      setEditingTokenIndex(lastIdx);
      setEditingRawValue(tokens[lastIdx].raw);
    }
  };

  // Click on container background focuses trailing input
  const handleContainerClick = () => {
    if (disabled) return;
    if (editingTokenIndex !== null) {
      handleCommitToken(editingRawValue);
    }
    setIsTrailingActive(true);
    setTimeout(() => {
      trailingInputRef.current?.focus();
    }, 40);
  };

  // Quick insert math/markdown snippet
  const insertSnippet = (snippet: string) => {
    const cur = value || '';
    const next = cur ? `${cur} ${snippet}` : snippet;
    onChange(next);
    setMode('live');
    setIsTrailingActive(false);
  };

  // Theme styling
  const isDark = variant === 'dark';
  const theme = {
    container: isDark
      ? 'bg-slate-900 border-slate-700 text-slate-100 hover:border-slate-600 focus-within:border-blue-500'
      : 'bg-white border-slate-200 text-slate-900 hover:border-slate-300 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100',
    toolbar: isDark
      ? 'bg-slate-950/80 border-b border-slate-800 text-slate-400'
      : 'bg-slate-50 border-b border-slate-100 text-slate-500',
    tokenMathInline: isDark
      ? 'bg-blue-950/60 text-blue-200 border-blue-800/80 hover:bg-blue-900/60 hover:border-blue-400 shadow-2xs'
      : 'bg-blue-50/90 text-blue-950 border-blue-200 hover:bg-blue-100 hover:border-blue-400 shadow-2xs',
    tokenMathBlock: isDark
      ? 'bg-slate-950/80 text-blue-200 border-slate-700 hover:border-blue-400'
      : 'bg-slate-50 text-blue-950 border-slate-200 hover:border-blue-400 shadow-2xs',
    tokenBold: isDark
      ? 'hover:bg-amber-950/40 hover:ring-1 hover:ring-amber-500 text-amber-200'
      : 'hover:bg-amber-50 hover:ring-1 hover:ring-amber-300 text-slate-900',
    tokenItalic: isDark
      ? 'hover:bg-indigo-950/40 hover:ring-1 hover:ring-indigo-500 text-indigo-200'
      : 'hover:bg-indigo-50 hover:ring-1 hover:ring-indigo-300 text-slate-900',
    tokenCode: isDark
      ? 'bg-slate-800 text-rose-300 border-slate-700 hover:border-rose-500'
      : 'bg-slate-100 text-rose-600 border-slate-200 hover:border-rose-400',
    inputEditing: isDark
      ? 'bg-slate-950 text-blue-100 border-blue-500 ring-2 ring-blue-500/50'
      : 'bg-white text-blue-900 border-blue-500 ring-2 ring-blue-300 shadow-sm',
    trailing: isDark
      ? 'text-slate-200 placeholder-slate-500'
      : 'text-slate-800 placeholder-slate-400',
  };

  const isEmpty = tokens.length === 0 && !trailingInput && !isTrailingActive;

  return (
    <div
      className={`relative flex flex-col rounded-xl border transition-all ${theme.container} ${containerClassName}`}
    >
      {/* TOOLBAR FOR TEXTAREA (Optional quick math snippets & mode switcher) */}
      {isTextarea && showQuickPreview && (
        <div className={`flex items-center justify-between px-2.5 py-1 rounded-t-xl text-xs ${theme.toolbar}`}>
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => insertSnippet('$x^2$')}
              title="Chèn công thức inline ($...$)"
              className="px-1.5 py-0.5 rounded font-mono text-[11px] font-bold bg-blue-500/10 hover:bg-blue-500/20 text-blue-500 transition-colors cursor-pointer"
            >
              +$ Math
            </button>
            <button
              type="button"
              onClick={() => insertSnippet('$$\\frac{a}{b}$$')}
              title="Chèn công thức khối ($$...$$)"
              className="px-1.5 py-0.5 rounded font-mono text-[11px] font-bold bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-500 transition-colors cursor-pointer"
            >
              +$$ Khối
            </button>
            <button
              type="button"
              onClick={() => insertSnippet('**từ khóa**')}
              title="Chèn chữ in đậm (**...**)"
              className="px-1.5 py-0.5 rounded font-bold text-[11px] bg-amber-500/10 hover:bg-amber-500/20 text-amber-500 transition-colors cursor-pointer"
            >
              +** Đậm
            </button>
            <button
              type="button"
              onClick={() => insertSnippet('*từ khóa*')}
              title="Chèn chữ in nghiêng (*...*)"
              className="px-1.5 py-0.5 rounded italic text-[11px] bg-purple-500/10 hover:bg-purple-500/20 text-purple-500 transition-colors cursor-pointer"
            >
              +* Nghiêng
            </button>
          </div>

          <div className="flex items-center gap-1 shrink-0 ml-2">
            <button
              type="button"
              onClick={() => setMode(mode === 'live' ? 'raw' : 'live')}
              title={mode === 'live' ? 'Xem mã nguồn thô để sửa hàng loạt' : 'Xem trực quan KaTeX & Markdown'}
              className={`px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
                mode === 'live'
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              {mode === 'live' ? (
                <>
                  <Eye className="w-2.5 h-2.5" />
                  <span>Trực quan</span>
                </>
              ) : (
                <>
                  <Code className="w-2.5 h-2.5" />
                  <span>Mã nguồn</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* RAW MODE: TEXTAREA FOR POWER USERS / BULK PASTE */}
      {mode === 'raw' ? (
        <div className="p-2">
          {isTextarea ? (
            <textarea
              ref={rawTextareaRef}
              rows={rows}
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder={placeholder}
              disabled={disabled}
              aria-label={ariaLabel}
              className={`w-full font-mono text-xs leading-relaxed bg-transparent border-0 resize-y focus:outline-none ${theme.trailing} ${className}`}
            />
          ) : (
            <input
              type="text"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder={placeholder}
              disabled={disabled}
              aria-label={ariaLabel}
              className={`w-full font-mono text-xs bg-transparent border-0 focus:outline-none ${theme.trailing} ${className}`}
            />
          )}
        </div>
      ) : (
        /* LIVE MODE: CLICK-TO-EDIT INTERACTIVE TOKENS */
        <div
          onClick={handleContainerClick}
          className={`p-2 cursor-text text-xs leading-relaxed transition-all flex flex-wrap items-baseline gap-x-1 gap-y-1 ${
            isTextarea ? 'min-h-[58px]' : 'min-h-[32px] items-center'
          } ${className}`}
        >
          {/* Placeholder when completely empty */}
          {isEmpty && (
            <span className="text-slate-400 select-none italic text-xs">
              {placeholder}
            </span>
          )}

          {/* Render structured tokens */}
          {tokens.map((token, idx) => {
            const isEditing = editingTokenIndex === idx;

            // 1. ACTIVE EDITING TOKEN: Renders raw characters in an inline input or textarea
            if (isEditing) {
              const isBlockOrMultiline = token.type === 'latex_block' || editingRawValue.includes('\n');
              return (
                <span key={token.id} className={`inline-flex items-center my-0.5 ${isBlockOrMultiline ? 'w-full' : ''}`}>
                  {isBlockOrMultiline ? (
                    <textarea
                      ref={inlineInputRef as any}
                      rows={Math.max(editingRawValue.split('\n').length, 2)}
                      value={editingRawValue}
                      onChange={(e) => setEditingRawValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape' || (e.key === 'Enter' && e.ctrlKey)) {
                          e.preventDefault();
                          handleCommitToken(editingRawValue);
                        }
                      }}
                      onBlur={() => handleCommitToken(editingRawValue)}
                      className={`w-full font-mono text-xs font-semibold p-2 rounded-lg border resize-y focus:outline-none ${theme.inputEditing}`}
                    />
                  ) : (
                    <input
                      ref={inlineInputRef}
                      type="text"
                      value={editingRawValue}
                      onChange={(e) => setEditingRawValue(e.target.value)}
                      onKeyDown={handleTokenKeyDown}
                      onBlur={() => handleCommitToken(editingRawValue)}
                      className={`font-mono text-xs font-semibold px-2 py-0.5 rounded-md border focus:outline-none ${theme.inputEditing}`}
                      style={{ width: `${Math.max(editingRawValue.length * 8 + 28, 80)}px` }}
                    />
                  )}
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleCommitToken(editingRawValue);
                    }}
                    title="Xong (Enter)"
                    className="ml-1 p-1 rounded bg-emerald-500 text-white hover:bg-emerald-600 transition cursor-pointer shrink-0"
                  >
                    <Check className="w-3 h-3" />
                  </button>
                </span>
              );
            }

            // 2. LATEX INLINE: Rendered KaTeX formula with click-to-edit
            if (token.type === 'latex_inline') {
              const html = renderKatexSafe(token.content, false);
              return (
                <span
                  key={token.id}
                  onClick={(e) => handleTokenClick(idx, e)}
                  title="Bấm để sửa công thức LaTeX ($...$)"
                  className={`inline-flex items-center px-1.5 py-0.5 rounded-md border cursor-pointer font-serif transition-all group ${theme.tokenMathInline}`}
                >
                  <span dangerouslySetInnerHTML={{ __html: html }} />
                  <Edit3 className="w-2.5 h-2.5 ml-1 opacity-0 group-hover:opacity-70 transition-opacity text-blue-500 shrink-0" />
                </span>
              );
            }

            // 3. LATEX BLOCK: Centered block math
            if (token.type === 'latex_block') {
              const html = renderKatexSafe(token.content, true);
              return (
                <div
                  key={token.id}
                  onClick={(e) => handleTokenClick(idx, e)}
                  title="Bấm để sửa công thức toán khối ($$...$$)"
                  className={`w-full my-1.5 p-2 rounded-xl border text-center cursor-pointer transition-all group ${theme.tokenMathBlock}`}
                >
                  <div dangerouslySetInnerHTML={{ __html: html }} />
                  <div className="text-[10px] opacity-0 group-hover:opacity-75 text-blue-500 font-sans mt-0.5 transition-opacity">
                    Bấm để sửa công thức khối
                  </div>
                </div>
              );
            }

            // 4. MARKDOWN BOLD: **...**
            if (token.type === 'md_bold') {
              return (
                <span
                  key={token.id}
                  onClick={(e) => handleTokenClick(idx, e)}
                  title="Bấm để sửa Markdown in đậm (**...**)"
                  className={`inline-block font-extrabold px-1 rounded-sm cursor-pointer transition-all ${theme.tokenBold}`}
                >
                  {token.content}
                </span>
              );
            }

            // 5. MARKDOWN ITALIC: *...*
            if (token.type === 'md_italic') {
              return (
                <span
                  key={token.id}
                  onClick={(e) => handleTokenClick(idx, e)}
                  title="Bấm để sửa Markdown in nghiêng (*...*)"
                  className={`inline-block italic px-1 rounded-sm cursor-pointer transition-all ${theme.tokenItalic}`}
                >
                  {token.content}
                </span>
              );
            }

            // 6. MARKDOWN CODE: `...`
            if (token.type === 'md_code') {
              return (
                <span
                  key={token.id}
                  onClick={(e) => handleTokenClick(idx, e)}
                  title="Bấm để sửa đoạn mã (`...`)"
                  className={`inline-block font-mono text-xs px-1.5 py-0.5 rounded-md border cursor-pointer transition-all ${theme.tokenCode}`}
                >
                  {token.content}
                </span>
              );
            }

            // 7. MARKDOWN STRIKETHROUGH: ~~...~~
            if (token.type === 'md_strike') {
              return (
                <span
                  key={token.id}
                  onClick={(e) => handleTokenClick(idx, e)}
                  title="Bấm để sửa gạch ngang (~~...~~)"
                  className="inline-block line-through opacity-75 px-1 cursor-pointer hover:opacity-100 transition-opacity"
                >
                  {token.content}
                </span>
              );
            }

            // 8. MARKDOWN UNDERLINE: __...__
            if (token.type === 'md_underline') {
              return (
                <span
                  key={token.id}
                  onClick={(e) => handleTokenClick(idx, e)}
                  title="Bấm để sửa gạch chân (__...__)"
                  className="inline-block underline decoration-slate-400 px-1 cursor-pointer"
                >
                  {token.content}
                </span>
              );
            }

            // 9. PLAIN TEXT: Rendered text, click to edit this segment
            return (
              <span
                key={token.id}
                onClick={(e) => handleTokenClick(idx, e)}
                title="Bấm để sửa đoạn văn bản này"
                className="hover:bg-slate-100/60 dark:hover:bg-slate-800/60 rounded px-0.5 cursor-pointer whitespace-pre-wrap transition-colors"
              >
                {token.content}
              </span>
            );
          })}

          {/* TRAILING ACTIVE INPUT FOR TYPING NEW CHARACTERS */}
          <span className="inline-flex flex-1 min-w-[50px] items-center">
            <input
              ref={trailingInputRef}
              type="text"
              value={trailingInput}
              onChange={handleTrailingInputChange}
              onKeyDown={handleTrailingKeyDown}
              onFocus={() => setIsTrailingActive(true)}
              onBlur={handleTrailingBlur}
              placeholder={tokens.length === 0 ? '' : '...'}
              disabled={disabled}
              className={`w-full bg-transparent border-0 text-xs font-medium focus:outline-none p-0 ${theme.trailing}`}
            />
          </span>
        </div>
      )}
    </div>
  );
};
