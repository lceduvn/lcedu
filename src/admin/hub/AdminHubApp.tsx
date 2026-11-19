import React, { useEffect, useState } from 'react';
import Navbar from '@/src/components/Navbar';
import { 
  ShieldAlert, 
  Crown, 
  Shield, 
  GraduationCap, 
  ArrowRight, 
  Lock, 
  Compass, 
  CheckCircle2, 
  Sparkles,
  Users,
  StickyNote
} from 'lucide-react';

interface UserProfile {
  codeId?: string;
  ndid?: string;
  displayName?: string;
  role?: string;
  adminLevel?: string;
  eduRole?: string;
  status?: string;
}

export default function AdminHubApp({ hideNavbar = false }: { hideNavbar?: boolean } = {}) {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isDenied, setIsDenied] = useState(false);

  useEffect(() => {
    let checkInterval: any = null;
    let authUnsubscribe: (() => void) | null = null;
    let firestoreUnsubscribe: (() => void) | null = null;

    let isAuthSettled = false;

    async function bindDirectFirestore(uid: string) {
      if (!uid) return;
      try {
        const db = (window as any).firebaseFirestore;
        if (db) {
          const { doc, onSnapshot } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js');
          if (firestoreUnsubscribe) firestoreUnsubscribe();
          firestoreUnsubscribe = onSnapshot(doc(db, 'users', uid), (snap: any) => {
            if (snap && snap.exists && snap.exists()) {
              const fresh = snap.data();
              setProfile((prev) => {
                const merged = { ...prev, ...fresh, uid, codeId: fresh.codeId || uid };
                const role = merged.role || 'member';
                const eduRole = merged.eduRole || '';
                const adminLevel = merged.adminLevel || '';
                const isTeacher = eduRole === 'teacher' || role === 'teacher';
                const isAdmin = role === 'admin' || adminLevel === 'admin' || adminLevel === 'owner' || merged.codeId === '0000';

                setIsDenied(!isTeacher && !isAdmin);
                setLoading(false);
                return merged;
              });
            }
          });
        }
      } catch (_) {}
    }

    function resolveWithState(authData: any) {
      const state = typeof authData === 'string' ? authData : authData?.state;

      // Bỏ qua trạng thái 'loading' — chờ trạng thái xác định
      if (state === 'loading') return;

      if (state === 'unauthenticated' || state === 'error') {
        isAuthSettled = true;
        const currentUrl = encodeURIComponent(window.location.pathname);
        window.location.href = `/auth/login/?redirect=${currentUrl}`;
        return;
      }

      if (state === 'authenticated') {
        isAuthSettled = true;
        const canonicalAuth = (window as any).canonicalAuth;
        const p = authData.profile || canonicalAuth?.getUserProfile?.() || canonicalAuth?.getCurrentProfile?.();
        if (!p) return;

        setProfile(p);
        const role = p.role || 'member';
        const eduRole = p.eduRole || '';
        const adminLevel = p.adminLevel || '';

        const isTeacher = eduRole === 'teacher' || role === 'teacher';
        const isAdmin = role === 'admin' || adminLevel === 'admin' || adminLevel === 'owner' || p.codeId === '0000';

        if (!isTeacher && !isAdmin) {
          setIsDenied(true);
        } else {
          setIsDenied(false);
        }
        setLoading(false);

        const targetUid = p.codeId || p.uid || authData.codeId || authData.uid;
        if (targetUid) {
          bindDirectFirestore(targetUid);
        }
      }
    }

    function bindAuth() {
      const canonicalAuth = (window as any).canonicalAuth;
      if (!canonicalAuth) return false;

      // Đăng ký listener — nhận ngay trạng thái hiện tại + lắng nghe thay đổi
      authUnsubscribe = canonicalAuth.onAuthStateChanged(resolveWithState);
      return true;
    }

    if (!bindAuth()) {
      // canonicalAuth chưa nạp — polling mỗi 100ms tối đa 10s
      checkInterval = setInterval(() => {
        if (bindAuth()) clearInterval(checkInterval);
      }, 100);

      // Timeout an toàn: nếu sau 10 giây vẫn không xác thực được → redirect login
      setTimeout(() => {
        if (!isAuthSettled) {
          clearInterval(checkInterval);
          const currentUrl = encodeURIComponent(window.location.pathname);
          window.location.href = `/auth/login/?redirect=${currentUrl}`;
        }
      }, 10000);
    }

    return () => {
      if (checkInterval) clearInterval(checkInterval);
      if (authUnsubscribe) authUnsubscribe();
      if (firestoreUnsubscribe) firestoreUnsubscribe();
    };
  }, []);

  const isOwner =
    profile?.adminLevel === 'owner' ||
    (profile?.role === 'admin' && (profile?.codeId === '0000' || profile?.ndid === 'admin' || profile?.lcid === 'admin'));
  const isAdminOrOwner =
    isOwner ||
    profile?.role === 'admin' ||
    profile?.adminLevel === 'admin';
  const isTeacher = profile?.eduRole === 'teacher' || profile?.role === 'teacher';

  return (
    <div className="min-h-full w-full bg-transparent text-slate-800 flex flex-col font-sans">
      {!hideNavbar && <Navbar />}

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 space-y-4">
            <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-sm font-semibold text-slate-500">Đang kiểm tra quyền hạn...</p>
          </div>
        ) : isDenied ? (
          <div className="max-w-md mx-auto my-12 bg-white rounded-3xl border border-rose-100 p-8 text-center shadow-xl space-y-4">
            <div className="w-16 h-16 bg-rose-50 text-rose-600 rounded-2xl flex items-center justify-center text-3xl mx-auto">
              <ShieldAlert size={32} />
            </div>
            <h2 className="text-xl font-black text-slate-900">Quyền truy cập bị từ chối</h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              Tài khoản của bạn không có quyền truy cập vào trung tâm điều hướng quản trị. Yêu cầu quyền Giáo viên, Quản trị viên hoặc Chủ sở hữu.
            </p>
            <div className="pt-2">
              <a
                href="/"
                className="inline-flex items-center justify-center px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md transition-colors"
              >
                Về trang chủ
              </a>
            </div>
          </div>
        ) : (
          <div className="space-y-8 animate-in fade-in duration-300">
            {/* Header section */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-6">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-blue-600 uppercase tracking-wider mb-1">
                  <Compass size={14} />
                  <span>Trung tâm quản trị LC Edu</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                  Điều hướng phân hệ quản lý
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 mt-1">
                  Chọn phân hệ thích hợp với vai trò của bạn để bắt đầu làm việc.
                </p>
              </div>

              {/* User badge */}
              {profile && (
                <div className="self-start md:self-auto flex items-center gap-3 bg-white p-2.5 pr-4 rounded-2xl border border-slate-200/80 shadow-xs">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center font-black text-sm uppercase">
                    {(profile.ndid || profile.displayName || 'A').charAt(0)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-slate-900">
                        {profile.displayName || profile.ndid || 'Admin'}
                      </span>
                      {isOwner ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-50 text-rose-600 border border-rose-200 flex items-center gap-1">
                          <Crown size={10} /> Chủ sở hữu
                        </span>
                      ) : isAdminOrOwner ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-50 text-amber-700 border border-amber-300 flex items-center gap-1">
                          <Shield size={10} /> Quản trị viên
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                          <GraduationCap size={10} /> Giáo viên
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">
                      NDID: {profile.ndid || 'Chưa thiết lập'}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Navigation Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {/* Card 1: Owner Panel (Highest level only) */}
              {isOwner ? (
                <a
                  href="/admin/owner/"
                  className="group bg-white rounded-3xl p-6 border-2 border-rose-200/80 hover:border-rose-500 shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col justify-between"
                >
                  <div className="space-y-4">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-rose-500 to-red-600 text-white flex items-center justify-center shadow-lg shadow-rose-500/20 group-hover:scale-105 transition-transform">
                      <Crown size={28} />
                    </div>
                    <div>
                      <div className="flex items-center justify-between">
                        <h2 className="text-lg font-black text-slate-900 group-hover:text-rose-700 transition-colors">
                          Chủ sở hữu (Owner)
                        </h2>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                          Tối cao
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                        Quản trị cấp cao duy nhất của hệ thống: Phân quyền vai trò toàn cục, phát thông báo hệ thống, cấu hình API AI và điều chỉnh hỗ trợ trên Navbar.
                      </p>
                    </div>
                  </div>
                  <div className="pt-6 mt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-rose-700 group-hover:translate-x-1 transition-transform">
                    <span>Mở Trung tâm Chủ sở hữu</span>
                    <ArrowRight size={16} />
                  </div>
                </a>
              ) : (
                <div className="bg-slate-100/70 rounded-3xl p-6 border border-slate-200/80 opacity-70 flex flex-col justify-between cursor-not-allowed">
                  <div className="space-y-4">
                    <div className="w-14 h-14 rounded-2xl bg-slate-200 text-slate-400 flex items-center justify-center">
                      <Lock size={26} />
                    </div>
                    <div>
                      <div className="flex items-center justify-between">
                        <h2 className="text-lg font-black text-slate-500">Chủ sở hữu (Owner)</h2>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-600">
                          Giới hạn
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                        Chỉ dành riêng cho tài khoản Chủ sở hữu cao nhất (Owner). Quản trị viên cấp dưới không thể truy cập.
                      </p>
                    </div>
                  </div>
                  <div className="pt-6 mt-4 border-t border-slate-200/60 flex items-center justify-between text-xs font-bold text-slate-400">
                    <span>Yêu cầu quyền Owner</span>
                    <Lock size={14} />
                  </div>
                </div>
              )}

              {/* Card 2: Admin Dashboard (/admin/dash/) */}
              {isAdminOrOwner ? (
                <a
                  href="/admin/dash/"
                  className="group bg-white rounded-3xl p-6 border-2 border-amber-200/80 hover:border-amber-500 shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col justify-between"
                >
                  <div className="space-y-4">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-500 to-yellow-600 text-white flex items-center justify-center shadow-lg shadow-amber-500/20 group-hover:scale-105 transition-transform">
                      <Shield size={28} />
                    </div>
                    <div>
                      <div className="flex items-center justify-between">
                        <h2 className="text-lg font-black text-slate-900 group-hover:text-amber-800 transition-colors">
                          Quản trị viên (Dash)
                        </h2>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-300">
                          Admin
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                        Quản lý người dùng, duyệt hồ sơ giáo viên, khóa tài khoản vi phạm và phát thông báo cộng tác viên.
                      </p>
                    </div>
                  </div>
                  <div className="pt-6 mt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-amber-800 group-hover:translate-x-1 transition-transform">
                    <span>Mở Bảng điều khiển Quản trị</span>
                    <ArrowRight size={16} />
                  </div>
                </a>
              ) : (
                <div className="bg-slate-100/70 rounded-3xl p-6 border border-slate-200/80 opacity-70 flex flex-col justify-between cursor-not-allowed">
                  <div className="space-y-4">
                    <div className="w-14 h-14 rounded-2xl bg-slate-200 text-slate-400 flex items-center justify-center">
                      <Lock size={26} />
                    </div>
                    <div>
                      <div className="flex items-center justify-between">
                        <h2 className="text-lg font-black text-slate-500">Quản trị viên (Dash)</h2>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-600">
                          Khóa
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                        Yêu cầu quyền Quản trị viên (Admin) hoặc Chủ sở hữu (Owner) để truy cập.
                      </p>
                    </div>
                  </div>
                  <div className="pt-6 mt-4 border-t border-slate-200/60 flex items-center justify-between text-xs font-bold text-slate-400">
                    <span>Chỉ dành cho Admin</span>
                    <Lock size={14} />
                  </div>
                </div>
              )}

              {/* Card 3: Kiểm duyệt Đề thi (/admin/exam/) */}
              {isTeacher || isAdminOrOwner ? (
                <a
                  href="/admin/exam/"
                  className="group bg-white rounded-3xl p-6 border-2 border-emerald-200/80 hover:border-emerald-500 shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col justify-between"
                >
                  <div className="space-y-4">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-lg shadow-emerald-500/20 group-hover:scale-105 transition-transform">
                      <GraduationCap size={28} />
                    </div>
                    <div>
                      <div className="flex items-center justify-between">
                        <h2 className="text-lg font-black text-slate-900 group-hover:text-emerald-700 transition-colors">
                          Kiểm Duyệt Đề Thi & Khảo Thí
                        </h2>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          /admin/exam
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                        Thẩm định toàn văn câu hỏi, gắn nhãn chuẩn GDPT 2018 và quản lý trạng thái hiển thị của toàn bộ ngân hàng đề thi LC Edu.
                      </p>
                    </div>
                  </div>
                  <div className="pt-6 mt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-emerald-600 group-hover:translate-x-1 transition-transform">
                    <span>Mở Phân hệ Kiểm Duyệt Đề Thi</span>
                    <ArrowRight size={16} />
                  </div>
                </a>
              ) : (
                <div className="bg-slate-100/70 rounded-3xl p-6 border border-slate-200/80 opacity-70 flex flex-col justify-between cursor-not-allowed">
                  <div className="space-y-4">
                    <div className="w-14 h-14 rounded-2xl bg-slate-200 text-slate-400 flex items-center justify-center">
                      <Lock size={26} />
                    </div>
                    <div>
                      <h2 className="text-lg font-black text-slate-500">Giáo viên & Khảo thí</h2>
                      <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                        Bạn chưa được cấp quyền Giáo viên. Vui lòng bấm nút Hỗ trợ trên thanh điều hướng để xin duyệt quyền.
                      </p>
                    </div>
                  </div>
                  <div className="pt-6 mt-4 border-t border-slate-200/60 flex items-center justify-between text-xs font-bold text-slate-400">
                    <span>Chưa kích hoạt</span>
                    <Lock size={14} />
                  </div>
                </div>
              )}

              {/* Card 4: Sổ Ghi Chú Tính Năng & Lỗi (Admin & Owner) */}
              {isAdminOrOwner && (
                <a
                  href="/admin/notes"
                  className="group bg-white rounded-3xl p-6 border-2 border-indigo-200/80 hover:border-indigo-500 shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col justify-between"
                >
                  <div className="space-y-4">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-500 to-purple-600 text-white flex items-center justify-center shadow-lg shadow-indigo-500/20 group-hover:scale-105 transition-transform">
                      <StickyNote size={28} />
                    </div>
                    <div>
                      <div className="flex items-center justify-between">
                        <h2 className="text-lg font-black text-slate-900 group-hover:text-indigo-800 transition-colors">
                          Sổ Ghi Chú &amp; Lỗi
                        </h2>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                          Admin / Owner
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                        Ghi lại các ghi chú tính năng, báo bug lỗi, đường dẫn trang web, tiến độ fix và đồng bộ realtime giữa các Quản trị viên và Chủ sở hữu.
                      </p>
                    </div>
                  </div>
                  <div className="pt-6 mt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-indigo-700 group-hover:translate-x-1 transition-transform">
                    <span>Mở Sổ Ghi Chú &amp; Sửa Lỗi</span>
                    <ArrowRight size={16} />
                  </div>
                </a>
              )}
            </div>

            {/* Quick Helper Banner */}
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100/80 rounded-3xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                  <Sparkles size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Quy tắc phân quyền an toàn LC Edu</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Mọi hành động thăng cấp, duyệt giáo viên hoặc phát thông báo đều được ghi nhận tự động theo định danh tài khoản.
                  </p>
                </div>
              </div>
              <a
                href="/"
                className="px-5 py-2.5 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs rounded-xl border border-slate-200 shadow-xs transition-colors shrink-0"
              >
                Về trang chủ
              </a>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
