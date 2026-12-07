import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Copy,
  ExternalLink,
  PlusCircle,
  X,
  BookOpen,
  Layers,
  Sliders,
  CheckSquare,
  HelpCircle,
  FileText,
  ListOrdered,
  Link2,
  FolderTree,
  AlertOctagon,
  Code,
  ChevronDown,
  ChevronUp,
  Loader2,
  Key,
  Cpu,
  Zap,
} from 'lucide-react';
import {
  buildGenerateExamPrompt,
  copyTextToClipboard,
  extractJsonFromText,
  cleanJsonString,
  robustJsonParse,
  openGeminiNotebook,
  openNotebookLM,
  normalizeShortDecimalAnswer,
  isValidShortDecimalAnswer,
  callGeminiApiDirect,
  extractTextFromDocx,
} from '../../services/aiService';
import type { Question, PassageContext, RubricStep, ExamStructure } from '../../types';

interface AIGenModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddQuestions?: (questions: Question[], passage?: PassageContext) => void;
  onImportQuestions?: (questions: Question[]) => void;
  currentGrade?: string;
  currentSubject?: string;
  examTitle?: string;
  examType?: string;
  matrixDuration?: number;
  structure?: ExamStructure;
  structPoints?: any;
  onSwitchToJsonMode?: (jsonString: string) => void;
  onToast?: (msg: string, isError?: boolean) => void;
}

