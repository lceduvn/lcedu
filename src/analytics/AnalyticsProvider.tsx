import React, { createContext, useContext, useEffect, useState } from 'react';
import { analyticsConfig, fetchFirestoreAnalyticsConfig, hasAnyRemoteKey } from './config';
import { initAllProviders } from './providers';
import { tracker } from './tracker';
import { StemReportPanel } from './StemReportPanel';
import { initGlobalErrorTracker, captureAppException, ErrorContext } from './errorTracker';
import { TrackEventOptions, UserIdentifyData } from './types';

interface AnalyticsContextType {
  trackEvent: (name: string, options?: TrackEventOptions) => void;
  trackPageView: (title?: string, path?: string) => void;
  startTimer: (taskName: string, props?: Record<string, unknown>) => void;
  endTimer: (taskName: string, extraProps?: Record<string, unknown>) => number;
  identify: (user: UserIdentifyData) => void;
  logout: () => void;
  captureException: (error: unknown, context?: ErrorContext) => void;
  openStemReport: () => void;
  closeStemReport: () => void;
  isStemReportOpen: boolean;
}

const AnalyticsContext = createContext<AnalyticsContextType | null>(null);

/**
 * Determine if current window route is inside Admin domain
 */
export const isAdminPath = (): boolean => {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase();
  return (
    path.startsWith('/admin') ||
    path.includes('/admin/') ||
    path.includes('/admin') ||
    path.startsWith('/edu/admin')
  );
};

export interface AnalyticsProviderProps {
  children: React.ReactNode;
  /**
   * Optional custom user identity to attach on load
   */
  initialUser?: UserIdentifyData;
  /**
   * Whether to enable keyboard shortcut (Ctrl + Shift + A) to open STEM report panel
   * Defaults to true
   */
  enableShortcut?: boolean;
}

export const AnalyticsProvider: React.FC<AnalyticsProviderProps> = ({
  children,
  initialUser,
  enableShortcut = true,
}) => {
  const [isStemReportOpen, setIsStemReportOpen] = useState(false);
  const [currentIsAdmin, setCurrentIsAdmin] = useState(isAdminPath);

  useEffect(() => {
    const syncAdminPath = () => {
      setCurrentIsAdmin(isAdminPath());
    };

    window.addEventListener('popstate', syncAdminPath);
    window.addEventListener('cl-route-changed', syncAdminPath);
    return () => {
      window.removeEventListener('popstate', syncAdminPath);
      window.removeEventListener('cl-route-changed', syncAdminPath);
    };
  }, []);

  useEffect(() => {
    // 1. Initial synchronous startup from Tier 1 (.env) and Tier 2 (window.EDU_CONFIG)
    initAllProviders();

    // 1b. Initialize global error tracker (PostHog & /admin/notes auto-reporting)
    initGlobalErrorTracker();

    // 2. Setup declarative auto-tracking on document (data-track, data-track-feature)
    tracker.setupAutoTracking();

    // 3. Attach initial user if provided, or detect from local authenticated user (LCAccounts / nd_user)
    if (initialUser) {
      tracker.identify(initialUser);
    } else {
      try {
        const rawUser = localStorage.getItem('nd_user');
        if (rawUser) {
          const u = JSON.parse(rawUser);
          if (u?.codeId || u?.lcid || u?.uid) {
            tracker.identify({
              userId: u.codeId || u.uid || u.lcid,
              name: u.name || u.displayName || u.lcid,
              email: u.email,
              role: u.role || 'user',
            });
          }
        }
      } catch {
        // ignore
      }
    }

    // 4. Initial pageview tracking
    tracker.trackPageView(document.title, window.location.pathname);

    // 5. Tier 3: Async Firestore Config Fallback (system_config/analytics_config)
    if (!hasAnyRemoteKey()) {
      fetchFirestoreAnalyticsConfig().then((updated) => {
        if (updated && analyticsConfig.enabled) {
          initAllProviders();
        }
      });
    }

    // 6. Track page transitions on HTML5 history changes (pushState, replaceState, popstate)
    let pageviewDebounceTimer: any = null;
    const handleLocationChange = () => {
      setCurrentIsAdmin(isAdminPath());
      if (pageviewDebounceTimer) clearTimeout(pageviewDebounceTimer);
      pageviewDebounceTimer = setTimeout(() => {
        tracker.trackPageView(document.title, window.location.pathname);
      }, 100);
    };

    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('cl-route-changed', handleLocationChange);

    // Monkey-patch pushState & replaceState to capture programmatic SPA route transitions
    const originalPushState = window.history.pushState;
    window.history.pushState = function (...args) {
      const res = originalPushState.apply(this, args);
      handleLocationChange();
      return res;
    };

    const originalReplaceState = window.history.replaceState;
    window.history.replaceState = function (...args) {
      const res = originalReplaceState.apply(this, args);
      handleLocationChange();
      return res;
    };

    // 7. Keyboard shortcut listener: ONLY ACTIVE INSIDE ADMIN ROUTES (/admin...)
    // Uses capture phase to guarantee interception before browser/extensions swallow it
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!enableShortcut || analyticsConfig.disableReportPanel) return;

      // STRICT CHECK: Only permit opening StemReportPanel when inside Admin path
      if (!isAdminPath()) {
        return; // Do nothing on normal public pages (home, auth, timetable, settings, etc.)
      }

      const isKeyA = e.key === 'a' || e.key === 'A' || e.code === 'KeyA';
      const hasModifier = (e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey;

      if (hasModifier && isKeyA) {
        e.preventDefault();
        e.stopPropagation();
        setIsStemReportOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });

    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('keydown', handleKeyDown, { capture: true } as any);
      window.history.pushState = originalPushState;
      window.history.replaceState = originalReplaceState;
    };
  }, [enableShortcut, initialUser]);

  const value: AnalyticsContextType = {
    trackEvent: (name, options) => tracker.trackEvent(name, options),
    trackPageView: (title, path) => tracker.trackPageView(title, path),
    startTimer: (taskName, props) => tracker.startTimer(taskName, props),
    endTimer: (taskName, extraProps) => tracker.endTimer(taskName, extraProps),
    identify: (user) => tracker.identify(user),
    logout: () => tracker.logout(),
    captureException: (err, ctx) => captureAppException(err, ctx),
    openStemReport: () => {
      if (isAdminPath()) {
        setIsStemReportOpen(true);
      }
    },
    closeStemReport: () => setIsStemReportOpen(false),
    isStemReportOpen,
  };

  return (
    <AnalyticsContext.Provider value={value}>
      {children}
      {(currentIsAdmin || isAdminPath()) && (
        <StemReportPanel isOpen={isStemReportOpen} onClose={() => setIsStemReportOpen(false)} />
      )}
    </AnalyticsContext.Provider>
  );
};

export const useAnalytics = (): AnalyticsContextType => {
  const context = useContext(AnalyticsContext);
  if (!context) {
    // Graceful fallback to raw tracker so components never crash even if used outside Provider
    return {
      trackEvent: (name, options) => tracker.trackEvent(name, options),
      trackPageView: (title, path) => tracker.trackPageView(title, path),
      startTimer: (taskName, props) => tracker.startTimer(taskName, props),
      endTimer: (taskName, extraProps) => tracker.endTimer(taskName, extraProps),
      identify: (user) => tracker.identify(user),
      logout: () => tracker.logout(),
      captureException: (err, ctx) => captureAppException(err, ctx),
      openStemReport: () => {},
      closeStemReport: () => {},
      isStemReportOpen: false,
    };
  }
  return context;
};
