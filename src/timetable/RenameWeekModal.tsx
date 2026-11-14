import React, { useState, useEffect, useRef } from 'react';
import { X, Check, Edit3, Sparkles } from 'lucide-react';

interface RenameWeekModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentTitle: string;
  weekNumber: number;
  onConfirm: (newTitle: string) => void;
}

export const RenameWeekModal: React.FC<RenameWeekModalProps> = ({
  isOpen,
  onClose,
  currentTitle,
  weekNumber,
  onConfirm,
}) => {
  const [title, setTitle] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      const initial = currentTitle || `Tuần ${weekNumber}`;
      setTitle(initial);
      setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus();
          inputRef.current.select();
        }
      }, 50);
    }
  }, [isOpen, currentTitle, weekNumber]);

  if (!isOpen) return null;

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const finalTitle = title.trim();
    onConfirm(finalTitle);
    onClose();
  };

  const suggestions = [
    `Tuần ${weekNumber}`,
    'Tuần ôn thi',
    'Tuần kiểm tra',
    'Tuần thi HKI',
    'Tuần thi HKII',
    'Tuần khai giảng',
    'Tuần ngoại khóa',
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
              <Edit3 size={16} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800">Đổi tên tuần</h3>
              <p className="text-[11px] text-slate-500">
                Tuần thứ {weekNumber} trong thời khóa biểu
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Tên tuần mới
            </label>
            <input
              ref={inputRef}
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`VD: Tuần ${weekNumber}, Tuần ôn tập...`}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 focus:border-blue-500 focus:bg-white rounded-xl text-sm font-medium text-slate-900 outline-none focus:ring-2 focus:ring-blue-500/20 transition-all shadow-inner"
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  onClose();
                } else if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
            />
          </div>

          {/* Quick chips */}
          <div>
            <div className="flex items-center gap-1 text-[11px] font-bold text-slate-400 mb-2">
              <Sparkles size={12} className="text-amber-500" />
              <span>Gợi ý tên nhanh một chạm:</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((sug) => (
                <button
                  key={sug}
                  type="button"
                  onClick={() => {
                    setTitle(sug);
                    if (inputRef.current) inputRef.current.focus();
                  }}
                  className={`text-xs px-2.5 py-1 rounded-lg border font-medium transition-all ${
                    title === sug
                      ? 'bg-blue-50 border-blue-300 text-blue-700 font-bold'
                      : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-600 hover:text-slate-800'
                  }`}
                >
                  {sug}
                </button>
              ))}
            </div>
          </div>

          {/* Footer buttons */}
          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl text-xs font-semibold transition-colors"
            >
              Hủy
            </button>
            <button
              type="submit"
              onClick={handleSubmit}
              className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors"
            >
              <Check size={14} />
              <span>Đổi tên</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
