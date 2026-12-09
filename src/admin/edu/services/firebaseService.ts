import type { AdminUser, QuizRecord, Question, EduCategoriesConfig } from '../types';
import { deduplicateAndMergeUsers } from '../../userUtils';
import { saveBlobToStore, getBlobFromStore } from '../../../utils/blobStore';
import { uploadFileToCloudChunks, downloadFileFromCloudChunks } from '../../../utils/cloudFileStorage';
import { formatExamDateTimeParts } from './examAccessTelemetry';

declare global {
  interface Window {
    firebaseApp?: any;
    firebaseAuth?: any;
    firebaseFirestore?: any;
    canonicalAuth?: any;
    lcai_API?: any;
    LCAI_API?: any;
    mammoth?: any;
  }
}

export const DEFAULT_CATEGORIES: EduCategoriesConfig = {
  grades: ['Lớp 10', 'Lớp 11', 'Lớp 12', 'Lớp 6', 'Lớp 7', 'Lớp 8', 'Lớp 9', 'Khác'],
  subjects: [
    'Toán',
    'Vật lý',
    'Hóa học',
    'Sinh học',
    'Tin học',
    'Tiếng Anh',
    'Ngữ văn',
    'Lịch sử',
    'Địa lý',
    'GDKT&PL',
    'Công nghệ',
    'KHTN',
  ],
  examTypes: [
    'Kiểm tra thường xuyên',
    'Kiểm tra giữa kì',
    'Kiểm tra cuối kì',
    'Ôn tập',
    'Thi thử tốt nghiệp THPT',
    'Khảo sát chất lượng',
    'ĐGNL ĐHQGHN (HSA)',
    'ĐGNL ĐHQG-HCM (APT)',
    'ĐGTD ĐHBK Hà Nội (TSA)',
    'Học sinh giỏi / Olympic',
  ],
};

export async function getFirebaseInstance(): Promise<{
  auth: any;
  db: any;
}> {
  let auth = window.firebaseAuth;
  let db = window.firebaseFirestore;

  if (auth && db) {
    return { auth, db };
  }

  return new Promise((resolve) => {
    const handler = () => {
      resolve({
        auth: window.firebaseAuth,
        db: window.firebaseFirestore,
      });
    };
    window.addEventListener('firebase-ready', handler, { once: true });
    // Safety fallback timeout
    setTimeout(() => {
      resolve({
        auth: window.firebaseAuth,
        db: window.firebaseFirestore,
      });
    }, 2500);
  });
}

/**
 * Đảm bảo Firebase Auth đã khôi phục phiên trước khi thao tác Firestore.
 * Chờ authStateReady() và làm mới ID token để request.auth luôn hợp lệ.
 */
export async function ensureAuthReady(): Promise<any> {
  try {
    const { auth } = await getFirebaseInstance();
    if (!auth) return null;

    // Chờ Auth khôi phục phiên đăng nhập
    if (typeof auth.authStateReady === 'function') {
      await auth.authStateReady();
    } else {
      await new Promise<void>((resolve) => {
        const unsub = auth.onAuthStateChanged?.(() => {
          unsub?.();
          resolve();
        });
        setTimeout(resolve, 2000);
      });
    }

    let user = auth.currentUser;

    if (user) {
      try {
        await user.getIdToken(true);
      } catch (_) {}
    }

    return user;
  } catch (err) {
    console.warn('[FirebaseService] ensureAuthReady gặp lỗi kiểm tra phiên:', err);
    return null;
  }
}

/**
 * Lắng nghe thay đổi xác thực và phân quyền Quản trị / Giáo viên
 */
export async function listenToAdminAuth(
  onState: (user: AdminUser | null, isAuthorized: boolean, error?: string) => void
): Promise<() => void> {
  const { auth, db } = await getFirebaseInstance();

  if (!auth) {
    onState(null, false, 'Không tìm thấy dịch vụ Firebase Auth.');
    return () => {};
  }

  const { onAuthStateChanged } = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js' as any
  );
  const { doc, onSnapshot } = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );

  let userDocUnsub: (() => void) | null = null;

  const unsubscribeAuth = onAuthStateChanged(auth, async (fbUser: any) => {
    if (userDocUnsub) {
      userDocUnsub();
      userDocUnsub = null;
    }

    if (!fbUser) {
      // Kiểm tra tài khoản cục bộ dự phòng (NDAccounts / localStorage)
      let localUser: any = null;
      try {
        const raw = localStorage.getItem('nd_user') || localStorage.getItem('lc_user');
        if (raw) localUser = JSON.parse(raw);
        else if ((window as any).NDAccounts || (window as any).LCAccounts) {
          localUser = ((window as any).NDAccounts || (window as any).LCAccounts).getActiveAccount();
        }
      } catch (_) {}

      if (localUser && (localUser.codeId || localUser.uid || localUser.lcid || localUser.ndid)) {
        const userData: AdminUser = {
          uid: localUser.codeId || localUser.uid || 'local_user',
          codeId: localUser.codeId || localUser.uid || '',
          ndid: localUser.ndid || localUser.lcid || localUser.displayName || '',
          displayName: localUser.fullname || localUser.displayName || localUser.ndid || 'ND User',
          role: localUser.role || 'member',
          adminLevel: localUser.adminLevel || null,
          eduRole: localUser.eduRole || 'student',
          status: 'active',
          isVerifiedTeacher: Boolean(localUser.isVerifiedTeacher || localUser.teacherTier === 'verified'),
          teacherTier: localUser.teacherTier || 'standard',
          ...localUser,
        };
        const hasAdminRole =
          userData.role === 'admin' ||
          userData.adminLevel === 'owner' ||
          userData.adminLevel === 'admin' ||
          userData.codeId === '0000' ||
          userData.role === 'teacher' ||
          userData.eduRole === 'teacher';
        onState(userData, Boolean(hasAdminRole));
        return;
      }

      onState(null, false);
      return;
    }

    // Lắng nghe realtime trực tiếp từ Firestore users/{uid}
    if (db) {
      const userRef = doc(db, 'users', fbUser.uid);
      userDocUnsub = onSnapshot(
        userRef,
        (userSnap: any) => {
          let userData: AdminUser = {
            uid: fbUser.uid,
            displayName: fbUser.displayName || 'ND User',
            role: 'member',
            status: 'active',
            isVerifiedTeacher: false,
            teacherTier: 'standard',
          };

          if (userSnap.exists()) {
            const u = userSnap.data();
            userData = {
              ...userData,
              ...u,
              uid: fbUser.uid,
              ndid: u.ndid || userData.ndid || fbUser.displayName || '',
              codeId: u.codeId || fbUser.uid,
              customGeminiKey: u.customGeminiKey || '',
              role: u.role || 'member',
              adminLevel: u.adminLevel || null,
              eduRole: u.eduRole || 'student',
              isVerifiedTeacher: Boolean(u.isVerifiedTeacher || u.teacherTier === 'verified'),
              teacherTier: u.teacherTier || (u.isVerifiedTeacher ? 'verified' : 'standard'),
            };
          } else if (
            window.canonicalAuth &&
            typeof window.canonicalAuth.getUserProfile === 'function'
          ) {
            const prof = window.canonicalAuth.getUserProfile();
            if (prof) {
              userData = { ...userData, ...prof };
            }
          }

          const hasAdminRole =
            userData.role === 'admin' ||
            userData.adminLevel === 'owner' ||
            userData.adminLevel === 'admin' ||
            userData.codeId === '0000' ||
            userData.role === 'teacher' ||
            userData.eduRole === 'teacher';
          const isActive = userData.status === 'active' || !userData.status;

          onState(userData, Boolean(hasAdminRole && isActive));
        },
        (dbErr: any) => {
          console.warn('Lỗi Firestore onSnapshot users:', dbErr);
          onState({ uid: fbUser.uid, codeId: fbUser.uid, role: 'member' }, false, dbErr?.message);
        }
      );
    } else {
      onState({ uid: fbUser.uid, codeId: fbUser.uid, role: 'member' }, false);
    }
  });

  return () => {
    if (userDocUnsub) userDocUnsub();
    unsubscribeAuth();
  };
}

/**
 * Tra cứu thông tin người dùng qua NDID để xác thực sự tồn tại và lấy CodeID chuẩn
 */
export async function lookupUserByNdid(ndid: string): Promise<{ exists: boolean; codeId?: string; ndid?: string; fullname?: string } | null> {
  if (!ndid || !ndid.trim()) return null;
  const trimmed = ndid.trim();

  const { db } = await getFirebaseInstance();
  if (!db) return null;

  try {
    const { collection, query, where, getDocs, limit, doc, getDoc } = await import(
      'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
    );

    // 1. Kiểm tra collection 'ndids' nếu có
    try {
      const ndidSnap = await getDoc(doc(db, 'ndids', trimmed.toLowerCase()));
      if (ndidSnap.exists()) {
        const data = ndidSnap.data();
        const cid = data.codeId || data.uid;
        if (cid) {
          // Lấy user doc theo codeId để lấy NDID hiển thị chuẩn
          const uDoc = await getDoc(doc(db, 'users', cid));
          if (uDoc.exists()) {
            const uData = uDoc.data();
            return {
              exists: true,
              codeId: cid,
              ndid: uData.ndid || trimmed,
              fullname: uData.fullname || uData.displayName || '',
            };
          }
          return { exists: true, codeId: cid, ndid: trimmed };
        }
      }
    } catch (_) {}

    // 2. Tra cứu trực tiếp users collection bằng query ndid (case insensitive query via exact match)
    const q = query(collection(db, 'users'), where('ndid', '==', trimmed), limit(1));
    const snap = await getDocs(q);
    if (!snap.empty) {
      const uDoc = snap.docs[0];
      const uData = uDoc.data();
      return {
        exists: true,
        codeId: uData.codeId || uDoc.id,
        ndid: uData.ndid || trimmed,
        fullname: uData.fullname || uData.displayName || '',
      };
    }

    // 3. Fallback: Nếu trimmed là codeId (ví dụ 0000 hoặc số UID)
    const directDoc = await getDoc(doc(db, 'users', trimmed));
    if (directDoc.exists()) {
      const uData = directDoc.data();
      return {
        exists: true,
        codeId: uData.codeId || directDoc.id,
        ndid: uData.ndid || trimmed,
        fullname: uData.fullname || uData.displayName || '',
      };
    }

    return { exists: false };
  } catch (e) {
    console.warn('Lỗi tra cứu user theo NDID:', e);
    return null;
  }
}

/**
 * Tra cứu danh sách NDID mới nhất từ mảng CodeID
 */
export async function resolveCodeIdsToNdids(codeIds: string[]): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  if (!codeIds || codeIds.length === 0) return result;

  const { db } = await getFirebaseInstance();
  if (!db) return result;

  try {
    const { doc, getDoc } = await import(
      'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
    );

    await Promise.all(
      codeIds.map(async (cid) => {
        try {
          const uDoc = await getDoc(doc(db, 'users', cid));
          if (uDoc.exists()) {
            const data = uDoc.data();
            result[cid] = data.ndid || cid;
          } else {
            result[cid] = cid;
          }
        } catch (_) {
          result[cid] = cid;
        }
      })
    );
  } catch (_) {}
  return result;
}

/**
 * Kiểm tra quyền sửa đề: CHỈ Người tạo HOẶC Cộng tác viên mới có quyền sửa.
 * ADMIN KHÔNG CÓ QUYỀN SỬA ĐỀ (chỉ có quyền duyệt, gắn hot, xóa).
 */
export function canUserEditQuiz(user: AdminUser | null, quiz: QuizRecord): boolean {
  if (!user) return false;
  const userCid = user.codeId || user.uid;
  const userNdid = user.ndid ? user.ndid.toLowerCase() : '';

  // 1. Kiểm tra theo CodeID của người tạo
  if (quiz.creatorCodeId && userCid && quiz.creatorCodeId === userCid) return true;
  if (quiz.creatorUid && user.uid && quiz.creatorUid === user.uid) return true;
  if (quiz.creatorNdid && userNdid && quiz.creatorNdid.toLowerCase() === userNdid) return true;

  // 2. Kiểm tra theo danh sách cộng tác viên (CodeID ưu tiên, sau đó fallback NDID)
  if (Array.isArray(quiz.collaboratorCodeIds) && userCid) {
    if (quiz.collaboratorCodeIds.includes(userCid)) return true;
  }
  if (Array.isArray(quiz.collaborators) && (userNdid || user.uid)) {
    if (quiz.collaborators.some((c) => {
      const cStr = String(c).trim().toLowerCase();
      return cStr === userNdid || c === user.uid || c === userCid;
    })) {
      return true;
    }
  }

  return false;
}

