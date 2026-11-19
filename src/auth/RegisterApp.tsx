import React, { useState } from 'react';
import { User, Lock, Mail, ArrowRight, Sparkles, AlertCircle, CheckCircle2, ArrowLeft } from 'lucide-react';

const PRESET_AVATARS = [
  'https://api.dicebear.com/7.x/bottts/svg?seed=Felix',
  'https://api.dicebear.com/7.x/bottts/svg?seed=Luna',
  'https://api.dicebear.com/7.x/bottts/svg?seed=Oliver',
  'https://api.dicebear.com/7.x/bottts/svg?seed=Milo',
  'https://api.dicebear.com/7.x/bottts/svg?seed=Zoe',
  'https://api.dicebear.com/7.x/bottts/svg?seed=Leo',
];

export default function RegisterApp() {
  const [displayName, setDisplayName] = useState('');
  const [lcid, setLcid] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState(PRESET_AVATARS[0]);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{ text: string; type: 'error' | 'success' | 'info' } | null>(null);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!displayName.trim() || !lcid.trim() || !password || !email.trim() || !email.includes('@')) {
      setStatus({ text: 'Vui lòng điền đầy đủ các trường bắt buộc (*) bao gồm email thật.', type: 'error' });
      return;
    }

    // Rule: Form Nhập Liệu áp dụng regex /^[a-zA-Z0-9_.]+$/
    const lcidRegex = /^[a-zA-Z0-9_.]+$/;
    if (!lcidRegex.test(lcid.trim())) {
      setStatus({ 
        text: 'Tài khoản LCID chỉ được chứa chữ cái, số, dấu gạch dưới (_) và dấu chấm (.).', 
        type: 'error' 
      });
      return;
    }

    if (password.length < 6) {
      setStatus({ text: 'Mật khẩu phải có độ dài tối thiểu 6 ký tự.', type: 'error' });
      return;
    }

    if (password !== confirmPassword) {
      setStatus({ text: 'Mật khẩu xác nhận không khớp.', type: 'error' });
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
      await canonicalAuth.register({
        ndid: lcid.trim(),
        lcid: lcid.trim(),
        displayName: displayName.trim(),
        email: email.trim() || undefined,
        password,
        photoURL: selectedAvatar,
      });

      setStatus({ text: 'Đăng ký tài khoản LCID thành công! Đang đăng nhập...', type: 'success' });
      try {
        sessionStorage.setItem('nd_auth_just_logged_in', Date.now().toString());
      } catch (_) {}

      setTimeout(() => {
        window.location.replace('/');
      }, 500);
    } catch (err: any) {
      const message = canonicalAuth.mapError ? canonicalAuth.mapError(err) : (err.message || 'Đăng ký không thành công.');
      setStatus({ text: message, type: 'error' });
      setLoading(false);
    }
  };

  const handleGoogleRegister = async () => {
    const canonicalAuth = (window as any).canonicalAuth;
    if (!canonicalAuth) {
      setStatus({ text: 'Hệ thống xác thực chưa sẵn sàng.', type: 'error' });
      return;
    }

    setStatus(null);
    try {
      await canonicalAuth.loginWithGoogle();
      setStatus({ text: 'Đăng ký Google thành công! Đang chuyển hướng...', type: 'success' });
      setTimeout(() => {
        window.location.replace('/');
      }, 500);
    } catch (err: any) {
      const message = canonicalAuth.mapError ? canonicalAuth.mapError(err) : (err.message || 'Đăng ký Google thất bại.');
      setStatus({ text: message, type: 'error' });
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-transparent text-[#1e293b] font-['Nunito',sans-serif] relative overflow-hidden">
      {/* Background Decorative Rings */}
      <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-[#bfdbfe]/30 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-[#d1fae5]/30 blur-3xl pointer-events-none" />

      <div className="reveal w-full max-w-[460px] bg-white border border-[rgba(30,41,59,0.08)] rounded-[20px] p-7 sm:p-9 shadow-[0_4px_24px_rgba(37,99,235,0.08)] relative z-10 my-8">
        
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
            />
            <span className="text-2xl font-black text-[#1e293b] tracking-tight">
              LC <span className="text-[#2563eb]">Edu</span>
            </span>
          </a>
          <h1 className="text-xl font-extrabold text-[#1e293b]">Đăng ký tài khoản LCID</h1>
          <p className="text-xs font-semibold text-[#64748b] mt-1">Học thông minh — Rõ ràng mỗi bước</p>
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

        {/* Avatar Selection */}
        <div className="flex flex-col items-center mb-6">
          <div className="relative mb-2">
            <img 
              src={selectedAvatar} 
              alt="Avatar" 
              className="w-16 h-16 rounded-full border-2 border-[#2563eb] p-0.5 bg-[#f8fafc] object-cover shadow-sm ring-4 ring-[#dbeafe]"
            />
          </div>
          <div className="flex items-center gap-2">
            {PRESET_AVATARS.map((av, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setSelectedAvatar(av)}
                className={`w-8 h-8 rounded-full border transition-all overflow-hidden cursor-pointer ${
                  selectedAvatar === av ? 'border-[#2563eb] scale-110 shadow-sm ring-2 ring-[#bfdbfe]' : 'border-slate-200 opacity-70 hover:opacity-100'
                }`}
              >
                <img src={av} alt="avatar" className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
          <span className="text-[11px] font-semibold text-[#64748b] mt-1.5">Chọn ảnh đại diện của bạn</span>
        </div>

        {/* Registration Form */}
        <form onSubmit={handleRegister} className="space-y-3.5">
          <div>
            <label className="block text-xs font-extrabold text-[#1e293b] mb-1" htmlFor="displayName">
              Tên hiển thị *
            </label>
            <div className="relative">
              <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                id="displayName"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Ví dụ: Nguyễn Văn A"
                required
                className="w-full pl-10 pr-3.5 py-2.5 rounded-[14px] border border-[#bfdbfe] bg-[#eff6ff] text-sm font-semibold text-[#1e293b] placeholder-slate-400 focus:bg-white focus:border-[#2563eb] focus:ring-2 focus:ring-[#93c5fd]/50 transition-all outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-extrabold text-[#1e293b] mb-1" htmlFor="lcid">
              Tên đăng nhập (LCID) *
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-extrabold font-mono text-slate-400">LC</span>
              <input
                id="lcid"
                type="text"
                value={lcid}
                onChange={(e) => setLcid(e.target.value)}
                placeholder="nguyenvana_12a"
                required
                className="w-full pl-10 pr-3.5 py-2.5 rounded-[14px] border border-[#bfdbfe] bg-[#eff6ff] text-sm font-semibold text-[#1e293b] placeholder-slate-400 focus:bg-white focus:border-[#2563eb] focus:ring-2 focus:ring-[#93c5fd]/50 transition-all outline-none"
              />
            </div>
            <p className="text-[11px] text-[#64748b] mt-1 font-medium">Chỉ gồm chữ cái, số, gạch dưới (_) và dấu chấm (.).</p>
          </div>

          <div>
            <label className="block text-xs font-extrabold text-[#1e293b] mb-1" htmlFor="email">
              Email thật (để khôi phục & bảo mật) *
            </label>
            <div className="relative">
              <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="example@gmail.com"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-[14px] border border-[#bfdbfe] bg-[#eff6ff] text-sm font-semibold text-[#1e293b] placeholder-slate-400 focus:bg-white focus:border-[#2563eb] focus:ring-2 focus:ring-[#93c5fd]/50 transition-all outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-extrabold text-[#1e293b] mb-1" htmlFor="password">
                Mật khẩu *
              </label>
              <div className="relative">
                <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full pl-9 pr-3 py-2.5 rounded-[14px] border border-[#bfdbfe] bg-[#eff6ff] text-sm font-semibold text-[#1e293b] placeholder-slate-400 focus:bg-white focus:border-[#2563eb] focus:ring-2 focus:ring-[#93c5fd]/50 transition-all outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-extrabold text-[#1e293b] mb-1" htmlFor="confirmPassword">
                Nhập lại mật khẩu *
              </label>
              <div className="relative">
                <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="confirmPassword"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full pl-9 pr-3 py-2.5 rounded-[14px] border border-[#bfdbfe] bg-[#eff6ff] text-sm font-semibold text-[#1e293b] placeholder-slate-400 focus:bg-white focus:border-[#2563eb] focus:ring-2 focus:ring-[#93c5fd]/50 transition-all outline-none"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 rounded-[14px] bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-extrabold shadow-[0_4px_14px_rgba(37,99,235,0.25)] hover:shadow-[0_6px_20px_rgba(37,99,235,0.35)] active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 mt-2"
          >
            <span>{loading ? 'Đang tạo tài khoản...' : 'Hoàn tất Đăng ký'}</span>
            {!loading && <ArrowRight size={16} />}
          </button>
        </form>

        <div className="relative my-4 text-center">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-[rgba(30,41,59,0.08)]"></div>
          </div>
          <span className="relative bg-white px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Hoặc
          </span>
        </div>

        {/* Google Registration Button */}
        <button
          type="button"
          onClick={handleGoogleRegister}
          className="w-full py-2.5 px-4 rounded-[14px] bg-white hover:bg-[#f8fafc] border border-slate-200 text-[#1e293b] text-sm font-extrabold shadow-xs active:scale-[0.99] transition-all flex items-center justify-center gap-2.5 cursor-pointer"
        >
          <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-4 h-4" />
          <span>Đăng ký nhanh với Google</span>
        </button>

        {/* Footer */}
        <div className="mt-5 text-center text-xs font-semibold text-[#64748b]">
          Đã có tài khoản?{' '}
          <a href="/auth/login/" className="font-extrabold text-[#2563eb] hover:underline">
            Đăng nhập ngay
          </a>
        </div>
      </div>
    </div>
  );
}
