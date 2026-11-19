import React, { useState, useEffect, useRef } from 'react';
import {
  Code,
  Check,
  RefreshCw,
  Copy,
  Upload,
  AlertCircle,
  Sparkles,
  Maximize2,
  Minimize2,
  BookOpen,
  Plus,
  HelpCircle,
  FileText,
  Layers,
  CheckCircle2,
  X,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Table as TableIcon,
  Wand2,
} from 'lucide-react';
import {
  robustJsonParse,
  cleanJsonString,
  buildGenerateExamPrompt,
  copyTextToClipboard,
  openGeminiNotebook,
} from '../services/aiService';
import {
  EXAM_QUESTION_SNIPPETS,
  EXAM_ATTRIBUTE_DOCS,
  FULL_EXAM_TEMPLATE,
  analyzeJsonCode,
  insertQuestionSnippet,
  type SnippetDefinition,
} from '../services/examJsonGuide';
import type { Question, ExamStructure, PassageContext, EduCategoriesConfig } from '../types';
import {
  parseExamAny,
  getEngineAdapter,
  detectEngineVersion,
  ENGINE_VERSION_1_10_23_2329,
  DEFAULT_SUBJECT_CODE_MAP,
  DEFAULT_EXAM_TYPE_CODE_MAP,
} from '../engines';

interface JsonCodeEditorProps {
  quizTitle: string;
  grade?: string;
  subject?: string;
  examType?: string;
  author?: string;
  school?: string;
  academicYear?: string;
  description?: string;
  proctoring?: any;
  collaborators?: string[];
  matrixDuration?: number;
  fullDuration?: number;
  structure?: ExamStructure;
  structPoints?: any;
  passages?: PassageContext[];
  questions: Question[];
  categories?: EduCategoriesConfig;
  onApplyJson?: (payload: {
    quizTitle?: string;
    grade?: string;
    subject?: string;
    examType?: string;
    author?: string;
    school?: string;
    academicYear?: string;
    description?: string;
    proctoring?: any;
    collaborators?: string[];
    matrixDuration?: number;
    fullDuration?: number;
    structure?: ExamStructure;
    passages?: PassageContext[];
    questions: Question[];
  }) => void;
  onSaveQuestions?: (questions: Question[]) => void;
  onClose?: () => void;
  onToast?: (msg: string, isError?: boolean) => void;
}

