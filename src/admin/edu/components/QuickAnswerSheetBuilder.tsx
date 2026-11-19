import React, { useState } from 'react';
import {
  ListChecks,
  Plus,
  Trash2,
  Sparkles,
  FileText,
  CheckCircle2,
  HelpCircle,
  X,
  Edit3,
  Check,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  BookOpen,
  Settings2,
  Hash,
  CheckSquare,
  AlignLeft,
  Link2,
  Layers,
  ArrowUpDown,
  Search,
  Scale,
} from 'lucide-react';
import { LCRichEditor } from '../../../components/LCRichEditor';
import { LatexRenderer } from './LatexRenderer';
import type {
  Question,
  QuestionType,
  MultipleChoiceQuestion,
  TrueFalseQuestion,
  ShortAnswerQuestion,
  MultiSelectQuestion,
  EssayQuestion,
  MatchingQuestion,
  ClozeQuestion,
  OrderingQuestion,
  ErrorIdentificationQuestion,
} from '../types';

interface QuickAnswerSheetBuilderProps {
  questions: Question[];
  onUpdateQuestions: (newQuestions: Question[]) => void;
  onToast?: (msg: string, isError?: boolean) => void;
}

// Cấu hình nhãn & biểu tượng cho từng loại câu hỏi
export const QUESTION_TYPE_CONFIG: Record<
  QuestionType,
  { label: string; shortLabel: string; color: string; bgColor: string; borderColor: string }
> = {
  multiple: {
    label: 'Trắc nghiệm (A, B, C, D)',
    shortLabel: 'Trắc nghiệm',
    color: 'text-blue-700',
    bgColor: 'bg-blue-50',
    borderColor: 'border-blue-200',
  },
  truefalse: {
    label: 'Đúng / Sai (4 ý a, b, c, d)',
    shortLabel: 'Đúng / Sai',
    color: 'text-purple-700',
    bgColor: 'bg-purple-50',
    borderColor: 'border-purple-200',
  },
  short: {
    label: 'Trả lời ngắn / Điền số',
    shortLabel: 'Điền số',
    color: 'text-emerald-700',
    bgColor: 'bg-emerald-50',
    borderColor: 'border-emerald-200',
  },
  multiselect: {
    label: 'Nhiều đáp án đúng',
    shortLabel: 'Nhiều đáp án',
    color: 'text-indigo-700',
    bgColor: 'bg-indigo-50',
    borderColor: 'border-indigo-200',
  },
  essay: {
    label: 'Tự luận / Tự luận ngắn',
    shortLabel: 'Tự luận',
    color: 'text-amber-800',
    bgColor: 'bg-amber-50',
    borderColor: 'border-amber-200',
  },
  matching: {
    label: 'Nối cặp tương ứng',
    shortLabel: 'Nối cặp',
    color: 'text-orange-700',
    bgColor: 'bg-orange-50',
    borderColor: 'border-orange-200',
  },
  cloze: {
    label: 'Điền khuyết vào chỗ trống',
    shortLabel: 'Điền khuyết',
    color: 'text-teal-700',
    bgColor: 'bg-teal-50',
    borderColor: 'border-teal-200',
  },
  ordering: {
    label: 'Sắp xếp thứ tự',
    shortLabel: 'Sắp xếp',
    color: 'text-cyan-800',
    bgColor: 'bg-cyan-50',
    borderColor: 'border-cyan-200',
  },
  error_identification: {
    label: 'Tìm & sửa lỗi sai',
    shortLabel: 'Tìm lỗi sai',
    color: 'text-rose-700',
    bgColor: 'bg-rose-50',
    borderColor: 'border-rose-200',
  },
  grouping: {
    label: 'Phân loại / Phân nhóm',
    shortLabel: 'Phân nhóm',
    color: 'text-stone-700',
    bgColor: 'bg-stone-50',
    borderColor: 'border-stone-200',
  },
};

