/**
 * emailNotificationService.ts — Dịch vụ gửi thông báo qua Email miễn phí (EmailJS REST API)
 * Không cần backend SMTP trả phí; hỗ trợ gói miễn phí 200 email/tháng từ EmailJS.
 */

export interface EmailJSConfig {
  serviceId: string;
  templateId: string;
  publicKey: string;
}

export interface EmailNotificationPayload {
  toEmail: string;
  toName?: string;
  subject: string;
  message: string;
  actionUrl?: string;
}

export interface EmailSendResult {
  success: boolean;
  error?: string;
}

const EMAILJS_CONFIG_KEY = 'lcedu_emailjs_config';
const EMAIL_PREF_ENABLED_KEY = 'lcedu_email_notif_enabled';
const EMAIL_PREF_ADDRESS_KEY = 'lcedu_email_notif_address';
const EMAILJS_ENDPOINT = 'https://api.emailjs.com/api/v1.0/email/send';
const EMAIL_SENDING_PAUSED = true;

export function isValidRealEmail(email: string): boolean {
  const trimmed = (email || '').trim().toLowerCase();
  if (!trimmed) return false;
  // Cấm tuyệt đối email ảo @lcedu.vn theo quy chuẩn hệ thống
  if (trimmed.endsWith('@lcedu.vn')) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function getEmailJSConfig(): EmailJSConfig | null {
  if (typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(EMAILJS_CONFIG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.serviceId && parsed?.templateId && parsed?.publicKey) {
          return {
            serviceId: String(parsed.serviceId).trim(),
            templateId: String(parsed.templateId).trim(),
            publicKey: String(parsed.publicKey).trim(),
          };
        }
      }
    } catch {}
  }

  // Fallback từ biến môi trường build-time nếu Admin đã cấu hình sẵn
  const env = (import.meta as any)?.env || {};
  if (env.VITE_EMAILJS_SERVICE_ID && env.VITE_EMAILJS_TEMPLATE_ID && env.VITE_EMAILJS_PUBLIC_KEY) {
    return {
      serviceId: String(env.VITE_EMAILJS_SERVICE_ID).trim(),
      templateId: String(env.VITE_EMAILJS_TEMPLATE_ID).trim(),
      publicKey: String(env.VITE_EMAILJS_PUBLIC_KEY).trim(),
    };
  }

  return null;
}

export async function syncEmailJSConfigFromFirestore(): Promise<EmailJSConfig | null> {
  try {
    const db = (window as any).firebaseFirestore;
    if (!db) return getEmailJSConfig();
    const { doc, getDoc } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any);
    const snap = await getDoc(doc(db, 'system_config', 'email_notifications'));
    if (snap.exists()) {
      const data = snap.data();
      if (data?.serviceId && data?.templateId && data?.publicKey) {
        const cfg: EmailJSConfig = {
          serviceId: String(data.serviceId).trim(),
          templateId: String(data.templateId).trim(),
          publicKey: String(data.publicKey).trim(),
        };
        saveEmailJSConfig(cfg);
        return cfg;
      }
    }
  } catch {}
  return getEmailJSConfig();
}

export function saveEmailJSConfig(config: EmailJSConfig): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(
    EMAILJS_CONFIG_KEY,
    JSON.stringify({
      serviceId: config.serviceId.trim(),
      templateId: config.templateId.trim(),
      publicKey: config.publicKey.trim(),
    })
  );
}

export function isEmailNotificationEnabled(): boolean {
  if (typeof localStorage === 'undefined') return false;
  return localStorage.getItem(EMAIL_PREF_ENABLED_KEY) === 'true';
}

export function setEmailNotificationEnabled(enabled: boolean): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(EMAIL_PREF_ENABLED_KEY, enabled ? 'true' : 'false');
}

export function getSavedNotificationEmail(): string {
  if (typeof localStorage === 'undefined') return '';
  return localStorage.getItem(EMAIL_PREF_ADDRESS_KEY) || '';
}

export function saveNotificationEmail(email: string): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(EMAIL_PREF_ADDRESS_KEY, email.trim());
}

export async function sendEmailNotification(
  payload: EmailNotificationPayload
): Promise<EmailSendResult> {
  if (EMAIL_SENDING_PAUSED) {
    return {
      success: false,
      error: 'Tính năng gửi email đang tạm dừng.',
    };
  }

  const toEmail = (payload.toEmail || '').trim();
  if (!isValidRealEmail(toEmail)) {
    return {
      success: false,
      error: 'Địa chỉ email không hợp lệ.',
    };
  }

  const config = getEmailJSConfig();
  if (!config) {
    return {
      success: false,
      error: 'Chưa cấu hình EmailJS (Service ID, Template ID, Public Key).',
    };
  }

  try {
    const response = await fetch(EMAILJS_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        service_id: config.serviceId,
        template_id: config.templateId,
        user_id: config.publicKey,
        template_params: {
          to_email: toEmail,
          to_name: payload.toName || 'Bạn',
          subject: payload.subject || 'Thông báo từ LC Edu',
          message: payload.message || '',
          action_url: payload.actionUrl || 'https://lceduvn.web.app/notifications',
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      return {
        success: false,
        error: errText || `EmailJS trả về mã lỗi ${response.status}`,
      };
    }

    return { success: true };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Không thể kết nối tới dịch vụ EmailJS.',
    };
  }
}
