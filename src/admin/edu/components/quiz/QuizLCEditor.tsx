import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  Plus,
  Trash2,
  Copy,
  ArrowUp,
  ArrowDown,
  Sparkles,
  Upload,
  Download,
  Clock,
  HelpCircle,
  CheckCircle2,
  Image as ImageIcon,
  BookOpen,
  Save,
  Play,
  X,
  FileText,
  AlertCircle,
  Eye,
  Check,
  Code,
  Sliders,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Search,
  Filter,
  Layers,
  ListChecks,
  Calculator,
  ExternalLink,
  CheckSquare,
  Square,
  Wand2,
  Zap,
  MessageSquare,
  Key,
  Send,
  Bot,
  Settings2,
} from 'lucide-react';
import type { LCQuiz, QuizQuestion, QuestionType, QuizOption } from './types';
import { LatexRenderer } from '../LatexRenderer';
import { InlineMathMarkdownEditor } from '../InlineMathMarkdownEditor';
import { resolveSubjectName, resolveExamTypeName } from '../../engines/categoryCodes';
import {
  cleanJsonString,
  robustJsonParse,
  copyTextToClipboard,
  extractTextFromDocx,
  parseQuestionsWithRegex,
  buildQuizLCPrompt,
  callGeminiApiDirect,
  openGeminiNotebook,
  openNotebookLM,
} from '../../services/aiService';

interface QuizLCEditorProps {
  initialQuiz?: LCQuiz | null;
  user: any;
  onSave: (quiz: LCQuiz) => Promise<void>;
  onClose: () => void;
}

const DEFAULT_SUBJECTS = [
  'Toán học',
  'Vật lí',
  'Hóa học',
  'Sinh học',
  'Ngữ văn',
  'Lịch sử',
  'Địa lí',
  'Tiếng Anh',
  'Tin học',
  'GDCD',
  'Công nghệ',
  'Khoa học tự nhiên',
  'Lịch sử và Địa lí',
];

const DEFAULT_GRADES = [
  'Lớp 6',
  'Lớp 7',
  'Lớp 8',
  'Lớp 9',
  'Lớp 10',
  'Lớp 11',
  'Lớp 12',
  'Đại học',
  'Mọi lứa tuổi',
];

const DEFAULT_EXAM_TYPES = [
  'Kiểm tra thường xuyên (15p)',
  'Kiểm tra định kỳ (1 tiết / Giữa kỳ)',
  'Kiểm tra cuối kỳ',
  'Thi thử tốt nghiệp THPT',
  'Khảo sát chất lượng',
  'Đấu trí trực tiếp (Quiz LC)',
];

const QUICK_MATH_SYMBOLS = [
  { label: 'x²', val: 'x^{2}' },
  { label: 'a/b', val: '\\frac{a}{b}' },
  { label: '√x', val: '\\sqrt{x}' },
  { label: 'π', val: '\\pi' },
  { label: 'α', val: '\\alpha' },
  { label: '±', val: '\\pm' },
  { label: '≤', val: '\\le' },
  { label: '≥', val: '\\ge' },
  { label: '∈', val: '\\in' },
  { label: '⇒', val: '\\Rightarrow' },
  { label: '∞', val: '\\infty' },
];

