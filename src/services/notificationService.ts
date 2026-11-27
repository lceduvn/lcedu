/**
 * notificationService.ts — Dịch vụ phát thông báo tương tác xã hội & người dùng trong LC Edu
 * Gửi thông báo đến người nhận xác định (target.type = 'user') lưu trữ trên Firestore và Realtime DB
 */
import { getFirebaseCore, sanitizeFirestorePayload } from './lcDatabaseService';
import { sendEmailNotification, isValidRealEmail } from './emailNotificationService';

export interface SendNotificationParams {
  recipientLcidOrCodeId: string;
  recipientEmail?: string;
  title: string;
  message: string;
  link?: string;
  type?: 'system' | 'update' | 'warning' | 'achievement' | 'event';
  author?: string;
  sendEmail?: boolean;
  throttleKey?: string;
  throttleMs?: number;
}

export async function sendInteractionNotification({
  recipientLcidOrCodeId,
  recipientEmail,
  title,
  message,
  link = '/status',
  type = 'system',
  author = 'LC Edu',
  sendEmail = false,
  throttleKey,
  throttleMs,
}: SendNotificationParams): Promise<boolean> {
  const targetRecipient = (recipientLcidOrCodeId || '').trim().replace(/^@/, '');
  if (!targetRecipient) return false;

  if (throttleKey && throttleMs && throttleMs > 0 && typeof localStorage !== 'undefined') {
    const storageKey = `lcedu_notif_throttle_${throttleKey}`;
    try {
      const lastSent = parseInt(localStorage.getItem(storageKey) || '0', 10);
      if (lastSent > 0 && Date.now() - lastSent < throttleMs) {
        return false;
      }
      localStorage.setItem(storageKey, String(Date.now()));
    } catch (_) {}
  }

  const notifId = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const now = Date.now();

  const payload = sanitizeFirestorePayload({
    id: notifId,
    stt: now,
    title,
    message,
    type,
    target: {
      type: 'user',
      recipients: [targetRecipient],
    },
    link,
    createdAt: now,
    author,
  });

  try {
    const { db, rtdb, fs } = await getFirebaseCore();

    // 1. Lưu trên Firestore
    if (db && fs) {
      const docRef = fs.doc(db, 'notifications', notifId);
      await fs.setDoc(docRef, payload, { merge: true });
    }

    // 2. Đồng bộ Realtime Database nếu có (để kích hoạt chuông ngay lập tức)
    if (rtdb && (window as any).firebaseDatabase) {
      try {
        const { ref, set } = (window as any).firebaseDatabase;
        await set(ref(rtdb, `notifications/${notifId}`), payload);
      } catch (_) {}
    }

    // 3. Gửi thông báo qua Email miễn phí (EmailJS) nếu được yêu cầu và có email thật
    if (sendEmail && recipientEmail && isValidRealEmail(recipientEmail)) {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://lceduvn.web.app';
      const actionUrl = link.startsWith('http') ? link : `${origin}${link}`;
      sendEmailNotification({
        toEmail: recipientEmail,
        toName: targetRecipient,
        subject: title,
        message,
        actionUrl,
      }).catch(() => {});
    }

    return true;
  } catch (err) {
    console.warn('[NotificationService] Gửi thông báo tương tác thất bại:', err);
    return false;
  }
}