/**
 * Kiểm tra quyền xem đề trong danh sách quản lý:
 * - Admin/Owner: Thấy tất cả các đề tại trang Admin.
 * - Giáo viên / Người dùng: Chỉ thấy đề do mình tạo hoặc được thêm làm cộng tác viên.
 */
export function canUserSeeQuizInList(user: AdminUser | null, quiz: QuizRecord, isAdminView = false): boolean {
  if (!user) return false;
  if (isAdminView) {
    const isSysAdmin = user.adminLevel === 'owner' || user.role === 'admin' || user.adminLevel === 'admin';
    if (isSysAdmin) return true;
  }
  // Tại trang giáo viên hoặc view cá nhân: chỉ người tạo hoặc cộng tác mới thấy
  const userCid = user.codeId || user.uid;
  const userNdid = user.ndid ? user.ndid.toLowerCase() : '';

  if (quiz.creatorCodeId && userCid && quiz.creatorCodeId === userCid) return true;
  if (quiz.creatorUid && user.uid && quiz.creatorUid === user.uid) return true;
  if (quiz.creatorNdid && userNdid && quiz.creatorNdid.toLowerCase() === userNdid) return true;

  if (Array.isArray(quiz.collaboratorCodeIds) && userCid && quiz.collaboratorCodeIds.includes(userCid)) {
    return true;
  }
  if (Array.isArray(quiz.collaborators) && (userNdid || user.uid)) {
    if (quiz.collaborators.some((c) => {
      const cStr = String(c).trim().toLowerCase();
      return cStr === userNdid || c === user.uid || c === userCid;
    })) {
      return true;
    }
  }

  return false;
}

/**
 * Kiểm tra quyền làm bài thi:
 * - Nếu đề 'all' (Tất cả mọi người): ai cũng làm được.
 * - Nếu đề 'restricted' (Chỉ định người làm): Người dùng phải đăng nhập và có CodeID nằm trong allowedCodeIds,
 *   hoặc là người tạo / cộng tác viên.
 */
export function canUserTakeQuiz(user: AdminUser | { uid: string; ndid?: string; codeId?: string } | null, quiz: QuizRecord): boolean {
  const accessType = quiz.accessType || quiz.quizData?.accessType || 'all';
  if (accessType === 'all') return true;

  if (!user) return false;
  const userCid = user.codeId || user.uid;
  const userNdid = user.ndid ? user.ndid.toLowerCase() : '';

  // Người tạo và cộng tác viên luôn có quyền làm bài
  if (quiz.creatorCodeId && userCid && quiz.creatorCodeId === userCid) return true;
  if (quiz.creatorUid && user.uid && quiz.creatorUid === user.uid) return true;
  if (quiz.creatorNdid && userNdid && quiz.creatorNdid.toLowerCase() === userNdid) return true;
  if (Array.isArray(quiz.collaboratorCodeIds) && userCid && quiz.collaboratorCodeIds.includes(userCid)) return true;

  // Kiểm tra danh sách allowedCodeIds
  const allowed = quiz.allowedCodeIds || quiz.quizData?.allowedCodeIds || [];
  if (Array.isArray(allowed) && userCid && allowed.includes(userCid)) {
    return true;
  }

  return false;
}

/**
 * Kiểm tra quyền xem đề: Công khai/Không công khai HOẶC Owner/Admin HOẶC người tạo HOẶC nằm trong viewers/collaborators
 */
export function canUserViewQuiz(user: AdminUser | null, quiz: QuizRecord): boolean {
  if (quiz.visibility === 'public' || quiz.visibility === 'unlisted' || !quiz.visibility) {
    return true;
  }
  if (!user) return false;
  if (user.adminLevel === 'owner' || user.role === 'admin' || user.adminLevel === 'admin') {
    return true;
  }
  const userCid = user.codeId || user.uid;
  if (quiz.creatorCodeId && userCid && quiz.creatorCodeId === userCid) return true;
  if (quiz.creatorUid && quiz.creatorUid === user.uid) return true;
  if (quiz.creatorNdid && user.ndid && quiz.creatorNdid.toLowerCase() === user.ndid.toLowerCase()) {
    return true;
  }
  if (Array.isArray(quiz.collaboratorCodeIds) && userCid && quiz.collaboratorCodeIds.includes(userCid)) {
    return true;
  }
  if (Array.isArray(quiz.collaborators) && user.ndid) {
    if (quiz.collaborators.some((c) => c.toLowerCase() === user.ndid?.toLowerCase() || c === user.uid)) {
      return true;
    }
  }
  if (Array.isArray(quiz.viewers) && user.ndid) {
    if (quiz.viewers.some((v) => v.toLowerCase() === user.ndid?.toLowerCase() || v === user.uid)) {
      return true;
    }
  }
  return false;
}

/**
 * Kiểm tra quyền nhận xét/góp ý đề thi: Owner/Admin HOẶC người tạo HOẶC cộng tác viên HOẶC nằm trong commenters
 */
export function canUserCommentQuiz(user: AdminUser | null, quiz: QuizRecord): boolean {
  if (!user) return false;
  if (user.adminLevel === 'owner' || user.role === 'admin' || user.adminLevel === 'admin') {
    return true;
  }
  const userCid = user.codeId || user.uid;
  if (quiz.creatorCodeId && userCid && quiz.creatorCodeId === userCid) return true;
  if (quiz.creatorUid && quiz.creatorUid === user.uid) return true;
  if (quiz.creatorNdid && user.ndid && quiz.creatorNdid.toLowerCase() === user.ndid.toLowerCase()) {
    return true;
  }
  if (Array.isArray(quiz.collaboratorCodeIds) && userCid && quiz.collaboratorCodeIds.includes(userCid)) {
    return true;
  }
  if (Array.isArray(quiz.collaborators) && user.ndid) {
    if (quiz.collaborators.some((c) => c.toLowerCase() === user.ndid?.toLowerCase() || c === user.uid)) {
      return true;
    }
  }
  if (Array.isArray(quiz.commenters) && user.ndid) {
    if (quiz.commenters.some((c) => c.toLowerCase() === user.ndid?.toLowerCase() || c === user.uid)) {
      return true;
    }
  }
  return false;
}

/**
 * Kiểm tra quyền xóa đề: Owner/Admin được xóa tất cả; Giáo viên chỉ xóa đề do mình tạo
 */
export function canUserDeleteQuiz(user: AdminUser | null, quiz: QuizRecord): boolean {
  if (!user) return false;
  if (user.adminLevel === 'owner' || user.role === 'admin' || user.adminLevel === 'admin') {
    return true;
  }
  const userCid = user.codeId || user.uid;
  return Boolean(
    (quiz.creatorCodeId && userCid && quiz.creatorCodeId === userCid) ||
    (quiz.creatorUid && quiz.creatorUid === user.uid) ||
    (quiz.creatorNdid && user.ndid && quiz.creatorNdid.toLowerCase() === user.ndid.toLowerCase())
  );
}

/**
 * ĐĂNG KÝ THEO DÕI REALTIME DANH MỤC HỆ THỐNG (Khối lớp, Môn học, Loại bài kiểm tra)
 */
export async function subscribeToCategoriesRealtime(
  onUpdate: (cat: EduCategoriesConfig) => void,
  onError?: (err: Error) => void
): Promise<() => void> {
  const { db } = await getFirebaseInstance();
  if (!db) {
    onUpdate(DEFAULT_CATEGORIES);
    return () => {};
  }

  const { doc, onSnapshot } = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );

  const catDocRef = doc(db, 'system_config', 'edu_categories');

  const unsubscribe = onSnapshot(
    catDocRef,
    (docSnap: any) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        onUpdate({
          grades: Array.isArray(data.grades) && data.grades.length > 0 ? data.grades : DEFAULT_CATEGORIES.grades,
          subjects: Array.isArray(data.subjects) && data.subjects.length > 0 ? data.subjects : DEFAULT_CATEGORIES.subjects,
          examTypes: Array.isArray(data.examTypes) && data.examTypes.length > 0 ? data.examTypes : DEFAULT_CATEGORIES.examTypes,
          updatedAt: data.updatedAt,
          updatedBy: data.updatedBy,
        });
      } else {
        onUpdate(DEFAULT_CATEGORIES);
      }
    },
    (err: any) => {
      console.warn('Lỗi lắng nghe danh mục edu_categories:', err);
      onUpdate(DEFAULT_CATEGORIES);
      if (onError) onError(err);
    }
  );

  return unsubscribe;
}

/**
 * Lưu danh mục hệ thống lên Firestore (Chỉ dành cho Owner/Admin)
 */
export async function saveCategoriesToFirestore(
  config: EduCategoriesConfig,
  updatedByNdid?: string
): Promise<void> {
  const { db } = await getFirebaseInstance();
  if (!db) throw new Error('Firestore chưa sẵn sàng.');

  const { doc, setDoc, serverTimestamp } = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );

  await setDoc(
    doc(db, 'system_config', 'edu_categories'),
    {
      grades: config.grades,
      subjects: config.subjects,
      examTypes: config.examTypes,
      updatedAt: serverTimestamp(),
      updatedBy: updatedByNdid || 'Admin',
    },
    { merge: true }
  );
}

/**
 * Đọc cấu hình AI từ Firestore (system_config/ai_config)
 */
export async function getAIConfig(): Promise<{ geminiApiKey: string; updatedAt?: any; updatedBy?: string } | null> {
  const { db } = await getFirebaseInstance();
  if (!db) return null;

  const { doc, getDoc } = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );

  try {
    const snap = await getDoc(doc(db, 'system_config', 'ai_config'));
    if (snap.exists()) {
      return snap.data() as any;
    }
    return null;
  } catch (e) {
    console.warn('Lỗi đọc AI config:', e);
    return null;
  }
}

/**
 * Lưu cấu hình AI lên Firestore (Chỉ dành cho Owner/Admin)
 */
export async function saveAIConfig(
  geminiApiKey: string,
  updatedByNdid?: string
): Promise<void> {
  const { db } = await getFirebaseInstance();
  if (!db) throw new Error('Firestore chưa sẵn sàng.');

  const { doc, setDoc, serverTimestamp } = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );

  await setDoc(
    doc(db, 'system_config', 'ai_config'),
    {
      geminiApiKey: geminiApiKey.trim(),
      updatedAt: serverTimestamp(),
      updatedBy: updatedByNdid || 'Admin',
    },
    { merge: true }
  );
}

/**
 * ĐĂNG KÝ THEO DÕI REALTIME KHO ĐỀ THI FIRESTORE
 * Tự động cập nhật danh sách ngay khi có bất kỳ thay đổi nào từ DB!
 */
export async function subscribeToQuizzesRealtime(
  onUpdate: (quizzes: QuizRecord[]) => void,
  onError?: (err: Error) => void
): Promise<() => void> {
  const { db } = await getFirebaseInstance();
  if (!db) {
    if (onError) onError(new Error('Firestore chưa được khởi tạo.'));
    return () => {};
  }

  const { collection, onSnapshot } = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );

  const colRef = collection(db, 'quizzes');

  const unsubscribe = onSnapshot(
    colRef,
    (snapshot: any) => {
      const records: QuizRecord[] = [];
      snapshot.forEach((docSnap: any) => {
        const data = docSnap.data();
        const qData = data?.quizData || {};
        let item: QuizRecord = {
          id: docSnap.id,
          _docId: docSnap.id,
          ...data,
          isHidden: data.isHidden !== undefined ? Boolean(data.isHidden) : Boolean(qData.isHidden),
          hideLevel: data.hideLevel || qData.hideLevel || 'standard',
          allowTakeWhenHidden: data.allowTakeWhenHidden !== undefined ? Boolean(data.allowTakeWhenHidden) : Boolean(qData.allowTakeWhenHidden),
          attachedDocument: data.attachedDocument || qData.attachedDocument || null,
          examDisplayMode: data.examDisplayMode || qData.examDisplayMode || (data.attachedDocument || qData.attachedDocument ? 'both' : 'interactive_only'),
          examVariants: Array.isArray(data.examVariants) ? data.examVariants : Array.isArray(qData.examVariants) ? qData.examVariants : [],
          variantShuffleMode: data.variantShuffleMode || qData.variantShuffleMode || 'fixed_variants',
          linkedLessonId: data.linkedLessonId || qData.linkedLessonId || '',
          linkedLessonTitle: data.linkedLessonTitle || qData.linkedLessonTitle || '',
          proctoring: data.proctoring || qData.proctoring || null,
        };

        // AUTO-HEAL: Nếu đề chưa có người tạo hoặc có nơi tạo CL Edu
        let needsHeal = false;
        const updates: any = {};

        if (!item.creatorCodeId && !item.creatorUid && !item.creatorNdid) {
          item.creatorCodeId = '0000';
          item.creatorUid = '0000';
          item.creatorNdid = '0000';
          item.author = item.author || 'Nhật Đăng - Admin';
          item.school = item.school || 'LC Edu';
          updates.creatorCodeId = '0000';
          updates.creatorUid = '0000';
          updates.creatorNdid = '0000';
          updates.author = item.author;
          updates.school = item.school;
          needsHeal = true;
        }

        if (item.school === 'LC Edu' || !item.school) {
          item.school = 'LC Edu';
          updates.school = 'LC Edu';
          needsHeal = true;
        }

        if (needsHeal) {
          try {
            const { doc, updateDoc } = require && typeof window !== 'undefined'
              ? (window as any).firestoreModules || {}
              : {};
            // Background passive update if permission allows
            docSnap.ref?.update?.(updates).catch(() => {});
          } catch (_) {}
        }

        records.push(item);
      });

      // Sắp xếp đề mới nhất lên trước
      records.sort((a, b) => {
        const timeA = a.createdAt?.seconds || a.createdAt?.toMillis?.() || 0;
        const timeB = b.createdAt?.seconds || b.createdAt?.toMillis?.() || 0;
        return timeB - timeA;
      });

      onUpdate(records);
    },
    (err: any) => {
      console.warn('Lỗi Firestore onSnapshot quizzes:', err);
      if (onError) onError(err);
    }
  );

  return unsubscribe;
}

