import React, { useState } from 'react';
import {
  Sparkles,
  Activity,
  Send,
  Upload,
  BookOpen,
  Wand2,
  HelpCircle,
  X,
  Check,
  ChevronRight,
  Calculator,
  Compass,
  FileQuestion,
  Plus,
  Trash2,
  ExternalLink,
  Code2,
  Copy,
  Download,
  Terminal,
  FileText,
  Search,
  AlertCircle,
} from 'lucide-react';
import type { LearnContentBlock, AttachedExamConfig } from '../types';
import { LatexFigureRenderer } from './LatexFigureRenderer';
import { ExamPickerModal } from './ExamPickerModal';
import { fetchQuizById } from '../../admin/edu/services/firebaseService';

interface CopilotInspectorDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onInsertPlot: (code: string, caption: string) => void;
  onAiGenerate: (promptText: string) => void;
  isAiProcessing: boolean;
  onUploadFile: () => void;
  // Tính năng liên kết đề thi /exam
  attachedExams?: AttachedExamConfig[];
  onAddAttachedExam?: (exam: AttachedExamConfig) => void;
  onRemoveAttachedExam?: (index: number) => void;
  // Tính năng xem & chỉnh sửa code JSON toàn bộ bài học
  lessonJsonString?: string;
  onApplyLessonJson?: (newJson: string) => void;
}

const MATH_PRESETS = [
  { label: 'Hàm số bậc 3: y = 0.2x³ - x', code: 'y = 0.2x^3 - x', caption: 'Đồ thị hàm bậc ba y = 0.2x³ - x' },
  { label: 'Hàm số bậc 2 (Parabol): y = 0.5x² - 2', code: 'y = 0.5x^2 - 2', caption: 'Đồ thị Parabol y = 0.5x² - 2' },
  { label: 'Hàm lượng giác: y = sin(x)', code: 'y = sin(x)', caption: 'Đồ thị hàm số lượng giác y = sin(x)' },
  { label: 'Hàm lượng giác: y = cos(x)', code: 'y = cos(x)', caption: 'Đồ thị hàm số lượng giác y = cos(x)' },
  { label: 'Đường tròn lượng giác & Góc α', code: 'duong_tron_luong_giac', caption: 'Vòng tròn lượng giác đơn vị' },
  { label: 'Hình học: Tam giác & Đường cao', code: 'tam_giac', caption: 'Tam giác ABC và đường cao AH' },
];

