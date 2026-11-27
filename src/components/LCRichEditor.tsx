/**
 * LCRichEditor — Nhập liệu LC (LC Input Tool) v2
 * Công cụ nhập liệu chuẩn thống nhất toàn hệ thống LC Edu
 *
 * WYSIWYG thực sự dựa trên TipTap (ProseMirror):
 * - Nhập liệu như Word: bôi đen → in đậm, nghiêng, gạch chân, đổi màu, highlight...
 * - Phím tắt chuẩn: Ctrl+B, Ctrl+I, Ctrl+U, Ctrl+Shift+X (gạch ngang)
 * - Hỗ trợ Markdown auto-convert realtime (nhập **bold** → tự chuyển thành in đậm)
 * - Hỗ trợ LaTeX inline ($...$) và khối ($$...$$) render KaTeX realtime
 * - Bảng ký tự toán học (không cần nhớ mã LaTeX)
 * - Upload Ảnh (nén WebP, ImgBB) & Upload File (ImgBB, tối đa 25MB)
 * - @mention autocomplete
 * - Xuống dòng tự nhiên, một ô nhập duy nhất
 */
import React, { useState, useRef, useCallback, useEffect } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Underline } from '@tiptap/extension-underline';
import { TextStyle } from '@tiptap/extension-text-style';
import { Color } from '@tiptap/extension-color';
import { Highlight } from '@tiptap/extension-highlight';
import { Placeholder } from '@tiptap/extension-placeholder';
import { Mathematics } from '@tiptap/extension-mathematics';
import { Link } from '@tiptap/extension-link';
import { Image } from '@tiptap/extension-image';
import { Extension, Mark, InputRule, mergeAttributes } from '@tiptap/core';
import 'katex/dist/katex.min.css';
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  Code,
  Link as LinkIcon,
  AtSign,
  Hash,
  Image as ImageIcon,
  Paperclip,
  Loader2,
  X,
  Highlighter,
  Palette,
  Type,
  List,
  ListOrdered,
  Undo2,
  Redo2,
  RemoveFormatting,
} from 'lucide-react';
import { fetchTagUserSuggestions } from '../status/services/statusService';
import { uploadImageToImgBB, uploadFileToImgBB } from '../services/storageService';

// ── Danh sách hashtag gợi ý phổ biến ──
const DEFAULT_HASHTAGS = [
  'lcedu', 'toanhoc', 'vatly', 'hoahoc', 'sinhoc',
  'tienganh', 'nguvan', 'lichsu', 'dialy', 'tinhoc',
  'onthi', 'hoidap', 'chiase', 'tintuc', 'tailieu'
];

// ── TipTap Extension: Tự động chuyển đổi $formula$ và $$formula$$ thành KaTeX trực tiếp trong ô gõ ──
const MathAutoConvert = Extension.create({
  name: 'mathAutoConvert',
  addInputRules() {
    return [
      // Khối $$formula$$ hoặc inline $$formula$$
      new InputRule({
        find: /(?:^|[^\$])\$\$([^$\n]+?)\$\$$/,
        handler: ({ state, range, match }) => {
          const latex = match[1]?.trim();
          if (!latex) return;
          const { tr } = state;
          const start = range.from + (match[0].startsWith('$$') ? 0 : 1);
          const nodeType = state.schema.nodes.inlineMath || state.schema.nodes.blockMath;
          if (nodeType) {
            tr.replaceWith(start, range.to, nodeType.create({ latex }));
          }
        },
      }),
      // Cú pháp inline chuẩn $formula$
      new InputRule({
        find: /(?:^|[^\$])\$([^$\n]+?)\$$/,
        handler: ({ state, range, match }) => {
          const latex = match[1]?.trim();
          if (!latex) return;
          const { tr } = state;
          const start = range.from + (match[0].startsWith('$') ? 0 : 1);
          const nodeType = state.schema.nodes.inlineMath;
          if (nodeType) {
            tr.replaceWith(start, range.to, nodeType.create({ latex }));
          }
        },
      }),
    ];
  },
});