/**
 * Đệ quy loại bỏ tất cả các trường có giá trị `undefined`
 * Firestore sẽ quăng lỗi "Function setDoc() called with invalid data. Unsupported field value: undefined"
 * nếu có bất kỳ property nào có value undefined trong object/nested array.
 */
export function sanitizeForFirestore<T = any>(val: T): T {
  if (val === undefined) {
    return null as any;
  }
  if (val === null || typeof val !== 'object') {
    return val;
  }
  // Giữ nguyên serverTimestamp và FieldValue
  if ((val as any)?._methodName || (val as any)?.constructor?.name === 'FieldValue') {
    return val;
  }
  // BẢO VỆ ĐẶC BIỆT: Nếu là Blob hoặc File object từ trình duyệt, Firestore không thể serialize
  // Chuyển thành plain object an toàn thay vì làm gãy setDoc()
  if (typeof Blob !== 'undefined' && val instanceof Blob) {
    return null as any;
  }
  if (Array.isArray(val)) {
    return val.map((item) => sanitizeForFirestore(item)) as any;
  }
  const cleanObj: any = {};
  for (const [key, value] of Object.entries(val)) {
    if (value !== undefined) {
      cleanObj[key] = sanitizeForFirestore(value);
    }
  }
  return cleanObj;
}

/**
 * Xuất bản đề thi trực tiếp lên Firestore
 */
export async function publishQuizToFirestore(
  quizRecord: QuizRecord,
  user?: AdminUser | null
): Promise<void> {
  await ensureAuthReady();
  const { db } = await getFirebaseInstance();
  if (!db) throw new Error('Firestore chưa sẵn sàng kết nối.');

  const { doc, setDoc, getDoc, serverTimestamp } = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );

  const targetId = quizRecord.id.toUpperCase();
  const docRef = doc(db, 'quizzes', targetId);

  // Đọc dữ liệu cũ nếu có để bảo toàn trạng thái hot/verified nếu không phải admin
  let existingData: any = {};
  try {
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      existingData = snap.data();
    }
  } catch (_) {}

  const isAdmin =
    user?.adminLevel === 'owner' || user?.role === 'admin' || user?.adminLevel === 'admin';

  // Thời gian làm bài hiển thị theo cấu hình ma trận kiểm tra
  const matrixMins =
    quizRecord.matrixDuration ||
    quizRecord.quizData?.matrixDuration ||
    quizRecord.quizData?.examStructure?.matrixDuration ||
    quizRecord.duration ||
    45;
  const fullMins =
    quizRecord.fullDuration ||
    quizRecord.quizData?.fullDuration ||
    quizRecord.quizData?.examStructure?.fullDuration ||
    90;

  const schoolName =
    quizRecord.school?.trim() ||
    existingData.school ||
    'LC Edu';

  // LƯU TRỮ TRỰC TIẾP LÊN ĐÁM MÂY FIRESTORE DISTRIBUTED CHUNKS NẾU TỆP LỚN (> 500KB)
  let safeAttachedDoc = quizRecord.attachedDocument || existingData.attachedDocument || null;
  if (safeAttachedDoc?.fileUrl && safeAttachedDoc.fileUrl.startsWith('data:')) {
    const dataLen = safeAttachedDoc.fileUrl.length;
    if (dataLen > 500 * 1024) {
      try {
        const cloudMeta = await uploadFileToCloudChunks(
          'quizzes',
          targetId,
          safeAttachedDoc.fileUrl,
          safeAttachedDoc.fileName || 'tai-lieu-de-thi',
          safeAttachedDoc.fileType || 'docx',
          safeAttachedDoc.fileSize || dataLen
        );
        safeAttachedDoc = {
          ...safeAttachedDoc,
          fileUrl: cloudMeta.fileUrl,
          chunkCount: cloudMeta.chunkCount,
        };
      } catch (cloudErr) {
        console.warn('[FirebaseService] Không thể lưu Cloud Chunks, dùng fallback an toàn:', cloudErr);
        try {
          await saveBlobToStore(
            `exam_${targetId}`,
            safeAttachedDoc.fileUrl,
            safeAttachedDoc.fileName || 'tai-lieu-de-thi',
            safeAttachedDoc.fileType || 'docx',
            safeAttachedDoc.fileSize || dataLen
          );
          safeAttachedDoc = {
            ...safeAttachedDoc,
            fileUrl: 'idb:attachedDocument',
          };
        } catch (_) {}
      }
    }
  }

  const docPayload: any = {
    id: targetId,
    creatorUid: existingData.creatorUid || quizRecord.creatorUid || user?.uid || '0000',
    creatorNdid: existingData.creatorNdid || quizRecord.creatorNdid || user?.ndid || '0000',
    creatorCodeId: existingData.creatorCodeId || quizRecord.creatorCodeId || user?.codeId || user?.uid || '0000',
    author: quizRecord.author !== undefined ? quizRecord.author : (existingData.author || 'Nhật Đăng - Admin'),
    school: schoolName === 'LC Edu' ? 'LC Edu' : schoolName,
    collaborators: Array.isArray(quizRecord.collaborators)
      ? quizRecord.collaborators
      : existingData.collaborators || [],
    collaboratorCodeIds: Array.isArray(quizRecord.collaboratorCodeIds)
      ? quizRecord.collaboratorCodeIds
      : existingData.collaboratorCodeIds || [],
    accessType: quizRecord.accessType || existingData.accessType || 'all',
    allowedCodeIds: Array.isArray(quizRecord.allowedCodeIds)
      ? quizRecord.allowedCodeIds
      : existingData.allowedCodeIds || [],
    viewers: Array.isArray(quizRecord.viewers)
      ? quizRecord.viewers
      : existingData.viewers || [],
    commenters: Array.isArray(quizRecord.commenters)
      ? quizRecord.commenters
      : existingData.commenters || [],
    comments: Array.isArray(quizRecord.comments)
      ? quizRecord.comments
      : existingData.comments || [],
    title: quizRecord.title,
    description: quizRecord.description || '',
    grade: quizRecord.grade || quizRecord.class || '',
    class: quizRecord.class || quizRecord.grade || '',
    subject: quizRecord.subject || '',
    examType: quizRecord.examType || existingData.examType || '',
    duration: matrixMins, // Lấy theo ma trận kiểm tra
    matrixDuration: matrixMins,
    fullDuration: fullMins,
    examStructure: quizRecord.examStructure || quizRecord.quizData?.examStructure || existingData.examStructure || null,
    tag: quizRecord.tag || '',
    isDraft: quizRecord.isDraft !== undefined ? Boolean(quizRecord.isDraft) : Boolean(existingData.isDraft),
    status: quizRecord.status || (quizRecord.isDraft ? 'draft' : 'published'),
    // Quyền hot và verified chỉ admin được sửa; giáo viên thì giữ nguyên
    isVerifiedTeacher: Boolean(user?.isVerifiedTeacher || user?.teacherTier === 'verified' || isAdmin || existingData.isVerifiedTeacher),
    authorVerified: Boolean(user?.isVerifiedTeacher || user?.teacherTier === 'verified' || isAdmin || existingData.authorVerified),
    isHot: isAdmin ? Boolean(quizRecord.isHot) : Boolean(existingData.isHot),
    isComingSoon: isAdmin ? Boolean(quizRecord.isComingSoon) : Boolean(existingData.isComingSoon),
    isHidden: quizRecord.isHidden !== undefined ? Boolean(quizRecord.isHidden) : Boolean(existingData.isHidden),
    hideLevel: quizRecord.hideLevel || existingData.hideLevel || 'standard',
    allowTakeWhenHidden: quizRecord.allowTakeWhenHidden !== undefined ? Boolean(quizRecord.allowTakeWhenHidden) : Boolean(existingData.allowTakeWhenHidden),
    isVerified: isAdmin ? Boolean(quizRecord.isVerified) : Boolean(existingData.isVerified),
    verifiedAt: existingData.verifiedAt || (quizRecord.isVerified ? serverTimestamp() : null),
    verifiedBy: existingData.verifiedBy || (quizRecord.isVerified ? user?.ndid || 'Admin' : null),
    auditScore: quizRecord.auditScore !== undefined ? quizRecord.auditScore : (existingData.auditScore ?? null),
    auditPassed: quizRecord.auditPassed !== undefined ? quizRecord.auditPassed : (existingData.auditPassed ?? false),
    auditRemarks: quizRecord.auditRemarks || existingData.auditRemarks || '',
    auditSignature: quizRecord.auditSignature || existingData.auditSignature || '',
    auditTimestamp: quizRecord.auditTimestamp || existingData.auditTimestamp || null,
    auditDetails: quizRecord.auditDetails || existingData.auditDetails || null,
    eligibleForPublicApproval: Boolean(
      ((quizRecord.auditScore !== undefined ? quizRecord.auditScore : existingData.auditScore) >= 80) &&
      (user?.isVerifiedTeacher || user?.teacherTier === 'verified' || isAdmin || existingData.isVerifiedTeacher)
    ),
    visibility: quizRecord.visibility || existingData.visibility || 'public',
    allowReview: quizRecord.allowReview !== undefined ? quizRecord.allowReview : (existingData.allowReview ?? true),
    allowAiSupport:
      (quizRecord.allowedModes || quizRecord.examStructure?.allowedModes || quizRecord.quizData?.allowedModes) === 'exam'
        ? false
        : quizRecord.allowAiSupport !== undefined
        ? Boolean(quizRecord.allowAiSupport)
        : (existingData.allowAiSupport ?? true),
    attachedDocument: safeAttachedDoc,
    examDisplayMode: quizRecord.examDisplayMode || existingData.examDisplayMode || (safeAttachedDoc ? 'both' : 'interactive_only'),
    examVariants: Array.isArray(quizRecord.examVariants) ? quizRecord.examVariants : (existingData.examVariants || []),
    variantShuffleMode: quizRecord.variantShuffleMode || existingData.variantShuffleMode || 'fixed_variants',
    linkedLessonId: quizRecord.linkedLessonId || existingData.linkedLessonId || null,
    linkedLessonTitle: quizRecord.linkedLessonTitle || existingData.linkedLessonTitle || null,
    proctoring: quizRecord.proctoring || existingData.proctoring || null,
    passages: Array.isArray(quizRecord.passages) ? quizRecord.passages : [],
    quizData: {
      ...quizRecord.quizData,
      school: schoolName === 'LC Edu' ? 'LC Edu' : schoolName,
      creatorCodeId: existingData.creatorCodeId || quizRecord.creatorCodeId || user?.codeId || user?.uid || '0000',
      collaboratorCodeIds: quizRecord.collaboratorCodeIds || existingData.collaboratorCodeIds || [],
      accessType: quizRecord.accessType || existingData.accessType || 'all',
      allowedCodeIds: quizRecord.allowedCodeIds || existingData.allowedCodeIds || [],
      duration: matrixMins,
      matrixDuration: matrixMins,
      fullDuration: fullMins,
      examStructure: quizRecord.examStructure || quizRecord.quizData?.examStructure || existingData.quizData?.examStructure || existingData.examStructure || null,
      visibility: quizRecord.visibility || existingData.visibility || 'public',
      isDraft: quizRecord.isDraft !== undefined ? Boolean(quizRecord.isDraft) : Boolean(existingData.isDraft),
      status: quizRecord.status || (quizRecord.isDraft ? 'draft' : 'published'),
      examType: quizRecord.examType || '',
      isHidden: quizRecord.isHidden !== undefined ? Boolean(quizRecord.isHidden) : Boolean(existingData.isHidden),
      hideLevel: quizRecord.hideLevel || existingData.hideLevel || 'standard',
      allowTakeWhenHidden: quizRecord.allowTakeWhenHidden !== undefined ? Boolean(quizRecord.allowTakeWhenHidden) : Boolean(existingData.allowTakeWhenHidden),
      allowReview: quizRecord.allowReview !== undefined ? quizRecord.allowReview : (existingData.allowReview ?? true),
      allowAiSupport:
        (quizRecord.allowedModes || quizRecord.examStructure?.allowedModes || quizRecord.quizData?.allowedModes) === 'exam'
          ? false
          : quizRecord.allowAiSupport !== undefined
          ? Boolean(quizRecord.allowAiSupport)
          : (existingData.allowAiSupport ?? true),
      attachedDocument: safeAttachedDoc,
      examDisplayMode: quizRecord.examDisplayMode || existingData.examDisplayMode || (safeAttachedDoc ? 'both' : 'interactive_only'),
      examVariants: Array.isArray(quizRecord.examVariants) ? quizRecord.examVariants : (existingData.examVariants || []),
      variantShuffleMode: quizRecord.variantShuffleMode || existingData.variantShuffleMode || 'fixed_variants',
      linkedLessonId: quizRecord.linkedLessonId || existingData.linkedLessonId || null,
      linkedLessonTitle: quizRecord.linkedLessonTitle || existingData.linkedLessonTitle || null,
      proctoring: quizRecord.proctoring || existingData.proctoring || null,
      passages: quizRecord.passages || [],
      collaborators: quizRecord.collaborators || [],
      viewers: quizRecord.viewers || [],
      commenters: quizRecord.commenters || [],
      comments: quizRecord.comments || [],
    },
    createdAt: existingData.createdAt || quizRecord.createdAt || serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const cleanPayload = sanitizeForFirestore(docPayload);
  await setDoc(docRef, cleanPayload, { merge: true });
}

