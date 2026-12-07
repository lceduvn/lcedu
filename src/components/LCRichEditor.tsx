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
import { Plugin, PluginKey } from '@tiptap/pm/state';
import 'katex/dist/katex.min.css';
import { LCFloatingModal } from './LCFloatingModal';
import {
  ManagedImageItem,
  loadImageHistory,
  saveImageHistory,
  loadImageTrash,
  moveImagesToTrash,
  restoreImagesFromTrash,
  permanentlyDeleteImages,
  installGlobalDeletedImageHider,
  loadFileHistory,
  saveFileHistory,
  loadFileTrash,
  moveFilesToTrash,
  restoreFilesFromTrash,
  permanentlyDeleteFiles,
} from '../utils/imageTrashService';
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  Code,
  Link as LinkIcon,
  Upload,
  Trash2,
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
import { markdownLatexToTiptapHtml, tiptapJsonToMarkdownLatex } from '../utils/richMarkdownBridge';

// ── Danh sách hashtag gợi ý phổ biến ──
const DEFAULT_HASHTAGS = [
  'lcedu', 'toanhoc', 'vatly', 'hoahoc', 'sinhoc',
  'tienganh', 'nguvan', 'lichsu', 'dialy', 'tinhoc',
  'onthi', 'hoidap', 'chiase', 'tintuc', 'tailieu'
];

// ── TipTap Extension: Tự động chuyển đổi Markdown inline & LaTeX realtime (kể cả khi gõ IME / paste) ──
const MarkdownAutoConvert = Extension.create({
  name: 'markdownAutoConvert',
  addInputRules() {
    return [
      new InputRule({
        find: /\*\*([^*\n]+?)\*\*$/,
        handler: ({ state, range, match }) => {
          const text = match[1];
          const boldMark = state.schema.marks.bold;
          if (!text || !boldMark) return;
          state.tr
            .replaceWith(range.from, range.to, state.schema.text(text, [boldMark.create()]))
            .removeStoredMark(boldMark);
        },
      }),
      new InputRule({
        find: /(?:^|[^\*])\*([^*\n]+?)\*$/,
        handler: ({ state, range, match }) => {
          const text = match[1];
          const italicMark = state.schema.marks.italic;
          if (!text || !italicMark) return;
          const start = range.from + (match[0].startsWith('*') ? 0 : 1);
          state.tr
            .replaceWith(start, range.to, state.schema.text(text, [italicMark.create()]))
            .removeStoredMark(italicMark);
        },
      }),
      new InputRule({
        find: /~~([^~\n]+?)~~$/,
        handler: ({ state, range, match }) => {
          const text = match[1];
          const strikeMark = state.schema.marks.strike;
          if (!text || !strikeMark) return;
          state.tr
            .replaceWith(range.from, range.to, state.schema.text(text, [strikeMark.create()]))
            .removeStoredMark(strikeMark);
        },
      }),
      new InputRule({
        find: /`([^`\n]+?)`$/,
        handler: ({ state, range, match }) => {
          const text = match[1];
          const codeMark = state.schema.marks.code;
          if (!text || !codeMark) return;
          state.tr
            .replaceWith(range.from, range.to, state.schema.text(text, [codeMark.create()]))
            .removeStoredMark(codeMark);
        },
      }),
    ];
  },
  addProseMirrorPlugins() {
    const key = new PluginKey('lcMarkdownMathAutoConvert');
    return [
      new Plugin({
        key,
        appendTransaction(transactions, _oldState, newState) {
          if (!transactions.some((t) => t.docChanged)) return null;
          let tr: any = null;

          newState.doc.descendants((node, pos) => {
            if (tr) return false;
            if (!node.isText || !node.text) return;
            if (node.marks.some((m) => m.type.spec.code)) return;

            const txt = node.text;

            // 1. Bold **...**
            const boldMatch = /\*\*([^*\n]+?)\*\*/.exec(txt);
            if (boldMatch && newState.schema.marks.bold) {
              const from = pos + boldMatch.index;
              const to = from + boldMatch[0].length;
              const mark = newState.schema.marks.bold;
              tr = newState.tr
                .replaceWith(from, to, newState.schema.text(boldMatch[1], [...node.marks, mark.create()]))
                .removeStoredMark(mark);
              return false;
            }

            // 2. Strike ~~...~~
            const strikeMatch = /~~([^~\n]+?)~~/.exec(txt);
            if (strikeMatch && newState.schema.marks.strike) {
              const from = pos + strikeMatch.index;
              const to = from + strikeMatch[0].length;
              const mark = newState.schema.marks.strike;
              tr = newState.tr
                .replaceWith(from, to, newState.schema.text(strikeMatch[1], [...node.marks, mark.create()]))
                .removeStoredMark(mark);
              return false;
            }

            // 3. Inline Code `...`
            const codeMatch = /`([^`\n]+?)`/.exec(txt);
            if (codeMatch && newState.schema.marks.code) {
              const from = pos + codeMatch.index;
              const to = from + codeMatch[0].length;
              const mark = newState.schema.marks.code;
              tr = newState.tr
                .replaceWith(from, to, newState.schema.text(codeMatch[1], [...node.marks, mark.create()]))
                .removeStoredMark(mark);
              return false;
            }

            // 4. Inline/Block Math $$...$$ or $...$
            const blockMathMatch = /\$\$([^$\n]+?)\$\$/.exec(txt);
            const inlineMathType = newState.schema.nodes.inlineMath;
            if (blockMathMatch && inlineMathType) {
              const latex = blockMathMatch[1].trim();
              if (latex) {
                const from = pos + blockMathMatch.index;
                const to = from + blockMathMatch[0].length;
                tr = newState.tr.replaceWith(from, to, inlineMathType.create({ latex }));
                return false;
              }
            }

            const inlineMathMatch = /(?:^|[^$\\])\$([^$\n]+?)\$(?!\$)/.exec(txt);
            if (inlineMathMatch && inlineMathType) {
              const rawFormula = inlineMathMatch[1];
              const latex = rawFormula.trim();
              if (latex && !/^\s|\s$/.test(rawFormula)) {
                const offset = inlineMathMatch[0].startsWith('$') ? 0 : 1;
                const from = pos + inlineMathMatch.index + offset;
                const to = pos + inlineMathMatch.index + inlineMathMatch[0].length;
                tr = newState.tr.replaceWith(from, to, inlineMathType.create({ latex }));
                return false;
              }
            }
          });

          return tr;
        },
      }),
    ];
  },
});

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

