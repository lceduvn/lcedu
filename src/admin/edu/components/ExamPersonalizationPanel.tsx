import React, { useState } from 'react';
import { X, Settings2, ALargeSmall, Sun, Clock, Eye, RotateCcw, ChevronDown } from 'lucide-react';
import {
  ExamPersonalization,
  loadExamPrefs,
  saveExamPrefs,
  resetExamPrefs,
  EXAM_DEFAULTS,
} from '../services/examPersonalization';

interface ExamPersonalizationPanelProps {
  onClose: () => void;
  onPrefsChange?: (prefs: ExamPersonalization) => void;
}

export function ExamPersonalizationPanel({ onClose, onPrefsChange }: ExamPersonalizationPanelProps) {
  const [prefs, setPrefs] = useState<ExamPersonalization>(loadExamPrefs);

  const update = (partial: Partial<ExamPersonalization>) => {
    const updated = saveExamPrefs(partial);
    setPrefs(updated);
    if (onPrefsChange) onPrefsChange(updated);
  };

  const handleReset = () => {
    const defaults = resetExamPrefs();
    setPrefs(defaults);
    if (onPrefsChange) onPrefsChange(defaults);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-lg p-5 w-full max-w-sm mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-black text-slate-800 flex items-center gap-2">
          <Settings2 size={15} className="text-blue-600" />
          Tùy chỉnh bài kiểm tra
        </h3>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500 hover:text-slate-700 cursor-pointer px-2 py-1 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <RotateCcw size={10} />
            <span>Mặc định</span>
          </button>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 cursor-pointer p-0.5 rounded">
            <X size={14} />
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {/* Font size */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-extrabold text-slate-600 flex items-center gap-1.5">
            <ALargeSmall size={11} className="text-slate-500" />
            Cỡ chữ câu hỏi
          </label>
          <div className="flex gap-2">
            {(['sm', 'base', 'lg'] as const).map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => update({ fontSize: val })}
                className={`flex-1 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                  prefs.fontSize === val
                    ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-blue-300'
                }`}
              >
                {val === 'sm' ? 'Nhỏ' : val === 'base' ? 'Vừa' : 'Lớn'}
              </button>
            ))}
          </div>
        </div>

        {/* Theme */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-extrabold text-slate-600 flex items-center gap-1.5">
            <Sun size={11} className="text-slate-500" />
            Giao diện
          </label>
          <div className="flex gap-2">
            {(['light', 'dark'] as const).map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => update({ theme: val })}
                className={`flex-1 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                  prefs.theme === val
                    ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-blue-300'
                }`}
              >
                {val === 'light' ? '☀️ Sáng' : '🌙 Tối'}
              </button>
            ))}
          </div>
        </div>

        {/* Warn seconds */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-extrabold text-slate-600 flex items-center gap-1.5">
            <Clock size={11} className="text-slate-500" />
            Cảnh báo khi còn
          </label>
          <select
            value={prefs.warnAtSeconds}
            onChange={(e) => update({ warnAtSeconds: Number(e.target.value) })}
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white cursor-pointer"
          >
            <option value={30}>30 giây</option>
            <option value={60}>60 giây</option>
            <option value={120}>2 phút</option>
            <option value={300}>5 phút</option>
          </select>
        </div>

        {/* Toggles */}
        <div className="grid grid-cols-1 gap-2">
          {/* showTimer */}
          <label className="flex items-center gap-2 cursor-pointer p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors">
            <input
              type="checkbox"
              checked={prefs.showTimer}
              onChange={(e) => update({ showTimer: e.target.checked })}
              className="rounded text-blue-600 focus:ring-blue-500 w-3.5 h-3.5"
            />
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
              <Clock size={11} className="text-slate-500" />
              Hiển thị đồng hồ đếm ngược
            </div>
          </label>

          {/* highlightCorrect */}
          <label className="flex items-center gap-2 cursor-pointer p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors">
            <input
              type="checkbox"
              checked={prefs.highlightCorrect}
              onChange={(e) => update({ highlightCorrect: e.target.checked })}
              className="rounded text-blue-600 focus:ring-blue-500 w-3.5 h-3.5"
            />
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
              <Eye size={11} className="text-green-500" />
              Tô màu câu đúng / sai khi xem kết quả
            </div>
          </label>

          {/* compactMode */}
          <label className="flex items-center gap-2 cursor-pointer p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors">
            <input
              type="checkbox"
              checked={prefs.compactMode}
              onChange={(e) => update({ compactMode: e.target.checked })}
              className="rounded text-blue-600 focus:ring-blue-500 w-3.5 h-3.5"
            />
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
              <ChevronDown size={11} className="text-slate-500" />
              Chế độ thu gọn
            </div>
          </label>
        </div>
      </div>
    </div>
  );
}
