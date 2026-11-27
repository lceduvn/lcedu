import posthog from 'posthog-js';
import mixpanel from 'mixpanel-browser';
import ClaritySDK from '@microsoft/clarity';
import { analyticsConfig } from './config';
import { ProviderConnectionStatus, UserIdentifyData } from './types';

// Support both default object and direct namespace invocation
const clarity = ClaritySDK?.default || ClaritySDK;

let isPostHogInitialized = false;
let isMixpanelInitialized = false;
let isClarityInitialized = false;

// Queue for events dispatched before async SDK initialization (e.g. while awaiting Firestore Tier 3 config)
interface QueuedEvent {
  eventName: string;
  properties: Record<string, unknown>;
  queuedAt: number;
}
const pendingEventQueue: QueuedEvent[] = [];
let pendingUserIdentify: UserIdentifyData | null = null;
let isFlushingQueue = false;

/**
 * Returns live status of all analytics channels
 */
export const getProviderStatus = (): ProviderConnectionStatus => {
  if (!analyticsConfig.enabled) {
    return {
      posthog: 'off',
      mixpanel: 'off',
      clarity: 'off',
      localStore: 'active',
    };
  }

  const posthogStatus = isPostHogInitialized
    ? 'active'
    : analyticsConfig.posthog.apiKey
    ? 'queued'
    : 'off';

  const mixpanelStatus = isMixpanelInitialized
    ? 'active'
    : analyticsConfig.mixpanel.token
    ? 'queued'
    : 'off';

  const clarityStatus = isClarityInitialized
    ? 'active'
    : analyticsConfig.clarity.projectId
    ? 'queued'
    : 'off';

  return {
    posthog: posthogStatus,
    mixpanel: mixpanelStatus,
    clarity: clarityStatus,
    localStore: 'active',
  };
};

/**
 * Initialize PostHog SDK safely
 */
export const initPostHog = (): boolean => {
  if (isPostHogInitialized) return true;
  if (!analyticsConfig.enabled || !analyticsConfig.posthog.apiKey) {
    if (analyticsConfig.debug) console.info('[Analytics] PostHog skipped: missing API key or disabled.');
    return false;
  }

  try {
    posthog.init(analyticsConfig.posthog.apiKey, {
      api_host: analyticsConfig.posthog.apiHost,
      disable_session_recording: analyticsConfig.posthog.disableSessionRecording,
      autocapture: false,
      capture_pageview: false,
      capture_pageleave: true,
      persistence: 'localStorage+cookie',
      loaded: (ph) => {
        if (analyticsConfig.debug) {
          console.info('[Analytics] PostHog successfully initialized', ph);
        }
      },
    });
    isPostHogInitialized = true;
    return true;
  } catch (err) {
    console.warn('[Analytics] PostHog initialization failed safely:', err);
    return false;
  }
};

/**
 * Initialize Mixpanel SDK safely
 */
export const initMixpanel = (): boolean => {
  if (isMixpanelInitialized) return true;
  if (!analyticsConfig.enabled || !analyticsConfig.mixpanel.token) {
    if (analyticsConfig.debug) console.info('[Analytics] Mixpanel skipped: missing token or disabled.');
    return false;
  }

  try {
    mixpanel.init(analyticsConfig.mixpanel.token, {
      autotrack: false,
      track_pageview: false,
      persistence: 'localStorage',
      ignore_dnt: true,
      debug: analyticsConfig.debug,
    });
    isMixpanelInitialized = true;
    return true;
  } catch (err) {
    console.warn('[Analytics] Mixpanel initialization failed safely:', err);
    return false;
  }
};

/**
 * Initialize Microsoft Clarity SDK safely
 */
export const initClarity = (): boolean => {
  if (isClarityInitialized) return true;
  if (!analyticsConfig.enabled || !analyticsConfig.clarity.projectId) {
    if (analyticsConfig.debug) console.info('[Analytics] Clarity skipped: missing project ID or disabled.');
    return false;
  }

  try {
    clarity.init(analyticsConfig.clarity.projectId);
    isClarityInitialized = true;
    if (analyticsConfig.debug) {
      console.info('[Analytics] Microsoft Clarity successfully initialized');
    }
    return true;
  } catch (err) {
    console.warn('[Analytics] Microsoft Clarity initialization failed safely:', err);
    return false;
  }
};

