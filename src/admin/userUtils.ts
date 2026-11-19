/**
 * LC Edu - User Record Deduplication and Consolidation Utility
 * 
 * Chuẩn hóa và hợp nhất các bản ghi người dùng bị phân mảnh/trùng lặp theo CodeID trong Firestore.
 * Đảm bảo:
 *   1. Mỗi CodeID chỉ xuất hiện DUY NHẤT một dòng trong bảng quản trị.
 *   2. Tự động gom các bản ghi Firestore phân mảnh (Doc ID = 4-digit codeId vs Doc ID = Firebase Auth UID).
 *   3. Ưu tiên giữ lại họ tên thật (loại bỏ chuỗi UID hiển thị làm tên), email thật, NDID thật.
 *   4. Bảo toàn nguyên tắc NDID: RAW STRING, không chèn tiền tố '@'.
 *   5. Đồng bộ vai trò (Giáo viên, Admin, Owner) và trạng thái khóa trên tất cả các doc liên quan.
 */

export interface UserRecord {
  uid: string;
  codeId: string;
  ndid: string | null;
  lcid?: string | null;
  displayName: string | null;
  email: string | null;
  role: string;
  adminLevel: string | null;
  eduRole?: string;
  isVerifiedTeacher?: boolean;
  teacherTier?: string;
  verifiedTeacherAt?: any;
  teacherVerificationRequested?: boolean;
  school?: string;
  status: string;
  createdAt?: number;
  lockedUntil?: number | null;
  lockReason?: string | null;
  lockedBy?: string | null;
  allDocIds?: string[];
}

function isJunkString(str?: string | null): boolean {
  if (!str) return true;
  const s = String(str).trim();
  if (!s || s === '—' || s === '-' || s === 'undefined' || s === 'null') return true;
  if (/^[A-Za-z0-9_-]{24,}$/.test(s)) return true; // Chuỗi giống Firebase UID
  return false;
}

function isJunkName(name?: string | null): boolean {
  if (!name) return true;
  const s = String(name).trim();
  if (isJunkString(s)) return true;
  if (/^\d{1,6}$/.test(s)) return true; // Chỉ là số như "0001"
  return false;
}

function isJunkNdid(ndid?: string | null): boolean {
  if (!ndid) return true;
  const s = String(ndid).trim();
  if (isJunkString(s)) return true;
  if (/^\d{4}$/.test(s)) return true; // NDID tạm thời trùng với CodeID 4 chữ số
  return false;
}

