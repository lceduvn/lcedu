import React, { useState } from 'react';
import {
  Layers,
  Sparkles,
  Plus,
  Trash2,
  Check,
  X,
  FileText,
  Upload,
  RotateCcw,
  Sliders,
  CheckCircle2,
  HelpCircle,
  Eye,
  FileCheck,
} from 'lucide-react';
import { uploadFileToImgBB } from '../../../../services/storageService';
import type {
  ExamVariant,
  ExamVariantAnswer,
  VariantShuffleMode,
  Question,
  MultipleChoiceQuestion,
} from '../../types';

interface ExamVariantModalProps {
  isOpen: boolean;
  onClose: () => void;
  variants: ExamVariant[];
  onUpdateVariants: (variants: ExamVariant[]) => void;
  variantShuffleMode: VariantShuffleMode;
  onUpdateShuffleMode: (mode: VariantShuffleMode) => void;
  baseQuestions: Question[];
  baseDocumentUrl?: string;
  onToast?: (msg: string, isError?: boolean) => void;
}

export const ExamVariantModal: React.FC<ExamVariantModalProps> = ({
  isOpen,
  onClose,
  variants,
  onUpdateVariants,
  variantShuffleMode,
  onUpdateShuffleMode,
  baseQuestions,
  baseDocumentUrl,
  onToast,
}) => {
  const [activeTabCode, setActiveTabCode] = useState<string>(variants[0]?.code || '101');
  const [isGenerating, setIsGenerating] = useState(false);
  const [genCount, setGenCount] = useState<number>(4);
  const [shuffleQuestions, setShuffleQuestions] = useState<boolean>(true);
  const [shuffleOptions, setShuffleOptions] = useState<boolean>(true);

  if (!isOpen) return null;

  // Thuật toán đảo mảng ngẫu nhiên (Fisher-Yates)
  const shuffleArray = <T,>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  // 1. Tự động sinh hàng loạt mã đề đảo (101, 102, 103, 104...)
  const handleAutoGenerateVariants = () => {
    if (baseQuestions.length === 0) {
      if (onToast) onToast('Vui lòng thêm câu hỏi vào đề gốc trước khi sinh mã đề.', true);
      return;
    }

    setIsGenerating(true);
    const newVariants: ExamVariant[] = [];
    const baseCodeNum = 101;

    for (let vIdx = 0; vIdx < genCount; vIdx++) {
      const codeStr = String(baseCodeNum + vIdx);

      // Nếu là mã đầu tiên (101), giữ nguyên thứ tự gốc
      const isOriginal = vIdx === 0;

      // Sinh thứ tự câu hỏi
      const originalIndices = baseQuestions.map((_, i) => i);
      const questionOrder = isOriginal || !shuffleQuestions
        ? [...originalIndices]
        : shuffleArray([...originalIndices]);

      // Sinh thứ tự options cho từng câu
      const optionOrders: Record<number, number[]> = {};
      const answers: ExamVariantAnswer[] = [];

      questionOrder.forEach((origQIdx, newQIdx) => {
        const q = baseQuestions[origQIdx];
        if (q.type === 'multiple') {
          const mQ = q as MultipleChoiceQuestion;
          const origOptionsCount = mQ.options?.length || 4;
          const origOptIndices = Array.from({ length: origOptionsCount }, (_, i) => i);

          const optOrder = isOriginal || !shuffleOptions
            ? [...origOptIndices]
            : shuffleArray([...origOptIndices]);

          optionOrders[origQIdx] = optOrder;

          // Tìm vị trí mới của đáp án đúng ban đầu
          const originalCorrect = mQ.correct ?? 0;
          const newCorrect = optOrder.indexOf(originalCorrect);

          answers.push({
            questionIndex: newQIdx,
            type: 'multiple',
            correct: newCorrect !== -1 ? newCorrect : 0,
            explanation: q.explanation || '',
            points: q.points,
          });
        } else {
          // Với các loại câu khác, giữ nguyên đáp án
          answers.push({
            questionIndex: newQIdx,
            type: q.type,
            correct: (q as any).correct ?? (q as any).correctAnswers,
            explanation: q.explanation || '',
            points: q.points,
          });
        }
      });

      newVariants.push({
        code: codeStr,
        title: `Mã đề ${codeStr}${isOriginal ? ' (Đề gốc)' : ''}`,
        documentUrl: baseDocumentUrl || '',
        fileName: '',
        questionOrder,
        optionOrders,
        answers,
      });
    }

    onUpdateVariants(newVariants);
    setActiveTabCode(newVariants[0]?.code || '101');
    setIsGenerating(false);
    if (onToast) onToast(`Đã tự động tạo thành công ${genCount} mã đề với bảng đáp án chuẩn xác!`);
  };

  // 2. Thêm một mã đề thủ công
  const handleAddManualVariant = () => {
    let nextNum = 101;
    while (variants.some((v) => v.code === String(nextNum))) {
      nextNum++;
    }
    const codeStr = String(nextNum);
    const newV: ExamVariant = {
      code: codeStr,
      title: `Mã đề ${codeStr}`,
      documentUrl: baseDocumentUrl || '',
      questionOrder: baseQuestions.map((_, i) => i),
      answers: baseQuestions.map((q, i) => ({
        questionIndex: i,
        type: q.type,
        correct: (q as any).correct ?? (q as any).correctAnswers ?? 0,
        explanation: q.explanation || '',
        points: q.points,
      })),
    };
    const updated = [...variants, newV];
    onUpdateVariants(updated);
    setActiveTabCode(codeStr);
  };

  // 3. Xóa một mã đề
  const handleDeleteVariant = (code: string) => {
    if (variants.length <= 1) {
      if (onToast) onToast('Cần giữ lại ít nhất 1 mã đề.', true);
      return;
    }
    const updated = variants.filter((v) => v.code !== code);
    onUpdateVariants(updated);
    if (activeTabCode === code) {
      setActiveTabCode(updated[0]?.code || '101');
    }
  };

  // 4. Tải file đề thi riêng cho mã đề đang chọn
  const handleUploadVariantFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      if (onToast) onToast(`Đang tải tệp cho mã đề ${activeTabCode}...`);
      const res = await uploadFileToImgBB(file);
      const url = typeof res === 'string' ? res : (res as any)?.url || '';
      const ext = file.name.split('.').pop()?.toLowerCase();
      let fType: 'pdf' | 'docx' | 'image' = 'pdf';
      if (ext === 'docx' || ext === 'doc') fType = 'docx';
      else if (['jpg', 'jpeg', 'png', 'webp'].includes(ext || '')) fType = 'image';

      const updated = variants.map((v) => {
        if (v.code === activeTabCode) {
          return {
            ...v,
            documentUrl: url,
            fileName: file.name,
            fileType: fType,
          };
        }
        return v;
      });

      onUpdateVariants(updated);
      if (onToast) onToast(`Đã gắn tệp "${file.name}" cho mã đề ${activeTabCode}!`);
    } catch (err: any) {
      if (onToast) onToast('Lỗi tải tệp: ' + (err?.message || err), true);
    }
  };

  const activeVariant = variants.find((v) => v.code === activeTabCode) || variants[0];

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header Modal */}
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200/80 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                Quản Lý Nhiều Mã Đề Thi
                <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-indigo-100 text-indigo-700">
                  {variants.length} mã đề
                </span>
              </h3>
              <p className="text-xs text-slate-500">
                Tạo các mã đề 101, 102, 103... để chỉ đảo trong các mã đề đã tạo hoặc đảo ngẫu nhiên.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Thân Modal */}
        <div className="p-6 flex-1 min-h-0 overflow-y-auto space-y-6">
          {/* KHỐI 1: Cấu hình cơ chế phân phối mã đề */}
          <div className="p-4 bg-indigo-50/50 rounded-2xl border border-indigo-100">
            <h4 className="text-xs font-bold text-indigo-950 uppercase tracking-wider mb-2 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-indigo-600" />
              Cơ chế phát mã đề khi học sinh vào thi
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Option 1: Chỉ đảo trong những mã đề đã làm */}
              <label
                className={`p-3 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                  variantShuffleMode === 'fixed_variants'
                    ? 'bg-white border-indigo-600 shadow-xs ring-2 ring-indigo-400/20'
                    : 'bg-white/60 border-slate-200 hover:bg-white'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <input
                    type="radio"
                    name="variantShuffleMode"
                    value="fixed_variants"
                    checked={variantShuffleMode === 'fixed_variants'}
                    onChange={() => onUpdateShuffleMode('fixed_variants')}
                    className="mt-0.5 text-indigo-600 focus:ring-indigo-500"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-900 block">
                      Chỉ đảo trong các mã đề đã làm
                    </span>
                    <span className="text-[11px] text-slate-500 leading-tight block mt-0.5">
                      Hệ thống chọn ngẫu nhiên 1 trong các mã đề ({variants.map((v) => v.code).join(', ')}).
                    </span>
                  </div>
                </div>
              </label>

              {/* Option 2: Đảo ngẫu nhiên tự do */}
              <label
                className={`p-3 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                  variantShuffleMode === 'random_shuffle'
                    ? 'bg-white border-indigo-600 shadow-xs ring-2 ring-indigo-400/20'
                    : 'bg-white/60 border-slate-200 hover:bg-white'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <input
                    type="radio"
                    name="variantShuffleMode"
                    value="random_shuffle"
                    checked={variantShuffleMode === 'random_shuffle'}
                    onChange={() => onUpdateShuffleMode('random_shuffle')}
                    className="mt-0.5 text-indigo-600 focus:ring-indigo-500"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-900 block">
                      Đảo ngẫu nhiên cho từng học sinh
                    </span>
                    <span className="text-[11px] text-slate-500 leading-tight block mt-0.5">
                      Mỗi học sinh vào thi được đảo ngẫu nhiên riêng biệt, không giới hạn mã.
                    </span>
                  </div>
                </div>
              </label>

              {/* Option 3: Học sinh tự chọn mã đề */}
              <label
                className={`p-3 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                  variantShuffleMode === 'student_choice'
                    ? 'bg-white border-indigo-600 shadow-xs ring-2 ring-indigo-400/20'
                    : 'bg-white/60 border-slate-200 hover:bg-white'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <input
                    type="radio"
                    name="variantShuffleMode"
                    value="student_choice"
                    checked={variantShuffleMode === 'student_choice'}
                    onChange={() => onUpdateShuffleMode('student_choice')}
                    className="mt-0.5 text-indigo-600 focus:ring-indigo-500"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-900 block">
                      Học sinh tự chọn mã đề
                    </span>
                    <span className="text-[11px] text-slate-500 leading-tight block mt-0.5">
                      Thích hợp khi phát đề giấy in sẵn mã đề (101, 102...) để học sinh tô trên máy.
                    </span>
                  </div>
                </div>
              </label>
            </div>
          </div>

          {/* KHỐI 2: Thanh công cụ Sinh tự động & Thêm mã đề */}
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-bold text-slate-700">Sinh mã đề đảo tự động:</span>
              <div className="flex items-center gap-1.5">
                {[2, 4, 6, 8].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setGenCount(n)}
                    className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                      genCount === n
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {n} mã
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3 text-xs text-slate-600">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shuffleQuestions}
                    onChange={(e) => setShuffleQuestions(e.target.checked)}
                    className="rounded text-indigo-600"
                  />
                  <span>Đảo câu hỏi</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shuffleOptions}
                    onChange={(e) => setShuffleOptions(e.target.checked)}
                    className="rounded text-indigo-600"
                  />
                  <span>Đảo phương án (A, B, C, D)</span>
                </label>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleAutoGenerateVariants}
                disabled={isGenerating}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer transition-all disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>Sinh ngay {genCount} mã đề</span>
              </button>

              <button
                type="button"
                onClick={handleAddManualVariant}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-xl border border-slate-200 shadow-2xs cursor-pointer transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm mã</span>
              </button>
            </div>
          </div>

          {/* KHỐI 3: Tabs mã đề và chi tiết mã đề */}
          <div>
            {/* Tabs chọn mã đề */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-slate-200">
              {variants.map((v) => (
                <div
                  key={v.code}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border transition-all cursor-pointer ${
                    activeTabCode === v.code
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                  onClick={() => setActiveTabCode(v.code)}
                >
                  <span className="text-xs font-bold">Mã {v.code}</span>
                  {v.documentUrl && v.documentUrl !== baseDocumentUrl && (
                    <FileCheck className="w-3.5 h-3.5 text-amber-300" />
                  )}
                  {variants.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteVariant(v.code);
                      }}
                      className="p-0.5 hover:text-rose-300 rounded cursor-pointer"
                      title="Xóa mã đề này"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Nội dung chi tiết của mã đề đang chọn */}
            {activeVariant && (
              <div className="pt-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                  <div>
                    <h5 className="text-xs font-bold text-slate-900">
                      Cấu hình tệp đề thi cho Mã {activeVariant.code}
                    </h5>
                    <p className="text-[11px] text-slate-500">
                      {activeVariant.documentUrl
                        ? `Đang sử dụng tệp riêng (${activeVariant.fileName || 'Tệp tùy chỉnh'})`
                        : 'Mặc định dùng chung tệp đề thi gốc của toàn bài'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs rounded-xl border border-slate-200 shadow-2xs cursor-pointer">
                      <Upload className="w-3.5 h-3.5 text-indigo-600" />
                      <span>{activeVariant.documentUrl ? 'Đổi tệp riêng' : 'Gắn tệp riêng cho mã này'}</span>
                      <input
                        type="file"
                        accept=".pdf,.docx,.doc,image/*"
                        className="hidden"
                        onChange={handleUploadVariantFile}
                      />
                    </label>

                    {activeVariant.documentUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          const updated = variants.map((v) =>
                            v.code === activeTabCode
                              ? { ...v, documentUrl: undefined, fileName: undefined }
                              : v
                          );
                          onUpdateVariants(updated);
                        }}
                        className="px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-xl cursor-pointer"
                      >
                        Dùng file chung
                      </button>
                    )}
                  </div>
                </div>

                {/* Bảng đáp án của mã đề này */}
                <div>
                  <h5 className="text-xs font-bold text-slate-800 mb-2 flex items-center justify-between">
                    <span>Bảng đáp án của Mã {activeVariant.code} ({activeVariant.answers?.length || 0} câu)</span>
                    <span className="text-[11px] font-normal text-slate-500">
                      Tự động tính theo thứ tự đảo của câu hỏi và phương án A, B, C, D
                    </span>
                  </h5>

                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2 max-h-56 overflow-y-auto p-1">
                    {activeVariant.answers?.map((ans, qIdx) => {
                      const letterOptions = ['A', 'B', 'C', 'D'];
                      const correctDisplay =
                        ans.type === 'multiple' && typeof ans.correct === 'number'
                          ? letterOptions[ans.correct] || '?'
                          : String(ans.correct ?? '-');

                      return (
                        <div
                          key={qIdx}
                          className="p-2 bg-slate-50 rounded-xl border border-slate-200 text-center"
                        >
                          <span className="text-[10px] text-slate-500 block">Câu {qIdx + 1}</span>
                          <span className="text-xs font-extrabold text-indigo-700 block mt-0.5">
                            {correctDisplay}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Modal */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs cursor-pointer transition-all"
          >
            Hoàn tất & Áp dụng
          </button>
        </div>
      </div>
    </div>
  );
};