export const CopilotInspectorDrawer: React.FC<CopilotInspectorDrawerProps> = ({
  isOpen,
  onClose,
  onInsertPlot,
  onAiGenerate,
  isAiProcessing,
  onUploadFile,
  attachedExams = [],
  onAddAttachedExam,
  onRemoveAttachedExam,
  lessonJsonString = '',
  onApplyLessonJson,
}) => {
  const [activeTab, setActiveTab] = useState<'ai' | 'plot' | 'exam' | 'json'>('ai');
  const [promptInput, setPromptInput] = useState('');
  const [customPlotCode, setCustomPlotCode] = useState('y = sin(x)');
  const [customPlotCaption, setCustomPlotCaption] = useState('Đồ thị hàm số lượng giác');

  // Trạng thái form thêm đề thi
  const [inputExamId, setInputExamId] = useState('');
  const [inputExamTitle, setInputExamTitle] = useState('');
  const [inputExamMode, setInputExamMode] = useState<'practice' | 'exam'>('practice');
  const [inputExamDesc, setInputExamDesc] = useState('');
  const [isExamPickerOpen, setIsExamPickerOpen] = useState(false);
  const [verifyingExam, setVerifyingExam] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  // Trạng thái Code JSON Editor & Generator
  const [editedJson, setEditedJson] = useState(lessonJsonString);
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [jsonSubTab, setJsonSubTab] = useState<'editor' | 'prompt-builder'>('editor');
  
  // Custom Prompt Builder
  const [customPromptRequirements, setCustomPromptRequirements] = useState('');
  const [promptCopied, setPromptCopied] = useState(false);

  // Cập nhật khi lessonJsonString từ bên ngoài thay đổi
  React.useEffect(() => {
    setEditedJson(lessonJsonString);
  }, [lessonJsonString]);

  if (!isOpen) return null;

  const handleAddExamSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = inputExamId.trim().toUpperCase();
    if (!cleanId) return;

    setVerifyingExam(true);
    setVerifyError(null);
    try {
      const existing = await fetchQuizById(cleanId);
      if (!existing) {
        setVerifyError(`Mã đề "${cleanId}" không tồn tại trên hệ thống /exam! Chỉ được liên kết với đề thi đã tồn tại. Bạn hãy bấm nút "Tìm & Chọn Đề Thi" bên trên để chọn đề có sẵn.`);
        return;
      }
      if (onAddAttachedExam) {
        onAddAttachedExam({
          examId: cleanId,
          title: inputExamTitle.trim() || existing.title || existing.quizData?.title || `Bài tập củng cố (${cleanId})`,
          description: inputExamDesc.trim() || existing.description,
          mode: inputExamMode,
        });
        setInputExamId('');
        setInputExamTitle('');
        setInputExamDesc('');
        setVerifyError(null);
      }
    } catch (err: any) {
      setVerifyError(err.message || 'Không thể kiểm tra đề thi.');
    } finally {
      setVerifyingExam(false);
    }
  };

  const handleCopyJson = () => {
    navigator.clipboard.writeText(editedJson);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleApplyJson = () => {
    try {
      JSON.parse(editedJson);
      setJsonError(null);
      if (onApplyLessonJson) {
        onApplyLessonJson(editedJson);
      }
    } catch (err: any) {
      setJsonError(err.message || 'Cú pháp JSON không hợp lệ.');
    }
  };

  // Tạo toàn bộ Master Prompt để sao chép qua AI bên ngoài
  const generateMasterSystemPrompt = () => {
    return `Bạn là Chuyên gia Biên soạn Giáo án & Bài giảng Sư phạm Cao cấp của nền tảng LC Edu.
Nhiệm vụ của bạn là đọc yêu cầu sau và biên soạn thành một bài học hoàn chỉnh theo đúng cấu trúc chuẩn JSON của LC Edu Courseware Studio để có thể dán trực tiếp vào hệ thống.

YÊU CẦU CỦA GIÁO VIÊN:
"""
${customPromptRequirements.trim() || 'Soạn một bài giảng chuyên đề chi tiết chuẩn chương trình GDPT 2018.'}
"""

QUY TẮC BẮT BUỘC ĐỂ TRẢ VỀ JSON HỢP LỆ (TUÂN THỦ 100%):
1. ĐẦU RA DUY NHẤT LÀ MỘT OBJECT JSON HỢP LỆ (không có bất kỳ đoạn văn mở đầu hay kết thúc nào ngoài JSON).
2. TUYỆT ĐỐI KHÔNG dùng dấu ngoặc kép "..." bên trong nội dung văn bản (content), tiêu đề hay chú thích vì sẽ làm vỡ cú pháp JSON. Nếu cần trích dẫn, hãy dùng dấu nháy đơn '...' hoặc ngoặc góc «...».
3. Công thức Toán, Lý, Hóa BẮT BUỘC viết dưới dạng chuẩn KaTeX/LaTeX kẹp trong dấu $: ví dụ $y = f(x)$, $\\frac{a}{b}$, $\\int_a^b f(x)dx$.
4. Hãy phân chia bài học thành các khối (blocks) logic:
   - "heading": level 1 (tiêu đề lớn), 2 (tiêu đề mục), 3 (tiêu đề con).
   - "paragraph": đoạn văn lý thuyết, diễn giải dễ hiểu, chuẩn sư phạm.
   - "callout": các lưu ý trọng tâm (calloutType: "note" | "tip" | "important" | "warning").
   - "table": bảng so sánh hoặc tổng kết bằng Markdown table (| Cột 1 | Cột 2 |).
   - "latex-plot": nếu là bài toán đồ thị hàm số (ví dụ: y = 0.5x^2 - 2, y = sin(x), duong_tron_luong_giac).
   - "code": mã code nếu là bài học Tin học / Lập trình.

CẤU TRÚC JSON MẪU:
{
  "title": "Tiêu đề bài học ngắn gọn, chuẩn mực",
  "description": "Tóm tắt bài học trong 1-2 câu",
  "subject": "Toán học" | "Vật lý" | "Hóa học" | "Sinh học" | "Ngữ văn" | "Lịch sử" | "Địa lí" | "Tin học" | "Tiếng Anh",
  "grade": "10" | "11" | "12",
  "blocks": [
    {
      "id": "b-1",
      "type": "heading",
      "level": 1,
      "content": "I. ĐỊNH NGHĨA VÀ TÍNH CHẤT TRỌNG TÂM"
    },
    {
      "id": "b-2",
      "type": "paragraph",
      "content": "Cho hàm số $y = f(x)$ xác định trên khoảng $K$. Ta xét đạo hàm cấp một $f'(x)$..."
    },
    {
      "id": "b-3",
      "type": "callout",
      "calloutType": "important",
      "content": "Lưu ý then chốt: Dấu bằng của đạo hàm chỉ được xảy ra tại hữu hạn điểm trên $K$."
    }
  ]
}`;
  };

  const handleCopyMasterPrompt = () => {
    const full = generateMasterSystemPrompt();
    navigator.clipboard.writeText(full);
    setPromptCopied(true);
    setTimeout(() => setPromptCopied(false), 2000);
  };

  return (
    <aside className="w-80 lg:w-96 h-full flex flex-col bg-white/95 border-l border-slate-200/90 shadow-2xs select-none">
      {/* Top Header Tabs */}
      <div className="p-3 border-b border-slate-100 flex items-center justify-between">
        <div className="flex bg-slate-100 p-0.5 rounded-xl border border-slate-200 text-xs font-bold gap-0.5">
          <button
            type="button"
            onClick={() => setActiveTab('ai')}
            className={`px-2 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
              activeTab === 'ai' ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
            title="Trợ lý AI Thật"
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
            <span>AI</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('plot')}
            className={`px-2 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
              activeTab === 'plot' ? 'bg-white text-blue-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
            title="Vẽ đồ thị / LaTeX"
          >
            <Activity className="w-3.5 h-3.5 text-blue-600" />
            <span>Đồ thị</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('exam')}
            className={`px-2 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
              activeTab === 'exam' ? 'bg-white text-emerald-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
            title="Gắn bài tập /exam"
          >
            <FileQuestion className="w-3.5 h-3.5 text-emerald-600" />
            <span>Bài tập</span>
            {attachedExams.length > 0 && (
              <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-800 text-[10px] flex items-center justify-center font-bold">
                {attachedExams.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('json')}
            className={`px-2 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
              activeTab === 'json' ? 'bg-white text-violet-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
            title="Soạn code JSON bài học"
          >
            <Code2 className="w-3.5 h-3.5 text-violet-600" />
            <span>JSON</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          title="Thu gọn"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-4">
        {activeTab === 'ai' ? (
          <div className="space-y-4">
            {/* Box Upload */}
            <div className="p-3.5 rounded-2xl bg-indigo-50/60 border border-indigo-100 flex flex-col gap-2.5">
              <div className="flex items-center gap-2 text-indigo-900 font-bold text-xs">
                <Wand2 className="w-4 h-4 text-indigo-600" />
                <span>Chuyển đổi giáo án bằng AI Thật</span>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Tải lên tệp Word (<code>.docx</code>), Slide (<code>.pptx</code>) hoặc <code>.pdf</code>. Hệ thống AI thật sẽ phân tích cấu trúc và biên dịch toàn bộ thành các khối JSON A4 chuẩn xác.
              </p>
              <button
                type="button"
                onClick={onUploadFile}
                disabled={isAiProcessing}
                className="w-full py-2 px-3 bg-white hover:bg-indigo-50 border border-indigo-200 text-indigo-700 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer transition-all active:scale-95 disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5 text-indigo-600" />
                <span>Tải Tệp Lên AI Phân Tích</span>
              </button>
            </div>

            {/* Quick Prompts */}
            <div>
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                Gợi ý lệnh sư phạm cho AI
              </div>
              <div className="space-y-1.5">
                {[
                  'Soạn bài giảng Đạo hàm và Khảo sát đồ thị hàm số Toán 12',
                  'Viết bài học Định luật vạn vật hấp dẫn Vật lý 10 có bảng công thức',
                  'Tạo chuyên đề Phản ứng oxi hóa - khử Hóa học 10 kèm lưu ý',
                  'Soạn giáo án Tây Tiến - Quang Dũng Ngữ văn 12 chuẩn cấu trúc',
                ].map((prompt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setPromptInput(prompt);
                      onAiGenerate(prompt);
                    }}
                    disabled={isAiProcessing}
                    className="w-full text-left p-2.5 rounded-xl bg-slate-50 hover:bg-indigo-50/60 border border-slate-200/80 hover:border-indigo-200 text-xs text-slate-700 transition-all cursor-pointer flex items-center justify-between group"
                  >
                    <span className="line-clamp-1">{prompt}</span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-600 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : activeTab === 'plot' ? (
          <div className="space-y-4">
            <div className="p-3 bg-blue-50/60 border border-blue-100 rounded-2xl">
              <div className="flex items-center gap-2 text-blue-900 font-bold text-xs mb-1">
                <Calculator className="w-4 h-4 text-blue-600" />
                <span>Studio Đồ Thị & Sơ Đồ Vector</span>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Chọn mẫu hàm số hoặc sơ đồ hình học bên dưới để chèn vào trang A4.
              </p>
            </div>

            {/* Presets */}
            <div>
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                Mẫu đồ thị toán học có sẵn
              </div>
              <div className="space-y-2">
                {MATH_PRESETS.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl border border-slate-200/90 bg-white hover:border-blue-400 transition-all shadow-2xs"
                  >
                    <div className="text-xs font-bold text-slate-800 mb-1">{item.label}</div>
                    <div className="mb-2 max-h-36 overflow-hidden rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-center p-1">
                      <LatexFigureRenderer code={item.code} caption={item.caption} />
                    </div>
                    <button
                      type="button"
                      onClick={() => onInsertPlot(item.code, item.caption)}
                      className="w-full py-1.5 px-3 bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Chèn Khối Này Vào Bài</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Custom Plot Input */}
            <div className="pt-2 border-t border-slate-200">
              <div className="text-[11px] font-bold text-slate-700 mb-1.5">Tùy biến biểu thức hàm số</div>
              <input
                type="text"
                value={customPlotCode}
                onChange={(e) => setCustomPlotCode(e.target.value)}
                placeholder="Ví dụ: y = 2x - 1 hoặc y = cos(x)"
                className="w-full p-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 font-mono mb-2"
              />
              <input
                type="text"
                value={customPlotCaption}
                onChange={(e) => setCustomPlotCaption(e.target.value)}
                placeholder="Chú thích đồ thị"
                className="w-full p-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 mb-2"
              />
              <button
                type="button"
                onClick={() => onInsertPlot(customPlotCode, customPlotCaption)}
                className="w-full py-1.5 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Chèn Đồ Thị Tùy Chỉnh</span>
              </button>
            </div>
          </div>
        ) : activeTab === 'exam' ? (
          /* Tab Exam: Gắn bài tập /exam */
          <div className="space-y-4">
            <div className="p-3.5 bg-emerald-50/70 border border-emerald-200/80 rounded-2xl">
              <div className="flex items-center gap-2 text-emerald-900 font-bold text-xs mb-1">
                <FileQuestion className="w-4 h-4 text-emerald-600" />
                <span>Liên kết khảo thí & bài tập củng cố</span>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Đính kèm mã đề thi trên hệ thống <code>/exam</code> để học sinh luyện tập hoặc kiểm tra ngay sau khi học xong lý thuyết.
              </p>
            </div>

            {/* Button mở Modal tìm kiếm đề thi to */}
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setIsExamPickerOpen(true)}
                className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-700 hover:to-indigo-800 text-white font-black text-xs flex items-center justify-center gap-2 shadow-sm shadow-blue-500/25 hover:shadow-md transition-all cursor-pointer"
              >
                <Search className="w-4 h-4 text-amber-300" />
                <span>Tìm & Chọn Đề Thi Từ /exam (Khung To)</span>
              </button>
              <div className="text-[10px] text-center text-slate-400 font-medium">
                Chỉ được liên kết với đề thi đã tồn tại trên Cổng Khảo thí LC Edu
              </div>
            </div>

            {/* Form thêm đề thi thủ công (có kiểm tra tồn tại) */}
            <form onSubmit={handleAddExamSubmit} className="p-3.5 bg-slate-50 border border-slate-200/90 rounded-2xl space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">Hoặc nhập mã đề trực tiếp</span>
                <span className="text-[10px] text-slate-400 font-mono">Bắt buộc tồn tại</span>
              </div>

              {verifyError && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{verifyError}</span>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Mã đề thi (Exam ID) *</label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={inputExamId}
                    onChange={(e) => {
                      setInputExamId(e.target.value);
                      if (verifyError) setVerifyError(null);
                    }}
                    placeholder="Ví dụ: TOAN12_01, 0X0400..."
                    className="w-full p-2 text-xs uppercase font-mono font-bold bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => setIsExamPickerOpen(true)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-blue-600 hover:text-blue-700 px-2 py-0.5 rounded bg-blue-50 cursor-pointer"
                  >
                    Duyệt kho đề
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Tên bài tập hiển thị</label>
                <input
                  type="text"
                  value={inputExamTitle}
                  onChange={(e) => setInputExamTitle(e.target.value)}
                  placeholder="Ví dụ: Bài tập trắc nghiệm củng cố 15 phút"
                  className="w-full p-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Chế độ làm bài</label>
                <select
                  value={inputExamMode}
                  onChange={(e) => setInputExamMode(e.target.value as 'practice' | 'exam')}
                  className="w-full p-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-500 cursor-pointer"
                >
                  <option value="practice">Luyện tập (Tự do xem lời giải & đáp án)</option>
                  <option value="exam">Kiểm tra (Tính điểm, giới hạn thời gian)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Lời dặn dò của giáo viên (tùy chọn)</label>
                <input
                  type="text"
                  value={inputExamDesc}
                  onChange={(e) => setInputExamDesc(e.target.value)}
                  placeholder="Ví dụ: Hãy hoàn thành 10 câu này để hiểu rõ bài học"
                  className="w-full p-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-500"
                />
              </div>

              <button
                type="submit"
                disabled={!inputExamId.trim() || verifyingExam}
                className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-2xs"
              >
                {verifyingExam ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                    <span>Đang kiểm tra đề tồn tại...</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    <span>Gắn Đề Này Vào Cuối Bài</span>
                  </>
                )}
              </button>
            </form>

            {/* Danh sách đề đã gắn */}
            <div>
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                Bài tập đã liên kết ({attachedExams.length})
              </div>
              {attachedExams.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-400">
                  Chưa gắn bài tập nào từ /exam.
                </div>
              ) : (
                <div className="space-y-2">
                  {attachedExams.map((ex, idx) => (
                    <div
                      key={idx}
                      className="p-3 bg-white rounded-xl border border-slate-200 shadow-2xs flex items-start justify-between gap-2"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 mb-1">
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {ex.examId}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                            {ex.mode === 'exam' ? 'Kiểm tra' : 'Luyện tập'}
                          </span>
                        </div>
                        <div className="text-xs font-bold text-slate-800 truncate">{ex.title || ex.examId}</div>
                        {ex.description && (
                          <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-1 italic">{ex.description}</div>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <a
                          href={`/exam?id=${encodeURIComponent(ex.examId)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1 text-slate-400 hover:text-blue-600 rounded-md hover:bg-slate-50"
                          title="Xem thử đề"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        {onRemoveAttachedExam && (
                          <button
                            type="button"
                            onClick={() => onRemoveAttachedExam(idx)}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded-md hover:bg-rose-50 cursor-pointer"
                            title="Xóa đề này"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Tab JSON: Soạn & Chỉnh sửa Code JSON Toàn Bộ Bài Học + AI Prompt Builder */
          <div className="space-y-3 flex flex-col h-full">
            {/* Sub-tabs điều hướng: Sửa JSON trực tiếp vs Trình Tạo Prompt AI */}
            <div className="flex bg-slate-100 p-0.5 rounded-xl border border-slate-200 text-xs font-bold">
              <button
                type="button"
                onClick={() => setJsonSubTab('editor')}
                className={`flex-1 py-1.5 rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  jsonSubTab === 'editor' ? 'bg-white text-violet-700 shadow-2xs font-extrabold' : 'text-slate-600'
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>Trình Soạn JSON</span>
              </button>
              <button
                type="button"
                onClick={() => setJsonSubTab('prompt-builder')}
                className={`flex-1 py-1.5 rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  jsonSubTab === 'prompt-builder' ? 'bg-white text-violet-700 shadow-2xs font-extrabold' : 'text-slate-600'
                }`}
              >
                <Terminal className="w-3.5 h-3.5" />
                <span>Tạo Prompt Cho AI</span>
              </button>
            </div>

            {jsonSubTab === 'editor' ? (
              <>
                <div className="p-3 bg-violet-50/70 border border-violet-200/80 rounded-2xl">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2 text-violet-900 font-bold text-xs">
                      <Code2 className="w-4 h-4 text-violet-600" />
                      <span>Code JSON Toàn Bộ Bài Học</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyJson}
                      className="px-2 py-1 bg-white hover:bg-violet-100 text-violet-700 border border-violet-200 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-all active:scale-95 shadow-2xs"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{copied ? 'Đã sao chép' : 'Sao chép'}</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Dán mã JSON từ AI vào đây hoặc sửa trực tiếp, sau đó bấm áp dụng để cập nhật vào trang A4.
                  </p>
                </div>

                {jsonError && (
                  <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-semibold">
                    Lỗi cú pháp: {jsonError}
                  </div>
                )}

                <div className="flex-1 min-h-[340px] flex flex-col">
                  <textarea
                    value={editedJson}
                    onChange={(e) => {
                      setEditedJson(e.target.value);
                      setJsonError(null);
                    }}
                    spellCheck={false}
                    placeholder="Dán hoặc chỉnh sửa mã JSON của bài học tại đây..."
                    className="w-full flex-1 p-3 text-xs font-mono bg-slate-900 text-slate-100 rounded-2xl border border-slate-700 focus:outline-none focus:border-violet-500 shadow-inner resize-y leading-relaxed"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleApplyJson}
                  className="w-full py-2.5 bg-violet-600 hover:bg-violet-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-2xs active:scale-95"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Áp Dụng Mã JSON Này Vào Bài Học</span>
                </button>
              </>
            ) : (
              /* Trình tạo Prompt AI Sư Phạm Để Sao Chép Ra Ngoài */
              <div className="space-y-3 flex-1 flex flex-col">
                <div className="p-3 bg-indigo-50/70 border border-indigo-200/80 rounded-2xl">
                  <div className="flex items-center gap-2 text-indigo-900 font-bold text-xs mb-1">
                    <Terminal className="w-4 h-4 text-indigo-600" />
                    <span>Bộ Ghép Prompt Chuẩn JSON Cho Mọi AI</span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Dành cho trường hợp bạn chưa có tài liệu mẫu hoặc muốn dùng AI bên ngoài (ChatGPT, Claude, Gemini). Nhập ý tưởng/đề cương bên dưới, hệ thống sẽ tự động ghép với prompt chuẩn LC Edu để bạn sao chép 1-chạm.
                  </p>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Yêu cầu hoặc tài liệu mẫu của bạn:
                  </label>
                  <textarea
                    value={customPromptRequirements}
                    onChange={(e) => setCustomPromptRequirements(e.target.value)}
                    rows={4}
                    placeholder="Ví dụ: Soạn bài học Sóng cơ và sự truyền sóng môn Vật lý 11, gồm 3 phần, có công thức tính bước sóng và bảng phân biệt sóng dọc - sóng ngang..."
                    className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500 resize-y"
                  />
                </div>

                <div className="flex-1 flex flex-col">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      Prompt hoàn chỉnh sẵn sàng sao chép:
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyMasterPrompt}
                      className="px-2 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-all active:scale-95 shadow-2xs"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{promptCopied ? 'Đã sao chép prompt!' : 'Sao chép Prompt'}</span>
                    </button>
                  </div>
                  <textarea
                    readOnly
                    value={generateMasterSystemPrompt()}
                    className="w-full flex-1 p-2.5 text-[11px] font-mono bg-slate-900 text-slate-200 rounded-xl border border-slate-700 focus:outline-none leading-relaxed select-all"
                  />
                </div>

                <div className="p-2.5 bg-amber-50 rounded-xl border border-amber-200 text-[11px] text-amber-800 flex items-start gap-2">
                  <HelpCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    Sau khi AI bên ngoài trả lời, hãy copy đoạn JSON và chuyển sang tab <strong>Trình Soạn JSON</strong> dán vào để tải ngay vào bài!
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer Chat Input khi ở Tab AI */}
      {activeTab === 'ai' && (
        <div className="p-3 border-t border-slate-100 bg-slate-50/50">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (promptInput.trim()) {
                onAiGenerate(promptInput.trim());
                setPromptInput('');
              }
            }}
            className="flex items-center gap-1.5"
          >
            <input
              type="text"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder="Yêu cầu AI thật viết toàn bộ bài..."
              disabled={isAiProcessing}
              className="flex-1 p-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500 transition-all"
            />
            <button
              type="submit"
              disabled={isAiProcessing || !promptInput.trim()}
              className="p-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl shadow-2xs cursor-pointer transition-all active:scale-95 shrink-0"
              title="Gửi cho AI"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Modal tìm kiếm đề thi to từ /exam */}
      <ExamPickerModal
        isOpen={isExamPickerOpen}
        onClose={() => setIsExamPickerOpen(false)}
        alreadyLinkedExamIds={attachedExams.map((ex) => ex.examId)}
        onSelectExam={(selected) => {
          if (onAddAttachedExam) {
            onAddAttachedExam({
              examId: selected.examId,
              title: selected.title,
              mode: selected.mode || 'practice',
              description: selected.description,
            });
          }
        }}
      />
    </aside>
  );
};
