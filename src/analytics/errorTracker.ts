import posthog from 'posthog-js';
import { analyticsConfig, isProductionHost, isStagingHost } from './config';

/**
 * Interface for application error context
 */
export interface ErrorContext {
  componentStack?: string;
  filename?: string;
  lineno?: number;
  colno?: number;
  type?: string;
  source?: string;
  extra?: Record<string, unknown>;
}

// Re-entrancy guard against infinite loops
let isHandlingError = false;
let isTrackerInitialized = false;

// Rolling window rate-limiter: Max 10 reports per minute
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_REPORTS_PER_WINDOW = 10;
const reportTimestamps: number[] = [];

// In-memory debounce cache: prevent tight loops on identical errors (15s throttle)
const recentFingerprints = new Map<string, number>();
const FINGERPRINT_THROTTLE_MS = 15 * 1000;

/**
 * Fast string hasher to generate deterministic Firestore doc IDs
 */
export function hashString(str: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c64e6d;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/**
 * Filter out noisy, non-actionable browser errors (extensions, network dropouts, 3rd party scripts)
 */
export function isIgnoredNoise(message: string, stack = '', filename = ''): boolean {
  const combined = `${message} ${stack} ${filename}`.toLowerCase();

  // 1. Browser Extensions
  if (
    combined.includes('chrome-extension://') ||
    combined.includes('moz-extension://') ||
    combined.includes('safari-extension://') ||
    combined.includes('safari-web-extension://') ||
    combined.includes('extension://') ||
    combined.includes('webapp://') ||
    combined.includes('extension context invalidated')
  ) {
    return true;
  }

  // 2. Harmless browser UI layout observer quirks
  if (
    combined.includes('resizeobserver loop limit exceeded') ||
    combined.includes('resizeobserver loop completed with undelivered notifications')
  ) {
    return true;
  }

  // 3. Generic opaque cross-origin script errors with zero stack
  if (combined.trim() === 'script error.' || combined.trim() === 'script error') {
    return true;
  }

  // 4. Temporary network disconnects & aborted requests
  if (
    combined.includes('failed to fetch') ||
    combined.includes('networkerror when attempting to fetch resource') ||
    combined.includes('the user aborted a request') ||
    combined.includes('aborterror') ||
    combined.includes('net::err_internet_disconnected') ||
    combined.includes('net::err_connection_refused') ||
    combined.includes('net::err_connection_closed') ||
    combined.includes('net::err_connection_reset') ||
    combined.includes('net::err_name_not_resolved') ||
    combined.includes('websocket is closed before the connection is established') ||
    combined.includes('websocket connection failed')
  ) {
    return true;
  }

  // 5. External 3rd party script domains & trackers
  if (
    combined.includes('clarity.ms') ||
    combined.includes('googletagmanager.com') ||
    combined.includes('google-analytics.com') ||
    combined.includes('doubleclick.net') ||
    combined.includes('1password') ||
    combined.includes('lastpass') ||
    combined.includes('bitwarden')
  ) {
    return true;
  }

  return false;
}

/**
 * Check rate limit (Max 10 reports per minute)
 */
function isRateLimited(): boolean {
  const now = Date.now();
  while (reportTimestamps.length > 0 && reportTimestamps[0] < now - RATE_LIMIT_WINDOW_MS) {
    reportTimestamps.shift();
  }
  if (reportTimestamps.length >= MAX_REPORTS_PER_WINDOW) {
    return true;
  }
  reportTimestamps.push(now);
  return false;
}

/**
 * Build a stable fingerprint from an error to deduplicate recurring errors
 */
function buildFingerprint(message: string, stack: string, filename?: string, lineno?: number): string {
  // Normalize message (remove numbers, hashes, timestamps)
  const normMsg = message.replace(/\b[0-9a-f]{8,}\b/gi, '').replace(/\d+/g, '#');
  const firstStackLine = (stack.split('\n')[1] || '').trim().replace(/:\d+:\d+.*$/, '');
  const file = filename || firstStackLine;
  return `${normMsg}|${file}|${lineno || 0}`;
}

/**
 * Ensure Firestore instance is ready
 */
async function getFirestoreInstance(): Promise<any> {
  let db = (window as any).firebaseFirestore;
  if (!db) {
    await new Promise((resolve) => {
      if ((window as any).firebaseFirestore) return resolve(true);
      window.addEventListener('firebase-ready', () => resolve(true), { once: true });
      setTimeout(resolve, 2000);
    });
    db = (window as any).firebaseFirestore;
  }
  return db;
}

/**
 * Deduplicate and upsert bug report into `admin_dev_notes`
 */
async function sendToAdminDevNotes(
  errObj: Error,
  message: string,
  stack: string,
  context?: ErrorContext,
  fingerprint = ''
): Promise<void> {
  try {
    const db = await getFirestoreInstance();
    if (!db) return;

    const { doc, getDoc, setDoc, updateDoc, serverTimestamp } = await import(
      'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
    );

    const docId = `sys_err_${hashString(fingerprint || message + stack)}`;
    const docRef = doc(db, 'admin_dev_notes', docId);

    const currentUrl =
      typeof window !== 'undefined'
        ? window.location.pathname + (window.location.search || '')
        : '/';

    const snap = await getDoc(docRef);

    if (snap && snap.exists && snap.exists()) {
      // Exists: increment count, refresh lastSeenAt, and reopen if was fixed
      const existing = snap.data();
      const currentCount = Number(existing.count || 1);
      await updateDoc(docRef, {
        count: currentCount + 1,
        pageUrl: currentUrl,
        lastSeenAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        isFixed: false,
      });
    } else {
      // Create new system bug note
      const title = `[Tự động] ${message.slice(0, 140)}`;
      const contentParts = [
        `**Tên lỗi:** ${errObj.name || 'Error'}`,
        `**Thông điệp:** ${message}`,
        `**Thời điểm:** ${new Date().toLocaleString('vi-VN')}`,
        `**Môi trường:** ${isProductionHost() ? 'Chính thức (Production)' : 'Thử nghiệm (Staging)'}`,
        `**Trang phát sinh:** ${currentUrl}`,
      ];

      if (context?.filename || context?.lineno) {
        contentParts.push(`**Vị trí:** ${context.filename || 'unknown'}:${context.lineno || 0}:${context.colno || 0}`);
      }

      if (context?.componentStack) {
        contentParts.push(`\n**Component Stack:**\n\`\`\`\n${context.componentStack.trim()}\n\`\`\``);
      }

      if (stack) {
        contentParts.push(`\n**Call Stack:**\n\`\`\`\n${stack.slice(0, 1800).trim()}\n\`\`\``);
      }

      const newPayload = {
        lcid: 'Hệ thống',
        codeId: 'system',
        role: 'admin',
        roleName: 'Hệ thống Tự động (System Bot)',
        type: 'bug',
        priority: 'high',
        title,
        content: contentParts.join('\n'),
        pageUrl: currentUrl,
        count: 1,
        isFixed: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        lastSeenAt: serverTimestamp(),
      };

      await setDoc(docRef, newPayload);
    }
  } catch (firestoreErr) {
    console.warn('[ErrorTracker] Failed to record in admin_dev_notes safely:', firestoreErr);
  }
}

/**
 * Dispatch exception to PostHog Error Tracking
 * Target dashboard: https://us.posthog.com/project/763748/error-tracking
 */
function sendToPostHog(errObj: Error, context?: ErrorContext): void {
  try {
    if (typeof posthog !== 'undefined' && posthog && typeof posthog.captureException === 'function') {
      const extraProps: Record<string, unknown> = {
        page_url: typeof window !== 'undefined' ? window.location.href : '',
        path: typeof window !== 'undefined' ? window.location.pathname : '',
        host: typeof window !== 'undefined' ? window.location.hostname : '',
        environment: isProductionHost() ? 'production' : 'staging',
        source: 'LCEdu_System_ErrorTracker',
        ...(context?.extra || {}),
      };

      if (context?.filename) extraProps.filename = context.filename;
      if (context?.lineno) extraProps.lineno = context.lineno;
      if (context?.colno) extraProps.colno = context.colno;
      if (context?.componentStack) extraProps.component_stack = context.componentStack;

      posthog.captureException(errObj, extraProps);
    }
  } catch (phErr) {
    console.warn('[ErrorTracker] PostHog captureException failed safely:', phErr);
  }
}

/**
 * Core error handler for both automatic and manual error capturing
 */
export async function captureAppException(
  rawError: unknown,
  context?: ErrorContext
): Promise<void> {
  // 1. Re-entrancy guard
  if (isHandlingError) return;
  isHandlingError = true;

  try {
    // 2. Normalize to Error instance
    let errObj: Error;
    let message = '';
    let stack = '';

    if (rawError instanceof Error) {
      errObj = rawError;
      message = rawError.message || String(rawError);
      stack = rawError.stack || '';
    } else if (typeof rawError === 'string') {
      message = rawError;
      errObj = new Error(rawError);
      stack = errObj.stack || '';
    } else if (rawError && typeof rawError === 'object') {
      const maybeObj = rawError as any;
      message = maybeObj.message || maybeObj.reason || JSON.stringify(rawError);
      errObj = new Error(message);
      stack = maybeObj.stack || errObj.stack || '';
    } else {
      message = 'Unknown unhandled exception';
      errObj = new Error(message);
      stack = errObj.stack || '';
    }

    // 3. Filter noise (extensions, network aborts, 3rd party scripts, etc.)
    if (isIgnoredNoise(message, stack, context?.filename)) {
      return;
    }

    // 4. Staging environment suppression check
    // If on staging and tracking is disabled, do not transmit
    if (isStagingHost() && analyticsConfig.disableOnStaging) {
      if (analyticsConfig.debug) {
        console.info('[ErrorTracker] Skipped error logging because staging tracking is toggled off.');
      }
      return;
    }

    // 5. In-memory debounce check (15s throttle per identical fingerprint)
    const fingerprint = buildFingerprint(message, stack, context?.filename, context?.lineno);
    const now = Date.now();
    const lastSeen = recentFingerprints.get(fingerprint) || 0;
    if (now - lastSeen < FINGERPRINT_THROTTLE_MS) {
      // Throttle recurring occurrences in tight loop
      return;
    }
    recentFingerprints.set(fingerprint, now);

    // Clean up old fingerprints cache if too big
    if (recentFingerprints.size > 200) {
      for (const [k, time] of recentFingerprints.entries()) {
        if (now - time > 60 * 1000) recentFingerprints.delete(k);
      }
    }

    // 6. Global rate limit guard (Max 10 reports / minute)
    if (isRateLimited()) {
      console.warn('[ErrorTracker] Global error reporting rate limit reached. Suppressing burst.');
      return;
    }

    // 7. Dispatch in parallel: PostHog Error Tracking & /admin/notes (admin_dev_notes)
    sendToPostHog(errObj, context);
    await sendToAdminDevNotes(errObj, message, stack, context, fingerprint);
  } catch (err) {
    console.warn('[ErrorTracker] Top-level handler failure:', err);
  } finally {
    isHandlingError = false;
  }
}

/**
 * Initialize global error and unhandled rejection listeners
 */
export function initGlobalErrorTracker(): void {
  if (isTrackerInitialized || typeof window === 'undefined') return;
  isTrackerInitialized = true;

  // Window error event listener
  window.addEventListener('error', (event: ErrorEvent) => {
    captureAppException(event.error || event.message, {
      filename: event.filename,
      lineno: event.lineno,
      colno: event.colno,
      type: 'window.onerror',
    });
  });

  // Window unhandled promise rejection listener
  window.addEventListener('unhandledrejection', (event: PromiseRejectionEvent) => {
    captureAppException(event.reason || 'Unhandled Promise Rejection', {
      type: 'unhandledrejection',
    });
  });

  if (analyticsConfig.debug) {
    console.info('[ErrorTracker] Global error tracker initialized with PostHog & /admin/notes integration.');
  }
}