export const JsonCodeEditor: React.FC<JsonCodeEditorProps> = ({
  quizTitle,
  grade = 'Lớp 12',
  subject = 'Toán học',
  examType = 'Kiểm tra định kỳ (1 tiết / Giữa kỳ)',
  author = 'Giáo viên',
  school = 'Trường THPT Chuyên',
  academicYear = '2026 - 2027',
  description = '',
  proctoring,
  collaborators = [],
  matrixDuration = 45,
  fullDuration = 90,
  structure = {} as any,
  structPoints,
  passages = [],
  questions = [],
  categories,
  onApplyJson,
  onSaveQuestions,
  onClose,
  onToast = (msg, isErr) => console.log(msg, isErr),
}) => {
  // Navigation tabs: 'editor' | 'guide'
  const [activeTab, setActiveTab] = useState<'editor' | 'guide'>('editor');

  const [jsonText, setJsonText] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [selectedSnippetType, setSelectedSnippetType] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // AI Prompt Modal
  const [isAiPromptModalOpen, setIsAiPromptModalOpen] = useState(false);
  const [aiTopic, setAiTopic] = useState('');

  // Refs for synchronized scrolling
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);

  // Sync from props on initial load
  const generateCurrentJson = (ver = ENGINE_VERSION_1_10_23_2329) => {
    const adapter = getEngineAdapter(ver);
    const mockRecord: any = {
      title: quizTitle,
      grade,
      subject,
      examType,
      author,
      school,
      year: academicYear,
      description,
      proctoring,
      collaborators,
      matrixDuration,
      fullDuration,
      examStructure: structure,
      passages,
      questions,
    };
    return adapter.serialize(mockRecord, categories);
  };

  useEffect(() => {
    setJsonText(generateCurrentJson());
  }, []);

  // Real-time syntax and semantic analysis
  const analysis = analyzeJsonCode(jsonText);

  // Synchronize scroll between textarea and line number gutter
  const handleScroll = () => {
    if (textareaRef.current && gutterRef.current) {
      gutterRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  // Support Tab key indentation inside textarea
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const textarea = textareaRef.current;
      if (!textarea) return;

      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const value = textarea.value;

      // Insert 2 spaces
      const newValue = value.substring(0, start) + '  ' + value.substring(end);
      setJsonText(newValue);

      // Restore cursor position after state update
      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = textareaRef.current.selectionEnd = start + 2;
        }
      }, 0);
    }
  };

  // Format and clean JSON
  const handleFormat = () => {
    try {
      const parsed = robustJsonParse(jsonText);
      setJsonText(JSON.stringify(parsed, null, 2));
      onToast('Đã định dạng và làm sạch mã JSON chuẩn xác.');
    } catch (e: any) {
      onToast('Không thể tự động format do lỗi cú pháp: ' + e.message, true);
    }
  };

  // Reset from visual form
  const handleResetFromVisual = () => {
    setJsonText(generateCurrentJson());
    onToast('Đã đồng bộ lại mã JSON từ giao diện soạn thảo.');
  };

  // Smart Insert Snippet
  const handleInsertSnippet = (snippet: Partial<Question>, title: string) => {
    const updated = insertQuestionSnippet(jsonText, snippet);
    setJsonText(updated);
    setActiveTab('editor');
    onToast(`Đã chèn mẫu câu hỏi "${title}" vào mã JSON.`);
  };

  // Initialize new full exam template
  const handleInitNewExam = () => {
    if (window.confirm('Khởi tạo mẫu đề mới sẽ thay thế nội dung JSON hiện tại trong khung soạn thảo. Bạn có chắc chắn muốn tiếp tục?')) {
      const template = {
        title: quizTitle || FULL_EXAM_TEMPLATE.title,
        grade: grade || FULL_EXAM_TEMPLATE.grade,
        subject: subject || FULL_EXAM_TEMPLATE.subject,
        examType: examType || FULL_EXAM_TEMPLATE.examType,
        matrixDuration: matrixDuration || FULL_EXAM_TEMPLATE.matrixDuration,
        fullDuration: fullDuration || FULL_EXAM_TEMPLATE.fullDuration,
        author: author || 'Giáo viên',
        passages: FULL_EXAM_TEMPLATE.passages,
        questions: FULL_EXAM_TEMPLATE.questions,
      };
      setJsonText(JSON.stringify(template, null, 2));
      setActiveTab('editor');
      onToast('Đã nạp khung đề thi chuẩn GDPT 2018 mẫu.');
    }
  };

  // Apply to exam
  const detectedVersion = detectEngineVersion(jsonText);

  // Chuyển đổi mã JSON qua lại giữa các phiên bản Engine
  const handleConvertToVersion = (targetVersion: string) => {
    // Quy tắc: Chỉ cho chuyển từ cũ thành mới, không cho chuyển từ mới thành cũ
    if (detectedVersion === ENGINE_VERSION_1_10_23_2329 && targetVersion !== ENGINE_VERSION_1_10_23_2329) {
      onToast('Hệ thống chỉ cho phép chuyển từ cũ sang mới, không cho phép hạ cấp từ mới về cũ.', true);
      return;
    }
    try {
      const { record } = parseExamAny(jsonText, categories);

      // BẢO TOÀN TOÀN DIỆN THUỘC TÍNH: Giữ lại tất cả thuộc tính hiện tại nếu trong JSON cũ chưa có hoặc bị thiếu
      if (!record.school && school) record.school = school;
      if ((!record.author || record.author === 'Giáo viên') && author) record.author = author;
      if (!record.year && academicYear) record.year = academicYear;
      if (!record.title && quizTitle) record.title = quizTitle;
      if (!record.grade && grade) record.grade = grade;
      if (!record.subject && subject) record.subject = subject;
      if (!record.examType && examType) record.examType = examType;
      if (!record.matrixDuration && matrixDuration) record.matrixDuration = matrixDuration;
      if (!record.fullDuration && fullDuration) record.fullDuration = fullDuration;
      if (!record.examStructure && structure) record.examStructure = structure;
      if ((!record.passages || record.passages.length === 0) && passages && passages.length > 0) record.passages = passages;
      if (!record.proctoring && proctoring) record.proctoring = proctoring;
      if (!record.description && description) record.description = description;

      const adapter = getEngineAdapter(targetVersion);
      const converted = adapter.serialize(record, categories);
      setJsonText(converted);
      onToast(`Đã nâng cấp mã JSON sang phiên bản mới [${targetVersion}] và bảo toàn toàn bộ thuộc tính đề thi.`);
    } catch (e: any) {
      onToast('Không thể chuyển đổi do lỗi cú pháp: ' + e.message, true);
    }
  };

  // Áp dụng JSON vào đề thi (sử dụng smart parser hỗ trợ đa engine và kiểm tra đối xứng)
  const handleApply = () => {
    try {
      const { record, engineVersion, parity } = parseExamAny(jsonText, categories);

      // BẢO TOÀN THUỘC TÍNH KHI ÁP DỤNG
      if (!record.school && school) record.school = school;
      if ((!record.author || record.author === 'Giáo viên') && author) record.author = author;
      if (!record.year && academicYear) record.year = academicYear;
      if (!record.title && quizTitle) record.title = quizTitle;
      if (!record.grade && grade) record.grade = grade;
      if (!record.subject && subject) record.subject = subject;
      if (!record.examType && examType) record.examType = examType;
      if (!record.matrixDuration && matrixDuration) record.matrixDuration = matrixDuration;
      if (!record.fullDuration && fullDuration) record.fullDuration = fullDuration;
      if (!record.examStructure && structure) record.examStructure = structure;
      if ((!record.passages || record.passages.length === 0) && passages && passages.length > 0) record.passages = passages;
      if (!record.proctoring && proctoring) record.proctoring = proctoring;
      if (!record.description && description) record.description = description;

      // Định dạng lại nội dung khung soạn thảo theo đúng Engine
      try {
        const adapter = getEngineAdapter(engineVersion);
        setJsonText(adapter.serialize(record, categories));
      } catch (_) {}

      // Cảnh báo nếu có điểm chưa đối xứng với trình đọc đề
      if (!parity.isFullySupported) {
        const errors = parity.unsupportedFeatures.filter((f) => f.severity === 'error');
        if (errors.length > 0) {
          onToast(`Cảnh báo đối xứng: Có ${errors.length} điểm cần lưu ý với trình đọc đề!`, true);
        }
      }

      if (onApplyJson) {
        onApplyJson({
          quizTitle: record.title || quizTitle,
          grade: record.grade || grade,
          subject: record.subject || subject,
          examType: record.examType || examType,
          author: record.author || author,
          school: record.school || school,
          academicYear: record.year || academicYear,
          description: record.description || description,
          proctoring: record.proctoring || proctoring,
          collaborators: (record.collaborators && record.collaborators.length > 0) ? record.collaborators : collaborators,
          matrixDuration: record.matrixDuration || matrixDuration,
          fullDuration: record.fullDuration || fullDuration,
          structure: record.examStructure || structure,
          passages: (record.passages && record.passages.length > 0) ? record.passages : passages,
          questions: (record.questions && record.questions.length > 0) ? record.questions : questions,
        });
      }

      if (onSaveQuestions) {
        onSaveQuestions(record.questions || []);
      }

      onToast(`Áp dụng thành công [${engineVersion}] với ${(record.questions || []).length} câu hỏi vào đề thi!`);

      if (onClose) {
        onClose();
      }
    } catch (e: any) {
      onToast('Lỗi áp dụng JSON: ' + e.message, true);
    }
  };

  const handleCopy = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(jsonText).then(() => {
        onToast('Đã sao chép toàn bộ mã JSON vào bộ nhớ tạm.');
      });
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        const parsed = robustJsonParse(content);
        setJsonText(JSON.stringify(parsed, null, 2));
        onToast(`Đã nạp tệp "${file.name}" vào trình soạn JSON.`);
      } catch (err: any) {
        onToast('Tệp không đúng định dạng JSON: ' + err.message, true);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleGeneratePromptAndOpenGemini = async () => {
    if (!aiTopic.trim()) {
      onToast('Vui lòng nhập chi tiết yêu cầu đề thi.', true);
      return;
    }

    const promptText = buildGenerateExamPrompt({
      topic: aiTopic,
      title: quizTitle,
      subject,
      grade,
      duration: matrixDuration,
      examType,
      structureCounts: structure?.counts,
      structPoints,
    });

    const success = await copyTextToClipboard(promptText);
    if (success) {
      onToast('Đã sao chép Prompt kèm hướng dẫn thuộc tính chi tiết! Hãy dán vào Gemini.');
      openGeminiNotebook();
      setIsAiPromptModalOpen(false);
    } else {
      onToast('Không thể tự động sao chép. Vui lòng thử lại.', true);
    }
  };

  // Filter snippets in guide tab
  const filteredSnippets = EXAM_QUESTION_SNIPPETS.filter((s) => {
    if (selectedSnippetType !== 'all' && s.type !== selectedSnippetType) return false;
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      return (
        s.title.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.type.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div
      className={`bg-white rounded-xl border border-slate-200/80 shadow-2xs transition-all ${
        isFullscreen
          ? 'fixed top-[58px] inset-x-4 bottom-4 z-40 overflow-hidden flex flex-col shadow-2xl p-6 bg-slate-50'
          : 'p-4 sm:p-5 space-y-4'
      }`}
    >
      {/* Header Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 border border-blue-100">
            <Code className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-extrabold text-slate-900 text-sm">Trình Viết Mã JSON Đề Thi</h3>
              {analysis.isValid ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <CheckCircle2 className="w-3 h-3" />
                  JSON hợp lệ
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                  <AlertCircle className="w-3 h-3" />
                  Dòng {analysis.errorLine} có lỗi
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 font-medium">
              Soạn thảo trực tiếp, kiểm tra lỗi thời gian thực, hỗ trợ 10 dạng câu hỏi chuẩn GDPT 2018
            </p>
          </div>
        </div>

        {/* Tab Switcher & Quick Actions */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200/80 mr-1">
            <button
              type="button"
              onClick={() => setActiveTab('editor')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'editor'
                  ? 'bg-white text-blue-600 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Code className="w-3.5 h-3.5" />
              <span>Trình soạn code</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('guide')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'guide'
                  ? 'bg-white text-blue-600 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Cẩm nang &amp; Mẫu câu</span>
            </button>
          </div>

          {/* Quick AI Prompt button */}
          <button
            type="button"
            onClick={() => setIsAiPromptModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-700 font-bold text-xs rounded-xl border border-purple-200 transition-all cursor-pointer"
            title="Tạo Prompt AI hướng dẫn chi tiết từng thuộc tính để gửi cho Gemini"
          >
            <Sparkles className="w-3.5 h-3.5 text-purple-600" />
            <span className="hidden sm:inline">Prompt AI</span>
          </button>

          {/* Upload file button */}
          <label className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer transition-all border border-slate-200">
            <Upload className="w-3.5 h-3.5 text-blue-600" />
            <span className="hidden sm:inline">Nạp tệp</span>
            <input type="file" accept=".json" onChange={handleFileUpload} className="hidden" />
          </label>

          {/* Format button */}
          <button
            type="button"
            onClick={handleFormat}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer transition-all border border-slate-200"
            title="Làm sạch và tự động định dạng mã JSON"
          >
            <Wand2 className="w-3.5 h-3.5 text-amber-600" />
            <span>Format</span>
          </button>

          {/* Reset button */}
          <button
            type="button"
            onClick={handleResetFromVisual}
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer transition-all border border-slate-200"
            title="Đồng bộ lại từ form giao diện"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>

          {/* Copy button */}
          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer transition-all border border-slate-200"
            title="Sao chép toàn bộ mã JSON"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>

          {/* Fullscreen toggle */}
          <button
            type="button"
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer transition-all border border-slate-200"
            title={isFullscreen ? 'Thu nhỏ cửa sổ' : 'Phóng to toàn màn hình'}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>

          {/* Apply button */}
          <button
            type="button"
            onClick={handleApply}
            className="flex items-center gap-1.5 px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl shadow-xs shadow-emerald-500/20 cursor-pointer transition-all ml-1"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Áp dụng vào đề</span>
          </button>

          {/* Close button if provided */}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-500 hover:text-rose-600 cursor-pointer transition-all border border-slate-200 ml-1"
              title="Đóng trình soạn JSON"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: CODE EDITOR */}
      {activeTab === 'editor' && (
        <div className={`space-y-3 ${isFullscreen ? 'flex-1 flex flex-col overflow-hidden' : ''}`}>
          {/* Quick Snippet Inserter Pills Bar */}
          {/* Engine Version & Quick Code Cheat Sheet Bar */}
          <div className="p-2 bg-slate-50 border border-slate-200/90 rounded-2xl space-y-1.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-slate-500">Engine đọc/tạo:</span>
                <span className={`px-2 py-0.5 rounded-lg font-mono text-[11px] font-black border ${
                  detectedVersion === ENGINE_VERSION_1_10_23_2329
                    ? 'bg-purple-50 text-purple-700 border-purple-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}>
                  {detectedVersion} {detectedVersion === ENGINE_VERSION_1_10_23_2329 ? '⚡ (Siêu gọn)' : '(Gốc)'}
                </span>

                {detectedVersion !== ENGINE_VERSION_1_10_23_2329 && (
                  <button
                    type="button"
                    onClick={() => handleConvertToVersion(ENGINE_VERSION_1_10_23_2329)}
                    className="px-2 py-0.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-extrabold text-[10px] rounded-lg shadow-2xs transition-all cursor-pointer flex items-center gap-1"
                    title="Nâng cấp mã JSON sang chuẩn mới e:1.10.23.2329"
                  >
                    <Sparkles className="w-3 h-3 text-amber-300" />
                    <span>Nâng cấp sang {ENGINE_VERSION_1_10_23_2329}</span>
                  </button>
                )}
              </div>

              {/* Parity Assurance Tag */}
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200">
                <CheckCircle2 className="w-3 h-3" />
                <span>Đọc đề toàn vẹn 100%</span>
              </div>
            </div>

            {/* Quick Code Cheat Sheet: Mã Môn & Loại Kiểm Tra */}
            <div className="flex items-center gap-1 overflow-x-auto text-[10px] font-mono pt-1 border-t border-slate-200/60">
              <span className="font-sans font-bold text-slate-400 shrink-0 text-[10px]">Mã môn (sub):</span>
              {['toan', 'ly', 'hoa', 'sinh', 'tin', 'anh', 'van', 'su', 'dia', 'gdcd', 'cn', 'khtn'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(c);
                    onToast(`Đã sao chép mã môn "${c}".`);
                  }}
                  className="px-1.5 py-0.5 bg-white hover:bg-blue-50 hover:text-blue-600 hover:border-blue-300 border border-slate-200 rounded text-slate-700 font-bold shrink-0 cursor-pointer transition-all"
                  title={`Mã môn: ${c} (Click để copy)`}
                >
                  {c}
                </button>
              ))}
              <span className="font-sans font-bold text-slate-400 shrink-0 text-[10px] ml-2">Mã loại (type):</span>
              {['tx', '15m', 'gk', 'ck', 'ontap', 'thithu'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(c);
                    onToast(`Đã sao chép mã loại kiểm tra "${c}".`);
                  }}
                  className="px-1.5 py-0.5 bg-white hover:bg-purple-50 hover:text-purple-600 hover:border-purple-300 border border-slate-200 rounded text-slate-700 font-bold shrink-0 cursor-pointer transition-all"
                  title={`Mã loại: ${c} (Click để copy)`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
            <span className="text-[11px] font-bold text-slate-500 shrink-0 flex items-center gap-1">
              <Plus className="w-3 h-3 text-blue-600" />
              Chèn nhanh câu hỏi:
            </span>
            {EXAM_QUESTION_SNIPPETS.map((snippet) => (
              <button
                key={snippet.type}
                type="button"
                onClick={() => handleInsertSnippet(snippet.sampleQuestion as Question, snippet.title)}
                className="shrink-0 px-2.5 py-1 bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-700 font-bold rounded-lg border border-slate-200/80 transition-all text-[11px] cursor-pointer"
                title={`Chèn mẫu câu ${snippet.title}`}
              >
                + {snippet.title.split('(')[0].trim()}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setActiveTab('guide')}
              className="shrink-0 px-2 py-1 text-blue-600 hover:underline font-bold text-[11px] cursor-pointer"
            >
              Xem cẩm nang &rarr;
            </button>
          </div>

          {/* Syntax Error Alert Banner */}
          {!analysis.isValid && (
            <div className="p-3.5 bg-rose-50/90 border border-rose-200 rounded-2xl flex items-start justify-between gap-3 text-rose-800 text-xs">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-extrabold flex items-center gap-2">
                    <span>Lỗi cú pháp tại Dòng {analysis.errorLine}, Cột {analysis.errorColumn}:</span>
                    <span className="font-mono text-[11px] bg-rose-100 text-rose-900 px-2 py-0.5 rounded-md">
                      {analysis.errorMessage}
                    </span>
                  </div>
                  {analysis.errorSnippet && (
                    <div className="font-mono text-[11px] bg-white/80 p-1.5 rounded-lg border border-rose-200 text-slate-800 overflow-x-auto">
                      &gt; {analysis.errorSnippet}
                    </div>
                  )}
                  {analysis.errorSuggestion && (
                    <p className="text-[11px] text-rose-700 font-medium leading-relaxed">
                      💡 <b>Gợi ý khắc phục:</b> {analysis.errorSuggestion}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={handleFormat}
                className="shrink-0 px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-[11px] shadow-xs transition-all cursor-pointer"
              >
                Tự động sửa lỗi
              </button>
            </div>
          )}

          {/* Success / Stats Summary Banner */}
          {analysis.isValid && (
            <div className="p-2.5 bg-slate-50 border border-slate-200/80 rounded-2xl flex items-center justify-between gap-3 text-xs flex-wrap">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="text-emerald-700 font-extrabold flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {analysis.questionCount} câu hỏi
                </span>
                <span className="text-slate-300">|</span>
                <span className="text-slate-600 font-medium">
                  Tổng điểm: <b className="text-slate-900">{analysis.totalPoints}</b> điểm
                </span>
                {analysis.passageCount && analysis.passageCount > 0 ? (
                  <>
                    <span className="text-slate-300">|</span>
                    <span className="text-indigo-600 font-medium">
                      Ngữ liệu đọc hiểu: <b>{analysis.passageCount}</b> bài
                    </span>
                  </>
                ) : null}
              </div>

              {/* Breakdown pills */}
              <div className="flex items-center gap-1.5 flex-wrap text-[10px] font-bold text-slate-600">
                {analysis.typeBreakdown &&
                  Object.entries(analysis.typeBreakdown).map(([t, count]) => (
                    <span key={t} className="px-2 py-0.5 bg-white border border-slate-200 rounded-md">
                      {t}: {count}
                    </span>
                  ))}
                <span className="text-slate-400 font-mono text-[10px] ml-1">
                  {analysis.lineCount} dòng • {analysis.charCount} ký tự
                </span>
              </div>
            </div>
          )}

          {/* High-Contrast Light-Themed Code Editor Area with Line Numbers */}
          <div
            className={`relative rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs focus-within:ring-2 focus-within:ring-blue-500/20 focus-within:border-blue-400 transition-all ${
              isFullscreen ? 'flex-1 flex flex-col' : ''
            }`}
          >
            <div className={`flex items-stretch ${isFullscreen ? 'flex-1' : 'min-h-[460px] max-h-[640px]'}`}>
              {/* Synchronized Line Numbers Gutter */}
              <div
                ref={gutterRef}
                className="w-12 sm:w-14 bg-slate-50 border-r border-slate-200 text-slate-400 font-mono text-[12px] leading-6 py-3 px-2 text-right select-none overflow-hidden shrink-0"
                style={{ height: isFullscreen ? '100%' : '520px' }}
              >
                {Array.from({ length: Math.max(1, analysis.lineCount) }).map((_, idx) => {
                  const lineNum = idx + 1;
                  const isErrorLine = !analysis.isValid && analysis.errorLine === lineNum;
                  return (
                    <div
                      key={lineNum}
                      className={`${
                        isErrorLine
                          ? 'bg-rose-100 text-rose-600 font-bold rounded px-1 -mr-1'
                          : 'hover:text-slate-600'
                      }`}
                      title={isErrorLine ? `Lỗi tại dòng ${lineNum}` : undefined}
                    >
                      {lineNum}
                    </div>
                  );
                })}
              </div>

              {/* Code Textarea */}
              <textarea
                ref={textareaRef}
                value={jsonText}
                onChange={(e) => setJsonText(e.target.value)}
                onScroll={handleScroll}
                onKeyDown={handleKeyDown}
                spellCheck={false}
                placeholder="Dán hoặc viết mã JSON đề thi tại đây..."
                className={`flex-1 font-mono text-[12.5px] leading-6 p-3 bg-white text-slate-800 focus:outline-none resize-none selection:bg-blue-100 selection:text-blue-900 overflow-auto whitespace-pre ${
                  isFullscreen ? 'h-full' : 'h-[520px]'
                }`}
              />
            </div>
          </div>

          {/* Footer Shortcuts & Tips */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between text-[11px] text-slate-500 font-medium gap-2 pt-1">
            <div className="flex items-center gap-3 flex-wrap">
              <span>
                Phím <b>Tab</b>: Thụt lề 2 khoảng trắng
              </span>
              <span>•</span>
              <span>
                Công thức Toán: <b>$x^2$</b> (inline) hoặc <b>$$...$$</b>
              </span>
              <span>•</span>
              <span className="text-rose-600 font-extrabold bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
                ⚠ Cấm dùng ngoặc kép " trong câu hỏi/đáp án/giải thích (dùng nháy đơn '...' thay thế)
              </span>
            </div>
            <button
              type="button"
              onClick={handleApply}
              className="text-emerald-700 hover:text-emerald-800 font-bold flex items-center gap-1 self-start sm:self-auto cursor-pointer shrink-0"
            >
              <span>Áp dụng vào đề thi</span>
              <span>&rarr;</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: TEACHER GUIDE & CODE SNIPPETS (CẨM NANG & MẪU CÂU HỎI) */}
      {activeTab === 'guide' && (
        <div className={`space-y-6 ${isFullscreen ? 'flex-1 overflow-y-auto pr-2' : ''}`}>
          {/* Quick Intro Banner */}
          <div className="p-4 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <h4 className="font-black text-slate-900 text-sm flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-blue-600" />
                Cẩm Nang Cấu Trúc JSON Đề Thi Dành Cho Giáo Viên
              </h4>
              <p className="text-xs text-slate-600 font-medium leading-relaxed">
                Hướng dẫn chi tiết cú pháp, các dạng câu hỏi chuẩn GDPT 2018 và hỗ trợ chèn mẫu 1-chạm vào đề.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleInitNewExam}
                className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Tạo khung đề mới</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('editor')}
                className="px-3 py-2 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-xl border border-slate-200 transition cursor-pointer"
              >
                Quay lại soạn code
              </button>
            </div>
          </div>

          {/* 4 Golden Rules */}
          <div className="space-y-3">
            <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <span>⚡ 4 Quy Tắc Vàng Khi Tự Viết Mã JSON</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-1.5">
                <div className="font-extrabold text-rose-700 flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-rose-100 flex items-center justify-center text-[11px]">1</span>
                  Cấm ngoặc kép trong nội dung
                </div>
                <p className="text-slate-600 font-medium text-[11px] leading-relaxed">
                  <b>Tuyệt đối không dùng dấu ngoặc kép <code className="text-rose-600">"</code></b> trong câu hỏi, đáp án, phương án hoặc giải thích vì sẽ làm đóng chuỗi và lỗi code. Hãy dùng dấu nháy đơn <code className="text-emerald-700">'...'</code> hoặc <code className="text-emerald-700">«...»</code> để trích dẫn.
                </p>
              </div>

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-1.5">
                <div className="font-extrabold text-emerald-700 flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-100 flex items-center justify-center text-[11px]">2</span>
                  Dấu phẩy phân cách
                </div>
                <p className="text-slate-600 font-medium text-[11px] leading-relaxed">
                  Ngăn cách các trường bằng dấu phẩy <code className="bg-white px-1 py-0.5 rounded border border-slate-200">,</code>. <b>Tuyệt đối không</b> để dấu phẩy ở phần tử cuối cùng trước ngoặc đóng <code className="text-rose-600">{'}'}</code> hoặc <code className="text-rose-600">]</code>.
                </p>
              </div>

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-1.5">
                <div className="font-extrabold text-purple-700 flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-purple-100 flex items-center justify-center text-[11px]">3</span>
                  Công thức Toán KaTeX
                </div>
                <p className="text-slate-600 font-medium text-[11px] leading-relaxed">
                  Viết công thức trong cặp dấu <code className="bg-white px-1 py-0.5 rounded border border-slate-200">$...$</code> cho inline và <code className="bg-white px-1 py-0.5 rounded border border-slate-200">$$...$$</code> cho dòng riêng. Hệ thống tự động xử lý dấu gạch chéo ngược.
                </p>
              </div>

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-1.5">
                <div className="font-extrabold text-amber-700 flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-amber-100 flex items-center justify-center text-[11px]">4</span>
                  Điền số chuẩn GDPT
                </div>
                <p className="text-slate-600 font-medium text-[11px] leading-relaxed">
                  Ở dạng câu hỏi <code className="font-bold text-amber-800">short</code>, đáp án <code className="bg-white px-1 py-0.5 rounded border border-slate-200">"correct"</code> chỉ chứa số nguyên hoặc thập phân dùng dấu chấm (ví dụ <code className="text-emerald-700">"3.5"</code>, không kèm chữ hay đơn vị).
                </p>
              </div>
            </div>
          </div>

          {/* Snippets Catalog */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-blue-600" />
                <span>Thư Viện 10 Mẫu Câu Hỏi Chuẩn (Nhấn để chèn 1-chạm)</span>
              </h4>

              {/* Filter and Search */}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Tìm dạng câu hỏi..."
                  className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 w-44"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredSnippets.map((snippet) => (
                <div
                  key={snippet.type}
                  className="p-4 bg-slate-50/70 border border-slate-200 rounded-2xl space-y-3 hover:border-blue-300 transition-all flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-extrabold text-slate-900 text-xs flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0"></span>
                        <span>{snippet.title}</span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${snippet.badgeColor}`}
                      >
                        {snippet.badge}
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-600 font-medium leading-relaxed">
                      {snippet.description}
                    </p>

                    <div className="text-[10px] text-slate-500 font-semibold space-y-1">
                      <div>
                        <b>Trường bắt buộc:</b> {snippet.requiredFields.join(', ')}
                      </div>
                      <div>
                        <b>Điểm khuyến nghị:</b> {snippet.defaultPoints} điểm
                      </div>
                    </div>

                    {/* Code Snippet Box */}
                    <div className="relative">
                      <pre className="font-mono text-[10.5px] leading-relaxed p-3 bg-white border border-slate-200 rounded-xl text-slate-800 overflow-x-auto max-h-36">
                        {snippet.jsonString}
                      </pre>
                    </div>
                  </div>

                  {/* Actions for this snippet */}
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/80">
                    <button
                      type="button"
                      onClick={() => {
                        copyTextToClipboard(snippet.jsonString);
                        onToast(`Đã sao chép mẫu câu "${snippet.title}".`);
                      }}
                      className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 font-bold text-[11px] rounded-lg border border-slate-200 transition cursor-pointer flex items-center gap-1"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Sao chép mẫu</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleInsertSnippet(snippet.sampleQuestion as Question, snippet.title)}
                      className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-black text-[11px] rounded-lg shadow-xs transition cursor-pointer flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Chèn vào đề này</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Cheat Sheet Table */}
          <div className="space-y-3 pt-2">
            <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <TableIcon className="w-4 h-4 text-indigo-600" />
              <span>Bảng Tra Cứu Thuộc Tính JSON (Cheat Sheet)</span>
            </h4>
            <div className="overflow-x-auto border border-slate-200 rounded-2xl bg-white">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-extrabold text-[11px]">
                    <th className="py-2.5 px-3">Tên thuộc tính</th>
                    <th className="py-2.5 px-3">Kiểu dữ liệu</th>
                    <th className="py-2.5 px-3">Bắt buộc</th>
                    <th className="py-2.5 px-3">Áp dụng cho</th>
                    <th className="py-2.5 px-3">Mô tả &amp; Ý nghĩa</th>
                    <th className="py-2.5 px-3">Ví dụ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[11px] text-slate-700 font-medium">
                  {EXAM_ATTRIBUTE_DOCS.map((doc) => (
                    <tr key={doc.name} className="hover:bg-slate-50/70 transition">
                      <td className="py-2 px-3 font-mono font-bold text-blue-700">{doc.name}</td>
                      <td className="py-2 px-3 font-mono text-[10px] text-purple-700">{doc.type}</td>
                      <td className="py-2 px-3">
                        {doc.required ? (
                          <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 font-bold text-[10px]">
                            Bắt buộc
                          </span>
                        ) : (
                          <span className="text-slate-400 text-[10px]">Tùy chọn</span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-slate-600 font-semibold">{doc.appliesTo}</td>
                      <td className="py-2 px-3 text-slate-600">{doc.description}</td>
                      <td className="py-2 px-3 font-mono text-[10px] text-slate-500">{doc.example}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* QUICK AI PROMPT MODAL */}
      {isAiPromptModalOpen && (
        <div className="fixed inset-0 z-[10000] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-xl w-full shadow-2xl border border-slate-100 space-y-4 animate-in fade-in zoom-in-95 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 text-purple-700 font-black text-sm">
                <Sparkles className="w-5 h-5" />
                <span>Tạo Prompt AI Chuẩn GDPT 2018</span>
              </div>
              <button
                type="button"
                onClick={() => setIsAiPromptModalOpen(false)}
                className="p-1 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-slate-600 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Exam info badge */}
            <div className="p-3 bg-purple-50/70 border border-purple-200/80 rounded-2xl text-xs space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap font-bold text-slate-800">
                <span className="px-2 py-0.5 bg-purple-100 text-purple-700 rounded-lg">{subject || 'Toán học'}</span>
                <span className="px-2 py-0.5 bg-blue-100 text-blue-700 rounded-lg">Khối {grade || '12'}</span>
                <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded-lg">{matrixDuration || 90} phút</span>
                <span className="px-2 py-0.5 bg-amber-100 text-amber-700 rounded-lg">{examType || 'GDPT 2018'}</span>
              </div>
              <div className="text-[11px] text-slate-600 font-medium">
                <b>Đề:</b> {quizTitle || 'Chưa đặt tên'}
              </div>
            </div>

            <div className="space-y-1 flex-1">
              <label className="block text-xs font-bold text-slate-700">
                Chi tiết nội dung yêu cầu đề thi <span className="text-rose-500">*</span>
              </label>
              <textarea
                value={aiTopic}
                onChange={(e) => setAiTopic(e.target.value)}
                rows={3}
                placeholder="Ví dụ: Kiểm tra 1 tiết chương 1 Đạo hàm và ứng dụng khảo sát hàm số, bám sát sách Cánh Diều, có 2 bài toán tối ưu thực tế..."
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500 font-medium"
              />
            </div>

            <div className="p-3 bg-purple-50/60 rounded-xl border border-purple-200 text-[11px] text-slate-600 leading-relaxed space-y-1">
              <div>
                💡 <b>Tối ưu hóa:</b> Prompt tự động đính kèm hướng dẫn thuộc tính chi tiết cho 10 dạng câu hỏi. Gemini sẽ trả về trực tiếp mã JSON sạch để dán và nhấn <b>Áp dụng vào đề</b>.
              </div>
              <div className="text-rose-600 font-bold">
                🔒 Đã kèm quy tắc bắt buộc: Cấm dùng dấu ngoặc kép " bên trong nội dung câu hỏi, câu trả lời, đáp án và giải thích để tránh làm vỡ mã JSON.
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsAiPromptModalOpen(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleGeneratePromptAndOpenGemini}
                className="px-5 py-2 bg-purple-600 hover:bg-purple-700 text-white font-extrabold text-xs rounded-xl shadow-md transition flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Sao chép &amp; Mở Gemini</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
