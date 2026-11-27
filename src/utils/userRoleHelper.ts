/**
 * LC Edu — User Role & Permission Helper Utility
 * 
 * Hỗ trợ xác định và chuẩn hóa vai trò (Role / Phân quyền) trên toàn hệ thống LC Edu:
 * - Chủ sở hữu (Owner): codeId 0000, lcedu, role owner, adminLevel owner
 * - Quản trị viên (Admin): role admin, adminLevel admin/master/moderator
 * - Giáo viên (Teacher): eduRole teacher, role teacher, isVerifiedTeacher, teacherTier verified
 * - Trợ lý AI (Bot): isAI, LCAI_SYSTEM_BOT, lcid lcai, authorRole trợ lý AI
 * - Học sinh (Student): eduRole student, authorRole học sinh/student, có khối lớp grade
 * - Thành viên (Member): Mặc định
 */

export type UserRoleType = 'owner' | 'admin' | 'teacher' | 'ai' | 'student' | 'member';

export interface UserRoleInfo {
  roleType: UserRoleType;
  label: string;
  shortBadge: string;
  badgeClasses: string;
  avatarBadgeClasses: string;
  textColor: string;
  borderColor: string;
  bgColor: string;
}

export function getUserRoleInfo(userOrAuthor: {
  codeId?: string | null;
  authorCodeId?: string | null;
  uid?: string | null;
  lcid?: string | null;
  ndid?: string | null;
  authorLcid?: string | null;
  role?: string | null;
  authorRole?: string | null;
  adminLevel?: string | null;
  eduRole?: string | null;
  isVerifiedTeacher?: boolean | null;
  teacherTier?: string | null;
  isAI?: boolean | null;
  grade?: string | null;
} | null | undefined): UserRoleInfo {
  if (!userOrAuthor) {
    return {
      roleType: 'member',
      label: 'Khách',
      shortBadge: 'K',
      badgeClasses: 'bg-slate-100 text-slate-600 border-slate-200',
      avatarBadgeClasses: 'bg-slate-400 text-white',
      textColor: 'text-slate-600',
      borderColor: 'border-slate-200',
      bgColor: 'bg-slate-100',
    };
  }

  const codeId = String(userOrAuthor.codeId || userOrAuthor.authorCodeId || userOrAuthor.uid || '').trim();
  const lcid = String(userOrAuthor.lcid || userOrAuthor.authorLcid || userOrAuthor.ndid || '').trim().toLowerCase();
  const role = String(userOrAuthor.role || '').trim().toLowerCase();
  const authorRole = String(userOrAuthor.authorRole || '').trim().toLowerCase();
  const adminLevel = String(userOrAuthor.adminLevel || '').trim().toLowerCase();
  const eduRole = String(userOrAuthor.eduRole || '').trim().toLowerCase();
  const isAI = Boolean(userOrAuthor.isAI || codeId === 'LCAI_SYSTEM_BOT' || lcid === 'lcai');

  // 1. AI Assistant (Trợ lý AI LCAI)
  if (isAI || authorRole.includes('trợ lý ai') || authorRole.includes('lcai') || authorRole === 'ai') {
    return {
      roleType: 'ai',
      label: 'Trợ lý AI',
      shortBadge: 'AI',
      badgeClasses: 'bg-purple-50 text-purple-700 border-purple-200/90 shadow-2xs',
      avatarBadgeClasses: 'bg-purple-600 text-white shadow-2xs',
      textColor: 'text-purple-700',
      borderColor: 'border-purple-200',
      bgColor: 'bg-purple-50',
    };
  }

  // 2. Owner (Chủ sở hữu hệ thống)
  const isOwner = Boolean(
    adminLevel === 'owner' ||
    role === 'owner' ||
    authorRole === 'owner' ||
    authorRole === 'chủ sở hữu'
  );
  if (isOwner) {
    return {
      roleType: 'owner',
      label: 'Chủ sở hữu',
      shortBadge: 'OW',
      badgeClasses: 'bg-rose-50 text-rose-700 border-rose-200/90 shadow-2xs',
      avatarBadgeClasses: 'bg-rose-600 text-white shadow-2xs',
      textColor: 'text-rose-700',
      borderColor: 'border-rose-200',
      bgColor: 'bg-rose-50',
    };
  }

  // 3. Admin (Quản trị viên)
  const isAdmin = Boolean(
    role === 'admin' ||
    adminLevel === 'admin' ||
    adminLevel === 'master' ||
    adminLevel === 'moderator' ||
    authorRole === 'admin' ||
    authorRole === 'quản trị viên' ||
    authorRole === 'qtv'
  );
  if (isAdmin) {
    return {
      roleType: 'admin',
      label: 'Quản trị viên',
      shortBadge: 'AD',
      badgeClasses: 'bg-amber-50 text-amber-700 border-amber-200/90 shadow-2xs',
      avatarBadgeClasses: 'bg-orange-500 text-white shadow-2xs',
      textColor: 'text-amber-700',
      borderColor: 'border-amber-200',
      bgColor: 'bg-amber-50',
    };
  }

  // 4. Teacher (Giáo viên)
  const isTeacher = Boolean(
    eduRole === 'teacher' ||
    role === 'teacher' ||
    authorRole === 'teacher' ||
    authorRole === 'giáo viên' ||
    authorRole === 'gv' ||
    Boolean(userOrAuthor.isVerifiedTeacher) ||
    userOrAuthor.teacherTier === 'verified'
  );
  if (isTeacher) {
    return {
      roleType: 'teacher',
      label: 'Giáo viên',
      shortBadge: 'GV',
      badgeClasses: 'bg-emerald-50 text-emerald-700 border-emerald-200/90 shadow-2xs',
      avatarBadgeClasses: 'bg-emerald-500 text-white shadow-2xs',
      textColor: 'text-emerald-700',
      borderColor: 'border-emerald-200',
      bgColor: 'bg-emerald-50',
    };
  }

  // 5. Student (Học sinh)
  const isStudent = Boolean(
    eduRole === 'student' ||
    authorRole === 'student' ||
    authorRole === 'học sinh' ||
    authorRole === 'hs' ||
    userOrAuthor.grade
  );
  if (isStudent) {
    return {
      roleType: 'student',
      label: 'Học sinh',
      shortBadge: 'HS',
      badgeClasses: 'bg-blue-50 text-blue-700 border-blue-200/90 shadow-2xs',
      avatarBadgeClasses: 'bg-blue-500 text-white shadow-2xs',
      textColor: 'text-blue-700',
      borderColor: 'border-blue-200',
      bgColor: 'bg-blue-50',
    };
  }

  // 6. Member (Thành viên chuẩn)
  return {
    roleType: 'member',
    label: 'Thành viên',
    shortBadge: 'TV',
    badgeClasses: 'bg-slate-100 text-slate-700 border-slate-200 shadow-2xs',
    avatarBadgeClasses: 'bg-slate-500 text-white shadow-2xs',
    textColor: 'text-slate-700',
    borderColor: 'border-slate-200',
    bgColor: 'bg-slate-100',
  };
}
