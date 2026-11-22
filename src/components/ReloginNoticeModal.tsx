import React, { useState, useEffect } from 'react';
import { LogOut, AlertTriangle, X, ShieldAlert, ArrowRight, RefreshCw } from 'lucide-react';

interface ReloginNoticeModalProps {
  isOpen: boolean;
  onClose: () => void;
  errorMessage?: string;
  sourceContext?: string;
}

export const ReloginNoticeModal: React.FC<ReloginNoticeModalProps> = ({
  isOpen,
  onClose,
  errorMessage,
  sourceContext,
}) => {
  const [countdown, setCountdown] = useState(5);
  const [canClose, setCanClose] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setCountdown(5);
      setCanClose(false);
      setIsLoggingOut(false);
      return;
    }

    setCountdown(5);
    setCanClose(false);

    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setCanClose(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isOpen]);

  if (!isOpen) return null;

  const handleLogoutAndRelogin = async () => {
    setIsLoggingOut(true);
    try {
      if ((window as any).canonicalAuth && typeof (window as any).canonicalAuth.logout === 'function') {
        try { await (window as any).canonicalAuth.logout(); } catch (_) {}
      }
      if ((window as any).firebaseAuth) {
        try {
          const { signOut } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js');
          await signOut((window as any).firebaseAuth);
        } catch (_) {}
      }
      if ((window as any).NDAccounts) {
        try { (window as any).NDAccounts.removeAllAccounts(); } catch (_) {}
      }
      localStorage.removeItem('nd_user');
      localStorage.removeItem('lc_user');
      localStorage.removeItem('nd_accounts');
      localStorage.removeItem('lc_accounts');
      localStorage.removeItem('nd_active_index');
    } catch (_) {}

    const redirectUrl = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.href = `/auth/login/?redirect=${redirectUrl}`;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[999999] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div
        className="relative bg-white rounded-3xl border border-rose-200/90 max-w-lg w-full overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Accent Stripe */}
        <div className="h-2 w-full bg-gradient-to-r from-rose-500 via-amber-500 to-rose-600" />

        {/* Modal Header */}
        <div className="p-6 pb-4 flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 border border-rose-100 shadow-xs">
            <ShieldAlert className="w-6 h-6 animate-pulse" />
          </div>

          <div className="flex-1 min-w-0 pr-6">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-100 text-rose-800">
                Phiên xác thực cần làm mới
              </span>
            </div>
            <h2 className="text-lg md:text-xl font-black text-slate-900 tracking-tight mt-1">
              Khuyên bạn nên đăng xuất và đăng nhập lại
            </h2>
          </div>

          {/* Close button with countdown gate */}
          <button
            type="button"
            disabled={!canClose}
            onClick={onClose}
            aria-label="Đóng thông báo"
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
              canClose
                ? 'text-slate-400 hover:text-slate-700 hover:bg-slate-100 active:scale-95'
                : 'text-slate-300 bg-slate-50 cursor-not-allowed opacity-60'
            }`}
            title={canClose ? 'Đóng thông báo' : `Vui lòng đợi ${countdown}s để đóng`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="px-6 py-2 space-y-3.5 text-xs md:text-sm text-slate-600 leading-relaxed">
          <p className="font-medium">
            Hệ thống phát hiện phiên xác thực của bạn với cơ sở dữ liệu (Firestore) đã bị gián đoạn quyền truy cập hoặc hết hạn token bảo mật:
          </p>

          <div className="bg-rose-50/70 border border-rose-200/80 rounded-2xl p-3.5 space-y-1.5 text-rose-900 font-mono text-xs">
            <div className="flex items-center gap-2 font-bold text-rose-700">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>403 Forbidden / Permission Denied</span>
            </div>
            {errorMessage && (
              <p className="text-[11px] text-rose-700 break-all pl-6">
                Chi tiết: {errorMessage}
              </p>
            )}
            {sourceContext && (
              <p className="text-[10px] text-rose-500 pl-6">
                Nguồn phát sinh: {sourceContext}
              </p>
            )}
          </div>

          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 text-slate-700 space-y-1.5">
            <span className="font-bold block text-slate-900">Tại sao điều này xảy ra?</span>
            <p className="text-xs text-slate-500 leading-relaxed">
              Trình duyệt đang lưu thông tin phiên cũ trong khi token Firebase Auth trên máy chủ đã thay đổi hoặc cần cấp lại quyền thực thi. Việc đăng xuất và đăng nhập lại sẽ xóa sạch token cũ và cấp token mới nhất có đầy đủ quyền thao tác với toàn bộ dữ liệu.
            </p>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-6 pt-4 border-t border-slate-100 bg-slate-50/60 flex flex-col sm:flex-row items-center justify-between gap-3 mt-3">
          <div className="text-xs text-slate-500 font-medium">
            {!canClose ? (
              <span className="inline-flex items-center gap-1.5 font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                Có thể đóng sau: <span className="font-mono text-sm font-black text-rose-600">{countdown}s</span>
              </span>
            ) : (
              <span className="text-slate-400">Bạn có thể đóng hoặc đăng xuất ngay</span>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              disabled={!canClose}
              onClick={onClose}
              className={`flex-1 sm:flex-initial px-4 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                canClose
                  ? 'bg-slate-200/80 hover:bg-slate-300 text-slate-700 active:scale-95'
                  : 'bg-slate-100 text-slate-400 cursor-not-allowed opacity-50'
              }`}
            >
              {canClose ? 'Từ chối & Đóng' : `Đợi ${countdown}s`}
            </button>

            <button
              type="button"
              disabled={isLoggingOut}
              onClick={handleLogoutAndRelogin}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-black text-xs bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-500/25 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
            >
              {isLoggingOut ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Đang đăng xuất...</span>
                </>
              ) : (
                <>
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Đăng xuất &amp; Đăng nhập lại</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
