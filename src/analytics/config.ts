import { AnalyticsConfig } from './types';

/**
 * Safely parse environment variables across Vite, CRA, or plain window environment.
 */
const getEnvVar = (key: string, fallback = ''): string => {
  try {
    // 1. Vite support (import.meta.env)
    if (typeof import.meta !== 'undefined' && import.meta.env && typeof import.meta.env[key] !== 'undefined') {
      return String(import.meta.env[key]).trim();
    }
  } catch {
    // ignore
  }

  try {
    // 2. Node/Webpack/CRA support (process.env)
    if (typeof process !== 'undefined' && process.env && typeof process.env[key] !== 'undefined') {
      return String(process.env[key]).trim();
    }
  } catch {
    // ignore
  }

  try {
    // 3. Window runtime config support
    const win = window as unknown as Record<string, unknown>;
    if (win && win.__APP_ENV__ && typeof (win.__APP_ENV__ as Record<string, string>)[key] !== 'undefined') {
      return String((win.__APP_ENV__ as Record<string, string>)[key]).trim();
    }
  } catch {
    // ignore
  }

  return fallback;
};

// Check if current hostname is Staging or Production
export const isStagingHost = (): boolean => {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return host.includes('lcedu-vn') || host === 'localhost' || host === '127.0.0.1';
};

export const isProductionHost = (): boolean => {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return host.includes('lceduvn') && !host.includes('lcedu-vn');
};

// Check Tier 1 & Tier 2 for initial sync config
const getInitialConfig = (): AnalyticsConfig => {
  const win = typeof window !== 'undefined' ? (window as any) : {};
  const runtimeEduConfig = win.EDU_CONFIG?.analytics || {};
  const winAppEnv = win.__APP_ENV__ || {};

  // Check staging disable flag from localStorage or env
  let disableOnStaging = false;
  try {
    if (typeof localStorage !== 'undefined') {
      disableOnStaging = localStorage.getItem('stem_analytics_disabled_staging') === 'true';
    }
  } catch {
    // ignore
  }
  if (!disableOnStaging) {
    const envDisableStaging = getEnvVar('VITE_DISABLE_ANALYTICS_STAGING', '');
    if (envDisableStaging === 'true' || envDisableStaging === '1') {
      disableOnStaging = true;
    }
  }

  // Enabled flag: Tier 1 (.env) -> Tier 2 (window) -> Default true
  const envEnabledStr = getEnvVar('VITE_ENABLE_ANALYTICS', getEnvVar('REACT_APP_ENABLE_ANALYTICS', ''));
  let enabled = true;
  if (envEnabledStr !== '') {
    enabled = envEnabledStr !== 'false' && envEnabledStr !== '0';
  } else if (typeof runtimeEduConfig.enabled !== 'undefined') {
    enabled = Boolean(runtimeEduConfig.enabled);
  }

  // If on staging and staging tracking is toggled off, suppress enabled
  if (isStagingHost() && disableOnStaging) {
    enabled = false;
  }

  const posthogApiKey =
    getEnvVar('VITE_POSTHOG_KEY', getEnvVar('REACT_APP_POSTHOG_KEY', '')) ||
    runtimeEduConfig.posthogKey ||
    winAppEnv.POSTHOG_KEY ||
    '';

  const posthogApiHost =
    getEnvVar('VITE_POSTHOG_HOST', getEnvVar('REACT_APP_POSTHOG_HOST', '')) ||
    runtimeEduConfig.posthogHost ||
    winAppEnv.POSTHOG_HOST ||
    'https://us.i.posthog.com';

  const mixpanelToken =
    getEnvVar('VITE_MIXPANEL_TOKEN', getEnvVar('REACT_APP_MIXPANEL_TOKEN', '')) ||
    runtimeEduConfig.mixpanelToken ||
    winAppEnv.MIXPANEL_TOKEN ||
    '';

  const clarityProjectId =
    getEnvVar('VITE_CLARITY_PROJECT_ID', getEnvVar('REACT_APP_CLARITY_PROJECT_ID', '')) ||
    runtimeEduConfig.clarityProjectId ||
    winAppEnv.CLARITY_PROJECT_ID ||
    '';

  return {
    enabled,
    disableOnStaging,
    posthog: {
      apiKey: posthogApiKey,
      apiHost: posthogApiHost,
      disableSessionRecording: true, // Dedicated to Clarity
    },
    mixpanel: {
      token: mixpanelToken,
    },
    clarity: {
      projectId: clarityProjectId,
    },
    debug: getEnvVar('VITE_ANALYTICS_DEBUG', 'false') === 'true' || Boolean(runtimeEduConfig.debug),
  };
};

