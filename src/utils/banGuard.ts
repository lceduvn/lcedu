/**
 * LC Edu — Security Ban & Deletion Realtime Guard (TypeScript/React Integration)
 * Lắng nghe thông báo khóa/xóa tài khoản từ Firebase RTDB theo CodeID.
 * Tự động khóa và hiển thị modal cảnh báo khẩn cấp khi tài khoản bị đình chỉ hoặc vô hiệu hóa.
 */

export interface BanState {
  isBanned: boolean;
  type?: 'ban' | 'delete';
  reason?: string;
  expiresAt?: number;
}

export function initBanGuard(
  codeId: string | null,
  onBanTriggered?: (banState: BanState) => void
): () => void {
  if (!codeId || typeof window === 'undefined') return () => {};

  let unsubscribe = () => {};

  // Kiểm tra Firebase RTDB instance
  const rtdb = (window as any).firebaseRtdb;
  if (!rtdb) {
    return () => {};
  }

  try {
    const { ref, onValue, off } = (window as any).firebaseRtdbModule || {};
    if (ref && onValue) {
      const banRef = ref(rtdb, `users_security/${codeId}/ban_status`);
      const listener = onValue(banRef, (snapshot: any) => {
        const val = snapshot.val();
        if (val && val.active) {
          const state: BanState = {
            isBanned: true,
            type: val.type || 'ban',
            reason: val.reason || 'Tài khoản của bạn đã bị khóa bởi Quản trị viên.',
            expiresAt: val.expiresAt,
          };
          if (onBanTriggered) {
            onBanTriggered(state);
          }
        }
      });

      unsubscribe = () => {
        if (off) off(banRef, listener);
      };
    }
  } catch (err) {
    console.warn('[BanGuard] Không thể khởi tạo listener RTDB:', err);
  }

  return unsubscribe;
}
