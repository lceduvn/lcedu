/**
 * LC Edu — Firebase Authentication & Firestore User Management Service
 * Direct client-side integration with Firebase Auth and Firestore for lcedu-vn.
 */

import { getUserAvatarUrl } from '../utils/avatarHelper';

export interface LCUser {
  uid: string;
  codeId: string;
  lcid: string;
  ndid: string; // Backward compatibility
  displayName: string;
  email: string;
  photoURL?: string;
  role: 'member' | 'admin' | string;
  eduRole: 'student' | 'teacher' | 'admin' | string;
  status: 'active' | 'locked' | string;
  createdAt?: any;
  updatedAt?: any;
}

// Dynamically load Firebase Auth & Firestore functions from Firebase Modular Web SDK
let _firebaseAuthModule: any = null;
let _firebaseFirestoreModule: any = null;

async function getAuthModule() {
  if (_firebaseAuthModule) return _firebaseAuthModule;
  try {
    _firebaseAuthModule = await import(/* @vite-ignore */ 'https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js' as any);
  } catch (err) {
    console.error('[lceduAuthService] Failed to load firebase-auth module:', err);
    throw err;
  }
  return _firebaseAuthModule;
}

async function getFirestoreModule() {
  if (_firebaseFirestoreModule) return _firebaseFirestoreModule;
  try {
    _firebaseFirestoreModule = await import(/* @vite-ignore */ 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any);
  } catch (err) {
    console.error('[lceduAuthService] Failed to load firebase-firestore module:', err);
    throw err;
  }
  return _firebaseFirestoreModule;
}

function getFirebaseAuthInstance() {
  const auth = (window as any).firebaseAuth;
  if (!auth) {
    throw new Error('Hệ thống xác thực Firebase Auth chưa sẵn sàng. Vui lòng thử lại sau vài giây.');
  }
  return auth;
}

/**
 * Sync user profile to window.NDAccounts and localStorage for backward compatibility
 */
export function syncUserProfile(profile: LCUser, firebaseUser?: any) {
  try {
    localStorage.setItem('nd_user', JSON.stringify(profile));
    if ((window as any).NDAccounts && typeof (window as any).NDAccounts.saveAccount === 'function') {
      (window as any).NDAccounts.saveAccount(profile, true);
    }
    // Dispatch global auth change event
    window.dispatchEvent(
      new CustomEvent('nd-auth-state-changed', {
        detail: {
          state: 'authenticated',
          codeId: profile.codeId || profile.uid,
          firebaseUser: firebaseUser || null,
          profile: profile,
        },
      })
    );
  } catch (err) {
    console.warn('[lceduAuthService] syncUserProfile warning:', err);
  }
}

/**
 * Helper: Run promise with timeout to avoid hanging on slow network or Firestore rules
 */
function withTimeout<T>(promise: Promise<T>, ms = 1200): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))
  ]);
}

/**
 * CodeID Canonical Formatting & Validation Pure Helpers (Phase 01-C1)
 * Rules:
 * - Counter path: counters/code_ids
 * - Sequence starts at 0000
 * - 0000 to 9999 is zero-padded to 4 digits ("0000", "0001", ..., "9999")
 * - >= 10000 expands naturally without fixed max length and without padding ("10000", "10001", ...)
 * - Digits only (/^\d{4,}$/)
 */
export function formatCodeId(num: number): string {
  if (typeof num !== 'number' || !Number.isFinite(num) || num < 0) {
    return '0000';
  }
  const intVal = Math.floor(num);
  if (intVal < 10000) {
    return String(intVal).padStart(4, '0');
  }
  return String(intVal);
}

export function isValidCodeId(codeId?: string | null): boolean {
  if (!codeId || typeof codeId !== 'string') return false;
  if (!/^\d{4,}$/.test(codeId)) return false;
  if (codeId.length > 4 && codeId.startsWith('0')) return false;
  return true;
}

/**
 * Atomically allocates next sequential CodeID from Firestore counters/code_ids
 */
