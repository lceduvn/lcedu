import React, { useState, useEffect } from 'react';
import { EyeOff, Eye, X, Lock } from 'lucide-react';
import type { LearnLesson } from '../types';

interface HideLessonModalProps {
  isOpen: boolean;
  lesson: LearnLesson | null;
  onClose: () => void;
  onConfirm: (lessonId: string, shouldHide: boolean) => void;
}

export const HideLessonModal: React.FC<HideLessonModalProps> = ({
  isOpen,
  lesson,
  onClose,
  onConfirm,
}) => {
  const [shouldHide, setShouldHide] = useState<boolean>(true);

  useEffect(() => {
    if (lesson) {
      setShouldHide(Boolean(lesson.isHidden));
    }
  }, [lesson, isOpen]);

  if (!isOpen || !lesson) return null;

  const handleConfirm = () => {
    onConfirm(lesson.id, shouldHide);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200/90 overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 flex items-start justify-between bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                !shouldHide
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-amber-100 text-amber-700'
              }`}
            >
              {!shouldHide ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">Cài Đặt Chế Độ Ẩn Bài Học</h3>
              <p className="text-xs text-slate-500 font-medium truncate max-w-[220px]">
                {lesson.title}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-all cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4 text-xs">
          <div className="space-y-2.5">
            <label
              onClick={() => setShouldHide(false)}
              className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                !shouldHide
                  ? 'bg-emerald-50/80 border-emerald-500 text-emerald-950 font-bold'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <input
                type="radio"
                name="hideLessonOption"
                checked={!shouldHide}
                onChange={() => setShouldHide(false)}
                className="mt-0.5"
              />
              <div>
                <span className="font-extrabold block">Công khai hiển thị</span>
                <span className="text-[11px] text-slate-500 font-normal">
                  Học sinh và cộng đồng có thể tìm kiếm và xem bài học tại Cổng /learn.
                </span>
              </div>
            </label>

            <label
              onClick={() => setShouldHide(true)}
              className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                shouldHide
                  ? 'bg-amber-50/80 border-amber-500 text-amber-950 font-bold'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <input
                type="radio"
                name="hideLessonOption"
                checked={shouldHide}
                onChange={() => setShouldHide(true)}
                className="mt-0.5"
              />
              <div>
                <span className="font-extrabold block">Tạm thời ẩn bài học</span>
                <span className="text-[11px] text-slate-500 font-normal">
                  Ẩn khỏi kho tài liệu chung. Chỉ tác giả và quản trị viên mới thấy được bài này.
                </span>
              </div>
            </label>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-slate-600 font-bold hover:bg-slate-200 transition cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-extrabold rounded-xl shadow-xs transition cursor-pointer"
          >
            Lưu cài đặt
          </button>
        </div>
      </div>
    </div>
  );
};