// ── TipTap Mark: Định dạng thẻ #<thẻ> ngay khi gõ ──
const HashtagMark = Mark.create({
  name: 'hashtag',
  inclusive: false,
  addAttributes() {
    return {
      'data-hashtag': {
        default: null,
        parseHTML: (el) => el.getAttribute('data-hashtag') || el.textContent?.replace(/^#/, '') || null,
        renderHTML: (attrs) => {
          if (!attrs['data-hashtag']) return {};
          return { 'data-hashtag': attrs['data-hashtag'] };
        },
      },
    };
  },
  parseHTML() {
    return [
      { tag: 'span[data-hashtag]' },
      { tag: 'span.lc-hashtag' },
    ];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      'span',
      mergeAttributes(HTMLAttributes, {
        class: 'lc-hashtag inline-flex items-center gap-0.5 font-bold text-indigo-600 bg-indigo-50/90 px-1.5 py-0.5 rounded-md border border-indigo-200/80 cursor-pointer select-all',
      }),
      0,
    ];
  },
  addInputRules() {
    return [
      new InputRule({
        find: /(?:^|\s)(#[\p{L}\p{N}_]+)\s$/u,
        handler: ({ state, range, match }) => {
          const fullMatch = match[0];
          const tag = match[1];
          if (!tag) return;
          const { tr } = state;
          const start = range.to - fullMatch.length + (fullMatch.startsWith(' ') ? 1 : 0);
          const end = range.to - 1;
          tr.addMark(start, end, this.type.create({ 'data-hashtag': tag.replace(/^#/, '') }));
        },
      }),
    ];
  },
});

// ── Bảng ký tự toán học nhanh ──
const MATH_SYMBOLS = [
  { label: '√', tex: '\\sqrt{}', desc: 'Căn bậc hai' },
  { label: 'x²', tex: '^{2}', desc: 'Lũy thừa 2' },
  { label: 'xⁿ', tex: '^{n}', desc: 'Lũy thừa n' },
  { label: 'x₁', tex: '_{1}', desc: 'Chỉ số dưới' },
  { label: 'a/b', tex: '\\frac{a}{b}', desc: 'Phân số' },
  { label: '∑', tex: '\\sum_{i=1}^{n}', desc: 'Tổng sigma' },
  { label: '∫', tex: '\\int_{a}^{b}', desc: 'Tích phân' },
  { label: '∞', tex: '\\infty', desc: 'Vô cực' },
  { label: 'π', tex: '\\pi', desc: 'Pi' },
  { label: '≤', tex: '\\leq', desc: 'Nhỏ hơn hoặc bằng' },
  { label: '≥', tex: '\\geq', desc: 'Lớn hơn hoặc bằng' },
  { label: '≠', tex: '\\neq', desc: 'Khác' },
  { label: '±', tex: '\\pm', desc: 'Cộng trừ' },
  { label: '×', tex: '\\times', desc: 'Nhân' },
  { label: '÷', tex: '\\div', desc: 'Chia' },
  { label: 'α', tex: '\\alpha', desc: 'Alpha' },
  { label: 'β', tex: '\\beta', desc: 'Beta' },
  { label: 'γ', tex: '\\gamma', desc: 'Gamma' },
  { label: 'Δ', tex: '\\Delta', desc: 'Delta' },
  { label: 'θ', tex: '\\theta', desc: 'Theta' },
  { label: 'λ', tex: '\\lambda', desc: 'Lambda' },
  { label: 'μ', tex: '\\mu', desc: 'Mu' },
  { label: 'σ', tex: '\\sigma', desc: 'Sigma' },
  { label: 'φ', tex: '\\varphi', desc: 'Phi' },
  { label: 'ω', tex: '\\omega', desc: 'Omega' },
  { label: '→', tex: '\\rightarrow', desc: 'Mũi tên phải' },
  { label: '⇒', tex: '\\Rightarrow', desc: 'Mũi tên kép phải' },
  { label: '⇔', tex: '\\Leftrightarrow', desc: 'Tương đương' },
  { label: '∈', tex: '\\in', desc: 'Thuộc' },
  { label: '∀', tex: '\\forall', desc: 'Với mọi' },
  { label: '∃', tex: '\\exists', desc: 'Tồn tại' },
  { label: '∪', tex: '\\cup', desc: 'Hợp' },
  { label: '∩', tex: '\\cap', desc: 'Giao' },
  { label: '⊂', tex: '\\subset', desc: 'Tập con' },
  { label: '∅', tex: '\\emptyset', desc: 'Tập rỗng' },
  { label: '‖', tex: '\\|', desc: 'Giá trị tuyệt đối / Norm' },
];

const PRESET_COLORS = [
  '#000000', '#374151', '#991b1b', '#dc2626', '#ea580c', '#d97706',
  '#65a30d', '#16a34a', '#0891b2', '#2563eb', '#7c3aed', '#c026d3',
];

const HIGHLIGHT_COLORS = [
  { color: '#fef08a', label: 'Vàng' },
  { color: '#bbf7d0', label: 'Xanh lá' },
  { color: '#bfdbfe', label: 'Xanh dương' },
  { color: '#fecaca', label: 'Đỏ' },
  { color: '#e9d5ff', label: 'Tím' },
  { color: '#fed7aa', label: 'Cam' },
];

export interface LCRichEditorProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  minRows?: number;
  disabled?: boolean;
  variant?: 'light' | 'dark';
  className?: string;
  containerClassName?: string;
  showToolbar?: boolean;
  enableMention?: boolean;
  enableHashtag?: boolean;
  enableImageUpload?: boolean;
  enableFileUpload?: boolean;
  maxFileSizeMB?: number;
  onUploadSuccess?: (info: { type: 'image' | 'file'; url: string; name: string }) => void;
  showToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
  ariaLabel?: string;
  /** @deprecated Không còn cần thiết — editor luôn WYSIWYG */
  plainMode?: boolean;
}

interface TagSuggestion { lcid: string; name: string; }

export const LCRichEditor: React.FC<LCRichEditorProps> = ({
  value,
  onChange,
  placeholder = 'Nhập nội dung...',
  minRows = 3,
  disabled = false,
  variant = 'light',
  className = '',
  containerClassName = '',
  showToolbar = true,
  enableMention = true,
  enableHashtag = true,
  enableImageUpload = true,
  enableFileUpload = true,
  maxFileSizeMB = 25,
  onUploadSuccess,
  showToast,
  ariaLabel,
}) => {
  const [focused, setFocused] = useState(false);
  const [linkPopupOpen, setLinkPopupOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkText, setLinkText] = useState('');
  const [mathPanelOpen, setMathPanelOpen] = useState(false);
  const [colorPickerOpen, setColorPickerOpen] = useState(false);
  const [highlightPickerOpen, setHighlightPickerOpen] = useState(false);

  // Upload state
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // @mention
  const [mentionSuggestions, setMentionSuggestions] = useState<TagSuggestion[]>([]);
  const [showMentionMenu, setShowMentionMenu] = useState(false);

  // #hashtag
  const [hashtagSuggestions, setHashtagSuggestions] = useState<string[]>(DEFAULT_HASHTAGS);
  const [showHashtagMenu, setShowHashtagMenu] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const isDark = variant === 'dark';

  // ── TipTap Editor ──
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: false,
        underline: false,
      } as any),
      Underline,
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      Placeholder.configure({ placeholder }),
      Mathematics.configure({
        katexOptions: { throwOnError: false },
      }),
      MathAutoConvert,
      HashtagMark,
      Link.configure({
        openOnClick: true,
        autolink: true,
        linkOnPaste: true,
        HTMLAttributes: {
          class: 'text-blue-600 hover:text-blue-700 underline font-semibold cursor-pointer',
          target: '_blank',
          rel: 'noopener noreferrer',
        },
      }),
      Image.configure({
        inline: false,
        allowBase64: true,
        HTMLAttributes: {
          class: 'max-w-full rounded-xl my-2 shadow-sm',
        },
      }),
    ],
    content: value || '',
    editable: !disabled,
    editorProps: {
      attributes: {
        class: `lc-editor-body outline-none min-h-[${Math.max(minRows * 1.5, 4)}em] px-3 py-2 text-sm leading-relaxed ${className}`,
        'aria-label': ariaLabel || 'Nhập liệu LC',
      },
    },
    onUpdate: ({ editor: ed }) => {
      const html = ed.getHTML();
      onChange(html);
      handleMentionTrigger();
      handleHashtagTrigger();
    },
    onFocus: () => setFocused(true),
    onBlur: () => {
      // delay to allow toolbar clicks
      setTimeout(() => {
        if (containerRef.current && !containerRef.current.contains(document.activeElement)) {
          setFocused(false);
          setLinkPopupOpen(false);
          setMathPanelOpen(false);
          setColorPickerOpen(false);
          setHighlightPickerOpen(false);
          setShowMentionMenu(false);
          setShowHashtagMenu(false);
        }
      }, 150);
    },
  });

  // Sync external value changes
  useEffect(() => {
    if (editor && value !== editor.getHTML()) {
      editor.commands.setContent(value || '', false);
    }
  }, [value]);

  // ── Upload handlers ──
  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const file = files[0];
    e.target.value = '';
    const maxBytes = maxFileSizeMB * 1024 * 1024;
    if (file.size > maxBytes) {
      const msg = `Ảnh quá lớn (tối đa ${maxFileSizeMB}MB).`;
      showToast ? showToast(msg, 'error') : alert(msg);
      return;
    }
    setIsUploadingImage(true);
    try {
      const url = await uploadImageToImgBB(file);
      if (editor) {
        editor.chain().focus().setImage({ src: url, alt: file.name.replace(/\.[^/.]+$/, '') || 'Ảnh' }).run();
      }
      onUploadSuccess?.({ type: 'image', url, name: file.name });
      showToast?.('Đã tải ảnh lên thành công!', 'success');
    } catch (err: any) {
      const msg = err?.message || 'Không thể tải ảnh lên.';
      showToast ? showToast(msg, 'error') : alert(msg);
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleAnyFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const file = files[0];
    e.target.value = '';
    const maxBytes = maxFileSizeMB * 1024 * 1024;
    if (file.size > maxBytes) {
      const msg = `Tệp quá lớn (tối đa ${maxFileSizeMB}MB).`;
      showToast ? showToast(msg, 'error') : alert(msg);
      return;
    }
    setIsUploadingFile(true);
    try {
      const res = await uploadFileToImgBB(file, { maxSizeMB: maxFileSizeMB });
      if (editor) {
        editor.chain().focus()
          .insertContent(`<p>📎 <a href="${res.url}" target="_blank">${res.name}</a></p>`)
          .run();
      }
      onUploadSuccess?.({ type: 'file', url: res.url, name: res.name });
      showToast?.(`Đã tải tệp "${file.name}" lên thành công!`, 'success');
    } catch (err: any) {
      const msg = err?.message || 'Không thể tải tệp lên.';
      showToast ? showToast(msg, 'error') : alert(msg);
    } finally {
      setIsUploadingFile(false);
    }
  };

  // ── Link insert ──
  const handleInsertLink = () => {
    if (!linkUrl.trim() || !editor) return;
    const text = linkText.trim() || linkUrl.trim();
    editor.chain().focus()
      .insertContent(`<a href="${linkUrl.trim()}">${text}</a>`)
      .run();
    setLinkUrl('');
    setLinkText('');
    setLinkPopupOpen(false);
  };

  // ── Math symbol insert ──
  const handleInsertMath = (tex: string) => {
    if (!editor) return;
    try {
      (editor.chain().focus() as any).insertInlineMath({ latex: tex }).run();
    } catch {
      editor.chain().focus().insertContent(`$${tex}$`).run();
    }
  };

  // ── @mention ──
  const handleMentionTrigger = useCallback(async () => {
    if (!enableMention || !editor) return;
    const text = editor.getText();
    const atMatch = text.match(/@([a-zA-Z0-9_.]*)$/);
    if (atMatch) {
      const suggestions = await fetchTagUserSuggestions(atMatch[1]);
      setMentionSuggestions(suggestions.slice(0, 6));
      setShowMentionMenu(suggestions.length > 0);
    } else {
      setShowMentionMenu(false);
    }
  }, [enableMention, editor]);

  const handleSelectMention = (lcid: string) => {
    if (!editor) return;
    // Replace the @query with @lcid
    const text = editor.getText();
    const atMatch = text.match(/@([a-zA-Z0-9_.]*)$/);
    if (atMatch) {
      // Delete the @query and insert proper mention
      const deleteCount = atMatch[0].length;
      for (let i = 0; i < deleteCount; i++) {
        editor.commands.deleteRange({
          from: editor.state.selection.from - deleteCount,
          to: editor.state.selection.from,
        });
      }
    }
    editor.chain().focus().insertContent(`@${lcid} `).run();
    setShowMentionMenu(false);
    setMentionSuggestions([]);
  };

  // ── #hashtag ──
  const handleHashtagTrigger = useCallback(() => {
    if (!enableHashtag || !editor) return;
    const text = editor.getText();
    const hashMatch = text.match(/#([\p{L}\p{N}_]*)$/u);
    if (hashMatch) {
      const q = hashMatch[1].toLowerCase();
      const filtered = q
        ? DEFAULT_HASHTAGS.filter(t => t.toLowerCase().includes(q))
        : DEFAULT_HASHTAGS;
      setHashtagSuggestions(filtered.slice(0, 8));
      setShowHashtagMenu(filtered.length > 0);
    } else {
      setShowHashtagMenu(false);
    }
  }, [enableHashtag, editor]);

  const handleSelectHashtag = (tag: string) => {
    if (!editor) return;
    const text = editor.getText();
    const hashMatch = text.match(/#([\p{L}\p{N}_]*)$/u);
    if (hashMatch) {
      const deleteCount = hashMatch[0].length;
      for (let i = 0; i < deleteCount; i++) {
        editor.commands.deleteRange({
          from: editor.state.selection.from - deleteCount,
          to: editor.state.selection.from,
        });
      }
    }
    editor.chain().focus()
      .insertContent(`<span data-hashtag="${tag}" class="lc-hashtag inline-flex items-center gap-0.5 font-bold text-indigo-600 bg-indigo-50/90 px-1.5 py-0.5 rounded-md border border-indigo-200/80 cursor-pointer select-all">#${tag}</span> `)
      .run();
    setShowHashtagMenu(false);
  };

  // ── Toolbar button style ──
  const tbBtn = (active = false) =>
    `inline-flex items-center justify-center w-7 h-7 rounded-lg text-[11px] font-bold transition-all cursor-pointer shrink-0 ${
      active
        ? isDark ? 'bg-blue-600 text-white' : 'bg-blue-100 text-blue-700'
        : isDark
          ? 'text-slate-300 hover:bg-slate-700 hover:text-white'
          : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
    }`;

  const divider = <div className={`w-px h-4 mx-0.5 ${isDark ? 'bg-slate-700' : 'bg-slate-200'}`} />;

  const showBar = showToolbar && !disabled && (focused || linkPopupOpen || isUploadingImage || isUploadingFile || mathPanelOpen || colorPickerOpen || highlightPickerOpen);

  if (!editor) return null;

  return (
    <div
      ref={containerRef}
      className={`relative flex flex-col rounded-xl border transition-all ${
        isDark
          ? 'bg-slate-900 border-slate-700 text-slate-100'
          : focused
            ? 'bg-white border-blue-400 ring-2 ring-blue-100'
            : 'bg-white border-slate-200 hover:border-slate-300'
      } ${containerClassName}`}
    >
      {/* Hidden file inputs */}
      {enableImageUpload && (
        <input ref={imageInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageFileChange} />
      )}
      {enableFileUpload && (
        <input ref={fileInputRef} type="file" className="hidden" onChange={handleAnyFileChange} />
      )}

      {/* ── TOOLBAR ── */}
      {showBar && (
        <div className={`flex items-center gap-0.5 px-2 py-1 border-b flex-wrap ${
          isDark ? 'bg-slate-800/80 border-slate-700' : 'bg-slate-50/90 border-slate-100'
        } rounded-t-xl`}>
          {/* Undo / Redo */}
          <button type="button" title="Hoàn tác (Ctrl+Z)" className={tbBtn()}
            onMouseDown={e => { e.preventDefault(); editor.chain().focus().undo().run(); }}>
            <Undo2 size={13} />
          </button>
          <button type="button" title="Làm lại (Ctrl+Y)" className={tbBtn()}
            onMouseDown={e => { e.preventDefault(); editor.chain().focus().redo().run(); }}>
            <Redo2 size={13} />
          </button>

          {divider}

          {/* Bold / Italic / Underline / Strike */}
          <button type="button" title="In đậm (Ctrl+B)" className={tbBtn(editor.isActive('bold'))}
            onMouseDown={e => { e.preventDefault(); editor.chain().focus().toggleBold().run(); }}>
            <Bold size={13} />
          </button>
          <button type="button" title="In nghiêng (Ctrl+I)" className={tbBtn(editor.isActive('italic'))}
            onMouseDown={e => { e.preventDefault(); editor.chain().focus().toggleItalic().run(); }}>
            <Italic size={13} />
          </button>
          <button type="button" title="Gạch chân (Ctrl+U)" className={tbBtn(editor.isActive('underline'))}
            onMouseDown={e => { e.preventDefault(); editor.chain().focus().toggleUnderline().run(); }}>
            <UnderlineIcon size={13} />
          </button>
          <button type="button" title="Gạch ngang (Ctrl+Shift+X)" className={tbBtn(editor.isActive('strike'))}
            onMouseDown={e => { e.preventDefault(); editor.chain().focus().toggleStrike().run(); }}>
            <Strikethrough size={13} />
          </button>

          {divider}

          {/* Color picker */}
          <div className="relative">
            <button type="button" title="Đổi màu chữ" className={tbBtn(colorPickerOpen)}
              onMouseDown={e => { e.preventDefault(); setColorPickerOpen(p => !p); setHighlightPickerOpen(false); setMathPanelOpen(false); }}>
              <Palette size={13} />
            </button>
            {colorPickerOpen && (
              <div className="absolute z-50 top-full left-0 mt-1 p-2 bg-white rounded-xl shadow-lg border border-slate-200 w-40">
                <div className="text-[10px] font-bold text-slate-400 mb-1.5">Màu chữ</div>
                <div className="grid grid-cols-6 gap-1">
                  {PRESET_COLORS.map(c => (
                    <button key={c} type="button" className="w-5 h-5 rounded-full border border-slate-200 hover:scale-110 transition-transform cursor-pointer"
                      style={{ backgroundColor: c }}
                      onMouseDown={e => { e.preventDefault(); editor.chain().focus().setColor(c).run(); setColorPickerOpen(false); }}
                    />
                  ))}
                </div>
                <button type="button" className="mt-2 w-full text-[10px] text-slate-500 hover:text-red-500 transition-colors cursor-pointer"
                  onMouseDown={e => { e.preventDefault(); editor.chain().focus().unsetColor().run(); setColorPickerOpen(false); }}>
                  Xóa màu
                </button>
              </div>
            )}
          </div>

          {/* Highlight picker */}
          <div className="relative">
            <button type="button" title="Highlight" className={tbBtn(highlightPickerOpen || editor.isActive('highlight'))}
              onMouseDown={e => { e.preventDefault(); setHighlightPickerOpen(p => !p); setColorPickerOpen(false); setMathPanelOpen(false); }}>
              <Highlighter size={13} />
            </button>
            {highlightPickerOpen && (
              <div className="absolute z-50 top-full left-0 mt-1 p-2 bg-white rounded-xl shadow-lg border border-slate-200 w-40">
                <div className="text-[10px] font-bold text-slate-400 mb-1.5">Tô nền</div>
                <div className="flex gap-1 flex-wrap">
                  {HIGHLIGHT_COLORS.map(h => (
                    <button key={h.color} type="button" title={h.label}
                      className="w-6 h-6 rounded-lg border border-slate-200 hover:scale-110 transition-transform text-[9px] font-bold cursor-pointer"
                      style={{ backgroundColor: h.color }}
                      onMouseDown={e => { e.preventDefault(); editor.chain().focus().toggleHighlight({ color: h.color }).run(); setHighlightPickerOpen(false); }}>
                      A
                    </button>
                  ))}
                </div>
                <button type="button" className="mt-2 w-full text-[10px] text-slate-500 hover:text-red-500 transition-colors cursor-pointer"
                  onMouseDown={e => { e.preventDefault(); editor.chain().focus().unsetHighlight().run(); setHighlightPickerOpen(false); }}>
                  Xóa highlight
                </button>
              </div>
            )}
          </div>

          {divider}

          {/* Code inline */}
          <button type="button" title="Code nội tuyến" className={tbBtn(editor.isActive('code'))}
            onMouseDown={e => { e.preventDefault(); editor.chain().focus().toggleCode().run(); }}>
            <Code size={13} />
          </button>

          {/* Lists */}
          <button type="button" title="Danh sách" className={tbBtn(editor.isActive('bulletList'))}
            onMouseDown={e => { e.preventDefault(); editor.chain().focus().toggleBulletList().run(); }}>
            <List size={13} />
          </button>
          <button type="button" title="Danh sách đánh số" className={tbBtn(editor.isActive('orderedList'))}
            onMouseDown={e => { e.preventDefault(); editor.chain().focus().toggleOrderedList().run(); }}>
            <ListOrdered size={13} />
          </button>

          {divider}

          {/* Math panel */}
          <div className="relative">
            <button type="button" title="Chèn ký tự toán học / LaTeX"
              className={`${tbBtn(mathPanelOpen)} font-mono text-xs`}
              onMouseDown={e => { e.preventDefault(); setMathPanelOpen(p => !p); setColorPickerOpen(false); setHighlightPickerOpen(false); }}>
              ∑
            </button>
            {mathPanelOpen && (
              <div className="absolute z-50 top-full left-0 mt-1 p-2 bg-white rounded-xl shadow-lg border border-slate-200 w-72">
                <div className="text-[10px] font-bold text-slate-400 mb-1.5">Ký tự toán học</div>
                <div className="grid grid-cols-6 gap-1 max-h-48 overflow-y-auto">
                  {MATH_SYMBOLS.map(s => (
                    <button key={s.tex} type="button" title={`${s.desc} — ${s.tex}`}
                      className="w-9 h-9 rounded-lg border border-slate-100 hover:bg-blue-50 hover:border-blue-300 flex items-center justify-center text-sm font-medium transition-all cursor-pointer"
                      onMouseDown={e => { e.preventDefault(); handleInsertMath(s.tex); }}>
                      {s.label}
                    </button>
                  ))}
                </div>
                <div className="mt-2 pt-2 border-t border-slate-100">
                  <div className="text-[10px] text-slate-400 mb-1">Hoặc nhập trực tiếp LaTeX:</div>
                  <div className="flex gap-1">
                    <button type="button" className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-blue-100 text-[10px] font-mono cursor-pointer"
                      onMouseDown={e => { e.preventDefault(); editor.chain().focus().insertContent('$  $').run(); setMathPanelOpen(false); }}>
                      $ inline $
                    </button>
                    <button type="button" className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-blue-100 text-[10px] font-mono cursor-pointer"
                      onMouseDown={e => { e.preventDefault(); editor.chain().focus().insertContent('<p>$$  $$</p>').run(); setMathPanelOpen(false); }}>
                      $$ khối $$
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Link */}
          <button type="button" title="Chèn liên kết (Ctrl+K)" className={tbBtn(linkPopupOpen || editor.isActive('link'))}
            onMouseDown={e => { e.preventDefault(); setLinkPopupOpen(p => !p); }}>
            <LinkIcon size={13} />
          </button>

          {divider}

          {/* Upload Ảnh */}
          {enableImageUpload && (
            <button type="button" disabled={isUploadingImage} title="Tải ảnh lên ImgBB"
              className={`${tbBtn(isUploadingImage)} text-sky-600 hover:text-sky-700`}
              onMouseDown={e => { e.preventDefault(); imageInputRef.current?.click(); }}>
              {isUploadingImage ? <Loader2 size={13} className="animate-spin text-sky-600" /> : <ImageIcon size={13} />}
            </button>
          )}

          {/* Upload File */}
          {enableFileUpload && (
            <button type="button" disabled={isUploadingFile} title={`Tải tệp đính kèm (tối đa ${maxFileSizeMB}MB)`}
              className={`${tbBtn(isUploadingFile)} text-indigo-600 hover:text-indigo-700`}
              onMouseDown={e => { e.preventDefault(); fileInputRef.current?.click(); }}>
              {isUploadingFile ? <Loader2 size={13} className="animate-spin text-indigo-600" /> : <Paperclip size={13} />}
            </button>
          )}

                    {/* #hashtag */}
          {enableHashtag && (
            <button type="button" title="Gắn thẻ #hashtag" className={tbBtn()}
              onMouseDown={e => { e.preventDefault(); editor.chain().focus().insertContent('#').run(); }}>
              <Hash size={13} />
            </button>
          )}

          {/* @mention */}
          {enableMention && (
            <button type="button" title="Tag người dùng @lcid" className={tbBtn()}
              onMouseDown={e => { e.preventDefault(); editor.chain().focus().insertContent('@').run(); }}>
              <AtSign size={13} />
            </button>
          )}

          {/* Clear formatting */}
          <button type="button" title="Xóa định dạng" className={tbBtn()}
            onMouseDown={e => { e.preventDefault(); editor.chain().focus().unsetAllMarks().clearNodes().run(); }}>
            <RemoveFormatting size={13} />
          </button>
        </div>
      )}

      {/* ── Link popup ── */}
      {linkPopupOpen && (
        <div className={`flex items-center gap-1 px-3 py-1.5 border-b ${
          isDark ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-100'
        }`}>
          <input type="url" value={linkUrl} onChange={e => setLinkUrl(e.target.value)}
            placeholder="https://..." onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleInsertLink(); } }}
            className={`px-2 py-1 rounded-lg border text-xs w-44 focus:outline-none ${
              isDark ? 'bg-slate-900 border-slate-600 text-slate-100' : 'bg-white border-slate-200 text-slate-800'
            }`} />
          <input type="text" value={linkText} onChange={e => setLinkText(e.target.value)}
            placeholder="Nhãn (tùy chọn)"
            className={`px-2 py-1 rounded-lg border text-xs w-32 focus:outline-none ${
              isDark ? 'bg-slate-900 border-slate-600 text-slate-100' : 'bg-white border-slate-200 text-slate-800'
            }`} />
          <button type="button" onMouseDown={e => { e.preventDefault(); handleInsertLink(); }}
            className="px-3 py-1 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 cursor-pointer">
            Chèn
          </button>
          <button type="button" onMouseDown={e => { e.preventDefault(); setLinkPopupOpen(false); setLinkUrl(''); setLinkText(''); }}
            className="p-1 rounded-lg cursor-pointer text-slate-400 hover:text-slate-600">
            <X size={12} />
          </button>
        </div>
      )}

      {/* ── EDITOR BODY ── */}
      <div className="relative">
        <EditorContent editor={editor} />

        {/* @mention dropdown */}
        {showMentionMenu && mentionSuggestions.length > 0 && (
          <div className="absolute z-50 left-2 bottom-full mb-1 w-72 bg-white rounded-2xl shadow-lg border border-slate-200/80 overflow-hidden">
            <div className="px-3 py-1 text-[10px] font-black text-slate-400 uppercase tracking-wider border-b border-slate-100">
              Tag người dùng
            </div>
            {mentionSuggestions.map(s => (
              <button key={s.lcid} type="button"
                onMouseDown={e => { e.preventDefault(); handleSelectMention(s.lcid); }}
                className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-blue-50 text-left transition-colors">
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

        {/* #hashtag dropdown */}
        {showHashtagMenu && hashtagSuggestions.length > 0 && (
          <div className="absolute z-50 left-2 bottom-full mb-1 w-64 bg-white rounded-2xl shadow-lg border border-slate-200/80 overflow-hidden">
            <div className="px-3 py-1.5 text-[10px] font-black text-indigo-500 uppercase tracking-wider border-b border-slate-100 flex items-center justify-between">
              <span>Gợi ý thẻ</span>
              <span className="text-[9px] text-slate-400 font-normal">#hashtag</span>
            </div>
            <div className="max-h-48 overflow-y-auto divide-y divide-slate-50">
              {hashtagSuggestions.map(tag => (
                <button
                  key={tag}
                  type="button"
                  onMouseDown={e => { e.preventDefault(); handleSelectHashtag(tag); }}
                  className="w-full flex items-center gap-2 px-3 py-2 hover:bg-indigo-50/80 text-left transition-colors cursor-pointer"
                >
                  <div className="w-6 h-6 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs font-bold shrink-0">
                    #
                  </div>
                  <span className="text-xs font-bold text-slate-700 hover:text-indigo-600">
                    #{tag}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ── Editor global styles ── */}
      <style>{`
        .lc-editor-body {
          word-break: break-word;
        }
        .lc-editor-body p {
          margin: 0.25em 0;
        }
        .lc-editor-body ul,
        .lc-editor-body ol {
          padding-left: 1.5em;
        }
        .lc-editor-body h1 { font-size: 1.5em; font-weight: 700; margin: 0.5em 0 0.25em; }
        .lc-editor-body h2 { font-size: 1.25em; font-weight: 700; margin: 0.4em 0 0.2em; }
        .lc-editor-body h3 { font-size: 1.1em; font-weight: 600; margin: 0.3em 0 0.15em; }
        .lc-editor-body code {
          background: rgba(0,0,0,0.06);
          border-radius: 4px;
          padding: 0.1em 0.3em;
          font-size: 0.9em;
          font-family: 'Fira Code', 'JetBrains Mono', monospace;
        }
        .lc-editor-body blockquote {
          border-left: 3px solid #cbd5e1;
          padding-left: 0.8em;
          color: #64748b;
          margin: 0.5em 0;
        }
        .lc-editor-body a {
          color: #2563eb;
          text-decoration: underline;
        }
        .lc-editor-body img {
          max-width: 100%;
          border-radius: 8px;
          margin: 0.5em 0;
        }
        .lc-editor-body .Tiptap-mathematics-editor,
        .lc-editor-body .Tiptap-mathematics-render,
        .lc-editor-body .tiptap-mathematics-editor,
        .lc-editor-body .tiptap-mathematics-render {
          display: inline-flex;
          align-items: center;
          padding: 0 4px;
          margin: 0 2px;
          border-radius: 4px;
          background: rgba(59, 130, 246, 0.08);
          border: 1px solid rgba(59, 130, 246, 0.2);
          vertical-align: middle;
        }
        .lc-editor-body .tiptap-mathematics-render--editable {
          cursor: pointer;
        }
        .lc-editor-body .tiptap-mathematics-render:hover {
          background: rgba(59, 130, 246, 0.15);
        }
        .lc-editor-body .inline-math-error,
        .lc-editor-body .block-math-error {
          color: #ef4444;
          background: rgba(239, 68, 68, 0.1);
          border: 1px solid rgba(239, 68, 68, 0.3);
        }
        .lc-editor-body .lc-hashtag {
          word-break: keep-all;
          white-space: nowrap;
        }
        .lc-editor-body .ProseMirror-focused {
          outline: none;
        }
        .lc-editor-body .is-editor-empty:first-child::before {
          content: attr(data-placeholder);
          color: #94a3b8;
          pointer-events: none;
          display: block;
          white-space: normal;
          word-break: break-word;
          overflow-wrap: break-word;
        }
        .lc-editor-body mark {
          border-radius: 2px;
          padding: 0.05em 0.1em;
        }
      `}</style>
    </div>
  );
};

// Aliases cho công cụ nhập liệu chuẩn LC Edu
export const LCInputEditor = LCRichEditor;
export const NhapLieuLC = LCRichEditor;

export default LCRichEditor;