export async function allocateNextCodeId(db: any, firestoreMod: any): Promise<string> {
  if (!db || !firestoreMod) {
    return '0000';
  }

  // 1. Try atomic Firestore transaction (Safe across concurrent registrations)
  try {
    const counterRef = firestoreMod.doc(db, 'counters', 'code_ids');
    if (typeof firestoreMod.runTransaction === 'function') {
      const allocatedId = await firestoreMod.runTransaction(db, async (transaction: any) => {
        const snap = await transaction.get(counterRef);
        let currentAlloc = 0;
        if (!snap || !snap.exists || !snap.exists()) {
          currentAlloc = 0;
          transaction.set(counterRef, {
            nextNumericValue: 1,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            initializedBy: 'CodeIdAllocator_ClientInit',
          });
        } else {
          const data = snap.data() || {};
          let nextVal = data.nextNumericValue;
          if (typeof nextVal !== 'number' || !Number.isFinite(nextVal) || nextVal < 0) {
            nextVal = (typeof data.lastNumber === 'number') ? data.lastNumber + 1 : 0;
          }
          currentAlloc = Math.floor(nextVal);
          transaction.update(counterRef, {
            nextNumericValue: currentAlloc + 1,
            updatedAt: new Date().toISOString(),
          });
        }
        return formatCodeId(currentAlloc);
      });
      return allocatedId;
    }
  } catch (err) {
    console.warn('[lceduAuthService] runTransaction for code_ids encountered notice, trying direct counter sync:', err);
  }

  // 2. Direct read + increment fallback
  try {
    const counterRef = firestoreMod.doc(db, 'counters', 'code_ids');
    const snap = await withTimeout(firestoreMod.getDoc(counterRef), 1200);
    let nextVal = 0;
    if (snap && snap.exists && snap.exists()) {
      const d = snap.data() || {};
      if (typeof d.nextNumericValue === 'number' && Number.isFinite(d.nextNumericValue)) {
        nextVal = Math.floor(d.nextNumericValue);
      }
    }
    const codeId = formatCodeId(nextVal);
    firestoreMod.setDoc(counterRef, {
      nextNumericValue: nextVal + 1,
      updatedAt: new Date().toISOString()
    }, { merge: true }).catch(() => {});
    return codeId;
  } catch (_) {
    return '0000';
  }
}

/**
 * 1. Register a new LCID account
 */
