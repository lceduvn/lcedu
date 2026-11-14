import React, { useState } from 'react';
import { X, Settings2, LayoutList, ALargeSmall, Eye, Bot, MessageCircle, User, RotateCcw } from 'lucide-react';
import {
  StatusPersonalization,
  loadStatusPrefs,
  saveStatusPrefs,
  resetStatusPrefs,
  ACCENT_COLORS,
} from '../services/statusPersonalization';

interface StatusPersonalizationPanelProps {
  onClose: () => void;
  onPrefsChange: (prefs: StatusPersonalization) => void;
}

export function StatusPersonalizationPanel({ onClose, onPrefsChange }: StatusPersonalizationPanelProps) {
  const [prefs, setPrefs] = useState<StatusPersonalization>(loadStatusPrefs);

  const update = (partial: Partial<StatusPersonalization>) => {
    const updated = saveStatusPrefs(partial);
    setPrefs(updated);
    onPrefsChange(updated);
  };

  const handleReset = () => {
    const defaults = resetStatusPrefs();
    setPrefs(defaults);
    onPrefsChange(defaults);
  };

  return (
    <div className="shrink-0 bg-white border-b border-slate-200 shadow-sm">
      <div className="max-w-2xl mx-auto px-4 py-3">
        {/* Header */}
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
            <Settings2 size={13} className="text-blue-600" />
            Cá nhân hóa bảng tin
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500 hover:text-slate-700 cursor-pointer px-2 py-1 rounded-lg hover:bg-slate-100 transition-colors"
              title="Đặt lại mặc định"
            >
              <RotateCcw size={11} />
              <span>Mặc định</span>
            </button>
            <button onClick={onClose} className="text-slate-400 hover:text-slate-600 cursor-pointer p-0.5 rounded">
              <X size={14} />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Layout */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-extrabold text-slate-600 flex items-center gap-1">
              <LayoutList size={11} /> Bố cục bảng tin
            </label>
            <div className="flex gap-2">
              {(['single', 'compact'] as const).map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => update({ feedLayout: val })}
                  className={`flex-1 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                    prefs.feedLayout === val
                      ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-blue-300'
                  }`}
                >
                  {val === 'single' ? '1 cột' : 'Thu gọn'}
                </button>
              ))}
            </div>
          </div>

          {/* Font size */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-extrabold text-slate-600 flex items-center gap-1">
              <ALargeSmall size={11} /> Cỡ chữ nội dung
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

          {/* Accent color */}
          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-[11px] font-extrabold text-slate-600">Màu chủ đề</label>
            <div className="flex gap-2">
              {(Object.entries(ACCENT_COLORS) as [StatusPersonalization['accentColor'], typeof ACCENT_COLORS[keyof typeof ACCENT_COLORS]][]).map(([key, color]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => update({ accentColor: key })}
                  title={color.label}
                  className={`w-7 h-7 rounded-full border-2 transition-all cursor-pointer ${color.bg} ${
                    prefs.accentColor === key ? 'ring-2 ring-offset-1 ' + color.ring + ' scale-110' : 'border-transparent opacity-70 hover:opacity-100 hover:scale-105'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Toggles */}
          <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
            {/* showViewCount */}
            <label className="flex items-center gap-2 cursor-pointer p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors">
              <input
                type="checkbox"
                checked={prefs.showViewCount}
                onChange={(e) => update({ showViewCount: e.target.checked })}
                className="rounded text-blue-600 focus:ring-blue-500 w-3.5 h-3.5"
              />
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                <Eye size={11} className="text-slate-500" />
                Hiển thị lượt xem
              </div>
            </label>

            {/* showLCAIBanner */}
            <label className="flex items-center gap-2 cursor-pointer p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors">
              <input
                type="checkbox"
                checked={prefs.showLCAIBanner}
                onChange={(e) => update({ showLCAIBanner: e.target.checked })}
                className="rounded text-blue-600 focus:ring-blue-500 w-3.5 h-3.5"
              />
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                <Bot size={11} className="text-indigo-500" />
                Banner gợi ý @LCAI
              </div>
            </label>

            {/* autoExpandComments */}
            <label className="flex items-center gap-2 cursor-pointer p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors">
              <input
                type="checkbox"
                checked={prefs.autoExpandComments}
                onChange={(e) => update({ autoExpandComments: e.target.checked })}
                className="rounded text-blue-600 focus:ring-blue-500 w-3.5 h-3.5"
              />
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                <MessageCircle size={11} className="text-slate-500" />
                Mở bình luận khi vào link
              </div>
            </label>

            {/* hideOwnPosts */}
            <label className="flex items-center gap-2 cursor-pointer p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors">
              <input
                type="checkbox"
                checked={prefs.hideOwnPosts}
                onChange={(e) => update({ hideOwnPosts: e.target.checked })}
                className="rounded text-blue-600 focus:ring-blue-500 w-3.5 h-3.5"
              />
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                <User size={11} className="text-slate-500" />
                Ẩn bài của tôi khỏi feed
              </div>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