export const QuizLCEditor: React.FC<QuizLCEditorProps> = ({
  initialQuiz,
  user,
  onSave,
  onClose,
}) => {
  // -------------------------------------------------------------
  // 1. CHẾ ĐỘ XEM (VIEW MODES: VISUAL | SETTINGS | JSON)
  // -------------------------------------------------------------
  const [viewMode, setViewMode] = useState<'visual' | 'settings' | 'json'>('visual');

  // -------------------------------------------------------------
  // 2. METADATA STATE
  // -------------------------------------------------------------
  const [title, setTitle] = useState(initialQuiz?.title || '');
  const [description, setDescription] = useState(initialQuiz?.description || '');
  const [subject, setSubject] = useState(initialQuiz?.subject || 'Toán học');
  const [grade, setGrade] = useState(initialQuiz?.grade || 'Lớp 12');
  const [examType, setExamType] = useState(initialQuiz?.examType || 'Đấu trí trực tiếp (Quiz LC)');
  const [tagsInput, setTagsInput] = useState((initialQuiz?.tags || ['quiz_lc']).join(', '));

  // -------------------------------------------------------------
  // 3. QUESTIONS STATE (CHỈ HỖ TRỢ TRẮC NGHIỆM KHÁCH QUAN, CẤM TỰ LUẬN)
  // -------------------------------------------------------------
  const [questions, setQuestions] = useState<QuizQuestion[]>(() => {
    if (initialQuiz?.questions && initialQuiz.questions.length > 0) {
      return initialQuiz.questions.filter((q) => q.type !== ('essay' as any));
    }
    return [
      {
        id: `q_${Date.now()}_1`,
        text: 'Nội dung câu hỏi trắc nghiệm số 1?',
        type: 'single',
        timeLimit: 20,
        points: 1000,
        options: [
          { id: 'opt_0', text: 'Phương án A' },
          { id: 'opt_1', text: 'Phương án B' },
          { id: 'opt_2', text: 'Phương án C' },
          { id: 'opt_3', text: 'Phương án D' },
        ],
        correctOptionIds: ['opt_0'],
        explanation: 'Giải thích chi tiết vì sao phương án A là đáp án chính xác.',
        cognitiveLevel: 'nhan_biet',
      },
    ];
  });

  // UI state for Question list
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [collapsedIndices, setCollapsedIndices] = useState<Record<number, boolean>>({});
  const [isAllCollapsed, setIsAllCollapsed] = useState(false);
  const [filterQuery, setFilterQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [filterLevel, setFilterLevel] = useState<string>('all');

  // Active question index currently being edited or viewed
  const [activeQuestionIdx, setActiveQuestionIdx] = useState<number>(0);

  // Math helper target ref
  const activeTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Saving state & Toasts
  const [isSaving, setIsSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ text: string; isError?: boolean } | null>(null);

  const showToast = (text: string, isError = false) => {
    setToastMessage({ text, isError });
    setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  };

  // -------------------------------------------------------------
  // 4. JSON CODE EDITOR STATE (CHẾ ĐỘ MÃ JSON TRỰC TIẾP)
  // -------------------------------------------------------------
  const [jsonCode, setJsonCode] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [jsonCopied, setJsonCopied] = useState(false);
  const jsonFileInputRef = useRef<HTMLInputElement | null>(null);

  // Đồng bộ sang JSON code khi chuyển sang tab 'json'
  useEffect(() => {
    if (viewMode === 'json') {
      const payload = {
        title,
        description,
        subject,
        grade,
        examType,
        tags: tagsInput.split(',').map((t) => t.trim()).filter(Boolean),
        questions,
      };
      setJsonCode(JSON.stringify(payload, null, 2));
      setJsonError(null);
    }
  }, [viewMode]);

  // Phân tích cú pháp JSON trong thời gian thực
  const jsonAnalysis = useMemo(() => {
    if (!jsonCode) return null;
    try {
      const parsed = JSON.parse(jsonCode);
      const qs: any[] = Array.isArray(parsed)
        ? parsed
        : (parsed.questions || parsed.qs || parsed.quizData?.questions || parsed.quizData?.qs || parsed.exam?.questions || []);
      const singleCount = qs.filter((q) => {
        const t = String(q.type || q.t || '').toLowerCase();
        return t === 'single' || t === 'mc' || t === 'multiple_choice' || t === 'choice' || (!q.type && !q.t);
      }).length;
      const tfCount = qs.filter((q) => {
        const t = String(q.type || q.t || '').toLowerCase();
        return t === 'true_false' || t === 'truefalse' || t === 'tf';
      }).length;
      const shortCount = qs.filter((q) => {
        const t = String(q.type || q.t || '').toLowerCase();
        return t === 'short' || t === 'short_answer' || t === 'sa' || t === 'dien_khuyet';
      }).length;
      const multiCount = qs.filter((q) => {
        const t = String(q.type || q.t || '').toLowerCase();
        return t === 'multiple' || t === 'multi';
      }).length;
      const essayCount = qs.filter((q) => {
        const t = String(q.type || q.t || '').toLowerCase();
        return t === 'essay' || t === 'es' || t === 'tu_luan' || q.isEssay;
      }).length;
      const totalPts = qs.reduce((acc, q) => acc + (Number(q.points) || 1000), 0);

      return {
        isValid: true,
        totalQuestions: qs.length,
        singleCount,
        tfCount,
        shortCount,
        multiCount,
        essayCount,
        totalPts,
      };
    } catch (e: any) {
      return {
        isValid: false,
        error: e.message,
        totalQuestions: 0,
        singleCount: 0,
        tfCount: 0,
        shortCount: 0,
        multiCount: 0,
        essayCount: 0,
        totalPts: 0,
      };
    }
  }, [jsonCode]);

  // Áp dụng JSON vào Visual Editor
  const handleApplyJson = () => {
    try {
      setJsonError(null);
      const parsed = robustJsonParse(jsonCode);
      const rawQs = Array.isArray(parsed)
        ? parsed
        : (parsed.questions || parsed.qs || parsed.quizData?.questions || parsed.quizData?.qs || parsed.exam?.questions || parsed.data?.questions || []);

      if (!Array.isArray(rawQs) || rawQs.length === 0) {
        throw new Error('Không tìm thấy danh sách câu hỏi hợp lệ trong JSON.');
      }

      // Cập nhật metadata nếu có
      if (parsed.title || parsed.header?.title) setTitle(parsed.title || parsed.header?.title);
      if (parsed.description || parsed.header?.desc) setDescription(parsed.description || parsed.header?.desc);
      if (parsed.subject || parsed.header?.subject) {
        const subVal = parsed.subject || parsed.header?.subject;
        setSubject(resolveSubjectName(subVal) || subVal);
      }
      if (parsed.grade || parsed.header?.class || parsed.header?.grade) {
        const gRaw = String(parsed.grade || parsed.header?.class || parsed.header?.grade).trim();
        if (/^\d+$/.test(gRaw)) {
          setGrade(`Lớp ${gRaw}`);
        } else {
          setGrade(gRaw);
        }
      }
      if (parsed.examType || parsed.header?.examType) {
        const etVal = parsed.examType || parsed.header?.examType;
        setExamType(resolveExamTypeName(etVal) || etVal);
      }
      if (Array.isArray(parsed.tags)) setTagsInput(parsed.tags.join(', '));

      // Lọc bỏ câu tự luận và chuẩn hóa câu hỏi
      const validQs: QuizQuestion[] = [];

      rawQs.forEach((q: any, i: number) => {
        const rawType = String(q.type || q.t || '').toLowerCase();
        // Lọc bỏ câu tự luận vì Quiz LC là trắc nghiệm thi đấu tương tác
        if (rawType === 'essay' || rawType === 'es' || rawType === 'tu_luan' || q.isEssay) {
          return;
        }

        const text = String(q.text || q.question || q.q || q.content || q.title || q.prompt || `Câu hỏi ${i + 1}`).trim();

        let type: QuestionType = 'single';
        if (rawType === 'true_false' || rawType === 'truefalse' || rawType === 'tf') {
          type = 'true_false';
        } else if (rawType === 'short' || rawType === 'short_answer' || rawType === 'sa' || rawType === 'dien_khuyet') {
          type = 'short';
        } else if (rawType === 'multiple' || rawType === 'multi') {
          type = 'multiple';
        } else {
          type = 'single';
        }

        // Options: hỗ trợ options, opts, hoặc mảng string
        const rawOpts = q.options || q.opts || [];
        const options: QuizOption[] = (Array.isArray(rawOpts) ? rawOpts : []).map((opt: any, optIdx: number) => {
          if (typeof opt === 'string') {
            return { id: `opt_${optIdx}`, text: opt };
          }
          return {
            id: opt?.id || `opt_${optIdx}`,
            text: typeof opt === 'object' && opt !== null ? (opt.text || opt.statement || opt.label || '') : String(opt || ''),
          };
        });

        // Đáp án trắc nghiệm
        let correctOptionIds: string[] = [];
        if (Array.isArray(q.correctOptionIds) && q.correctOptionIds.length > 0) {
          correctOptionIds = q.correctOptionIds;
        } else if (q.ans !== undefined) {
          if (typeof q.ans === 'number') {
            correctOptionIds = [`opt_${q.ans}`];
          } else if (typeof q.ans === 'string') {
            const trimmed = q.ans.trim().toUpperCase();
            if (/^[A-D]$/.test(trimmed)) {
              correctOptionIds = [`opt_${trimmed.charCodeAt(0) - 65}`];
            } else if (!isNaN(Number(trimmed))) {
              correctOptionIds = [`opt_${Number(trimmed)}`];
            }
          } else if (Array.isArray(q.ans)) {
            if (type === 'true_false') {
              correctOptionIds = q.ans
                .map((isTrue: boolean, idx: number) => (isTrue ? `opt_${idx}` : null))
                .filter(Boolean) as string[];
            } else {
              correctOptionIds = q.ans.map((val: any) => `opt_${val}`);
            }
          }
        } else if (q.answer !== undefined) {
          if (typeof q.answer === 'number') {
            correctOptionIds = [`opt_${q.answer}`];
          } else if (typeof q.answer === 'string') {
            const trimmed = q.answer.trim().toUpperCase();
            if (/^[A-D]$/.test(trimmed)) {
              correctOptionIds = [`opt_${trimmed.charCodeAt(0) - 65}`];
            } else if (!isNaN(Number(trimmed))) {
              correctOptionIds = [`opt_${Number(trimmed)}`];
            }
          }
        } else if (q.correct !== undefined) {
          if (typeof q.correct === 'number') {
            correctOptionIds = [`opt_${q.correct}`];
          } else if (typeof q.correct === 'string') {
            const trimmed = q.correct.trim().toUpperCase();
            if (/^[A-D]$/.test(trimmed)) {
              correctOptionIds = [`opt_${trimmed.charCodeAt(0) - 65}`];
            }
          }
        }

        if (correctOptionIds.length === 0 && type !== 'short') {
          correctOptionIds = ['opt_0'];
        }

        // Đáp án ngắn
        let correctShortAnswers: string[] = [];
        if (Array.isArray(q.correctShortAnswers)) {
          correctShortAnswers = q.correctShortAnswers.map(String);
        } else if (type === 'short') {
          if (typeof q.ans === 'string' && q.ans.trim()) {
            correctShortAnswers = [q.ans.trim()];
          } else if (typeof q.ans === 'number') {
            correctShortAnswers = [String(q.ans)];
          } else if (q.correct !== undefined) {
            correctShortAnswers = [String(q.correct).trim()];
          } else if (q.answer !== undefined) {
            correctShortAnswers = [String(q.answer).trim()];
          }
        }

        validQs.push({
          id: q.id || `q_${Date.now()}_${i}`,
          text,
          type,
          timeLimit: Number(q.timeLimit) || 20,
          points: Number(q.points) || 1000,
          options,
          correctOptionIds,
          correctShortAnswers,
          explanation: q.explanation || q.exp || '',
          cognitiveLevel: q.cognitiveLevel || q.cl || q.level || 'nhan_biet',
          image: q.image || q.img || q.imageUrl,
        });
      });

      if (validQs.length === 0) {
        throw new Error('Dữ liệu chỉ chứa câu tự luận hoặc rỗng. Quiz LC chỉ chấp nhận câu hỏi trắc nghiệm khách quan.');
      }

      setQuestions(validQs);
      setViewMode('visual');
      showToast(`Đã nạp thành công ${validQs.length} câu hỏi từ mã JSON!`);
    } catch (err: any) {
      setJsonError(err.message || 'Lỗi cú pháp JSON.');
      showToast('Lỗi nạp JSON: ' + (err.message || 'Cú pháp không hợp lệ'), true);
    }
  };

  // Chèn Snippet mẫu vào JSON Code
  const handleInsertJsonSnippet = (type: QuestionType) => {
    let snippet = '';
    const uniqueId = `q_${Date.now().toString(36)}`;

    if (type === 'true_false') {
      snippet = JSON.stringify(
        {
          id: uniqueId,
          text: 'Xét tính Đúng / Sai của các khẳng định sau:',
          type: 'true_false',
          timeLimit: 30,
          points: 1000,
          cognitiveLevel: 'thong_hieu',
          options: [
            { id: 'opt_0', text: 'a) Mệnh đề thứ nhất' },
            { id: 'opt_1', text: 'b) Mệnh đề thứ hai' },
            { id: 'opt_2', text: 'c) Mệnh đề thứ ba' },
            { id: 'opt_3', text: 'd) Mệnh đề thứ tư' },
          ],
          correctOptionIds: ['opt_0', 'opt_2'],
          explanation: 'Giải thích chi tiết các ý đúng và sai.',
        },
        null,
        2
      );
    } else if (type === 'short') {
      snippet = JSON.stringify(
        {
          id: uniqueId,
          text: 'Nội dung câu hỏi trả lời ngắn / điền số?',
          type: 'short',
          timeLimit: 30,
          points: 1000,
          cognitiveLevel: 'van_dung',
          options: [],
          correctOptionIds: [],
          correctShortAnswers: ['10', '10.0'],
          explanation: 'Đáp án là 10.',
        },
        null,
        2
      );
    } else if (type === 'multiple') {
      snippet = JSON.stringify(
        {
          id: uniqueId,
          text: 'Chọn tất cả các phương án đúng sau đây:',
          type: 'multiple',
          timeLimit: 25,
          points: 1000,
          cognitiveLevel: 'van_dung',
          options: [
            { id: 'opt_0', text: 'Phương án A' },
            { id: 'opt_1', text: 'Phương án B' },
            { id: 'opt_2', text: 'Phương án C' },
            { id: 'opt_3', text: 'Phương án D' },
          ],
          correctOptionIds: ['opt_0', 'opt_1'],
          explanation: 'Phương án A và B đều đúng.',
        },
        null,
        2
      );
    } else {
      snippet = JSON.stringify(
        {
          id: uniqueId,
          text: 'Nội dung câu hỏi trắc nghiệm 4 lựa chọn?',
          type: 'single',
          timeLimit: 20,
          points: 1000,
          cognitiveLevel: 'nhan_biet',
          options: [
            { id: 'opt_0', text: 'Phương án A' },
            { id: 'opt_1', text: 'Phương án B' },
            { id: 'opt_2', text: 'Phương án C' },
            { id: 'opt_3', text: 'Phương án D' },
          ],
          correctOptionIds: ['opt_0'],
          explanation: 'Giải thích chi tiết phương án A đúng.',
        },
        null,
        2
      );
    }

    try {
      const parsed = JSON.parse(jsonCode);
      if (Array.isArray(parsed)) {
        parsed.push(JSON.parse(snippet));
        setJsonCode(JSON.stringify(parsed, null, 2));
      } else if (parsed.questions && Array.isArray(parsed.questions)) {
        parsed.questions.push(JSON.parse(snippet));
        setJsonCode(JSON.stringify(parsed, null, 2));
      } else {
        setJsonCode((prev) => prev + '\n\n' + snippet);
      }
      showToast(`Đã thêm mẫu câu hỏi ${type.toUpperCase()} vào JSON!`);
    } catch {
      setJsonCode((prev) => prev + '\n\n' + snippet);
    }
  };

  // Định dạng lại JSON (Prettify)
  const handlePrettifyJson = () => {
    try {
      const parsed = JSON.parse(jsonCode);
      setJsonCode(JSON.stringify(parsed, null, 2));
      setJsonError(null);
      showToast('Đã định dạng JSON chuẩn đẹp!');
    } catch (e: any) {
      setJsonError(e.message);
      showToast('Lỗi cú pháp không thể định dạng: ' + e.message, true);
    }
  };

  // -------------------------------------------------------------
  // 5. AI GENERATOR & CHAT STUDIO STATE (GEMINI DIRECT & NOTEBOOK BRIDGE)
  // -------------------------------------------------------------
  const [showAiModal, setShowAiModal] = useState(false);
  const [aiTab, setAiTab] = useState<'quick' | 'chat' | 'notebook'>('quick');

  // Gemini API Key & Model Configuration
  const [aiApiKey, setAiApiKey] = useState(() => {
    return localStorage.getItem('custom_gemini_key') || user?.customGeminiKey || '';
  });
  const [showApiKeyInput, setShowApiKeyInput] = useState(false);
  const [aiModel, setAiModel] = useState<'gemini-2.5-flash' | 'gemini-2.0-flash' | 'gemini-1.5-flash'>('gemini-2.5-flash');

  // Quick Generator State
  const [aiTopic, setAiTopic] = useState('');
  const [aiSubject, setAiSubject] = useState(subject);
  const [aiGrade, setAiGrade] = useState(grade);
  const [aiCount, setAiCount] = useState(5);
  const [aiAdditional, setAiAdditional] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');

  // Tùy chọn dạng câu hỏi cho AI (Tuyệt đối cấm câu tự luận)
  const [aiIncludeSingle, setAiIncludeSingle] = useState(true);
  const [aiIncludeTF, setAiIncludeTF] = useState(true);
  const [aiIncludeShort, setAiIncludeShort] = useState(true);
  const [aiIncludeMulti, setAiIncludeMulti] = useState(false);

  // Mức độ nhận thức cho AI
  const [aiCognitiveLevels, setAiCognitiveLevels] = useState({
    nhan_biet: true,
    thong_hieu: true,
    van_dung: true,
    van_dung_cao: false,
  });

  // AI Paste box & preview
  const [aiRawInput, setAiRawInput] = useState('');
  const [aiPreviewQuestions, setAiPreviewQuestions] = useState<QuizQuestion[]>([]);

  // Interactive Chat State
  const [chatMessages, setChatMessages] = useState<
    Array<{ role: 'user' | 'model'; text: string; detectedQuestions?: QuizQuestion[] }>
  >([
    {
      role: 'model',
      text: 'Xin chào Thầy/Cô! Em là trợ lý AI chuyên khảo thí Quiz LC chuẩn GDPT 2018. Thầy/Cô có thể yêu cầu em tạo câu hỏi mới, tinh chỉnh nội dung, tăng/giảm độ khó, hoặc bổ sung các dạng câu trắc nghiệm (1 đáp án, Đúng/Sai 4 ý, Trả lời ngắn, Nhiều đáp án).',
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  // Lưu API Key cá nhân vào localStorage
  const handleSaveApiKey = (key: string) => {
    setAiApiKey(key);
    localStorage.setItem('custom_gemini_key', key.trim());
    showToast('Đã lưu Gemini API Key cá nhân vào trình duyệt!');
  };

  // Hàm bóc tách câu hỏi từ bất kỳ phản hồi nào (Direct API, Chat, Clipboard, Raw JSON)
  const parseQuestionsFromAnySource = (raw: string): QuizQuestion[] => {
    if (!raw || !raw.trim()) return [];
    try {
      const cleanJson = cleanJsonString(raw);
      let parsed = robustJsonParse(cleanJson);
      let list: any[] = [];
      if (Array.isArray(parsed)) {
        list = parsed;
      } else if (parsed && Array.isArray(parsed.questions)) {
        list = parsed.questions;
      } else if (parsed && typeof parsed === 'object') {
        if (parsed.text || parsed.question) list = [parsed];
      }

      if (list.length === 0) {
        // Quét regex tìm khối mảng JSON [ ... ]
        const arrayMatch = raw.match(/\[\s*\{[\s\S]*\}\s*\]/);
        if (arrayMatch) {
          const cleanArr = cleanJsonString(arrayMatch[0]);
          const parsedArr = robustJsonParse(cleanArr);
          if (Array.isArray(parsedArr)) list = parsedArr;
        }
      }

      return list
        .filter((q: any) => q && q.type !== 'essay' && !q.isEssay)
        .map((q: any, i: number) => {
          let qType: QuestionType = 'single';
          if (q.type === 'true_false' || q.type === 'truefalse' || q.type === 'tf') {
            qType = 'true_false';
          } else if (q.type === 'short' || q.type === 'fill_in' || q.type === 'short_answer') {
            qType = 'short';
          } else if (q.type === 'multiple' || q.type === 'multi') {
            qType = 'multiple';
          }

          const rawOpts = Array.isArray(q.options) ? q.options : [];
          const options: QuizOption[] = rawOpts.map((o: any, idx: number) => {
            if (typeof o === 'string') {
              return { id: `opt_${idx}`, text: o };
            }
            return {
              id: o.id || `opt_${idx}`,
              text: o.text || '',
            };
          });

          let finalOptions = options;
          if (qType === 'true_false' && (!finalOptions || finalOptions.length === 0)) {
            finalOptions = [
              { id: 'opt_0', text: 'Mệnh đề a)' },
              { id: 'opt_1', text: 'Mệnh đề b)' },
              { id: 'opt_2', text: 'Mệnh đề c)' },
              { id: 'opt_3', text: 'Mệnh đề d)' },
            ];
          }

          let correctOptionIds: string[] = [];
          if (Array.isArray(q.correctOptionIds) && q.correctOptionIds.length > 0) {
            correctOptionIds = q.correctOptionIds;
          } else {
            const correctFromOpts = finalOptions.filter((o: any) => o.isCorrect).map((o) => o.id);
            if (correctFromOpts.length > 0) {
              correctOptionIds = correctFromOpts;
            } else if (qType === 'single' && finalOptions.length > 0) {
              correctOptionIds = [finalOptions[0].id];
            }
          }

          let correctShortAnswers: string[] = [];
          if (Array.isArray(q.correctShortAnswers)) {
            correctShortAnswers = q.correctShortAnswers.map(String);
          } else if (q.correctShortAnswer) {
            correctShortAnswers = [String(q.correctShortAnswer)];
          } else if (q.correctAnswer) {
            correctShortAnswers = [String(q.correctAnswer)];
          } else if (q.answer) {
            correctShortAnswers = [String(q.answer)];
          }

          return {
            id: q.id || `q_ai_${Date.now()}_${i}_${Math.random().toString(36).substring(2, 6)}`,
            text: q.text || q.question || `Câu hỏi ${i + 1}`,
            type: qType,
            timeLimit: typeof q.timeLimit === 'number' ? q.timeLimit : 20,
            points: typeof q.points === 'number' ? q.points : 1000,
            options: finalOptions,
            correctOptionIds,
            correctShortAnswers,
            explanation: q.explanation || '',
            cognitiveLevel: q.cognitiveLevel || 'nhan_biet',
          };
        });
    } catch (e) {
      console.warn('parseQuestionsFromAnySource error:', e);
      return [];
    }
  };

  // Sinh câu hỏi AI trực tiếp bằng Gemini API
  const handleGenerateAI = async () => {
    if (!aiTopic.trim()) {
      setAiError('Vui lòng nhập chủ đề cần tạo câu hỏi.');
      return;
    }
    setAiLoading(true);
    setAiError('');

    try {
      const activeLevels: string[] = [];
      if (aiCognitiveLevels.nhan_biet) activeLevels.push('Nhận biết');
      if (aiCognitiveLevels.thong_hieu) activeLevels.push('Thông hiểu');
      if (aiCognitiveLevels.van_dung) activeLevels.push('Vận dụng');
      if (aiCognitiveLevels.van_dung_cao) activeLevels.push('Vận dụng cao');

      const prompt = buildQuizLCPrompt({
        topic: aiTopic,
        subject: aiSubject,
        grade: aiGrade,
        count: aiCount,
        additionalRequirements: aiAdditional,
        includeSingle: aiIncludeSingle,
        includeTF: aiIncludeTF,
        includeShort: aiIncludeShort,
        includeMulti: aiIncludeMulti,
        cognitiveLevels: activeLevels,
      });

      const responseText = await callGeminiApiDirect({
        prompt,
        apiKey: aiApiKey.trim(),
        model: aiModel,
      });

      const parsedQs = parseQuestionsFromAnySource(responseText);
      if (parsedQs.length === 0) {
        throw new Error('AI đã phản hồi nhưng không phân tích được câu hỏi nào theo chuẩn JSON Quiz LC. Vui lòng thử lại hoặc giảm số lượng câu.');
      }

      setAiPreviewQuestions(parsedQs);
      showToast(`AI đã tạo xong ${parsedQs.length} câu hỏi chuẩn GDPT 2018! Hãy xem trước và bấm Áp dụng.`);
    } catch (e: any) {
      setAiError(e.message || 'Lỗi sinh câu hỏi bằng AI.');
    } finally {
      setAiLoading(false);
    }
  };

  // Gửi tin nhắn trò chuyện đa lượt với Gemini
  const handleSendChatMessage = async () => {
    const query = chatInput.trim();
    if (!query || chatLoading) return;

    const newHistory = [...chatMessages, { role: 'user' as const, text: query }];
    setChatMessages(newHistory);
    setChatInput('');
    setChatLoading(true);
    setAiError('');

    try {
      const systemInstruction = `Bạn là trợ lý khảo thí chuyên nghiệp Quiz LC, tuân thủ chuẩn GDPT 2018.
Nhiệm vụ: Trò chuyện và hỗ trợ người dùng xây dựng, tinh chỉnh bộ câu hỏi trắc nghiệm tương tác cho môn ${aiSubject} - khối ${aiGrade}.
QUY TẮC BẮT BUỘC:
1. CẤM TUYỆT ĐỐI câu hỏi tự luận (essay). Chỉ sử dụng 4 dạng: single (trắc nghiệm 1 đáp án), true_false (đúng/sai 4 ý), short (trả lời ngắn / điền số), multiple (chọn nhiều đáp án).
2. Khi người dùng yêu cầu tạo, thêm hoặc sửa câu hỏi, luôn trả lời kèm một mảng JSON câu hỏi đặt trong khối \`\`\`json [ ... ] \`\`\` với đầy đủ các trường:
- id, text, type, timeLimit, points, options ([{ id, text }]), correctOptionIds, correctShortAnswers, explanation, cognitiveLevel.
3. Luôn dùng công thức toán KaTeX kẹp giữa dấu $: ví dụ $x^2 + 1 = 0$, $\\frac{a}{b}$.`;

      const apiHistory = newHistory.map((m) => ({
        role: m.role,
        parts: [{ text: m.text }],
      }));

      const fullPrompt = `${systemInstruction}\n\nYêu cầu hiện tại của giáo viên: ${query}`;

      const responseText = await callGeminiApiDirect({
        prompt: fullPrompt,
        apiKey: aiApiKey.trim(),
        model: aiModel,
        chatHistory: apiHistory.slice(0, -1),
      });

      const detected = parseQuestionsFromAnySource(responseText);

      setChatMessages([
        ...newHistory,
        {
          role: 'model',
          text: responseText,
          detectedQuestions: detected.length > 0 ? detected : undefined,
        },
      ]);

      if (detected.length > 0) {
        showToast(`Phát hiện ${detected.length} câu hỏi mới trong câu trả lời của AI!`);
      }
    } catch (err: any) {
      setAiError(err.message || 'Lỗi khi trò chuyện với Gemini AI.');
      setChatMessages([
        ...newHistory,
        {
          role: 'model',
          text: `⚠️ Đã xảy ra lỗi: ${err.message || 'Không thể kết nối Gemini API'}. Vui lòng kiểm tra lại API Key.`,
        },
      ]);
    } finally {
      setChatLoading(false);
      setTimeout(() => {
        chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    }
  };

  // Đọc Clipboard tự động và đưa câu hỏi vào preview
  const handleReadClipboard = async () => {
    try {
      setAiError('');
      if (!navigator.clipboard?.readText) {
        throw new Error('Trình duyệt chưa cấp quyền đọc clipboard hoặc không hỗ trợ Clipboard API.');
      }
      const text = await navigator.clipboard.readText();
      if (!text || !text.trim()) {
        showToast('Clipboard đang trống! Vui lòng sao chép kết quả từ Gemini / NotebookLM trước.');
        return;
      }
      const parsed = parseQuestionsFromAnySource(text);
      if (parsed.length > 0) {
        setAiPreviewQuestions(parsed);
        showToast(`⚡ Đã tự động đọc và nhận diện ${parsed.length} câu hỏi từ Clipboard!`);
      } else {
        setAiRawInput(text);
        setAiError('Không nhận diện được cấu trúc JSON câu hỏi trong Clipboard. Đã dán vào ô bên dưới để bạn kiểm tra.');
      }
    } catch (err: any) {
      setAiError(err.message || 'Không thể đọc clipboard.');
    }
  };

  // Sao chép Super Prompt chuẩn GDPT 2018 cho Gemini Notebook / NotebookLM
  const handleCopySuperPrompt = async () => {
    const activeLevels: string[] = [];
    if (aiCognitiveLevels.nhan_biet) activeLevels.push('Nhận biết');
    if (aiCognitiveLevels.thong_hieu) activeLevels.push('Thông hiểu');
    if (aiCognitiveLevels.van_dung) activeLevels.push('Vận dụng');
    if (aiCognitiveLevels.van_dung_cao) activeLevels.push('Vận dụng cao');

    const prompt = buildQuizLCPrompt({
      topic: aiTopic || 'Các kiến thức trọng tâm',
      subject: aiSubject,
      grade: aiGrade,
      count: aiCount,
      additionalRequirements: aiAdditional,
      includeSingle: aiIncludeSingle,
      includeTF: aiIncludeTF,
      includeShort: aiIncludeShort,
      includeMulti: aiIncludeMulti,
      cognitiveLevels: activeLevels,
    });
    await copyTextToClipboard(prompt);
    showToast('Đã sao chép Super Prompt GDPT 2018! Hãy dán vào Gemini / NotebookLM.');
  };

  // Nạp kết quả dán tay từ AI
  const handleParseAiRawInput = () => {
    try {
      setAiError('');
      const valid = parseQuestionsFromAnySource(aiRawInput);
      if (valid.length === 0) {
        throw new Error('Không có câu hỏi hợp lệ trong đoạn văn bản/JSON vừa dán.');
      }

      setAiPreviewQuestions(valid);
      showToast(`Đã nhận diện ${valid.length} câu hỏi!`);
    } catch (e: any) {
      setAiError(e.message || 'Lỗi phân tích nội dung dán vào.');
    }
  };

  // Áp dụng câu hỏi AI vào Quiz LC
  const handleCommitAiQuestions = (mode: 'append' | 'replace') => {
    if (aiPreviewQuestions.length === 0) return;
    if (mode === 'replace') {
      setQuestions(aiPreviewQuestions);
      showToast(`Đã thay thế toàn bộ đề thi bằng ${aiPreviewQuestions.length} câu hỏi AI!`);
    } else {
      setQuestions([...questions, ...aiPreviewQuestions]);
      showToast(`Đã thêm ${aiPreviewQuestions.length} câu hỏi AI vào đề thi!`);
    }
    setShowAiModal(false);
    setAiPreviewQuestions([]);
    setAiRawInput('');
    setAiTopic('');
  };

  // -------------------------------------------------------------
  // 6. THAO TÁC CÂU HỎI TRỰC QUAN (VISUAL ACTIONS)
  // -------------------------------------------------------------
  const handleAddQuestion = (type: QuestionType) => {
    const qId = `q_${Date.now()}_${questions.length + 1}`;
    let newQ: QuizQuestion;

    if (type === 'true_false') {
      newQ = {
        id: qId,
        text: 'Xét tính Đúng / Sai của các khẳng định sau:',
        type: 'true_false',
        timeLimit: 30,
        points: 1000,
        options: [
          { id: 'opt_0', text: 'a) Khẳng định 1' },
          { id: 'opt_1', text: 'b) Khẳng định 2' },
          { id: 'opt_2', text: 'c) Khẳng định 3' },
          { id: 'opt_3', text: 'd) Khẳng định 4' },
        ],
        correctOptionIds: ['opt_0', 'opt_2'],
        explanation: '',
        cognitiveLevel: 'thong_hieu',
      };
    } else if (type === 'short') {
      newQ = {
        id: qId,
        text: 'Nội dung câu hỏi trả lời ngắn / điền số?',
        type: 'short',
        timeLimit: 30,
        points: 1000,
        options: [],
        correctOptionIds: [],
        correctShortAnswers: ['Đáp án chuẩn'],
        explanation: '',
        cognitiveLevel: 'van_dung',
      };
    } else if (type === 'multiple') {
      newQ = {
        id: qId,
        text: 'Chọn tất cả các phương án đúng sau đây:',
        type: 'multiple',
        timeLimit: 25,
        points: 1000,
        options: [
          { id: 'opt_0', text: 'Phương án A' },
          { id: 'opt_1', text: 'Phương án B' },
          { id: 'opt_2', text: 'Phương án C' },
          { id: 'opt_3', text: 'Phương án D' },
        ],
        correctOptionIds: ['opt_0', 'opt_1'],
        explanation: '',
        cognitiveLevel: 'van_dung',
      };
    } else {
      newQ = {
        id: qId,
        text: 'Nội dung câu hỏi trắc nghiệm 4 lựa chọn?',
        type: 'single',
        timeLimit: 20,
        points: 1000,
        options: [
          { id: 'opt_0', text: 'Phương án A' },
          { id: 'opt_1', text: 'Phương án B' },
          { id: 'opt_2', text: 'Phương án C' },
          { id: 'opt_3', text: 'Phương án D' },
        ],
        correctOptionIds: ['opt_0'],
        explanation: '',
        cognitiveLevel: 'nhan_biet',
      };
    }

    const nextList = [...questions, newQ];
    setQuestions(nextList);
    setActiveQuestionIdx(nextList.length - 1);
    showToast(`Đã thêm câu ${nextList.length} (${type.toUpperCase()})`);

    // Cuộn tới câu mới
    setTimeout(() => {
      const el = document.getElementById(`question-card-${nextList.length - 1}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 100);
  };

  const handleUpdateQuestion = (index: number, patch: Partial<QuizQuestion>) => {
    setQuestions((prev) => {
      const next = [...prev];
      if (next[index]) {
        next[index] = { ...next[index], ...patch };
      }
      return next;
    });
  };

  const handleDuplicateQuestion = (idx: number) => {
    const target = questions[idx];
    if (!target) return;
    const cloned: QuizQuestion = {
      ...JSON.parse(JSON.stringify(target)),
      id: `q_${Date.now()}_copy`,
    };
    const nextList = [...questions];
    nextList.splice(idx + 1, 0, cloned);
    setQuestions(nextList);
    setActiveQuestionIdx(idx + 1);
    showToast(`Đã nhân bản câu ${idx + 1}`);
  };

  const handleRemoveQuestion = (idx: number) => {
    if (questions.length <= 1) {
      alert('Quiz LC cần có tối thiểu 1 câu hỏi.');
      return;
    }
    const nextList = questions.filter((_, i) => i !== idx);
    setQuestions(nextList);
    setSelectedIndices((prev) => prev.filter((i) => i !== idx).map((i) => (i > idx ? i - 1 : i)));
    showToast(`Đã xóa câu hỏi ${idx + 1}`);
  };

  const handleMoveQuestion = (idx: number, direction: 'up' | 'down') => {
    if (direction === 'up' && idx === 0) return;
    if (direction === 'down' && idx === questions.length - 1) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    const nextList = [...questions];
    const temp = nextList[idx];
    nextList[idx] = nextList[targetIdx];
    nextList[targetIdx] = temp;
    setQuestions(nextList);
    setActiveQuestionIdx(targetIdx);
  };

  // Chèn ký hiệu toán học vào ô đang focus
  const handleInsertMathSymbol = (latex: string) => {
    if (!activeTextareaRef.current) return;
    const el = activeTextareaRef.current;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const val = el.value;
    const inserted = `$${latex}$`;
    const nextVal = val.substring(0, start) + inserted + val.substring(end);
    el.value = nextVal;
    el.focus();
    el.selectionStart = start + inserted.length;
    el.selectionEnd = start + inserted.length;
    // Trigger React update
    handleUpdateQuestion(activeQuestionIdx, { text: nextVal });
  };

  // Thao tác hàng loạt (Batch operations)
  const handleSelectAll = () => {
    if (selectedIndices.length === questions.length) {
      setSelectedIndices([]);
    } else {
      setSelectedIndices(questions.map((_, i) => i));
    }
  };

  const handleBatchDelete = () => {
    if (selectedIndices.length === 0) return;
    if (selectedIndices.length >= questions.length) {
      alert('Không thể xóa toàn bộ. Quiz LC cần có tối thiểu 1 câu hỏi.');
      return;
    }
    if (confirm(`Bạn có chắc muốn xóa ${selectedIndices.length} câu hỏi đã chọn?`)) {
      setQuestions((prev) => prev.filter((_, i) => !selectedIndices.includes(i)));
      setSelectedIndices([]);
      showToast('Đã xóa các câu hỏi được chọn.');
    }
  };

  const handleBatchSetTime = (seconds: number) => {
    if (selectedIndices.length === 0) return;
    setQuestions((prev) =>
      prev.map((q, i) => (selectedIndices.includes(i) ? { ...q, timeLimit: seconds } : q))
    );
    showToast(`Đã đổi thời gian thành ${seconds}s cho ${selectedIndices.length} câu hỏi.`);
  };

  const handleBatchSetPoints = (pts: number) => {
    if (selectedIndices.length === 0) return;
    setQuestions((prev) =>
      prev.map((q, i) => (selectedIndices.includes(i) ? { ...q, points: pts } : q))
    );
    showToast(`Đã đổi điểm thành ${pts} pts cho ${selectedIndices.length} câu hỏi.`);
  };

  const handleBatchSetCognitive = (level: QuizQuestion['cognitiveLevel']) => {
    if (selectedIndices.length === 0) return;
    setQuestions((prev) =>
      prev.map((q, i) => (selectedIndices.includes(i) ? { ...q, cognitiveLevel: level } : q))
    );
    showToast(`Đã đổi cấp độ nhận thức cho ${selectedIndices.length} câu hỏi.`);
  };

  // Nạp Word (.docx)
  const docxInputRef = useRef<HTMLInputElement | null>(null);
  const [isReadingDocx, setIsReadingDocx] = useState(false);

  const handleDocxUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsReadingDocx(true);

    try {
      const rawText = await extractTextFromDocx(file);
      const parsed = parseQuestionsWithRegex(rawText);

      if (parsed.length === 0) {
        throw new Error('Không trích xuất được câu hỏi. Đảm bảo file có cấu trúc Câu 1: ... A. ... B. ... C. ... D.');
      }

      const validQs: QuizQuestion[] = parsed
        .filter((p: any) => p.type !== 'essay')
        .map((p: any, i: number) => {
          const qId = `q_docx_${Date.now()}_${i}`;
          if (p.type === 'short') {
            return {
              id: qId,
              text: p.question || `Câu ${i + 1}`,
              type: 'short',
              timeLimit: 30,
              points: 1000,
              options: [],
              correctOptionIds: [],
              correctShortAnswers: [String(p.correct || '').trim()],
              explanation: p.explanation || '',
              cognitiveLevel: 'thong_hieu',
            };
          }
          const opts = (p.options || []).map((optText: string, optIdx: number) => ({
            id: `opt_${optIdx}`,
            text: optText,
          }));
          const correctIdx = typeof p.correct === 'number' ? p.correct : 0;
          return {
            id: qId,
            text: p.question || `Câu ${i + 1}`,
            type: 'single',
            timeLimit: 20,
            points: 1000,
            options: opts.length > 0 ? opts : [
              { id: 'opt_0', text: 'Phương án A' },
              { id: 'opt_1', text: 'Phương án B' },
              { id: 'opt_2', text: 'Phương án C' },
              { id: 'opt_3', text: 'Phương án D' },
            ],
            correctOptionIds: [`opt_${correctIdx}`],
            explanation: p.explanation || '',
            cognitiveLevel: 'nhan_biet',
          };
        });

      if (validQs.length === 0) {
        throw new Error('Tệp Word chỉ có câu tự luận. Quiz LC chỉ chấp nhận câu hỏi trắc nghiệm.');
      }

      setQuestions((prev) => [...prev, ...validQs]);
      showToast(`Đã thêm thành công ${validQs.length} câu hỏi từ tệp Word!`);
    } catch (err: any) {
      showToast('Lỗi đọc Word: ' + (err.message || 'Thất bại'), true);
    } finally {
      setIsReadingDocx(false);
      if (docxInputRef.current) docxInputRef.current.value = '';
    }
  };

  // Xuất file JSON
  const handleExportJson = () => {
    const payload = {
      title,
      description,
      subject,
      grade,
      examType,
      tags: tagsInput.split(',').map((t) => t.trim()).filter(Boolean),
      questions,
    };
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(payload, null, 2));
    const dl = document.createElement('a');
    dl.setAttribute('href', dataStr);
    dl.setAttribute('download', `${title || 'quiz-lc'}.json`);
    document.body.appendChild(dl);
    dl.click();
    dl.remove();
    showToast('Đã tải tệp JSON về máy!');
  };

  // Lưu Quiz LC vào Firestore collection lc_quizzes
  const handleSaveQuiz = async () => {
    if (!title.trim()) {
      alert('Vui lòng nhập tiêu đề Quiz LC.');
      setViewMode('settings');
      return;
    }
    if (questions.length === 0) {
      alert('Đề thi phải có ít nhất 1 câu hỏi.');
      return;
    }

    setIsSaving(true);
    try {
      const quiz: LCQuiz = {
        id: initialQuiz?.id || quizRealtimeService.generateShortQuizId(),
        title: title.trim(),
        description: description.trim(),
        subject,
        grade,
        examType,
        creatorLcid: user?.lcid || user?.ndid || 'teacher',
        creatorCodeId: user?.codeId || '0000',
        creatorName: user?.displayName || user?.fullname || 'Giáo viên',
        questions,
        isPublic: true,
        createdAt: initialQuiz?.createdAt || Date.now(),
        updatedAt: Date.now(),
        isQuizLC: true,
        tags: tagsInput.split(',').map((t) => t.trim()).filter(Boolean),
      };

      await onSave(quiz);
      showToast('Đã lưu thành công bộ Quiz LC!');
    } catch (err: any) {
      alert('Lỗi lưu Quiz LC: ' + (err.message || 'Thất bại'));
    } finally {
      setIsSaving(false);
    }
  };

  // Lọc câu hỏi hiển thị
  const filteredQuestions = useMemo(() => {
    return questions.filter((q, idx) => {
      if (filterType !== 'all' && q.type !== filterType) return false;
      if (filterLevel !== 'all' && q.cognitiveLevel !== filterLevel) return false;
      if (filterQuery.trim()) {
        const query = filterQuery.toLowerCase();
        const textMatch = q.text.toLowerCase().includes(query);
        const optMatch = q.options.some((o) => o.text.toLowerCase().includes(query));
        if (!textMatch && !optMatch) return false;
      }
      return true;
    });
  }, [questions, filterType, filterLevel, filterQuery]);

  const totalPoints = useMemo(() => {
    return questions.reduce((acc, q) => acc + (q.points || 1000), 0);
  }, [questions]);

  const totalEstimatedSeconds = useMemo(() => {
    return questions.reduce((acc, q) => acc + (q.timeLimit || 20), 0);
  }, [questions]);

  return (
    <div className="fixed top-[54px] inset-x-0 bottom-0 z-40 bg-slate-900 text-slate-100 flex flex-col font-sans select-none overflow-hidden h-[calc(100vh-54px)] max-h-[calc(100vh-54px)]">
      {/* ẨN INPUT FILES */}
      <input
        ref={docxInputRef}
        type="file"
        accept=".docx"
        onChange={handleDocxUpload}
        className="hidden"
      />
      <input
        ref={jsonFileInputRef}
        type="file"
        accept=".json"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = (ev) => {
            const content = ev.target?.result as string;
            if (content) {
              setJsonCode(content);
              showToast('Đã nạp file JSON vào trình sửa code!');
            }
          };
          reader.readAsText(file);
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* TOAST NOTIFICATION */}
      {toastMessage && (
        <div
          className={`fixed top-4 right-6 z-50 px-4 py-2.5 rounded-2xl shadow-xl flex items-center gap-2 text-xs font-bold transition-all border ${
            toastMessage.isError
              ? 'bg-rose-950/90 text-rose-200 border-rose-600/50'
              : 'bg-emerald-950/90 text-emerald-200 border-emerald-600/50'
          }`}
        >
          {toastMessage.isError ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* TOP HEADER: GIAO DIỆN CHUẨN EXAM STUDIO CHO QUIZ LC */}
      {/* ------------------------------------------------------------- */}
      <header className="h-16 px-6 bg-slate-900 border-b border-slate-800 flex items-center justify-between shrink-0 z-20">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
            title="Quay lại danh sách"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          {/* Mode Switcher Tabs (Chuẩn như EditorTab) */}
          <div className="flex items-center bg-slate-800/90 p-1 rounded-xl border border-slate-700/80">
            <button
              type="button"
              onClick={() => setViewMode('visual')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold text-xs transition cursor-pointer ${
                viewMode === 'visual'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Soạn câu hỏi</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('settings')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold text-xs transition cursor-pointer ${
                viewMode === 'settings'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Cài đặt đề</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('json')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold text-xs transition cursor-pointer ${
                viewMode === 'json'
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Code className="w-3.5 h-3.5" />
              <span>Mã JSON</span>
            </button>
          </div>

          {/* Indicators Badge */}
          <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-xl bg-slate-800/60 border border-slate-700/60 text-xs">
            <span className="font-extrabold text-white">{questions.length} câu</span>
            <span className="text-slate-500">•</span>
            <span className="font-bold text-amber-400">{totalPoints.toLocaleString()} pts</span>
            <span className="text-slate-500">•</span>
            <span className="font-medium text-slate-400">~{Math.round(totalEstimatedSeconds / 60)} phút</span>
          </div>
        </div>

        {/* Action Buttons Right */}
        <div className="flex items-center gap-2">
          {/* Tải Word .docx */}
          <button
            type="button"
            onClick={() => docxInputRef.current?.click()}
            disabled={isReadingDocx}
            className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold text-xs transition"
            title="Trích xuất tự động câu hỏi từ tệp Microsoft Word .docx"
          >
            {isReadingDocx ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-400" />
            ) : (
              <Upload className="w-3.5 h-3.5 text-blue-400" />
            )}
            <span>{isReadingDocx ? 'Đang đọc...' : 'Tải Word'}</span>
          </button>

          {/* AI Soạn đề (Mở modal Gemini AI Studio) */}
          <button
            type="button"
            onClick={() => setShowAiModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-extrabold text-xs shadow-md shadow-purple-600/30 transition cursor-pointer"
            title="Tạo đề bằng AI Gemini (Tự động sinh theo chủ đề và cấu trúc GDPT 2018)"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>AI Soạn đề</span>
          </button>

          {/* Xuất file JSON */}
          <button
            type="button"
            onClick={handleExportJson}
            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-bold text-xs transition"
            title="Tải tệp JSON của bộ Quiz LC về máy"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Xuất JSON</span>
          </button>

          {/* Lưu Quiz LC */}
          <button
            type="button"
            onClick={handleSaveQuiz}
            disabled={isSaving}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs uppercase tracking-wider shadow-md shadow-blue-600/30 transition cursor-pointer disabled:opacity-50"
          >
            {isSaving ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>Lưu Quiz LC</span>
          </button>
        </div>
      </header>

      {/* ------------------------------------------------------------- */}
      {/* BODY VIEW 1: CHẾ ĐỘ MÃ JSON (DEDICATED INTEGRATED JSON EDITOR) */}
      {/* ------------------------------------------------------------- */}
      {viewMode === 'json' && (
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden bg-slate-950">
          {/* Main Code Area */}
          <div className="flex-1 flex flex-col border-r border-slate-800">
            {/* Toolbar for JSON Editor */}
            <div className="h-12 px-4 bg-slate-900 border-b border-slate-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-slate-400">JSON Editor</span>
                <span className="text-slate-600">•</span>
                <button
                  type="button"
                  onClick={handlePrettifyJson}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold flex items-center gap-1"
                >
                  <Wand2 className="w-3 h-3 text-purple-400" />
                  <span>Định dạng (Format)</span>
                </button>
              </div>

              {/* Snippet Inserters */}
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-slate-500 mr-1 hidden sm:inline">Chèn mẫu:</span>
                <button
                  type="button"
                  onClick={() => handleInsertJsonSnippet('single')}
                  className="px-2 py-0.5 rounded-md bg-blue-900/40 hover:bg-blue-800/60 border border-blue-700/50 text-blue-300 text-[11px] font-extrabold"
                >
                  + Trắc nghiệm 4 lựa chọn
                </button>
                <button
                  type="button"
                  onClick={() => handleInsertJsonSnippet('true_false')}
                  className="px-2 py-0.5 rounded-md bg-emerald-900/40 hover:bg-emerald-800/60 border border-emerald-700/50 text-emerald-300 text-[11px] font-extrabold"
                >
                  + Đúng/Sai 4 ý
                </button>
                <button
                  type="button"
                  onClick={() => handleInsertJsonSnippet('short')}
                  className="px-2 py-0.5 rounded-md bg-amber-900/40 hover:bg-amber-800/60 border border-amber-700/50 text-amber-300 text-[11px] font-extrabold"
                >
                  + Trả lời ngắn
                </button>
                <button
                  type="button"
                  onClick={() => handleInsertJsonSnippet('multiple')}
                  className="px-2 py-0.5 rounded-md bg-purple-900/40 hover:bg-purple-800/60 border border-purple-700/50 text-purple-300 text-[11px] font-extrabold hidden md:inline"
                >
                  + Chọn nhiều
                </button>
              </div>
            </div>

            {/* Code Textarea */}
            <div className="flex-1 relative p-2 overflow-hidden flex flex-col">
              <textarea
                value={jsonCode}
                onChange={(e) => setJsonCode(e.target.value)}
                placeholder="Nhập hoặc dán mã JSON câu hỏi Quiz LC vào đây..."
                className="w-full h-full p-4 bg-slate-950 font-mono text-xs text-slate-200 leading-relaxed rounded-xl border border-slate-800 focus:outline-none focus:border-purple-500 resize-none [scrollbar-width:thin]"
                spellCheck={false}
              />
            </div>

            {/* Error Bar if any */}
            {jsonError && (
              <div className="px-4 py-2.5 bg-rose-950/80 border-t border-rose-800 text-rose-300 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                <span className="truncate">{jsonError}</span>
              </div>
            )}
          </div>

          {/* Right Side Analysis & Actions Panel */}
          <div className="w-full md:w-80 bg-slate-900/90 p-5 flex flex-col justify-between shrink-0 border-t md:border-t-0 border-slate-800">
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Code className="w-4 h-4 text-purple-400" />
                  <span>Phân Tích Cấu Trúc JSON</span>
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Kiểm tra tính hợp lệ và cấu trúc các câu hỏi theo thời gian thực.
                </p>
              </div>

              {/* Status Badge */}
              <div
                className={`p-3 rounded-2xl border flex items-center gap-2.5 ${
                  jsonAnalysis?.isValid
                    ? 'bg-emerald-950/40 border-emerald-600/50 text-emerald-300'
                    : 'bg-rose-950/40 border-rose-600/50 text-rose-300'
                }`}
              >
                {jsonAnalysis?.isValid ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
                )}
                <div>
                  <div className="text-xs font-black">
                    {jsonAnalysis?.isValid ? 'JSON Hợp Lệ' : 'Cú Pháp Có Lỗi'}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {jsonAnalysis?.isValid
                      ? 'Cấu trúc sẵn sàng đồng bộ vào đề'
                      : jsonAnalysis?.error || 'Kiểm tra dấu ngoặc hoặc dấu phẩy'}
                  </div>
                </div>
              </div>

              {/* Counts Breakdown */}
              {jsonAnalysis?.isValid && (
                <div className="space-y-2 bg-slate-950/60 p-3.5 rounded-2xl border border-slate-800 text-xs">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                    <span className="text-slate-400">Tổng số câu hỏi:</span>
                    <span className="font-black text-white">{jsonAnalysis.totalQuestions} câu</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-blue-400">Trắc nghiệm 1 đáp án:</span>
                    <span className="font-bold text-white">{jsonAnalysis.singleCount}</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-emerald-400">Đúng / Sai 4 ý GDPT:</span>
                    <span className="font-bold text-white">{jsonAnalysis.tfCount}</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-amber-400">Trả lời ngắn:</span>
                    <span className="font-bold text-white">{jsonAnalysis.shortCount}</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-purple-400">Chọn nhiều:</span>
                    <span className="font-bold text-white">{jsonAnalysis.multiCount}</span>
                  </div>
                  {jsonAnalysis.essayCount > 0 && (
                    <div className="flex items-center justify-between text-[11px] text-rose-400 font-bold pt-1 border-t border-slate-800">
                      <span>Cảnh báo câu tự luận (sẽ tự lọc bỏ):</span>
                      <span>{jsonAnalysis.essayCount}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-amber-400 font-extrabold">
                    <span>Tổng điểm dự kiến:</span>
                    <span>{jsonAnalysis.totalPts.toLocaleString()} pts</span>
                  </div>
                </div>
              )}

              {/* Utility Buttons */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await copyTextToClipboard(jsonCode);
                    setJsonCopied(true);
                    setTimeout(() => setJsonCopied(false), 2000);
                  }}
                  className="py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs flex items-center justify-center gap-1.5 transition"
                >
                  {jsonCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{jsonCopied ? 'Đã chép' : 'Sao chép'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => jsonFileInputRef.current?.click()}
                  className="py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs flex items-center justify-center gap-1.5 transition"
                >
                  <Upload className="w-3.5 h-3.5 text-blue-400" />
                  <span>Tải tệp lên</span>
                </button>
              </div>
            </div>

            {/* Apply Button */}
            <div className="pt-4 border-t border-slate-800">
              <button
                type="button"
                onClick={handleApplyJson}
                disabled={!jsonAnalysis?.isValid}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-purple-600/30 transition disabled:opacity-40 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Check className="w-4 h-4 stroke-[3]" />
                <span>Áp Dụng Vào Quiz LC</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* BODY VIEW 2: CHẾ ĐỘ CÀI ĐẶT ĐỀ (SETTINGS & METADATA) */}
      {/* ------------------------------------------------------------- */}
      {viewMode === 'settings' && (
        <div className="flex-1 overflow-y-auto p-6 max-w-4xl w-full mx-auto space-y-6 [scrollbar-width:thin]">
          <div className="bg-slate-800/80 rounded-3xl p-6 border border-slate-700/80 shadow-md space-y-4">
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <Sliders className="w-5 h-5 text-blue-400" />
              <span>Thông Tin Bộ Quiz LC</span>
            </h3>

            {/* Title */}
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Tiêu đề bộ Quiz LC:
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: Ôn tập Đại số 12 - Khảo sát hàm số..."
                className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            {/* Description */}
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Mô tả ngắn / Hướng dẫn:
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Mô tả tóm tắt nội dung kiến thức, quy tắc tính điểm..."
                className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-medium text-slate-200 focus:outline-none focus:border-blue-500"
              />
            </div>

            {/* Subject, Grade, Exam Type */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Môn học:</label>
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white focus:outline-none focus:border-blue-500"
                >
                  {DEFAULT_SUBJECTS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Khối lớp:</label>
                <select
                  value={grade}
                  onChange={(e) => setGrade(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white focus:outline-none focus:border-blue-500"
                >
                  {DEFAULT_GRADES.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Thể loại đề:</label>
                <select
                  value={examType}
                  onChange={(e) => setExamType(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white focus:outline-none focus:border-blue-500"
                >
                  {DEFAULT_EXAM_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Tags */}
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Thẻ phân loại (Tags, phân cách bằng dấu phẩy):
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="quiz_lc, toan_12, khao_sat_ham_so..."
                className="w-full px-4 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {/* Switch to Visual Canvas Button */}
          <div className="p-4 bg-blue-900/20 border border-blue-500/30 rounded-2xl flex items-center justify-between">
            <div>
              <h4 className="font-black text-white text-xs">Sẵn sàng biên soạn câu hỏi?</h4>
              <p className="text-[11px] text-blue-300">Chuyển sang khung chỉnh sửa trực quan từng câu hỏi chi tiết.</p>
            </div>
            <button
              type="button"
              onClick={() => setViewMode('visual')}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs flex items-center gap-1.5 transition cursor-pointer"
            >
              <span>Vào Soạn Câu Hỏi</span>
              <FileText className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* BODY VIEW 3: CHẾ ĐỘ SOẠN CÂU HỎI TRỰC QUAN (VISUAL BUILDER) */}
      {/* ------------------------------------------------------------- */}
      {viewMode === 'visual' && (
        <div className="flex-1 overflow-hidden flex flex-col p-4 md:p-6 max-w-6xl w-full mx-auto">
          {/* Executive Quick Info & Navigator */}
          <div className="bg-slate-800/80 rounded-2xl p-4 border border-slate-700/80 shadow-xs mb-3 space-y-3 shrink-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-700/60">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-xs font-black px-2 py-0.5 rounded-lg bg-blue-500/20 text-blue-300 border border-blue-500/30">
                  QUIZ LC
                </span>
                <h2 className="font-extrabold text-white text-sm">
                  {title || 'Đề thi Quiz LC chưa đặt tên'}
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-slate-700 text-slate-300 font-bold text-xs">
                  {subject} • {grade}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setViewMode('settings')}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-blue-400 hover:text-blue-300 hover:bg-slate-700 rounded-lg transition"
                >
                  <Sliders className="w-3.5 h-3.5" />
                  <span>Sửa thông tin đề</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('json')}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-purple-400 hover:text-purple-300 hover:bg-slate-700 rounded-lg transition"
                >
                  <Code className="w-3.5 h-3.5" />
                  <span>Chỉnh mã JSON</span>
                </button>
              </div>
            </div>

            {/* Quick Question Jump Navigator */}
            {questions.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-extrabold text-slate-300 flex items-center gap-1.5">
                    <ListChecks className="w-3.5 h-3.5 text-blue-400" />
                    <span>Điều hướng nhanh ({questions.length} câu)</span>
                  </span>
                  <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400">
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400"></span>Nhận biết</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-400"></span>Thông hiểu</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400"></span>Vận dụng</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-purple-400"></span>VDC</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap max-h-20 overflow-y-auto pr-1 [scrollbar-width:none]">
                  {questions.map((q, idx) => {
                    const levelColor =
                      q.cognitiveLevel === 'van_dung_cao'
                        ? 'bg-purple-900/40 text-purple-300 border-purple-500/50 hover:bg-purple-800'
                        : q.cognitiveLevel === 'van_dung'
                        ? 'bg-amber-900/40 text-amber-300 border-amber-500/50 hover:bg-amber-800'
                        : q.cognitiveLevel === 'thong_hieu'
                        ? 'bg-blue-900/40 text-blue-300 border-blue-500/50 hover:bg-blue-800'
                        : 'bg-emerald-900/40 text-emerald-300 border-emerald-500/50 hover:bg-emerald-800';

                    return (
                      <button
                        key={q.id || idx}
                        type="button"
                        onClick={() => {
                          setActiveQuestionIdx(idx);
                          const el = document.getElementById(`question-card-${idx}`);
                          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        }}
                        className={`w-7 h-7 rounded-lg font-black text-[11px] border flex items-center justify-center transition cursor-pointer hover:scale-110 shadow-2xs ${levelColor}`}
                        title={`Câu ${idx + 1}: ${q.type}`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Action Toolbar: Add Questions & Batch Operations & Filters */}
          <div className="bg-slate-800/80 rounded-2xl p-3 border border-slate-700/80 shadow-xs mb-3 space-y-2 shrink-0">
            {/* Row 1: Add Question Buttons */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-bold text-slate-400 mr-1">Thêm câu:</span>
                <button
                  type="button"
                  onClick={() => handleAddQuestion('single')}
                  className="px-2.5 py-1.5 rounded-xl bg-blue-600/30 hover:bg-blue-600/50 text-blue-300 border border-blue-500/40 text-xs font-extrabold flex items-center gap-1 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Trắc nghiệm 1 đáp án</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddQuestion('true_false')}
                  className="px-2.5 py-1.5 rounded-xl bg-emerald-600/30 hover:bg-emerald-600/50 text-emerald-300 border border-emerald-500/40 text-xs font-extrabold flex items-center gap-1 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Đúng / Sai 4 ý GDPT</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddQuestion('short')}
                  className="px-2.5 py-1.5 rounded-xl bg-amber-600/30 hover:bg-amber-600/50 text-amber-300 border border-amber-500/40 text-xs font-extrabold flex items-center gap-1 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Trả lời ngắn / điền số</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddQuestion('multiple')}
                  className="px-2.5 py-1.5 rounded-xl bg-purple-600/30 hover:bg-purple-600/50 text-purple-300 border border-purple-500/40 text-xs font-extrabold flex items-center gap-1 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Chọn nhiều đáp án</span>
                </button>
              </div>

              {/* Quick Math Symbols Strip */}
              <div className="flex items-center gap-1 overflow-x-auto py-0.5">
                <span className="text-[10px] font-bold text-slate-500 mr-1 hidden sm:inline">Toán:</span>
                {QUICK_MATH_SYMBOLS.map((sym) => (
                  <button
                    key={sym.label}
                    type="button"
                    onClick={() => handleInsertMathSymbol(sym.val)}
                    className="px-1.5 py-0.5 rounded-md bg-slate-700 hover:bg-slate-600 text-slate-300 text-[10px] font-mono font-bold transition"
                    title={`Chèn công thức $${sym.val}$`}
                  >
                    {sym.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Row 2: Batch Actions & Filter */}
            <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-slate-700/60 text-xs">
              {/* Batch Actions */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSelectAll}
                  className="px-2 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 font-bold text-[11px] transition"
                >
                  {selectedIndices.length === questions.length ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
                </button>

                {selectedIndices.length > 0 && (
                  <div className="flex items-center gap-1.5 bg-blue-900/30 px-2 py-0.5 rounded-lg border border-blue-500/40">
                    <span className="text-[11px] font-bold text-blue-300">
                      Đã chọn {selectedIndices.length}:
                    </span>
                    <button
                      type="button"
                      onClick={handleBatchDelete}
                      className="px-1.5 py-0.5 rounded text-[11px] font-bold text-rose-300 hover:bg-rose-900/50"
                      title="Xóa các câu đã chọn"
                    >
                      Xóa
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBatchSetTime(20)}
                      className="px-1.5 py-0.5 rounded text-[11px] font-bold text-amber-300 hover:bg-amber-900/50"
                      title="Đặt thời gian 20s"
                    >
                      20s
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBatchSetTime(30)}
                      className="px-1.5 py-0.5 rounded text-[11px] font-bold text-amber-300 hover:bg-amber-900/50"
                      title="Đặt thời gian 30s"
                    >
                      30s
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBatchSetPoints(1000)}
                      className="px-1.5 py-0.5 rounded text-[11px] font-bold text-emerald-300 hover:bg-emerald-900/50"
                      title="Đặt 1000 điểm"
                    >
                      1000 pts
                    </button>
                  </div>
                )}
              </div>

              {/* Filters & Collapse */}
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="w-3 h-3 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={filterQuery}
                    onChange={(e) => setFilterQuery(e.target.value)}
                    placeholder="Tìm câu hỏi..."
                    className="pl-7 pr-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder:text-slate-500 focus:outline-none w-32 sm:w-40"
                  />
                </div>

                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-300"
                >
                  <option value="all">Tất cả dạng</option>
                  <option value="single">Trắc nghiệm</option>
                  <option value="true_false">Đúng / Sai</option>
                  <option value="short">Trả lời ngắn</option>
                  <option value="multiple">Chọn nhiều</option>
                </select>

                <select
                  value={filterLevel}
                  onChange={(e) => setFilterLevel(e.target.value)}
                  className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-300"
                >
                  <option value="all">Tất cả mức độ</option>
                  <option value="nhan_biet">Nhận biết</option>
                  <option value="thong_hieu">Thông hiểu</option>
                  <option value="van_dung">Vận dụng</option>
                  <option value="van_dung_cao">Vận dụng cao</option>
                </select>

                <button
                  type="button"
                  onClick={() => {
                    const next = !isAllCollapsed;
                    setIsAllCollapsed(next);
                    const map: Record<number, boolean> = {};
                    questions.forEach((_, i) => (map[i] = next));
                    setCollapsedIndices(map);
                  }}
                  className="px-2 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-300 text-xs font-bold"
                >
                  {isAllCollapsed ? 'Mở rộng tất cả' : 'Thu gọn tất cả'}
                </button>
              </div>
            </div>
          </div>

          {/* Questions Scrollable Cards List */}
          <div className="flex-1 overflow-y-auto space-y-4 pr-1 [scrollbar-width:thin]">
            {filteredQuestions.length === 0 ? (
              <div className="py-16 text-center border-2 border-dashed border-slate-700 rounded-3xl bg-slate-800/40 p-6">
                <FileText className="w-10 h-10 text-slate-500 mx-auto mb-2" />
                <h4 className="font-bold text-white text-sm">Không tìm thấy câu hỏi phù hợp</h4>
                <p className="text-xs text-slate-400 mt-1">Hãy thử xóa bộ lọc tìm kiếm hoặc bấm thêm câu hỏi mới bên trên.</p>
              </div>
            ) : (
              filteredQuestions.map((question) => {
                const actualIndex = questions.findIndex((q) => q.id === question.id);
                const isSelected = selectedIndices.includes(actualIndex);
                const isCollapsed = collapsedIndices[actualIndex] ?? false;

                return (
                  <div
                    key={question.id || actualIndex}
                    id={`question-card-${actualIndex}`}
                    className={`bg-slate-800/90 rounded-2xl border transition shadow-sm overflow-hidden ${
                      isSelected
                        ? 'border-blue-500 ring-2 ring-blue-500/30'
                        : activeQuestionIdx === actualIndex
                        ? 'border-slate-600 ring-1 ring-slate-600'
                        : 'border-slate-700/80 hover:border-slate-600'
                    }`}
                  >
                    {/* Card Header */}
                    <div className="px-4 py-3 bg-slate-800 border-b border-slate-700/80 flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedIndices([...selectedIndices, actualIndex]);
                            } else {
                              setSelectedIndices(selectedIndices.filter((i) => i !== actualIndex));
                            }
                          }}
                          className="w-4 h-4 rounded text-blue-600 bg-slate-900 border-slate-700 focus:ring-blue-500"
                        />

                        <span className="font-mono font-black text-sm text-white">
                          Câu {actualIndex + 1}
                        </span>

                        {/* Question Type selector */}
                        <select
                          value={question.type}
                          onChange={(e) =>
                            handleUpdateQuestion(actualIndex, {
                              type: e.target.value as QuestionType,
                            })
                          }
                          className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs font-bold text-blue-400 focus:outline-none"
                        >
                          <option value="single">Trắc nghiệm 1 đáp án</option>
                          <option value="true_false">Đúng / Sai 4 ý GDPT</option>
                          <option value="short">Trả lời ngắn / điền số</option>
                          <option value="multiple">Chọn nhiều đáp án</option>
                        </select>

                        {/* Cognitive Level selector */}
                        <select
                          value={question.cognitiveLevel || 'nhan_biet'}
                          onChange={(e) =>
                            handleUpdateQuestion(actualIndex, {
                              cognitiveLevel: e.target.value as any,
                            })
                          }
                          className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs font-bold text-emerald-400 focus:outline-none"
                        >
                          <option value="nhan_biet">Nhận biết</option>
                          <option value="thong_hieu">Thông hiểu</option>
                          <option value="van_dung">Vận dụng</option>
                          <option value="van_dung_cao">Vận dụng cao</option>
                        </select>
                      </div>

                      {/* Right Meta & Actions */}
                      <div className="flex items-center gap-2">
                        {/* Time limit */}
                        <div className="flex items-center gap-1 bg-slate-900 px-2 py-1 rounded-lg border border-slate-700 text-xs">
                          <Clock className="w-3.5 h-3.5 text-amber-400" />
                          <select
                            value={question.timeLimit || 20}
                            onChange={(e) =>
                              handleUpdateQuestion(actualIndex, {
                                timeLimit: parseInt(e.target.value) || 20,
                              })
                            }
                            className="bg-transparent font-extrabold text-amber-300 focus:outline-none"
                          >
                            <option value={10}>10s</option>
                            <option value={15}>15s</option>
                            <option value={20}>20s</option>
                            <option value={25}>25s</option>
                            <option value={30}>30s</option>
                            <option value={45}>45s</option>
                            <option value={60}>60s</option>
                            <option value={90}>90s</option>
                            <option value={120}>120s</option>
                          </select>
                        </div>

                        {/* Points */}
                        <div className="flex items-center gap-1 bg-slate-900 px-2 py-1 rounded-lg border border-slate-700 text-xs">
                          <Zap className="w-3.5 h-3.5 text-blue-400" />
                          <input
                            type="number"
                            min={100}
                            step={100}
                            value={question.points || 1000}
                            onChange={(e) =>
                              handleUpdateQuestion(actualIndex, {
                                points: parseInt(e.target.value) || 1000,
                              })
                            }
                            className="w-14 bg-transparent font-extrabold text-blue-300 focus:outline-none text-right"
                          />
                          <span className="text-[10px] text-slate-500 font-bold">pts</span>
                        </div>

                        {/* Move Up */}
                        <button
                          type="button"
                          disabled={actualIndex === 0}
                          onClick={() => handleMoveQuestion(actualIndex, 'up')}
                          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700 transition disabled:opacity-30"
                          title="Di chuyển lên trên"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>

                        {/* Move Down */}
                        <button
                          type="button"
                          disabled={actualIndex === questions.length - 1}
                          onClick={() => handleMoveQuestion(actualIndex, 'down')}
                          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700 transition disabled:opacity-30"
                          title="Di chuyển xuống dưới"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>

                        {/* Duplicate */}
                        <button
                          type="button"
                          onClick={() => handleDuplicateQuestion(actualIndex)}
                          className="p-1 rounded-lg text-slate-400 hover:text-blue-400 hover:bg-slate-700 transition"
                          title="Nhân bản câu hỏi"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>

                        {/* Delete */}
                        <button
                          type="button"
                          onClick={() => handleRemoveQuestion(actualIndex)}
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-700 transition"
                          title="Xóa câu hỏi"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>

                        {/* Collapse/Expand */}
                        <button
                          type="button"
                          onClick={() =>
                            setCollapsedIndices((prev) => ({
                              ...prev,
                              [actualIndex]: !isCollapsed,
                            }))
                          }
                          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700 transition"
                          title={isCollapsed ? 'Mở rộng câu hỏi' : 'Thu gọn câu hỏi'}
                        >
                          {isCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Card Body (Collapsible) */}
                    {!isCollapsed && (
                      <div className="p-4 space-y-4">
                        {/* Question Text with Live KaTeX preview */}
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-xs font-bold text-slate-300">
                              Nội dung câu hỏi (hỗ trợ công thức LaTeX giữa cặp dấu $):
                            </label>
                            <span className="text-[10px] text-slate-400 font-mono">
                              VD: Giải phương trình $2x^2 - 5x + 2 = 0$
                            </span>
                          </div>

                          <InlineMathMarkdownEditor
                            value={question.text}
                            onChange={(val) => handleUpdateQuestion(actualIndex, { text: val })}
                            placeholder="Nhập nội dung câu hỏi (hỗ trợ công thức $...$ và Markdown)..."
                            isTextarea={true}
                            rows={3}
                            variant="dark"
                          />
                        </div>

                        {/* Image URL (Optional) */}
                        <div className="flex items-center gap-2">
                          <ImageIcon className="w-4 h-4 text-slate-400 shrink-0" />
                          <input
                            type="text"
                            value={question.image || ''}
                            onChange={(e) =>
                              handleUpdateQuestion(actualIndex, { image: e.target.value })
                            }
                            placeholder="Link hình ảnh minh họa (URL https://...)"
                            className="flex-1 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-blue-500"
                          />
                          {question.image && (
                            <img
                              src={question.image}
                              alt="Thumbnail"
                              className="w-8 h-8 rounded-lg object-cover border border-slate-700 shrink-0"
                            />
                          )}
                        </div>

                        {/* Question Specific Options Editor */}
                        <div className="pt-2 border-t border-slate-700/60 space-y-3">
                          {/* 1. SINGLE CHOICE (TRẮC NGHIỆM 1 ĐÁP ÁN) */}
                          {question.type === 'single' && (
                            <div className="space-y-2">
                              <div className="text-xs font-bold text-slate-300 mb-1">
                                Các phương án lựa chọn (Chọn 1 phương án đúng):
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {question.options.map((opt, optIdx) => {
                                  const isCorrect = (question.correctOptionIds || []).includes(opt.id);
                                  return (
                                    <div
                                      key={opt.id}
                                      className={`p-2.5 rounded-xl border flex items-center gap-2.5 transition ${
                                        isCorrect
                                          ? 'bg-emerald-950/40 border-emerald-500/60'
                                          : 'bg-slate-900/60 border-slate-700/80 hover:border-slate-600'
                                      }`}
                                    >
                                      <input
                                        type="radio"
                                        name={`correct_q_${actualIndex}`}
                                        checked={isCorrect}
                                        onChange={() =>
                                          handleUpdateQuestion(actualIndex, {
                                            correctOptionIds: [opt.id],
                                          })
                                        }
                                        className="w-4 h-4 text-emerald-500 bg-slate-900 border-slate-700 focus:ring-emerald-400"
                                      />
                                      <span className="font-mono font-bold text-xs text-slate-400 w-4">
                                        {String.fromCharCode(65 + optIdx)}.
                                      </span>
                                      <div className="flex-1 min-w-0">
                                        <InlineMathMarkdownEditor
                                          value={opt.text}
                                          onChange={(val) => {
                                            const nextOpts = [...question.options];
                                            nextOpts[optIdx] = { ...opt, text: val };
                                            handleUpdateQuestion(actualIndex, { options: nextOpts });
                                          }}
                                          placeholder={`Phương án ${String.fromCharCode(65 + optIdx)}...`}
                                          isTextarea={false}
                                          variant="dark"
                                          containerClassName="border-0 bg-transparent p-0"
                                        />
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* 2. MULTIPLE SELECT (CHỌN NHIỀU ĐÁP ÁN) */}
                          {question.type === 'multiple' && (
                            <div className="space-y-2">
                              <div className="text-xs font-bold text-slate-300 mb-1">
                                Các phương án lựa chọn (Chọn tất cả các phương án đúng):
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {question.options.map((opt, optIdx) => {
                                  const isCorrect = (question.correctOptionIds || []).includes(opt.id);
                                  return (
                                    <div
                                      key={opt.id}
                                      className={`p-2.5 rounded-xl border flex items-center gap-2.5 transition ${
                                        isCorrect
                                          ? 'bg-purple-950/40 border-purple-500/60'
                                          : 'bg-slate-900/60 border-slate-700/80'
                                      }`}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={isCorrect}
                                        onChange={(e) => {
                                          const curr = question.correctOptionIds || [];
                                          const nextIds = e.target.checked
                                            ? [...curr, opt.id]
                                            : curr.filter((id) => id !== opt.id);
                                          handleUpdateQuestion(actualIndex, {
                                            correctOptionIds: nextIds,
                                          });
                                        }}
                                        className="w-4 h-4 text-purple-600 rounded bg-slate-900 border-slate-700 focus:ring-purple-400"
                                      />
                                      <span className="font-mono font-bold text-xs text-slate-400 w-4">
                                        {String.fromCharCode(65 + optIdx)}.
                                      </span>
                                      <div className="flex-1 min-w-0">
                                        <InlineMathMarkdownEditor
                                          value={opt.text}
                                          onChange={(val) => {
                                            const nextOpts = [...question.options];
                                            nextOpts[optIdx] = { ...opt, text: val };
                                            handleUpdateQuestion(actualIndex, { options: nextOpts });
                                          }}
                                          placeholder={`Phương án ${String.fromCharCode(65 + optIdx)}...`}
                                          isTextarea={false}
                                          variant="dark"
                                          containerClassName="border-0 bg-transparent p-0"
                                        />
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* 3. TRUE / FALSE 4 Ý GDPT */}
                          {question.type === 'true_false' && (
                            <div className="space-y-2">
                              <div className="text-xs font-bold text-slate-300 mb-1">
                                Các mệnh đề khẳng định (Chọn Đúng hoặc Sai cho từng ý):
                              </div>
                              <div className="space-y-2">
                                {question.options.map((opt, optIdx) => {
                                  const isTrue = (question.correctOptionIds || []).includes(opt.id);
                                  return (
                                    <div
                                      key={opt.id}
                                      className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-700/80 flex items-center justify-between gap-3"
                                    >
                                      <div className="flex items-center gap-2 flex-1">
                                        <span className="font-mono font-black text-xs text-blue-400 w-5">
                                          {String.fromCharCode(97 + optIdx)})
                                        </span>
                                        <div className="flex-1 min-w-0">
                                          <InlineMathMarkdownEditor
                                            value={opt.text}
                                            onChange={(val) => {
                                              const nextOpts = [...question.options];
                                              nextOpts[optIdx] = { ...opt, text: val };
                                              handleUpdateQuestion(actualIndex, { options: nextOpts });
                                            }}
                                            placeholder={`Khẳng định ${String.fromCharCode(97 + optIdx)}...`}
                                            isTextarea={false}
                                            variant="dark"
                                            containerClassName="border-0 bg-transparent p-0"
                                          />
                                        </div>
                                      </div>

                                      {/* True / False Toggle Button Group */}
                                      <div className="flex items-center bg-slate-950 p-0.5 rounded-lg border border-slate-800 shrink-0">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const curr = question.correctOptionIds || [];
                                            if (!curr.includes(opt.id)) {
                                              handleUpdateQuestion(actualIndex, {
                                                correctOptionIds: [...curr, opt.id],
                                              });
                                            }
                                          }}
                                          className={`px-3 py-1 rounded-md text-xs font-black transition ${
                                            isTrue
                                              ? 'bg-emerald-600 text-white shadow-xs'
                                              : 'text-slate-400 hover:text-white'
                                          }`}
                                        >
                                          ĐÚNG
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const curr = question.correctOptionIds || [];
                                            handleUpdateQuestion(actualIndex, {
                                              correctOptionIds: curr.filter((id) => id !== opt.id),
                                            });
                                          }}
                                          className={`px-3 py-1 rounded-md text-xs font-black transition ${
                                            !isTrue
                                              ? 'bg-rose-600 text-white shadow-xs'
                                              : 'text-slate-400 hover:text-white'
                                          }`}
                                        >
                                          SAI
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* 4. SHORT ANSWER (TRẢ LỜI NGẮN / ĐIỀN SỐ) */}
                          {question.type === 'short' && (
                            <div className="space-y-2">
                              <label className="block text-xs font-bold text-slate-300">
                                Đáp án chính xác (chấp nhận biến thể dấu phẩy hoặc chữ hoa/thường):
                              </label>
                              <div className="space-y-2">
                                <input
                                  type="text"
                                  value={(question.correctShortAnswers || [])[0] || ''}
                                  onChange={(e) => {
                                    const nextAnswers = [...(question.correctShortAnswers || [])];
                                    nextAnswers[0] = e.target.value;
                                    handleUpdateQuestion(actualIndex, {
                                      correctShortAnswers: nextAnswers,
                                    });
                                  }}
                                  placeholder="Nhập đáp án chuẩn (Ví dụ: 10, -3.5, hoặc Hà Nội)..."
                                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono font-bold text-amber-300 focus:outline-none focus:border-amber-500"
                                />

                                {/* Additional acceptable answers */}
                                <div>
                                  <div className="text-[11px] font-bold text-slate-400 mb-1">
                                    Các biến thể đáp án chấp nhận khác (tùy chọn):
                                  </div>
                                  <input
                                    type="text"
                                    value={(question.correctShortAnswers || []).slice(1).join(', ')}
                                    onChange={(e) => {
                                      const primary = (question.correctShortAnswers || [])[0] || '';
                                      const others = e.target.value
                                        .split(',')
                                        .map((s) => s.trim())
                                        .filter(Boolean);
                                      handleUpdateQuestion(actualIndex, {
                                        correctShortAnswers: [primary, ...others],
                                      });
                                    }}
                                    placeholder="Ví dụ: 10.0, 10,0, mười..."
                                    className="w-full px-3 py-1.5 rounded-xl bg-slate-900/60 border border-slate-700 text-xs font-mono text-slate-300 focus:outline-none"
                                  />
                                </div>
                              </div>
                            </div>
                          )}

                          {/* Explanation */}
                          <div>
                            <label className="block text-xs font-bold text-slate-300 mb-1">
                              Lời giải thích chi tiết khi học sinh xem lại:
                            </label>
                            <InlineMathMarkdownEditor
                              value={question.explanation || ''}
                              onChange={(val) =>
                                handleUpdateQuestion(actualIndex, { explanation: val })
                              }
                              placeholder="Nhập lời giải thích, các bước giải hoặc lưu ý..."
                              isTextarea={true}
                              rows={2}
                              variant="dark"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 1: AI QUIZ GENERATOR STUDIO (CHUYÊN SÂU THEO CHUẨN GDPT) */}
      {/* ------------------------------------------------------------- */}
      {showAiModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-slate-700/80 rounded-3xl max-w-3xl w-full p-5 sm:p-6 shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between pb-3.5 border-b border-slate-800 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-purple-600/30">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-black text-white">AI Soạn Đề Quiz LC Studio</h3>
                    <span className="px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 text-[10px] font-black tracking-wide border border-purple-500/30">
                      Gemini API • GDPT 2018
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">Sinh câu hỏi trắc nghiệm tương tác khách quan (Cấm tự luận)</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowApiKeyInput(!showApiKeyInput)}
                  className={`p-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    showApiKeyInput
                      ? 'bg-purple-600 text-white'
                      : aiApiKey
                      ? 'bg-slate-800 text-emerald-400 hover:bg-slate-700'
                      : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                  }`}
                  title="Cấu hình Gemini API Key"
                >
                  <Key className="w-4 h-4" />
                  <span className="hidden sm:inline">{aiApiKey ? 'API Key: Đã lưu' : 'Nhập API Key'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowAiModal(false)}
                  className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* API Key Drawer (Nếu mở ra) */}
            {showApiKeyInput && (
              <div className="p-3.5 bg-slate-950/90 border-b border-slate-800 shrink-0 space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Key className="w-4 h-4 text-purple-400" />
                    <span className="text-xs font-bold text-slate-200">Google Gemini API Key (Cá nhân):</span>
                  </div>
                  <a
                    href="https://aistudio.google.com/app/apikey"
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] text-purple-400 hover:text-purple-300 font-bold flex items-center gap-1 hover:underline"
                  >
                    <span>Lấy API key Google AI Studio miễn phí</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="password"
                    value={aiApiKey}
                    onChange={(e) => handleSaveApiKey(e.target.value)}
                    placeholder="Dán API Key cá nhân (bắt đầu bằng AIzaSy...)"
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white font-mono focus:outline-none focus:border-purple-500"
                  />
                  <select
                    value={aiModel}
                    onChange={(e) => setAiModel(e.target.value as any)}
                    className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-slate-200 focus:outline-none"
                  >
                    <option value="gemini-2.5-flash">Gemini 2.5 Flash (Nhanh & Chuẩn GDPT)</option>
                    <option value="gemini-2.0-flash">Gemini 2.0 Flash</option>
                    <option value="gemini-1.5-flash">Gemini 1.5 Flash</option>
                  </select>
                </div>
                <p className="text-[10px] text-slate-500">
                  Key được mã hóa và lưu an toàn trong trình duyệt của bạn (localStorage), không gửi về máy chủ trung gian.
                </p>
              </div>
            )}

            {/* Tab Navigation */}
            <div className="flex items-center border-b border-slate-800 shrink-0 px-1 pt-2 gap-1 sm:gap-2">
              <button
                type="button"
                onClick={() => setAiTab('quick')}
                className={`flex items-center gap-2 px-3.5 py-2.5 text-xs font-extrabold border-b-2 transition cursor-pointer ${
                  aiTab === 'quick'
                    ? 'border-purple-500 text-purple-400 bg-purple-500/10 rounded-t-xl'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Zap className="w-4 h-4" />
                <span>🚀 Tạo Nhanh 1-Chạm</span>
              </button>
              <button
                type="button"
                onClick={() => setAiTab('chat')}
                className={`flex items-center gap-2 px-3.5 py-2.5 text-xs font-extrabold border-b-2 transition cursor-pointer ${
                  aiTab === 'chat'
                    ? 'border-purple-500 text-purple-400 bg-purple-500/10 rounded-t-xl'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <MessageSquare className="w-4 h-4" />
                <span>💬 Trò Chuyện AI Tinh Chỉnh</span>
              </button>
              <button
                type="button"
                onClick={() => setAiTab('notebook')}
                className={`flex items-center gap-2 px-3.5 py-2.5 text-xs font-extrabold border-b-2 transition cursor-pointer ${
                  aiTab === 'notebook'
                    ? 'border-purple-500 text-purple-400 bg-purple-500/10 rounded-t-xl'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <BookOpen className="w-4 h-4" />
                <span>📓 Cầu Nối Gemini / NotebookLM</span>
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1 [scrollbar-width:thin]">
              {aiError && (
                <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-300 text-xs font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                  <span className="flex-1">{aiError}</span>
                  <button type="button" onClick={() => setAiError('')} className="p-1 hover:text-white">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* ----------------- TAB 1: TẠO NHANH 1-CHẠM ----------------- */}
              {aiTab === 'quick' && (
                <div className="space-y-4">
                  {/* Topic Input */}
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Chủ đề / Bài học kiểm tra:
                    </label>
                    <input
                      type="text"
                      value={aiTopic}
                      onChange={(e) => setAiTopic(e.target.value)}
                      placeholder="Ví dụ: Định luật bảo toàn cơ năng, Este - Lipit, Khảo sát hàm số, Thì hiện tại hoàn thành..."
                      className="w-full px-4 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-white focus:outline-none focus:border-purple-500"
                    />

                    {/* Suggestions */}
                    <div className="flex items-center gap-1.5 flex-wrap mt-2">
                      <span className="text-[10px] font-bold text-slate-500">Gợi ý nhanh:</span>
                      {[
                        'Toán 12: Khảo sát hàm số & tiệm cận',
                        'Vật lí 10: Chuyển động biến đổi đều',
                        'Hóa học: Este - Lipit & xà phòng hóa',
                        'Tiếng Anh: Câu điều kiện & Mệnh đề quan hệ',
                        'Lịch sử: Chiến dịch Điện Biên Phủ 1954',
                        'Sinh học: Quy luật di truyền Men-đen',
                      ].map((sug) => (
                        <button
                          key={sug}
                          type="button"
                          onClick={() => setAiTopic(sug)}
                          className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 text-[10px] font-bold transition cursor-pointer"
                        >
                          {sug}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Subject, Grade, Count */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">Môn học:</label>
                      <select
                        value={aiSubject}
                        onChange={(e) => setAiSubject(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-white"
                      >
                        {DEFAULT_SUBJECTS.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">Khối lớp:</label>
                      <select
                        value={aiGrade}
                        onChange={(e) => setAiGrade(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-white"
                      >
                        {DEFAULT_GRADES.map((g) => (
                          <option key={g} value={g}>{g}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">Số lượng câu:</label>
                      <div className="flex items-center gap-1">
                        {[3, 5, 8, 10, 15].map((num) => (
                          <button
                            key={num}
                            type="button"
                            onClick={() => setAiCount(num)}
                            className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                              aiCount === num
                                ? 'bg-purple-600 text-white shadow-sm'
                                : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                            }`}
                          >
                            {num}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Additional requirements */}
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Yêu cầu bổ sung (Tùy chọn):
                    </label>
                    <input
                      type="text"
                      value={aiAdditional}
                      onChange={(e) => setAiAdditional(e.target.value)}
                      placeholder="Ví dụ: Tập trung vào bài tập tính toán, kèm hình vẽ mô tả, tránh câu hỏi lý thuyết suông..."
                      className="w-full px-3 py-2 rounded-xl bg-slate-800/80 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-purple-500"
                    />
                  </div>

                  {/* Objective Question Types Selection (Không tự luận) */}
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      Dạng câu hỏi trắc nghiệm (Cấm tự luận):
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <label className="flex items-center gap-2 p-2 rounded-xl bg-slate-800/80 border border-slate-700 text-xs cursor-pointer hover:border-purple-500/50">
                        <input
                          type="checkbox"
                          checked={aiIncludeSingle}
                          onChange={(e) => setAiIncludeSingle(e.target.checked)}
                          className="rounded text-purple-600 focus:ring-purple-500"
                        />
                        <span className="font-bold text-slate-200">Trắc nghiệm (1 đáp án)</span>
                      </label>
                      <label className="flex items-center gap-2 p-2 rounded-xl bg-slate-800/80 border border-slate-700 text-xs cursor-pointer hover:border-purple-500/50">
                        <input
                          type="checkbox"
                          checked={aiIncludeTF}
                          onChange={(e) => setAiIncludeTF(e.target.checked)}
                          className="rounded text-purple-600 focus:ring-purple-500"
                        />
                        <span className="font-bold text-slate-200">Đúng/Sai 4 ý GDPT</span>
                      </label>
                      <label className="flex items-center gap-2 p-2 rounded-xl bg-slate-800/80 border border-slate-700 text-xs cursor-pointer hover:border-purple-500/50">
                        <input
                          type="checkbox"
                          checked={aiIncludeShort}
                          onChange={(e) => setAiIncludeShort(e.target.checked)}
                          className="rounded text-purple-600 focus:ring-purple-500"
                        />
                        <span className="font-bold text-slate-200">Trả lời ngắn / điền số</span>
                      </label>
                      <label className="flex items-center gap-2 p-2 rounded-xl bg-slate-800/80 border border-slate-700 text-xs cursor-pointer hover:border-purple-500/50">
                        <input
                          type="checkbox"
                          checked={aiIncludeMulti}
                          onChange={(e) => setAiIncludeMulti(e.target.checked)}
                          className="rounded text-purple-600 focus:ring-purple-500"
                        />
                        <span className="font-bold text-slate-200">Chọn nhiều đáp án</span>
                      </label>
                    </div>
                  </div>

                  {/* Cognitive Levels */}
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      Cấp độ nhận thức phân bổ:
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <label className="flex items-center gap-2 p-2 rounded-xl bg-slate-800/80 border border-slate-700 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={aiCognitiveLevels.nhan_biet}
                          onChange={(e) => setAiCognitiveLevels({ ...aiCognitiveLevels, nhan_biet: e.target.checked })}
                          className="rounded text-purple-600 focus:ring-purple-500"
                        />
                        <span className="font-bold text-emerald-400">Nhận biết</span>
                      </label>
                      <label className="flex items-center gap-2 p-2 rounded-xl bg-slate-800/80 border border-slate-700 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={aiCognitiveLevels.thong_hieu}
                          onChange={(e) => setAiCognitiveLevels({ ...aiCognitiveLevels, thong_hieu: e.target.checked })}
                          className="rounded text-purple-600 focus:ring-purple-500"
                        />
                        <span className="font-bold text-sky-400">Thông hiểu</span>
                      </label>
                      <label className="flex items-center gap-2 p-2 rounded-xl bg-slate-800/80 border border-slate-700 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={aiCognitiveLevels.van_dung}
                          onChange={(e) => setAiCognitiveLevels({ ...aiCognitiveLevels, van_dung: e.target.checked })}
                          className="rounded text-purple-600 focus:ring-purple-500"
                        />
                        <span className="font-bold text-amber-400">Vận dụng</span>
                      </label>
                      <label className="flex items-center gap-2 p-2 rounded-xl bg-slate-800/80 border border-slate-700 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={aiCognitiveLevels.van_dung_cao}
                          onChange={(e) => setAiCognitiveLevels({ ...aiCognitiveLevels, van_dung_cao: e.target.checked })}
                          className="rounded text-purple-600 focus:ring-purple-500"
                        />
                        <span className="font-bold text-rose-400">Vận dụng cao</span>
                      </label>
                    </div>
                  </div>
                </div>
              )}

              {/* ----------------- TAB 2: TRÒ CHUYỆN AI TINH CHỈNH ----------------- */}
              {aiTab === 'chat' && (
                <div className="flex flex-col h-[400px] border border-slate-800 rounded-2xl bg-slate-950/60 overflow-hidden">
                  {/* Chat messages */}
                  <div className="flex-1 overflow-y-auto p-3.5 space-y-3 [scrollbar-width:thin]">
                    {chatMessages.map((msg, idx) => (
                      <div
                        key={idx}
                        className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                      >
                        <div className="flex items-center gap-1.5 mb-1 px-1">
                          {msg.role === 'user' ? (
                            <span className="text-[10px] font-bold text-slate-400">Bạn</span>
                          ) : (
                            <span className="text-[10px] font-bold text-purple-400 flex items-center gap-1">
                              <Bot className="w-3 h-3" />
                              <span>Gemini AI Khảo Thí</span>
                            </span>
                          )}
                        </div>
                        <div
                          className={`max-w-[85%] rounded-2xl p-3 text-xs leading-relaxed ${
                            msg.role === 'user'
                              ? 'bg-purple-600 text-white rounded-br-xs'
                              : 'bg-slate-800/90 border border-slate-700 text-slate-200 rounded-bl-xs'
                          }`}
                        >
                          <div className="whitespace-pre-wrap">{msg.text}</div>

                          {/* Quick import badge if detected questions in response */}
                          {msg.detectedQuestions && msg.detectedQuestions.length > 0 && (
                            <div className="mt-2.5 pt-2 border-t border-purple-500/30 flex items-center justify-between gap-2">
                              <span className="text-[11px] font-bold text-emerald-400 flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Phát hiện {msg.detectedQuestions.length} câu hỏi hợp lệ</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setAiPreviewQuestions(msg.detectedQuestions!);
                                  showToast(`Đã nạp ${msg.detectedQuestions!.length} câu hỏi vào bảng xem trước bên dưới!`);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-[11px] shadow-sm transition cursor-pointer"
                              >
                                Đưa vào xem trước
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                    {chatLoading && (
                      <div className="flex items-center gap-2 text-xs font-bold text-purple-400 p-2">
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Gemini đang suy nghĩ và sinh câu hỏi...</span>
                      </div>
                    )}
                    <div ref={chatBottomRef} />
                  </div>

                  {/* Chat Input & Prompts */}
                  <div className="p-2.5 bg-slate-900 border-t border-slate-800 shrink-0 space-y-2">
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
                      {[
                        'Tạo 5 câu trắc nghiệm Toán 12 về đạo hàm',
                        'Tạo 4 câu Đúng/Sai 4 ý môn Vật lí 10',
                        'Sửa các câu trên ở mức Vận dụng cao',
                        'Thêm 2 câu trả lời ngắn điền số',
                      ].map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => setChatInput(chip)}
                          className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white text-[10px] font-bold whitespace-nowrap transition cursor-pointer"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            handleSendChatMessage();
                          }
                        }}
                        placeholder="Nhập yêu cầu tạo hoặc chỉnh sửa đề thi..."
                        className="flex-1 px-3.5 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-white focus:outline-none focus:border-purple-500"
                      />
                      <button
                        type="button"
                        onClick={handleSendChatMessage}
                        disabled={chatLoading || !chatInput.trim()}
                        className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-extrabold text-xs shadow-md shadow-purple-600/30 transition disabled:opacity-40 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Gửi</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* ----------------- TAB 3: CẦU NỐI GEMINI NOTEBOOK & NOTEBOOKLM ----------------- */}
              {aiTab === 'notebook' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-gradient-to-r from-purple-950/40 to-indigo-950/40 border border-purple-500/30 space-y-2.5">
                    <div className="flex items-center gap-2">
                      <BookOpen className="w-5 h-5 text-purple-400" />
                      <h4 className="text-xs font-black text-white uppercase tracking-wider">
                        Cầu Nối Trực Tiếp Gemini Notebook & NotebookLM Cá Nhân
                      </h4>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Sử dụng chính tài khoản Google của bạn trên Gemini Web hoặc NotebookLM để sinh đề không giới hạn, sau đó nạp kết quả siêu tốc vào Quiz LC qua Clipboard 1-chạm:
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
                      <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1">
                        <span className="text-[10px] font-black text-purple-400 uppercase">Bước 1</span>
                        <p className="text-xs font-bold text-slate-200">Sao chép Super Prompt</p>
                        <p className="text-[11px] text-slate-400">Prompt đã tối ưu chuẩn GDPT 2018 & định dạng JSON Quiz LC.</p>
                        <button
                          type="button"
                          onClick={handleCopySuperPrompt}
                          className="mt-2 w-full py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Sao chép Prompt</span>
                        </button>
                      </div>

                      <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1">
                        <span className="text-[10px] font-black text-indigo-400 uppercase">Bước 2</span>
                        <p className="text-xs font-bold text-slate-200">Mở Notebook / Gemini</p>
                        <p className="text-[11px] text-slate-400">Chat bằng tài khoản Google cá nhân của bạn trên tab mới.</p>
                        <div className="flex items-center gap-1.5 mt-2">
                          <button
                            type="button"
                            onClick={openGeminiNotebook}
                            className="flex-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <span>Gemini Web</span>
                            <ExternalLink className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={openNotebookLM}
                            className="flex-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <span>NotebookLM</span>
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-slate-900/80 border border-emerald-500/30 space-y-1">
                        <span className="text-[10px] font-black text-emerald-400 uppercase">Bước 3</span>
                        <p className="text-xs font-bold text-emerald-300">Tự Động Đưa Vào Đề</p>
                        <p className="text-[11px] text-slate-400">Copy kết quả bên Gemini rồi bấm nút thần kỳ bên dưới.</p>
                        <button
                          type="button"
                          onClick={handleReadClipboard}
                          className="mt-2 w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black shadow-md shadow-emerald-600/30 transition flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Zap className="w-3.5 h-3.5" />
                          <span>⚡ Đọc Từ Clipboard</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Manual paste fallback */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-bold text-slate-400">
                        Hoặc dán kết quả mã JSON do AI bên ngoài trả về:
                      </label>
                      <button
                        type="button"
                        onClick={handleParseAiRawInput}
                        className="text-[11px] font-bold text-purple-400 hover:underline cursor-pointer"
                      >
                        Phân tích mã dán vào
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      value={aiRawInput}
                      onChange={(e) => setAiRawInput(e.target.value)}
                      placeholder='Dán đoạn mã [{"text": "Câu hỏi?", ...}] vào đây...'
                      className="w-full p-2.5 rounded-xl bg-slate-950 font-mono text-xs text-slate-300 border border-slate-700 focus:outline-none focus:border-purple-500"
                    />
                  </div>
                </div>
              )}

              {/* ----------------- PREVIEW REGION (HIỂN THỊ KHI CÓ CÂU HỎI NHẬN DIỆN) ----------------- */}
              {aiPreviewQuestions.length > 0 && (
                <div className="p-4 bg-purple-950/30 border border-purple-500/40 rounded-2xl space-y-3 animate-in fade-in duration-150">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-purple-300 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <span>Đã nhận diện {aiPreviewQuestions.length} câu hỏi sẵn sàng đưa vào Quiz LC:</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setAiPreviewQuestions([])}
                      className="text-[10px] text-slate-400 hover:text-rose-400 font-bold"
                    >
                      Xóa xem trước
                    </button>
                  </div>

                  <div className="max-h-48 overflow-y-auto space-y-2 pr-1 [scrollbar-width:thin]">
                    {aiPreviewQuestions.map((q, i) => (
                      <div key={q.id || i} className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs space-y-1.5">
                        <div className="flex items-center justify-between font-bold text-white">
                          <span className="text-slate-200">
                            <span className="text-purple-400 font-black mr-1">Câu {i + 1}:</span>
                            {q.text}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-purple-950 text-purple-400 text-[10px] uppercase font-mono font-bold shrink-0 ml-2">
                            {q.type}
                          </span>
                        </div>
                        {q.options && q.options.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px] text-slate-400 pt-1">
                            {q.options.map((o) => {
                              const isCorrect = q.correctOptionIds?.includes(o.id);
                              return (
                                <div
                                  key={o.id}
                                  className={`px-2 py-1 rounded-lg ${
                                    isCorrect ? 'bg-emerald-950/40 text-emerald-300 font-bold border border-emerald-500/30' : 'bg-slate-800/50'
                                  }`}
                                >
                                  {isCorrect ? '✓ ' : '• '} {o.text}
                                </div>
                              );
                            })}
                          </div>
                        )}
                        {q.correctShortAnswers && q.correctShortAnswers.length > 0 && (
                          <div className="text-[11px] text-amber-300 font-bold">
                            Đáp án ngắn: {q.correctShortAnswers.join(' / ')}
                          </div>
                        )}
                        {q.explanation && (
                          <p className="text-[10px] text-slate-400 italic">
                            Lời giải: {q.explanation}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-purple-500/30">
                    <button
                      type="button"
                      onClick={() => handleCommitAiQuestions('replace')}
                      className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-rose-300 font-bold text-xs transition cursor-pointer"
                    >
                      Thay thế toàn bộ
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCommitAiQuestions('append')}
                      className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-extrabold text-xs shadow-md shadow-purple-600/30 transition cursor-pointer"
                    >
                      Thêm vào đề thi (+{aiPreviewQuestions.length} câu)
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between pt-3.5 border-t border-slate-800 shrink-0">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopySuperPrompt}
                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Sao chép Super Prompt</span>
                  <span className="sm:hidden">Prompt</span>
                </button>
                <button
                  type="button"
                  onClick={handleReadClipboard}
                  className="px-3 py-2 rounded-xl bg-indigo-950/60 hover:bg-indigo-900/80 text-indigo-300 border border-indigo-500/30 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                  title="Tự động đọc mã JSON từ Clipboard"
                >
                  <Zap className="w-3.5 h-3.5 text-amber-300" />
                  <span>⚡ Đọc Clipboard</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAiModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:bg-slate-800 transition cursor-pointer"
                >
                  Đóng
                </button>

                {aiTab === 'quick' && (
                  <button
                    type="button"
                    onClick={handleGenerateAI}
                    disabled={aiLoading}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs uppercase tracking-wider shadow-md shadow-purple-600/30 transition disabled:opacity-40 flex items-center gap-2 cursor-pointer"
                  >
                    {aiLoading ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Đang tạo câu hỏi...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 text-amber-300" />
                        <span>Bắt Đầu Tạo Bằng AI</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
