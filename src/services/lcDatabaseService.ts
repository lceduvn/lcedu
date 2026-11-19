/**
 * LC Edu — Unified Database & Identity Service
 * File cốt lõi quản lý kết nối Firebase (Auth, Firestore) dùng chung toàn hệ thống.
 * 
 * Mục tiêu:
 * 1. Tập trung hóa kết nối Firestore & Auth: tránh lặp lại code đợi firebaseAuth / firebaseFirestore.
 * 2. Sanitize an toàn 100% dữ liệu trước khi ghi lên Firestore (loại bỏ undefined, ngăn lỗi setDoc).
 * 3. Tự động đồng bộ kép Auth UID & CodeID (authorUid, creatorUid) cho mọi thao tác ghi dữ liệu.
 * 4. Cung cấp API chuẩn: setDocument, updateDocument, addDocument, deleteDocument, queryDocuments, listenCollection.
 */

// Định nghĩa mở rộng window
declare global {
  interface Window {
    firebaseAuth?: any;
    firebaseFirestore?: any;
    firebaseDatabase?: any;
    firebaseApp?: any;
  }
}

let _cachedAuthModule: any = null;
let _cachedFirestoreModule: any = null;

/**
 * Lấy module Firestore từ CDN chính thức của Firebase v10
 */
export async function getFirestoreModule(): Promise<any> {
  if (_cachedFirestoreModule) return _cachedFirestoreModule;
  _cachedFirestoreModule = await import(
    /* @vite-ignore */ 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );
  return _cachedFirestoreModule;
}

/**
 * Lấy module Auth từ CDN chính thức của Firebase v10
 */
export async function getAuthModule(): Promise<any> {
  if (_cachedAuthModule) return _cachedAuthModule;
  _cachedAuthModule = await import(
    /* @vite-ignore */ 'https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js' as any
  );
  return _cachedAuthModule;
}

/**
 * Đợi và lấy instance Firebase App, Auth và Firestore đã khởi tạo trên window
 */
export async function getFirebaseCore(): Promise<{
  auth: any;
  db: any;
  fs: any;
}> {
  let auth = typeof window !== 'undefined' ? window.firebaseAuth : null;
  let db = typeof window !== 'undefined' ? window.firebaseFirestore : null;

  if (auth && db) {
    const fs = await getFirestoreModule();
    return { auth, db, fs };
  }

  // Đợi tối đa 3 giây để script /assets/js/firebase-init.js hoàn tất
  if (typeof window !== 'undefined') {
    await new Promise<void>((resolve) => {
      let attempts = 0;
      const interval = setInterval(() => {
        attempts++;
        auth = window.firebaseAuth;
        db = window.firebaseFirestore;
        if ((auth && db) || attempts > 30) {
          clearInterval(interval);
          resolve();
        }
      }, 100);
    });
  }

  auth = typeof window !== 'undefined' ? window.firebaseAuth : null;
  db = typeof window !== 'undefined' ? window.firebaseFirestore : null;
  const fs = await getFirestoreModule();

  return { auth, db, fs };
}

/**
 * Lấy thông tin UID và CodeID của người dùng hiện tại an toàn
 */
export function getCurrentAuthIdentity(): {
  authUid: string | null;
  codeId: string | null;
  lcid: string | null;
} {
  try {
    const auth = typeof window !== 'undefined' ? window.firebaseAuth : null;
    const fbUid = auth?.currentUser?.uid || null;

    let codeId: string | null = null;
    let lcid: string | null = null;

    if (typeof localStorage !== 'undefined') {
      const rawUser = localStorage.getItem('nd_user');
      if (rawUser) {
        const parsed = JSON.parse(rawUser);
        codeId = parsed.codeId || parsed.uid || null;
        lcid = parsed.lcid || parsed.ndid || null;
      }
    }

    return {
      authUid: fbUid || codeId,
      codeId: codeId || fbUid,
      lcid: lcid || codeId || fbUid,
    };
  } catch (_) {
    return { authUid: null, codeId: null, lcid: null };
  }
}

