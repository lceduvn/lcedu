/**
 * Tiện ích phân cấp quyền hạn người dùng LC Edu (Role Hierarchy Utilities)
 * Phục vụ nguyên tắc: Nút/chức năng phân theo cấp bậc CHỈ HIỆN với người có cấp bậc BẰNG HOẶC CAO HƠN.
 * Tuyệt đối không hiển thị cho người có cấp bậc thấp hơn.
 *
 * Cấp bậc hệ thống (Thứ bậc từ thấp đến cao):
 * 0: Guest / Khách vãng lai (Chưa đăng nhập)
 * 1: Student / Học sinh (member)
 * 2: Teacher / Giáo viên (eduRole === 'teacher' hoặc isVerifiedTeacher)
 * 3: Admin / Quản trị viên (role === 'admin' hoặc adminLevel === 'admin')
 * 4: Owner / Chủ sở hữu tối cao (adminLevel === 'owner' hoặc CodeID === '0000')
 */

export type RoleLevel = 'guest' | 'student' | 'teacher' | 'admin' | 'owner';

export interface UserRoleProfile {
  codeId?: string;
  uid?: string;
  ndid?: string;
  lcid?: string;
  role?: string;
  eduRole?: string;
  adminLevel?: string;
  isVerifiedTeacher?: boolean;
  teacherTier?: string;
}

export const ROLE_HIERARCHY_RANK: Record<RoleLevel, number> = {
  guest: 0,
  student: 1,
  teacher: 2,
  admin: 3,
  owner: 4,
};

export function getCurrentUserStored(): UserRoleProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem('nd_user') || localStorage.getItem('lc_user');
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function getUserRoleLevel(user?: UserRoleProfile | null): RoleLevel {
  if (!user) return 'guest';

  // 1. Owner
  if (
    user.adminLevel === 'owner' ||
    user.codeId === '0000' ||
    user.uid === '0000' ||
    (user.role === 'admin' && (user.ndid === 'admin' || user.lcid === 'admin'))
  ) {
    return 'owner';
  }

  // 2. Admin
  if (user.role === 'admin' || user.adminLevel === 'admin') {
    return 'admin';
  }

  // 3. Teacher
  if (
    user.eduRole === 'teacher' ||
    user.role === 'teacher' ||
    Boolean(user.isVerifiedTeacher) ||
    user.teacherTier === 'verified'
  ) {
    return 'teacher';
  }

  // 4. Student (đã đăng nhập)
  return 'student';
}

/**
 * Kiểm tra xem người dùng có cấp bậc TỐI THIỂU bằng requiredLevel không.
 * Nếu bằng hoặc cao hơn -> true.
 * Nếu thấp hơn hoặc chưa đăng nhập -> false.
 */
export function hasRequiredRole(user: UserRoleProfile | null | undefined, requiredLevel: RoleLevel): boolean {
  const currentRank = ROLE_HIERARCHY_RANK[getUserRoleLevel(user)];
  const targetRank = ROLE_HIERARCHY_RANK[requiredLevel];
  return currentRank >= targetRank;
}

/**
 * Helper kiểm tra nhanh người dùng hiện tại có ít nhất quyền Giáo viên không.
 */
export function isTeacherOrAbove(user?: UserRoleProfile | null): boolean {
  const u = user !== undefined ? user : getCurrentUserStored();
  return hasRequiredRole(u, 'teacher');
}

/**
 * Helper kiểm tra nhanh người dùng hiện tại có ít nhất quyền Quản trị viên không.
 */
export function isAdminOrAbove(user?: UserRoleProfile | null): boolean {
  const u = user !== undefined ? user : getCurrentUserStored();
  return hasRequiredRole(u, 'admin');
}

/**
 * Helper kiểm tra nhanh Chủ sở hữu Owner.
 */
export function isOwnerRole(user?: UserRoleProfile | null): boolean {
  const u = user !== undefined ? user : getCurrentUserStored();
  return hasRequiredRole(u, 'owner');
}
