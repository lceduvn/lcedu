import React, { useState, useEffect, useRef } from 'react';
import Navbar from '../../components/Navbar';
import { AmbientCaroBackground } from '../../components/AmbientCaroBackground';
import { EduPortalApp } from './EduPortalApp';
import { updatePageOpenGraphMeta } from '../../services/bannerGenerator';
import { TimetableApp } from '../../timetable/TimetableApp';
import { PhysicsLabApp } from '../../components/PhysicsLab/PhysicsLabApp';
import { StudentExamApp } from './StudentExamApp';
import { TeacherEduApp } from './TeacherEduApp';
import { TeacherHubApp } from './TeacherHubApp';
import { TeacherProctoringApp } from './TeacherProctoringApp';
import { ClassEduApp } from './ClassEduApp';
import { AdminEduApp } from './AdminEduApp';
import { TeacherQuizApp } from './components/quiz/TeacherQuizApp';
import { StudentQuizApp } from './components/quiz/StudentQuizApp';
import SettingsApp from '../../settings/SettingsApp';
import AdminHubApp from '../hub/AdminHubApp';
import AdminOwnerApp from '../owner/AdminOwnerApp';
import AdminDashApp from '../dash/AdminDashApp';
import AdminNotesApp from '../notes/AdminNotesApp';
import LoginApp from '../../auth/LoginApp';
import RegisterApp from '../../auth/RegisterApp';
import RecoveryApp from '../../auth/RecoveryApp';
import { AppViewErrorBoundary } from './components/AppViewErrorBoundary';
import StatusApp from '../../status/StatusApp';
import NotificationsPage from '../../notifications/NotificationsPage';
import VocabApp from '../../edu/pages/VocabApp';
import PeriodicTableApp from '../../edu/pages/PeriodicTableApp';
import TypingMasterApp from '../../edu/pages/TypingMasterApp';
import PoemStudyApp from '../../edu/pages/PoemStudyApp';
import NotFoundPage from '../../components/NotFoundPage';
import { LearnApp } from '../../learn/LearnApp';
import { LearnLessonDetailApp } from '../../learn/LearnLessonDetailApp';
import { TeacherLearnApp } from '../../learn/TeacherLearnApp';
import { TeacherLearnEditorApp } from '../../learn/TeacherLearnEditorApp';
import { AdminExamApp } from '../exam/AdminExamApp';
import { AdminLearnApp } from '../learn/AdminLearnApp';
import { MicrosoftViewerLabApp } from '../../learn/MicrosoftViewerLabApp';
import { OpenSourceCreditsApp } from '../../components/OpenSourceCreditsApp';
import { ReloginNoticeModal } from '../../components/ReloginNoticeModal';
import HomePage from '../../pages/HomePage';
import { BetaHubPage } from './components/beta/BetaHubPage';

function cleanPathname(pathname: string): string {
  let p = (pathname || '/').toLowerCase().replace(/\/+$/, '') || '/';
  if (p === '/edu' || p === '/edu/') return '/';
  if (p.startsWith('/edu/')) {
    p = p.substring(4) || '/';
  }
  if (p === '/beta') return '/beta';
  if (p.startsWith('/beta/')) {
    p = p.substring(5) || '/';
  }
  return p;
}

