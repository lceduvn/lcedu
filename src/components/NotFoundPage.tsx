import React from 'react';
import { Home, Compass, ArrowLeft, Search, HelpCircle, FileQuestion } from 'lucide-react';

interface NotFoundProps {
  currentPath?: string;
  onGoHome?: () => void;
}

export const NotFoundPage: React.FC<NotFoundProps> = ({ currentPath, onGoHome }) => {
  const handleHomeClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (onGoHome) {
      onGoHome();
    } else if (typeof (window as any).navigateTo === 'function') {
      (window as any).navigateTo('/');
    } else {
      window.location.href = '/';
    }
  };

  const handleBackClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (window.history.length > 1) {
      window.history.back();
    } else {
      handleHomeClick(e);
    }
  };

  const displayPath = currentPath || (typeof window !== 'undefined' ? window.location.pathname : '');

  return (
    <div className="flex-1 w-full min-h-[calc(100vh-54px)] flex flex-col items-center justify-center p-4 sm:p-6 md:p-8 bg-transparent select-none">
      {/* Decorative ambient background glows */}
      <div className="relative w-full max-w-xl mx-auto flex flex-col items-center text-center">
        <div className="absolute -top-24 -left-20 w-72 h-72 bg-blue-400/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-20 -right-20 w-72 h-72 bg-indigo-400/10 rounded-full blur-3xl pointer-events-none" />

        {/* Floating Badge / Icon Hero */}
        <div className="relative mb-6">
          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-gradient-to-tr from-blue-600 to-indigo-500 shadow-xl shadow-blue-500/25 flex items-center justify-center text-white ring-8 ring-blue-50">
            <FileQuestion className="w-12 h-12 sm:w-14 sm:h-14 stroke-[1.75]" />
          </div>
          <div className="absolute -bottom-2 -right-2 px-2.5 py-1 bg-amber-500 text-white text-xs font-black tracking-wider uppercase rounded-full shadow-md">
            404
          </div>
        </div>

        {/* Large 404 Headline */}
        <div className="text-6xl sm:text-7xl md:text-8xl font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-500 tracking-tight leading-none mb-3">
          404
        </div>

        <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-slate-800 tracking-tight mb-3">
          Không tìm thấy trang yêu cầu
        </h1>

        <p className="text-sm sm:text-base text-slate-500 max-w-md mx-auto mb-5 leading-relaxed font-medium">
          Đường dẫn bạn đang truy cập không tồn tại hoặc đã được chuyển sang địa chỉ mới trên LC Edu.
        </p>

        {/* Path tag indicator if available */}
        {displayPath && displayPath !== '/' && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-600 text-xs font-mono mb-8 max-w-full overflow-hidden text-ellipsis whitespace-nowrap">
            <span className="w-2 h-2 rounded-full bg-red-400 shrink-0" />
            <span className="truncate">{displayPath}</span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-3 w-full max-w-md">
          <button
            type="button"
            onClick={handleHomeClick}
            className="flex-1 min-w-[150px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-bold text-sm shadow-lg shadow-blue-600/25 transition-all cursor-pointer"
          >
            <Home className="w-4 h-4" />
            Về trang chủ
          </button>

          <button
            type="button"
            onClick={handleBackClick}
            className="flex-1 min-w-[150px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-white hover:bg-slate-50 active:scale-95 text-slate-700 font-bold text-sm border border-slate-200 shadow-sm transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Quay lại
          </button>
        </div>

        {/* Quick Nav Suggestions */}
        <div className="mt-10 pt-8 border-t border-slate-200/80 w-full">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
            Gợi ý truy cập nhanh
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-semibold text-blue-600">
            <a
              href="/timetable/"
              onClick={(e) => {
                e.preventDefault();
                if (typeof (window as any).navigateTo === 'function') (window as any).navigateTo('/timetable/');
                else window.location.href = '/timetable/';
              }}
              className="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 transition-colors"
            >
              Thời khóa biểu
            </a>
            <a
              href="/exam/"
              onClick={(e) => {
                e.preventDefault();
                if (typeof (window as any).navigateTo === 'function') (window as any).navigateTo('/exam/');
                else window.location.href = '/exam/';
              }}
              className="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 transition-colors"
            >
              Khảo thí & Ôn luyện
            </a>
            <a
              href="/status/"
              onClick={(e) => {
                e.preventDefault();
                if (typeof (window as any).navigateTo === 'function') (window as any).navigateTo('/status/');
                else window.location.href = '/status/';
              }}
              className="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 transition-colors"
            >
              Status LC
            </a>
            <a
              href="/physics-lab/"
              onClick={(e) => {
                e.preventDefault();
                if (typeof (window as any).navigateTo === 'function') (window as any).navigateTo('/physics-lab/');
                else window.location.href = '/physics-lab/';
              }}
              className="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 transition-colors"
            >
              Thí nghiệm Vật lý
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NotFoundPage;