// ── Bảng ký tự toán học đầy đủ theo nhóm (chuẩn LaTeX / KaTeX) ──
const MATH_SYMBOL_GROUPS: { group: string; items: { label: string; tex: string; desc: string }[] }[] = [
  {
    group: 'Đại số',
    items: [
      { label: '√', tex: '\\sqrt{}', desc: 'Căn bậc hai' },
      { label: 'ⁿ√', tex: '\\sqrt[n]{}', desc: 'Căn bậc n' },
      { label: 'x²', tex: '^{2}', desc: 'Lũy thừa 2' },
      { label: 'xⁿ', tex: '^{n}', desc: 'Lũy thừa n' },
      { label: 'x₁', tex: '_{1}', desc: 'Chỉ số dưới' },
      { label: 'a/b', tex: '\\frac{a}{b}', desc: 'Phân số' },
      { label: '|x|', tex: '|x|', desc: 'Giá trị tuyệt đối' },
      { label: '±', tex: '\\pm', desc: 'Cộng trừ' },
      { label: '∓', tex: '\\mp', desc: 'Trừ cộng' },
      { label: '×', tex: '\\times', desc: 'Nhân' },
      { label: '÷', tex: '\\div', desc: 'Chia' },
      { label: '·', tex: '\\cdot', desc: 'Nhân chấm' },
      { label: '≤', tex: '\\leq', desc: 'Nhỏ hơn hoặc bằng' },
      { label: '≥', tex: '\\geq', desc: 'Lớn hơn hoặc bằng' },
      { label: '≠', tex: '\\neq', desc: 'Khác' },
      { label: '≈', tex: '\\approx', desc: 'Xấp xỉ' },
      { label: '≡', tex: '\\equiv', desc: 'Đồng dư / Tương đương' },
      { label: '∝', tex: '\\propto', desc: 'Tỉ lệ thuận' },
    ],
  },
  {
    group: 'Giải tích',
    items: [
      { label: '∑', tex: '\\sum_{i=1}^{n}', desc: 'Tổng sigma' },
      { label: '∏', tex: '\\prod_{i=1}^{n}', desc: 'Tích pi' },
      { label: '∫', tex: '\\int_{a}^{b}', desc: 'Tích phân' },
      { label: '∬', tex: '\\iint', desc: 'Tích phân kép' },
      { label: '∮', tex: '\\oint', desc: 'Tích phân đường kín' },
      { label: 'lim', tex: '\\lim_{x \\to \\infty}', desc: 'Giới hạn' },
      { label: '∂', tex: '\\partial', desc: 'Đạo hàm riêng' },
      { label: '∇', tex: '\\nabla', desc: 'Nabla / Gradient' },
      { label: '∞', tex: '\\infty', desc: 'Vô cực' },
      { label: 'f′', tex: "f'(x)", desc: 'Đạo hàm bậc 1' },
      { label: 'dx', tex: '\\mathrm{d}x', desc: 'Vi phân dx' },
      { label: 'log', tex: '\\log_{a}{b}', desc: 'Logarit' },
      { label: 'ln', tex: '\\ln{x}', desc: 'Logarit tự nhiên' },
      { label: 'eˣ', tex: 'e^{x}', desc: 'Hàm mũ e' },
    ],
  },
  {
    group: 'Hình học',
    items: [
      { label: '∠', tex: '\\angle', desc: 'Góc' },
      { label: '△', tex: '\\triangle', desc: 'Tam giác' },
      { label: '⊥', tex: '\\perp', desc: 'Vuông góc' },
      { label: '∥', tex: '\\parallel', desc: 'Song song' },
      { label: '°', tex: '^{\\circ}', desc: 'Độ' },
      { label: 'π', tex: '\\pi', desc: 'Pi' },
      { label: 'v⃗', tex: '\\vec{v}', desc: 'Vectơ' },
      { label: 'AB⃗', tex: '\\overrightarrow{AB}', desc: 'Vectơ AB' },
      { label: '≅', tex: '\\cong', desc: 'Bằng nhau (hình học)' },
      { label: '∼', tex: '\\sim', desc: 'Đồng dạng' },
      { label: 'sin', tex: '\\sin{\\alpha}', desc: 'Sin' },
      { label: 'cos', tex: '\\cos{\\alpha}', desc: 'Cos' },
      { label: 'tan', tex: '\\tan{\\alpha}', desc: 'Tan' },
    ],
  },
  {
    group: 'Tập hợp & Logic',
    items: [
      { label: '∈', tex: '\\in', desc: 'Thuộc' },
      { label: '∉', tex: '\\notin', desc: 'Không thuộc' },
      { label: '⊂', tex: '\\subset', desc: 'Tập con thực sự' },
      { label: '⊆', tex: '\\subseteq', desc: 'Tập con' },
      { label: '∪', tex: '\\cup', desc: 'Hợp' },
      { label: '∩', tex: '\\cap', desc: 'Giao' },
      { label: '∅', tex: '\\emptyset', desc: 'Tập rỗng' },
      { label: '∀', tex: '\\forall', desc: 'Với mọi' },
      { label: '∃', tex: '\\exists', desc: 'Tồn tại' },
      { label: '¬', tex: '\\neg', desc: 'Phủ định' },
      { label: '∧', tex: '\\land', desc: 'Và (AND)' },
      { label: '∨', tex: '\\lor', desc: 'Hoặc (OR)' },
      { label: '→', tex: '\\rightarrow', desc: 'Suy ra / Mũi tên phải' },
      { label: '⇒', tex: '\\Rightarrow', desc: 'Suy ra (kép)' },
      { label: '⇔', tex: '\\Leftrightarrow', desc: 'Tương đương' },
      { label: 'ℝ', tex: '\\mathbb{R}', desc: 'Tập số thực' },
      { label: 'ℕ', tex: '\\mathbb{N}', desc: 'Tập số tự nhiên' },
      { label: 'ℤ', tex: '\\mathbb{Z}', desc: 'Tập số nguyên' },
    ],
  },
  {
    group: 'Hy Lạp',
    items: [
      { label: 'α', tex: '\\alpha', desc: 'Alpha' },
      { label: 'β', tex: '\\beta', desc: 'Beta' },
      { label: 'γ', tex: '\\gamma', desc: 'Gamma' },
      { label: 'δ', tex: '\\delta', desc: 'Delta nhỏ' },
      { label: 'Δ', tex: '\\Delta', desc: 'Delta lớn' },
      { label: 'ε', tex: '\\varepsilon', desc: 'Epsilon' },
      { label: 'θ', tex: '\\theta', desc: 'Theta' },
      { label: 'λ', tex: '\\lambda', desc: 'Lambda' },
      { label: 'μ', tex: '\\mu', desc: 'Mu' },
      { label: 'ρ', tex: '\\rho', desc: 'Rho' },
      { label: 'σ', tex: '\\sigma', desc: 'Sigma' },
      { label: 'τ', tex: '\\tau', desc: 'Tau' },
      { label: 'φ', tex: '\\varphi', desc: 'Phi' },
      { label: 'ω', tex: '\\omega', desc: 'Omega nhỏ' },
      { label: 'Ω', tex: '\\Omega', desc: 'Omega lớn' },
    ],
  },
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
  /** Optional unique ID to target modal open events to a single LCRichEditor instance */
  editorId?: string;
  /** Output format: 'html' (default) or 'markdown' (Markdown + $LaTeX$ for exams/questions) */
  outputFormat?: 'html' | 'markdown';
  /** Keep toolbar visible even before focus */
  alwaysShowToolbar?: boolean;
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
  editorId,
  outputFormat = 'html',
  alwaysShowToolbar = false,
}) => {
  const [focused, setFocused] = useState(false);
  const [editingMath, setEditingMath] = useState<{ pos: number; latex: string; isBlock: boolean } | null>(null);
  const lastEmittedRef = useRef<string>(value || '');
  const [linkPopupOpen, setLinkPopupOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkText, setLinkText] = useState('');
  const [mathPanelOpen, setMathPanelOpen] = useState(false);
  const [mathCategory, setMathCategory] = useState<string>('Đại số');
  const [colorPickerOpen, setColorPickerOpen] = useState(false);
  const [customColorHex, setCustomColorHex] = useState('#2563eb');
  const [customColorAlpha, setCustomColorAlpha] = useState(100);
  const [highlightPickerOpen, setHighlightPickerOpen] = useState(false);

  // Upload state & ImgBB Modal
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [imageModalTab, setImageModalTab] = useState<'library' | 'trash'>('library');
  const [isSelectingImages, setIsSelectingImages] = useState(false);
  const [selectedImageUrls, setSelectedImageUrls] = useState<string[]>([]);
  const [confirmPermanentDeleteOpen, setConfirmPermanentDeleteOpen] = useState(false);
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const [imgbbHistory, setImgbbHistory] = useState<ManagedImageItem[]>(() => loadImageHistory());
  const [imgbbTrash, setImgbbTrash] = useState<ManagedImageItem[]>(() => loadImageTrash());

  // File Modal & Thùng rác 30 ngày
  const [fileModalOpen, setFileModalOpen] = useState(false);
  const [fileModalTab, setFileModalTab] = useState<'library' | 'trash'>('library');
  const [isSelectingFiles, setIsSelectingFiles] = useState(false);
  const [selectedFileUrls, setSelectedFileUrls] = useState<string[]>([]);
  const [confirmPermanentDeleteFileOpen, setConfirmPermanentDeleteFileOpen] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [fileHistory, setFileHistory] = useState<ManagedImageItem[]>(() => loadFileHistory());
  const [fileTrash, setFileTrash] = useState<ManagedImageItem[]>(() => loadFileTrash());

  useEffect(() => {
    installGlobalDeletedImageHider();
    const openImg = (ev: Event) => {
      const targetId = (ev as CustomEvent<{ targetId?: string }>)?.detail?.targetId;
      if (targetId && targetId !== editorId) return;
      if (!targetId && editorId) return;
      setImageModalOpen(true);
    };
    const openFile = (ev: Event) => {
      const targetId = (ev as CustomEvent<{ targetId?: string }>)?.detail?.targetId;
      if (targetId && targetId !== editorId) return;
      if (!targetId && editorId) return;
      setFileModalOpen(true);
    };
    window.addEventListener('lc-editor-open-image-modal', openImg);
    window.addEventListener('lc-editor-open-file-modal', openFile);
    return () => {
      window.removeEventListener('lc-editor-open-image-modal', openImg);
      window.removeEventListener('lc-editor-open-file-modal', openFile);
    };
  }, [editorId]);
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
        inlineOptions: {
          onClick: (node, pos) => {
            setEditingMath({ pos, latex: String(node.attrs?.latex || ''), isBlock: false });
          },
        },
        blockOptions: {
          onClick: (node, pos) => {
            setEditingMath({ pos, latex: String(node.attrs?.latex || ''), isBlock: true });
          },
        },
      }),
      MathAutoConvert,
      MarkdownAutoConvert,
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
    content: outputFormat === 'markdown' ? markdownLatexToTiptapHtml(value || '') : (value || ''),
    editable: !disabled,
    editorProps: {
      attributes: {
        class: `lc-editor-body outline-none min-h-[${Math.max(minRows * 1.5, 4)}em] px-3 py-2 text-sm leading-relaxed ${className}`,
        'aria-label': ariaLabel || 'Nhập liệu LC',
      },
    },
    onUpdate: ({ editor: ed }) => {
      const nextVal =
        outputFormat === 'markdown' ? tiptapJsonToMarkdownLatex(ed.getJSON()) : ed.getHTML();
      lastEmittedRef.current = nextVal;
      onChange(nextVal);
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
    if (!editor) return;
    if (outputFormat === 'markdown') {
      if ((value || '') !== lastEmittedRef.current) {
        lastEmittedRef.current = value || '';
        editor.commands.setContent(markdownLatexToTiptapHtml(value || ''), false);
      }
    } else if (value !== editor.getHTML()) {
      editor.commands.setContent(value || '', false);
    }
  }, [value, editor, outputFormat]);

  // ── Upload handlers ──
  const uploadAndInsertImage = async (file: File) => {
    const maxBytes = maxFileSizeMB * 1024 * 1024;
    if (file.size > maxBytes) {
      const msg = `Ảnh quá lớn (tối đa ${maxFileSizeMB}MB).`;
      showToast ? showToast(msg, 'error') : alert(msg);
      return;
    }
    setIsUploadingImage(true);
    try {
      const url = await uploadImageToImgBB(file);
      const cleanName = file.name.replace(/\.[^/.]+$/, '') || 'Ảnh';
      if (editor) {
        editor.chain().focus().setImage({ src: url, alt: cleanName }).run();
      }
      setImgbbHistory(prev => {
        const next = [{ url, name: cleanName, uploadedAt: Date.now() }, ...prev.filter(i => i.url !== url)].slice(0, 60);
        saveImageHistory(next);
        return next;
      });
      setImageModalOpen(false);
      onUploadSuccess?.({ type: 'image', url, name: file.name });
      showToast?.('Đã tải ảnh lên thành công!', 'success');
    } catch (err: any) {
      const msg = err?.message || 'Không thể tải ảnh lên.';
      showToast ? showToast(msg, 'error') : alert(msg);
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const file = files[0];
    e.target.value = '';
    await uploadAndInsertImage(file);
  };

  const uploadAndInsertFile = async (file: File) => {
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
      setFileHistory(prev => {
        const next = [{ url: res.url, name: res.name || file.name, uploadedAt: Date.now() }, ...prev.filter(i => i.url !== res.url)].slice(0, 60);
        saveFileHistory(next);
        return next;
      });
      setFileModalOpen(false);
      onUploadSuccess?.({ type: 'file', url: res.url, name: res.name });
      showToast?.(`Đã tải tệp "${file.name}" lên thành công!`, 'success');
    } catch (err: any) {
      const msg = err?.message || 'Không thể tải tệp lên.';
      showToast ? showToast(msg, 'error') : alert(msg);
    } finally {
      setIsUploadingFile(false);
    }
  };

  const handleAnyFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const file = files[0];
    e.target.value = '';
    await uploadAndInsertFile(file);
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

  const showBar = showToolbar && !disabled && (alwaysShowToolbar || focused || linkPopupOpen || Boolean(editingMath) || isUploadingImage || isUploadingFile || mathPanelOpen || colorPickerOpen || highlightPickerOpen);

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
              <div className="absolute z-50 top-full left-0 mt-1 p-2.5 bg-white rounded-xl shadow-lg border border-slate-200 w-52">
                <div className="text-[10px] font-bold text-slate-400 mb-1.5">Màu chữ</div>
                <div className="grid grid-cols-6 gap-1">
                  {PRESET_COLORS.map(c => (
                    <button key={c} type="button" className="w-5 h-5 rounded-full border border-slate-200 hover:scale-110 transition-transform cursor-pointer"
                      style={{ backgroundColor: c }}
                      onMouseDown={e => { e.preventDefault(); editor.chain().focus().setColor(c).run(); setColorPickerOpen(false); }}
                    />
                  ))}
                </div>
                <div className="mt-2.5 pt-2 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold text-slate-500">Tự chọn</span>
                    <input
                      type="color"
                      value={customColorHex}
                      onChange={e => setCustomColorHex(e.target.value)}
                      className="w-7 h-5 p-0 border-0 rounded cursor-pointer bg-transparent"
                      title="Chọn màu tự do"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] text-slate-500">
                      <span>Độ mờ (Alpha)</span>
                      <span className="font-mono font-semibold">{customColorAlpha}%</span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={100}
                      value={customColorAlpha}
                      onChange={e => setCustomColorAlpha(Number(e.target.value))}
                      className="w-full h-1.5 accent-blue-600 cursor-pointer"
                    />
                  </div>
                  <button
                    type="button"
                    className="w-full py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-[10px] font-bold transition-colors cursor-pointer"
                    onMouseDown={e => {
                      e.preventDefault();
                      const hex = customColorHex.replace('#', '');
                      const r = parseInt(hex.slice(0, 2), 16) || 0;
                      const g = parseInt(hex.slice(2, 4), 16) || 0;
                      const b = parseInt(hex.slice(4, 6), 16) || 0;
                      const a = +(customColorAlpha / 100).toFixed(2);
                      const colorVal = a >= 1 ? customColorHex : `rgba(${r}, ${g}, ${b}, ${a})`;
                      editor.chain().focus().setColor(colorVal).run();
                      setColorPickerOpen(false);
                    }}
                  >
                    Áp dụng màu
                  </button>
                </div>
                <button type="button" className="mt-1.5 w-full text-[10px] text-slate-500 hover:text-red-500 transition-colors cursor-pointer"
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
              <div className="absolute z-50 top-full left-0 mt-1 p-2.5 bg-white rounded-xl shadow-lg border border-slate-200 w-80">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Ký tự toán học (LaTeX)</span>
                </div>
                <div className="flex flex-wrap gap-1 mb-2">
                  {MATH_SYMBOL_GROUPS.map(g => (
                    <button
                      key={g.group}
                      type="button"
                      onMouseDown={e => { e.preventDefault(); setMathCategory(g.group); }}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition-colors cursor-pointer ${
                        mathCategory === g.group
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {g.group}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-6 gap-1 max-h-48 overflow-y-auto">
                  {(MATH_SYMBOL_GROUPS.find(g => g.group === mathCategory)?.items || MATH_SYMBOL_GROUPS[0].items).map(s => (
                    <button key={s.tex} type="button" title={`${s.desc} — ${s.tex}`}
                      className="w-10 h-9 rounded-lg border border-slate-100 hover:bg-blue-50 hover:border-blue-300 flex items-center justify-center text-xs font-medium transition-all cursor-pointer"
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
              className={`${tbBtn(isUploadingImage || imageModalOpen)} text-sky-600 hover:text-sky-700`}
              onMouseDown={e => { e.preventDefault(); setImageModalOpen(true); }}>
              {isUploadingImage ? <Loader2 size={13} className="animate-spin text-sky-600" /> : <ImageIcon size={13} />}
            </button>
          )}

          {/* Upload File */}
          {enableFileUpload && (
            <button type="button" disabled={isUploadingFile} title={`Tải tệp đính kèm (tối đa ${maxFileSizeMB}MB)`}
              className={`${tbBtn(isUploadingFile || fileModalOpen)} text-indigo-600 hover:text-indigo-700`}
              onMouseDown={e => { e.preventDefault(); setFileModalOpen(true); }}>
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

      {/* ── Inline Math Editor Popup ── */}
      {editingMath && (
        <div className={`flex items-center gap-1.5 px-3 py-1.5 border-b ${
          isDark ? 'bg-slate-800 border-slate-700' : 'bg-indigo-50/70 border-indigo-100'
        }`}>
          <span className="text-[11px] font-bold text-indigo-700 shrink-0">LaTeX:</span>
          <input
            type="text"
            value={editingMath.latex}
            onChange={(e) => setEditingMath((prev) => (prev ? { ...prev, latex: e.target.value } : null))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (editingMath.isBlock) {
                  (editor.chain().focus() as any).updateBlockMath({ pos: editingMath.pos, latex: editingMath.latex }).run();
                } else {
                  (editor.chain().focus() as any).updateInlineMath({ pos: editingMath.pos, latex: editingMath.latex }).run();
                }
                setEditingMath(null);
              } else if (e.key === 'Escape') {
                e.preventDefault();
                setEditingMath(null);
              }
            }}
            className={`flex-1 px-2.5 py-1 rounded-lg border text-xs font-mono focus:outline-none ${
              isDark ? 'bg-slate-900 border-slate-600 text-slate-100' : 'bg-white border-indigo-200 text-slate-800'
            }`}
          />
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              if (editingMath.isBlock) {
                (editor.chain().focus() as any).updateBlockMath({ pos: editingMath.pos, latex: editingMath.latex }).run();
              } else {
                (editor.chain().focus() as any).updateInlineMath({ pos: editingMath.pos, latex: editingMath.latex }).run();
              }
              setEditingMath(null);
            }}
            className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 cursor-pointer"
          >
            Cập nhật
          </button>
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              setEditingMath(null);
            }}
            className="p-1 rounded-lg cursor-pointer text-slate-400 hover:text-slate-600"
          >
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
          float: left;
          color: #94a3b8;
          pointer-events: none;
          height: 0;
        }
        .lc-editor-body mark {
          border-radius: 2px;
          padding: 0.05em 0.1em;
        }
      `}</style>

      {/* Khung nổi cỡ lớn: Tải ảnh lên ImgBB & Thư viện ảnh đã tải */}
      <LCFloatingModal
        isOpen={imageModalOpen}
        onClose={() => setImageModalOpen(false)}
        title="Tải ảnh lên ImgBB"
        subtitle="Kéo thả ảnh vào khung bên dưới hoặc chọn ảnh đã từng tải lên"
        icon={<ImageIcon className="w-5 h-5" />}
      >
        <div className="p-5 sm:p-6 space-y-6">
          {/* Khu vực kéo thả hoặc chọn file */}
          <div
            onDragOver={(e) => { e.preventDefault(); setIsDraggingImage(true); }}
            onDragLeave={() => setIsDraggingImage(false)}
            onDrop={async (e) => {
              e.preventDefault();
              setIsDraggingImage(false);
              const file = e.dataTransfer.files?.[0];
              if (file && file.type.startsWith('image/')) {
                await uploadAndInsertImage(file);
              }
            }}
            onClick={() => !isUploadingImage && imageInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-8 text-center transition-all cursor-pointer ${
              isDraggingImage
                ? 'border-blue-500 bg-blue-50/70'
                : 'border-slate-300 hover:border-blue-400 hover:bg-slate-50/80'
            }`}
          >
            {isUploadingImage ? (
              <div className="flex flex-col items-center gap-2 text-blue-600">
                <Loader2 className="w-8 h-8 animate-spin" />
                <span className="text-sm font-semibold">Đang nén WebP & tải ảnh lên ImgBB...</span>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <div className="w-12 h-12 rounded-2xl bg-sky-50 border border-sky-200 text-sky-600 flex items-center justify-center">
                  <Upload className="w-6 h-6" />
                </div>
                <p className="text-sm font-bold text-slate-800">
                  Kéo thả ảnh vào đây hoặc bấm để chọn tệp
                </p>
                <p className="text-xs text-slate-500">
                  Hỗ trợ PNG, JPG, GIF, WebP (tự động tối ưu WebP, tối đa {maxFileSizeMB}MB)
                </p>
              </div>
            )}
          </div>

          {/* Thanh chuyển Tab Thư viện ảnh / Thùng rác 30 ngày & Chọn nhiều ảnh */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setImageModalTab('library');
                    setSelectedImageUrls([]);
                    setConfirmPermanentDeleteOpen(false);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    imageModalTab === 'library' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Ảnh đã tải lên ({imgbbHistory.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setImageModalTab('trash');
                    setSelectedImageUrls([]);
                    setConfirmPermanentDeleteOpen(false);
                    setImgbbTrash(loadImageTrash());
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    imageModalTab === 'trash' ? 'bg-white text-red-600 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Thùng rác ({imgbbTrash.length})
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsSelectingImages((p) => !p);
                    setSelectedImageUrls([]);
                    setConfirmPermanentDeleteOpen(false);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    isSelectingImages
                      ? 'bg-blue-50 border-blue-300 text-blue-700'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {isSelectingImages ? 'Xong' : 'Chọn nhiều ảnh'}
                </button>

                {isSelectingImages && (
                  <button
                    type="button"
                    onClick={() => {
                      const list = imageModalTab === 'library' ? imgbbHistory : imgbbTrash;
                      if (selectedImageUrls.length === list.length) {
                        setSelectedImageUrls([]);
                      } else {
                        setSelectedImageUrls(list.map((i) => i.url));
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                  >
                    {selectedImageUrls.length === (imageModalTab === 'library' ? imgbbHistory.length : imgbbTrash.length)
                      ? 'Bỏ chọn tất cả'
                      : 'Chọn tất cả'}
                  </button>
                )}

                {imageModalTab === 'library' && selectedImageUrls.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      moveImagesToTrash(selectedImageUrls);
                      setImgbbHistory(loadImageHistory());
                      setImgbbTrash(loadImageTrash());
                      setSelectedImageUrls([]);
                      setIsSelectingImages(false);
                      showToast?.('Đã chuyển ảnh vào Thùng rác (tự xóa vĩnh viễn sau 30 ngày).', 'info');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Xóa ảnh khỏi LC Edu ({selectedImageUrls.length})</span>
                  </button>
                )}

                {imageModalTab === 'trash' && selectedImageUrls.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        restoreImagesFromTrash(selectedImageUrls);
                        setImgbbHistory(loadImageHistory());
                        setImgbbTrash(loadImageTrash());
                        setSelectedImageUrls([]);
                        setIsSelectingImages(false);
                        showToast?.('Đã khôi phục ảnh thành công!', 'success');
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition-colors cursor-pointer"
                    >
                      Khôi phục ({selectedImageUrls.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmPermanentDeleteOpen(true)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Xóa vĩnh viễn ({selectedImageUrls.length})</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {imageModalTab === 'trash' && (
              <div className="mb-3 px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                Ảnh trong Thùng rác sẽ tạm ẩn trên toàn bộ bài viết, bài học, bài kiểm tra. Nếu không khôi phục, hệ thống sẽ tự động xóa vĩnh viễn sau <strong>30 ngày</strong>.
              </div>
            )}

            {confirmPermanentDeleteOpen && selectedImageUrls.length > 0 && (
              <div className="mb-4 p-4 rounded-2xl bg-red-50 border border-red-300 space-y-3">
                <div className="text-xs font-bold text-red-800 leading-relaxed">
                  CẢNH BÁO XÓA VĨNH VIỄN: Nếu xóa vĩnh viễn {selectedImageUrls.length} ảnh đã chọn, hình ảnh trong các bài viết, bài học, bài kiểm tra... có dùng hình đó cũng sẽ bị xóa, mất hiệu lực và không còn hiển thị. Bạn có chắc chắn đồng ý xóa không?
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmPermanentDeleteOpen(false)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      permanentlyDeleteImages(selectedImageUrls);
                      setImgbbHistory(loadImageHistory());
                      setImgbbTrash(loadImageTrash());
                      setSelectedImageUrls([]);
                      setIsSelectingImages(false);
                      setConfirmPermanentDeleteOpen(false);
                      showToast?.('Đã xóa vĩnh viễn ảnh khỏi LC Edu.', 'info');
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold bg-red-600 hover:bg-red-700 text-white cursor-pointer"
                  >
                    Đồng ý xóa vĩnh viễn
                  </button>
                </div>
              </div>
            )}

            {(() => {
              const list = imageModalTab === 'library' ? imgbbHistory : imgbbTrash;
              if (list.length === 0) {
                return (
                  <div className="text-center py-8 rounded-2xl border border-slate-100 bg-slate-50/60 text-xs text-slate-400">
                    {imageModalTab === 'library'
                      ? 'Chưa có ảnh nào được tải lên gần đây.'
                      : 'Thùng rác đang trống.'}
                  </div>
                );
              }
              return (
                <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2.5">
                  {list.map((item, idx) => {
                    const isSelected = selectedImageUrls.includes(item.url);
                    const daysLeft = item.deletedAt
                      ? Math.max(0, 30 - Math.floor((Date.now() - item.deletedAt) / (24 * 60 * 60 * 1000)))
                      : null;
                    return (
                      <button
                        key={`${item.url}-${idx}`}
                        type="button"
                        title={item.name}
                        onClick={() => {
                          if (isSelectingImages || imageModalTab === 'trash') {
                            setSelectedImageUrls((prev) =>
                              prev.includes(item.url) ? prev.filter((u) => u !== item.url) : [...prev, item.url]
                            );
                            return;
                          }
                          if (editor) {
                            editor.chain().focus().setImage({ src: item.url, alt: item.name }).run();
                          }
                          setImageModalOpen(false);
                        }}
                        className={`group relative aspect-square rounded-xl overflow-hidden border bg-slate-100 transition-all cursor-pointer ${
                          isSelected
                            ? 'border-blue-600 ring-2 ring-blue-500'
                            : 'border-slate-200 hover:border-blue-500 hover:ring-2 hover:ring-blue-200'
                        }`}
                      >
                        <img
                          src={item.url}
                          alt={item.name}
                          loading="lazy"
                          decoding="async"
                          className={`w-full h-full object-cover ${imageModalTab === 'trash' ? 'opacity-60 grayscale' : ''}`}
                        />
                        {(isSelectingImages || isSelected) && (
                          <span
                            className={`absolute top-1.5 right-1.5 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold border ${
                              isSelected
                                ? 'bg-blue-600 text-white border-blue-600'
                                : 'bg-white/90 text-slate-500 border-slate-300'
                            }`}
                          >
                            {isSelected ? '✓' : ''}
                          </span>
                        )}
                        {daysLeft !== null && (
                          <span className="absolute bottom-1 left-1 right-1 px-1 py-0.5 rounded bg-slate-900/75 text-white text-[9px] font-semibold text-center truncate">
                            Còn {daysLeft} ngày
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        </div>
      </LCFloatingModal>

      {/* Khung nổi cỡ lớn: Tải tệp đính kèm & Thùng rác 30 ngày */}
      <LCFloatingModal
        isOpen={fileModalOpen}
        onClose={() => setFileModalOpen(false)}
        title="Quản lý tệp đính kèm"
        subtitle="Kéo thả tệp vào khung bên dưới hoặc chọn tệp đã từng tải lên"
        icon={<Paperclip className="w-5 h-5" />}
      >
        <div className="p-5 sm:p-6 space-y-6">
          <div
            onDragOver={(e) => { e.preventDefault(); setIsDraggingFile(true); }}
            onDragLeave={() => setIsDraggingFile(false)}
            onDrop={async (e) => {
              e.preventDefault();
              setIsDraggingFile(false);
              const file = e.dataTransfer.files?.[0];
              if (file) {
                await uploadAndInsertFile(file);
              }
            }}
            onClick={() => !isUploadingFile && fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-8 text-center transition-all cursor-pointer ${
              isDraggingFile
                ? 'border-indigo-500 bg-indigo-50/70'
                : 'border-slate-300 hover:border-indigo-400 hover:bg-slate-50/80'
            }`}
          >
            {isUploadingFile ? (
              <div className="flex flex-col items-center gap-2 text-indigo-600">
                <Loader2 className="w-8 h-8 animate-spin" />
                <span className="text-sm font-semibold">Đang tải tệp lên...</span>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center">
                  <Upload className="w-6 h-6" />
                </div>
                <p className="text-sm font-bold text-slate-800">
                  Kéo thả tệp vào đây hoặc bấm để chọn tệp
                </p>
                <p className="text-xs text-slate-500">
                  Hỗ trợ PDF, Word, Excel, PowerPoint, Zip... (tối đa {maxFileSizeMB}MB)
                </p>
              </div>
            )}
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setFileModalTab('library');
                    setSelectedFileUrls([]);
                    setConfirmPermanentDeleteFileOpen(false);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    fileModalTab === 'library' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Tệp đã tải lên ({fileHistory.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFileModalTab('trash');
                    setSelectedFileUrls([]);
                    setConfirmPermanentDeleteFileOpen(false);
                    setFileTrash(loadFileTrash());
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    fileModalTab === 'trash' ? 'bg-white text-red-600 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Thùng rác ({fileTrash.length})
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsSelectingFiles((p) => !p);
                    setSelectedFileUrls([]);
                    setConfirmPermanentDeleteFileOpen(false);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    isSelectingFiles
                      ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {isSelectingFiles ? 'Xong' : 'Chọn nhiều tệp'}
                </button>

                {isSelectingFiles && (
                  <button
                    type="button"
                    onClick={() => {
                      const list = fileModalTab === 'library' ? fileHistory : fileTrash;
                      if (selectedFileUrls.length === list.length) {
                        setSelectedFileUrls([]);
                      } else {
                        setSelectedFileUrls(list.map((i) => i.url));
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                  >
                    {selectedFileUrls.length === (fileModalTab === 'library' ? fileHistory.length : fileTrash.length)
                      ? 'Bỏ chọn tất cả'
                      : 'Chọn tất cả'}
                  </button>
                )}

                {fileModalTab === 'library' && selectedFileUrls.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      moveFilesToTrash(selectedFileUrls);
                      setFileHistory(loadFileHistory());
                      setFileTrash(loadFileTrash());
                      setSelectedFileUrls([]);
                      setIsSelectingFiles(false);
                      showToast?.('Đã chuyển tệp vào Thùng rác (tự xóa vĩnh viễn sau 30 ngày).', 'info');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Xóa tệp khỏi LC Edu ({selectedFileUrls.length})</span>
                  </button>
                )}

                {fileModalTab === 'trash' && selectedFileUrls.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        restoreFilesFromTrash(selectedFileUrls);
                        setFileHistory(loadFileHistory());
                        setFileTrash(loadFileTrash());
                        setSelectedFileUrls([]);
                        setIsSelectingFiles(false);
                        showToast?.('Đã khôi phục tệp thành công!', 'success');
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition-colors cursor-pointer"
                    >
                      Khôi phục ({selectedFileUrls.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmPermanentDeleteFileOpen(true)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Xóa vĩnh viễn ({selectedFileUrls.length})</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {fileModalTab === 'trash' && (
              <div className="mb-3 px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                Tệp trong Thùng rác sẽ hiển thị là <strong>Tệp không còn tồn tại</strong> trên toàn bộ bài viết, bài học, bài kiểm tra. Nếu không khôi phục, hệ thống sẽ tự động xóa vĩnh viễn sau <strong>30 ngày</strong>.
              </div>
            )}

            {confirmPermanentDeleteFileOpen && selectedFileUrls.length > 0 && (
              <div className="mb-4 p-4 rounded-2xl bg-red-50 border border-red-300 space-y-3">
                <div className="text-xs font-bold text-red-800 leading-relaxed">
                  CẢNH BÁO XÓA VĨNH VIỄN: Nếu xóa vĩnh viễn {selectedFileUrls.length} tệp đã chọn, tệp trong các bài viết, bài học, bài kiểm tra... có dùng tệp đó cũng sẽ bị xóa, mất hiệu lực và không còn hiển thị. Bạn có chắc chắn đồng ý xóa không?
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmPermanentDeleteFileOpen(false)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      permanentlyDeleteFiles(selectedFileUrls);
                      setFileHistory(loadFileHistory());
                      setFileTrash(loadFileTrash());
                      setSelectedFileUrls([]);
                      setIsSelectingFiles(false);
                      setConfirmPermanentDeleteFileOpen(false);
                      showToast?.('Đã xóa vĩnh viễn tệp khỏi LC Edu.', 'info');
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold bg-red-600 hover:bg-red-700 text-white cursor-pointer"
                  >
                    Đồng ý xóa vĩnh viễn
                  </button>
                </div>
              </div>
            )}

            {(() => {
              const list = fileModalTab === 'library' ? fileHistory : fileTrash;
              if (list.length === 0) {
                return (
                  <div className="text-center py-8 rounded-2xl border border-slate-100 bg-slate-50/60 text-xs text-slate-400">
                    {fileModalTab === 'library'
                      ? 'Chưa có tệp nào được tải lên gần đây.'
                      : 'Thùng rác đang trống.'}
                  </div>
                );
              }
              return (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden bg-white">
                  {list.map((item, idx) => {
                    const isSelected = selectedFileUrls.includes(item.url);
                    const daysLeft = item.deletedAt
                      ? Math.max(0, 30 - Math.floor((Date.now() - item.deletedAt) / (24 * 60 * 60 * 1000)))
                      : null;
                    return (
                      <button
                        key={`${item.url}-${idx}`}
                        type="button"
                        onClick={() => {
                          if (isSelectingFiles || fileModalTab === 'trash') {
                            setSelectedFileUrls((prev) =>
                              prev.includes(item.url) ? prev.filter((u) => u !== item.url) : [...prev, item.url]
                            );
                            return;
                          }
                          if (editor) {
                            editor.chain().focus()
                              .insertContent(`<p>📎 <a href="${item.url}" target="_blank">${item.name}</a></p>`)
                              .run();
                          }
                          setFileModalOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-3 px-4 py-3 text-left transition-colors cursor-pointer ${
                          isSelected ? 'bg-indigo-50/80' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Paperclip className="w-4 h-4 text-indigo-500 shrink-0" />
                          <span className="text-xs font-semibold text-slate-800 truncate">{item.name}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {daysLeft !== null && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                              Còn {daysLeft} ngày
                            </span>
                          )}
                          {(isSelectingFiles || isSelected) && (
                            <span
                              className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold border ${
                                isSelected
                                  ? 'bg-indigo-600 text-white border-indigo-600'
                                  : 'bg-white text-slate-500 border-slate-300'
                              }`}
                            >
                              {isSelected ? '✓' : ''}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        </div>
      </LCFloatingModal>
    </div>
  );
};

// Aliases cho công cụ nhập liệu chuẩn LC Edu
export const LCInputEditor = LCRichEditor;
export const NhapLieuLC = LCRichEditor;

export default LCRichEditor;
