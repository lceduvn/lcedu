import React, { useState, useEffect, useRef } from 'react';
import Navbar from '../../components/Navbar';
import { EduPortalApp } from './EduPortalApp';
import { TimetableApp } from '../../timetable/TimetableApp';
import { PhysicsLabApp } from '../../components/PhysicsLab/PhysicsLabApp';
import { StudentExamApp } from './StudentExamApp';
import { TeacherEduApp } from './TeacherEduApp';
import { TeacherHubApp } from './TeacherHubApp';
import { ClassEduApp } from './ClassEduApp';
import { AdminEduApp } from './AdminEduApp';
import { TeacherQuizApp } from './components/quiz/TeacherQuizApp';
import { StudentQuizApp } from './components/quiz/StudentQuizApp';
import SettingsApp from '../../settings/SettingsApp';
import AdminHubApp from '../hub/AdminHubApp';
import AdminOwnerApp from '../owner/AdminOwnerApp';
import AdminDashApp from '../dash/AdminDashApp';
import LoginApp from '../../auth/LoginApp';
import RegisterApp from '../../auth/RegisterApp';
import RecoveryApp from '../../auth/RecoveryApp';
import { AppViewErrorBoundary } from './components/AppViewErrorBoundary';
import StatusApp from '../../status/StatusApp';
import NotificationsPage from '../../notifications/NotificationsPage';

function cleanPathname(pathname: string): string {
  let p = (pathname || '/').toLowerCase().replace(/\/+$/, '') || '/';
  if (p === '/edu' || p === '/edu/') return '/';
  if (p.startsWith('/edu/')) {
    p = p.substring(4) || '/';
  }
  return p;
}

function isAppShellPath(pathname: string): boolean {
  const p = cleanPathname(pathname);
  return (
    p === '/' ||
    p === '/index.html' ||
    p.startsWith('/timetable') ||
    p.startsWith('/timtable') ||
    p.startsWith('/physics-lab') ||
    p.startsWith('/exam') ||
    p.startsWith('/class') ||
    p.startsWith('/teacher') ||
    p.startsWith('/quiz') ||
    p.startsWith('/admin') ||
    p.startsWith('/settings') ||
    p.startsWith('/auth/settings') ||
    p.startsWith('/auth/login') ||
    p.startsWith('/auth/register') ||
    p.startsWith('/auth/recovery') ||
    p.startsWith('/noti') ||
    p.startsWith('/notifications') ||
    p.startsWith('/thong-bao') ||
    p.startsWith('/status')
  );
}