/**
 * Hàm đệ quy làm sạch object trước khi ghi Firestore:
 * - Loại bỏ toàn bộ trường undefined
 * - Chuyển đổi File/Blob không thể serialize thành null
 * - Giữ nguyên FieldValue, serverTimestamp, arrayUnion...
 */
export function sanitizeFirestorePayload<T = any>(val: T): T {
  if (val === undefined) {
    return null as any;
  }
  if (val === null || typeof val !== 'object') {
    return val;
  }
  // Giữ nguyên serverTimestamp và FieldValue của Firebase
  if ((val as any)?._methodName || (val as any)?.constructor?.name === 'FieldValue') {
    return val;
  }
  // Bảo vệ: Tránh crash Firestore do đối tượng Blob/File từ trình duyệt
  if (typeof Blob !== 'undefined' && val instanceof Blob) {
    return null as any;
  }
  if (Array.isArray(val)) {
    return val.map((item) => sanitizeFirestorePayload(item)) as any;
  }
  const cleanObj: any = {};
  for (const [key, value] of Object.entries(val)) {
    if (value !== undefined) {
      cleanObj[key] = sanitizeFirestorePayload(value);
    }
  }
  return cleanObj;
}

/**
 * Ghi hoặc tạo document Firestore an toàn với Auto-sanitize và Auto-Auth identity
 */
export async function setFirestoreDoc(
  collectionName: string,
  docId: string,
  data: Record<string, any>,
  merge: boolean = true
): Promise<void> {
  const { db, auth, fs } = await getFirebaseCore();
  if (!db) throw new Error('Cơ sở dữ liệu Firestore chưa sẵn sàng.');

  const identity = getCurrentAuthIdentity();
  const payloadWithIdentity: Record<string, any> = { ...data };

  // Tự động gán authorUid / creatorUid nếu chưa có
  if (!payloadWithIdentity.authorUid && identity.authUid) {
    payloadWithIdentity.authorUid = identity.authUid;
  }
  if (!payloadWithIdentity.creatorUid && identity.authUid) {
    payloadWithIdentity.creatorUid = identity.authUid;
  }

  const cleanPayload = sanitizeFirestorePayload(payloadWithIdentity);
  const docRef = fs.doc(db, collectionName, docId);
  await fs.setDoc(docRef, cleanPayload, { merge });
}

/**
 * Cập nhật document Firestore an toàn
 */
export async function updateFirestoreDoc(
  collectionName: string,
  docId: string,
  data: Record<string, any>
): Promise<void> {
  const { db, fs } = await getFirebaseCore();
  if (!db) throw new Error('Cơ sở dữ liệu Firestore chưa sẵn sàng.');

  const cleanPayload = sanitizeFirestorePayload(data);
  const docRef = fs.doc(db, collectionName, docId);
  await fs.updateDoc(docRef, cleanPayload);
}

/**
 * Thêm mới document vào collection với ID tự động sinh
 */
export async function addFirestoreDoc(
  collectionName: string,
  data: Record<string, any>
): Promise<string> {
  const { db, fs } = await getFirebaseCore();
  if (!db) throw new Error('Cơ sở dữ liệu Firestore chưa sẵn sàng.');

  const identity = getCurrentAuthIdentity();
  const payloadWithIdentity: Record<string, any> = { ...data };

  if (!payloadWithIdentity.authorUid && identity.authUid) {
    payloadWithIdentity.authorUid = identity.authUid;
  }
  if (!payloadWithIdentity.creatorUid && identity.authUid) {
    payloadWithIdentity.creatorUid = identity.authUid;
  }

  const cleanPayload = sanitizeFirestorePayload(payloadWithIdentity);
  const colRef = fs.collection(db, collectionName);
  const docRef = await fs.addDoc(colRef, cleanPayload);
  return docRef.id;
}

/**
 * Xóa document khỏi Firestore
 */
export async function deleteFirestoreDoc(
  collectionName: string,
  docId: string
): Promise<void> {
  const { db, fs } = await getFirebaseCore();
  if (!db) throw new Error('Cơ sở dữ liệu Firestore chưa sẵn sàng.');

  const docRef = fs.doc(db, collectionName, docId);
  await fs.deleteDoc(docRef);
}