export async function registerWithLCID(params: {
  lcid: string;
  password: string;
  displayName?: string;
  email?: string;
}): Promise<LCUser> {
  const { lcid, password, displayName, email } = params;
  const cleanLcid = lcid.trim();

  // Rule #1: Form validation regex /^[a-zA-Z0-9_.]+$/
  if (!/^[a-zA-Z0-9_.]+$/.test(cleanLcid)) {
    throw new Error('LCID chỉ được chứa chữ cái (không dấu), chữ số, dấu gạch dưới (_) và dấu chấm (.).');
  }

  if (cleanLcid.length < 3) {
    throw new Error('LCID phải có độ dài tối thiểu từ 3 ký tự trở lên.');
  }

  if (password.length < 6) {
    throw new Error('Mật khẩu bảo mật phải có ít nhất 6 ký tự.');
  }

  const auth = getFirebaseAuthInstance();
  const db = (window as any).firebaseFirestore;
  const authMod = await getAuthModule();
  const firestoreMod = await getFirestoreModule();

  // Ensure Firebase Auth session is persisted across browser reloads
  try {
    if (auth && authMod.setPersistence && authMod.browserLocalPersistence) {
      await authMod.setPersistence(auth, authMod.browserLocalPersistence);
    }
  } catch (_) {}

  if (!email || !email.trim().includes('@')) {
    throw new Error('Vui lòng cung cấp địa chỉ email thật để bảo mật và xác thực tài khoản.');
  }
  const authEmail = email.trim();
  const contactEmail = authEmail;

  const chosenName = displayName?.trim() || cleanLcid;

  // 1. Call server authority to create user in Firebase Auth with UID === CodeID (0000, 0001, ...)
  let serverAllocated: any = null;
  try {
    const res = await fetch('/api/auth?action=registerUser', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ndid: cleanLcid,
        lcid: cleanLcid,
        password,
        displayName: chosenName,
        email: contactEmail,
      }),
    });

    const rawText = await res.text();
    let data: any = null;
    try {
      data = rawText ? JSON.parse(rawText) : null;
    } catch (_) {}

    if (res.ok && data && data.success) {
      serverAllocated = data;
    } else if (data && data.error) {
      throw new Error(data.error.message || 'Đăng ký không thành công.');
    }
  } catch (fetchErr: any) {
    if (fetchErr.message && !fetchErr.message.includes('json') && !fetchErr.message.includes('fetch') && !fetchErr.message.includes('Failed to') && !fetchErr.message.includes('Unexpected')) {
      throw fetchErr;
    }
    console.warn('[lceduAuthService] Server endpoint unavailable, falling back to direct Firebase client registration:', fetchErr);
  }

  let fbUser: any;
  let allocatedCodeId: string;
  let role = 'member';
  let adminLevel: any = null;
  let teacherTier = 'standard';
  let isVerifiedTeacher = false;

  if (serverAllocated) {
    let userCredential: any;
    try {
      userCredential = await authMod.signInWithCustomToken(auth, serverAllocated.customToken);
    } catch (tokenErr) {
      console.warn('[lceduAuthService] CustomToken fallback to Email/Password:', tokenErr);
      userCredential = await authMod.signInWithEmailAndPassword(auth, authEmail, password);
    }
    fbUser = userCredential.user;
    allocatedCodeId = serverAllocated.codeId;
    role = serverAllocated.user?.role || 'member';
    adminLevel = serverAllocated.user?.adminLevel || null;
    teacherTier = serverAllocated.user?.teacherTier || 'standard';
    isVerifiedTeacher = Boolean(serverAllocated.user?.isVerifiedTeacher);
  } else {
    // Direct client fallback
    if (!db) throw new Error('Firestore chưa sẵn sàng.');
    const lcidRef = firestoreMod.doc(db, 'lcids', cleanLcid.toLowerCase());
    const lcidSnap = await firestoreMod.getDoc(lcidRef);
    if (lcidSnap.exists()) {
      throw new Error('Tên tài khoản LCID đã tồn tại, vui lòng chọn tên khác.');
    }

    allocatedCodeId = await allocateNextCodeId(db, firestoreMod);

    let userCredential: any;
    try {
      userCredential = await authMod.createUserWithEmailAndPassword(auth, authEmail, password);
    } catch (authErr: any) {
      if (authErr.code === 'auth/email-already-in-use') {
        throw new Error('Tên tài khoản hoặc email đã được sử dụng.');
      }
      throw new Error(authErr.message || 'Không thể tạo tài khoản xác thực.');
    }
    fbUser = userCredential.user;

    const nowIso = new Date().toISOString();
    const userDoc = {
      codeId: allocatedCodeId,
      uid: allocatedCodeId,
      fbUid: fbUser.uid,
      lcid: cleanLcid,
      ndid: cleanLcid,
      displayName: chosenName,
      name: chosenName,
      email: contactEmail,
      photoURL: getUserAvatarUrl(fbUser.photoURL, chosenName || cleanLcid),
      role,
      adminLevel,
      eduRole: 'student',
      teacherTier,
      isVerifiedTeacher,
      status: 'active',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    // Lưu hồ sơ DUY NHẤT vào users/{allocatedCodeId}
    await firestoreMod.setDoc(firestoreMod.doc(db, 'users', allocatedCodeId), userDoc, { merge: true });
    await firestoreMod.setDoc(lcidRef, { codeId: allocatedCodeId, uid: allocatedCodeId, fbUid: fbUser.uid, lcid: cleanLcid, email: contactEmail, createdAt: nowIso });
  }

  // 3. Construct user profile
  const newProfile: LCUser = {
    uid: allocatedCodeId,
    codeId: allocatedCodeId,
    lcid: cleanLcid,
    ndid: cleanLcid,
    displayName: chosenName,
    email: contactEmail,
    photoURL: getUserAvatarUrl(fbUser.photoURL, chosenName || cleanLcid),
    role,
    eduRole: 'student',
    teacherTier,
    isVerifiedTeacher,
    status: 'active',
  };

  syncUserProfile(newProfile, fbUser);
  return newProfile;
}

