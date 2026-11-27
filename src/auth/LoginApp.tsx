import React, { useState, useEffect } from 'react';
import { User, Lock, ArrowRight, UserPlus, AlertCircle, CheckCircle2, ArrowLeft, Mail } from 'lucide-react';

export default function LoginApp() {
  const [loginMethod, setLoginMethod] = useState<'lcid' | 'email'>('lcid');
  const [identifierInput, setIdentifierInput] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [status, setStatus] = useState<{ text: string; type: 'error' | 'success' | 'info' } | null>(null);
  const [isAddingAccount, setIsAddingAccount] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('addAccount') === 'true') {
      setIsAddingAccount(true);
    }
  }, []);

  function getSafeRedirectUrl() {
    const params = new URLSearchParams(window.location.search);
    const redirectParam = params.get('redirect');
    if (!redirectParam) return '/';
    try {
      const decoded = decodeURIComponent(redirectParam);
      if (decoded.startsWith('/') && !decoded.startsWith('//') && !decoded.startsWith('/\\')) {
        return decoded;
      }
    } catch (_) {}
    return '/';
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetIdentifier = identifierInput.trim();

    if (!targetIdentifier || !password) {
      setStatus({
        text: loginMethod === 'lcid' ? 'Vui lòng nhập mã LCID và mật khẩu.' : 'Vui lòng nhập địa chỉ Email và mật khẩu.',
        type: 'error'
      });
      return;
    }

    if (loginMethod === 'email' && !targetIdentifier.includes('@')) {
      setStatus({
        text: 'Địa chỉ email không đúng định dạng (cần có ký tự @).',
        type: 'error'
      });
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
      await canonicalAuth.login({
        identifier: targetIdentifier,
        password,
      });

      setStatus({ text: 'Đăng nhập thành công! Đang chuyển hướng...', type: 'success' });
      try {
        sessionStorage.setItem('nd_auth_just_logged_in', Date.now().toString());
      } catch (_) {}

      setTimeout(() => {
        window.location.replace(getSafeRedirectUrl());
      }, 350);
    } catch (err: any) {
      const message = canonicalAuth.mapError ? canonicalAuth.mapError(err) : (err.message || 'Đăng nhập thất bại.');
      setStatus({ text: message, type: 'error' });
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    const canonicalAuth = (window as any).canonicalAuth;
    if (!canonicalAuth) {
      setStatus({ text: 'Hệ thống xác thực chưa sẵn sàng.', type: 'error' });
      return;
    }

    setGoogleLoading(true);
    setStatus(null);

    try {
      await canonicalAuth.loginWithGoogle();
      setStatus({ text: 'Đăng nhập Google thành công! Đang chuyển hướng...', type: 'success' });
      try {
        sessionStorage.setItem('nd_auth_just_logged_in', Date.now().toString());
      } catch (_) {}

      setTimeout(() => {
        window.location.replace(getSafeRedirectUrl());
      }, 350);
    } catch (err: any) {
      const message = canonicalAuth.mapError ? canonicalAuth.mapError(err) : (err.message || 'Xác thực Google thất bại.');
      setStatus({ text: message, type: 'error' });
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-transparent text-[#1e293b] font-['Nunito',sans-serif] relative overflow-hidden">
      {/* Background Decorative Rings */}
      <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-[#bfdbfe]/30 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-[#e0e7ff]/40 blur-3xl pointer-events-none" />

      {/* Main Card */}
      <div className="reveal w-full max-w-[430px] bg-white border border-[rgba(30,41,59,0.08)] rounded-[20px] p-7 sm:p-9 shadow-[0_4px_24px_rgba(37,99,235,0.08)] relative z-10">
        
        {/* Back Link */}
        <div className="mb-4">
          <a
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#2563eb] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Trang chủ LC Edu</span>
          </a>
        </div>

        {/* Header Branding */}
        <div className="text-center mb-6">
          <a href="/" className="inline-flex items-center justify-center gap-3 mb-2 group">
            <img
              src="/assets/images/logo.svg"
              alt="LC Edu Logo"
              className="w-12 h-12 object-contain group-hover:scale-105 transition-transform drop-shadow-sm"
              onError={(e) => {
                // Fallback to stylized logo badge if SVG fails to render
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
            <span className="text-2xl font-black text-[#1e293b] tracking-tight">
              LC <span className="text-[#2563eb]">Edu</span>
            </span>
          </a>
          <h1 className="text-xl font-extrabold text-[#1e293b]">Đăng nhập tài khoản</h1>
          <p className="text-xs font-semibold text-[#64748b] mt-1">Học thông minh — Rõ ràng mỗi bước</p>
        </div>

        {/* Multi-account Notice */}
        {isAddingAccount && (
          <div className="mb-5 p-3 rounded-[14px] bg-[#d1fae5] border border-[#a7f3d0] text-[#047857] text-xs font-bold flex items-center gap-2.5">
            <UserPlus size={16} className="shrink-0" />
            <span>Đang thêm tài khoản mới (Hệ thống hỗ trợ tối đa 10 tài khoản)</span>
          </div>
        )}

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

        {/* Method Switcher Tabs */}
        <div className="flex p-1 mb-5 bg-[#eff6ff] rounded-[16px] border border-[#bfdbfe]/60">
          <button
            type="button"
            data-track="auth_switch_lcid" data-track-category="auth" onClick={() => { setLoginMethod('lcid'); setStatus(null); }}
            className={`flex-1 py-2 px-3 rounded-[12px] text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              loginMethod === 'lcid'
                ? 'bg-white text-[#2563eb] shadow-sm shadow-blue-500/10'
                : 'text-slate-500 hover:text-[#1e293b]'
            }`}
          >
            <User size={14} />
            <span>LCID</span>
          </button>
          <button
            type="button"
            data-track="auth_switch_email" data-track-category="auth" onClick={() => { setLoginMethod('email'); setStatus(null); }}
            className={`flex-1 py-2 px-3 rounded-[12px] text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              loginMethod === 'email'
                ? 'bg-white text-[#2563eb] shadow-sm shadow-blue-500/10'
                : 'text-slate-500 hover:text-[#1e293b]'
            }`}
          >
            <Mail size={14} />
            <span>Email</span>
          </button>
        </div>

        {/* Login Form */}
        <form onSubmit={handleLogin} data-track="auth_login_form" data-track-category="auth" className="space-y-4">
          {loginMethod === 'lcid' ? (
            <div>
              <label className="block text-xs font-extrabold text-[#1e293b] mb-1.5" htmlFor="lcid-input">
                Tài khoản LCID *
              </label>
              <div className="relative">
                <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="lcid-input"
                  type="text"
                  value={identifierInput}
                  onChange={(e) => setIdentifierInput(e.target.value)}
                  placeholder="Nhập mã LCID (ví dụ: lcedu, nhatdang, ...)"
                  required
                  autoFocus
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-[14px] border border-[#bfdbfe] bg-[#eff6ff] text-sm font-semibold text-[#1e293b] placeholder-slate-400 focus:bg-white focus:border-[#2563eb] focus:ring-2 focus:ring-[#93c5fd]/50 transition-all outline-none"
                />
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-extrabold text-[#1e293b] mb-1.5" htmlFor="email-input">
                Địa chỉ Email *
              </label>
              <div className="relative">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="email-input"
                  type="email"
                  value={identifierInput}
                  onChange={(e) => setIdentifierInput(e.target.value)}
                  placeholder="Nhập địa chỉ email của bạn (ví dụ: name@gmail.com)"
                  required
                  autoFocus
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-[14px] border border-[#bfdbfe] bg-[#eff6ff] text-sm font-semibold text-[#1e293b] placeholder-slate-400 focus:bg-white focus:border-[#2563eb] focus:ring-2 focus:ring-[#93c5fd]/50 transition-all outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-extrabold text-[#1e293b]" htmlFor="password">
                Mật khẩu *
              </label>
              <a href="/auth/recovery/" className="text-[11px] font-bold text-[#2563eb] hover:underline">
                Quên mật khẩu?
              </a>
            </div>
            <div className="relative">
              <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full pl-10 pr-3.5 py-2.5 rounded-[14px] border border-[#bfdbfe] bg-[#eff6ff] text-sm font-semibold text-[#1e293b] placeholder-slate-400 focus:bg-white focus:border-[#2563eb] focus:ring-2 focus:ring-[#93c5fd]/50 transition-all outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            data-track="auth_login_submit_btn"
            data-track-category="auth"
            disabled={loading}
            className="w-full py-3 px-4 rounded-[14px] bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-extrabold shadow-[0_4px_14px_rgba(37,99,235,0.25)] hover:shadow-[0_6px_20px_rgba(37,99,235,0.35)] active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <span>{loading ? 'Đang xác thực...' : (loginMethod === 'lcid' ? 'Đăng nhập bằng LCID' : 'Đăng nhập bằng Email')}</span>
            {!loading && <ArrowRight size={16} />}
          </button>
        </form>

        <div className="relative my-5 text-center">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-[rgba(30,41,59,0.08)]"></div>
          </div>
          <span className="relative bg-white px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Hoặc
          </span>
        </div>

        {/* Google Login Button */}
        <button
          type="button"
          data-track="auth_login_google_btn"
          data-track-category="auth"
          onClick={handleGoogleLogin}
          disabled={googleLoading}
          className="w-full py-2.5 px-4 rounded-[14px] bg-white hover:bg-[#f8fafc] border border-slate-200 text-[#1e293b] text-sm font-extrabold shadow-xs active:scale-[0.99] transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
        >
          <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-4 h-4" />
          <span>{googleLoading ? 'Đang kết nối Google...' : 'Đăng nhập với Google'}</span>
        </button>

        {/* Footer */}
        <div className="mt-6 text-center text-xs font-semibold text-[#64748b]">
          Chưa có tài khoản?{' '}
          <a href="/auth/register/" className="font-extrabold text-[#2563eb] hover:underline">
            Tạo tài khoản LCID ngay
          </a>
        </div>
      </div>
    </div>
  );
}