function isAppShellPath(pathname: string): boolean {
  const p = cleanPathname(pathname);
  return (
    p === '/' ||
    p === '/beta' ||
    p === '/index.html' ||
    p === '/404' ||
    p === '/404.html' ||
    p.startsWith('/timetable') ||
    p.startsWith('/timtable') ||
    p.startsWith('/physics-lab') ||
    p.startsWith('/exam') ||
    p.startsWith('/class') ||
    p.startsWith('/teacher') ||
    p.startsWith('/quiz') ||
    p.startsWith('/learn') ||
    p.startsWith('/admin') ||
    p.startsWith('/settings') ||
    p.startsWith('/auth/settings') ||
    p.startsWith('/noti') ||
    p.startsWith('/status') ||
    p.startsWith('/voc') ||
    p.startsWith('/hoc-bang-tuan-hoan-hoa-hoc') ||
    p.startsWith('/typing-master') ||
    p.startsWith('/nguvan') ||
    p.startsWith('/poem') ||
    p.startsWith('/ms-viewer-lab') ||
    p.startsWith('/credits') ||
    p.startsWith('/open-source')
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
  const [reauthModalState, setReauthModalState] = useState<{ isOpen: boolean; errorMessage?: string; sourceContext?: string }>({ isOpen: false });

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

    const handleReAuthNotice = (e: any) => {
      setReauthModalState({
        isOpen: true,
        errorMessage: e?.detail?.errorMessage,
        sourceContext: e?.detail?.sourceContext,
      });
    };
    window.addEventListener('lc-reauth-notice', handleReAuthNotice);

    return () => {
      window.removeEventListener('lc-auth-state-changed', handleAuthChange);
      window.removeEventListener('nd-auth-state-changed', handleAuthChange);
      window.removeEventListener('canonical-auth-state-changed', handleAuthChange);
      window.removeEventListener('nd-account-switched', handleAccountSwitched);
      window.removeEventListener('storage', handleAuthChange);
      window.removeEventListener('popstate', handleAccountSwitched);
      window.removeEventListener('cl-route-changed', handleAccountSwitched);
      window.removeEventListener('lc-reauth-notice', handleReAuthNotice);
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
      const hasBetaPrefix = url.pathname.toLowerCase().startsWith('/beta');
      const browserPath = hasBetaPrefix && p !== '/beta' ? `/beta${p === '/' ? '' : p}` : p;
      const cleanUrl = browserPath + (url.search || '') + (url.hash || '');

      if (replace) {
        window.history.replaceState(null, '', cleanUrl);
      } else {
        window.history.pushState(null, '', cleanUrl);
        window.dispatchEvent(new CustomEvent('lc-location-change'));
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
      // Skip events that were already handled (e.g. by a React onClick with stopPropagation)
      if (e.defaultPrevented) return;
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

  // Tự động đồng bộ Meta Open Graph theo từng hệ thống con khi chuyển trang
  useEffect(() => {
    const p = currentPath;
    let title = 'LC Edu | Nền tảng Giáo dục & Khảo thí Trực tuyến';
    let desc = 'Hệ sinh thái ôn luyện, khảo thí, thời khóa biểu và mạng xã hội học tập LC Edu.';

    if (p.startsWith('/timetable')) {
      title = 'Thời khóa biểu | LC Edu';
      desc = 'Thời khóa biểu thông minh, đồng bộ lịch học và xếp lịch tự động trên LC Edu.';
    } else if (p.startsWith('/physics-lab')) {
      title = 'Phòng Thí Nghiệm Vật Lý Ảo | LC Edu';
      desc = 'Mô phỏng thí nghiệm vật lý tương tác trực quan 2D/3D trên nền tảng LC Edu.';
    } else if (p.startsWith('/quiz')) {
      title = 'Đấu Trí Quiz Live | LC Edu';
      desc = 'Phòng đấu trí trực tiếp, thi đấu trắc nghiệm realtime kịch tính trên LC Edu.';
    } else if (p.startsWith('/learn') || p.startsWith('/teacher/learn')) {
      title = 'Tài Liệu Học Tập & Bài Giảng Trực Tuyến | LC Edu';
      desc = 'Kho tài liệu học tập, bài giảng đa phương tiện, đồ thị LaTeX và tương tác trực tuyến trên LC Edu.';
    } else if (p.startsWith('/teacher/proctoring')) {
      title = 'Giám Sát Phòng Thi Trực Tuyến | LC Edu';
      desc = 'Trung tâm giám sát phòng thi trực tiếp, phân tích vi phạm và bằng chứng video trên LC Edu.';
    } else if (p.startsWith('/teacher')) {
      title = 'Cổng Giáo Viên | LC Edu';
      desc = 'Quản lý đề thi, lớp học và tổ chức phòng thi trực tuyến dành cho giáo viên.';
    } else if (p.startsWith('/class')) {
      title = 'Lớp Học Trực Tuyến | LC Edu';
      desc = 'Không gian lớp học trực tuyến, tài liệu và bài tập trên LC Edu.';
    } else if (p.startsWith('/admin')) {
      title = 'Quản Trị Viên Hệ Thống | LC Edu';
      desc = 'Bảng điều khiển quản trị viên và khảo thí toàn diện LC Edu.';
    } else if (p.startsWith('/settings')) {
      title = 'Cài Đặt Hồ Sơ | LC Edu';
      desc = 'Quản lý tài khoản, mã LCID và bảo mật hệ thống.';
    } else if (p.startsWith('/status')) {
      title = 'Status LC - Mạng Xã Hội Học Tập | LC Edu';
      desc = 'Không gian chia sẻ kiến thức, trao đổi bài học và hỏi đáp cùng trợ lý AI.';
    } else if (p === '/404' || p === '/404.html' || !isAppShellPath(p)) {
      title = '404 - Không Tìm Thấy Trang | LC Edu';
      desc = 'Trang bạn đang truy cập không tồn tại hoặc đã được chuyển sang địa chỉ mới trên LC Edu.';
    }

    updatePageOpenGraphMeta({
      title,
      description: desc,
      url: window.location.href,
    });
  }, [currentPath]);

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

    // 2.2. Dedicated Teacher Exam Proctoring Center: /teacher/proctoring
    if (currentPath.startsWith('/teacher/proctoring')) {
      return <TeacherProctoringApp key="/teacher/proctoring" />;
    }

    // 2.4. Redirect legacy /quiz/teacher to /teacher/quiz
    if (currentPath === '/beta') {
      return <BetaHubPage />;
    }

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

    // 2.55. Teacher Learn & Document Editor: /teacher/learn/editor
    if (currentPath.startsWith('/teacher/learn/editor')) {
      return <TeacherLearnEditorApp key="teacher-learn-editor" />;
    }

    // 2.56. Teacher Learn Management: /teacher/learn
    if (currentPath.startsWith('/teacher/learn')) {
      return <TeacherLearnApp key="teacher-learn" />;
    }

    // 2.6. Teacher tools hub: /teacher
    if (currentPath.startsWith('/teacher')) {
      return <TeacherHubApp key="/teacher" />;
    }

    // 3.5. Quiz Student Player: /quiz or /quiz/play
    if (currentPath.startsWith('/quiz')) {
      return <StudentQuizApp key="/quiz" />;
    }

    const params = new URLSearchParams(searchParams);

    // 3.8. Learn & Courseware / Materials: /learn, /learn/:id, or /learn?id=...
    if (currentPath === '/credits' || currentPath === '/open-source') {
      return <OpenSourceCreditsApp key="open-source-credits" />;
    }

    if (currentPath === '/learn/ms-viewer-lab' || currentPath.startsWith('/ms-viewer-lab')) {
      return <MicrosoftViewerLabApp key="ms-viewer-lab" />;
    }

    if (currentPath.startsWith('/learn')) {
      const pathSub = currentPath.replace(/^\/learn\/?/, '').trim();
      const queryId = params.get('id') || params.get('lessonId') || '';
      const lessonId = (pathSub && pathSub !== 'index.html') ? pathSub : queryId;
      if (lessonId && lessonId !== 'index.html') {
        return <LearnLessonDetailApp key={`learn-${lessonId}`} lessonId={lessonId} />;
      }
      return <LearnApp key="/learn" currentPath={currentPath} />;
    }

    // 4. Timetable: /timetable or /timtable or ?tab=timetable or #timetable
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

    // 8. Admin Exam (Duyệt đề thi chuẩn theo link mã đề): /admin/exam
    if (currentPath.startsWith('/admin/exam')) {
      return <AdminExamApp key="admin-exam" currentPath={currentPath} />;
    }

    // 8.5. Admin Learn (Duyệt bài học chuẩn theo link mã bài): /admin/learn
    if (currentPath.startsWith('/admin/learn')) {
      return <AdminLearnApp key="admin-learn" currentPath={currentPath} />;
    }

    // Chuyển hướng legacy /admin/edu sang /admin/exam
    if (currentPath.startsWith('/admin/edu')) {
      navigateTo('/admin/exam', true);
      return <AdminExamApp key="admin-exam" currentPath="/admin/exam" />;
    }

    // 9. Admin Owner: /admin/owner
    if (currentPath.startsWith('/admin/owner')) {
      return <AdminOwnerApp key="/admin/owner" hideNavbar={true} />;
    }

    // 10. Admin Dash: /admin/dash
    if (currentPath.startsWith('/admin/dash')) {
      return <AdminDashApp key="/admin/dash" hideNavbar={true} />;
    }

    // 10.5. Admin Dev Notes: /admin/notes
    if (currentPath.startsWith('/admin/notes')) {
      return <AdminNotesApp key="/admin/notes" hideNavbar={true} />;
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

    // 13.5. Notifications Dedicated Page: /noti (chính thức)
    if (
      currentPath === '/noti' ||
      currentPath.startsWith('/noti/')
    ) {
      return <NotificationsPage key="/noti" onBack={() => navigate('/')} />;
    }

    // 13.6. Mini Tools / Edu Static modules transformed to React
    if (currentPath.startsWith('/voc')) {
      return <VocabApp key="/voc" />;
    }
    if (currentPath.startsWith('/hoc-bang-tuan-hoan-hoa-hoc')) {
      return <PeriodicTableApp key="/hoc-bang-tuan-hoan-hoa-hoc" />;
    }
    if (currentPath.startsWith('/typing-master')) {
      return <TypingMasterApp key="/typing-master" />;
    }
    if (currentPath.startsWith('/nguvan') || currentPath.startsWith('/poem')) {
      return <PoemStudyApp key="/poem" />;
    }

    // 14. Status LC: /status or /status/:lcid
    if (currentPath.startsWith('/status')) {
      return (
        <StatusApp
          key="/status"
          currentUser={currentUser}
          initialPath={currentPath}
          showToast={(msg: string, type?: 'success' | 'error' | 'info') => {
            if ((window as any).showToast) {
              (window as any).showToast(msg, type);
            }
          }}
          onRequestLogin={handleOpenLogin}
        />
      );
    }

    // 15. Default Trang Chủ (/) hoặc /index.html
    if (currentPath === '/' || currentPath === '/index.html') {
      return (
        <HomePage
          key="/portal-home"
          currentUser={currentUser}
          onRequestLogin={handleOpenLogin}
          showToast={(msg: string, type?: 'success' | 'error' | 'info') => {
            if ((window as any).showToast) {
              (window as any).showToast(msg, type);
            }
          }}
        />
      );
    }

    // 16. Fallback 404 Not Found Page cho tất cả các đường dẫn không hợp lệ
    return (
      <NotFoundPage
        key={`not-found-${currentPath}`}
        currentPath={currentPath}
        onGoHome={() => navigate('/')}
      />
    );
  };

  return (
    <div className="h-screen h-[100dvh] w-full flex flex-col bg-transparent text-[#1e293b] overflow-hidden font-['Nunito',sans-serif] relative">
      {/* Nền Caro Mờ Cố Định Toàn Hệ Thống Có Hiệu Ứng */}
      <AmbientCaroBackground />

      {/* Top Persistent App Header / Navbar */}
      <div className="shrink-0 z-50 w-full">
        <Navbar currentPath={currentPath} />
      </div>

      {/* Main Single Page Dynamic Content View: Attached directly below navbar */}
      {(() => {
        const isExamTaking =
          currentPath.startsWith('/exam') &&
          (() => {
            const params = new URLSearchParams(searchParams);
            const hasExamParam =
              params.has('id') ||
              params.has('path') ||
              params.has('src') ||
              (searchParams && !searchParams.includes('=') && searchParams.replace(/^\?/, '').trim().length > 0);
            const pathSubSeg = currentPath.replace(/^\/exam\/?/, '').split('/')[0] || '';
            const hasPathExamId = Boolean(pathSubSeg && pathSubSeg !== 'index.html');
            return hasExamParam || hasPathExamId;
          })();

        const isFixedApp =
          (currentPath.startsWith('/teacher') && !currentPath.startsWith('/teacher/class')) ||
          currentPath.startsWith('/quiz') ||
          isExamTaking ||
          currentPath.startsWith('/status');

        return (
          <main
            id="lc-app-main-viewport"
            ref={mainScrollRef}
            className={`flex-1 w-full relative z-10 flex flex-col min-h-0 ${
              isFixedApp ? 'overflow-hidden' : 'overflow-y-auto overflow-x-hidden'
            }`}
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
        );
      })()}
      {/* Modal khuyên đăng xuất và đăng nhập lại khi gặp lỗi DB / 403 */}
      <ReloginNoticeModal
        isOpen={reauthModalState.isOpen}
        onClose={() => setReauthModalState((prev) => ({ ...prev, isOpen: false }))}
        errorMessage={reauthModalState.errorMessage}
        sourceContext={reauthModalState.sourceContext}
      />
    </div>
  );
}