export const AIGenModal: React.FC<AIGenModalProps> = ({
  isOpen,
  onClose,
  onAddQuestions,
  onImportQuestions,
  currentGrade,
  currentSubject,
  examTitle,
  examType,
  matrixDuration,
  structure,
  structPoints,
  onSwitchToJsonMode,
  onToast,
}) => {
  const [topic, setTopic] = useState('');
  const [genMode, setGenMode] = useState<'new' | 'from_file' | 'digitize' | 'matrix_preset'>('new');
  const [sourceText, setSourceText] = useState('');
  const [subject, setSubject] = useState(currentSubject || 'Toán học');
  const [grade, setGrade] = useState(currentGrade || '12');
  const [count, setCount] = useState(5);
  const [showAdvancedMatrix, setShowAdvancedMatrix] = useState(false);

  // Nhóm 1: GDPT 2018 cơ bản
  const [includeMultiple, setIncludeMultiple] = useState(true);
  const [includeTF, setIncludeTF] = useState(true);
  const [includeShort, setIncludeShort] = useState(false);

  // Nhóm 2: Tương tác & Nâng cao
  const [includeEssay, setIncludeEssay] = useState(false);
  const [includeMatching, setIncludeMatching] = useState(false);
  const [includeCloze, setIncludeCloze] = useState(false);
  const [includeOrdering, setIncludeOrdering] = useState(false);

  // Nhóm 3: ĐGNL & Quốc tế
  const [includeMultiSelect, setIncludeMultiSelect] = useState(false);
  const [includeGrouping, setIncludeGrouping] = useState(false);
  const [includeErrorIdentification, setIncludeErrorIdentification] = useState(false);

  // Tùy chọn Ngữ liệu & Ma trận
  const [includePassage, setIncludePassage] = useState(false);
  const [useMatrix, setUseMatrix] = useState(false);
  const [matrixNB, setMatrixNB] = useState(40);
  const [matrixTH, setMatrixTH] = useState(30);
  const [matrixVD, setMatrixVD] = useState(20);
  const [matrixVDC, setMatrixVDC] = useState(10);

  const [jsonInput, setJsonInput] = useState('');
  const [attachedMedia, setAttachedMedia] = useState<{
    name: string;
    mimeType: string;
    data: string;
    size: number;
  } | null>(null);
  const [isCallingApi, setIsCallingApi] = useState(false);
  const [geminiApiKey, setGeminiApiKey] = useState(() => {
    try {
      return (
        localStorage.getItem('nd_custom_gemini_key') ||
        localStorage.getItem('gemini_api_key') ||
        ''
      );
    } catch (_) {
      return '';
    }
  });
  const [showApiKeyInput, setShowApiKeyInput] = useState(false);
  const genRequestIdRef = useRef(0);
  const genAbortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    try {
      if (geminiApiKey) {
        localStorage.setItem('nd_custom_gemini_key', geminiApiKey);
      }
    } catch (_) {}
  }, [geminiApiKey]);

  useEffect(() => {
    if (!isOpen) {
      genAbortControllerRef.current?.abort();
      genAbortControllerRef.current = null;
    }
    return () => {
      genAbortControllerRef.current?.abort();
      genAbortControllerRef.current = null;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const notify = (msg: string, isError?: boolean) => {
    if (onToast) {
      onToast(msg, isError);
    } else {
      console.log(`[AI Gen Modal] ${isError ? 'Error: ' : ''}${msg}`);
    }
  };

  // Tính tóm tắt ma trận câu hỏi hiện tại từ props
  const sc = structure?.counts;
  const activeCountsList: string[] = [];
  let totalMatrixQuestions = 0;
  if (sc) {
    if (sc.multiple && sc.multiple > 0) {
      activeCountsList.push(`${sc.multiple} TN 4 lựa chọn`);
      totalMatrixQuestions += sc.multiple;
    }
    if (sc.truefalse && sc.truefalse > 0) {
      activeCountsList.push(`${sc.truefalse} Đúng/Sai 4 ý`);
      totalMatrixQuestions += sc.truefalse;
    }
    if (sc.short && sc.short > 0) {
      activeCountsList.push(`${sc.short} Trả lời ngắn`);
      totalMatrixQuestions += sc.short;
    }
    if (sc.essay && sc.essay > 0) {
      activeCountsList.push(`${sc.essay} Tự luận`);
      totalMatrixQuestions += sc.essay;
    }
    if (sc.matching && sc.matching > 0) {
      activeCountsList.push(`${sc.matching} Nối cặp`);
      totalMatrixQuestions += sc.matching;
    }
    if (sc.cloze && sc.cloze > 0) {
      activeCountsList.push(`${sc.cloze} Điền khuyết`);
      totalMatrixQuestions += sc.cloze;
    }
    if (sc.ordering && sc.ordering > 0) {
      activeCountsList.push(`${sc.ordering} Thứ tự`);
      totalMatrixQuestions += sc.ordering;
    }
    if (sc.multiselect && sc.multiselect > 0) {
      activeCountsList.push(`${sc.multiselect} Nhiều đáp án`);
      totalMatrixQuestions += sc.multiselect;
    }
    if (sc.grouping && sc.grouping > 0) {
      activeCountsList.push(`${sc.grouping} Phân loại`);
      totalMatrixQuestions += sc.grouping;
    }
    if (sc.error_identification && sc.error_identification > 0) {
      activeCountsList.push(`${sc.error_identification} Tìm lỗi sai`);
      totalMatrixQuestions += sc.error_identification;
    }
  }

  const matrixSummary =
    activeCountsList.length > 0
      ? activeCountsList.join(', ')
      : `${count} câu tự chọn`;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const maxBytes = 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      notify('Tệp tin vượt quá giới hạn 10MB. Vui lòng chọn tệp nhỏ hơn.', true);
      e.target.value = '';
      return;
    }

    const lowerName = file.name.toLowerCase();
    if (lowerName.endsWith('.docx')) {
      try {
        notify(`Đang trích xuất nội dung từ "${file.name}"...`);
        const extracted = await extractTextFromDocx(file);
        if (!extracted.trim()) {
          notify('Không tìm thấy nội dung văn bản trong tệp Word.', true);
          return;
        }
        setSourceText(extracted);
        notify(`Đã nạp file "${file.name}" (${(file.size / 1024).toFixed(1)} KB)`);
      } catch (err: any) {
        notify('Lỗi đọc tệp Word: ' + (err?.message || 'Không xác định'), true);
      }
      return;
    }

    if (lowerName.endsWith('.pdf') || file.type.startsWith('image/')) {
      const allowedImageTypes = ['image/png', 'image/jpeg', 'image/webp'];
      const mimeType = lowerName.endsWith('.pdf') ? 'application/pdf' : file.type;
      if (!lowerName.endsWith('.pdf') && !allowedImageTypes.includes(mimeType)) {
        notify('Chỉ hỗ trợ ảnh PNG, JPG, WEBP hoặc tệp PDF.', true);
        e.target.value = '';
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        const dataUrl = event.target?.result as string;
        const base64 = dataUrl?.split(',')[1] || '';
        if (base64) {
          setAttachedMedia({ name: file.name, mimeType, data: base64, size: file.size });
          notify(`Đã đính kèm "${file.name}" (${(file.size / 1024).toFixed(1)} KB) để AI phân tích đa phương thức.`);
        }
      };
      reader.onerror = () => {
        notify('Không thể đọc tệp đính kèm.', true);
      };
      reader.readAsDataURL(file);
      return;
    }

    if (lowerName.endsWith('.doc')) {
      notify('Định dạng .doc cũ chưa được hỗ trợ. Vui lòng chuyển sang .docx, .pdf, ảnh hoặc dán văn bản.', true);
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (text) {
        setSourceText(text);
        notify(`Đã nạp file "${file.name}" (${(file.size / 1024).toFixed(1)} KB)`);
      }
    };
    reader.onerror = () => {
      notify('Không thể đọc tệp tin đã chọn.', true);
    };
    reader.readAsText(file);
  };

  const handleCopyPrompt = async () => {
    if ((genMode === 'from_file' || genMode === 'digitize') && !sourceText.trim()) {
      notify('Vui lòng dán hoặc tải lên nội dung tài liệu / đề thi nguồn.', true);
      return;
    }

    const promptText = buildGenerateExamPrompt({
      mode: genMode,
      sourceText: sourceText.trim() ? sourceText : undefined,
      topic: topic.trim() ? topic : undefined,
      title: examTitle,
      subject: currentSubject || subject,
      grade: currentGrade || grade,
      duration: matrixDuration,
      examType,
      structureCounts: structure?.counts,
      structPoints,
      count: totalMatrixQuestions || count,
      includeMultiple,
      includeTF,
      includeShort,
      includeEssay,
      includeMatching,
      includeCloze,
      includeOrdering,
      includeMultiSelect,
      includeGrouping,
      includeErrorIdentification,
      includePassage,
      matrixLevels: useMatrix
        ? {
            nhanBiet: matrixNB,
            thongHieu: matrixTH,
            vanDung: matrixVD,
            vanDungCao: matrixVDC,
          }
        : undefined,
    });

    const success = await copyTextToClipboard(promptText);
    if (success) {
      notify('Đã sao chép Prompt tạo đề cho Gemini! Hãy dán vào Gemini.');
    } else {
      notify('Không thể tự động sao chép. Hãy thử lại.', true);
    }
  };

  const handleGenerateDirectly = async () => {
    if ((genMode === 'from_file' || genMode === 'digitize') && !sourceText.trim() && !attachedMedia) {
      notify('Vui lòng dán hoặc tải lên nội dung tài liệu / đề thi / ảnh nguồn.', true);
      return;
    }

    const promptText = buildGenerateExamPrompt({
      mode: genMode,
      sourceText: sourceText.trim() ? sourceText : undefined,
      topic: topic.trim() ? topic : undefined,
      title: examTitle,
      subject: currentSubject || subject,
      grade: currentGrade || grade,
      duration: matrixDuration,
      examType,
      structureCounts: structure?.counts,
      structPoints,
      count: totalMatrixQuestions || count,
      includeMultiple,
      includeTF,
      includeShort,
      includeEssay,
      includeMatching,
      includeCloze,
      includeOrdering,
      includeMultiSelect,
      includeGrouping,
      includeErrorIdentification,
      includePassage,
      matrixLevels: useMatrix
        ? {
            nhanBiet: matrixNB,
            thongHieu: matrixTH,
            vanDung: matrixVD,
            vanDungCao: matrixVDC,
          }
        : undefined,
    });

    genAbortControllerRef.current?.abort();
    const controller = new AbortController();
    genAbortControllerRef.current = controller;
    const reqId = ++genRequestIdRef.current;

    setIsCallingApi(true);
    notify('Đang kết nối Gemini AI để phân tích kiến thức và sinh đề thi...');

    try {
      const rawText = await callGeminiApiDirect({
        prompt: promptText,
        apiKey: geminiApiKey.trim() || undefined,
        inlineData: attachedMedia
          ? { mimeType: attachedMedia.mimeType, data: attachedMedia.data }
          : undefined,
        signal: controller.signal,
      });

      if (reqId !== genRequestIdRef.current || controller.signal.aborted) return;

      if (!rawText || !rawText.trim()) {
        notify('Không nhận được phản hồi từ Gemini API.', true);
        return;
      }

      setJsonInput(rawText);
      notify('Gemini AI đã hoàn thành tạo đề! Đang tự động phân tích dữ liệu...');

      // Thử tự động nạp vào đề thi nếu parse thành công
      try {
        const parsed = robustJsonParse(rawText);
        if (parsed) {
          notify('Đã tạo thành công! Bạn có thể xem trước nội dung hoặc bấm "Nạp câu hỏi vào đề".');
        }
      } catch (_) {}
    } catch (err: any) {
      if (reqId !== genRequestIdRef.current || controller.signal.aborted || err?.name === 'AbortError') return;
      notify('Lỗi khi gọi Gemini API: ' + (err.message || 'Không thể kết nối'), true);
    } finally {
      if (reqId === genRequestIdRef.current) {
        setIsCallingApi(false);
      }
    }
  };

  const handleImportJson = (switchToJson: boolean = false) => {
    if (!jsonInput.trim()) {
      notify('Vui lòng dán kết quả JSON từ Gemini vào ô nhập liệu.', true);
      return;
    }

    try {
      let parsed = robustJsonParse(jsonInput);
      const cleanedCode = cleanJsonString(jsonInput);
      let rawPassages: PassageContext[] = [];
      let rawQuestions: any[] = [];

      if (Array.isArray(parsed)) {
        rawQuestions = parsed;
      } else if (parsed && typeof parsed === 'object') {
        if (parsed.passage && typeof parsed.passage === 'object') {
          rawPassages.push({
            id: parsed.passage.id || `p_${Date.now().toString(36)}`,
            title: parsed.passage.title || `Ngữ liệu đọc hiểu (${subject} ${grade})`,
            content: parsed.passage.content || '',
            shuffleQuestions: true,
          });
        }
        if (Array.isArray(parsed.passages)) {
          rawPassages = parsed.passages;
        }

        if (Array.isArray(parsed.questions)) {
          rawQuestions = parsed.questions;
        } else if (parsed.exam && Array.isArray(parsed.exam.questions)) {
          rawQuestions = parsed.exam.questions;
        } else if (parsed.quiz && Array.isArray(parsed.quiz.questions)) {
          rawQuestions = parsed.quiz.questions;
        } else if (parsed.quizData && Array.isArray(parsed.quizData.questions)) {
          rawQuestions = parsed.quizData.questions;
        } else if (parsed.data && Array.isArray(parsed.data.questions)) {
          rawQuestions = parsed.data.questions;
        } else if (Array.isArray(parsed.data)) {
          rawQuestions = parsed.data;
        } else if (Array.isArray(parsed.exam)) {
          rawQuestions = parsed.exam;
        } else if (parsed.dethi && Array.isArray(parsed.dethi.questions)) {
          rawQuestions = parsed.dethi.questions;
        } else if (Array.isArray(parsed.dethi)) {
          rawQuestions = parsed.dethi;
        } else if (Array.isArray(parsed.cauhoi)) {
          rawQuestions = parsed.cauhoi;
        }
      }

      if (rawQuestions.length === 0) {
        notify('Dữ liệu JSON không chứa danh sách câu hỏi hợp lệ.', true);
        return;
      }

      const defaultPassageId = rawPassages[0]?.id;
      const validated: Question[] = [];

      rawQuestions.forEach((q: any) => {
        if (!q.question) return;
        const type = q.type || 'multiple';
        const rawCog = String(q.cognitiveLevel || q.level || '').toLowerCase().trim();
        const cog: Question['cognitiveLevel'] =
          rawCog === 'nb' || rawCog === 'nhan_biet' || rawCog.includes('nhận biết')
            ? 'nhan_biet'
            : rawCog === 'th' || rawCog === 'thong_hieu' || rawCog.includes('thông hiểu')
            ? 'thong_hieu'
            : rawCog === 'vdc' || rawCog === 'van_dung_cao' || rawCog.includes('vận dụng cao')
            ? 'van_dung_cao'
            : rawCog === 'vd' || rawCog === 'van_dung' || rawCog.includes('vận dụng')
            ? 'van_dung'
            : undefined;
        const qPoints =
          q.points !== undefined
            ? Number(q.points)
            : type === 'truefalse'
            ? (structPoints?.truefalse ?? 1.0)
            : type === 'short'
            ? (structPoints?.short ?? 0.5)
            : type === 'essay'
            ? (structPoints?.essay ?? 2.0)
            : (structPoints?.multiple ?? 0.25);

        const pId = q.passageId || defaultPassageId;

        if (type === 'multiple') {
          validated.push({
            type: 'multiple',
            question: q.question,
            options: Array.isArray(q.options) ? q.options.slice(0, 4) : ['', '', '', ''],
            correct: typeof q.correct === 'number' ? q.correct : 0,
            points: qPoints,
            cognitiveLevel: cog,
            explanation: q.explanation || '',
            passageId: pId,
          });
        } else if (type === 'truefalse') {
          validated.push({
            type: 'truefalse',
            question: q.question,
            options: Array.isArray(q.options) ? q.options.slice(0, 4) : ['', '', '', ''],
            correctAnswers: Array.isArray(q.correctAnswers)
              ? q.correctAnswers.slice(0, 4)
              : [true, false, false, false],
            points: qPoints,
            cognitiveLevel: cog,
            explanation: q.explanation || '',
            passageId: pId,
          });
        } else if (type === 'short') {
          const shortCorrect = q.correct !== undefined ? String(q.correct) : '';
          const norm = normalizeShortDecimalAnswer(shortCorrect);
          validated.push({
            type: 'short',
            question: q.question,
            correct: norm || shortCorrect,
            points: qPoints,
            cognitiveLevel: cog,
            explanation: q.explanation || '',
            passageId: pId,
          });
        } else if (type === 'essay') {
          const rubrics: RubricStep[] = Array.isArray(q.rubric)
            ? q.rubric.map((r: any, rIdx: number) => ({
                step: r.step || rIdx + 1,
                description: String(r.description || `Bước ${rIdx + 1}`),
                points: Number(r.points) || 0.5,
              }))
            : [];
          validated.push({
            type: 'essay',
            question: q.question,
            correct: q.correct !== undefined ? String(q.correct) : '',
            points: qPoints,
            cognitiveLevel: cog,
            rubrics: rubrics.length > 0 ? rubrics : undefined,
            allowAttachments: true,
            explanation: q.explanation || '',
            passageId: pId,
          });
        } else if (type === 'matching') {
          validated.push({
            type: 'matching',
            question: q.question,
            pairs: Array.isArray(q.pairs)
              ? q.pairs.map((p: any, pIdx: number) => ({
                  id: String(p.id || pIdx + 1),
                  left: String(p.left || ''),
                  right: String(p.right || ''),
                }))
              : [],
            points: qPoints || 1.0,
            cognitiveLevel: cog,
            explanation: q.explanation || '',
            passageId: pId,
          });
        } else if (type === 'cloze') {
          validated.push({
            type: 'cloze',
            question: q.question,
            blanks: Array.isArray(q.blanks)
              ? q.blanks.map((b: any, bIdx: number) => ({
                  id: String(b.id || bIdx + 1),
                  options: Array.isArray(b.options) ? b.options : undefined,
                  correct: String(b.correct || ''),
                }))
              : [],
            points: qPoints || 1.0,
            cognitiveLevel: cog,
            explanation: q.explanation || '',
            passageId: pId,
          });
        } else if (type === 'ordering') {
          validated.push({
            type: 'ordering',
            question: q.question,
            items: Array.isArray(q.items)
              ? q.items.map((it: any, itIdx: number) => ({
                  id: String(it.id || `step_${itIdx + 1}`),
                  text: String(it.text || ''),
                }))
              : [],
            points: qPoints || 1.0,
            cognitiveLevel: cog,
            explanation: q.explanation || '',
            passageId: pId,
          });
        } else if (type === 'multiselect') {
          validated.push({
            type: 'multiselect',
            question: q.question,
            options: Array.isArray(q.options) ? q.options : [],
            correct: Array.isArray(q.correct) ? q.correct.map(Number) : [0],
            partialCredit: true,
            points: qPoints || 1.0,
            cognitiveLevel: cog,
            explanation: q.explanation || '',
            passageId: pId,
          });
        } else if (type === 'grouping') {
          validated.push({
            type: 'grouping',
            question: q.question,
            categories: Array.isArray(q.categories)
              ? q.categories.map((c: any, cIdx: number) => ({
                  id: String(c.id || `cat_${cIdx + 1}`),
                  name: String(c.name || `Nhóm ${cIdx + 1}`),
                }))
              : [],
            items: Array.isArray(q.items)
              ? q.items.map((item: any, itIdx: number) => ({
                  id: String(item.id || `item_${itIdx + 1}`),
                  text: String(item.text || ''),
                  categoryId: String(item.categoryId || ''),
                }))
              : [],
            points: qPoints || 1.0,
            cognitiveLevel: cog,
            explanation: q.explanation || '',
            passageId: pId,
          });
        } else if (type === 'error_identification') {
          validated.push({
            type: 'error_identification',
            question: q.question,
            underlines: Array.isArray(q.underlines)
              ? q.underlines.map((u: any, uIdx: number) => ({
                  id: String(u.id || ['A', 'B', 'C', 'D'][uIdx] || String(uIdx + 1)),
                  text: String(u.text || ''),
                  isError: Boolean(u.isError),
                }))
              : [],
            correctCorrection: String(q.correctCorrection || ''),
            points: qPoints || 0.5,
            cognitiveLevel: cog,
            explanation: q.explanation || '',
            passageId: pId,
          });
        }
      });

      if (validated.length === 0) {
        notify('Không tìm thấy câu hỏi hợp lệ trong JSON.', true);
        return;
      }

      if (onAddQuestions) {
        onAddQuestions(validated, rawPassages[0]);
      } else if (onImportQuestions) {
        onImportQuestions(validated);
      }

      if (switchToJson && onSwitchToJsonMode) {
        onSwitchToJsonMode(cleanedCode);
      }

      setJsonInput('');
      onClose();
      notify(
        `Đã nạp thành công ${validated.length} câu hỏi${
          rawPassages.length > 0 ? ' kèm ngữ liệu đọc hiểu' : ''
        } vào đề thi${switchToJson ? ' và chuyển sang trình viết mã JSON.' : '.'}`
      );
    } catch (err: any) {
      notify('Lỗi đọc JSON: ' + (err?.message || err), true);
    }
  };

  return (
    <div className="fixed inset-0 z-[10000] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl p-6 md:p-8 max-w-3xl w-full shadow-2xl border border-slate-100 max-h-[92vh] flex flex-col space-y-4 animate-in fade-in zoom-in-95">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5 text-purple-600">
            <Sparkles className="w-6 h-6 shrink-0" />
            <div>
              <h3 className="text-lg font-black text-slate-900">AI Tạo đề thi (Gemini Bridge)</h3>
              <p className="text-xs text-slate-500 font-medium">
                Tạo prompt GDPT 2018 &amp; ĐGNL đa dạng dạng bài → Dán vào Gemini → Nạp JSON vào đề thi.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-slate-600 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto space-y-4 pr-1 text-sm text-slate-700 flex-1">
          {/* Step 1 */}
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-3">
            <div className="font-extrabold text-xs text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-purple-600 text-white flex items-center justify-center text-[10px]">
                1
              </span>
              Thiết lập yêu cầu đề thi
            </div>

            {/* Exam info badge pulled from props */}
            <div className="p-3.5 bg-purple-50/80 border border-purple-200/90 rounded-2xl space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
                <span className="font-extrabold text-purple-900 text-sm">
                  {examTitle || `Đề kiểm tra môn ${currentSubject || subject}`}
                </span>
                <div className="flex items-center gap-1.5 font-bold text-[11px]">
                  <span className="px-2 py-0.5 bg-purple-100 text-purple-700 rounded-lg">{currentSubject || subject}</span>
                  <span className="px-2 py-0.5 bg-blue-100 text-blue-700 rounded-lg">Khối {currentGrade || grade}</span>
                  <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded-lg">{matrixDuration || 90} phút</span>
                  <span className="px-2 py-0.5 bg-amber-100 text-amber-700 rounded-lg">{examType || 'GDPT 2018'}</span>
                </div>
              </div>
              <div className="text-xs text-slate-600 font-medium flex items-center gap-1.5 flex-wrap">
                <Layers className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                <span><b>Ma trận cấu trúc đề:</b> {matrixSummary}</span>
              </div>
            </div>

            {/* Chế độ tạo đề AI */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">Chế độ tạo đề AI:</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'new', label: 'Tạo mới 100%', desc: 'AI tự sinh câu hỏi' },
                  { id: 'from_file', label: 'Dựa trên tài liệu', desc: 'Đính kèm đề cương/bài' },
                  { id: 'digitize', label: 'Số hóa đề có sẵn', desc: 'Chuyển văn bản thành JSON' },
                  { id: 'matrix_preset', label: 'Theo ma trận', desc: 'Chuẩn kỳ thi GDPT' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setGenMode(m.id as any)}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      genMode === m.id
                        ? 'border-purple-600 bg-purple-50 text-purple-900 shadow-sm font-bold ring-2 ring-purple-400/20'
                        : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="text-xs font-bold">{m.label}</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">{m.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Source document / Text file input if from_file or digitize */}
            {(genMode === 'from_file' || genMode === 'digitize') && (
              <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-2xl space-y-2 animate-in fade-in">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-extrabold text-amber-900 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-amber-600" />
                    <span>Nội dung tài liệu nguồn / Đề thi cần số hóa:</span>
                  </label>
                  <label className="cursor-pointer text-[11px] font-bold text-purple-600 hover:text-purple-700 bg-white px-2 py-1 rounded-lg border border-purple-200 shadow-xs">
                    📁 Tải tệp (.txt, .md, .doc)
                    <input
                      type="file"
                      accept=".txt,.md,.json,.csv,.doc,.docx"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>
                <textarea
                  value={sourceText}
                  onChange={(e) => setSourceText(e.target.value)}
                  rows={4}
                  placeholder="Dán nội dung tài liệu học tập, dàn ý bài học hoặc toàn bộ văn bản đề thi thô vào đây..."
                  className="w-full p-2.5 bg-white border border-amber-200/90 rounded-xl text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            )}

            {/* Focused Topic/Detail Input (Optional) */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700">
                  Chi tiết yêu cầu / Chủ đề bài học
                </label>
                <span className="text-[11px] text-slate-400 italic">Không bắt buộc</span>
              </div>
              <textarea
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                rows={2}
                placeholder="Để trống để AI tự động chọn chủ đề theo chuẩn GDPT 2018; hoặc nhập ví dụ: 'Chương 1 Đạo hàm, có 2 bài toán tối ưu kinh tế'..."
                className="w-full p-3 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            {/* Reading passage toggle & Advanced toggle */}
            <div className="flex items-center justify-between flex-wrap gap-2 pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-purple-900 bg-purple-50/60 hover:bg-purple-50 px-3 py-2 rounded-xl border border-purple-200/70 transition">
                <input
                  type="checkbox"
                  checked={includePassage}
                  onChange={(e) => setIncludePassage(e.target.checked)}
                  className="rounded text-purple-600"
                />
                <span>📖 Sinh kèm Ngữ liệu đọc hiểu / Tình huống dùng chung</span>
              </label>

              <button
                type="button"
                onClick={() => setShowAdvancedMatrix(!showAdvancedMatrix)}
                className="flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-800 transition cursor-pointer"
              >
                <span>{showAdvancedMatrix ? 'Thu gọn tùy chỉnh ma trận' : 'Tùy chỉnh thêm môn, khối & ma trận'}</span>
                {showAdvancedMatrix ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            </div>

            {/* Collapsible Advanced Matrix / Overrides */}
            {showAdvancedMatrix && (
              <div className="p-3 bg-white rounded-2xl border border-slate-200 space-y-3 pt-3 animate-in fade-in">
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Môn học</label>
                    <input
                      type="text"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Khối lớp</label>
                    <input
                      type="text"
                      value={grade}
                      onChange={(e) => setGrade(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Số câu (nếu khác ma trận)</label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={count}
                      onChange={(e) => setCount(parseInt(e.target.value, 10) || 5)}
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800"
                    />
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <label className="block text-[11px] font-extrabold text-slate-700">
                    Các dạng câu hỏi yêu cầu sinh:
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs font-bold text-slate-700">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeMultiple}
                        onChange={(e) => setIncludeMultiple(e.target.checked)}
                        className="rounded text-purple-600"
                      />
                      <span>Trắc nghiệm 4 lựa chọn</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeTF}
                        onChange={(e) => setIncludeTF(e.target.checked)}
                        className="rounded text-purple-600"
                      />
                      <span>Đúng / Sai 4 ý</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeShort}
                        onChange={(e) => setIncludeShort(e.target.checked)}
                        className="rounded text-purple-600"
                      />
                      <span>Trả lời ngắn / điền số</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeEssay}
                        onChange={(e) => setIncludeEssay(e.target.checked)}
                        className="rounded text-purple-600"
                      />
                      <span>Tự luận kèm Rubric</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeMatching}
                        onChange={(e) => setIncludeMatching(e.target.checked)}
                        className="rounded text-purple-600"
                      />
                      <span>Nối cặp Cột A - B</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeCloze}
                        onChange={(e) => setIncludeCloze(e.target.checked)}
                        className="rounded text-purple-600"
                      />
                      <span>Điền khuyết vị trí [1],[2]</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeOrdering}
                        onChange={(e) => setIncludeOrdering(e.target.checked)}
                        className="rounded text-purple-600"
                      />
                      <span>Sắp xếp thứ tự</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeMultiSelect}
                        onChange={(e) => setIncludeMultiSelect(e.target.checked)}
                        className="rounded text-purple-600"
                      />
                      <span>Nhiều đáp án đúng</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeGrouping}
                        onChange={(e) => setIncludeGrouping(e.target.checked)}
                        className="rounded text-purple-600"
                      />
                      <span>Phân loại vào nhóm</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeErrorIdentification}
                        onChange={(e) => setIncludeErrorIdentification(e.target.checked)}
                        className="rounded text-purple-600"
                      />
                      <span>Tìm lỗi sai và sửa lại</span>
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Step 2 */}
          <div className="space-y-3">
            {/* Tùy chọn A: Tạo trực tiếp qua API Gemini */}
            <div className="p-4 bg-linear-to-r from-purple-50 via-indigo-50 to-blue-50 rounded-2xl border-2 border-purple-300 shadow-xs space-y-3">
              <div className="font-extrabold text-xs text-purple-800 uppercase tracking-wider flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-linear-to-br from-purple-600 to-indigo-600 text-white flex items-center justify-center text-[10px] font-black">
                    ⚡
                  </span>
                  Cách 1: Tạo đề trực tiếp bằng AI Gemini (Khuyên dùng)
                </span>
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-purple-600 text-white shadow-xs animate-pulse">
                  TỰ ĐỘNG 100%
                </span>
              </div>

              <p className="text-xs text-slate-700 leading-relaxed font-medium">
                Hệ thống sẽ kết nối trực tiếp với API Google Gemini để sinh đề thi hoàn chỉnh và tự động điền kết quả vào bên dưới chỉ với 1 cú nhấp chuột!
              </p>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleGenerateDirectly}
                  disabled={isCallingApi}
                  className="px-5 py-2.5 bg-linear-to-r from-purple-600 via-indigo-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white font-black text-xs rounded-xl shadow-md transition-all flex items-center gap-2 active:scale-95 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isCallingApi ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Đang kết nối Gemini AI &amp; Sinh đề thi...</span>
                    </>
                  ) : (
                    <>
                      <Zap className="w-4 h-4 text-amber-300" />
                      <span>Tạo đề trực tiếp ngay bây giờ</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setShowApiKeyInput(!showApiKeyInput)}
                  className="px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-bold text-xs rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
                  title="Cấu hình Google Gemini API Key riêng"
                >
                  <Key className="w-3.5 h-3.5 text-amber-500" />
                  <span>Cấu hình API Key</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showApiKeyInput ? 'rotate-180' : ''}`} />
                </button>
              </div>

              {/* Hộp thoại cấu hình API Key */}
              {showApiKeyInput && (
                <div className="p-3 bg-white rounded-xl border border-purple-200 space-y-2 animate-in fade-in duration-150">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                      <Key className="w-3.5 h-3.5 text-amber-500" />
                      Gemini API Key cá nhân (Tùy chọn):
                    </label>
                    <a
                      href="https://aistudio.google.com/app/apikey"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[10px] text-blue-600 hover:underline flex items-center gap-1 font-bold"
                    >
                      Lấy API key miễn phí tại Google AI Studio <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <input
                    type="password"
                    value={geminiApiKey}
                    onChange={(e) => setGeminiApiKey(e.target.value)}
                    placeholder="Dán API Key (AIzaSy...) hoặc để trống để dùng tài khoản mặc định"
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono text-slate-800 focus:outline-hidden focus:border-purple-500"
                  />
                  <p className="text-[10px] text-slate-400">
                    Khóa API được lưu cục bộ trên trình duyệt của bạn và bảo mật tuyệt đối, không chia sẻ cho bên thứ ba.
                  </p>
                </div>
              )}
            </div>

            {/* Tùy chọn B: Sao chép Prompt sang Gemini Web / NotebookLM */}
            <div className="p-4 bg-slate-50/80 rounded-2xl border border-slate-200 space-y-2.5">
              <div className="font-extrabold text-xs text-slate-700 uppercase tracking-wider flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-slate-600 text-white flex items-center justify-center text-[10px]">
                    2
                  </span>
                  Cách 2: Mở Gemini Web / NotebookLM &amp; Sao chép Prompt
                </span>
                <span className="text-[10px] font-bold text-slate-500">Thủ công</span>
              </div>
              <p className="text-xs text-slate-600">
                Nếu bạn muốn trò chuyện tự do bằng tài khoản Google cá nhân trên web Gemini hoặc NotebookLM, hãy nhấn <b>Sao chép Prompt</b> rồi dán vào.
              </p>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleCopyPrompt}
                  className="px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Sao chép Prompt cho Gemini</span>
                </button>
                <button
                  type="button"
                  onClick={openGeminiNotebook}
                  className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-bold text-xs rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-purple-600" />
                  <span>Mở Gemini Web</span>
                </button>
                <button
                  type="button"
                  onClick={openNotebookLM}
                  className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-bold text-xs rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Mở NotebookLM</span>
                </button>
              </div>
            </div>
          </div>

          {/* Step 3 */}
          <div className="p-4 bg-emerald-50/50 rounded-2xl border border-emerald-100 space-y-2">
            <div className="font-extrabold text-xs text-emerald-800 uppercase tracking-wider flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px]">
                3
              </span>
              Dán kết quả JSON từ Gemini vào đây
            </div>
            <textarea
              rows={5}
              value={jsonInput}
              onChange={(e) => setJsonInput(e.target.value)}
              placeholder="Dán toàn bộ kết quả mà Gemini trả về vào đây (chấp nhận cả khối ```json [ ... ]``` hoặc [ ... ] hoặc { passage, questions })..."
              className="w-full p-3 bg-white border border-slate-200 rounded-xl font-mono text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3 flex-wrap">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer"
          >
            Đóng
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleImportJson(false)}
              className="px-4 py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold rounded-xl border border-emerald-200 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4 text-emerald-600" />
              <span>Nạp câu hỏi vào đề</span>
            </button>
            <button
              type="button"
              onClick={() => handleImportJson(true)}
              className="px-5 py-2.5 bg-purple-600 hover:bg-purple-700 text-white text-xs font-black rounded-xl shadow-md transition-all active:scale-95 flex items-center gap-2 cursor-pointer"
              title="Làm sạch JSON và đưa thẳng vào Trình Soạn Mã JSON của đề thi"
            >
              <Code className="w-4 h-4" />
              <span>Đưa vào Viết mã JSON &amp; Áp dụng</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