/**
 * Gắn hoặc hủy thẻ Nổi bật (Hot) - Chỉ dành cho Owner/Admin
 */
export async function toggleQuizHot(quizId: string, currentVal: boolean): Promise<boolean> {
  const { db } = await getFirebaseInstance();
  if (!db) throw new Error('Firestore chưa sẵn sàng.');

  const { doc, updateDoc, serverTimestamp } = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );

  const newVal = !currentVal;
  await updateDoc(doc(db, 'quizzes', quizId.toUpperCase()), {
    isHot: newVal,
    updatedAt: serverTimestamp(),
  });
  return newVal;
}

/**
 * Bật hoặc tắt trạng thái tạm ẩn đề thi (Ẩn đề)
 * Quản trị viên hoặc Giáo viên sở hữu đề đều có quyền thực hiện
 */
export async function toggleQuizHidden(
  quizId: string,
  currentVal: boolean,
  hideLevel: 'standard' | 'strict' = 'standard',
  allowTakeWhenHidden: boolean = false,
  targetVal?: boolean
): Promise<boolean> {
  const { db } = await getFirebaseInstance();
  if (!db) throw new Error('Firestore chưa sẵn sàng.');

  const { doc, updateDoc, serverTimestamp } = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );

  const newVal = targetVal !== undefined ? targetVal : !currentVal;
  const updates: any = {
    isHidden: newVal,
    hideLevel: newVal ? hideLevel : 'standard',
    allowTakeWhenHidden: newVal ? Boolean(allowTakeWhenHidden) : false,
    'quizData.isHidden': newVal,
    'quizData.hideLevel': newVal ? hideLevel : 'standard',
    'quizData.allowTakeWhenHidden': newVal ? Boolean(allowTakeWhenHidden) : false,
    updatedAt: serverTimestamp(),
  };
  await updateDoc(doc(db, 'quizzes', quizId.toUpperCase()), updates);
  return newVal;
}

/**
 * Gắn hoặc hủy thẻ Đã kiểm duyệt (Verified) - Chỉ dành cho Owner/Admin
 */
export async function toggleQuizVerified(
  quizId: string,
  currentVal: boolean,
  adminNdid: string
): Promise<boolean> {
  const { db } = await getFirebaseInstance();
  if (!db) throw new Error('Firestore chưa sẵn sàng.');

  const { doc, updateDoc, serverTimestamp } = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );

  const newVal = !currentVal;
  await updateDoc(doc(db, 'quizzes', quizId.toUpperCase()), {
    isVerified: newVal,
    verifiedAt: newVal ? serverTimestamp() : null,
    verifiedBy: newVal ? adminNdid : null,
    updatedAt: serverTimestamp(),
  });
  return newVal;
}

/**
 * Xóa đề thi khỏi Firestore
 */