export function deduplicateAndMergeUsers(rawList: { docId: string; data: any }[]): UserRecord[] {
  const usersByCodeId = new Map<string, UserRecord>();
  const keyLookup = new Map<string, string>(); // alias -> canonicalKey

  for (const item of rawList) {
    const d = item.data || {};
    const docId = String(item.docId || '').trim();

    // Xác định candidateCodeId
    let candidateCodeId = '';
    if (/^\d{4}$/.test(docId)) {
      candidateCodeId = docId;
    } else if (/^\d{4}$/.test(String(d.codeId || ''))) {
      candidateCodeId = String(d.codeId);
    } else if (d.codeId) {
      candidateCodeId = String(d.codeId);
    } else {
      candidateCodeId = docId;
    }

    const email = String(d.email || '').trim().toLowerCase();
    const rawNdid = String(d.ndid || d.lcid || '').trim();
    const rawName = String(d.displayName || d.fullname || d.name || '').trim();

    // Tìm xem record này thuộc về user đã có nào
    let canonicalKey: string | undefined;

    if (candidateCodeId && usersByCodeId.has(candidateCodeId)) {
      canonicalKey = candidateCodeId;
    } else if (email && email.includes('@') && keyLookup.has(`email:${email}`)) {
      canonicalKey = keyLookup.get(`email:${email}`);
    } else if (rawNdid && !isJunkNdid(rawNdid) && keyLookup.has(`ndid:${rawNdid.toLowerCase()}`)) {
      canonicalKey = keyLookup.get(`ndid:${rawNdid.toLowerCase()}`);
    } else if (docId && keyLookup.has(`doc:${docId}`)) {
      canonicalKey = keyLookup.get(`doc:${docId}`);
    }

    if (!canonicalKey) {
      canonicalKey = candidateCodeId || docId;
    }

    // Đăng ký alias vào keyLookup để gom nhóm
    if (candidateCodeId) keyLookup.set(`code:${candidateCodeId}`, canonicalKey);
    if (docId) keyLookup.set(`doc:${docId}`, canonicalKey);
    if (email && email.includes('@')) keyLookup.set(`email:${email}`, canonicalKey);
    if (rawNdid && !isJunkNdid(rawNdid)) keyLookup.set(`ndid:${rawNdid.toLowerCase()}`, canonicalKey);

    const existing = usersByCodeId.get(canonicalKey);

    // 1. CodeID tốt nhất (Ưu tiên CodeID nhỏ nhất/gốc nếu đều là 4 chữ số, e.g. 0001 trước 0013)
    let bestCodeId = candidateCodeId || docId;
    if (existing?.codeId) {
      const isCandidate4 = /^\d{4}$/.test(candidateCodeId);
      const isExisting4 = /^\d{4}$/.test(existing.codeId);
      if (isCandidate4 && isExisting4) {
        bestCodeId = parseInt(candidateCodeId, 10) <= parseInt(existing.codeId, 10) ? candidateCodeId : existing.codeId;
      } else if (isExisting4) {
        bestCodeId = existing.codeId;
      } else if (isCandidate4) {
        bestCodeId = candidateCodeId;
      } else {
        bestCodeId = existing.codeId || candidateCodeId || docId;
      }
    }

    // 2. Họ và tên hiển thị (Ưu tiên tên thật, bỏ chuỗi UID hoặc số codeId)
    let bestName = existing?.displayName || null;
    if (isJunkName(bestName) && !isJunkName(rawName)) {
      bestName = rawName;
    } else if (!isJunkName(rawName) && (!bestName || rawName.length > bestName.length)) {
      bestName = rawName;
    } else if (!bestName && rawName && !isJunkString(rawName)) {
      bestName = rawName;
    }

    // 3. NDID / LCID (Giữ RAW STRING theo quy tắc, ưu tiên tài khoản gốc/cũ nếu có)
    let bestNdid = existing?.ndid || null;
    if (isJunkNdid(bestNdid) && !isJunkNdid(rawNdid)) {
      bestNdid = rawNdid;
    } else if (!bestNdid && rawNdid && !isJunkString(rawNdid)) {
      bestNdid = rawNdid;
    } else if (existing?.ndid && bestCodeId === existing.codeId) {
      // Giữ nguyên LCID của tài khoản có CodeID chuẩn hơn
      bestNdid = existing.ndid;
    } else if (!isJunkNdid(rawNdid) && rawNdid && bestCodeId === candidateCodeId) {
      bestNdid = rawNdid;
    }

    // 4. Email
    const bestEmail = (
      (email && email.includes('@') ? email : null) ||
      (existing?.email && existing.email.includes('@') ? existing.email : null) ||
      existing?.email ||
      email ||
      ''
    );

    // 5. Vai trò hệ thống (Admin > member/user)
    const roleCandidate = d.role || existing?.role || 'member';
    const bestRole = (existing?.role === 'admin' || d.role === 'admin') ? 'admin' : roleCandidate;

    // 6. Cấp Owner/Admin
    const bestAdminLevel = (
      (existing?.adminLevel === 'owner' || d.adminLevel === 'owner') ? 'owner' :
      (existing?.adminLevel === 'admin' || d.adminLevel === 'admin') ? 'admin' :
      existing?.adminLevel || d.adminLevel || null
    );

    // 7. Giáo dục Edu
    const bestEduRole = d.eduRole || existing?.eduRole || 'student';

    // Xác thực giáo viên & Tích xanh
    const isVerifiedTeacher = d.isVerifiedTeacher !== undefined
      ? Boolean(d.isVerifiedTeacher)
      : (existing?.isVerifiedTeacher !== undefined
          ? Boolean(existing.isVerifiedTeacher)
          : Boolean(d.teacherTier === 'verified' || existing?.teacherTier === 'verified'));
    const teacherTier = d.teacherTier || existing?.teacherTier || (isVerifiedTeacher ? 'verified' : 'standard');
    const teacherVerificationRequested = d.teacherVerificationRequested !== undefined
      ? Boolean(d.teacherVerificationRequested)
      : Boolean(existing?.teacherVerificationRequested);

    // 8. Trạng thái hoạt động / Khóa
    const isLockedIncoming = d.status === 'banned' || (d.lockedUntil && d.lockedUntil > Date.now());
    const isLockedExisting = existing?.status === 'banned' || (existing?.lockedUntil && existing.lockedUntil > Date.now());
    const bestStatus = (isLockedIncoming || isLockedExisting)
      ? 'banned'
      : (existing?.status === 'active' || d.status === 'active' ? 'active' : (d.status || existing?.status || 'active'));

    const bestLockedUntil = Math.max(existing?.lockedUntil || 0, d.lockedUntil || 0) || null;
    const bestLockReason = existing?.lockReason || d.lockReason || null;
    const bestLockedBy = existing?.lockedBy || d.lockedBy || null;

    // 9. Thời gian tạo
    const itemCreated = d.createdAt?.toMillis ? d.createdAt.toMillis() : (typeof d.createdAt === 'number' ? d.createdAt : 0);
    const bestCreatedAt = (existing?.createdAt && itemCreated)
      ? Math.min(existing.createdAt, itemCreated)
      : (existing?.createdAt || itemCreated || 0);

    // 10. Gom toàn bộ Document ID liên quan trong Firestore
    const allDocIds = Array.from(new Set([
      ...(existing?.allDocIds || []),
      docId,
      ...(d.uid ? [d.uid] : []),
      ...(d.fbUid ? [d.fbUid] : []),
    ])).filter(Boolean);

    // UID chính: ưu tiên Firebase Auth UID nếu có (chuỗi dài >= 20 ký tự) để listener Firestore hoạt động đúng
    const bestUid = (
      allDocIds.find(id => id.length >= 20) ||
      existing?.uid ||
      docId
    );

    const mergedRecord: UserRecord = {
      uid: bestUid,
      codeId: bestCodeId,
      ndid: bestNdid || (bestCodeId ? `${bestCodeId}` : null),
      lcid: bestNdid || (bestCodeId ? `${bestCodeId}` : null),
      displayName: bestName || bestNdid || bestCodeId,
      email: bestEmail,
      role: bestRole,
      adminLevel: bestAdminLevel,
      eduRole: bestEduRole,
      isVerifiedTeacher,
      teacherTier,
      verifiedTeacherAt: d.verifiedTeacherAt || existing?.verifiedTeacherAt || null,
      teacherVerificationRequested,
      school: d.school || existing?.school || '',
      status: bestStatus,
      createdAt: bestCreatedAt,
      lockedUntil: bestLockedUntil,
      lockReason: bestLockReason,
      lockedBy: bestLockedBy,
      allDocIds,
    };

    usersByCodeId.set(canonicalKey, mergedRecord);
  }

  // Chuyển sang mảng và sắp xếp logic: Owner trước, sau đó theo CodeID số tăng dần (0000, 0001, 0002...)
  const result = Array.from(usersByCodeId.values());
  result.sort((a, b) => {
    if (a.adminLevel === 'owner' && b.adminLevel !== 'owner') return -1;
    if (b.adminLevel === 'owner' && a.adminLevel !== 'owner') return 1;

    const numA = parseInt(a.codeId, 10);
    const numB = parseInt(b.codeId, 10);
    if (!isNaN(numA) && !isNaN(numB)) {
      return numA - numB;
    }
    return String(a.codeId || '').localeCompare(String(b.codeId || ''));
  });

  return result;
}
