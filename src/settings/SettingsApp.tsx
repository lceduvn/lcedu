import React, { useState, useEffect, useCallback, useRef } from 'react';
import Navbar from '../components/Navbar';
import SettingsHeader from './components/SettingsHeader';
import AccountSwitcherBar from './components/AccountSwitcherBar';
import SettingsSidebar, { SettingsTabId } from './components/SettingsSidebar';
import NdidTab from './tabs/NdidTab';
import SecurityTab from './tabs/SecurityTab';
import PasswordModal from './components/PasswordModal';
import Toast, { ToastMessage } from './components/Toast';
import { UserProfile } from './types';
import { LogOut, Power, Loader2 } from 'lucide-react';

export default function SettingsApp({ hideNavbar = false }: { hideNavbar?: boolean } = {}) {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    try {
      if ((window as any).NDAccounts) {
        const acc = (window as any).NDAccounts.getActiveAccount();
        if (acc) return acc;
      }
      const raw = localStorage.getItem('nd_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const [accountsList, setAccountsList] = useState<UserProfile[]>(() => {
    try {
      if ((window as any).NDAccounts) {
        return (window as any).NDAccounts.getAllAccounts() || [];
      }
      return [];
    } catch {
      return [];
    }
  });

  const [activeAccountIdx, setActiveAccountIdx] = useState<number>(() => {
    try {
      if ((window as any).NDAccounts) {
        return (window as any).NDAccounts.getActiveIndexFromUrl() || 0;
      }
      return 0;
    } catch {
      return 0;
    }
  });

  // Active Tab: only 'general' (Tài khoản LCID & Học tập) or 'security' (Bảo mật)
  const [activeTab, setActiveTab] = useState<SettingsTabId>(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname.toLowerCase();
      if (path.includes('/security')) return 'security';
      if (path.includes('/general')) return 'general';

      const hash = window.location.hash.replace('#', '');
      if (['general', 'security'].includes(hash)) {
        return hash as SettingsTabId;
      }
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab');
      if (tabParam && ['general', 'security'].includes(tabParam)) {
        return tabParam as SettingsTabId;
      }
    }
    return 'general';
  });

  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [authChecking, setAuthChecking] = useState(true);
  const unsubscribeSnapshotRef = useRef<(() => void) | null>(null);

  // Toast Helper
  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Sync tab change to URL
  const handleSelectTab = (tab: SettingsTabId) => {
    setActiveTab(tab);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', tab);
      window.history.replaceState(null, '', url.toString());
    } catch (_) {}
  };

  // Switch Multi-Account
  const handleSwitchAccount = (idx: number) => {
    if ((window as any).NDAccounts) {
      (window as any).NDAccounts.switchAccount(idx);
    } else {
      setActiveAccountIdx(idx);
      const targetAcc = accountsList[idx];
      if (targetAcc) {
        setCurrentUser(targetAcc);
        localStorage.setItem('nd_user', JSON.stringify(targetAcc));
      }
    }
  };

  // Realtime Firestore Listener on User Profile (Quy chuẩn: Load theo CodeID)
  const setupRealtimeUserListener = useCallback((targetId: string) => {
    if (unsubscribeSnapshotRef.current) {
      unsubscribeSnapshotRef.current();
      unsubscribeSnapshotRef.current = null;
    }

    const db = (window as any).firebaseFirestore;
    if (!db || !targetId) return;

    import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js')
      .then(({ doc, onSnapshot, getDoc }) => {
        const userDocRef = doc(db, 'users', targetId);
        unsubscribeSnapshotRef.current = onSnapshot(
          userDocRef,
          async (snap) => {
            if (snap.exists()) {
              let liveData = snap.data();
              // Nếu snapshot này là UID pointer doc và trỏ tới CodeID
              if (liveData.codeId && liveData.codeId !== targetId && !liveData.fullname) {
                try {
                  const codeSnap = await getDoc(doc(db, 'users', liveData.codeId));
                  if (codeSnap.exists()) {
                    liveData = { ...liveData, ...codeSnap.data() };
                  }
                } catch (_) {}
              }
              setCurrentUser((prev) => {
                const merged: UserProfile = {
                  uid: liveData.codeId || targetId,
                  codeId: liveData.codeId || prev?.codeId || targetId,
                  lcid: liveData.lcid || liveData.ndid || prev?.lcid || prev?.ndid || '',
                  ndid: liveData.ndid || liveData.lcid || prev?.ndid || prev?.lcid || '',
                  ...prev,
                  ...liveData,
                };
                if ((window as any).NDAccounts) {
                  (window as any).NDAccounts.saveAccount(merged, false);
                }
                return merged;
              });
            }
          },
          (err) => {
            console.warn('Realtime profile listener error:', err);
          }
        );
      })
      .catch((err) => {
        console.warn('Could not initialize realtime snapshot listener:', err);
      });
  }, []);

  // Main Auth Reconciliation
  useEffect(() => {
    let isMounted = true;

    async function initAuth() {
      // 1. Initial cached accounts sync
      if ((window as any).NDAccounts) {
        const accs = (window as any).NDAccounts.getAllAccounts();
        const aIdx = (window as any).NDAccounts.getActiveIndexFromUrl();
        if (isMounted) {
          setAccountsList(accs);
          setActiveAccountIdx(aIdx);
          const activeAcc = (window as any).NDAccounts.getActiveAccount();
          if (activeAcc) {
            setCurrentUser(activeAcc);
            setupRealtimeUserListener(activeAcc.codeId || activeAcc.uid);
          }
        }
      }

      // 2. Wait for Firebase Auth
      let auth = (window as any).firebaseAuth;
      for (let i = 0; i < 25 && !auth; i++) {
        await new Promise((r) => setTimeout(r, 100));
        auth = (window as any).firebaseAuth;
      }

      if (auth) {
        const { onAuthStateChanged } = await import(
          'https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js'
        );

        onAuthStateChanged(auth, async (fbUser: any) => {
          if (!isMounted) return;

          let activeAcc = (window as any).NDAccounts
            ? (window as any).NDAccounts.getActiveAccount()
            : null;

          if (!activeAcc) {
            try {
              const raw = localStorage.getItem('nd_user') || localStorage.getItem('lc_user');
              if (raw) activeAcc = JSON.parse(raw);
            } catch (_) {}
          }

          if (!fbUser && !activeAcc) {
            // Not logged in -> gracefully redirect
            setAuthChecking(false);
            const redirectUrl = encodeURIComponent(window.location.pathname + window.location.search);
            window.location.href = `/auth/login/?redirect=${redirectUrl}`;
            return;
          }

          let targetCodeId = activeAcc?.codeId;
          if (!targetCodeId && (window as any).canonicalAuth?.getCurrentUser) {
            const cUser = (window as any).canonicalAuth.getCurrentUser();
            if (cUser?.codeId) targetCodeId = cUser.codeId;
          }
          if (!targetCodeId && fbUser?.email && db) {
            try {
              const { collection, query, where, getDocs, limit } = await import(
                'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js'
              );
              const qSnap = await getDocs(query(collection(db, 'users'), where('email', '==', fbUser.email.toLowerCase()), limit(1)));
              if (!qSnap.empty) {
                targetCodeId = qSnap.docs[0].id;
              }
            } catch (_) {}
          }
          if (!targetCodeId) {
            targetCodeId = activeAcc?.uid || fbUser?.uid;
          }
          if (targetCodeId) {
            setupRealtimeUserListener(targetCodeId);
          }

          if ((window as any).NDAccounts) {
            setAccountsList((window as any).NDAccounts.getAllAccounts());
            setActiveAccountIdx((window as any).NDAccounts.getActiveIndexFromUrl());
          }

          setAuthChecking(false);
        });
      } else {
        if (isMounted) setAuthChecking(false);
      }
    }

    initAuth();

    return () => {
      isMounted = false;
      if (unsubscribeSnapshotRef.current) {
        unsubscribeSnapshotRef.current();
      }
    };
  }, [setupRealtimeUserListener]);

  // Handle Logout Current Account (optimized)
  const handleLogoutCurrent = async () => {
    if (!window.confirm('Bạn có chắc muốn đăng xuất tài khoản này?')) return;

    try {
      showToast('Đang đăng xuất...', 'info');

      // Call canonical logout
      const canonicalAuth = (window as any).canonicalAuth;
      if (canonicalAuth) {
        try {
          await canonicalAuth.logout();
        } catch (_) {}
      }

      const auth = (window as any).firebaseAuth;
      if (auth) {
        const { signOut } = await import(
          'https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js'
        );
        try {
          await signOut(auth);
        } catch (_) {}
      }

      if ((window as any).NDAccounts) {
        const activeIdx = (window as any).NDAccounts.getActiveIndexFromUrl();
        await (window as any).NDAccounts.removeAccount(activeIdx);
      } else {
        localStorage.removeItem('nd_user');
        localStorage.removeItem('nd_accounts');
        localStorage.removeItem('nd_active_index');
        try {
          sessionStorage.clear();
        } catch (_) {}
        window.location.href = '/auth/login/';
      }
    } catch (err: any) {
      showToast('Lỗi đăng xuất: ' + (err?.message || err), 'error');
    }
  };

  // Handle Logout All Accounts (optimized)
  const handleLogoutAll = async () => {
    if (!window.confirm('Bạn có chắc muốn đăng xuất khỏi tất cả tài khoản trên trình duyệt này?'))
      return;

    try {
      showToast('Đang đăng xuất tất cả tài khoản...', 'info');

      const canonicalAuth = (window as any).canonicalAuth;
      if (canonicalAuth) {
        try {
          await canonicalAuth.logout();
        } catch (_) {}
      }

      const auth = (window as any).firebaseAuth;
      if (auth) {
        const { signOut } = await import(
          'https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js'
        );
        try {
          await signOut(auth);
        } catch (_) {}
      }

      if ((window as any).NDAccounts) {
        await (window as any).NDAccounts.removeAllAccounts();
      } else {
        localStorage.removeItem('nd_accounts');
        localStorage.removeItem('nd_user');
        localStorage.removeItem('nd_active_index');
        try {
          sessionStorage.clear();
        } catch (_) {}
        window.location.href = '/auth/login/';
      }
    } catch (err: any) {
      showToast('Lỗi đăng xuất: ' + (err?.message || err), 'error');
    }
  };

  const handleUserUpdate = (updated: Partial<UserProfile>) => {
    setCurrentUser((prev) => (prev ? { ...prev, ...updated } : (updated as UserProfile)));
  };

  return (
    <div className="min-h-full w-full bg-transparent text-slate-800 font-sans relative overflow-x-hidden flex flex-col items-center">
      {/* Universal Recreated Shared Navbar */}
      {!hideNavbar && <Navbar />}

      {/* Ambient Animated Background Blobs */}
      <div
        className="fixed -top-24 -left-24 w-96 sm:w-[500px] h-96 sm:h-[500px] rounded-full bg-blue-400/20 blur-[100px] pointer-events-none -z-10 animate-pulse duration-[8000ms]"
        aria-hidden="true"
      />
      <div
        className="fixed -bottom-24 -right-24 w-96 sm:w-[550px] h-96 sm:h-[550px] rounded-full bg-sky-300/20 blur-[100px] pointer-events-none -z-10 animate-pulse duration-[10000ms]"
        aria-hidden="true"
      />

      {/* Main Container */}
      <main className="w-full max-w-[1080px] px-4 py-8 sm:py-10 flex-1 flex flex-col">
        {/* Google-Style Multi-Account Selector Banner */}
        {accountsList.length > 0 && (
          <AccountSwitcherBar
            accounts={accountsList}
            activeIdx={activeAccountIdx}
            onSwitchAccount={handleSwitchAccount}
          />
        )}

        {/* Page Title */}
        <div className="mb-6">
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Cài đặt tài khoản
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-slate-500 mt-1">
            Quản lý hồ sơ định danh cá nhân và thiết lập tài khoản dịch vụ LC Edu.
          </p>
        </div>

        {/* Header Profile / Avatar Banner */}
        {currentUser ? (
          <SettingsHeader
            user={currentUser}
            onAvatarUpdated={(url) => handleUserUpdate({ photoURL: url })}
            showToast={showToast}
          />
        ) : authChecking ? (
          <div className="p-8 flex items-center justify-center gap-3 bg-white/70 border border-slate-200/80 rounded-2xl mb-6">
            <Loader2 size={20} className="animate-spin text-sky-600" />
            <span className="text-sm font-bold text-slate-600">Đang tải thông tin tài khoản...</span>
          </div>
        ) : null}

        {/* Two-Column Settings Layout */}
        <div className="flex flex-col md:flex-row gap-6 items-start flex-1">
          {/* Left Sidebar Tabs */}
          <SettingsSidebar activeTab={activeTab} onSelectTab={handleSelectTab} />

          {/* Right Main Tab Panel */}
          <div className="flex-1 w-full min-w-0">
            {currentUser ? (
              <>
                {activeTab === 'general' && (
                  <NdidTab
                    user={currentUser}
                    onUserUpdate={handleUserUpdate}
                    onOpenPasswordModal={() => setPasswordModalOpen(true)}
                    showToast={showToast}
                  />
                )}

                {activeTab === 'security' && <SecurityTab showToast={showToast} />}
              </>
            ) : (
              <div className="p-12 flex flex-col items-center justify-center gap-3 bg-white/80 border border-slate-200/80 rounded-2xl text-center">
                <Loader2 size={24} className="animate-spin text-sky-600" />
                <span className="text-sm font-bold text-slate-600">Đang tải dữ liệu hồ sơ...</span>
              </div>
            )}

            {/* Logout Options Row */}
            <div className="mt-10 pt-6 border-t border-slate-200 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleLogoutCurrent}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs sm:text-sm transition-all cursor-pointer"
              >
                <LogOut size={16} />
                <span>Đăng xuất tài khoản này</span>
              </button>
              <button
                type="button"
                onClick={handleLogoutAll}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-100/70 hover:bg-red-100 text-red-800 border border-red-300 font-bold text-xs sm:text-sm transition-all cursor-pointer"
              >
                <Power size={16} />
                <span>Đăng xuất tất cả tài khoản</span>
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Password Change Modal */}
      <PasswordModal
        isOpen={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
        showToast={showToast}
      />

      {/* Floating Status Toasts */}
      <Toast toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