export async function deleteQuizFromFirestore(id: string): Promise<void> {
  const signedInUser = await ensureAuthReady();
  const { db } = await getFirebaseInstance();
  if (!db) throw new Error('Firestore chưa sẵn sàng.');

  const { doc, getDoc, deleteDoc } = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );

  const uppercaseId = id.toUpperCase();
  let snap = await getDoc(doc(db, 'quizzes', uppercaseId));
  if (!snap.exists()) {
    snap = await getDoc(doc(db, 'quizzes', id));
  }
  if (!snap.exists()) {
    snap = await getDoc(doc(db, 'quizzes', id.toLowerCase()));
  }

  if (snap.exists() && snap.data()?.eduspaceV3) {
    try {
      if (signedInUser) {
        const apiBase = 'https://nd-puce.vercel.app';
        await fetch(
          `${apiBase}/api/v3/admin/quizzes/${encodeURIComponent(snap.id)}`,
          {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${await signedInUser.getIdToken()}` },
          }
        );
      }
    } catch (v3Err) {
      console.warn('[FirebaseService] V3 delete warning, proceeding with Firestore doc deletion:', v3Err);
    }
  }

  if (snap.exists()) {
    await deleteDoc(doc(db, 'quizzes', snap.id));
  }

  // Xóa doc legacy trong eduspace_lessons nếu có
  try {
    await deleteDoc(doc(db, 'eduspace_lessons', id.toLowerCase()));
  } catch (_) {}
}

/**
 * Tải chi tiết một đề thi theo ID
 */
export async function fetchQuizById(id: string): Promise<QuizRecord | null> {
  const { db } = await getFirebaseInstance();
  if (!db) return null;

  const { doc, getDoc } = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );

  let snap = await getDoc(doc(db, 'quizzes', id.toUpperCase()));
  if (!snap.exists()) {
    snap = await getDoc(doc(db, 'quizzes', id));
  }
  if (!snap.exists()) {
    snap = await getDoc(doc(db, 'quizzes', id.toLowerCase()));
  }

  if (!snap.exists()) return null;

  const data = snap.data() || {};
  const qData = data.quizData || {};

  const resolvedAttachedDoc = data.attachedDocument || qData.attachedDocument || null;
  // Khôi phục nội dung tệp Data URL:
  // Ưu tiên 1: Tải trực tiếp từ Đám mây Firestore Distributed Chunks (hoạt động trên mọi máy)
  if (resolvedAttachedDoc) {
    const rawUrl = resolvedAttachedDoc.fileUrl || '';
    const chunkCount = resolvedAttachedDoc.chunkCount || (resolvedAttachedDoc as any).chunkCount;
    if (rawUrl.startsWith('cloud_chunk:') || (chunkCount && chunkCount > 0 && rawUrl.includes('attachedDocument'))) {
      try {
        const fullDataUrl = await downloadFileFromCloudChunks('quizzes', snap.id.toUpperCase(), chunkCount || 1);
        if (fullDataUrl) {
          resolvedAttachedDoc.fileUrl = fullDataUrl;
        }
      } catch (cloudErr) {
        console.warn('[FirebaseService] Lỗi nạp tệp từ Cloud Chunks:', cloudErr);
      }
    } else if (resolvedAttachedDoc.fileUrl === 'idb:attachedDocument') {
      try {
        const cached = await getBlobFromStore(`exam_${snap.id.toLowerCase()}`);
        if (cached?.dataUrl) {
          resolvedAttachedDoc.fileUrl = cached.dataUrl;
        }
      } catch (_) {}
    }
  }

  return {
    id: snap.id,
    ...data,
    attachedDocument: resolvedAttachedDoc,
    examDisplayMode: data.examDisplayMode || qData.examDisplayMode || (resolvedAttachedDoc ? 'both' : 'interactive_only'),
    examVariants: Array.isArray(data.examVariants) ? data.examVariants : Array.isArray(qData.examVariants) ? qData.examVariants : [],
    variantShuffleMode: data.variantShuffleMode || qData.variantShuffleMode || 'fixed_variants',
    linkedLessonId: data.linkedLessonId || qData.linkedLessonId || '',
    linkedLessonTitle: data.linkedLessonTitle || qData.linkedLessonTitle || '',
    proctoring: data.proctoring || qData.proctoring || null,
  } as QuizRecord;
}

/**
 * Cập nhật khóa cá nhân Gemini API Key vào tài khoản người dùng
 */
export async function saveUserGeminiKey(userOrId: string | { uid?: string; codeId?: string }, key: string): Promise<void> {
  const cleanKey = key.trim();

  // Luôn lưu vào LocalStorage để client sử dụng tức thì ngay cả khi offline hoặc doc Firestore chưa kịp sync
  try {
    localStorage.setItem('custom_gemini_key', cleanKey);
    const rawUser = localStorage.getItem('nd_user');
    if (rawUser) {
      const u = JSON.parse(rawUser);
      u.customGeminiKey = cleanKey;
      localStorage.setItem('nd_user', JSON.stringify(u));
    }
  } catch (_) {}

  // Lưu lên Firestore
  try {
    const { db } = await getFirebaseInstance();
    if (!db) return;

    const { doc, setDoc } = await import(
      'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
    );

    let docId = '';
    if (typeof userOrId === 'object' && userOrId !== null) {
      docId = userOrId.codeId || userOrId.uid || '';
    } else if (typeof userOrId === 'string') {
      docId = userOrId.trim();
    }

    if (!docId) {
      try {
        const rawUser = localStorage.getItem('nd_user');
        if (rawUser) {
          const u = JSON.parse(rawUser);
          docId = u.codeId || u.uid || '';
        }
      } catch (_) {}
    }

    if (docId) {
      await setDoc(doc(db, 'users', docId), {
        customGeminiKey: cleanKey,
      }, { merge: true });
    }
  } catch (err) {
    console.warn('[saveUserGeminiKey] Không thể ghi lên Firestore, đã lưu tại LocalStorage:', err);
  }
}

/**
 * Chuyển các đề thi V3 cũ vào kho dùng chung
 */
export async function migrateOldV3Exams(): Promise<{
  scanned: number;
  migrated: number;
  conflicts: number;
  failed: number;
}> {
  const { auth } = await getFirebaseInstance();
  const signedInUser = auth?.currentUser;
  if (!signedInUser) {
    throw new Error('Vui lòng đăng nhập tài khoản quản trị.');
  }

  const idToken = await signedInUser.getIdToken();
  const apiBase = 'https://nd-puce.vercel.app';
  const report = { scanned: 0, migrated: 0, conflicts: 0, failed: 0 };
  let cursor = null;
  let hasMore = true;

  while (hasMore) {
    const response = await fetch(`${apiBase}/api/v3/admin/migrate-shared-quizzes`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ cursor, pageSize: 5 }),
    });

    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.error?.message || 'Không thể chuyển dữ liệu.');
    }

    report.scanned += result.report.scanned || 0;
    report.migrated += result.report.migrated || 0;
    report.conflicts += result.report.conflicts?.length || 0;
    report.failed += result.report.failed?.length || 0;
    cursor = result.report.nextCursor;
    hasMore = result.report.hasMore;
  }

  return report;
}

/**
 * Thêm nhận xét / góp ý cho đề thi
 */
export async function addQuizComment(quizId: string, comment: import('../types').ExamComment): Promise<void> {
  const { db } = await getFirebaseInstance();
  if (!db) throw new Error('Firestore chưa sẵn sàng.');

  const { doc, getDoc, updateDoc } = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );

  const targetDoc = doc(db, 'quizzes', quizId.toUpperCase());
  const snap = await getDoc(targetDoc);
  if (!snap.exists()) throw new Error('Không tìm thấy đề thi.');

  const existingComments = snap.data().comments || [];
  const updatedComments = [...existingComments, comment];

  await updateDoc(targetDoc, {
    comments: updatedComments,
    'quizData.comments': updatedComments,
  });
}

/**
 * Lưu câu hỏi vào Ngân hàng câu hỏi dùng chung
 */
export async function saveQuestionToBank(
  item: Omit<import('../types').QuestionBankItem, 'id' | 'createdAt'>
): Promise<string> {
  const { db, auth } = await getFirebaseInstance();
  if (!db) throw new Error('Firestore chưa sẵn sàng.');

  const { collection, addDoc, serverTimestamp } = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );

  const rawQuestion = item?.question || ({} as any);
  const normalizedQuestion = {
    ...rawQuestion,
    explanation: rawQuestion.explanation ?? '',
  };

  const cleanPayload = sanitizeForFirestore({
    ...item,
    ownerUid: item.ownerUid || auth?.currentUser?.uid || '',
    ownerCodeId: item.ownerCodeId || item.creatorNdid || '',
    creatorNdid: item.creatorNdid || item.ownerCodeId || '',
    question: normalizedQuestion,
  });

  const docRef = await addDoc(collection(db, 'question_bank'), {
    ...cleanPayload,
    createdAt: serverTimestamp(),
  });
  return docRef.id;
}

/**
 * Tải danh sách câu hỏi từ Ngân hàng câu hỏi
 */
export async function fetchQuestionBank(
  subject?: string,
  grade?: string,
  ownerFilter?: { uid?: string; codeId?: string; ndid?: string }
): Promise<import('../types').QuestionBankItem[]> {
  const { db } = await getFirebaseInstance();
  if (!db) return [];

  const { collection, getDocs, query, orderBy, limit } = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );

  try {
    const q = query(collection(db, 'question_bank'), orderBy('createdAt', 'desc'), limit(200));
    const snapshot = await getDocs(q);
    const results: import('../types').QuestionBankItem[] = [];

    const hasOwnerFilter = Boolean(
      ownerFilter && (ownerFilter.uid || ownerFilter.codeId || ownerFilter.ndid)
    );
    const targetUid = String(ownerFilter?.uid || '').trim();
    const targetCodeId = String(ownerFilter?.codeId || '').trim().toLowerCase();
    const targetNdid = String(ownerFilter?.ndid || '').trim().toLowerCase();

    snapshot.forEach((docSnap: any) => {
      const data = docSnap.data();
      if (hasOwnerFilter) {
        const docUid = String(data.ownerUid || '').trim();
        const docCodeId = String(data.ownerCodeId || '').trim().toLowerCase();
        const docNdid = String(data.creatorNdid || '').trim().toLowerCase();
        const matchesUid = Boolean(targetUid && docUid && docUid === targetUid);
        const matchesCode = Boolean(targetCodeId && (docCodeId === targetCodeId || docNdid === targetCodeId));
        const matchesNdid = Boolean(targetNdid && (docNdid === targetNdid || docCodeId === targetNdid));
        if (!matchesUid && !matchesCode && !matchesNdid) return;
      }
      if (subject && data.subject && data.subject !== subject) return;
      if (grade && data.grade && data.grade !== grade) return;
      results.push({
        id: docSnap.id,
        ...data,
      });
    });

    return results;
  } catch (err: any) {
    console.warn('Lỗi đọc ngân hàng câu hỏi:', err);
    return [];
  }
}

/**
 * Đếm số lần học sinh đã làm đề thi
 */
export async function getStudentAttemptCount(examId: string, studentNdid: string): Promise<number> {
  const { db } = await getFirebaseInstance();
  if (!db || !examId || !studentNdid) return 0;

  const { collection, getDocs, query, where } = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );

  try {
    const q = query(
      collection(db, 'edu_submissions'),
      where('examId', '==', examId.toUpperCase()),
      where('studentNdid', '==', studentNdid)
    );
    const snap = await getDocs(q);
    return snap.size;
  } catch (err) {
    console.warn('Lỗi đếm số lượt thi:', err);
    return 0;
  }
}

/**
 * Lưu bài làm của học sinh (gồm điểm, câu trả lời, nhật ký giám sát)
 */
export async function submitStudentExam(data: Omit<import('../types').StudentSubmissionRecord, 'id' | 'submittedAt'>): Promise<string> {
  const { db } = await getFirebaseInstance();
  if (!db) throw new Error('Cơ sở dữ liệu chưa sẵn sàng');

  const { collection, addDoc, serverTimestamp } = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );

  const nowDt = formatExamDateTimeParts(Date.now());
  const cleanData = sanitizeForFirestore({
    ...data,
    examDate: data.examDate || nowDt.examDate,
    submittedAtText: data.submittedAtText || nowDt.examDateTime,
  });
  const docRef = await addDoc(collection(db, 'edu_submissions'), {
    ...cleanData,
    examId: data.examId.toUpperCase(),
    submittedAt: serverTimestamp(),
  });
  return docRef.id;
}

/**
 * Ghi log thao tác thời gian thực của học sinh đang làm bài vào Firestore.
 * Collection: edu_exam_sessions/{sessionId}/logs/{autoId}
 *
 * Thiết kế: mỗi phiên thi có một document gốc (edu_exam_sessions/{sessionId})
 * chứa snapshot trạng thái hiện tại, và subcollection `logs` chứa từng sự kiện.
 *
 * @param sessionId  - ID phiên thi (tạo một lần khi bắt đầu, dùng lại cho cả phiên)
 * @param examId     - Mã đề thi
 * @param studentNdid - NDID học sinh
 * @param event      - Loại sự kiện: 'start' | 'answer' | 'flag' | 'navigate' | 'submit' | 'proctoring'
 * @param detail     - Chi tiết sự kiện tùy theo loại
 */
export async function logExamActionRealtime(
  sessionId: string,
  examId: string,
  studentNdid: string,
  event: 'start' | 'answer' | 'flag' | 'navigate' | 'submit' | 'proctoring' | 'timeout',
  detail: Record<string, any>
): Promise<void> {
  if (!sessionId || !examId) return;

  try {
    const { db } = await getFirebaseInstance();
    if (!db) return;

    const { doc, collection, setDoc, addDoc, serverTimestamp } = await import(
      'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
    );

    const sessionRef = doc(db, 'edu_exam_sessions', sessionId);
    const logRef = collection(db, 'edu_exam_sessions', sessionId, 'logs');

    // Cập nhật snapshot trạng thái phiên (merge để không ghi đè toàn bộ)
    await setDoc(
      sessionRef,
      {
        examId: examId.toUpperCase(),
        studentNdid,
        lastEvent: event,
        lastUpdatedAt: serverTimestamp(),
        ...(event === 'start' ? { startedAt: serverTimestamp(), status: 'in_progress' } : {}),
        ...(event === 'submit' || event === 'timeout' ? { status: 'submitted', endedAt: serverTimestamp() } : {}),
      },
      { merge: true }
    );

    // Thêm sự kiện vào subcollection logs
    await addDoc(logRef, {
      event,
      ts: serverTimestamp(),
      ...detail,
    });
  } catch (_) {
    // Lỗi ghi log không ảnh hưởng quá trình làm bài
  }
}

/**
 * Tạo ID chuẩn hóa lưu tiến trình thi theo Đề thi + Học sinh (NDID)
 */
function getProgressDocId(examId: string, studentNdid: string): string {
  const cleanId = (examId || 'unknown').trim().toUpperCase();
  const cleanNdid = (studentNdid || 'anonymous').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${cleanId}__${cleanNdid}`;
}

/**
 * Đồng bộ trạng thái và toàn bộ thao tác trong quá trình làm bài của học sinh về Firestore & LocalStorage
 */
export async function saveUserExamSessionProgress(
  examId: string,
  studentNdid: string,
  sessionData: {
    examSessionId: string;
    answers: any;
    secondsRemaining: number;
    timeSpentSecs: number;
    currentIndex: number;
    flagged: boolean[];
    activeQuestions?: any[];
    testSamplingMode: string;
    runnerMode: string;
    logs: any[];
    isSubmitted?: boolean;
    score10?: number;
    examDate?: string;
    startedAtMs?: number;
    startedAtText?: string;
    clientIp?: string;
    ipLocation?: string;
    ipIsp?: string;
    ipTimezone?: string;
    browserTimezone?: string;
    timezoneMismatch?: boolean;
    deviceSummary?: string;
    ipHistory?: any[];
  }
): Promise<void> {
  if (!examId || !studentNdid) return;

  const docId = getProgressDocId(examId, studentNdid);
  const now = Date.now();
  const nowDt = formatExamDateTimeParts(now);

  // 1. Sao lưu tức thời vào LocalStorage
  try {
    const localKey = `edu_exam_progress_${docId}`;
    localStorage.setItem(
      localKey,
      JSON.stringify({
        ...sessionData,
        examId: examId.toUpperCase(),
        studentNdid,
        examDate: sessionData.examDate || nowDt.examDate,
        lastHeartbeatAtText: nowDt.examDateTime,
        savedAt: now,
      })
    );
  } catch (_) {}

  // 2. Đồng bộ lên Firestore
  try {
    const { db } = await getFirebaseInstance();
    if (!db) return;

    const { doc, setDoc, serverTimestamp } = await import(
      'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
    );

    const progressRef = doc(db, 'edu_exam_progress', docId);
    const payload: Record<string, any> = {
      examId: examId.toUpperCase(),
      studentNdid,
      examSessionId: sessionData.examSessionId,
      answers: sanitizeForFirestore(sessionData.answers ?? []),
      secondsRemaining: sessionData.secondsRemaining,
      timeSpentSecs: sessionData.timeSpentSecs,
      currentIndex: sessionData.currentIndex,
      flagged: sanitizeForFirestore(sessionData.flagged ?? []),
      testSamplingMode: sessionData.testSamplingMode,
      runnerMode: sessionData.runnerMode,
      activeQuestions: sanitizeForFirestore((sessionData.activeQuestions || []).slice(0, 100)), // giới hạn dung lượng
      logs: sanitizeForFirestore((sessionData.logs || []).slice(-150)), // giữ 150 sự kiện gần nhất
      isSubmitted: Boolean(sessionData.isSubmitted),
      sessionStatus: sessionData.isSubmitted ? 'submitted' : 'in_progress',
      lastHeartbeatAt: serverTimestamp(),
      lastHeartbeatAtText: nowDt.examDateTime,
      examDate: sessionData.examDate || nowDt.examDate,
      score10: sessionData.score10 ?? null,
      updatedAt: serverTimestamp(),
    };

    if (sessionData.startedAtMs) payload.startedAtMs = sessionData.startedAtMs;
    if (sessionData.startedAtText) payload.startedAtText = sessionData.startedAtText;
    if (sessionData.clientIp) payload.clientIp = sessionData.clientIp;
    if (sessionData.ipLocation) payload.ipLocation = sessionData.ipLocation;
    if (sessionData.ipIsp) payload.ipIsp = sessionData.ipIsp;
    if (sessionData.ipTimezone) payload.ipTimezone = sessionData.ipTimezone;
    if (sessionData.browserTimezone) payload.browserTimezone = sessionData.browserTimezone;
    if (sessionData.timezoneMismatch !== undefined) payload.timezoneMismatch = sessionData.timezoneMismatch;
    if (sessionData.deviceSummary) payload.deviceSummary = sessionData.deviceSummary;
    if (Array.isArray(sessionData.ipHistory) && sessionData.ipHistory.length > 0) {
      payload.ipHistory = sanitizeForFirestore(sessionData.ipHistory.slice(-10));
    }

    await setDoc(progressRef, payload, { merge: true });
  } catch (err) {
    console.warn('Lỗi đồng bộ tiến trình làm bài lên đám mây:', err);
  }
}

/**
 * Tải quá trình làm bài dở dang của học sinh theo Đề thi + Người dùng
 */
export async function loadUserExamSessionProgress(
  examId: string,
  studentNdid: string
): Promise<any | null> {
  if (!examId || !studentNdid) return null;

  const docId = getProgressDocId(examId, studentNdid);

  // Thử tải từ Firestore trước
  try {
    const { db } = await getFirebaseInstance();
    if (db) {
      const { doc, getDoc } = await import(
        'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
      );
      const snap = await getDoc(doc(db, 'edu_exam_progress', docId));
      if (snap.exists()) {
        const data = snap.data();
        if (data && !data.isSubmitted && data.secondsRemaining > 0) {
          return data;
        }
      }
    }
  } catch (_) {}

  // Fallback từ LocalStorage
  try {
    const localKey = `edu_exam_progress_${docId}`;
    const raw = localStorage.getItem(localKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && !parsed.isSubmitted && parsed.secondsRemaining > 0) {
        return parsed;
      }
    }
  } catch (_) {}

  return null;
}

/**
 * Xóa bản nháp quá trình làm bài sau khi nộp bài thành công
 */
export async function clearUserExamSessionProgress(
  examId: string,
  studentNdid: string
): Promise<void> {
  if (!examId || !studentNdid) return;
  const docId = getProgressDocId(examId, studentNdid);

  try {
    localStorage.removeItem(`edu_exam_progress_${docId}`);
  } catch (_) {}

  try {
    const { db } = await getFirebaseInstance();
    if (!db) return;
    const { doc, updateDoc, serverTimestamp } = await import(
      'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
    );
    await updateDoc(doc(db, 'edu_exam_progress', docId), {
      isSubmitted: true,
      sessionStatus: 'submitted',
      submittedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (_) {}
}

/**
 * Lưu metadata đoạn video giám sát đã tải thẳng lên máy chủ (Firebase Storage)
 * giúp giáo viên phát lại trực tiếp mà không giữ tệp trên máy học sinh.
 */
export async function appendUploadedMediaSegment(
  examId: string,
  studentNdid: string,
  segment: import('../types').ProctoringMediaSegment
): Promise<void> {
  if (!examId || !studentNdid || !segment?.url) return;
  const docId = getProgressDocId(examId, studentNdid);

  try {
    const { db } = await getFirebaseInstance();
    if (!db) return;

    const { doc, setDoc, arrayUnion, serverTimestamp } = await import(
      'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
    );

    const cleanSegment = sanitizeForFirestore(segment);
    await setDoc(
      doc(db, 'edu_exam_progress', docId),
      {
        examId: examId.toUpperCase(),
        studentNdid,
        mediaSegments: arrayUnion(cleanSegment),
        lastMediaUploadedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (_) {}
}

/**
 * Lấy danh sách đoạn video giám sát trên server của một thí sinh trong phiên thi
 */
export async function fetchProgressMediaSegments(
  examId: string,
  studentNdid: string
): Promise<import('../types').ProctoringMediaSegment[]> {
  if (!examId || !studentNdid) return [];
  const docId = getProgressDocId(examId, studentNdid);

  try {
    const { db } = await getFirebaseInstance();
    if (!db) return [];

    const { doc, getDoc } = await import(
      'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
    );

    const snap = await getDoc(doc(db, 'edu_exam_progress', docId));
    if (!snap.exists()) return [];
    const segs = snap.data()?.mediaSegments;
    return Array.isArray(segs) ? segs : [];
  } catch {
    return [];
  }
}

/**
 * Ghi nhận trạng thái đình chỉ thi / cấm thi lên Firestore để chống tải lại trang (F5) làm tiếp
 */
export async function recordExamBanStatus(
  examId: string,
  studentNdid: string,
  banDurationMin: number | undefined,
  reason: string
): Promise<void> {
  if (!examId || !studentNdid) return;
  const docId = getProgressDocId(examId, studentNdid);
  const bannedUntilMs =
    banDurationMin && banDurationMin > 0
      ? Date.now() + banDurationMin * 60 * 1000
      : 0; // 0 = vĩnh viễn

  try {
    const { db } = await getFirebaseInstance();
    if (!db) return;

    const { doc, setDoc, serverTimestamp } = await import(
      'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
    );

    await setDoc(
      doc(db, 'edu_exam_progress', docId),
      {
        examId: examId.toUpperCase(),
        studentNdid,
        isBanned: true,
        bannedUntilMs,
        banReason: reason,
        sessionStatus: 'banned',
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (_) {}
}

/**
 * Kiểm tra thí sinh có đang bị cấm thi ở đề thi này hay không
 */
export async function checkExamBanStatus(
  examId: string,
  studentNdid: string
): Promise<{ isBanned: boolean; reason?: string; bannedUntilMs?: number }> {
  if (!examId || !studentNdid) return { isBanned: false };
  const docId = getProgressDocId(examId, studentNdid);

  try {
    const { db } = await getFirebaseInstance();
    if (!db) return { isBanned: false };

    const { doc, getDoc } = await import(
      'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
    );

    const snap = await getDoc(doc(db, 'edu_exam_progress', docId));
    if (!snap.exists()) return { isBanned: false };
    const data = snap.data();
    if (!data?.isBanned) return { isBanned: false };

    const until = Number(data.bannedUntilMs || 0);
    if (until > 0 && Date.now() > until) {
      return { isBanned: false };
    }
    return {
      isBanned: true,
      reason: data.banReason || 'Tài khoản đang bị đình chỉ thi do vi phạm quy chế.',
      bannedUntilMs: until,
    };
  } catch {
    return { isBanned: false };
  }
}

/**
 * Giáo viên gửi lệnh điều khiển từ xa tới thí sinh đang thi (Nhắc nhở / Thu bài / Đình chỉ / Mở khóa)
 */
export async function sendTeacherProctoringCommand(
  examId: string,
  studentNdid: string,
  command: Omit<import('../types').TeacherProctoringCommand, 'id' | 'issuedAt'>
): Promise<void> {
  if (!examId || !studentNdid) return;
  const docId = getProgressDocId(examId, studentNdid);
  const fullCmd: import('../types').TeacherProctoringCommand = {
    ...command,
    id: `cmd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    issuedAt: Date.now(),
  };

  const { db } = await getFirebaseInstance();
  if (!db) throw new Error('Không thể kết nối cơ sở dữ liệu.');

  const { doc, setDoc, serverTimestamp } = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );

  const patch: Record<string, any> = {
    examId: examId.toUpperCase(),
    studentNdid,
    teacherCommand: sanitizeForFirestore(fullCmd),
    updatedAt: serverTimestamp(),
  };

  if (command.action === 'unban') {
    patch.isBanned = false;
    patch.bannedUntilMs = null;
    patch.banReason = null;
    patch.sessionStatus = 'in_progress';
  } else if (command.action === 'ban') {
    const mins = command.banDurationMin;
    patch.isBanned = true;
    patch.bannedUntilMs = mins && mins > 0 ? Date.now() + mins * 60 * 1000 : 0;
    patch.banReason = command.message || 'Giáo viên đã đình chỉ phiên làm bài.';
    patch.sessionStatus = 'banned';
  }

  await setDoc(doc(db, 'edu_exam_progress', docId), patch, { merge: true });
}

export const DEFAULT_PROCTORING_SYSTEM_FLAGS: import('../types').ProctoringSystemFlags = {
  enableVideoUpload: true,
  enableLiveCameraFeed: true,
  enableLiveAnswersSync: true,
  enableEyeGazeAnalysis: true,
  enableAudioAnalysis: true,
  enableRealtimeLogs: true,
};

/**
 * Lắng nghe cấu hình bật/tắt tính năng giám sát toàn hệ thống từ Owner (/admin/owner -> system_config/proctoring_flags)
 */
export async function subscribeProctoringSystemFlags(
  onFlags: (flags: import('../types').ProctoringSystemFlags) => void
): Promise<() => void> {
  try {
    const { db } = await getFirebaseInstance();
    if (!db) {
      onFlags(DEFAULT_PROCTORING_SYSTEM_FLAGS);
      return () => {};
    }

    const { doc, onSnapshot } = await import(
      'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
    );

    const unsub = onSnapshot(
      doc(db, 'system_config', 'proctoring_flags'),
      (snap: any) => {
        if (!snap.exists()) {
          onFlags(DEFAULT_PROCTORING_SYSTEM_FLAGS);
          return;
        }
        const data = snap.data() || {};
        onFlags({
          enableVideoUpload: data.enableVideoUpload !== false,
          enableLiveCameraFeed: data.enableLiveCameraFeed !== false,
          enableLiveAnswersSync: data.enableLiveAnswersSync !== false,
          enableEyeGazeAnalysis: data.enableEyeGazeAnalysis !== false,
          enableAudioAnalysis: data.enableAudioAnalysis !== false,
          enableRealtimeLogs: data.enableRealtimeLogs !== false,
          updatedAt: data.updatedAt,
          updatedBy: data.updatedBy,
        });
      },
      () => {
        onFlags(DEFAULT_PROCTORING_SYSTEM_FLAGS);
      }
    );
    return unsub;
  } catch {
    onFlags(DEFAULT_PROCTORING_SYSTEM_FLAGS);
    return () => {};
  }
}

/**
 * Owner lưu cấu hình bật/tắt tính năng giám sát để kiểm soát hạn mức
 */
export async function saveProctoringSystemFlags(
  flags: import('../types').ProctoringSystemFlags,
  updatedBy = 'Owner'
): Promise<void> {
  const { db } = await getFirebaseInstance();
  if (!db) throw new Error('Không thể kết nối cơ sở dữ liệu.');

  const { doc, setDoc, serverTimestamp } = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );

  await setDoc(
    doc(db, 'system_config', 'proctoring_flags'),
    {
      ...sanitizeForFirestore(flags),
      updatedBy,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

/**
 * Giáo viên đánh dấu đang mở xem trực tiếp thí sinh để thí sinh chỉ truyền khung hình camera khi có người xem
 */
export async function setTeacherWatchingSession(
  examId: string,
  studentNdid: string
): Promise<void> {
  if (!examId || !studentNdid) return;
  const docId = getProgressDocId(examId, studentNdid);
  try {
    const { db } = await getFirebaseInstance();
    if (!db) return;
    const { doc, setDoc } = await import(
      'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
    );
    await setDoc(
      doc(db, 'edu_exam_progress', docId),
      { watchingByTeacherAt: Date.now() },
      { merge: true }
    );
  } catch {}
}

/**
 * Thí sinh đẩy 1 khung hình camera siêu nhẹ (~6KB WebP) khi giáo viên đang theo dõi trực tiếp
 */
export async function updateLivePreviewFrame(
  examId: string,
  studentNdid: string,
  frameDataUrl: string
): Promise<void> {
  if (!examId || !studentNdid || !frameDataUrl) return;
  const docId = getProgressDocId(examId, studentNdid);
  try {
    const { db } = await getFirebaseInstance();
    if (!db) return;
    const { doc, setDoc } = await import(
      'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
    );
    await setDoc(
      doc(db, 'edu_exam_progress', docId),
      {
        livePreviewFrame: frameDataUrl,
        livePreviewUpdatedAt: Date.now(),
      },
      { merge: true }
    );
  } catch {}
}

/**
 * Ghi nhận lỗi tải video lên server để hiển thị rõ trên trang giám sát giáo viên
 */
export async function recordProctoringMediaError(
  examId: string,
  studentNdid: string,
  errorMsg: string
): Promise<void> {
  if (!examId || !studentNdid || !errorMsg) return;
  const docId = getProgressDocId(examId, studentNdid);
  try {
    const { db } = await getFirebaseInstance();
    if (!db) return;
    const { doc, setDoc } = await import(
      'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
    );
    await setDoc(
      doc(db, 'edu_exam_progress', docId),
      {
        lastMediaError: errorMsg,
        lastMediaErrorAt: Date.now(),
      },
      { merge: true }
    );
  } catch {}
}

/**
 * Thí sinh lắng nghe lệnh giám sát từ giáo viên theo thời gian thực
 */
export async function subscribeToStudentProctoringCommand(
  examId: string,
  studentNdid: string,
  onCommand: (cmd: import('../types').TeacherProctoringCommand) => void,
  onWatchingTick?: (watchingAtMs: number) => void
): Promise<() => void> {
  if (!examId || !studentNdid) return () => {};
  const docId = getProgressDocId(examId, studentNdid);

  try {
    const { db } = await getFirebaseInstance();
    if (!db) return () => {};

    const { doc, onSnapshot } = await import(
      'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
    );

    let lastCmdId = '';
    const unsub = onSnapshot(
      doc(db, 'edu_exam_progress', docId),
      (snap: any) => {
        if (!snap.exists()) return;
        const data = snap.data() || {};
        if (onWatchingTick && typeof data.watchingByTeacherAt === 'number') {
          onWatchingTick(data.watchingByTeacherAt);
        }
        const cmd = data.teacherCommand;
        if (cmd?.id && cmd.id !== lastCmdId) {
          lastCmdId = cmd.id;
          // Chỉ xử lý lệnh phát trong vòng 10 phút gần nhất
          if (!cmd.issuedAt || Date.now() - cmd.issuedAt < 10 * 60 * 1000) {
            onCommand(cmd);
          }
        }
      },
      () => {}
    );
    return unsub;
  } catch {
    return () => {};
  }
}

/**
 * Lắng nghe tiến trình và nhật ký giám sát thí sinh theo thời gian thực (Realtime Proctoring)
 * Dành cho hệ thống giáo viên theo dõi trực tiếp các thí sinh đang thi
 */
export async function subscribeLiveExamProgress(
  examId: string,
  callback: (students: any[]) => void
): Promise<() => void> {
  if (!examId) return () => {};

  try {
    const { db } = await getFirebaseInstance();
    if (!db) return () => {};

    const { collection, query, where, onSnapshot } = await import(
      'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
    );

    const q = query(
      collection(db, 'edu_exam_progress'),
      where('examId', '==', examId.toUpperCase())
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot: any) => {
        const list: any[] = [];
        snapshot.forEach((docSnap: any) => {
          list.push({ id: docSnap.id, ...docSnap.data() });
        });
        callback(list);
      },
      (err: any) => {
        console.warn('Lỗi kết nối realtime giám sát thi:', err);
      }
    );

    return unsubscribe;
  } catch (err) {
    console.warn('Không thể thiết lập lắng nghe realtime:', err);
    return () => {};
  }
}

/**
 * Ghi nhận sự kiện vi phạm hoặc log giám sát ngay lập tức lên Realtime Cloud
 */
export async function appendRealtimeProctoringLog(
  examId: string,
  studentNdid: string,
  logItem: {
    timestamp: string;
    type: string;
    detail: string;
    severity: 'low' | 'medium' | 'high';
    aiAnalysis?: any;
  }
): Promise<void> {
  if (!examId || !studentNdid) return;
  const docId = getProgressDocId(examId, studentNdid);

  try {
    const { db } = await getFirebaseInstance();
    if (!db) return;

    const { doc, setDoc, arrayUnion, serverTimestamp } = await import(
      'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
    );

    const cleanLog = sanitizeForFirestore(logItem);
    const progressRef = doc(db, 'edu_exam_progress', docId);
    await setDoc(
      progressRef,
      {
        examId: examId.toUpperCase(),
        studentNdid,
        logs: arrayUnion(cleanLog),
        lastViolationAt: serverTimestamp(),
        lastViolationDetail: cleanLog.detail || '',
        lastViolationSeverity: cleanLog.severity || 'low',
        lastViolationType: cleanLog.type || 'INFO',
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (_) {}
}

/**
 * Trợ lý Giáo viên: Tính toán tỉ lệ nghi vấn gian lận dựa trên nhật ký thao tác và hành vi làm bài
 */
export function computeCheatSuspicionAnalysis(
  proctoringLogs: any[] = [],
  timeSpentSecs: number = 0,
  score10: number = 0,
  totalQuestions: number = 20
): {
  suspicionRate: number;
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  reasons: string[];
  recommendation: string;
  tabSwitchCount: number;
  fullscreenExitCount: number;
  pasteCount: number;
  copyCount: number;
} {
  let score = 0;
  const reasons: string[] = [];

  // 1. Đếm các sự kiện vi phạm
  const tabSwitches = proctoringLogs.filter(
    (l) => l.type === 'TAB_SWITCH' || l.event === 'blur' || l.type === 'FOCUS_LOST'
  );
  const fullscreenExits = proctoringLogs.filter(
    (l) => l.type === 'SCREEN_FULLSCREEN_EXIT' || l.type === 'FULLSCREEN_EXIT'
  );
  const pastes = proctoringLogs.filter(
    (l) => l.type === 'CLIPBOARD_PASTE' || (l.detail && String(l.detail).toLowerCase().includes('dán'))
  );
  const copies = proctoringLogs.filter(
    (l) => l.type === 'CLIPBOARD_COPY' || (l.detail && String(l.detail).toLowerCase().includes('sao chép'))
  );
  const devtools = proctoringLogs.filter(
    (l) => l.type === 'DEVTOOLS_SHORTCUT' || l.type === 'RIGHT_CLICK'
  );

  const tabSwitchCount = tabSwitches.length;
  const fullscreenExitCount = fullscreenExits.length;
  const pasteCount = pastes.length;
  const copyCount = copies.length;

  // Tính điểm chuyển tab
  if (tabSwitchCount >= 1 && tabSwitchCount <= 2) {
    score += 15;
    reasons.push(`Chuyển tab / rời ứng dụng thi ${tabSwitchCount} lần.`);
  } else if (tabSwitchCount >= 3 && tabSwitchCount <= 5) {
    score += 40;
    reasons.push(`Rời màn hình thi thường xuyên (${tabSwitchCount} lần).`);
  } else if (tabSwitchCount > 5) {
    score += 65;
    reasons.push(`Rời màn hình thi bất thường rất nhiều lần (${tabSwitchCount} lần).`);
  }

  // Thoát toàn màn hình
  if (fullscreenExitCount >= 1 && fullscreenExitCount <= 2) {
    score += 10;
    reasons.push(`Thoát toàn màn hình ${fullscreenExitCount} lần.`);
  } else if (fullscreenExitCount > 2) {
    score += 25;
    reasons.push(`Thoát toàn màn hình nhiều lần (${fullscreenExitCount} lần).`);
  }

  // Camera & Face Tracking violations
  const noFaceLogs = proctoringLogs.filter(
    (l) => l.type === 'FACE_NOT_FOUND' || l.type === 'NO_CAMERA' || (l.detail && String(l.detail).toLowerCase().includes('không phát hiện khuôn mặt'))
  );
  const multipleFacesLogs = proctoringLogs.filter(
    (l) => l.type === 'MULTIPLE_FACES' || (l.detail && String(l.detail).toLowerCase().includes('nhiều khuôn mặt'))
  );
  const lookAwayLogs = proctoringLogs.filter(
    (l) => l.type === 'LOOKING_AWAY' || (l.detail && String(l.detail).toLowerCase().includes('quay mặt'))
  );
  const speakingLogs = proctoringLogs.filter(
    (l) => l.type === 'SPEAKING_DETECTED' || (l.detail && String(l.detail).toLowerCase().includes('khẩu hình nói'))
  );

  if (multipleFacesLogs.length > 0) {
    score += 35 + (multipleFacesLogs.length - 1) * 15;
    reasons.push(`Phát hiện có người thứ hai xuất hiện trong khung hình camera (${multipleFacesLogs.length} lần).`);
  }
  if (noFaceLogs.length >= 2) {
    score += 20 + Math.min(25, (noFaceLogs.length - 2) * 5);
    reasons.push(`Rời khỏi tầm quan sát của camera (${noFaceLogs.length} lần).`);
  }
  if (lookAwayLogs.length >= 3) {
    score += 15 + Math.min(20, (lookAwayLogs.length - 3) * 3);
    reasons.push(`Nghi vấn liên tục quay mặt nhìn ra ngoài màn hình thi (${lookAwayLogs.length} lần).`);
  }
  if (speakingLogs.length >= 2) {
    score += 20 + Math.min(20, (speakingLogs.length - 2) * 5);
    reasons.push(`Phát hiện cử động môi hoặc nói chuyện trong phòng thi (${speakingLogs.length} lần).`);
  }

  // Dán nội dung từ ngoài vào
  if (pasteCount > 0) {
    score += 30 + (pasteCount - 1) * 10;
    reasons.push(`Phát hiện ${pasteCount} lần dán nội dung từ bộ nhớ tạm vào bài làm.`);
  }

  // Sao chép nội dung
  if (copyCount > 0) {
    score += 15;
    reasons.push(`Có hành vi sao chép câu hỏi hoặc nội dung bài thi (${copyCount} lần).`);
  }

  // Mở chuột phải hoặc phím tắt kiểm tra
  if (devtools.length > 0) {
    score += 20;
    reasons.push(`Thực hiện thao tác chuột phải hoặc phím tắt mở công cụ (${devtools.length} lần).`);
  }

  // Giả lập camera / can thiệp hệ thống / đổi IP / đứng hình / mất mạng bất thường
  const frozenLogs = proctoringLogs.filter((l) => l.type === 'CAMERA_FROZEN');
  const ipChangedLogs = proctoringLogs.filter((l) => l.type === 'IP_CHANGED');
  const systemTamperLogs = proctoringLogs.filter((l) => l.type === 'SYSTEM_TAMPER' || l.type === 'DEVTOOLS_OPENED');
  const virtualCamLogs = proctoringLogs.filter((l) => l.type === 'VIRTUAL_CAMERA');
  const multiScreenLogs = proctoringLogs.filter((l) => l.type === 'MULTI_SCREEN');
  const micMutedLogs = proctoringLogs.filter((l) => l.type === 'MIC_MUTED');
  const networkAbuseLogs = proctoringLogs.filter((l) => l.type === 'NETWORK_ABUSE');
  const networkDisconnectLogs = proctoringLogs.filter((l) => l.type === 'NETWORK_DISCONNECTED');

  if (ipChangedLogs.length > 0) {
    score += 35;
    reasons.push(`Thay đổi địa chỉ IP truy cập trong khi đang làm bài (${ipChangedLogs.length} lần).`);
  }

  if (systemTamperLogs.length > 0) {
    score += 45 + Math.min(30, (systemTamperLogs.length - 1) * 15);
    reasons.push(`Phát hiện dấu hiệu mở DevTools hoặc can thiệp giao diện giám sát (${systemTamperLogs.length} lần).`);
  }
  if (virtualCamLogs.length > 0) {
    score += 40;
    reasons.push('Phát hiện thiết bị camera ảo / trình phát video giả lập.');
  }
  if (multiScreenLogs.length > 0) {
    score += 30;
    reasons.push('Phát hiện kết nối màn hình phụ mở rộng khi đang làm bài.');
  }
  if (micMutedLogs.length > 0) {
    score += 20;
    reasons.push(`Micro bị tắt tiếng cứng hoặc không nhận tín hiệu âm thanh (${micMutedLogs.length} lần).`);
  }
  if (frozenLogs.length > 0) {
    score += 35;
    reasons.push(`Phát hiện camera bị đứng hình/ảnh tĩnh hoặc che đen (${frozenLogs.length} lần).`);
  }
  if (networkAbuseLogs.length > 0) {
    score += 45;
    reasons.push('Nghi vấn lạm dụng ngắt kết nối mạng quá giới hạn cho phép.');
  } else if (networkDisconnectLogs.length >= 2) {
    score += 15;
    reasons.push(`Mất kết nối mạng ${networkDisconnectLogs.length} lần trong khi làm bài.`);
  }

  // Tốc độ làm bài bất thường (VD: 10 điểm mà làm chỉ trong 3 phút cho đề 20 câu)
  const averageSecondsPerQ = totalQuestions > 0 ? timeSpentSecs / totalQuestions : 60;
  if (score10 >= 8.0 && averageSecondsPerQ < 6 && totalQuestions >= 10) {
    score += 25;
    reasons.push(
      `Tốc độ làm bài cực nhanh bất thường: đạt ${score10}đ với trung bình chỉ ${Math.round(
        averageSecondsPerQ
      )}s/câu.`
    );
  }

  const suspicionRate = Math.min(100, Math.max(0, score));

  let riskLevel: 'low' | 'medium' | 'high' | 'critical' = 'low';
  let recommendation = 'Học sinh làm bài nghiêm túc, tập trung trên màn hình, không có dấu hiệu gian lận.';

  if (suspicionRate >= 75) {
    riskLevel = 'critical';
    recommendation =
      'Cảnh báo mức RẤT CAO: Học sinh có nhiều dấu hiệu vi phạm quy chế thi nghiêm trọng (chuyển tab nhiều lần, dán văn bản ngoài). Đề xuất giáo viên hủy bài thi hoặc phỏng vấn trực tiếp.';
  } else if (suspicionRate >= 45) {
    riskLevel = 'high';
    recommendation =
      'Nghi vấn đáng kể: Học sinh rời màn hình hoặc có hành vi sao chép/dán trong lúc làm. Giáo viên cần đối chiếu thời điểm chuyển tab với các câu hỏi đạt điểm.';
  } else if (suspicionRate >= 20) {
    riskLevel = 'medium';
    recommendation =
      'Rủi ro mức trung bình: Có vài lần chuyển cửa sổ nhỏ, có thể do thông báo hệ thống hoặc nhỡ tay.';
  }

  return {
    suspicionRate,
    riskLevel,
    reasons: reasons.length > 0 ? reasons : ['Không phát hiện bất thường trong suốt phiên thi.'],
    recommendation,
    tabSwitchCount,
    fullscreenExitCount,
    pasteCount,
    copyCount,
  };
}

/**
 * Tải danh sách bài làm của một đề thi (dành cho Giáo viên & Bảng xếp hạng)
 */
export async function fetchSubmissionsByExam(examId: string): Promise<import('../types').StudentSubmissionRecord[]> {
  const { db } = await getFirebaseInstance();
  if (!db || !examId) return [];

  const { collection, getDocs, query, where, orderBy, limit } = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );

  try {
    const q = query(
      collection(db, 'edu_submissions'),
      where('examId', '==', examId.toUpperCase()),
      limit(200)
    );
    const snap = await getDocs(q);
    const results: import('../types').StudentSubmissionRecord[] = [];
    snap.forEach((docSnap: any) => {
      results.push({
        id: docSnap.id,
        ...docSnap.data(),
      });
    });
    // Sắp xếp điểm cao nhất trước
    results.sort((a, b) => b.score10 - a.score10);
    return results;
  } catch (err) {
    console.warn('Lỗi tải bài làm học sinh:', err);
    return [];
  }
}

/**
 * Tải danh sách lớp học của giáo viên hoặc học sinh
 */
export async function fetchClassGroups(
  userNdid?: string,
  isTeacher = true,
  includePublic = false
): Promise<import('../types').ClassGroupRecord[]> {
  const { db } = await getFirebaseInstance();
  if (!db) return [];

  const { collection, getDocs, query, where, orderBy } = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );

  try {
    const colRef = collection(db, 'edu_classes');
    const snap = await getDocs(colRef);
    const list: import('../types').ClassGroupRecord[] = [];

    snap.forEach((docSnap: any) => {
      const data = docSnap.data();
      const item: import('../types').ClassGroupRecord = {
        id: docSnap.id,
        ...data,
      };

      const myNdid = (userNdid || '').toLowerCase().trim();
      const teacherNdid = (data.teacherNdid || '').toLowerCase().trim();
      const studentNdids = Array.isArray(data.studentNdids)
        ? data.studentNdids.map((n: string) => String(n).toLowerCase().trim())
        : [];

      if (isTeacher) {
        if (!userNdid || teacherNdid === myNdid) {
          list.push(item);
        }
      } else {
        // Học sinh: lấy các lớp mình đã tham gia, hoặc các lớp công khai
        const isJoined = myNdid && studentNdids.includes(myNdid);
        const isPublic = item.visibility === 'public';
        if (isJoined || (includePublic && isPublic)) {
          list.push(item);
        }
      }
    });

    return list;
  } catch (err) {
    console.warn('Lỗi đọc lớp học từ Firestore:', err);
    return [];
  }
}

/**
 * Tra cứu thông tin 1 lớp học theo ID
 */
export async function fetchClassGroupById(classId: string): Promise<import('../types').ClassGroupRecord | null> {
  const { db } = await getFirebaseInstance();
  if (!db || !classId) return null;

  const { doc, getDoc } = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );

  try {
    const snap = await getDoc(doc(db, 'edu_classes', classId));
    if (snap.exists()) {
      return { id: snap.id, ...snap.data() } as import('../types').ClassGroupRecord;
    }
  } catch (err) {
    console.warn('Lỗi đọc lớp học theo ID:', err);
  }
  return null;
}

/**
 * Tạo hoặc cập nhật lớp học
 */
export async function saveClassGroup(
  classData: Partial<import('../types').ClassGroupRecord>,
  classId?: string
): Promise<string> {
  const { db } = await getFirebaseInstance();
  if (!db) throw new Error('Cơ sở dữ liệu chưa sẵn sàng.');

  const { collection, doc, setDoc, addDoc, serverTimestamp } = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );

  const payload: any = {
    ...classData,
    visibility: classData.visibility || 'public',
    updatedAt: serverTimestamp(),
  };

  if (classId) {
    const ref = doc(db, 'edu_classes', classId);
    await setDoc(ref, payload, { merge: true });
    return classId;
  } else {
    // Generate clean unique joinCode if not provided
    if (!payload.joinCode) {
      payload.joinCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    }
    payload.createdAt = serverTimestamp();
    const ref = await addDoc(collection(db, 'edu_classes'), payload);
    return ref.id;
  }
}

export function normalizeClassCode(raw: string): string {
  return (raw || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '_')
    .replace(/[^A-Z0-9_-]/g, '');
}

export async function checkClassCodeAvailability(
  rawCode: string,
  excludeClassId?: string
): Promise<{ available: boolean; normalized: string; suggestions: string[] }> {
  const normalized = normalizeClassCode(rawCode);
  if (!normalized) return { available: false, normalized: '', suggestions: [] };

  const { db } = await getFirebaseInstance();
  if (!db) return { available: true, normalized, suggestions: [] };

  const { collection, getDocs } = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );

  const snap = await getDocs(collection(db, 'edu_classes'));
  const existingCodes = new Set<string>();
  snap.forEach((d: any) => {
    if (excludeClassId && d.id === excludeClassId) return;
    existingCodes.add(d.id.toUpperCase());
    const data = d.data();
    if (data?.joinCode) existingCodes.add(String(data.joinCode).toUpperCase());
  });

  if (!existingCodes.has(normalized)) {
    return { available: true, normalized, suggestions: [] };
  }

  const suggestions: string[] = [];
  for (let i = 1; i <= 9 && suggestions.length < 3; i++) {
    const candidate = `${normalized}_${i}`;
    if (!existingCodes.has(candidate)) suggestions.push(candidate);
  }
  while (suggestions.length < 3) {
    const rand = Math.random().toString(36).substring(2, 5).toUpperCase();
    const candidate = `${normalized}_${rand}`;
    if (!existingCodes.has(candidate) && !suggestions.includes(candidate)) suggestions.push(candidate);
  }

  return { available: false, normalized, suggestions };
}

export async function deleteClassGroup(classId: string): Promise<void> {
  const { db } = await getFirebaseInstance();
  if (!db) throw new Error('Cơ sở dữ liệu chưa sẵn sàng.');

  const { doc, deleteDoc } = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );
  await deleteDoc(doc(db, 'edu_classes', classId));
}



/**
 * Lắng nghe danh sách tài khoản người dùng realtime phục vụ quản lý cấp quyền & xác thực Giáo viên
 */
export async function subscribeToUsersRealtime(
  onUpdate: (users: AdminUser[]) => void,
  onError?: (err: Error) => void
): Promise<() => void> {
  const { db } = await getFirebaseInstance();
  if (!db) {
    if (onError) onError(new Error('Firestore chưa sẵn sàng.'));
    return () => {};
  }

  const { collection, onSnapshot } = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );

  const colRef = collection(db, 'users');
  const unsubscribe = onSnapshot(
    colRef,
    (snapshot: any) => {
      const rawList: { docId: string; data: any }[] = [];
      snapshot.forEach((docSnap: any) => {
        rawList.push({ docId: docSnap.id, data: docSnap.data() });
      });
      const merged = deduplicateAndMergeUsers(rawList);
      const users: AdminUser[] = merged.map((m) => {
        const raw = rawList.find(r => (m.allDocIds || []).includes(r.docId))?.data || {};
        return {
          uid: m.uid,
          codeId: m.codeId,
          ndid: m.ndid || m.codeId,
          fullname: m.displayName || '',
          displayName: m.displayName || m.ndid || m.codeId,
          role: m.role || 'member',
          adminLevel: m.adminLevel || '',
          eduRole: m.eduRole || '',
          status: m.status || 'active',
          isVerifiedTeacher: m.isVerifiedTeacher !== undefined ? Boolean(m.isVerifiedTeacher) : Boolean(raw.isVerifiedTeacher ?? (raw.teacherTier === 'verified')),
          teacherTier: m.teacherTier || raw.teacherTier || (m.isVerifiedTeacher ? 'verified' : 'standard'),
          verifiedTeacherAt: raw.verifiedTeacherAt || null,
          teacherVerificationRequested: Boolean(raw.teacherVerificationRequested),
          teacherVerificationRequestedAt: raw.teacherVerificationRequestedAt || null,
          school: raw.school || '',
        };
      });
      onUpdate(users);
    },
    (err: any) => {
      console.error('Lỗi lắng nghe users:', err);
      if (onError) onError(err);
    }
  );

  return unsubscribe;
}

/**
 * Cấp hoặc thu hồi Tích xanh Giáo viên đã xác thực (Chỉ Admin)
 * Đồng thời đồng bộ trạng thái tích xanh trên tất cả các đề thi của giáo viên đó
 */
export async function toggleUserTeacherVerification(
  userCodeId: string,
  currentStatus: boolean,
  adminNdid?: string
): Promise<boolean> {
  const { db } = await getFirebaseInstance();
  if (!db) throw new Error('Firestore chưa sẵn sàng.');

  const { doc, getDoc, updateDoc, setDoc, serverTimestamp, collection, query, where, getDocs, writeBatch } = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );

  const cleanCodeId = String(userCodeId || '').trim();
  if (!cleanCodeId) throw new Error('Mã CodeID người dùng không hợp lệ.');

  const newStatus = !currentStatus;
  const userRef = doc(db, 'users', cleanCodeId);
  const updatePayload: Record<string, any> = {
    isVerifiedTeacher: newStatus,
    verifiedTeacher: newStatus,
    teacherTier: newStatus ? 'verified' : 'standard',
    verifiedTeacherAt: newStatus ? serverTimestamp() : null,
    verifiedTeacherBy: newStatus ? (adminNdid || 'Admin') : null,
    teacherVerificationRequested: false,
    updatedAt: serverTimestamp(),
  };

  // Khi được cấp tích xanh hoặc xác nhận từ Admin, tài khoản cũng được cấp quyền giáo viên
  if (newStatus) {
    updatePayload.eduRole = 'teacher';
  }

  const snap = await getDoc(userRef);
  if (snap.exists && snap.exists()) {
    await updateDoc(userRef, updatePayload);
  } else {
    await setDoc(userRef, { codeId: cleanCodeId, ...updatePayload }, { merge: true });
  }

  // Cập nhật trạng thái trong bộ sưu tập yêu cầu nếu có
  try {
    const reqRef = doc(db, 'teacher_verification_requests', cleanCodeId);
    await updateDoc(reqRef, {
      status: newStatus ? 'approved' : 'rejected',
      reviewedAt: serverTimestamp(),
      reviewedBy: adminNdid || 'Admin',
    });
  } catch (_) {}

  // Đồng bộ lên các bài thi hiện có của giáo viên này trong Firestore
  try {
    const q1 = query(collection(db, 'quizzes'), where('creatorCodeId', '==', cleanCodeId));
    const snap1 = await getDocs(q1);
    const batch = writeBatch(db);
    snap1.forEach((quizSnap: any) => {
      batch.update(quizSnap.ref, {
        isVerifiedTeacher: newStatus,
        authorVerified: newStatus,
        'quizData.isVerifiedTeacher': newStatus,
        'quizData.authorVerified': newStatus,
        updatedAt: serverTimestamp(),
      });
    });
    if (!snap1.empty) {
      await batch.commit();
    }
  } catch (syncErr) {
    console.warn('Lỗi đồng bộ tích xanh đề thi của giáo viên:', syncErr);
  }

  return newStatus;
}

/**
 * Chuyển đổi tài khoản sang quyền Giáo viên hoặc trở lại Thành viên
 */
export async function promoteUserToTeacher(
  userCodeId: string,
  isPromoting: boolean
): Promise<void> {
  const { db } = await getFirebaseInstance();
  if (!db) throw new Error('Firestore chưa sẵn sàng.');

  const { doc, getDoc, updateDoc, setDoc, serverTimestamp } = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );

  const cleanCodeId = String(userCodeId || '').trim();
  if (!cleanCodeId) throw new Error('Mã CodeID người dùng không hợp lệ.');

  const userRef = doc(db, 'users', cleanCodeId);
  const updatePayload: Record<string, any> = {
    eduRole: isPromoting ? 'teacher' : 'student',
    updatedAt: serverTimestamp(),
  };
  if (!isPromoting) {
    updatePayload.isVerifiedTeacher = false;
    updatePayload.verifiedTeacher = false;
    updatePayload.teacherTier = 'standard';
    updatePayload.teacherVerificationRequested = false;
  }
  const snap = await getDoc(userRef);
  if (snap.exists && snap.exists()) {
    await updateDoc(userRef, updatePayload);
  } else {
    await setDoc(userRef, { codeId: cleanCodeId, ...updatePayload }, { merge: true });
  }
}
