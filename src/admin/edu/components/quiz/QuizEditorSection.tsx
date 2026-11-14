import React, { useState, useRef } from 'react';
import {
  Plus,
  Trash2,
  Copy,
  ArrowUp,
  ArrowDown,
  Sparkles,
  Upload,
  Clock,
  CheckCircle2,
  Image as ImageIcon,
  BookOpen,
  Code,
  Layers,
  ChevronDown,
  HelpCircle,
  Eye,
  Check,
  X,
  Zap,
  Target,
  FileText,
  AlertTriangle,
} from 'lucide-react';
import type { QuizQuestion, QuestionType, QuizOption } from './types';
import { LatexRenderer } from '../LatexRenderer';
import { InlineMathMarkdownEditor } from '../InlineMathMarkdownEditor';
import {
  extractTextFromDocx,
  parseQuestionsWithRegex,
  callGeminiApiDirect,
  copyTextToClipboard,
} from '../../services/aiService';

interface QuizEditorSectionProps {
  questions: QuizQuestion[];
  setQuestions: React.Dispatch<React.SetStateAction<QuizQuestion[]>>;
  subject: string;
  grade: string;
  user: any;
  onToast: (msg: string, isError?: boolean) => void;
}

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

const TIME_OPTIONS = [10, 15, 20, 30, 45, 60, 90, 120];

