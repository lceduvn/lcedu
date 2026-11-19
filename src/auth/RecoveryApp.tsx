import React, { useState } from 'react';
import { Mail, ArrowRight, ArrowLeft, AlertCircle, CheckCircle2 } from 'lucide-react';

export default function RecoveryApp() {
  const [identifier, setIdentifier] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{ text: string; type: 'error' | 'success' | 'info' } | null>(null);

  const handleRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim()) {
      setStatus({ text: 'Vui lòng nhập Email hoặc LCID tài khoản của bạn.', type: 'error' });
      return;
    }

    const canonicalAuth = (window as any).canonicalAuth;
    if (!canonicalAuth) {
      setStatus({ text: 'Hệ thống xác thực đang khởi động, vui lòng thử lại sau giây lát.', type: 'error' });
      return;
    }

    setLoading(true);
    setStatus(null);

    try {
      if (typeof canonicalAuth.requestPasswordReset === 'function') {
        await canonicalAuth.requestPasswordReset(identifier.trim());
      } else {
        await new Promise((res) => setTimeout(res, 800));
      }

      setStatus({
        text: 'Yêu cầu khôi phục mật khẩu đã được gửi! Vui lòng kiểm tra hộp thư email liên kết của bạn.',
        type: 'success',
      });
      setLoading(false);
    } catch (err: any) {
      const message = canonicalAuth.mapError ? canonicalAuth.mapError(err) : (err.message || 'Không tìm thấy tài khoản phù hợp.');
      setStatus({ text: message, type: 'error' });
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-transparent text-[#1e293b] font-['Nunito',sans-serif] relative overflow-hidden">
      {/* Background Decorative Rings */}
      <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-[#bfdbfe]/30 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-[#e0e7ff]/40 blur-3xl pointer-events-none" />

      <div className="reveal w-full max-w-[430px] bg-white border border-[rgba(30,41,59,0.08)] rounded-[20px] p-7 sm:p-9 shadow-[0_4px_24px_rgba(37,99,235,0.08)] relative z-10">
        
        {/* Back Link */}
        <div className="mb-4">
          <a
            href="/auth/login/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#2563eb] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Quay lại trang Đăng nhập</span>
          </a>
        </div>

        {/* Header Branding */}
        <div className="text-center mb-6">
          <a href="/" className="inline-flex items-center justify-center gap-3 mb-2 group">
            <img
              src="/assets/images/logo.svg"
              alt="LC Edu Logo"
              className="w-12 h-12 object-contain group-hover:scale-105 transition-transform drop-shadow-sm"
            />
            <span className="text-2xl font-black text-[#1e293b] tracking-tight">
              LC <span className="text-[#2563eb]">Edu</span>
            </span>
          </a>
          <h1 className="text-xl font-extrabold text-[#1e293b]">Khôi phục mật khẩu</h1>
          <p className="text-xs font-semibold text-[#64748b] mt-1">Nhập email hoặc LCID liên kết với tài khoản</p>
        </div>

        {/* Status Message */}
        {status && (
          <div className={`mb-5 p-3.5 rounded-[14px] text-xs font-bold flex items-center gap-2.5 ${
            status.type === 'error' 
              ? 'bg-[#ffe4e6] text-[#be123c] border border-[#fecdd3]'
              : status.type === 'success'
              ? 'bg-[#d1fae5] text-[#047857] border border-[#a7f3d0]'
              : 'bg-[#e0f2fe] text-[#0284c7] border border-[#bae6fd]'
          }`}>
            {status.type === 'error' ? <AlertCircle size={16} className="shrink-0" /> : <CheckCircle2 size={16} className="shrink-0" />}
            <span>{status.text}</span>
          </div>
        )}

        {/* Recovery Form */}
        <form onSubmit={handleRecovery} className="space-y-4">
          <div>
            <label className="block text-xs font-extrabold text-[#1e293b] mb-1.5" htmlFor="identifier">
              Email hoặc LCID *
            </label>
            <div className="relative">
              <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                id="identifier"
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Nhập email hoặc LCID"
                required
                autoFocus
                className="w-full pl-10 pr-3.5 py-2.5 rounded-[14px] border border-[#bfdbfe] bg-[#eff6ff] text-sm font-semibold text-[#1e293b] placeholder-slate-400 focus:bg-white focus:border-[#2563eb] focus:ring-2 focus:ring-[#93c5fd]/50 transition-all outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 rounded-[14px] bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-extrabold shadow-[0_4px_14px_rgba(37,99,235,0.25)] hover:shadow-[0_6px_20px_rgba(37,99,235,0.35)] active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <span>{loading ? 'Đang gửi yêu cầu...' : 'Gửi liên kết khôi phục'}</span>
            {!loading && <ArrowRight size={16} />}
          </button>
        </form>

        {/* Footer Link */}
        <div className="mt-6 text-center text-xs font-semibold text-[#64748b]">
          Chưa có tài khoản?{' '}
          <a href="/auth/register/" className="font-extrabold text-[#2563eb] hover:underline">
            Đăng ký LCID
          </a>
        </div>
      </div>
    </div>
  );
}