/**
 * Global Configuration for Analytics (Mutable singleton to support async Firestore fallback)
 */
export const analyticsConfig: AnalyticsConfig = getInitialConfig();

/**
 * Toggle Staging tracking enabled/disabled dynamically
 */
export const setStagingTrackingDisabled = (disabled: boolean): void => {
  try {
    if (typeof localStorage !== 'undefined') {
      if (disabled) {
        localStorage.setItem('stem_analytics_disabled_staging', 'true');
      } else {
        localStorage.removeItem('stem_analytics_disabled_staging');
      }
    }
  } catch {
    // ignore
  }
  analyticsConfig.disableOnStaging = disabled;
  if (isStagingHost()) {
    analyticsConfig.enabled = !disabled;
  }
};

/**
 * Check if at least one remote provider (PostHog, Mixpanel, Clarity) has valid keys
 */
export const hasAnyRemoteKey = (): boolean => {
  return Boolean(
    analyticsConfig.posthog.apiKey ||
    analyticsConfig.mixpanel.token ||
    analyticsConfig.clarity.projectId
  );
};

let isFirestoreFetchDone = false;

/**
 * Tier 3: Fetch Analytics configuration asynchronously from Firestore `system_config/analytics_config`
 * Gracefully silent if Firebase is not present or doc does not exist.
 */
export const fetchFirestoreAnalyticsConfig = async (): Promise<boolean> => {
  if (isFirestoreFetchDone) return false;
  if (typeof window === 'undefined') return false;

  try {
    let db = (window as any).firebaseFirestore || (window as any).firestoreDb;
    if (!db) {
      // Wait up to 2 seconds for firebase-init.js to mount window.firebaseFirestore
      for (let i = 0; i < 20 && !((window as any).firebaseFirestore || (window as any).firestoreDb); i++) {
        await new Promise((r) => setTimeout(r, 100));
      }
      db = (window as any).firebaseFirestore || (window as any).firestoreDb;
    }

    if (!db) return false;

    // Load Firestore modular SDK safely
    let docFn: any;
    let getDocFn: any;

    try {
      const firestoreModule = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any);
      docFn = firestoreModule.doc;
      getDocFn = firestoreModule.getDoc;
    } catch {
      // Fallback to window.firestore if available
      docFn = (window as any).firebase?.firestore?.doc;
      getDocFn = (window as any).firebase?.firestore?.getDoc;
    }

    if (!docFn || !getDocFn) return false;

    const snap = await getDocFn(docFn(db, 'system_config', 'analytics_config'));
    isFirestoreFetchDone = true;

    if (snap && snap.exists && snap.exists()) {
      const data = snap.data();
      if (!data) return false;

      let changed = false;

      if (typeof data.enabled !== 'undefined') {
        analyticsConfig.enabled = Boolean(data.enabled);
        changed = true;
      }

      if (typeof data.disableReportPanel !== 'undefined') {
        analyticsConfig.disableReportPanel = Boolean(data.disableReportPanel);
        changed = true;
      }

      // Only override if local/env key was empty
      if (!analyticsConfig.posthog.apiKey && data.posthogKey) {
        analyticsConfig.posthog.apiKey = String(data.posthogKey).trim();
        if (data.posthogHost) {
          analyticsConfig.posthog.apiHost = String(data.posthogHost).trim();
        }
        changed = true;
      }

      if (!analyticsConfig.mixpanel.token && data.mixpanelToken) {
        analyticsConfig.mixpanel.token = String(data.mixpanelToken).trim();
        changed = true;
      }

      if (!analyticsConfig.clarity.projectId && data.clarityProjectId) {
        analyticsConfig.clarity.projectId = String(data.clarityProjectId).trim();
        changed = true;
      }

      if (analyticsConfig.debug) {
        console.info('[Analytics] Updated config from Firestore system_config/analytics_config:', {
          enabled: analyticsConfig.enabled,
          hasPostHog: Boolean(analyticsConfig.posthog.apiKey),
          hasMixpanel: Boolean(analyticsConfig.mixpanel.token),
          hasClarity: Boolean(analyticsConfig.clarity.projectId),
        });
      }

      return changed;
    }
  } catch (err) {
    if (analyticsConfig.debug) {
      console.warn('[Analytics] Silent notice: Firestore analytics_config not available:', err);
    }
  }

  isFirestoreFetchDone = true;
  return false;
};
