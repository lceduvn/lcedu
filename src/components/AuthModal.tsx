import React, { useState, useEffect } from 'react';
import {
  X,
  User,
  Lock,
  Mail,
  UserPlus,
  LogIn,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { loginWithLCID, registerWithLCID, loginWithGoogle, type LCUser } from '../services/lceduAuthService';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultMode?: 'login' | 'register';
  onSuccess?: (user: LCUser) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  defaultMode = 'login',
  onSuccess,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(defaultMode);
  
  // Login Form State
  const [loginMethod, setLoginMethod] = useState<'lcid' | 'email'>('lcid');
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Register Form State
  const [regLcid, setRegLcid] = useState('');
  const [regDisplayName, setRegDisplayName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);

  // Status & Loading State
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [status, setStatus] = useState<{ text: string; type: 'error' | 'success' } | null>(null);

  // Sync mode when defaultMode changes or modal opens
  useEffect(() => {
    if (isOpen) {
      setMode(defaultMode);
      setStatus(null);
    }
  }, [isOpen, defaultMode]);

  // Global event listener for opening auth modal from vanilla scripts or external buttons
  useEffect(() => {
    const handleOpenEvent = (e: any) => {
      if (e?.detail?.mode === 'register') {
        setMode('register');
      } else {
        setMode('login');
      }
      setStatus(null);
    };

    window.addEventListener('lc-auth-modal-open', handleOpenEvent);
    return () => {
      window.removeEventListener('lc-auth-modal-open', handleOpenEvent);
    };
  }, []);

  if (!isOpen) return null;

  // Handle Login Submit
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);

    const targetIdentifier = loginIdentifier.trim();

    if (!targetIdentifier || !loginPassword) {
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

    setLoading(true);
    try {
      const user = await loginWithLCID({
        identifier: targetIdentifier,
        password: loginPassword,
      });

      setStatus({ text: `Đăng nhập thành công! Xin chào ${user.displayName || user.lcid}.`, type: 'success' });
      try {
        sessionStorage.setItem('nd_auth_just_logged_in', Date.now().toString());
      } catch (_) {}
      if (onSuccess) onSuccess(user);

      setTimeout(() => {
        onClose();
        // Reset fields
        setLoginPassword('');
      }, 700);
    } catch (err: any) {
      setStatus({ text: err.message || 'Đăng nhập không thành công. Vui lòng kiểm tra lại.', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  // Handle Register Submit
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);

    const cleanLcid = regLcid.trim();
    if (!cleanLcid) {
      setStatus({ text: 'Vui lòng nhập mã định danh LCID.', type: 'error' });
      return;
    }

    // Rule #1: Regex validation on user input form
    if (!/^[a-zA-Z0-9_.]+$/.test(cleanLcid)) {
      setStatus({ text: 'LCID chỉ được chứa chữ cái, chữ số, dấu gạch dưới (_) và dấu chấm (.).', type: 'error' });
      return;
    }

    if (cleanLcid.length < 3) {
      setStatus({ text: 'LCID phải có độ dài từ 3 ký tự trở lên.', type: 'error' });
      return;
    }

    if (!regPassword || regPassword.length < 6) {
      setStatus({ text: 'Mật khẩu phải chứa ít nhất 6 ký tự.', type: 'error' });
      return;
    }

    if (regPassword !== regConfirmPassword) {
      setStatus({ text: 'Mật khẩu xác nhận không khớp.', type: 'error' });
      return;
    }

    setLoading(true);
    try {
      const user = await registerWithLCID({
        lcid: cleanLcid,
        password: regPassword,
        displayName: regDisplayName.trim() || cleanLcid,
        email: regEmail.trim() || undefined,
      });

      setStatus({ text: `Đăng ký thành công tài khoản LCID: ${user.lcid}!`, type: 'success' });
      if (onSuccess) onSuccess(user);

      setTimeout(() => {
        onClose();
        setRegPassword('');
        setRegConfirmPassword('');
      }, 800);
    } catch (err: any) {
      setStatus({ text: err.message || 'Đăng ký không thành công. Vui lòng thử lại.', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  // Handle Google Auth
  const handleGoogleAuth = async () => {
    setStatus(null);
    setGoogleLoading(true);
    try {
      const user = await loginWithGoogle();
      setStatus({ text: `Đăng nhập Google thành công! Xin chào ${user.displayName || user.lcid}.`, type: 'success' });
      if (onSuccess) onSuccess(user);

      setTimeout(() => {
        onClose();
      }, 700);
    } catch (err: any) {
      setStatus({ text: err.message || 'Đăng nhập Google thất bại.', type: 'error' });
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[200000] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm select-none"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[440px] bg-white rounded-3xl border border-[rgba(30,41,59,0.08)] shadow-2xl p-6 sm:p-7 overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        style={{ fontFamily: "'Nunito', system-ui, sans-serif" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle decorative background circles */}
        <div className="absolute top-0 right-0 w-36 h-36 bg-blue-100/40 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-36 h-36 bg-sky-100/40 rounded-full blur-2xl pointer-events-none" />

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          aria-label="Đóng"
        >
          <X size={18} />
        </button>

        {/* Header / Brand */}
        <div className="flex flex-col items-center text-center mb-5">
          <div className="w-14 h-14 rounded-2xl bg-white border border-blue-200/80 shadow-md flex items-center justify-center p-2 mb-2.5">
            <img src="/assets/images/logo.svg" alt="LC Edu" className="w-full h-full object-contain" />
          </div>
          <h2 className="text-xl font-black text-slate-900 tracking-tight">
            LC <span className="text-[#2563eb]">Edu</span>
          </h2>
          <p className="text-xs text-slate-500 font-semibold mt-0.5">
            Học thông minh — Rõ ràng mỗi bước
          </p>
        </div>

        {/* Mode Selector Tabs (Pill style) */}
        <div className="flex items-center p-1 bg-slate-100/80 rounded-2xl mb-5 border border-slate-200/60">
          <button
            type="button"
            onClick={() => { setMode('login'); setStatus(null); }}
            className={`flex-1 py-2 text-xs font-black rounded-xl transition-all cursor-pointer ${
              mode === 'login'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            onClick={() => { setMode('register'); setStatus(null); }}
            className={`flex-1 py-2 text-xs font-black rounded-xl transition-all cursor-pointer ${
              mode === 'register'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Đăng ký
          </button>
        </div>

        {/* Status Alert Banner */}
        {status && (
          <div
            className={`flex items-start gap-2.5 p-3 rounded-2xl mb-4 text-xs font-bold border transition-all ${
              status.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-rose-50 text-rose-800 border-rose-200'
            }`}
          >
            {status.type === 'success' ? (
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle size={16} className="text-rose-600 shrink-0 mt-0.5" />
            )}
            <span className="leading-snug">{status.text}</span>
          </div>
        )}

        {/* VIEW 1: LOGIN FORM */}
        {mode === 'login' ? (
          <div>
            {/* Method Switcher Tabs */}
            <div className="flex p-1 mb-4 bg-slate-100 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => { setLoginMethod('lcid'); setStatus(null); }}
                className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  loginMethod === 'lcid'
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <User size={13} />
                <span>LCID</span>
              </button>
              <button
                type="button"
                onClick={() => { setLoginMethod('email'); setStatus(null); }}
                className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  loginMethod === 'email'
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Mail size={13} />
                <span>Email</span>
              </button>
            </div>

            <form onSubmit={handleLoginSubmit} className="space-y-3.5">
              {loginMethod === 'lcid' ? (
                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1">
                    Tài khoản LCID *
                  </label>
                  <div className="relative">
                    <User size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={loginIdentifier}
                      onChange={(e) => setLoginIdentifier(e.target.value)}
                      placeholder="Nhập mã LCID (vd: nguyenvana)"
                      className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all font-mono"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1">
                    Địa chỉ Email *
                  </label>
                  <div className="relative">
                    <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      required
                      value={loginIdentifier}
                      onChange={(e) => setLoginIdentifier(e.target.value)}
                      placeholder="Nhập email của bạn (vd: name@gmail.com)"
                      className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all"
                    />
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-black text-slate-700">Mật khẩu</label>
                  <a
                    href="/auth/recovery/"
                    className="text-[11px] font-bold text-blue-600 hover:underline"
                  >
                    Quên mật khẩu?
                  </a>
                </div>
                <div className="relative">
                  <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword(!showLoginPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showLoginPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || googleLoading}
                className="w-full py-2.5 px-4 rounded-xl font-black text-xs text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 active:scale-[0.99] shadow-md shadow-blue-500/25 disabled:opacity-60 transition-all flex items-center justify-center gap-2 cursor-pointer mt-1"
              >
                {loading ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Đang đăng nhập...</span>
                  </>
                ) : (
                  <>
                    <span>{loginMethod === 'lcid' ? 'Đăng nhập bằng LCID' : 'Đăng nhập bằng Email'}</span>
                    <LogIn size={14} />
                  </>
                )}
              </button>
            </form>
          </div>
        ) : (
          /* VIEW 2: REGISTER FORM */
          <form onSubmit={handleRegisterSubmit} className="space-y-3">
            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">
                Mã định danh LCID <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <User size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  required
                  value={regLcid}
                  onChange={(e) => setRegLcid(e.target.value)}
                  placeholder="VD: nguyenvana, tran_b, user.01"
                  className="w-full pl-10 pr-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all font-mono"
                />
              </div>
              <p className="text-[10.5px] text-slate-400 mt-1 font-medium">
                Chỉ gồm chữ cái, chữ số, dấu gạch dưới (_) và dấu chấm (.)
              </p>
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">
                Họ và tên (Tên hiển thị)
              </label>
              <input
                type="text"
                value={regDisplayName}
                onChange={(e) => setRegDisplayName(e.target.value)}
                placeholder="VD: Nguyễn Văn A"
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">
                Email liên kết <span className="text-slate-400 font-normal">(Tùy chọn)</span>
              </label>
              <div className="relative">
                <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="email@example.com (dùng để khôi phục)"
                  className="w-full pl-10 pr-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">
                  Mật khẩu <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showRegPassword ? 'text' : 'password'}
                    required
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-9 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegPassword(!showRegPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showRegPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">
                  Xác nhận lại <span className="text-rose-500">*</span>
                </label>
                <input
                  type={showRegPassword ? 'text' : 'password'}
                  required
                  value={regConfirmPassword}
                  onChange={(e) => setRegConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || googleLoading}
              className="w-full py-2.5 px-4 rounded-xl font-black text-xs text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 active:scale-[0.99] shadow-md shadow-blue-500/25 disabled:opacity-60 transition-all flex items-center justify-center gap-2 cursor-pointer mt-1"
            >
              {loading ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Đang khởi tạo tài khoản...</span>
                </>
              ) : (
                <>
                  <span>Tạo tài khoản LCID</span>
                  <UserPlus size={14} />
                </>
              )}
            </button>
          </form>
        )}

        {/* Divider */}
        <div className="relative my-4">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-slate-200" />
          </div>
          <div className="relative flex justify-center text-[10.5px] uppercase font-bold text-slate-400">
            <span className="bg-white px-3 tracking-wider">Hoặc tiếp tục với</span>
          </div>
        </div>

        {/* Google Sign-In Button */}
        <button
          type="button"
          onClick={handleGoogleAuth}
          disabled={loading || googleLoading}
          className="w-full py-2.5 px-4 rounded-xl border border-slate-200/90 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-700 font-bold text-xs shadow-xs transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
        >
          {googleLoading ? (
            <>
              <div className="w-3.5 h-3.5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
              <span>Đang kết nối Google...</span>
            </>
          ) : (
            <>
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>Đăng nhập với Google</span>
            </>
          )}
        </button>

        {/* Footer Navigation Link */}
        <div className="mt-4 text-center text-xs text-slate-500 font-medium">
          {mode === 'login' ? (
            <p>
              Chưa có tài khoản?{' '}
              <button
                type="button"
                onClick={() => { setMode('register'); setStatus(null); }}
                className="font-bold text-blue-600 hover:underline cursor-pointer"
              >
                Đăng ký ngay
              </button>
            </p>
          ) : (
            <p>
              Đã có tài khoản?{' '}
              <button
                type="button"
                onClick={() => { setMode('login'); setStatus(null); }}
                className="font-bold text-blue-600 hover:underline cursor-pointer"
              >
                Đăng nhập ngay
              </button>
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
