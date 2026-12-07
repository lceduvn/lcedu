import React from 'react';
import {
  CheckCircle2,
  Plus,
  Trash2,
  Database,
  Table as TableIcon,
  Film,
  Award,
  CheckSquare,
  Square,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { LCRichEditor } from '../../../../components/LCRichEditor';
import type {
  Question,
  QuestionType,
  CognitiveLevel,
  PassageContext,
  MultipleChoiceQuestion,
  TrueFalseQuestion,
  ShortAnswerQuestion,
  EssayQuestion,
  MultiSelectQuestion,
  MatchingQuestion,
  ClozeQuestion,
  OrderingQuestion,
  GroupingQuestion,
  ErrorIdentificationQuestion,
} from '../../types';

interface BetaQuestionEditorProps {
  question: Question;
  index: number;
  passages?: PassageContext[];
  defaultPoints?: number;
  onChange: (updated: Question) => void;
  onSaveToBank?: (q: Question) => void;
  onOpenTable?: () => void;
  onOpenMedia?: () => void;
  onOpenRubric?: () => void;
  onToast?: (msg: string, isError?: boolean) => void;
}

const COGNITIVE_LEVELS: { value: CognitiveLevel; label: string; activeClass: string }[] = [
  { value: 'nhan_biet', label: 'Nhận biết', activeClass: 'bg-emerald-600 text-white shadow-xs' },
  { value: 'thong_hieu', label: 'Thông hiểu', activeClass: 'bg-sky-600 text-white shadow-xs' },
  { value: 'van_dung', label: 'Vận dụng', activeClass: 'bg-amber-600 text-white shadow-xs' },
  { value: 'van_dung_cao', label: 'Vận dụng cao', activeClass: 'bg-rose-600 text-white shadow-xs' },
];

export const ALL_BETA_QUESTION_TYPES: { value: QuestionType; label: string; desc: string }[] = [
  { value: 'multiple', label: 'Trắc nghiệm (4 LC)', desc: 'Chọn 1 đáp án đúng trong 4 phương án A, B, C, D.' },
  { value: 'truefalse', label: 'Đúng / Sai (4 ý)', desc: '4 phát biểu a, b, c, d — mỗi ý chấm Đúng hoặc Sai.' },
  { value: 'short', label: 'Điền số / Ngắn', desc: 'Nhập số thập phân hoặc kết quả ngắn chuẩn xác.' },
  { value: 'essay', label: 'Tự luận (Barem)', desc: 'Câu hỏi tự luận kèm đáp án mẫu & rubric chấm điểm.' },
  { value: 'multiselect', label: 'Nhiều đáp án đúng', desc: 'Cho phép chọn nhiều phương án đúng cùng lúc.' },
  { value: 'matching', label: 'Nối cặp Cột A-B', desc: 'Ghép cặp các mục tương ứng giữa hai cột.' },
  { value: 'cloze', label: 'Điền khuyết [1],[2]', desc: 'Điền vào các chỗ trống đánh số [1], [2] trong câu.' },
  { value: 'ordering', label: 'Sắp xếp thứ tự', desc: 'Sắp xếp các bước/mục theo trình tự đúng.' },
  { value: 'grouping', label: 'Phân loại nhóm', desc: 'Phân loại từng mục vào các nhóm danh mục cho sẵn.' },
  { value: 'error_identification', label: 'Tìm lỗi sai', desc: 'Chọn phần gạch chân A/B/C/D bị sai và sửa lại.' },
];

export function createCanonicalQuestion(type: QuestionType): Question {
  const id = `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const base = { id, question: '', cognitiveLevel: 'nhan_biet' as CognitiveLevel };
  switch (type) {
    case 'multiple':
      return { ...base, type: 'multiple', options: ['', '', '', ''], correct: 0 };
    case 'truefalse':
      return { ...base, type: 'truefalse', options: ['', '', '', ''], correctAnswers: [true, false, true, false] };
    case 'short':
      return { ...base, type: 'short', correct: '' };
    case 'essay':
      return { ...base, type: 'essay', correct: '', allowAttachments: false };
    case 'multiselect':
      return { ...base, type: 'multiselect', options: ['', '', '', ''], correct: [0], partialCredit: true };
    case 'matching':
      return {
        ...base,
        type: 'matching',
        pairs: [
          { id: 'p1', left: '', right: '' },
          { id: 'p2', left: '', right: '' },
        ],
      };
    case 'cloze':
      return {
        ...base,
        type: 'cloze',
        question: 'Điền từ thích hợp vào chỗ trống [1] và [2].',
        blanks: [
          { id: '1', correct: '' },
          { id: '2', correct: '' },
        ],
      };
    case 'ordering':
      return {
        ...base,
        type: 'ordering',
        items: [
          { id: 'o1', text: '' },
          { id: 'o2', text: '' },
          { id: 'o3', text: '' },
        ],
      };
    case 'grouping':
      return {
        ...base,
        type: 'grouping',
        categories: [
          { id: 'c1', name: 'Nhóm 1' },
          { id: 'c2', name: 'Nhóm 2' },
        ],
        items: [
          { id: 'g1', text: '', categoryId: 'c1' },
          { id: 'g2', text: '', categoryId: 'c2' },
        ],
      };
    case 'error_identification':
      return {
        ...base,
        type: 'error_identification',
        underlines: [
          { id: 'A', text: '', isError: false },
          { id: 'B', text: '', isError: true },
          { id: 'C', text: '', isError: false },
          { id: 'D', text: '', isError: false },
        ],
        correctCorrection: '',
      };
  }
}

export const BetaQuestionEditor: React.FC<BetaQuestionEditorProps> = ({
  question,
  index,
  passages = [],
  defaultPoints = 0.25,
  onChange,
  onSaveToBank,
  onOpenTable,
  onOpenMedia,
  onOpenRubric,
  onToast,
}) => {
  const level = (question.cognitiveLevel || 'nhan_biet') as CognitiveLevel;
  const typeMeta = ALL_BETA_QUESTION_TYPES.find((t) => t.value === question.type);

  const handleTypeChange = (nextType: QuestionType) => {
    if (nextType === question.type) return;
    const fresh = createCanonicalQuestion(nextType);
    onChange({
      ...fresh,
      id: question.id || fresh.id,
      question: question.question || fresh.question,
      explanation: question.explanation,
      cognitiveLevel: question.cognitiveLevel || 'nhan_biet',
      points: question.points,
      imageUrl: question.imageUrl,
      audioUrl: question.audioUrl,
      maxAudioPlays: question.maxAudioPlays,
      videoUrl: question.videoUrl,
      passageId: question.passageId,
    } as Question);
  };

  const editorToast = (msg: string, type: 'success' | 'error' | 'info' = 'info') => {
    onToast?.(msg, type === 'error');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      {/* Header Card: Question Number, Type, Cognitive Level, Points, Quick Tools */}
      <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-slate-200/80 p-3.5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center justify-center px-3 py-1 rounded-xl bg-indigo-600 text-white text-xs font-bold">
              Câu {index + 1}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-semibold border border-indigo-200/70">
              {typeMeta?.label || question.type}
            </span>
            <div className="flex items-center gap-1 p-0.5 rounded-xl bg-slate-100">
              {(['multiple', 'truefalse', 'short', 'essay'] as QuestionType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => handleTypeChange(t)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                    question.type === t
                      ? 'bg-white text-indigo-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t === 'multiple' ? 'TN' : t === 'truefalse' ? 'Đ/S' : t === 'short' ? 'Ngắn' : 'TL'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-semibold text-slate-500">Mức độ:</span>
            <div className="flex items-center gap-1 p-0.5 rounded-xl bg-slate-100">
              {COGNITIVE_LEVELS.map((lvl) => {
                const isSelected = level === lvl.value;
                return (
                  <button
                    key={lvl.value}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onChange({ ...question, cognitiveLevel: lvl.value })}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                      isSelected ? lvl.activeClass : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                    }`}
                  >
                    {lvl.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Secondary Metadata & Quick Actions Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-1.5 text-slate-600 font-medium">
              <label htmlFor="beta-question-points" className="text-slate-600 font-semibold">
                Điểm:
              </label>
              <input
                id="beta-question-points"
                type="number"
                step="0.05"
                min="0"
                value={question.points ?? ''}
                placeholder={String(defaultPoints)}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '') {
                    onChange({ ...question, points: undefined });
                    return;
                  }
                  const parsed = Number(val);
                  if (!Number.isNaN(parsed)) {
                    onChange({ ...question, points: Math.max(0, parsed) });
                  }
                }}
                className="w-20 px-2 py-1 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-400 focus:bg-white"
              />
              <div className="hidden sm:inline-flex items-center gap-1">
                {[0.25, 0.5, 1, 2].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onChange({ ...question, points: preset })}
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold border transition-colors cursor-pointer ${
                      question.points === preset
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-indigo-50 hover:text-indigo-700'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {passages.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-slate-500 font-medium">Ngữ liệu:</span>
                <button
                  type="button"
                  onClick={() => onChange({ ...question, passageId: undefined })}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium cursor-pointer ${
                    !question.passageId
                      ? 'bg-slate-800 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Độc lập
                </button>
                {passages.map((p, pIdx) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onChange({ ...question, passageId: p.id })}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-medium cursor-pointer ${
                      question.passageId === p.id
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {p.title || `Ngữ liệu ${pIdx + 1}`}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {onOpenTable && (
              <button
                type="button"
                onClick={onOpenTable}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              >
                <TableIcon className="w-3.5 h-3.5 text-indigo-600" />
                <span>Chèn bảng</span>
              </button>
            )}
            {onOpenMedia && (
              <button
                type="button"
                onClick={onOpenMedia}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              >
                <Film className="w-3.5 h-3.5 text-purple-600" />
                <span>Media</span>
              </button>
            )}
            {question.type === 'essay' && onOpenRubric && (
              <button
                type="button"
                onClick={onOpenRubric}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 cursor-pointer"
              >
                <Award className="w-3.5 h-3.5" />
                <span>Rubric ({question.rubrics?.length || 0})</span>
              </button>
            )}
            {onSaveToBank && (
              <button
                type="button"
                onClick={() => onSaveToBank(question)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 cursor-pointer"
              >
                <Database className="w-3.5 h-3.5" />
                <span>Lưu kho</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Question Prompt Card — Using LCRichEditor (Nhập liệu LC) */}
      <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Nội dung câu hỏi
          </label>
        </div>

        <LCRichEditor
          editorId="beta-active-prompt"
          value={question.question || ''}
          onChange={(val) => onChange({ ...question, question: val })}
          outputFormat="markdown"
          alwaysShowToolbar={true}
          placeholder="Nhập nội dung..."
          minRows={3}
          enableMention={false}
          enableHashtag={false}
          enableImageUpload={true}
          enableFileUpload={true}
          showToast={editorToast}
          ariaLabel={`Nội dung câu hỏi ${index + 1}`}
        />

        {(question.imageUrl || question.audioUrl || question.videoUrl) && (
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-slate-600">
            {question.imageUrl && (
              <span className="px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200 text-sky-700 font-medium">
                Có ảnh đính kèm
              </span>
            )}
            {question.audioUrl && (
              <span className="px-2.5 py-1 rounded-lg bg-purple-50 border border-purple-200 text-purple-700 font-medium">
                Có Audio ({question.maxAudioPlays || '∞'} lượt)
              </span>
            )}
            {question.videoUrl && (
              <span className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-medium">
                Có Video
              </span>
            )}
          </div>
        )}
      </div>

      {/* Answer Section: Multiple Choice */}
      {question.type === 'multiple' && (() => {
        const mc = question as MultipleChoiceQuestion;
        const opts = Array.isArray(mc.options) && mc.options.length > 0 ? mc.options : ['', '', '', ''];
        return (
          <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Các phương án trả lời
            </div>
            <div className="space-y-2.5">
              {opts.map((opt, optIdx) => {
                const isCorrect = mc.correct === optIdx;
                const letter = String.fromCharCode(65 + optIdx);
                return (
                  <div
                    key={optIdx}
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl border transition-colors ${
                      isCorrect ? 'bg-emerald-50/70 border-emerald-300' : 'bg-slate-50/70 border-slate-200/80'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onChange({ ...mc, correct: optIdx })}
                      aria-label={`Chọn đáp án ${letter} là đúng`}
                      className={`mt-1.5 inline-flex items-center justify-center w-7 h-7 rounded-lg text-xs font-bold shrink-0 transition-colors cursor-pointer ${
                        isCorrect
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-white border border-slate-300 text-slate-600 hover:border-emerald-400'
                      }`}
                    >
                      {isCorrect ? <CheckCircle2 className="w-4 h-4" /> : letter}
                    </button>
                    <div className="flex-1 min-w-0">
                      <LCRichEditor
                        value={opt || ''}
                        onChange={(val) => {
                          const next = [...opts];
                          next[optIdx] = val;
                          onChange({ ...mc, options: next });
                        }}
                        outputFormat="markdown"
                        placeholder={`Phương án ${letter}...`}
                        minRows={1}
                        enableMention={false}
                        enableHashtag={false}
                        enableFileUpload={false}
                        showToast={editorToast}
                        ariaLabel={`Phương án ${letter}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Answer Section: Multi-Select */}
      {question.type === 'multiselect' && (() => {
        const ms = question as MultiSelectQuestion;
        const opts = Array.isArray(ms.options) && ms.options.length > 0 ? ms.options : ['', '', '', ''];
        const correctArr = Array.isArray(ms.correct) ? ms.correct : [];
        return (
          <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Nhiều đáp án đúng (Chọn tất cả đáp án đúng)
              </span>
              <button
                type="button"
                onClick={() => onChange({ ...ms, options: [...opts, ''] })}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Thêm lựa chọn
              </button>
            </div>
            <div className="space-y-2.5">
              {opts.map((opt, optIdx) => {
                const isChecked = correctArr.includes(optIdx);
                const letter = String.fromCharCode(65 + optIdx);
                return (
                  <div
                    key={optIdx}
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl border ${
                      isChecked ? 'bg-indigo-50/70 border-indigo-300' : 'bg-slate-50/70 border-slate-200/80'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        const next = isChecked
                          ? correctArr.filter((i) => i !== optIdx)
                          : [...correctArr, optIdx].sort((a, b) => a - b);
                        onChange({ ...ms, correct: next });
                      }}
                      className={`mt-1.5 p-1 rounded-lg cursor-pointer ${
                        isChecked ? 'text-indigo-600' : 'text-slate-400 hover:text-slate-600'
                      }`}
                    >
                      {isChecked ? <CheckSquare className="w-5 h-5" /> : <Square className="w-5 h-5" />}
                    </button>
                    <div className="flex-1 min-w-0">
                      <LCRichEditor
                        value={opt || ''}
                        onChange={(val) => {
                          const next = [...opts];
                          next[optIdx] = val;
                          onChange({ ...ms, options: next });
                        }}
                        outputFormat="markdown"
                        placeholder={`Lựa chọn ${letter}...`}
                        minRows={1}
                        enableMention={false}
                        enableHashtag={false}
                        enableFileUpload={false}
                        showToast={editorToast}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Answer Section: True/False */}
      {question.type === 'truefalse' && (() => {
        const tf = question as TrueFalseQuestion;
        const opts = Array.isArray(tf.options) && tf.options.length > 0 ? tf.options : ['', '', '', ''];
        const answers =
          Array.isArray(tf.correctAnswers) && tf.correctAnswers.length === opts.length
            ? tf.correctAnswers
            : opts.map((_, i) => Boolean(tf.correctAnswers?.[i]));
        return (
          <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Các ý Đúng / Sai (4 ý a, b, c, d)
            </div>
            <div className="space-y-2.5">
              {opts.map((optText, subIdx) => {
                const isTrue = Boolean(answers[subIdx]);
                return (
                  <div
                    key={subIdx}
                    className="flex items-start gap-2.5 p-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70"
                  >
                    <span className="mt-2 text-xs font-bold text-slate-500 w-5 text-center">
                      {String.fromCharCode(97 + subIdx)})
                    </span>
                    <div className="flex-1 min-w-0">
                      <LCRichEditor
                        value={optText || ''}
                        onChange={(val) => {
                          const next = [...opts];
                          next[subIdx] = val;
                          onChange({ ...tf, options: next });
                        }}
                        outputFormat="markdown"
                        placeholder={`Nội dung ý ${String.fromCharCode(97 + subIdx)}...`}
                        minRows={1}
                        enableMention={false}
                        enableHashtag={false}
                        enableFileUpload={false}
                        showToast={editorToast}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const nextAns = [...answers];
                        nextAns[subIdx] = !isTrue;
                        onChange({ ...tf, correctAnswers: nextAns });
                      }}
                      className={`mt-1.5 px-3 py-1 rounded-lg text-xs font-bold shrink-0 cursor-pointer transition-colors ${
                        isTrue ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                      }`}
                    >
                      {isTrue ? 'Đúng' : 'Sai'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Answer Section: Short Answer */}
      {question.type === 'short' && (() => {
        const sa = question as ShortAnswerQuestion;
        return (
          <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-2.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Đáp án đúng
            </label>
            <input
              type="text"
              value={sa.correct || ''}
              onChange={(e) => onChange({ ...sa, correct: e.target.value })}
              placeholder="Nhập đáp án đúng..."
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-400 focus:bg-white"
            />
          </div>
        );
      })()}

      {/* Answer Section: Essay */}
      {question.type === 'essay' && (() => {
        const eq = question as EssayQuestion;
        return (
          <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Hướng dẫn chấm / Đáp án mẫu
              </label>
              <button
                type="button"
                onClick={() => onChange({ ...eq, allowAttachments: !eq.allowAttachments })}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                  eq.allowAttachments
                    ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                {eq.allowAttachments ? 'Cho phép nộp ảnh bài làm' : 'Chỉ nhập chữ'}
              </button>
            </div>
            <LCRichEditor
              value={eq.correct || ''}
              onChange={(val) => onChange({ ...eq, correct: val })}
              outputFormat="markdown"
              placeholder="Nhập nội dung..."
              minRows={2}
              enableMention={false}
              enableHashtag={false}
              showToast={editorToast}
            />
          </div>
        );
      })()}

      {/* Answer Section: Matching */}
      {question.type === 'matching' && (() => {
        const mq = question as MatchingQuestion;
        const pairs = Array.isArray(mq.pairs) ? mq.pairs : [];
        return (
          <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Các cặp nối Cột A — Cột B
              </span>
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...mq,
                    pairs: [...pairs, { id: `p_${Date.now()}`, left: '', right: '' }],
                  })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Thêm cặp
              </button>
            </div>
            <div className="space-y-2">
              {pairs.map((pair, pIdx) => (
                <div key={pair.id || pIdx} className="grid grid-cols-[1fr_1fr_auto] gap-2 items-center">
                  <input
                    type="text"
                    value={pair.left}
                    onChange={(e) => {
                      const next = [...pairs];
                      next[pIdx] = { ...next[pIdx], left: e.target.value };
                      onChange({ ...mq, pairs: next });
                    }}
                    placeholder={`Vế trái ${pIdx + 1}...`}
                    className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-400"
                  />
                  <input
                    type="text"
                    value={pair.right}
                    onChange={(e) => {
                      const next = [...pairs];
                      next[pIdx] = { ...next[pIdx], right: e.target.value };
                      onChange({ ...mq, pairs: next });
                    }}
                    placeholder={`Vế phải ${pIdx + 1}...`}
                    className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-400"
                  />
                  <button
                    type="button"
                    onClick={() => onChange({ ...mq, pairs: pairs.filter((_, i) => i !== pIdx) })}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Answer Section: Cloze */}
      {question.type === 'cloze' && (() => {
        const cq = question as ClozeQuestion;
        const blanks = Array.isArray(cq.blanks) ? cq.blanks : [];
        return (
          <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Chỗ trống [1], [2]... cần điền
              </span>
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...cq,
                    blanks: [...blanks, { id: String(blanks.length + 1), correct: '' }],
                  })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Thêm ô trống
              </button>
            </div>
            <div className="space-y-2">
              {blanks.map((b, bIdx) => (
                <div key={b.id || bIdx} className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-teal-50 text-teal-700 text-xs font-bold">
                    [{b.id || bIdx + 1}]
                  </span>
                  <input
                    type="text"
                    value={b.correct}
                    onChange={(e) => {
                      const next = [...blanks];
                      next[bIdx] = { ...next[bIdx], correct: e.target.value };
                      onChange({ ...cq, blanks: next });
                    }}
                    placeholder="Đáp án đúng..."
                    className="flex-1 px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-400"
                  />
                  <button
                    type="button"
                    onClick={() => onChange({ ...cq, blanks: blanks.filter((_, i) => i !== bIdx) })}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Answer Section: Ordering */}
      {question.type === 'ordering' && (() => {
        const oq = question as OrderingQuestion;
        const items = Array.isArray(oq.items) ? oq.items : [];
        const moveItem = (from: number, dir: -1 | 1) => {
          const to = from + dir;
          if (to < 0 || to >= items.length) return;
          const next = [...items];
          [next[from], next[to]] = [next[to], next[from]];
          onChange({ ...oq, items: next });
        };
        return (
          <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Thứ tự đúng từ trên xuống dưới
              </span>
              <button
                type="button"
                onClick={() =>
                  onChange({ ...oq, items: [...items, { id: `o_${Date.now()}`, text: '' }] })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Thêm bước
              </button>
            </div>
            <div className="space-y-2">
              {items.map((it, iIdx) => (
                <div key={it.id || iIdx} className="flex items-center gap-2">
                  <span className="w-6 text-center text-xs font-bold text-slate-500">{iIdx + 1}.</span>
                  <input
                    type="text"
                    value={it.text}
                    onChange={(e) => {
                      const next = [...items];
                      next[iIdx] = { ...next[iIdx], text: e.target.value };
                      onChange({ ...oq, items: next });
                    }}
                    placeholder={`Mục thứ ${iIdx + 1}...`}
                    className="flex-1 px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-400"
                  />
                  <button
                    type="button"
                    disabled={iIdx === 0}
                    onClick={() => moveItem(iIdx, -1)}
                    className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={iIdx === items.length - 1}
                    onClick={() => moveItem(iIdx, 1)}
                    className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange({ ...oq, items: items.filter((_, i) => i !== iIdx) })}
                    className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Answer Section: Grouping */}
      {question.type === 'grouping' && (() => {
        const gq = question as GroupingQuestion;
        const cats = Array.isArray(gq.categories) ? gq.categories : [];
        const items = Array.isArray(gq.items) ? gq.items : [];
        return (
          <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Nhóm &amp; Mục phân loại
              </span>
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...gq,
                    items: [
                      ...items,
                      { id: `g_${Date.now()}`, text: '', categoryId: cats[0]?.id || 'c1' },
                    ],
                  })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Thêm mục
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {cats.map((c, cIdx) => (
                <input
                  key={c.id}
                  type="text"
                  value={c.name}
                  onChange={(e) => {
                    const next = [...cats];
                    next[cIdx] = { ...next[cIdx], name: e.target.value };
                    onChange({ ...gq, categories: next });
                  }}
                  className="px-2.5 py-1 text-xs font-semibold bg-indigo-50 border border-indigo-200 rounded-lg text-indigo-800"
                />
              ))}
            </div>
            <div className="space-y-2">
              {items.map((it, iIdx) => (
                <div key={it.id || iIdx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={it.text}
                    onChange={(e) => {
                      const next = [...items];
                      next[iIdx] = { ...next[iIdx], text: e.target.value };
                      onChange({ ...gq, items: next });
                    }}
                    placeholder="Nội dung mục..."
                    className="flex-1 px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                  />
                  <div className="flex items-center gap-1">
                    {cats.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          const next = [...items];
                          next[iIdx] = { ...next[iIdx], categoryId: c.id };
                          onChange({ ...gq, items: next });
                        }}
                        className={`px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                          it.categoryId === c.id
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Answer Section: Error Identification */}
      {question.type === 'error_identification' && (() => {
        const eq = question as ErrorIdentificationQuestion;
        const underlines = Array.isArray(eq.underlines) ? eq.underlines : [];
        return (
          <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Các phần gạch chân (Chọn phần chứa lỗi sai)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {underlines.map((u, uIdx) => (
                <div
                  key={u.id}
                  className={`flex items-center gap-2 p-2 rounded-xl border ${
                    u.isError ? 'bg-rose-50/70 border-rose-300' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...eq,
                        underlines: underlines.map((item, idx) => ({
                          ...item,
                          isError: idx === uIdx,
                        })),
                      })
                    }
                    className={`w-7 h-7 rounded-lg text-xs font-bold shrink-0 cursor-pointer ${
                      u.isError ? 'bg-rose-600 text-white' : 'bg-white border border-slate-300 text-slate-600'
                    }`}
                  >
                    {u.id}
                  </button>
                  <input
                    type="text"
                    value={u.text}
                    onChange={(e) => {
                      const next = [...underlines];
                      next[uIdx] = { ...next[uIdx], text: e.target.value };
                      onChange({ ...eq, underlines: next });
                    }}
                    placeholder={`Phần gạch chân ${u.id}...`}
                    className="flex-1 px-2.5 py-1 text-xs bg-white border border-slate-200 rounded-lg"
                  />
                </div>
              ))}
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Đáp án sửa lại cho đúng
              </label>
              <input
                type="text"
                value={eq.correctCorrection || ''}
                onChange={(e) => onChange({ ...eq, correctCorrection: e.target.value })}
                placeholder="Từ / cụm từ sửa lại..."
                className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
          </div>
        );
      })()}

      {/* Explanation Card */}
      <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-2.5">
        <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Lời giải chi tiết
        </label>
        <LCRichEditor
          value={question.explanation || ''}
          onChange={(val) => onChange({ ...question, explanation: val })}
          outputFormat="markdown"
          placeholder="Nhập nội dung..."
          minRows={2}
          enableMention={false}
          enableHashtag={false}
          showToast={editorToast}
        />
      </div>
    </div>
  );
};
