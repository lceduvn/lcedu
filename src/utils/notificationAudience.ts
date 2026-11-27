/**
 * Helper kiểm tra người dùng hiện tại có thuộc đối tượng nhận thông báo hay không.
 * Đảm bảo:
 * 1. Thông báo gửi cho cá nhân ('user') CHỈ hiển thị đúng với người dùng có LCID/CodeID/Email/NDID trong danh sách nhận.
 *    Tuyệt đối KHÔNG hiển thị cho tất cả mọi người kể cả tài khoản admin khi admin đang xem như một người dùng thông thường.
 * 2. Thông báo nhóm ('group') CHỈ hiển thị đúng đối tượng nhóm tương ứng (student, teacher, admin...).
 * 3. Hỗ trợ so sánh linh hoạt không phân biệt hoa thường và tự động gọt bỏ tiền tố '@'.
 */

export interface NotificationTarget {
  type?: 'all' | 'group' | 'user' | string;
  groupRole?: string;
  recipients?: string[];
}

export function isUserEligibleForNotification(
  target: NotificationTarget | undefined,
  userProfile: any
): boolean {
  // 1. Thông báo toàn hệ thống (hoặc không thiết lập target cụ thể)
  if (!target || !target.type || target.type === 'all') {
    return true;
  }

  // Chưa đăng nhập thì không thể nhận thông báo cá nhân hoặc nhóm hạn chế
  if (!userProfile) {
    return false;
  }

  // 2. Thông báo theo nhóm
  if (target.type === 'group') {
    const g = target.groupRole;
    if (!g) return true;
    if (g === 'member') return true;
    if (g === 'student' && (userProfile.eduRole === 'student' || !userProfile.eduRole)) return true;
    if (g === 'teacher' && (userProfile.eduRole === 'teacher' || userProfile.role === 'teacher' || userProfile.isVerifiedTeacher)) return true;
    if (g === 'admin' && (userProfile.role === 'admin' || userProfile.adminLevel === 'owner')) return true;
    if (g === 'grade_10' && String(userProfile.grade || '').includes('10')) return true;
    if (g === 'grade_11' && String(userProfile.grade || '').includes('11')) return true;
    if (g === 'grade_12' && String(userProfile.grade || '').includes('12')) return true;
    return false;
  }

  // 3. Thông báo cá nhân cố định (Bằng LCID / CodeID / Email / NDID)
  if (target.type === 'user') {
    const rawRecipients = target.recipients || [];
    if (!Array.isArray(rawRecipients) || rawRecipients.length === 0) {
      return false;
    }

    const myLcid = String(userProfile.lcid || '').trim().toLowerCase().replace(/^@/, '');
    const myCodeId = String(userProfile.codeId || '').trim().toLowerCase();
    const myUid = String(userProfile.uid || '').trim().toLowerCase();
    const myNdid = String(userProfile.ndid || '').trim().toLowerCase().replace(/^@/, '');
    const myEmail = String(userProfile.email || '').trim().toLowerCase();

    return rawRecipients.some(r => {
      const cleanTarget = String(r || '').trim().toLowerCase().replace(/^@/, '');
      if (!cleanTarget) return false;
      return (
        (myLcid && cleanTarget === myLcid) ||
        (myCodeId && cleanTarget === myCodeId) ||
        (myUid && cleanTarget === myUid) ||
        (myNdid && cleanTarget === myNdid) ||
        (myEmail && cleanTarget === myEmail)
      );
    });
  }

  return true;
}