/**
 * Initialize all analytics providers simultaneously with zero-crash guarantee.
 * Also flushes any events queued during async config loading exactly once.
 */
export const initAllProviders = (): void => {
  if (!analyticsConfig.enabled) {
    if (analyticsConfig.debug) console.info('[Analytics] Global analytics is disabled via config.');
    return;
  }

  const p1 = initPostHog();
  const p2 = initMixpanel();
  const p3 = initClarity();

  if ((p1 || p2 || p3) && !isFlushingQueue) {
    isFlushingQueue = true;

    // Flush pending user identify
    if (pendingUserIdentify) {
      identifyUser(pendingUserIdentify);
      pendingUserIdentify = null;
    }

    // Flush queued events exactly once without duplicate dispatch
    if (pendingEventQueue.length > 0) {
      const itemsToFlush = [...pendingEventQueue];
      pendingEventQueue.length = 0; // Clear immediately
      itemsToFlush.forEach((item) => {
        dispatchToProviders(item.eventName, item.properties);
      });
    }

    isFlushingQueue = false;
  }
};

/**
 * Identify user across all providers when logged in.
 */
export const identifyUser = (data: UserIdentifyData): void => {
  if (!analyticsConfig.enabled || !data.userId) return;

  if (!isPostHogInitialized && !isMixpanelInitialized && !isClarityInitialized) {
    pendingUserIdentify = data;
    return;
  }

  const { userId, email, name, role, ...customTraits } = data;

  // 1. PostHog
  if (isPostHogInitialized) {
    try {
      posthog.identify(userId, {
        email,
        name,
        role,
        ...customTraits,
      });
    } catch (e) {
      if (analyticsConfig.debug) console.warn('[Analytics] PostHog identify error:', e);
    }
  }

  // 2. Mixpanel
  if (isMixpanelInitialized) {
    try {
      mixpanel.identify(userId);
      mixpanel.people.set({
        $email: email,
        $name: name,
        role,
        ...customTraits,
      });
    } catch (e) {
      if (analyticsConfig.debug) console.warn('[Analytics] Mixpanel identify error:', e);
    }
  }

  // 3. Microsoft Clarity
  if (isClarityInitialized) {
    try {
      clarity.identify(userId, {
        friendlyName: name,
        userRole: role,
        ...customTraits,
      });
    } catch (e) {
      if (analyticsConfig.debug) console.warn('[Analytics] Clarity identify error:', e);
    }
  }
};

/**
 * Reset identity on logout across all providers.
 */
export const resetUser = (): void => {
  pendingUserIdentify = null;
  if (isPostHogInitialized) {
    try {
      posthog.reset();
    } catch (e) {
      if (analyticsConfig.debug) console.warn('[Analytics] PostHog reset error:', e);
    }
  }
  if (isMixpanelInitialized) {
    try {
      mixpanel.reset();
    } catch (e) {
      if (analyticsConfig.debug) console.warn('[Analytics] Mixpanel reset error:', e);
    }
  }
};

/**
 * Dispatch raw event to PostHog, Mixpanel, and Clarity
 */
export const dispatchToProviders = (eventName: string, properties: Record<string, unknown> = {}): void => {
  if (!analyticsConfig.enabled) return;

  // If no SDK is initialized yet (e.g. still awaiting Tier 3 async Firestore config), buffer event
  if (!isPostHogInitialized && !isMixpanelInitialized && !isClarityInitialized) {
    if (pendingEventQueue.length < 200 && !isFlushingQueue) {
      pendingEventQueue.push({ eventName, properties, queuedAt: Date.now() });
    }
    return;
  }

  // 1. PostHog
  if (isPostHogInitialized) {
    try {
      posthog.capture(eventName, properties);
    } catch (e) {
      if (analyticsConfig.debug) console.warn('[Analytics] PostHog capture error:', e);
    }
  }

  // 2. Mixpanel
  if (isMixpanelInitialized) {
    try {
      mixpanel.track(eventName, properties);
    } catch (e) {
      if (analyticsConfig.debug) console.warn('[Analytics] Mixpanel track error:', e);
    }
  }

  // 3. Clarity Custom Tagging
  if (isClarityInitialized) {
    try {
      clarity.event(eventName);
      if (properties.category) {
        clarity.setTag('category', String(properties.category));
      }
    } catch (e) {
      if (analyticsConfig.debug) console.warn('[Analytics] Clarity event tag error:', e);
    }
  }
};
