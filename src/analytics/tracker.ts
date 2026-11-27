import { analyticsConfig } from './config';
import { dispatchToProviders, identifyUser, resetUser } from './providers';
import { saveLocalRecord } from './localStorageStore';
import { TaskTimerData, TrackEventOptions, UserIdentifyData } from './types';

// Generate or retrieve persistent browser session ID
const getOrCreateSessionId = (): string => {
  if (typeof window === 'undefined') return 'server_session';
  try {
    let sId = sessionStorage.getItem('stem_analytics_session_id');
    if (!sId) {
      sId = `sess_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
      sessionStorage.setItem('stem_analytics_session_id', sId);
    }
    return sId;
  } catch {
    return 'fallback_session';
  }
};

const getEnvironmentType = (): 'local' | 'staging' | 'production' | 'unknown' => {
  if (typeof window === 'undefined') return 'unknown';
  const host = window.location.hostname.toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1') return 'local';
  if (host.includes('lcedu-vn')) return 'staging';
  if (host.includes('lceduvn')) return 'production';
  return 'unknown';
};

class AnalyticsTracker {
  private activeTimers = new Map<string, TaskTimerData>();
  private isAutoTrackingSetup = false;
  private sessionStartTime = Date.now();
  private totalSessionHiddenTime = 0;
  private lastSessionHiddenStart: number | null = null;
  private sessionId = getOrCreateSessionId();
  private currentUser: UserIdentifyData | null = null;

  // Rapid repeat (rage click) detection cache: { key: lastClickTimestamp }
  private lastClickMap = new Map<string, number>();

  // Deduplication cache to prevent identical events/clicks within a short burst (< 300ms)
  private lastEventEmitMap = new Map<string, number>();
  private lastTrackedPagePath: string = '';
  private lastTrackedPageTime: number = 0;

  constructor() {
    this.setupVisibilityListener();
  }

  public getSessionId(): string {
    return this.sessionId;
  }

  public getCurrentUser(): UserIdentifyData | null {
    if (this.currentUser) return this.currentUser;
    // Fallback inspect nd_user / lc_user from localStorage
    try {
      if (typeof window !== 'undefined') {
        const raw = localStorage.getItem('nd_user') || localStorage.getItem('lc_user');
        if (raw) {
          const u = JSON.parse(raw);
          return {
            userId: u.codeId || u.uid || u.lcid || 'guest',
            name: u.name || u.displayName || u.lcid || '',
            role: u.role || 'user',
            lcid: u.lcid || '',
            email: u.email || '',
          };
        }
      }
    } catch {
      // ignore
    }
    return null;
  }

  /**
   * Check if current route is within the admin section (do not track interactions)
   */
  public isAdminRoute(customPath?: string): boolean {
    if (typeof window === 'undefined') return false;
    const p = (customPath || window.location.pathname).toLowerCase();
    return p.startsWith('/admin') || p.includes('/admin/') || p.includes('/admin') || p.startsWith('/edu/admin');
  }

  /**
   * Listen to Page Visibility API to suspend active duration counting when tab is inactive.
   */
  private setupVisibilityListener() {
    if (typeof document === 'undefined') return;

    document.addEventListener('visibilitychange', () => {
      const now = Date.now();
      if (document.hidden) {
        // Tab went to background
        this.lastSessionHiddenStart = now;

        // Pause all ongoing task timers
        this.activeTimers.forEach((timer) => {
          timer.lastHiddenTime = now;
        });
      } else {
        // Tab came back to foreground
        if (this.lastSessionHiddenStart) {
          this.totalSessionHiddenTime += now - this.lastSessionHiddenStart;
          this.lastSessionHiddenStart = null;
        }

        // Resume all task timers and accumulate inactive time
        this.activeTimers.forEach((timer) => {
          if (timer.lastHiddenTime) {
            timer.totalInactiveTime += now - timer.lastHiddenTime;
            timer.lastHiddenTime = null;
          }
        });
      }
    });
  }

  /**
   * Get active session time in seconds (excluding time spent in background tabs)
   */
  public getActiveSessionDurationSeconds(): number {
    const now = Date.now();
    let currentHidden = this.totalSessionHiddenTime;
    if (document.hidden && this.lastSessionHiddenStart) {
      currentHidden += now - this.lastSessionHiddenStart;
    }
    const activeMs = Math.max(0, now - this.sessionStartTime - currentHidden);
    return Math.round((activeMs / 1000) * 10) / 10;
  }

  /**
   * Get total wall-clock session duration in seconds
   */
  public getTotalSessionDurationSeconds(): number {
    return Math.round(((Date.now() - this.sessionStartTime) / 1000) * 10) / 10;
  }

  /**
   * Identify current user across all analytics providers
   */
  public identify(user: UserIdentifyData): void {
    this.currentUser = user;
    identifyUser(user);
    if (analyticsConfig.debug) {
      console.info('[Analytics] Identified user:', user.userId);
    }
  }

  /**
   * Clear user identity on logout
   */
  public logout(): void {
    this.currentUser = null;
    resetUser();
    if (analyticsConfig.debug) {
      console.info('[Analytics] User reset/logged out');
    }
  }

  /**
   * Track general custom event (e.g. action, feature usage)
   * EXCLUDES admin route interactions completely
   */
  public trackEvent(eventName: string, options: TrackEventOptions = {}): void {
    const currentPath = typeof window !== 'undefined' ? window.location.pathname + window.location.search : '';

    // STRICT CHECK: Do not track any actions/events occurring on admin routes
    if (this.isAdminRoute(currentPath)) {
      return;
    }

    // Deduplication check: Suppress identical event emitted within 300ms
    const now = Date.now();
    const eventFingerprint = `${eventName}_${currentPath}_${options.action || ''}`;
    const lastEmit = this.lastEventEmitMap.get(eventFingerprint) || 0;
    if (now - lastEmit < 300) {
      if (analyticsConfig.debug) {
        console.info(`[Analytics] Debounced duplicate event: "${eventName}" within ${now - lastEmit}ms`);
      }
      return;
    }
    this.lastEventEmitMap.set(eventFingerprint, now);

    const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const isMobile = typeof window !== 'undefined' ? window.innerWidth < 768 : false;
    const env = getEnvironmentType();
    const user = this.getCurrentUser();

    const payload = {
      ...options,
      session_id: this.sessionId,
      user_id: user?.userId,
      lcid: (user as any)?.lcid || user?.userId,
      user_role: user?.role,
      env,
      viewport_width: viewportWidth,
      is_mobile: isMobile,
      timestamp: new Date().toISOString(),
      path: currentPath,
      active_session_seconds: this.getActiveSessionDurationSeconds(),
    };

    // 1. Send to cloud providers (PostHog, Mixpanel, Clarity)
    dispatchToProviders(eventName, payload);

    // 2. Save to local STEM store for offline reporting & validation
    saveLocalRecord({
      sessionId: this.sessionId,
      userId: user?.userId,
      userLcid: (user as any)?.lcid || user?.userId,
      userRole: user?.role,
      env,
      type: 'event',
      name: eventName,
      category: options.category || 'general',
      path: currentPath,
      properties: options,
      isMobile,
      viewportWidth,
      rapidRepeat: Boolean(options.rapid_repeat),
    });

    if (analyticsConfig.debug) {
      console.log(`[Analytics Event] ${eventName}:`, payload);
    }
  }

  /**
   * Track page navigation
   */
  public trackPageView(pageTitle?: string, customPath?: string): void {
    const currentPath = customPath || (typeof window !== 'undefined' ? window.location.pathname + window.location.search : '');

    // STRICT CHECK: Do not track pageviews inside admin routes
    if (this.isAdminRoute(currentPath)) {
      return;
    }

    // Deduplication check: Suppress duplicate pageview for same path within 600ms
    const now = Date.now();
    if (this.lastTrackedPagePath === currentPath && now - this.lastTrackedPageTime < 600) {
      if (analyticsConfig.debug) {
        console.info(`[Analytics] Debounced duplicate pageview: "${currentPath}" within ${now - this.lastTrackedPageTime}ms`);
      }
      return;
    }
    this.lastTrackedPagePath = currentPath;
    this.lastTrackedPageTime = now;

    const title = pageTitle || (typeof document !== 'undefined' ? document.title : '');
    const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const isMobile = typeof window !== 'undefined' ? window.innerWidth < 768 : false;
    const env = getEnvironmentType();
    const user = this.getCurrentUser();

    const payload = {
      session_id: this.sessionId,
      user_id: user?.userId,
      lcid: (user as any)?.lcid || user?.userId,
      user_role: user?.role,
      env,
      page_title: title,
      path: currentPath,
      viewport_width: viewportWidth,
      is_mobile: isMobile,
      active_session_seconds: this.getActiveSessionDurationSeconds(),
    };

    dispatchToProviders('$pageview', payload);

    saveLocalRecord({
      sessionId: this.sessionId,
      userId: user?.userId,
      userLcid: (user as any)?.lcid || user?.userId,
      userRole: user?.role,
      env,
      type: 'pageview',
      name: currentPath,
      category: 'navigation',
      path: currentPath,
      properties: { title },
      isMobile,
      viewportWidth,
    });

    if (analyticsConfig.debug) {
      console.log(`[Analytics PageView] ${currentPath}`);
    }
  }

  /**
   * Start timing a specific experiment/task/feature.
   * Automatically handles background tab pausing via Page Visibility API.
   */
  public startTimer(taskName: string, props?: Record<string, unknown>): void {
    this.activeTimers.set(taskName, {
      taskName,
      startTime: Date.now(),
      totalInactiveTime: 0,
      lastHiddenTime: document.hidden ? Date.now() : null,
      props,
    });

    // Record start event in STEM local store for completion rate calculation
    const currentPath = typeof window !== 'undefined' ? window.location.pathname + window.location.search : '';
    const isMobile = typeof window !== 'undefined' ? window.innerWidth < 768 : false;

    saveLocalRecord({
      sessionId: this.sessionId,
      env: getEnvironmentType(),
      type: 'event',
      name: `task_started_${taskName}`,
      category: 'stem_task_lifecycle',
      path: currentPath,
      properties: { task_name: taskName, ...props },
      isMobile,
      viewportWidth: typeof window !== 'undefined' ? window.innerWidth : 1024,
    });

    if (analyticsConfig.debug) {
      console.log(`[Analytics Timer] Started: "${taskName}"`);
    }
  }

  /**
   * Cancel an ongoing timer safely without recording duration (e.g. user aborts flow)
   */
  public cancelTimer(taskName: string): void {
    if (this.activeTimers.has(taskName)) {
      this.activeTimers.delete(taskName);

      const currentPath = typeof window !== 'undefined' ? window.location.pathname + window.location.search : '';
      const isMobile = typeof window !== 'undefined' ? window.innerWidth < 768 : false;

      saveLocalRecord({
        sessionId: this.sessionId,
        env: getEnvironmentType(),
        type: 'event',
        name: `task_cancelled_${taskName}`,
        category: 'stem_task_lifecycle',
        path: currentPath,
        properties: { task_name: taskName },
        isMobile,
        viewportWidth: typeof window !== 'undefined' ? window.innerWidth : 1024,
      });

      if (analyticsConfig.debug) {
        console.log(`[Analytics Timer] Cancelled: "${taskName}"`);
      }
    }
  }

  /**
   * Stop timing and record task completion duration.
   * Computes accurate active duration (total wall time minus tab inactive time).
   */
  public endTimer(taskName: string, extraProps: Record<string, unknown> = {}): number {
    const timer = this.activeTimers.get(taskName);
    if (!timer) {
      if (analyticsConfig.debug) {
        console.warn(`[Analytics Timer] endTimer called for unknown or already completed timer: "${taskName}"`);
      }
      return 0;
    }

    const now = Date.now();
    let inactiveMs = timer.totalInactiveTime;
    if (timer.lastHiddenTime) {
      inactiveMs += now - timer.lastHiddenTime;
    }

    const totalDurationMs = now - timer.startTime;
    const activeDurationMs = Math.max(0, totalDurationMs - inactiveMs);
    const activeDurationSeconds = Math.round((activeDurationMs / 1000) * 10) / 10;
    const totalDurationSeconds = Math.round((totalDurationMs / 1000) * 10) / 10;

    this.activeTimers.delete(taskName);

    const currentPath = typeof window !== 'undefined' ? window.location.pathname + window.location.search : '';
    const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const isMobile = typeof window !== 'undefined' ? window.innerWidth < 768 : false;
    const env = getEnvironmentType();

    const payload = {
      ...timer.props,
      ...extraProps,
      session_id: this.sessionId,
      env,
      task_name: taskName,
      duration_seconds: activeDurationSeconds,
      total_wall_duration_seconds: totalDurationSeconds,
      inactive_duration_seconds: Math.round((inactiveMs / 1000) * 10) / 10,
      path: currentPath,
      viewport_width: viewportWidth,
      is_mobile: isMobile,
    };

    // Dispatch event
    dispatchToProviders('task_completed', payload);

    // Save to STEM local store
    saveLocalRecord({
      sessionId: this.sessionId,
      env,
      type: 'task_duration',
      name: taskName,
      category: (extraProps.category as string) || 'stem_experiment',
      durationSeconds: activeDurationSeconds,
      path: currentPath,
      properties: payload,
      isMobile,
      viewportWidth,
    });

    if (analyticsConfig.debug) {
      console.log(`[Analytics Timer] Completed: "${taskName}" in ${activeDurationSeconds}s (Active)`);
    }

    return activeDurationSeconds;
  }

  /**
   * Setup declarative auto-tracking on document level using Event Delegation.
   * Catches clicks, form submissions, and input/select changes with data-track attributes.
   * Includes Rapid Repeat (Rage Click) detection under 1.5 seconds.
   */
  public setupAutoTracking(): void {
    if (this.isAutoTrackingSetup || typeof document === 'undefined') return;

    // 1. Click Listener (Buttons, Links, Tabs, Modal triggers)
    document.addEventListener(
      'click',
      (event) => {
        try {
          const target = event.target as HTMLElement | null;
          if (!target) return;

          // Traverse upwards to find element with data-track or data-track-feature
          const trackElement = target.closest('[data-track], [data-track-feature]') as HTMLElement | null;
          if (!trackElement) return;

          const actionName =
            trackElement.getAttribute('data-track') ||
            trackElement.getAttribute('data-track-feature') ||
            '';

          if (!actionName) return;

          const category = trackElement.getAttribute('data-track-category') || 'ui_interaction';
          const label = trackElement.getAttribute('data-track-label') || '';

          // Rapid Repeat / Rage Click detection (< 1500ms)
          const now = Date.now();
          const lastClickTime = this.lastClickMap.get(actionName) || 0;
          const isRapidRepeat = now - lastClickTime < 1500;
          this.lastClickMap.set(actionName, now);

          // Record interaction event directly with the actionName (without prefixing click_)
          // and save 1 unified local record with action: 'click'
          this.trackEvent(actionName, {
            category,
            label,
            action: 'click',
            tag_name: trackElement.tagName.toLowerCase(),
            element_text: (trackElement.textContent || '').trim().slice(0, 50),
            rapid_repeat: isRapidRepeat,
          });
        } catch (err) {
          if (analyticsConfig.debug) {
            console.warn('[Analytics AutoTrack Click Error]', err);
          }
        }
      },
      true
    );

    // 2. Change Listener (Select dropdowns, Checkboxes, Radios with data-track)
    document.addEventListener(
      'change',
      (event) => {
        try {
          const target = event.target as HTMLInputElement | HTMLSelectElement | null;
          if (!target) return;

          const trackElement = target.closest('[data-track], [data-track-feature]') as HTMLElement | null;
          if (!trackElement) return;

          const actionName =
            trackElement.getAttribute('data-track') ||
            trackElement.getAttribute('data-track-feature') ||
            '';

          if (!actionName) return;

          const category = trackElement.getAttribute('data-track-category') || 'filter_selection';
          let changedValue = '';
          if (target.type === 'checkbox') {
            changedValue = String((target as HTMLInputElement).checked);
          } else {
            changedValue = String(target.value || '').slice(0, 50);
          }

          this.trackEvent(actionName, {
            category,
            label: trackElement.getAttribute('data-track-label') || '',
            action: 'change',
            value_selected: changedValue,
          });
        } catch (err) {
          if (analyticsConfig.debug) {
            console.warn('[Analytics AutoTrack Change Error]', err);
          }
        }
      },
      true
    );

    // 3. Form Submit Listener (Forms with data-track)
    document.addEventListener(
      'submit',
      (event) => {
        try {
          const form = event.target as HTMLFormElement | null;
          if (!form) return;

          const actionName = form.getAttribute('data-track') || '';
          if (!actionName) return;

          const category = form.getAttribute('data-track-category') || 'form_submission';
          const label = form.getAttribute('data-track-label') || form.id || '';

          this.trackEvent(actionName, {
            category,
            label,
            action: 'submit',
          });
        } catch (err) {
          if (analyticsConfig.debug) {
            console.warn('[Analytics AutoTrack Submit Error]', err);
          }
        }
      },
      true
    );

    this.isAutoTrackingSetup = true;
    if (analyticsConfig.debug) {
      console.info('[Analytics] Declarative auto-tracking listener established with Rage Click detection.');
    }
  }
}

// Global singleton instance
export const tracker = new AnalyticsTracker();
