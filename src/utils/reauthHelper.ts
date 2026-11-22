/**
 * LC Edu — ReAuth Trigger Helper
 * Kích hoạt modal to thông báo khuyên người dùng đăng xuất và đăng nhập lại khi gặp lỗi 403 / permission-denied.
 */

export interface ReAuthEventDetail {
  errorMessage?: string;
  sourceContext?: string;
}

export function triggerReAuthNotice(detail?: ReAuthEventDetail): void {
  if (typeof window === 'undefined') return;
  const event = new CustomEvent('lc-reauth-notice', {
    detail: {
      errorMessage: detail?.errorMessage || 'Không thể thực hiện thao tác do phiên xác thực bị từ chối quyền (403 Forbidden).',
      sourceContext: detail?.sourceContext || 'Firestore Database',
    },
  });
  window.dispatchEvent(event);
}

// Bắt tự động các lỗi Firestore phổ biến liên quan đến phân quyền 403 / permission-denied
export function isFirebasePermissionError(err: any): boolean {
  if (!err) return false;
  const code = (err.code || '').toLowerCase();
  const msg = (err.message || '').toLowerCase();
  const status = err.status;

  return (
    code.includes('permission-denied') ||
    code.includes('unauthenticated') ||
    status === 403 ||
    status === 401 ||
    msg.includes('insufficient permissions') ||
    msg.includes('permission_denied') ||
    msg.includes('missing or insufficient permissions') ||
    msg.includes('403') ||
    msg.includes('forbidden')
  );
}
