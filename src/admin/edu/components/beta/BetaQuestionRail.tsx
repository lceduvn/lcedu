import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2, ArrowUp, ArrowDown, FileQuestion } from 'lucide-react';
import type { Question, QuestionType } from '../../types';

interface BetaQuestionRailProps {
  questions: Question[];
  activeIndex: number;
  onSelect: (index: number) => void;
  onAdd: (type: QuestionType) => void;
  onMove: (index: number, direction: 'up' | 'down') => void;
  onDelete: (index: number) => void;
}

const TYPE_SHORT_LABELS: Record<QuestionType, string> = {
  multiple: 'TN',
  truefalse: 'Đ/S',
  short: 'Ngắn',
  essay: 'TL',
  matching: 'Nối',
  cloze: 'Khuyết',
  ordering: 'Xếp',
  multiselect: 'Nhiều',
  grouping: 'Nhóm',
  error_identification: 'Lỗi',
};

const LEVEL_STYLES: Record<string, string> = {
  nhan_biet: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  thong_hieu: 'bg-sky-50 text-sky-700 border-sky-200',
  van_dung: 'bg-amber-50 text-amber-700 border-amber-200',
  van_dung_cao: 'bg-rose-50 text-rose-700 border-rose-200',
};

const LEVEL_LABELS: Record<string, string> = {
  nhan_biet: 'NB',
  thong_hieu: 'TH',
  van_dung: 'VD',
  van_dung_cao: 'VDC',
};

export const BetaQuestionRail: React.FC<BetaQuestionRailProps> = ({
  questions,
  activeIndex,
  onSelect,
  onAdd,
  onMove,
  onDelete,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | QuestionType>('all');

  const typeCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: questions.length,
      multiple: 0,
      truefalse: 0,
      short: 0,
      essay: 0,
    };
    questions.forEach((item) => {
      if (counts[item.type] !== undefined) {
        counts[item.type] += 1;
      }
    });
    return counts;
  }, [questions]);

  const addType: QuestionType = typeFilter === 'all' ? 'multiple' : typeFilter;

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return questions
      .map((item, idx) => ({ item, idx }))
      .filter(({ item, idx }) => {
        if (typeFilter !== 'all' && item.type !== typeFilter) return false;
        if (!q) return true;
        const text = (item.question || '').toLowerCase();
        return text.includes(q) || `câu ${idx + 1}`.includes(q);
      });
  }, [questions, searchTerm, typeFilter]);

  return (
    <aside className="w-72 shrink-0 border-r border-slate-200/80 bg-slate-50/70 flex flex-col h-full min-h-0 overflow-hidden">
      {/* Search + Separate Add Button & Filter Bar */}
      <div className="shrink-0 p-3 border-b border-slate-200/80 space-y-2.5 bg-white">
        <div className="flex items-center gap-1.5">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm câu hỏi..."
              className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-400 focus:bg-white transition-colors"
            />
          </div>
          <button
            type="button"
            onClick={() => onAdd(addType)}
            aria-label="Thêm câu hỏi mới"
            title={`Thêm câu ${TYPE_SHORT_LABELS[addType] || ''}`}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 text-[11px] font-semibold shadow-xs transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm</span>
          </button>
        </div>

        {/* Dedicated Type Filter Bar */}
        <div className="grid grid-cols-5 gap-1 p-0.5 bg-slate-100 rounded-xl" role="tablist" aria-label="Lọc loại câu hỏi">
          <button
            type="button"
            role="tab"
            aria-selected={typeFilter === 'all'}
            onClick={() => setTypeFilter('all')}
            className={`py-1 px-1 rounded-lg text-[10px] font-semibold transition-colors cursor-pointer truncate ${
              typeFilter === 'all'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Tất cả
          </button>
          {(['multiple', 'truefalse', 'short', 'essay'] as QuestionType[]).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={typeFilter === t}
              onClick={() => setTypeFilter(t)}
              title={`${TYPE_SHORT_LABELS[t]} (${typeCounts[t] || 0})`}
              className={`py-1 px-1 rounded-lg text-[10px] font-semibold transition-colors cursor-pointer truncate ${
                typeFilter === t
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {TYPE_SHORT_LABELS[t]}
              {typeCounts[t] > 0 ? ` (${typeCounts[t]})` : ''}
            </button>
          ))}
        </div>
      </div>

      {/* Question List */}
      <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-1.5">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 px-4 text-center text-slate-400">
            <FileQuestion className="w-8 h-8 mb-2 opacity-60" />
            <p className="text-xs font-medium text-slate-500">
              {questions.length === 0 ? 'Chưa có câu hỏi nào' : 'Không có câu hỏi phù hợp'}
            </p>
            <div className="mt-3 flex items-center gap-2">
              {questions.length > 0 && typeFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => {
                    setTypeFilter('all');
                    setSearchTerm('');
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
                >
                  Xem tất cả
                </button>
              )}
              <button
                type="button"
                onClick={() => onAdd(addType)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {questions.length === 0 ? 'Thêm câu đầu tiên' : `Thêm ${TYPE_SHORT_LABELS[addType]}`}
              </button>
            </div>
          </div>
        ) : (
          filtered.map(({ item, idx }) => {
            const isActive = idx === activeIndex;
            const levelKey = item.cognitiveLevel || 'nhan_biet';
            const plainText = (item.question || '').replace(/[#*$\\]/g, '').trim();

            return (
              <div
                key={item.id || idx}
                onClick={() => onSelect(idx)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') onSelect(idx);
                }}
                className={`group relative rounded-xl p-2.5 border transition-all cursor-pointer ${
                  isActive
                    ? 'bg-white border-indigo-400 shadow-xs ring-1 ring-indigo-500/20'
                    : 'bg-white/60 border-slate-200/70 hover:bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 mb-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`inline-flex items-center justify-center w-5 h-5 rounded-md text-[11px] font-bold ${
                        isActive ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700">
                      {TYPE_SHORT_LABELS[item.type] || item.type}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                        LEVEL_STYLES[levelKey] || 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      {LEVEL_LABELS[levelKey] || 'NB'}
                    </span>
                  </div>

                  {/* Quick hover actions */}
                  <div
                    className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => onMove(idx, 'up')}
                      aria-label="Di chuyển lên"
                      className="p-1 rounded hover:bg-slate-100 text-slate-500 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === questions.length - 1}
                      onClick={() => onMove(idx, 'down')}
                      aria-label="Di chuyển xuống"
                      className="p-1 rounded hover:bg-slate-100 text-slate-500 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(idx)}
                      aria-label="Xóa câu hỏi"
                      className="p-1 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                  {plainText || <span className="italic text-slate-400">Chưa nhập nội dung câu hỏi...</span>}
                </p>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
