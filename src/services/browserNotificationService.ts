/**
 * browserNotificationService.ts — Dịch vụ thông báo qua trình duyệt (Web Notification API + Service Worker)
 * Hoạt động thống nhất trên cả localhost (dev) và production (PWA Service Worker).
 */

export interface BrowserNotificationPayload {
  id?: string;
  title?: string;
  message?: string;
  content?: string;
  info?: string;
  link?: string;
  actionUrl?: string;
  url?: string;
  linkText?: string;
  actionText?: string;
  mediaUrl?: string;
  image?: string;
  mediaType?: string;
}

const ENABLED_STORAGE_KEY = 'lcedu_browser_notif_enabled';

function stripMarkup(text: string): string {
  return text
    .replace(/<[^>]*>?/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim()
    .slice(0, 180);
}

export function isBrowserNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isBrowserNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export function isBrowserNotificationEnabled(): boolean {
  if (typeof localStorage === 'undefined') return true;
  const raw = localStorage.getItem(ENABLED_STORAGE_KEY);
  return raw === null ? true : raw === 'true';
}

export function setBrowserNotificationEnabled(enabled: boolean): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(ENABLED_STORAGE_KEY, enabled ? 'true' : 'false');
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!isBrowserNotificationSupported()) return 'unsupported';

  try {
    if ((window as any).LCEduPWA?.requestNotificationPermission) {
      const res = await (window as any).LCEduPWA.requestNotificationPermission();
      if (res === 'granted') setBrowserNotificationEnabled(true);
      return res;
    }

    const res = await Notification.requestPermission();
    if (res === 'granted') setBrowserNotificationEnabled(true);
    return res;
  } catch (err) {
    console.warn('[BrowserNotification] Xin quyền thông báo thất bại:', err);
    return Notification.permission;
  }
}

export function showBrowserNotification(payload: BrowserNotificationPayload): boolean {
  if (!payload || !isBrowserNotificationSupported()) return false;
  if (Notification.permission !== 'granted') return false;
  if (!isBrowserNotificationEnabled()) return false;

  const rawBody = payload.message || payload.content || payload.info || '';
  const bodyText = stripMarkup(rawBody) || 'Bạn có thông báo mới từ LC Edu';
  const title = payload.title || 'LC Edu';
  const targetUrl = payload.link || payload.actionUrl || payload.url || '/';

  // 1. Nếu có LCEduPWA (production) -> dùng Service Worker
  if ((window as any).LCEduPWA?.showDeviceNotification) {
    const normalizedPayload = {
      ...payload,
      content: payload.content || payload.message || payload.info || bodyText,
    };
    return Boolean((window as any).LCEduPWA.showDeviceNotification(normalizedPayload));
  }

  // 2. Nếu có Service Worker controller trực tiếp
  if (typeof navigator !== 'undefined' && navigator.serviceWorker?.controller) {
    navigator.serviceWorker.controller.postMessage({
      type: 'SHOW_NOTIFICATION',
      payload: {
        ...payload,
        content: payload.content || payload.message || payload.info || bodyText,
      },
    });
    return true;
  }

  // 3. Fallback: Web Notification API trực tiếp (hoạt động tốt trên localhost & mọi tab)
  try {
    const options: NotificationOptions = {
      body: bodyText,
      icon: '/assets/icons/icon-192x192.png',
      badge: '/assets/icons/favicon-32x32.png',
      tag: payload.id || 'lcedu-notification',
    };

    const n = new Notification(title, options);
    n.onclick = () => {
      try {
        window.focus();
        if (targetUrl) {
          window.location.href = targetUrl;
        }
      } catch (_) {}
      n.close();
    };
    return true;
  } catch (err) {
    console.warn('[BrowserNotification] Không thể hiển thị thông báo:', err);
    return false;
  }
}

export function sendTestBrowserNotification(): boolean {
  return showBrowserNotification({
    id: `test_${Date.now()}`,
    title: 'LC Edu — Thông báo thử nghiệm',
    message: 'Thông báo qua trình duyệt đang hoạt động bình thường!',
    link: '/notifications',
  });
}