/**
 * 2. Login with LCID or Email
 */
export async function loginWithLCID(params: {
  identifier: string;
  password: string;
}): Promise<LCUser> {
  const { identifier, password } = params;
  const rawId = identifier.trim();

  if (!rawId || !password) {
    throw new Error('Vui lòng nhập đầy đủ tài khoản (LCID hoặc Email) và mật khẩu.');
  }

  const auth = getFirebaseAuthInstance();
  const db = (window as any).firebaseFirestore;
  const authMod = await getAuthModule();
  const firestoreMod = await getFirestoreModule();

  // Ensure Firebase Auth session is persisted across browser reloads
  try {
    if (auth && authMod.setPersistence && authMod.browserLocalPersistence) {
      await authMod.setPersistence(auth, authMod.browserLocalPersistence);
    }
  } catch (_) {}

  let userCredential: any = null;
  let lastAuthErr: any = null;

  // 1. Try server authority API first (Vite local dev or Vercel serverless)
  try {
    const res = await withTimeout(
      fetch('/api/auth?action=loginUser', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: rawId, password }),
      }),
      3000
    );
    const rawText = await res.text();
    let data: any = null;
    try {
      data = rawText ? JSON.parse(rawText) : null;
    } catch (_) {}

    if (res.ok && data && data.success && data.customToken) {
      userCredential = await authMod.signInWithCustomToken(auth, data.customToken);
    } else if (data && data.error) {
      if (data.error.code === 'ACCOUNT_LOCKED') {
        throw new Error('Tài khoản đã bị tạm khóa do nhập sai mật khẩu quá 5 lần.');
      } else if (data.error.code === 'ACCOUNT_DISABLED' || data.error.code === 'ACCOUNT_BANNED') {
        throw new Error('Tài khoản đã bị vô hiệu hóa hoặc khóa quyền truy cập.');
      }
    }
  } catch (serverErr: any) {
    if (serverErr.message && (serverErr.message.includes('tạm khóa') || serverErr.message.includes('vô hiệu hóa'))) {
      throw serverErr;
    }
  }

  // 2. Client-side direct Firebase Auth fallback
  if (!userCredential) {
    const candidateEmails: string[] = [];
    const normalized = rawId.toLowerCase();

    if (rawId.includes('@')) {
      candidateEmails.push(normalized);
      if (rawId !== normalized && !candidateEmails.includes(rawId)) {
        candidateEmails.push(rawId);
      }

      // 1. If user typed email like "nhatdang@gmail.com" or "kim286@gmail.com",
      // the prefix before '@' may be an LCID whose registered email is different
      const prefix = normalized.split('@')[0].replace(/[^a-z0-9_.]/g, '');
      if (prefix && db && firestoreMod) {
        try {
          const lcidRef = firestoreMod.doc(db, 'lcids', prefix);
          const lcidSnap = await withTimeout(firestoreMod.getDoc(lcidRef), 1800);
          if (lcidSnap && lcidSnap.exists && lcidSnap.exists()) {
            const d = lcidSnap.data();
            if (d.email && d.email.includes('@')) {
              const actualEmail = d.email.trim();
              if (!candidateEmails.includes(actualEmail)) {
                candidateEmails.unshift(actualEmail);
              }
            }
          }
        } catch (_) {}
      }

      // 2. Check lcids collection where email == normalized
      if (db && firestoreMod) {
        try {
          const q = firestoreMod.query(firestoreMod.collection(db, 'lcids'), firestoreMod.where('email', '==', normalized));
          const snap = await withTimeout(firestoreMod.getDocs(q), 1800);
          if (!snap.empty) {
            const ld = snap.docs[0].data();
            if (ld.email && !candidateEmails.includes(ld.email.trim())) {
              candidateEmails.unshift(ld.email.trim());
            }
          }
        } catch (_) {}
      }
    } else {
      const cleanId = rawId.toLowerCase();
      if (db && firestoreMod) {
        try {
          let resolvedEmail: string | null = null;
          const lcidRef = firestoreMod.doc(db, 'lcids', cleanId);
          const lcidSnap = await withTimeout(firestoreMod.getDoc(lcidRef), 1800);
          if (lcidSnap && lcidSnap.exists && lcidSnap.exists()) {
            const d = lcidSnap.data();
            if (d.email && d.email.includes('@')) {
              resolvedEmail = d.email.trim();
            }
          }
          if (!resolvedEmail && /^\d{4,}$/.test(rawId)) {
            try {
              const q = firestoreMod.query(firestoreMod.collection(db, 'lcids'), firestoreMod.where('codeId', '==', rawId));
              const qSnap = await withTimeout(firestoreMod.getDocs(q), 1800);
              if (!qSnap.empty) {
                const d = qSnap.docs[0].data();
                if (d.email && d.email.includes('@')) resolvedEmail = d.email.trim();
              }
            } catch (_) {}
          }
          if (resolvedEmail && !candidateEmails.includes(resolvedEmail)) {
            candidateEmails.push(resolvedEmail);
          }
        } catch (err) {
          console.warn('[lceduAuthService] LCID resolution notice:', err);
        }
      }

      const cleanAlnum = cleanId.replace(/[^a-z0-9_.]/g, '');
      const gmailEmail = `${cleanAlnum}@gmail.com`;
      if (!candidateEmails.includes(gmailEmail)) candidateEmails.push(gmailEmail);
    }

    if (candidateEmails.length === 0) {
      throw new Error(`Không tìm thấy tài khoản tương ứng với "${rawId}". Vui lòng kiểm tra lại LCID hoặc Email.`);
    }

    let attemptedEmail: string | null = null;
    for (const targetEmail of candidateEmails) {
      try {
        attemptedEmail = targetEmail;
        userCredential = await authMod.signInWithEmailAndPassword(auth, targetEmail, password);
        if (userCredential) break;
      } catch (authErr: any) {
        lastAuthErr = authErr;
        if (authErr.code === 'auth/wrong-password' || authErr.code === 'auth/invalid-credential' || authErr.code === 'auth/invalid-login-credentials') {
          // Keep checking next email
        } else if (authErr.code === 'auth/too-many-requests') {
          throw new Error('Đăng nhập thất bại quá nhiều lần. Vui lòng thử lại sau ít phút.');
        }
      }
    }

    if (!userCredential && attemptedEmail && authMod.fetchSignInMethodsForEmail) {
      try {
        const methods = await authMod.fetchSignInMethodsForEmail(auth, attemptedEmail);
        if (methods && methods.includes('google.com') && !methods.includes('password')) {
          throw new Error(`Tài khoản (${attemptedEmail}) được đăng ký thông qua Google. Vui lòng nhấn nút "Đăng nhập với Google", hoặc sử dụng tính năng "Quên mật khẩu" để tạo mật khẩu đăng nhập trực tiếp.`);
        }
      } catch (methodErr: any) {
        if (methodErr.message && methodErr.message.includes('Google')) {
          throw methodErr;
        }
      }
    }
  }

  if (!userCredential) {
    if (lastAuthErr && (lastAuthErr.code === 'auth/wrong-password' || lastAuthErr.code === 'auth/invalid-credential' || lastAuthErr.code === 'auth/invalid-login-credentials')) {
      throw new Error('Mật khẩu không chính xác. Vui lòng kiểm tra lại.');
    }
    throw new Error('Tài khoản hoặc mật khẩu không chính xác. Vui lòng kiểm tra lại.');
  }

  const fbUser = userCredential.user;

  // 1. Phân giải CodeID chính thức (bắt đầu từ 0000, tuyệt đối không dùng UID)
  let codeId: string | null = null;
  const fallbackLcid = (rawId.includes('@') ? rawId.split('@')[0] : rawId).replace(/[^a-zA-Z0-9_.]/g, '');
  const cleanLcid = fallbackLcid.toLowerCase();

  if (isValidCodeId(fbUser.uid)) {
    codeId = fbUser.uid;
  }

  if (!codeId && db && firestoreMod) {
    try {
      // 1. Tra cứu theo lcids where email == fbUser.email (PUBLIC READ)
      if (fbUser.email) {
        const qLcidEmail = firestoreMod.query(firestoreMod.collection(db, 'lcids'), firestoreMod.where('email', '==', fbUser.email.toLowerCase()));
        const snap = await withTimeout(firestoreMod.getDocs(qLcidEmail), 2500);
        if (!snap.empty) {
          const ld = snap.docs[0].data();
          if (isValidCodeId(ld.codeId)) codeId = ld.codeId;
          else if (isValidCodeId(ld.uid)) codeId = ld.uid;
        }
      }

      // 2. Tra cứu theo lcids/{cleanLcid}
      if (!codeId) {
        const lcidDocRef = firestoreMod.doc(db, 'lcids', cleanLcid);
        const lcidSnap = await withTimeout(firestoreMod.getDoc(lcidDocRef), 2000);
        if (lcidSnap && lcidSnap.exists && lcidSnap.exists()) {
          const ld = lcidSnap.data();
          if (isValidCodeId(ld.codeId)) codeId = ld.codeId;
          else if (isValidCodeId(ld.uid)) codeId = ld.uid;
        }
      }

      // 3. Tra cứu theo users collection với email
      if (!codeId && fbUser.email) {
        const qEmail = firestoreMod.query(firestoreMod.collection(db, 'users'), firestoreMod.where('email', '==', fbUser.email.toLowerCase()));
        const qEmailSnap = await withTimeout(firestoreMod.getDocs(qEmail), 2500);
        if (!qEmailSnap.empty) {
          const uDoc = qEmailSnap.docs[0].data();
          if (isValidCodeId(uDoc.codeId)) codeId = uDoc.codeId;
        }
      }

      // 4. Tra cứu theo users collection với fbUid
      if (!codeId && fbUser.uid) {
        const qUid = firestoreMod.query(firestoreMod.collection(db, 'users'), firestoreMod.where('fbUid', '==', fbUser.uid));
        const qUidSnap = await withTimeout(firestoreMod.getDocs(qUid), 2500);
        if (!qUidSnap.empty) {
          const uDoc = qUidSnap.docs[0].data();
          if (isValidCodeId(uDoc.codeId)) codeId = uDoc.codeId;
        }
      }
    } catch (_) {}
  }

  // Nếu người dùng hoàn toàn mới, cấp phát CodeID tuần tự tiếp theo
  if (!codeId && db && firestoreMod) {
    try {
      codeId = await allocateNextCodeId(db, firestoreMod);
    } catch (_) {
      codeId = '0000';
    }
  }
  if (!codeId) codeId = '0000';

  // 2. Tải hồ sơ người dùng DUY NHẤT từ users/{codeId}
  let profile: LCUser | null = null;
  if (db && firestoreMod) {
    try {
      const userDocRef = firestoreMod.doc(db, 'users', codeId);
      const snap = await withTimeout(firestoreMod.getDoc(userDocRef), 1500);
      if (snap && snap.exists && snap.exists()) {
        profile = { ...(snap.data() as LCUser), codeId, uid: codeId };
      }
    } catch (err) {
      console.warn('[lceduAuthService] Profile load warning:', err);
    }
  }

  if (!profile) {
    profile = {
      uid: codeId,
      codeId: codeId,
      lcid: fallbackLcid,
      ndid: fallbackLcid,
      displayName: fbUser.displayName || fallbackLcid,
      email: fbUser.email || (candidateEmails && candidateEmails[0]) || '',
      photoURL: getUserAvatarUrl(fbUser.photoURL, fbUser.displayName || fallbackLcid),
      role: codeId === '0000' ? 'admin' : 'member',
      adminLevel: codeId === '0000' ? 'owner' : null,
      teacherTier: 'standard',
      isVerifiedTeacher: false,
      eduRole: 'student',
      status: 'active',
    };

    if (db && firestoreMod) {
      try {
        // Ghi DUY NHẤT vào users/{codeId} và lcids/{cleanLcid}
        const userDocRef = firestoreMod.doc(db, 'users', codeId);
        await firestoreMod.setDoc(userDocRef, { ...profile, fbUid: fbUser.uid }, { merge: true });
        const lcidDocRef = firestoreMod.doc(db, 'lcids', cleanLcid);
        await firestoreMod.setDoc(lcidDocRef, { codeId, uid: codeId, fbUid: fbUser.uid, lcid: fallbackLcid, email: profile.email }, { merge: true });
      } catch (_) {}
    }
  }

  // Sync session immediately
  syncUserProfile(profile, fbUser);

  return profile;
}