export const QuickAnswerSheetBuilder: React.FC<QuickAnswerSheetBuilderProps> = ({
  questions,
  onUpdateQuestions,
  onToast,
}) => {
  // State menu thêm câu hỏi theo loại
  const [showAddMenu, setShowAddMenu] = useState(false);

  // State nhập hàng loạt chuỗi đáp án (Bulk Answer Key)
  const [showBulkInput, setShowBulkInput] = useState(false);
  const [bulkText, setBulkText] = useState('');

  // State Modal Soạn lời giải chi tiết bằng LCRichEditor
  const [editingExplanationIndex, setEditingExplanationIndex] = useState<number | null>(null);
  const [tempExplanation, setTempExplanation] = useState<string>('');

  // Tổng điểm hiện tại của phiếu trả lời
  const totalPoints = questions.reduce((sum, q) => sum + (Number(q.points) || 0), 0);
  const roundedTotalPoints = Math.round(totalPoints * 100) / 100;

  // 1. Hàm tạo 1 câu hỏi mẫu theo dạng cụ thể
  const createDefaultQuestion = (type: QuestionType, index: number, defaultPoints?: number): Question => {
    const qNum = index + 1;
    const base = {
      question: `Câu ${qNum}`,
      explanation: '',
    };

    switch (type) {
      case 'multiple':
        return {
          ...base,
          type: 'multiple',
          options: ['A', 'B', 'C', 'D'],
          correct: 0,
          points: defaultPoints ?? 0.25,
        };
      case 'truefalse':
        return {
          ...base,
          type: 'truefalse',
          options: ['Ý a', 'Ý b', 'Ý c', 'Ý d'],
          correctAnswers: [true, false, true, false],
          points: defaultPoints ?? 1.0,
        };
      case 'short':
        return {
          ...base,
          type: 'short',
          correct: '',
          points: defaultPoints ?? 0.5,
        };
      case 'multiselect':
        return {
          ...base,
          type: 'multiselect',
          options: ['A', 'B', 'C', 'D'],
          correct: [0],
          points: defaultPoints ?? 0.5,
        };
      case 'essay':
        return {
          ...base,
          type: 'essay',
          correct: '',
          allowAttachments: true,
          points: defaultPoints ?? 2.0,
        };
      case 'matching':
        return {
          ...base,
          type: 'matching',
          pairs: [
            { id: '1', left: '1', right: 'A' },
            { id: '2', left: '2', right: 'B' },
            { id: '3', left: '3', right: 'C' },
            { id: '4', left: '4', right: 'D' },
          ],
          points: defaultPoints ?? 0.5,
        };
      case 'cloze':
        return {
          ...base,
          type: 'cloze',
          blanks: [
            { id: '1', correct: '' },
            { id: '2', correct: '' },
          ],
          points: defaultPoints ?? 0.5,
        };
      case 'ordering':
        return {
          ...base,
          type: 'ordering',
          items: [
            { id: '1', text: '1' },
            { id: '2', text: '2' },
            { id: '3', text: '3' },
            { id: '4', text: '4' },
          ],
          points: defaultPoints ?? 0.5,
        };
      case 'error_identification':
        return {
          ...base,
          type: 'error_identification',
          underlines: [
            { id: 'A', text: 'A', isError: true },
            { id: 'B', text: 'B', isError: false },
            { id: 'C', text: 'C', isError: false },
            { id: 'D', text: 'D', isError: false },
          ],
          correctCorrection: '',
          points: defaultPoints ?? 0.25,
        };
      case 'grouping':
        return {
          ...base,
          type: 'grouping',
          categories: [
            { id: 'cat1', name: 'Nhóm 1' },
            { id: 'cat2', name: 'Nhóm 2' },
          ],
          items: [
            { id: 'item1', text: 'Mục 1', categoryId: 'cat1' },
            { id: 'item2', text: 'Mục 2', categoryId: 'cat2' },
          ],
          points: defaultPoints ?? 0.5,
        };
      default:
        return {
          ...base,
          type: 'multiple',
          options: ['A', 'B', 'C', 'D'],
          correct: 0,
          points: defaultPoints ?? 0.25,
        };
    }
  };

  // 2. Chuyển đổi loại câu hỏi của 1 câu đã có
  const handleChangeQuestionType = (qIdx: number, newType: QuestionType) => {
    const oldQ = questions[qIdx];
    if (!oldQ || oldQ.type === newType) return;

    const defaultQ = createDefaultQuestion(newType, qIdx, oldQ.points);
    const updated = [...questions];
    updated[qIdx] = {
      ...defaultQ,
      question: oldQ.question || `Câu ${qIdx + 1}`,
      points: oldQ.points !== undefined ? oldQ.points : defaultQ.points,
      explanation: oldQ.explanation || '',
    };

    onUpdateQuestions(updated);
    if (onToast) onToast(`Đã chuyển Câu ${qIdx + 1} sang dạng ${QUESTION_TYPE_CONFIG[newType]?.shortLabel || newType}.`);
  };

  // 3. Thêm 1 câu mới theo loại cụ thể
  const handleAddQuestionWithType = (type: QuestionType) => {
    const nextIdx = questions.length;
    const newQ = createDefaultQuestion(type, nextIdx);
    onUpdateQuestions([...questions, newQ]);
    setShowAddMenu(false);
    if (onToast) onToast(`Đã thêm Câu ${nextIdx + 1} (${QUESTION_TYPE_CONFIG[type]?.shortLabel}).`);
  };

  // 4. Sinh đề nhanh theo số câu trắc nghiệm (10, 20, 40, 50)
  const handleGenerateQuestions = (count: number) => {
    if (count <= 0 || count > 200) {
      if (onToast) onToast('Số lượng câu hỏi nên từ 1 đến 200 câu.', true);
      return;
    }

    const defaultPoints = Number((10 / count).toFixed(3));
    const newQuestions: Question[] = [];

    for (let i = 0; i < count; i++) {
      if (questions[i]) {
        newQuestions.push(questions[i]);
      } else {
        newQuestions.push(createDefaultQuestion('multiple', i, defaultPoints));
      }
    }

    onUpdateQuestions(newQuestions);
    if (onToast) onToast(`Đã thiết lập ${count} câu hỏi cho phiếu trả lời.`);
  };

  // 5. Sinh cấu trúc đề CHUẨN GDPT 2018 (28 câu = 18 TN + 4 Đ/S + 6 Điền số = 10 điểm)
  const handleGenerateGDPTStructure = () => {
    const newQuestions: Question[] = [];

    // Phần I: 18 câu trắc nghiệm (0.25đ * 18 = 4.5đ)
    for (let i = 0; i < 18; i++) {
      newQuestions.push({
        type: 'multiple',
        question: `Câu ${i + 1} (Phần I)`,
        options: ['A', 'B', 'C', 'D'],
        correct: 0,
        points: 0.25,
        explanation: '',
      });
    }

    // Phần II: 4 câu Đúng/Sai (1.0đ * 4 = 4.0đ)
    for (let i = 0; i < 4; i++) {
      newQuestions.push({
        type: 'truefalse',
        question: `Câu ${18 + i + 1} (Phần II - Đúng/Sai)`,
        options: ['Ý a', 'Ý b', 'Ý c', 'Ý d'],
        correctAnswers: [true, false, true, false],
        points: 1.0,
        explanation: '',
      });
    }

    // Phần III: 6 câu Trả lời ngắn / Điền số (0.25đ * 6 = 1.5đ)
    for (let i = 0; i < 6; i++) {
      newQuestions.push({
        type: 'short',
        question: `Câu ${22 + i + 1} (Phần III - Điền số)`,
        correct: '',
        points: 0.25,
        explanation: '',
      });
    }

    onUpdateQuestions(newQuestions);
    if (onToast) {
      onToast('Đã tạo phiếu trả lời chuẩn GDPT 2018: 18 Trắc nghiệm + 4 Đúng/Sai + 6 Điền số (Tròn 10.0 điểm)!');
    }
  };

  // 6. Xử lý dán đáp án hàng loạt (Bulk Answer Key)
  const handleApplyBulkText = () => {
    const raw = bulkText.trim();
    if (!raw) {
      if (onToast) onToast('Vui lòng nhập chuỗi đáp án (ví dụ: 1A 2B 3C hoặc A B C D...).', true);
      return;
    }

    const tokens = raw.split(/[\s,;\n\t]+/).filter(Boolean);
    const letterMap: Record<string, number> = { A: 0, B: 1, C: 2, D: 3 };

    let parsedList: { index: number; letter: string }[] = [];
    const hasNumberedPattern = tokens.some((t) => /^\d+[:.-]?[A-Da-d]$/.test(t));

    if (hasNumberedPattern) {
      tokens.forEach((t) => {
        const match = t.match(/^(\d+)[:.-]?([A-Da-d])$/);
        if (match) {
          const num = parseInt(match[1], 10);
          const letter = match[2].toUpperCase();
          parsedList.push({ index: num, letter });
        }
      });
    } else {
      tokens.forEach((t, i) => {
        const letter = t.toUpperCase().replace(/[^A-D]/g, '');
        if (letter && letterMap[letter] !== undefined) {
          parsedList.push({ index: i + 1, letter });
        }
      });
    }

    if (parsedList.length === 0) {
      if (onToast) onToast('Không tìm thấy đáp án hợp lệ (A, B, C, D) trong chuỗi đã nhập.', true);
      return;
    }

    parsedList.sort((a, b) => a.index - b.index);
    const maxIdx = Math.max(...parsedList.map((p) => p.index));
    const finalCount = Math.max(maxIdx, questions.length);
    const defaultPoints = Number((10 / finalCount).toFixed(3));

    const updated = [...questions];

    parsedList.forEach(({ index, letter }) => {
      const qIdx = index - 1;
      const correctVal = letterMap[letter] ?? 0;

      if (updated[qIdx]) {
        if (updated[qIdx].type === 'multiple') {
          (updated[qIdx] as MultipleChoiceQuestion).correct = correctVal;
        } else {
          updated[qIdx] = {
            ...updated[qIdx],
            type: 'multiple',
            options: ['A', 'B', 'C', 'D'],
            correct: correctVal,
          } as MultipleChoiceQuestion;
        }
      } else {
        for (let k = updated.length; k <= qIdx; k++) {
          updated[k] = createDefaultQuestion('multiple', k, defaultPoints);
          if (k === qIdx) {
            (updated[k] as MultipleChoiceQuestion).correct = correctVal;
          }
        }
      }
    });

    onUpdateQuestions(updated);
    setShowBulkInput(false);
    setBulkText('');
    if (onToast) onToast(`Đã nạp thành công ${parsedList.length} đáp án đúng vào phiếu trả lời!`);
  };

  // 7. Cập nhật điểm cho câu hỏi
  const handleUpdatePoints = (qIdx: number, newPoints: number) => {
    const updated = [...questions];
    if (updated[qIdx]) {
      updated[qIdx].points = Math.max(0, newPoints);
      onUpdateQuestions(updated);
    }
  };

  // 8. Đổi đáp án đúng của câu Multiple Choice
  const handleSetCorrectMultiple = (qIdx: number, optionIdx: number) => {
    const updated = [...questions];
    const q = updated[qIdx];
    if (q && q.type === 'multiple') {
      (q as MultipleChoiceQuestion).correct = optionIdx;
      onUpdateQuestions(updated);
    }
  };

  // 9. Đổi đáp án của câu Đúng / Sai (ý a, b, c, d)
  const handleToggleTrueFalseSub = (qIdx: number, subIdx: number, val: boolean) => {
    const updated = [...questions];
    const q = updated[qIdx];
    if (q && q.type === 'truefalse') {
      const tfQ = q as TrueFalseQuestion;
      const curAnswers = Array.isArray(tfQ.correctAnswers)
        ? [...tfQ.correctAnswers]
        : [true, false, true, false];
      curAnswers[subIdx] = val;
      tfQ.correctAnswers = curAnswers;
      onUpdateQuestions(updated);
    }
  };

  // 10. Đổi đáp án của câu Short Answer (Điền số)
  const handleChangeShortAnswer = (qIdx: number, text: string) => {
    const updated = [...questions];
    const q = updated[qIdx];
    if (q && q.type === 'short') {
      (q as ShortAnswerQuestion).correct = text;
      onUpdateQuestions(updated);
    }
  };

  // 11. Đổi đáp án câu Nhiều đáp án (MultiSelect)
  const handleToggleMultiSelectOption = (qIdx: number, optIdx: number) => {
    const updated = [...questions];
    const q = updated[qIdx];
    if (q && q.type === 'multiselect') {
      const msQ = q as MultiSelectQuestion;
      const cur = Array.isArray(msQ.correct) ? [...msQ.correct] : [];
      const pos = cur.indexOf(optIdx);
      if (pos > -1) {
        if (cur.length > 1) cur.splice(pos, 1); // Giữ ít nhất 1 đáp án đúng
      } else {
        cur.push(optIdx);
        cur.sort((a, b) => a - b);
      }
      msQ.correct = cur;
      onUpdateQuestions(updated);
    }
  };

  // 12. Đổi đáp án câu Tự luận (Essay)
  const handleChangeEssayGuide = (qIdx: number, text: string) => {
    const updated = [...questions];
    const q = updated[qIdx];
    if (q && q.type === 'essay') {
      (q as EssayQuestion).correct = text;
      onUpdateQuestions(updated);
    }
  };

  // 13. Đổi đáp án câu Nối cặp (Matching)
  const handleChangeMatchingRight = (qIdx: number, pairIdx: number, rightVal: string) => {
    const updated = [...questions];
    const q = updated[qIdx];
    if (q && q.type === 'matching') {
      const mQ = q as MatchingQuestion;
      const pairs = Array.isArray(mQ.pairs) ? [...mQ.pairs] : [];
      if (pairs[pairIdx]) {
        pairs[pairIdx] = { ...pairs[pairIdx], right: rightVal };
        mQ.pairs = pairs;
        onUpdateQuestions(updated);
      }
    }
  };

  // 14. Đổi đáp án câu Điền khuyết (Cloze)
  const handleChangeClozeBlank = (qIdx: number, blankIdx: number, text: string) => {
    const updated = [...questions];
    const q = updated[qIdx];
    if (q && q.type === 'cloze') {
      const cQ = q as ClozeQuestion;
      const blanks = Array.isArray(cQ.blanks) ? [...cQ.blanks] : [];
      if (blanks[blankIdx]) {
        blanks[blankIdx] = { ...blanks[blankIdx], correct: text };
        cQ.blanks = blanks;
        onUpdateQuestions(updated);
      }
    }
  };

  // 15. Đổi đáp án câu Tìm lỗi sai (Error Identification)
  const handleChangeErrorId = (qIdx: number, errId: string, correction: string) => {
    const updated = [...questions];
    const q = updated[qIdx];
    if (q && q.type === 'error_identification') {
      const eQ = q as ErrorIdentificationQuestion;
      const underlines = (eQ.underlines || []).map((u) => ({
        ...u,
        isError: u.id === errId,
      }));
      eQ.underlines = underlines;
      if (correction !== undefined) eQ.correctCorrection = correction;
      onUpdateQuestions(updated);
    }
  };

  // 16. Mở modal soạn lời giải chi tiết
  const handleOpenExplanationEditor = (qIdx: number) => {
    setEditingExplanationIndex(qIdx);
    setTempExplanation(questions[qIdx]?.explanation || '');
  };

  const handleSaveExplanation = () => {
    if (editingExplanationIndex === null) return;
    const updated = [...questions];
    if (updated[editingExplanationIndex]) {
      updated[editingExplanationIndex].explanation = tempExplanation;
      onUpdateQuestions(updated);
    }
    setEditingExplanationIndex(null);
    setTempExplanation('');
    if (onToast) onToast('Đã lưu lời giải chi tiết cho câu hỏi.');
  };

  // 17. Xóa 1 câu
  const handleDeleteQuestion = (qIdx: number) => {
    const updated = questions.filter((_, i) => i !== qIdx);
    onUpdateQuestions(updated);
  };

  // Helper render các nút/ô chọn đáp án tương ứng với từng dạng câu hỏi
  const renderQuestionAnswerControls = (q: Question, idx: number) => {
    switch (q.type) {
      // 1. TRẮC NGHIỆM ĐƠN CHỌN (A, B, C, D)
      case 'multiple': {
        const mQ = q as MultipleChoiceQuestion;
        const options = mQ.options && mQ.options.length > 0 ? mQ.options : ['A', 'B', 'C', 'D'];
        return (
          <div className="space-y-1.5">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
              Chọn đáp án đúng (A, B, C, D):
            </div>
            <div className="flex items-center gap-1.5">
              {options.map((_, optIdx) => {
                const letter = String.fromCharCode(65 + optIdx);
                const isCorrect = mQ.correct === optIdx;
                return (
                  <button
                    key={optIdx}
                    type="button"
                    onClick={() => handleSetCorrectMultiple(idx, optIdx)}
                    className={`flex-1 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer text-center ${
                      isCorrect
                        ? 'bg-blue-600 text-white border-blue-600 shadow-xs ring-2 ring-blue-400/30'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100 hover:border-slate-300'
                    }`}
                  >
                    {letter}
                  </button>
                );
              })}
            </div>
          </div>
        );
      }

      // 2. TRẮC NGHIỆM ĐÚNG / SAI (4 ý a, b, c, d chuẩn GDPT)
      case 'truefalse': {
        const tfQ = q as TrueFalseQuestion;
        const subLabels = ['a', 'b', 'c', 'd'];
        const correctAnswers = Array.isArray(tfQ.correctAnswers)
          ? tfQ.correctAnswers
          : [true, false, true, false];

        return (
          <div className="space-y-1.5">
            <div className="text-[10px] font-bold text-purple-700 uppercase tracking-wider flex items-center justify-between">
              <span>Đáp án 4 ý a, b, c, d:</span>
              <span className="text-[10px] text-slate-400 font-normal">Chuẩn GDPT 2018</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {subLabels.map((sub, sIdx) => {
                const isTrue = correctAnswers[sIdx] === true;
                return (
                  <div
                    key={sIdx}
                    className="flex items-center justify-between p-1.5 bg-white border border-slate-200 rounded-xl text-xs"
                  >
                    <span className="font-mono font-bold text-slate-700 pl-1">{sub})</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleToggleTrueFalseSub(idx, sIdx, true)}
                        className={`px-2 py-0.5 rounded-lg text-[11px] font-black transition-all cursor-pointer ${
                          isTrue
                            ? 'bg-emerald-600 text-white shadow-2xs'
                            : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                        }`}
                        title="Ý này ĐÚNG"
                      >
                        Đúng
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleTrueFalseSub(idx, sIdx, false)}
                        className={`px-2 py-0.5 rounded-lg text-[11px] font-black transition-all cursor-pointer ${
                          !isTrue
                            ? 'bg-rose-600 text-white shadow-2xs'
                            : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                        }`}
                        title="Ý này SAI"
                      >
                        Sai
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      }

      // 3. TRẢ LỜI NGẮN / ĐIỀN SỐ
      case 'short': {
        const sQ = q as ShortAnswerQuestion;
        return (
          <div className="space-y-1.5">
            <div className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider flex items-center justify-between">
              <span>Đáp án đúng (Số hoặc Chữ):</span>
              <span className="text-[10px] text-slate-400 font-normal">Hỗ trợ số âm, phân số, thập phân</span>
            </div>
            <input
              type="text"
              value={sQ.correct || ''}
              onChange={(e) => handleChangeShortAnswer(idx, e.target.value)}
              placeholder="Ví dụ: 3.14, -2/3, 100, Hà Nội..."
              className="w-full px-3 py-1.5 text-xs font-bold font-mono bg-white border border-emerald-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>
        );
      }

      // 4. NHIỀU ĐÁP ÁN ĐÚNG (MULTISELECT)
      case 'multiselect': {
        const msQ = q as MultiSelectQuestion;
        const options = msQ.options && msQ.options.length > 0 ? msQ.options : ['A', 'B', 'C', 'D'];
        const correctList = Array.isArray(msQ.correct) ? msQ.correct : [];

        return (
          <div className="space-y-1.5">
            <div className="text-[10px] font-bold text-indigo-700 uppercase tracking-wider">
              Tích chọn các đáp án đúng (cho phép nhiều):
            </div>
            <div className="flex items-center gap-1.5">
              {options.map((_, optIdx) => {
                const letter = String.fromCharCode(65 + optIdx);
                const isSelected = correctList.includes(optIdx);
                return (
                  <button
                    key={optIdx}
                    type="button"
                    onClick={() => handleToggleMultiSelectOption(idx, optIdx)}
                    className={`flex-1 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer flex items-center justify-center gap-1 ${
                      isSelected
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs ring-2 ring-indigo-400/30'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span>{letter}</span>
                    {isSelected && <Check className="w-3 h-3" />}
                  </button>
                );
              })}
            </div>
          </div>
        );
      }

      // 5. TỰ LUẬN (ESSAY)
      case 'essay': {
        const eQ = q as EssayQuestion;
        return (
          <div className="space-y-1.5">
            <div className="text-[10px] font-bold text-amber-800 uppercase tracking-wider flex items-center justify-between">
              <span>Hướng dẫn chấm / Đáp án mẫu:</span>
              <span className="text-[10px] text-slate-400">Giáo viên chấm thủ công / Barem</span>
            </div>
            <textarea
              rows={2}
              value={eQ.correct || ''}
              onChange={(e) => handleChangeEssayGuide(idx, e.target.value)}
              placeholder="Nhập barem chấm hoặc hướng dẫn giải ngắn..."
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-amber-300 rounded-xl focus:ring-2 focus:ring-amber-500 focus:outline-none"
            />
          </div>
        );
      }

      // 6. NỐI CẶP (MATCHING)
      case 'matching': {
        const mQ = q as MatchingQuestion;
        const pairs = Array.isArray(mQ.pairs) ? mQ.pairs : [];
        return (
          <div className="space-y-1.5">
            <div className="text-[10px] font-bold text-orange-700 uppercase tracking-wider">
              Các cặp nối đúng (Vế trái - Vế phải):
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {pairs.map((p, pIdx) => (
                <div key={p.id || pIdx} className="flex items-center gap-1 bg-white p-1 rounded-lg border border-slate-200 text-xs">
                  <span className="font-bold text-slate-600 pl-1">{p.left || pIdx + 1} ➔</span>
                  <input
                    type="text"
                    value={p.right || ''}
                    onChange={(e) => handleChangeMatchingRight(idx, pIdx, e.target.value)}
                    placeholder="A, B, C..."
                    className="w-full px-1.5 py-0.5 text-xs font-bold text-center border-b border-orange-300 focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>
        );
      }

      // 7. ĐIỀN KHUYẾT (CLOZE)
      case 'cloze': {
        const cQ = q as ClozeQuestion;
        const blanks = Array.isArray(cQ.blanks) ? cQ.blanks : [];
        return (
          <div className="space-y-1.5">
            <div className="text-[10px] font-bold text-teal-700 uppercase tracking-wider">
              Đáp án các ô trống:
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {blanks.map((b, bIdx) => (
                <div key={b.id || bIdx} className="flex items-center gap-1 bg-white p-1 rounded-lg border border-teal-200 text-xs flex-1 min-w-[100px]">
                  <span className="font-bold text-teal-700">[{b.id || bIdx + 1}]:</span>
                  <input
                    type="text"
                    value={b.correct || ''}
                    onChange={(e) => handleChangeClozeBlank(idx, bIdx, e.target.value)}
                    placeholder="Từ cần điền..."
                    className="w-full px-1.5 py-0.5 text-xs font-bold border-b border-teal-300 focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>
        );
      }

      // 8. TÌM LỖI SAI (ERROR IDENTIFICATION)
      case 'error_identification': {
        const eQ = q as ErrorIdentificationQuestion;
        const underlines = Array.isArray(eQ.underlines) ? eQ.underlines : [];
        const currentErr = underlines.find((u) => u.isError)?.id || 'A';

        return (
          <div className="space-y-1.5">
            <div className="text-[10px] font-bold text-rose-700 uppercase tracking-wider flex items-center justify-between">
              <span>Vị trí sai & Từ sửa lại:</span>
            </div>
            <div className="flex items-center gap-1.5">
              {['A', 'B', 'C', 'D'].map((letter) => (
                <button
                  key={letter}
                  type="button"
                  onClick={() => handleChangeErrorId(idx, letter, eQ.correctCorrection || '')}
                  className={`flex-1 py-1 rounded-lg text-xs font-black border transition-all cursor-pointer ${
                    currentErr === letter
                      ? 'bg-rose-600 text-white border-rose-600 shadow-2xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {letter}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={eQ.correctCorrection || ''}
              onChange={(e) => handleChangeErrorId(idx, currentErr, e.target.value)}
              placeholder="Từ/cụm từ sửa lại cho đúng..."
              className="w-full px-2.5 py-1 text-xs bg-white border border-rose-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-rose-500"
            />
          </div>
        );
      }

      // 9. SẮP XẾP THỨ TỰ (ORDERING)
      case 'ordering': {
        const oQ = q as OrderingQuestion;
        const items = Array.isArray(oQ.items) ? oQ.items : [];
        return (
          <div className="space-y-1.5">
            <div className="text-[10px] font-bold text-cyan-800 uppercase tracking-wider">
              Thứ tự các mục chuẩn:
            </div>
            <div className="flex items-center gap-1 flex-wrap">
              {items.map((it, itIdx) => (
                <div key={it.id || itIdx} className="flex items-center gap-1 bg-white px-2 py-1 rounded-lg border border-cyan-200 text-xs font-bold text-cyan-900">
                  <span className="text-[10px] text-cyan-600 font-extrabold">{itIdx + 1}.</span>
                  <span>{it.text || it.id}</span>
                </div>
              ))}
            </div>
          </div>
        );
      }

      // 10. PHÂN NHÓM (GROUPING)
      case 'grouping': {
        const gQ = q as any;
        const items = Array.isArray(gQ.items) ? gQ.items : [];
        const cats = Array.isArray(gQ.categories) ? gQ.categories : [];
        return (
          <div className="space-y-1.5">
            <div className="text-[10px] font-bold text-stone-700 uppercase tracking-wider">
              Phân nhóm các mục:
            </div>
            <div className="space-y-1">
              {items.map((it: any, itIdx: number) => (
                <div key={it.id || itIdx} className="flex items-center justify-between bg-white px-2 py-1 rounded-lg border border-stone-200 text-xs">
                  <span className="font-semibold text-slate-700">{it.text || `Mục ${itIdx + 1}`}</span>
                  <span className="font-bold text-stone-700 bg-stone-100 px-1.5 py-0.5 rounded text-[10px]">
                    {cats.find((c: any) => c.id === it.categoryId)?.name || 'Nhóm 1'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        );
      }

      default:
        return (
          <div className="text-[11px] text-slate-500 italic py-1">
            Loại câu: <strong className="text-slate-700">{q.type}</strong>
          </div>
        );
    }
  };

  return (
    <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 shadow-sm flex flex-col relative">
      {/* Header thanh công cụ Phiếu trả lời */}
      <div className="p-4 bg-slate-50/90 backdrop-blur-md border-b border-slate-200/80 rounded-t-2xl flex flex-wrap items-center justify-between gap-3 relative z-20">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
            <ListChecks className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 flex-wrap">
              <span>Phiếu Trả Lời &amp; Bảng Đáp Án Nhanh</span>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-blue-100 text-blue-700">
                {questions.length} câu
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-black ${
                  Math.abs(roundedTotalPoints - 10.0) < 0.01
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
                title="Tổng điểm toàn bộ các câu trong phiếu"
              >
                Tổng: {roundedTotalPoints} / 10.0 điểm
              </span>
            </h3>
            <p className="text-xs text-slate-500">
              Hỗ trợ đầy đủ các dạng: Trắc nghiệm (A,B,C,D), Đúng/Sai (a,b,c,d), Điền số, Nhiều đáp án, Tự luận...
            </p>
          </div>
        </div>

        {/* Nút thao tác nhanh & Menu thêm câu */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Preset Nhanh: Chuẩn GDPT 2018 */}
          <button
            type="button"
            onClick={handleGenerateGDPTStructure}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-black text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-xl shadow-2xs transition-all cursor-pointer"
            title="Tự động tạo phiếu chuẩn Bộ GD&ĐT: 18 Trắc nghiệm + 4 Đúng/Sai + 6 Điền số (10.0 điểm)"
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
            <span>Chuẩn GDPT 2018 (28 câu)</span>
          </button>

          {/* Nhập nhanh số câu trắc nghiệm */}
          <div className="flex items-center bg-white border border-slate-200 rounded-xl p-1 shadow-2xs">
            <span className="text-[11px] font-semibold text-slate-500 px-1.5">Số câu:</span>
            {[10, 20, 40, 50].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => handleGenerateQuestions(num)}
                className={`px-2 py-0.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  questions.length === num
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {num}
              </button>
            ))}
          </div>

          {/* Dán đáp án hàng loạt */}
          <button
            type="button"
            onClick={() => setShowBulkInput(!showBulkInput)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl shadow-2xs transition-all cursor-pointer hover:text-blue-600"
          >
            <FileText className="w-3.5 h-3.5 text-amber-500" />
            <span>Dán đáp án</span>
          </button>

          {/* Nút Thêm câu với Dropdown chọn dạng câu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowAddMenu(!showAddMenu)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm câu</span>
              <ChevronDown className="w-3 h-3 opacity-80" />
            </button>

            {/* Menu thả xuống các loại câu hỏi (Thông minh, không bị cắt cụt, có backdrop click-outside) */}
            {showAddMenu && (
              <>
                {/* Backdrop vô hình bắt sự kiện click outside để đóng menu */}
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowAddMenu(false)}
                />
                <div className="absolute right-0 top-full mt-2 w-[340px] sm:w-[440px] bg-white/98 backdrop-blur-xl border border-slate-200/90 rounded-2xl shadow-2xl z-50 p-3 animate-in fade-in zoom-in-95 duration-150">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                      Chọn dạng câu hỏi thêm vào phiếu (10 dạng chuẩn)
                    </span>
                    <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">
                      10 dạng
                    </span>
                  </div>

                  {/* Lưới Bento 2 cột: Hiển thị trọn vẹn 100% tất cả 10 dạng, không bao giờ bị cắt đáy */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {(
                      [
                        'multiple',
                        'truefalse',
                        'short',
                        'multiselect',
                        'essay',
                        'matching',
                        'cloze',
                        'ordering',
                        'error_identification',
                        'grouping',
                      ] as QuestionType[]
                    ).map((type) => {
                      const cfg = QUESTION_TYPE_CONFIG[type];
                      return (
                        <button
                          key={type}
                          type="button"
                          onClick={() => handleAddQuestionWithType(type)}
                          className="flex items-center justify-between p-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-50/70 hover:bg-blue-50 hover:text-blue-900 border border-slate-100 hover:border-blue-200 transition-all text-left cursor-pointer group"
                        >
                          <span className="flex items-center gap-1.5 min-w-0 pr-1">
                            <span className={`w-2 h-2 rounded-full shrink-0 ${cfg.bgColor} ${cfg.borderColor} border`} />
                            <span className="truncate group-hover:font-extrabold">{cfg.shortLabel}</span>
                          </span>
                          <span className={`text-[9px] font-black px-1.5 py-0.5 rounded shrink-0 ${cfg.bgColor} ${cfg.color}`}>
                            +Thêm
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Khung Dán đáp án hàng loạt (Bulk Input Panel) */}
      {showBulkInput && (
        <div className="p-4 bg-amber-50/70 border-b border-amber-200/80 animate-in fade-in duration-200">
          <div className="max-w-3xl">
            <h4 className="text-xs font-extrabold text-amber-900 uppercase tracking-wider mb-1 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              Dán chuỗi đáp án hàng loạt (Tự động nhận diện)
            </h4>
            <p className="text-xs text-amber-800 mb-2.5 leading-relaxed">
              Bạn có thể dán định dạng có số câu: <code className="bg-amber-100/80 px-1.5 py-0.5 rounded font-mono font-bold">1A 2B 3C 4D 5A</code> hoặc chỉ cần danh sách chữ: <code className="bg-amber-100/80 px-1.5 py-0.5 rounded font-mono font-bold">A B C D A B C D...</code>
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <textarea
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder="Ví dụ: 1A 2B 3C 4D 5A 6B 7C 8D 9A 10B 11C 12D..."
                rows={2}
                className="flex-1 w-full p-2.5 text-xs font-mono bg-white border border-amber-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:outline-none"
              />
              <div className="flex sm:flex-col gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleApplyBulkText}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer transition-all"
                >
                  Áp dụng ngay
                </button>
                <button
                  type="button"
                  onClick={() => setShowBulkInput(false)}
                  className="px-4 py-2 bg-white hover:bg-amber-100 text-slate-700 font-bold text-xs rounded-xl border border-amber-200 cursor-pointer transition-all"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Danh sách các câu hỏi dạng Grid Bento trực quan */}
      <div className="p-4">
        {questions.length === 0 ? (
          <div className="py-12 text-center text-slate-400">
            <ListChecks className="w-12 h-12 mx-auto mb-3 opacity-40 text-slate-400" />
            <p className="text-sm font-semibold text-slate-600 mb-1">Chưa có câu hỏi nào trong phiếu trả lời</p>
            <p className="text-xs text-slate-400 mb-4">
              Nhấn nút tạo cấu trúc chuẩn hoặc chọn số câu ở thanh công cụ phía trên để bắt đầu.
            </p>
            <div className="flex items-center justify-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleGenerateGDPTStructure}
                className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white font-bold text-xs rounded-xl shadow-xs hover:bg-indigo-700 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Tạo chuẩn GDPT 2018 (28 câu)</span>
              </button>
              <button
                type="button"
                onClick={() => handleGenerateQuestions(20)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white font-bold text-xs rounded-xl shadow-xs hover:bg-blue-700 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Tạo 20 câu trắc nghiệm</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-3.5">
            {questions.map((q, idx) => {
              const cfg = QUESTION_TYPE_CONFIG[q.type] || QUESTION_TYPE_CONFIG.multiple;
              const hasExplanation = Boolean(q.explanation && q.explanation.trim().length > 0);

              return (
                <div
                  key={idx}
                  className={`p-3.5 bg-slate-50/70 hover:bg-white border rounded-2xl transition-all shadow-2xs hover:shadow-xs flex flex-col justify-between gap-3 ${cfg.borderColor}`}
                >
                  {/* Hàng 1: Số câu + Dropdown đổi loại câu + Điểm + Nút xóa */}
                  <div className="flex items-center justify-between gap-1 pb-2 border-b border-slate-200/60">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="w-6 h-6 rounded-lg bg-slate-900 text-white text-[11px] font-extrabold flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <span className="text-xs font-extrabold text-slate-900">
                        Câu {idx + 1}
                      </span>

                      {/* Dropdown Đổi loại câu hỏi trực tiếp trên từng câu */}
                      <select
                        value={q.type}
                        onChange={(e) => handleChangeQuestionType(idx, e.target.value as QuestionType)}
                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded-lg border cursor-pointer focus:outline-none focus:ring-1 focus:ring-blue-500 ${cfg.bgColor} ${cfg.color} ${cfg.borderColor}`}
                        title="Đổi dạng câu hỏi này"
                      >
                        {(Object.keys(QUESTION_TYPE_CONFIG) as QuestionType[]).map((t) => (
                          <option key={t} value={t}>
                            {QUESTION_TYPE_CONFIG[t].shortLabel}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {/* Ô nhập điểm cho câu hỏi */}
                      <div className="flex items-center gap-0.5 bg-white border border-slate-200 rounded-lg px-1.5 py-0.5" title="Điểm số của câu này">
                        <input
                          type="number"
                          step="0.05"
                          min="0"
                          max="10"
                          value={q.points !== undefined ? q.points : ''}
                          onChange={(e) => handleUpdatePoints(idx, parseFloat(e.target.value) || 0)}
                          className="w-10 text-[11px] font-bold text-slate-800 text-center focus:outline-none"
                        />
                        <span className="text-[10px] font-semibold text-slate-400">đ</span>
                      </div>

                      {/* Xóa câu */}
                      <button
                        type="button"
                        onClick={() => handleDeleteQuestion(idx)}
                        className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer transition-all"
                        title="Xóa câu này khỏi phiếu"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Hàng 2: Bộ điều khiển đáp án đặc thù cho từng dạng */}
                  <div className="flex-1 py-0.5">
                    {renderQuestionAnswerControls(q, idx)}
                  </div>

                  {/* Hàng 3: Nút Lời giải chi tiết KaTeX */}
                  <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenExplanationEditor(idx)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold rounded-xl border transition-all cursor-pointer ${
                        hasExplanation
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                          : 'bg-white text-slate-600 border-slate-200 hover:text-blue-600 hover:border-blue-200'
                      }`}
                      title={hasExplanation ? 'Đã có lời giải chi tiết (Bấm để sửa)' : 'Thêm lời giải chi tiết cho câu này'}
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>{hasExplanation ? 'Đã có lời giải chi tiết' : 'Thêm lời giải chi tiết'}</span>
                    </button>

                    {hasExplanation && (
                      <span className="text-[10px] text-slate-400 font-medium truncate max-w-[120px]">
                        💡 {q.explanation?.replace(/<[^>]+>/g, '').substring(0, 20)}...
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* MODAL SOẠN LỜI GIẢI CHI TIẾT BẰNG LCRichEditor (Nhập liệu LC) */}
      {editingExplanationIndex !== null && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200/80 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Soạn lời giải chi tiết — Câu {editingExplanationIndex + 1} ({QUESTION_TYPE_CONFIG[questions[editingExplanationIndex]?.type]?.shortLabel || 'Câu hỏi'})
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Sử dụng công cụ Nhập liệu LC: Hỗ trợ công thức toán LaTeX, gõ như Word, chèn ảnh, bảng ký hiệu.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setEditingExplanationIndex(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body: LCRichEditor */}
            <div className="p-6 flex-1 min-h-0 overflow-y-auto">
              <label className="block text-xs font-bold text-slate-700 mb-2">
                Nội dung lời giải / hướng dẫn giải / đáp án mẫu:
              </label>
              <LCRichEditor
                value={tempExplanation}
                onChange={setTempExplanation}
                placeholder="Nhập lời giải thích, các bước giải, công thức toán LaTeX ($x = \frac{-b}{2a}$), hình ảnh minh họa..."
                minRows={6}
                enableImageUpload={true}
                enableFileUpload={false}
              />
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setEditingExplanationIndex(null)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-200/60 rounded-xl cursor-pointer transition-all"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleSaveExplanation}
                className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs cursor-pointer transition-all"
              >
                <Check className="w-4 h-4" />
                <span>Lưu lời giải</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
