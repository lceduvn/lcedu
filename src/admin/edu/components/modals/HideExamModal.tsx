import React, { useState, useEffect } from 'react';
import { EyeOff, Eye, X, CheckCircle2, Lock, Globe } from 'lucide-react';
import type { QuizRecord } from '../../types';

export type ExamHideMode = 'unhide' | 'standard' | 'strict';

interface HideExamModalProps {
  isOpen: boolean;
  quiz: QuizRecord | null;
  onClose: () => void;
  onConfirm: (
    quizId: string,
    shouldHide: boolean,
    hideLevel: 'standard' | 'strict',
    allowTakeWhenHidden: boolean
  ) => void;
}

export const HideExamModal: React.FC<HideExamModalProps> = ({
  isOpen,
  quiz,
  onClose,
  onConfirm,
}) => {
  const [hideMode, setHideMode] = useState<ExamHideMode>('standard');
  const [allowTakeWhenHidden, setAllowTakeWhenHidden] = useState<boolean>(false);

  useEffect(() => {
    if (quiz) {
      const isQuizHidden = Boolean(quiz.isHidden || quiz.quizData?.isHidden);
      const isStrict = String(quiz.hideLevel || quiz.quizData?.hideLevel || '').toLowerCase().trim() === 'strict';
      if (isQuizHidden) {
        setHideMode(isStrict ? 'strict' : 'standard');
      } else {
        // Mặc định khi bấm ẩn đề: chọn Ẩn tiêu chuẩn, nhưng vẫn có ô Hủy ẩn (Công khai)
        setHideMode('standard');
      }
      setAllowTakeWhenHidden(Boolean(quiz.allowTakeWhenHidden ?? quiz.quizData?.allowTakeWhenHidden));
    }
  }, [quiz, isOpen]);

  if (!isOpen || !quiz) return null;

  const handleConfirm = () => {
    if (hideMode === 'unhide') {
      onConfirm(quiz.id, false, 'standard', false);
    } else {
      onConfirm(quiz.id, true, hideMode, allowTakeWhenHidden);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200/90 overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 flex items-start justify-between bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                hideMode === 'unhide'
                  ? 'bg-emerald-100 text-emerald-700'
                  : hideMode === 'strict'
                  ? 'bg-rose-100 text-rose-700'
                  : 'bg-amber-100 text-amber-700'
              }`}
            >
              {hideMode === 'unhide' ? (
                <Eye className="w-5 h-5" />
              ) : hideMode === 'strict' ? (
                <Lock className="w-5 h-5" />
              ) : (
                <EyeOff className="w-5 h-5" />
              )}
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">Cài Đặt Chế Độ Ẩn Đề Thi</h3>
              <p className="text-xs text-slate-500 font-medium">
                Mã đề: <span className="font-mono font-bold text-slate-700">{quiz.id}</span> • {quiz.title || quiz.quizData?.title || 'Đề thi'}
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
          {/* Level Selection */}
          <div className="space-y-2">
            <label className="block text-[11px] font-extrabold text-slate-600 uppercase tracking-wider">
              Chọn cấp độ ẩn đề thi
            </label>

            <div className="grid grid-cols-1 gap-2.5">
              {/* Option 0: Hủy ẩn (Công khai) */}
              <label
                className={`relative flex items-start gap-3 p-3.5 rounded-xl border-2 transition-all cursor-pointer ${
                  hideMode === 'unhide'
                    ? 'border-emerald-600 bg-emerald-50/50 text-slate-900 shadow-xs'
                    : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
                }`}
              >
                <input
                  type="radio"
                  name="hideMode"
                  value="unhide"
                  checked={hideMode === 'unhide'}
                  onChange={() => setHideMode('unhide')}
                  className="mt-0.5 text-emerald-600 focus:ring-emerald-500"
                />
                <div className="space-y-1 flex-1">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-slate-900 text-xs flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Hủy ẩn (Công khai đề thi)</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                      Công khai
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Hủy tạm ẩn và hiển thị đề thi bình thường trên Cổng khảo thí cho tất cả học sinh, giáo viên và khách vãng lai.
                  </p>
                </div>
              </label>

              {/* Option 1: Standard */}
              <label
                className={`relative flex items-start gap-3 p-3.5 rounded-xl border-2 transition-all cursor-pointer ${
                  hideMode === 'standard'
                    ? 'border-blue-600 bg-blue-50/50 text-slate-900 shadow-xs'
                    : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
                }`}
              >
                <input
                  type="radio"
                  name="hideMode"
                  value="standard"
                  checked={hideMode === 'standard'}
                  onChange={() => setHideMode('standard')}
                  className="mt-0.5 text-blue-600 focus:ring-blue-500"
                />
                <div className="space-y-1 flex-1">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-slate-900 text-xs flex items-center gap-1.5">
                      <EyeOff className="w-3.5 h-3.5 text-blue-600" />
                      <span>1. Ẩn tiêu chuẩn</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">
                      Khuyên dùng
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Chỉ ẩn với học sinh và khách vãng lai. Quản trị viên và Giáo viên sở hữu đề vẫn thấy trên Cổng khảo thí để kiểm tra và xem trước.
                  </p>
                </div>
              </label>

              {/* Option 2: Strict */}
              <label
                className={`relative flex items-start gap-3 p-3.5 rounded-xl border-2 transition-all cursor-pointer ${
                  hideMode === 'strict'
                    ? 'border-amber-600 bg-amber-50/50 text-slate-900 shadow-xs'
                    : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
                }`}
              >
                <input
                  type="radio"
                  name="hideMode"
                  value="strict"
                  checked={hideMode === 'strict'}
                  onChange={() => setHideMode('strict')}
                  className="mt-0.5 text-amber-600 focus:ring-amber-500"
                />
                <div className="space-y-1 flex-1">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-slate-900 text-xs flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-amber-600" />
                      <span>2. Ẩn triệt để (Cấp cao)</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                      Ẩn hoàn toàn
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Không hiển thị trên giao diện Cổng khảo thí đối với bất kỳ ai (kể cả Admin và Giáo viên). Đề thi chỉ xuất hiện trong trang Quản lý / Biên soạn này.
                  </p>
                </div>
              </label>
            </div>
          </div>

          {/* Option: Allow taking when hidden / Info when unhidden */}
          <div className="pt-2 border-t border-slate-100">
            {hideMode !== 'unhide' ? (
              <label
                className={`flex items-start gap-3 p-3 rounded-xl border transition-all cursor-pointer ${
                  allowTakeWhenHidden
                    ? 'border-emerald-300 bg-emerald-50/50'
                    : 'border-slate-200 bg-slate-50/60 hover:bg-slate-50'
                }`}
              >
                <input
                  type="checkbox"
                  checked={allowTakeWhenHidden}
                  onChange={(e) => setAllowTakeWhenHidden(e.target.checked)}
                  className="mt-0.5 rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                />
                <div className="space-y-0.5 flex-1">
                  <span className="font-extrabold text-slate-900 text-xs">
                    Cho phép làm bài khi đang ẩn
                  </span>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Học sinh vẫn có thể vào làm bài nếu có đường link trực tiếp hoặc mã đề thi, bất kể đề đang ẩn ở chế độ nào.
                  </p>
                </div>
              </label>
            ) : (
              <div className="flex items-center gap-2 p-3 rounded-xl border border-emerald-200 bg-emerald-50/50 text-[11px] text-emerald-800 font-medium">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Đề thi ở chế độ công khai sẽ hiển thị bình thường trên Cổng khảo thí và cho phép mọi học sinh làm bài.</span>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2">
          <div className="text-[11px] text-slate-500 font-medium hidden sm:block">
            Hiện tại: {(quiz.isHidden || quiz.quizData?.isHidden) ? (
              <span className="font-bold text-amber-600">
                Đang ẩn {((quiz.hideLevel || quiz.quizData?.hideLevel) === 'strict' ? '(Triệt để)' : '(Tiêu chuẩn)')}
              </span>
            ) : (
              <span className="font-bold text-emerald-600">Đang công khai</span>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200/80 transition-all cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className={`px-5 py-2 rounded-xl text-xs font-extrabold text-white shadow-sm transition-all cursor-pointer flex items-center gap-1.5 ${
                hideMode === 'unhide'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-amber-600 hover:bg-amber-700'
              }`}
            >
              {hideMode === 'unhide' ? (
                <>
                  <Eye className="w-3.5 h-3.5" />
                  <span>Xác nhận hủy ẩn (Hiện đề)</span>
                </>
              ) : (
                <>
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>Xác nhận ẩn đề</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