/**
 * 3. Login with Google Popup
 */
export async function loginWithGoogle(): Promise<LCUser> {
  const auth = getFirebaseAuthInstance();
  const db = (window as any).firebaseFirestore;
  const authMod = await getAuthModule();
  const firestoreMod = await getFirestoreModule();

  // Ensure Firebase Auth session is persisted across browser reloads
  try {
    if (auth && authMod.setPersistence && authMod.browserLocalPersistence) {
      await authMod.setPersistence(auth, authMod.browserLocalPersistence);
    }
  } catch (_) {}

  const provider = new authMod.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });

  let userCredential;
  try {
    userCredential = await authMod.signInWithPopup(auth, provider);
  } catch (err: any) {
    if (err.code === 'auth/popup-closed-by-user') {
      throw new Error('Bạn đã đóng cửa sổ đăng nhập Google trước khi hoàn tất.');
    } else if (err.code === 'auth/popup-blocked') {
      throw new Error('Trình duyệt đã chặn popup đăng nhập. Vui lòng cho phép popup và thử lại.');
    }
    throw new Error(err.message || 'Đăng nhập với Google thất bại.');
  }

  const fbUser = userCredential.user;

  // 1. Phân giải CodeID chính thức (bắt đầu từ 0000, tuyệt đối không dùng UID)
  let codeId: string | null = null;
  const rawEmail = (fbUser.email || '').trim().toLowerCase();
  const derivedLcid = (rawEmail.split('@')[0] || `user_${fbUser.uid.substring(0, 6)}`).replace(/[^a-zA-Z0-9_.]/g, '');
  const cleanLcid = derivedLcid.toLowerCase();
  const chosenName = fbUser.displayName || derivedLcid;

  if (isValidCodeId(fbUser.uid)) {
    codeId = fbUser.uid;
  }

  if (db && firestoreMod) {
    try {
      // 1. Check if mapping already exists in lcids collection
      const lcidDocRef = firestoreMod.doc(db, 'lcids', cleanLcid);
      const lcidSnap = await withTimeout(firestoreMod.getDoc(lcidDocRef), 1500);
      if (lcidSnap && lcidSnap.exists && lcidSnap.exists()) {
        const ld = lcidSnap.data();
        if (isValidCodeId(ld.codeId)) codeId = ld.codeId;
      }

      // 2. Check if a user with this email already exists in users collection
      if (!codeId && rawEmail) {
        const q = firestoreMod.query(firestoreMod.collection(db, 'users'), firestoreMod.where('email', '==', rawEmail));
        const qSnap = await withTimeout(firestoreMod.getDocs(q), 1500);
        if (!qSnap.empty) {
          const existingDoc = qSnap.docs[0].data();
          if (isValidCodeId(existingDoc.codeId)) codeId = existingDoc.codeId;
        }
      }

      // 3. Check if a user with this fbUid already exists in users collection
      if (!codeId && fbUser.uid) {
        const qUid = firestoreMod.query(firestoreMod.collection(db, 'users'), firestoreMod.where('fbUid', '==', fbUser.uid));
        const qUidSnap = await withTimeout(firestoreMod.getDocs(qUid), 1500);
        if (!qUidSnap.empty) {
          const existingDoc = qUidSnap.docs[0].data();
          if (isValidCodeId(existingDoc.codeId)) codeId = existingDoc.codeId;
        }
      }

      // 4. Only if truly new, allocate a new CodeID
      if (!codeId) {
        codeId = await allocateNextCodeId(db, firestoreMod);
      }
    } catch (_) {
      if (!codeId) codeId = '0000';
    }
  }

  if (!codeId) codeId = '0000';

  // 2. Tải hồ sơ người dùng DUY NHẤT từ users/{codeId}
  let profile: LCUser | null = null;
  if (db && firestoreMod) {
    try {
      const canSnap = await withTimeout(firestoreMod.getDoc(firestoreMod.doc(db, 'users', codeId)), 1500);
      if (canSnap && canSnap.exists && canSnap.exists()) {
        profile = { ...(canSnap.data() as LCUser), uid: codeId, codeId };
      }
    } catch (_) {}
  }

  if (!profile) {
    profile = {
      uid: codeId,
      codeId: codeId,
      lcid: derivedLcid,
      ndid: derivedLcid,
      displayName: chosenName,
      email: rawEmail,
      photoURL: getUserAvatarUrl(fbUser.photoURL, chosenName || derivedLcid),
      role: codeId === '0000' ? 'admin' : 'member',
      adminLevel: codeId === '0000' ? 'owner' : null,
      teacherTier: 'standard',
      isVerifiedTeacher: false,
      eduRole: 'student',
      status: 'active',
    };

    if (db && firestoreMod) {
      try {
        // Ghi DUY NHẤT vào users/{codeId} và lcids/{cleanLcid}
        const canDocRef = firestoreMod.doc(db, 'users', codeId);
        await firestoreMod.setDoc(canDocRef, { ...profile, fbUid: fbUser.uid }, { merge: true });
        const lcidDocRef = firestoreMod.doc(db, 'lcids', cleanLcid);
        await firestoreMod.setDoc(lcidDocRef, { uid: codeId, codeId: codeId, fbUid: fbUser.uid, lcid: derivedLcid, email: rawEmail }, { merge: true });
      } catch (_) {}
    }
  }

  syncUserProfile(profile, fbUser);
  return profile;
}

/**
 * 4. Sign Out
 */
export async function logoutUser(): Promise<void> {
  const auth = (window as any).firebaseAuth;
  const authMod = await getAuthModule();

  if (auth && authMod && authMod.signOut) {
    try {
      await authMod.signOut(auth);
    } catch (err) {
      console.warn('[lceduAuthService] SignOut warning:', err);
    }
  }

  try {
    sessionStorage.removeItem('nd_auth_just_logged_in');
    sessionStorage.removeItem('nd_canonical_session_id');
    localStorage.removeItem('nd_user');
  } catch (_) {}

  // Dispatch logout event
  window.dispatchEvent(
    new CustomEvent('nd-auth-state-changed', {
      detail: {
        state: 'unauthenticated',
        codeId: null,
        firebaseUser: null,
        profile: null,
      },
    })
  );
}

/**
 * 5. Get current active user from memory or localStorage
 */
export function getCurrentUser(): LCUser | null {
  try {
    const raw = localStorage.getItem('nd_user');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && (parsed.uid || parsed.codeId)) {
        return parsed as LCUser;
      }
    }
  } catch (_) {}
  return null;
}