export function AppShell() {
  const mainScrollRef = useRef<HTMLElement | null>(null);

  const [currentPath, setCurrentPath] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return cleanPathname(window.location.pathname);
    }
    return '/';
  });

  const [searchParams, setSearchParams] = useState<string>(() => {
    return typeof window !== 'undefined' ? window.location.search : '';
  });

  // User state sync across auth events & multi-account switching
  const getActiveUser = () => {
    try {
      if ((window as any).NDAccounts) return (window as any).NDAccounts.getActiveAccount();
      if ((window as any).LCAccounts) return (window as any).LCAccounts.getActiveAccount();
      const raw = localStorage.getItem('nd_user') || localStorage.getItem('lc_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };

  const [currentUser, setCurrentUser] = useState<any>(getActiveUser);

  useEffect(() => {
    const handleAuthChange = (e: any) => {
      if (e?.detail?.profile) {
        setCurrentUser(e.detail.profile);
      } else {
        setCurrentUser(getActiveUser());
      }
    };

    const handleAccountSwitched = () => {
      setCurrentUser(getActiveUser());
    };

    window.addEventListener('lc-auth-state-changed', handleAuthChange);
    window.addEventListener('nd-auth-state-changed', handleAuthChange);
    window.addEventListener('canonical-auth-state-changed', handleAuthChange);
    window.addEventListener('nd-account-switched', handleAccountSwitched);
    window.addEventListener('storage', handleAuthChange);
    window.addEventListener('popstate', handleAccountSwitched);
    window.addEventListener('cl-route-changed', handleAccountSwitched);

    return () => {
      window.removeEventListener('lc-auth-state-changed', handleAuthChange);
      window.removeEventListener('nd-auth-state-changed', handleAuthChange);
      window.removeEventListener('canonical-auth-state-changed', handleAuthChange);
      window.removeEventListener('nd-account-switched', handleAccountSwitched);
      window.removeEventListener('storage', handleAuthChange);
      window.removeEventListener('popstate', handleAccountSwitched);
      window.removeEventListener('cl-route-changed', handleAccountSwitched);
    };
  }, []);

  const handleOpenLogin = () => {
    window.dispatchEvent(new CustomEvent('lc-auth-modal-open', { detail: { mode: 'login' } }));
    window.dispatchEvent(new CustomEvent('cl-edu-open-auth', { detail: { mode: 'login' } }));
  };

  // Client-side Navigation helper
  const navigate = (toUrl: string, replace = false) => {
    try {
      const url = new URL(toUrl, window.location.origin);
      // If external host or not a view handled by AppShell, perform real browser navigation
      if (url.origin !== window.location.origin || !isAppShellPath(url.pathname)) {
        window.location.href = toUrl;
        return;
      }

      let p = cleanPathname(url.pathname);
      const cleanUrl = p + (url.search || '') + (url.hash || '');

      if (replace) {
        window.history.replaceState(null, '', cleanUrl);
      } else {
        window.history.pushState(null, '', cleanUrl);
      }

      setCurrentPath(p);
      setSearchParams(url.search);

      // Scroll viewport back to top
      if (mainScrollRef.current) {
        mainScrollRef.current.scrollTo({ top: 0, behavior: 'instant' });
      }
      window.scrollTo({ top: 0, behavior: 'instant' });

      // Notify any listeners
      window.dispatchEvent(
        new CustomEvent('cl-route-changed', {
          detail: { path: p, search: url.search, fullUrl: cleanUrl },
        })
      );
    } catch (e) {
      console.error('[SPA Navigation Error]', e);
      window.location.href = toUrl;
    }
  };

  // Expose global navigate and clean up on unmount
  useEffect(() => {
    (window as any).navigateTo = navigate;
    return () => {
      if ((window as any).navigateTo === navigate) {
        delete (window as any).navigateTo;
      }
    };
  }, []);

  // Sync with browser back/forward buttons & custom events
  useEffect(() => {
    const handlePopState = () => {
      const p = cleanPathname(window.location.pathname);
      setCurrentPath(p);
      setSearchParams(window.location.search);
      if (mainScrollRef.current) {
        mainScrollRef.current.scrollTo({ top: 0, behavior: 'instant' });
      }
      window.scrollTo({ top: 0, behavior: 'instant' });
    };

    const handleCustomNav = (e: any) => {
      if (e?.detail?.url) {
        navigate(e.detail.url, Boolean(e.detail.replace));
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('cl-spa-navigate', handleCustomNav);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('cl-spa-navigate', handleCustomNav);
    };
  }, []);

  // Intercept all clicks on internal links to provide a single-page app experience
  useEffect(() => {
    const handleAnchorClick = (e: MouseEvent) => {
      const anchor = (e.target as HTMLElement)?.closest('a');
      if (!anchor) return;

      const href = anchor.getAttribute('href');
      const target = anchor.getAttribute('target');
      const download = anchor.getAttribute('download');

      if (!href || download || (target && target !== '_self')) return;
      if (
        href.startsWith('mailto:') ||
        href.startsWith('tel:') ||
        href.startsWith('javascript:') ||
        href.startsWith('#')
      ) {
        return;
      }
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;

      try {
        const url = new URL(href, window.location.origin);
        if (url.origin !== window.location.origin) return; // External site

        if (isAppShellPath(url.pathname)) {
          e.preventDefault();
          navigate(href);
        }
      } catch (_) {}
    };

    document.addEventListener('click', handleAnchorClick);
    return () => document.removeEventListener('click', handleAnchorClick);
  }, []);

  // Clean initial legacy /edu URL in address bar if loaded directly
  useEffect(() => {
    const rawPath = window.location.pathname;
    if (rawPath.toLowerCase().startsWith('/edu')) {
      const clean = cleanPathname(rawPath);
      window.history.replaceState(null, '', clean + window.location.search + window.location.hash);
    }
  }, []);

  // Resolve current active component
  const renderCurrentView = () => {
    // 1. Teacher exam editor: /teacher/exam, /teacher/exam/taode, /teacher/exam/:id
    if (currentPath.startsWith('/teacher/exam')) {
      return <TeacherEduApp key="teacher-exam" currentPath={currentPath} />;
    }

    // 2. Teacher class management: /teacher/class
    if (currentPath.startsWith('/teacher/class')) {
      return <ClassEduApp key="/teacher/class" isTeacherMode={true} />;
    }

    // 2.4. Redirect legacy /quiz/teacher to /teacher/quiz
    if (currentPath === '/quiz/teacher' || currentPath.startsWith('/quiz/teacher/')) {
      const sub = currentPath.replace(/^\/quiz\/teacher/, '');
      const target = '/teacher/quiz' + sub;
      navigate(target, true);
      return <TeacherQuizApp key="teacher-quiz" currentPath={target} />;
    }

    // 2.5. Quiz Teacher Studio & Repository: /teacher/quiz, /teacher/quiz/taode, /teacher/quiz/:id
    if (currentPath.startsWith('/teacher/quiz')) {
      return <TeacherQuizApp key="teacher-quiz" currentPath={currentPath} />;
    }

    // 2.6. Teacher tools hub: /teacher
    if (currentPath.startsWith('/teacher')) {
      return <TeacherHubApp key="/teacher" />;
    }

    // 3.5. Quiz Student Player: /quiz or /quiz/play
    if (currentPath.startsWith('/quiz')) {
      return <StudentQuizApp key="/quiz" />;
    }

    // 4. Timetable: /timetable or /timtable or ?tab=timetable or #timetable
    const params = new URLSearchParams(searchParams);
    if (
      currentPath.startsWith('/timetable') ||
      currentPath.startsWith('/timtable') ||
      params.get('tab') === 'timetable'
    ) {
      return <TimetableApp key="/timetable" />;
    }

    // 5. Physics Lab: /physics-lab or ?tab=physics-lab or #physics-lab
    if (currentPath.startsWith('/physics-lab') || params.get('tab') === 'physics-lab') {
      return <PhysicsLabApp key="/physics-lab" />;
    }

    // 6. Student Exam: /exam
    if (currentPath.startsWith('/exam')) {
      // Nếu có mã đề (query param ?id=, ?path=, ?src=, query trần dạng ?DE_THI, hoặc pathname con /exam/:id)
      // thì mở trực tiếp phòng thi / làm bài StudentExamApp
      const hasExamParam =
        params.has('id') ||
        params.has('path') ||
        params.has('src') ||
        (searchParams && !searchParams.includes('=') && searchParams.replace(/^\?/, '').trim().length > 0);
      const pathSubSeg = currentPath.replace(/^\/exam\/?/, '').split('/')[0] || '';
      const hasPathExamId = Boolean(pathSubSeg && pathSubSeg !== 'index.html');

      if (hasExamParam || hasPathExamId) {
        return <StudentExamApp key={`student-exam-${searchParams}-${pathSubSeg}`} />;
      }

      // Ngược lại, nếu chỉ truy cập /exam/ (không kèm mã đề) thì hiển thị trang duyệt đề gốc EduPortalApp
      return <EduPortalApp key="/exam" />;
    }

    // 7. Student Class: /class
    if (currentPath.startsWith('/class')) {
      return <ClassEduApp key="/class" isTeacherMode={false} />;
    }

    // 8. Admin Edu: /admin/edu
    if (currentPath.startsWith('/admin/edu')) {
      return <AdminEduApp key="/admin/edu" />;
    }

    // 9. Admin Owner: /admin/owner
    if (currentPath.startsWith('/admin/owner')) {
      return <AdminOwnerApp key="/admin/owner" hideNavbar={true} />;
    }

    // 10. Admin Dash: /admin/dash
    if (currentPath.startsWith('/admin/dash')) {
      return <AdminDashApp key="/admin/dash" hideNavbar={true} />;
    }

    // 11. Admin Hub: /admin or /admin/hub
    if (
      currentPath === '/admin' ||
      currentPath.startsWith('/admin/hub') ||
      currentPath === '/admin/index.html'
    ) {
      return <AdminHubApp key="/admin" hideNavbar={true} />;
    }

    // 12. Settings: /settings or /auth/settings
    if (currentPath.startsWith('/settings') || currentPath.startsWith('/auth/settings')) {
      return <SettingsApp key="/settings" hideNavbar={true} />;
    }

    // 13. Auth pages
    if (currentPath.startsWith('/auth/login')) {
      return <LoginApp key="/auth/login" />;
    }
    if (currentPath.startsWith('/auth/register')) {
      return <RegisterApp key="/auth/register" />;
    }
    if (currentPath.startsWith('/auth/recovery')) {
      return <RecoveryApp key="/auth/recovery" />;
    }

    // 13.5. Notifications Dedicated Page: /noti (chính thức), /notifications or /thong-bao
    if (
      currentPath === '/noti' ||
      currentPath.startsWith('/noti/') ||
      currentPath.startsWith('/notifications') ||
      currentPath.startsWith('/thong-bao')
    ) {
      return <NotificationsPage key="/noti" onBack={() => navigate('/')} />;
    }

    // 14. Status LC: /status or /status/:lcid
    if (currentPath.startsWith('/status')) {
      return (
        <StatusApp
          key="/status"
          currentUser={currentUser}
          initialPath={currentPath + (searchParams || '')}
          showToast={(msg: string, type?: 'success' | 'error' | 'info') => {
            if ((window as any).showToast) {
              (window as any).showToast(msg, type);
            }
          }}
          onRequestLogin={handleOpenLogin}
        />
      );
    }

    // Default: Status LC là trang mặc định (/)
    {
      return (
        <StatusApp
          key="/status-home"
          currentUser={currentUser}
          initialPath="/status"
          showToast={(msg: string, type?: 'success' | 'error' | 'info') => {
            if ((window as any).showToast) {
              (window as any).showToast(msg, type);
            }
          }}
          onRequestLogin={handleOpenLogin}
        />
      );
    }
  };

  return (
    <div className="h-screen h-[100dvh] w-full flex flex-col bg-[#f0f7ff] text-[#1e293b] overflow-hidden font-['Nunito',sans-serif]">
      {/* Top Persistent App Header / Navbar */}
      <div className="shrink-0 z-50 w-full">
        <Navbar currentPath={currentPath} />
      </div>

      {/* Main Single Page Dynamic Content View: Attached directly below navbar */}
      <main
        id="lc-app-main-viewport"
        ref={mainScrollRef}
        className="flex-1 w-full overflow-y-auto overflow-x-hidden relative flex flex-col"
      >
        <AppViewErrorBoundary
          currentPath={currentPath}
          onRetry={() => {
            setCurrentPath(cleanPathname(window.location.pathname));
          }}
        >
          {renderCurrentView()}
        </AppViewErrorBoundary>
      </main>
    </div>
  );
}