export const QuizEditorSection: React.FC<QuizEditorSectionProps> = ({
  questions,
  setQuestions,
  subject,
  grade,
  user,
  onToast,
}) => {
  // UI filter & active states
  const [filterType, setFilterType] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeDropdown, setActiveDropdown] = useState<'add' | 'ai' | 'json' | null>(null);

  // Active question textarea for math formula injection
  const [focusedQuestionIdx, setFocusedQuestionIdx] = useState<number | null>(null);
  const textareaRefs = useRef<Record<number, HTMLTextAreaElement | null>>({});

  // DOCX input ref
  const docxInputRef = useRef<HTMLInputElement | null>(null);
  const [isReadingDocx, setIsReadingDocx] = useState(false);

  // JSON Modal state
  const [showJsonModal, setShowJsonModal] = useState(false);
  const [jsonText, setJsonText] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);

  // AI Generator Modal state
  const [showAiModal, setShowAiModal] = useState(false);
  const [aiTopic, setAiTopic] = useState('');
  const [aiCount, setAiCount] = useState(5);
  const [aiCustomPrompt, setAiCustomPrompt] = useState('');
  const [aiShowCustomPrompt, setAiShowCustomPrompt] = useState(false);
  const [aiApiKey, setAiApiKey] = useState(() => {
    return localStorage.getItem('custom_gemini_key') || user?.customGeminiKey || '';
  });
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');

  // -------------------------------------------------------------
  // THÊM CÂU HỎI MỚI
  // -------------------------------------------------------------
  const handleAddQuestion = (type: QuestionType = 'single') => {
    const qId = `q_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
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

    setQuestions((prev) => [...prev, newQ]);
    setActiveDropdown(null);
    onToast(`Đã thêm câu ${questions.length + 1} (${type.toUpperCase()})`);

    setTimeout(() => {
      const el = document.getElementById(`quiz-q-${questions.length}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 100);
  };

  const handleUpdateQuestion = (idx: number, patch: Partial<QuizQuestion>) => {
    setQuestions((prev) => {
      const next = [...prev];
      if (next[idx]) {
        next[idx] = { ...next[idx], ...patch };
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
    onToast(`Đã nhân bản câu ${idx + 1}`);
  };

  const handleRemoveQuestion = (idx: number) => {
    if (questions.length <= 1) {
      alert('Bộ Quiz LC cần có tối thiểu 1 câu hỏi.');
      return;
    }
    setQuestions((prev) => prev.filter((_, i) => i !== idx));
    onToast(`Đã xóa câu hỏi ${idx + 1}`);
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
  };

  // Math injection
  const handleInsertMath = (idx: number, latex: string) => {
    const el = textareaRefs.current[idx];
    const q = questions[idx];
    if (!q) return;

    if (!el) {
      handleUpdateQuestion(idx, { text: (q.text || '') + ` $${latex}$` });
      return;
    }

    const start = el.selectionStart;
    const end = el.selectionEnd;
    const val = el.value;
    const inserted = `$${latex}$`;
    const nextVal = val.substring(0, start) + inserted + val.substring(end);
    handleUpdateQuestion(idx, { text: nextVal });

    setTimeout(() => {
      el.focus();
      el.selectionStart = start + inserted.length;
      el.selectionEnd = start + inserted.length;
    }, 50);
  };

  // Import Word
  const handleDocxUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsReadingDocx(true);

    try {
      const rawText = await extractTextFromDocx(file);
      const parsed = parseQuestionsWithRegex(rawText);

      if (parsed.length === 0) {
        throw new Error('Không trích xuất được câu hỏi. Đảm bảo file Word có cấu trúc: "Câu 1: ... A. ... B. ... C. ... D."');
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
            options:
              opts.length > 0
                ? opts
                : [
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
        throw new Error('Tệp Word chỉ có câu tự luận. Quiz LC chỉ chấp nhận câu trắc nghiệm tương tác.');
      }

      setQuestions((prev) => [...prev, ...validQs]);
      onToast(`Đã thêm thành công ${validQs.length} câu hỏi từ tệp Word!`);
    } catch (err: any) {
      onToast('Lỗi đọc Word: ' + (err.message || 'Thất bại'), true);
    } finally {
      setIsReadingDocx(false);
      if (docxInputRef.current) docxInputRef.current.value = '';
    }
  };

  // JSON Import & Editor
  const handleOpenJsonModal = () => {
    setJsonText(JSON.stringify(questions, null, 2));
    setJsonError(null);
    setShowJsonModal(true);
  };

  const handleApplyJson = () => {
    try {
      const parsed = JSON.parse(jsonText);
      const list = Array.isArray(parsed) ? parsed : parsed.questions;
      if (!Array.isArray(list) || list.length === 0) {
        throw new Error('Dữ liệu JSON phải là mảng các câu hỏi hoặc object có trường questions.');
      }
      setQuestions(list);
      setShowJsonModal(false);
      onToast(`Đã cập nhật thành công ${list.length} câu hỏi từ JSON!`);
    } catch (e: any) {
      setJsonError(e.message || 'Cú pháp JSON không hợp lệ.');
    }
  };

  // AI Gemini Direct Generator
  const handleGenerateWithAi = async () => {
    if (!aiTopic.trim() && !aiCustomPrompt.trim()) {
      setAiError('Vui lòng nhập chủ đề hoặc prompt tùy chỉnh.');
      return;
    }
    setAiLoading(true);
    setAiError('');

    try {
      // Nếu có custom prompt → dùng nguyên văn, chỉ append format JSON
      const prompt = aiCustomPrompt.trim()
        ? `${aiCustomPrompt.trim()}

QUY TẮC OUTPUT BẮT BUỘC:
1. TUYỆT ĐỐI KHÔNG CÂU TỰ LUẬN (essay). Chỉ dùng: "single", "true_false", "short", "multiple".
2. Chỉ trả về DUY NHẤT một mảng JSON [ ... ] với ${aiCount} câu, không lời chào, không markdown thừa.
3. Mỗi câu hỏi: { "id": "q_ai_N", "text": "...", "type": "single", "timeLimit": 20, "points": 1000, "options": [{"id":"opt_0","text":"..."},...], "correctOptionIds": ["opt_0"], "explanation": "..." }`
        : `Bạn là chuyên gia ra đề thi Quiz LC tuân thủ chương trình GDPT 2018.
Hãy tạo ${aiCount} câu hỏi trắc nghiệm tương tác cho môn ${subject} - khối ${grade}.
Chủ đề: "${aiTopic.trim()}".
QUY TẮC BẮT BUỘC:
1. TUYỆT ĐỐI KHÔNG CÂU TỰ LUẬN (essay). Chỉ sử dụng 4 dạng:
   - "single": Trắc nghiệm 1 đáp án đúng (A, B, C, D)
   - "true_false": Đúng / Sai 4 mệnh đề (a, b, c, d)
   - "short": Điền khuyết / Trả lời ngắn / số
   - "multiple": Chọn nhiều đáp án đúng
2. Mỗi câu hỏi phải là 1 object có cấu trúc:
   {
     "id": "q_ai_1",
     "text": "Nội dung câu hỏi kẹp công thức toán giữa $...$",
     "type": "single",
     "timeLimit": 20,
     "points": 1000,
     "options": [{"id": "opt_0", "text": "Phương án A"}, ...],
     "correctOptionIds": ["opt_0"],
     "correctShortAnswers": ["10"], // nếu là short
     "explanation": "Giải thích chi tiết",
     "cognitiveLevel": "nhan_biet" | "thong_hieu" | "van_dung" | "van_dung_cao"
   }
3. Chỉ trả về DUY NHẤT một mảng JSON [ ... ] không thêm lời chào hay markdown thừa.`;

      const responseText = await callGeminiApiDirect({
        prompt,
        apiKey: aiApiKey.trim(),
        model: 'gemini-2.5-flash',
      });

      // Trích xuất JSON từ phản hồi
      const cleanJson = responseText
        .replace(/```json/gi, '')
        .replace(/```/g, '')
        .trim();

      const parsed = JSON.parse(cleanJson);
      const list = Array.isArray(parsed) ? parsed : parsed.questions;

      if (!Array.isArray(list) || list.length === 0) {
        throw new Error('AI không trả về danh sách câu hỏi hợp lệ.');
      }

      setQuestions((prev) => [...prev, ...list]);
      setShowAiModal(false);
      onToast(`✨ AI đã tạo xong ${list.length} câu hỏi mới!`);
    } catch (err: any) {
      setAiError(err.message || 'Lỗi sinh câu hỏi bằng AI. Vui lòng kiểm tra lại API key hoặc giảm số lượng.');
    } finally {
      setAiLoading(false);
    }
  };

  // Filtered list
  const filteredQuestions = questions.filter((q) => {
    if (filterType !== 'all' && q.type !== filterType) return false;
    if (searchQuery.trim()) {
      const qText = q.text.toLowerCase();
      const term = searchQuery.toLowerCase();
      return qText.includes(term) || q.options.some((o) => o.text.toLowerCase().includes(term));
    }
    return true;
  });

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12 font-sans">
      {/* ẨN INPUT DOCX */}
      <input
        ref={docxInputRef}
        type="file"
        accept=".docx"
        onChange={handleDocxUpload}
        className="hidden"
      />

      {/* 1. TOP TOOLBAR BAR: THAO TÁC CÂU HỎI */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          {/* Nút Thêm câu hỏi */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setActiveDropdown(activeDropdown === 'add' ? null : 'add')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-sm transition-all cursor-pointer active:scale-98"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm câu hỏi</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-80" />
            </button>

            {activeDropdown === 'add' && (
              <div className="absolute left-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border border-slate-200 p-2 z-50 animate-in fade-in slide-in-from-top-2">
                <div className="px-2 py-1 text-[10px] font-black uppercase text-slate-400">
                  Chọn định dạng câu hỏi
                </div>
                <button
                  type="button"
                  onClick={() => handleAddQuestion('single')}
                  className="w-full text-left p-2 rounded-xl hover:bg-blue-50 text-xs font-bold text-slate-800 hover:text-blue-600 flex items-center justify-between"
                >
                  <span>1. Trắc nghiệm 1 đáp án</span>
                  <span className="text-[10px] font-mono text-slate-400">Single</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddQuestion('multiple')}
                  className="w-full text-left p-2 rounded-xl hover:bg-blue-50 text-xs font-bold text-slate-800 hover:text-blue-600 flex items-center justify-between"
                >
                  <span>2. Nhiều đáp án đúng</span>
                  <span className="text-[10px] font-mono text-slate-400">Multi</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddQuestion('true_false')}
                  className="w-full text-left p-2 rounded-xl hover:bg-blue-50 text-xs font-bold text-slate-800 hover:text-blue-600 flex items-center justify-between"
                >
                  <span>3. Đúng / Sai 4 ý</span>
                  <span className="text-[10px] font-mono text-slate-400">T/F</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddQuestion('short')}
                  className="w-full text-left p-2 rounded-xl hover:bg-blue-50 text-xs font-bold text-slate-800 hover:text-blue-600 flex items-center justify-between"
                >
                  <span>4. Điền khuyết / Trả lời ngắn</span>
                  <span className="text-[10px] font-mono text-slate-400">Short</span>
                </button>
              </div>
            )}
          </div>

          {/* Nút AI Gemini */}
          <button
            type="button"
            onClick={() => setShowAiModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 font-bold text-xs rounded-xl transition-all cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-purple-600" />
            <span>AI Tạo câu hỏi</span>
          </button>

          {/* Nút Nạp Word */}
          <button
            type="button"
            disabled={isReadingDocx}
            onClick={() => docxInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all cursor-pointer"
          >
            <Upload className="w-4 h-4 text-slate-500" />
            <span>{isReadingDocx ? 'Đang đọc...' : 'Nạp Word (.docx)'}</span>
          </button>

          {/* Nút JSON */}
          <button
            type="button"
            onClick={handleOpenJsonModal}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all cursor-pointer"
          >
            <Code className="w-4 h-4 text-slate-500" />
            <span>Mã JSON</span>
          </button>
        </div>

        {/* Lọc & Tìm kiếm */}
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm câu hỏi..."
            className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-800 w-36 sm:w-48 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />

          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 cursor-pointer focus:outline-none"
          >
            <option value="all">Tất cả dạng ({questions.length})</option>
            <option value="single">1 đáp án</option>
            <option value="multiple">Nhiều đáp án</option>
            <option value="true_false">Đúng / Sai</option>
            <option value="short">Trả lời ngắn</option>
          </select>
        </div>
      </div>

      {/* 2. DANH SÁCH CÂU HỎI */}
      <div className="space-y-5">
        {filteredQuestions.length === 0 ? (
          <div className="bg-white rounded-2xl p-10 border border-slate-200/80 text-center space-y-3">
            <HelpCircle className="w-10 h-10 text-slate-300 mx-auto" />
            <h4 className="text-sm font-black text-slate-700">Chưa có câu hỏi nào phù hợp</h4>
            <p className="text-xs text-slate-400">Hãy thêm câu hỏi mới hoặc điều chỉnh bộ lọc.</p>
          </div>
        ) : (
          filteredQuestions.map((q, idx) => {
            const originalIdx = questions.findIndex((x) => x.id === q.id);

            return (
              <div
                key={q.id}
                id={`quiz-q-${originalIdx}`}
                className="bg-white rounded-2xl p-5 md:p-6 border border-slate-200/80 shadow-xs space-y-4 transition-all hover:border-slate-300"
              >
                {/* Header Thẻ Câu Hỏi */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 font-mono font-black text-xs">
                      Câu {originalIdx + 1}
                    </span>

                    {/* Dạng câu hỏi */}
                    <select
                      value={q.type}
                      onChange={(e) => {
                        const nextType = e.target.value as QuestionType;
                        handleUpdateQuestion(originalIdx, {
                          type: nextType,
                          correctOptionIds:
                            nextType === 'true_false' ? ['opt_0', 'opt_2'] : ['opt_0'],
                          correctShortAnswers: nextType === 'short' ? ['Đáp án'] : undefined,
                        });
                      }}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer focus:outline-none"
                    >
                      <option value="single">1 đáp án đúng</option>
                      <option value="multiple">Nhiều đáp án đúng</option>
                      <option value="true_false">Đúng / Sai 4 ý</option>
                      <option value="short">Điền số / Trả lời ngắn</option>
                    </select>

                    {/* Cấp độ nhận thức GDPT 2018 */}
                    <select
                      value={q.cognitiveLevel || 'nhan_biet'}
                      onChange={(e) =>
                        handleUpdateQuestion(originalIdx, {
                          cognitiveLevel: e.target.value as any,
                        })
                      }
                      className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer focus:outline-none"
                    >
                      <option value="nhan_biet">1. Nhận biết</option>
                      <option value="thong_hieu">2. Thông hiểu</option>
                      <option value="van_dung">3. Vận dụng</option>
                      <option value="van_dung_cao">4. Vận dụng cao</option>
                    </select>

                    {/* Thời gian */}
                    <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-700">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <select
                        value={q.timeLimit || 20}
                        onChange={(e) =>
                          handleUpdateQuestion(originalIdx, {
                            timeLimit: Number(e.target.value),
                          })
                        }
                        className="bg-transparent font-bold cursor-pointer focus:outline-none"
                      >
                        {TIME_OPTIONS.map((sec) => (
                          <option key={sec} value={sec}>
                            {sec}s
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Điểm trần */}
                    <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-xs font-mono font-bold text-slate-700">
                      <Zap className="w-3.5 h-3.5 text-amber-500" />
                      <span>{q.points || 1000} pts</span>
                    </div>
                  </div>

                  {/* Nút hành động */}
                  <div className="flex items-center gap-1 self-end sm:self-auto">
                    <button
                      type="button"
                      disabled={originalIdx === 0}
                      onClick={() => handleMoveQuestion(originalIdx, 'up')}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                      title="Di chuyển lên"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={originalIdx === questions.length - 1}
                      onClick={() => handleMoveQuestion(originalIdx, 'down')}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                      title="Di chuyển xuống"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDuplicateQuestion(originalIdx)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 cursor-pointer"
                      title="Nhân bản câu này"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveQuestion(originalIdx)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="Xóa câu hỏi"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Vùng nhập nội dung câu hỏi & KaTeX math bar */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
                    <label className="font-bold text-slate-700">Nội dung câu hỏi:</label>
                    <div className="flex items-center gap-1 overflow-x-auto py-1">
                      <span className="text-[10px] font-bold text-slate-400 mr-1">Toán:</span>
                      {QUICK_MATH_SYMBOLS.map((sym) => (
                        <button
                          key={sym.label}
                          type="button"
                          onClick={() => handleInsertMath(originalIdx, sym.val)}
                          className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-blue-100 text-slate-700 hover:text-blue-700 font-mono text-[11px] font-bold transition-colors cursor-pointer"
                        >
                          {sym.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <InlineMathMarkdownEditor
                    value={q.text}
                    onChange={(val) => handleUpdateQuestion(originalIdx, { text: val })}
                    rows={3}
                    isTextarea={true}
                    placeholder="Nhập nội dung câu hỏi (sử dụng $...$ để chèn công thức KaTeX)..."
                  />

                  {/* Ảnh đính kèm */}
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={q.image || ''}
                      onChange={(e) =>
                        handleUpdateQuestion(originalIdx, { image: e.target.value.trim() || undefined })
                      }
                      placeholder="URL hình ảnh minh họa (tùy chọn)..."
                      className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-700 focus:outline-none"
                    />
                    {q.image && (
                      <span className="text-[11px] font-bold text-emerald-600 flex items-center gap-1">
                        <ImageIcon className="w-3.5 h-3.5" /> Có ảnh
                      </span>
                    )}
                  </div>
                </div>

                {/* Vùng nhập đáp án theo từng loại câu hỏi */}
                {/* 1. SINGLE CHOICE & 2. MULTIPLE SELECT */}
                {(q.type === 'single' || q.type === 'multiple') && (
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                      <span>Các phương án lựa chọn (Click radio/checkbox để chọn đáp án đúng):</span>
                      <button
                        type="button"
                        onClick={() => {
                          const nextOpts = [
                            ...q.options,
                            {
                              id: `opt_${Date.now()}`,
                              text: `Phương án ${String.fromCharCode(65 + q.options.length)}`,
                            },
                          ];
                          handleUpdateQuestion(originalIdx, { options: nextOpts });
                        }}
                        className="text-blue-600 hover:text-blue-700 text-xs font-bold cursor-pointer"
                      >
                        + Thêm phương án
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {q.options.map((opt, oIdx) => {
                        const isCorrect = q.correctOptionIds.includes(opt.id);

                        return (
                          <div
                            key={opt.id}
                            className={`p-2.5 rounded-xl border flex items-center gap-2.5 transition-all ${
                              isCorrect
                                ? 'bg-emerald-50/70 border-emerald-300 ring-1 ring-emerald-200'
                                : 'bg-slate-50/60 border-slate-200'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                if (q.type === 'single') {
                                  handleUpdateQuestion(originalIdx, {
                                    correctOptionIds: [opt.id],
                                  });
                                } else {
                                  // Toggle multiple
                                  const next = isCorrect
                                    ? q.correctOptionIds.filter((x) => x !== opt.id)
                                    : [...q.correctOptionIds, opt.id];
                                  handleUpdateQuestion(originalIdx, { correctOptionIds: next });
                                }
                              }}
                              className={`w-6 h-6 rounded-lg flex items-center justify-center font-black text-xs shrink-0 cursor-pointer transition-all ${
                                isCorrect
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-white border border-slate-300 text-slate-500 hover:bg-slate-100'
                              }`}
                            >
                              {String.fromCharCode(65 + oIdx)}
                            </button>

                            <div className="flex-1 min-w-0">
                              <InlineMathMarkdownEditor
                                value={opt.text}
                                onChange={(val) => {
                                  const nextOpts = [...q.options];
                                  nextOpts[oIdx] = { ...opt, text: val };
                                  handleUpdateQuestion(originalIdx, { options: nextOpts });
                                }}
                                isTextarea={false}
                                placeholder={`Nội dung phương án ${String.fromCharCode(65 + oIdx)}...`}
                                containerClassName="border-0 bg-transparent p-0"
                              />
                            </div>

                            {q.options.length > 2 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const nextOpts = q.options.filter((_, i) => i !== oIdx);
                                  const nextCorrect = q.correctOptionIds.filter((x) => x !== opt.id);
                                  handleUpdateQuestion(originalIdx, {
                                    options: nextOpts,
                                    correctOptionIds:
                                      nextCorrect.length > 0 ? nextCorrect : [nextOpts[0].id],
                                  });
                                }}
                                className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                                title="Xóa phương án"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 3. TRUE / FALSE 4 Ý */}
                {q.type === 'true_false' && (
                  <div className="space-y-2 pt-1">
                    <div className="text-xs font-bold text-slate-700">
                      4 khẳng định theo cấu trúc Đề án GDPT 2018 (Chọn tính Đúng/Sai cho từng ý):
                    </div>

                    <div className="space-y-2">
                      {q.options.map((opt, oIdx) => {
                        const isTrue = q.correctOptionIds.includes(opt.id);

                        return (
                          <div
                            key={opt.id}
                            className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-2 flex-1">
                              <span className="w-6 h-6 rounded-md bg-blue-100 text-blue-700 font-mono font-bold text-xs flex items-center justify-center shrink-0">
                                {String.fromCharCode(97 + oIdx)}
                              </span>
                              <input
                                type="text"
                                value={opt.text}
                                onChange={(e) => {
                                  const nextOpts = [...q.options];
                                  nextOpts[oIdx] = { ...opt, text: e.target.value };
                                  handleUpdateQuestion(originalIdx, { options: nextOpts });
                                }}
                                className="flex-1 bg-transparent border-none text-xs font-semibold text-slate-800 focus:outline-none"
                                placeholder={`Nội dung khẳng định ${String.fromCharCode(97 + oIdx)}...`}
                              />
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  if (!isTrue) {
                                    handleUpdateQuestion(originalIdx, {
                                      correctOptionIds: [...q.correctOptionIds, opt.id],
                                    });
                                  }
                                }}
                                className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                                  isTrue
                                    ? 'bg-emerald-600 text-white shadow-2xs'
                                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                                }`}
                              >
                                Đúng
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (isTrue) {
                                    handleUpdateQuestion(originalIdx, {
                                      correctOptionIds: q.correctOptionIds.filter(
                                        (x) => x !== opt.id
                                      ),
                                    });
                                  }
                                }}
                                className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                                  !isTrue
                                    ? 'bg-rose-600 text-white shadow-2xs'
                                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                                }`}
                              >
                                Sai
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 4. SHORT ANSWER */}
                {q.type === 'short' && (
                  <div className="space-y-2 pt-1">
                    <div className="text-xs font-bold text-slate-700">
                      Các đáp án được chấp nhận (Không phân biệt hoa/thường, khoảng trắng thừa):
                    </div>

                    <div className="flex flex-wrap gap-2 items-center">
                      {(q.correctShortAnswers || []).map((ans, aIdx) => (
                        <div
                          key={aIdx}
                          className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono font-bold text-xs flex items-center gap-1.5"
                        >
                          <span>{ans}</span>
                          <button
                            type="button"
                            onClick={() => {
                              const next = (q.correctShortAnswers || []).filter((_, i) => i !== aIdx);
                              handleUpdateQuestion(originalIdx, {
                                correctShortAnswers: next.length > 0 ? next : ['Đáp án'],
                              });
                            }}
                            className="hover:text-rose-600 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}

                      <input
                        type="text"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            const val = (e.target as HTMLInputElement).value.trim();
                            if (val) {
                              const cur = q.correctShortAnswers || [];
                              if (!cur.includes(val)) {
                                handleUpdateQuestion(originalIdx, {
                                  correctShortAnswers: [...cur, val],
                                });
                              }
                              (e.target as HTMLInputElement).value = '';
                            }
                          }
                        }}
                        placeholder="Nhập biến thể đáp án rồi gõ Enter..."
                        className="px-3 py-1 rounded-lg border border-slate-200 text-xs font-medium text-slate-800 focus:outline-none w-64"
                      />
                    </div>
                  </div>
                )}

                {/* Lời giải thích */}
                <div className="pt-1">
                  <input
                    type="text"
                    value={q.explanation || ''}
                    onChange={(e) =>
                      handleUpdateQuestion(originalIdx, { explanation: e.target.value })
                    }
                    placeholder="Lời giải thích chi tiết khi xem lại kết quả (tùy chọn)..."
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-100 bg-slate-50/60 text-xs text-slate-700 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 3. MODAL XEM & SỬA MÃ JSON THÔ */}
      {showJsonModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-3xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Code className="w-5 h-5 text-blue-600" />
                <h3 className="text-sm font-black text-slate-900">
                  Mã JSON danh sách câu hỏi Quiz LC
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowJsonModal(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 flex-1 overflow-y-auto space-y-2">
              <textarea
                value={jsonText}
                onChange={(e) => setJsonText(e.target.value)}
                rows={16}
                className="w-full font-mono text-xs p-3 rounded-xl border border-slate-200 bg-slate-900 text-emerald-400 focus:outline-none"
              />
              {jsonError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-mono">
                  {jsonError}
                </div>
              )}
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  copyTextToClipboard(jsonText);
                  onToast('Đã sao chép mã JSON vào Clipboard!');
                }}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Sao chép JSON
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowJsonModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleApplyJson}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm cursor-pointer"
                >
                  Áp dụng JSON
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. MODAL TRỢ LÝ AI GEMINI TẠO CÂU HỎI */}
      {showAiModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden flex flex-col">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-purple-600" />
                <h3 className="text-sm font-black text-slate-900">
                  AI Gemini Soạn Câu Hỏi Tự Động
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAiModal(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Chủ đề / Bài học cần tạo câu hỏi:
                </label>
                <input
                  type="text"
                  value={aiTopic}
                  onChange={(e) => setAiTopic(e.target.value)}
                  placeholder="Ví dụ: Cực trị của hàm số, Khúc xạ ánh sáng, Câu điều kiện..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500 font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Môn &amp; Khối:</label>
                  <div className="text-xs font-mono font-bold text-purple-700 bg-purple-50 px-3 py-2 rounded-xl border border-purple-100">
                    {subject} • {grade}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Số lượng câu:</label>
                  <select
                    value={aiCount}
                    onChange={(e) => setAiCount(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    <option value={3}>3 câu hỏi</option>
                    <option value={5}>5 câu hỏi</option>
                    <option value={8}>8 câu hỏi</option>
                    <option value={10}>10 câu hỏi</option>
                    <option value={15}>15 câu hỏi</option>
                    <option value={20}>20 câu hỏi</option>
                  </select>
                </div>
              </div>

              {/* Custom Prompt Toggle */}
              <div>
                <button
                  type="button"
                  onClick={() => setAiShowCustomPrompt(!aiShowCustomPrompt)}
                  className="flex items-center gap-1.5 text-xs font-bold text-purple-700 hover:text-purple-900 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {aiShowCustomPrompt ? 'Ẩn prompt tùy chỉnh' : 'Prompt tùy chỉnh (nâng cao)'}
                </button>
                {aiShowCustomPrompt && (
                  <div className="mt-2">
                    <label className="text-[11px] font-semibold text-slate-500 block mb-1">
                      Nhập prompt tùy chỉnh (AI sẽ dùng prompt này thay cho mặc định):
                    </label>
                    <textarea
                      value={aiCustomPrompt}
                      onChange={(e) => setAiCustomPrompt(e.target.value)}
                      rows={5}
                      placeholder={`Ví dụ: Tạo ${aiCount} câu hỏi về bài tập xác suất thống kê lớp 10, độ khó tăng dần, có giải thích chi tiết từng câu...`}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-purple-200 bg-purple-50 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500 font-medium resize-none"
                    />
                    <p className="text-[10px] text-slate-400 mt-1 font-medium">
                      💡 Khi có prompt tùy chỉnh, trường "Chủ đề" phía trên sẽ bị bỏ qua.
                    </p>
                  </div>
                )}
              </div>

              {aiError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700">
                  {aiError}
                </div>
              )}
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAiModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={aiLoading || (!aiTopic.trim() && !aiCustomPrompt.trim())}
                onClick={handleGenerateWithAi}
                className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer disabled:bg-slate-300 disabled:cursor-not-allowed inline-flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>{aiLoading ? 'AI đang soạn câu hỏi...' : 'Tạo ngay bằng AI'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
