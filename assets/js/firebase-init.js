/**
 * LC Edu — Firebase SDK Initializer
 *
 * Tác dụng:
 *   • Khởi tạo Firebase App, Auth, Firestore và Realtime Database cho LC Edu (lcedu-vn).
 *   • Cung cấp các instance window.firebaseApp, window.firebaseAuth, window.firebaseFirestore.
 *   • Lắng nghe onAuthStateChanged để đồng bộ thông tin phiên vào localStorage ('nd_user') và (window.LCAccounts || window.NDAccounts).
 *   • Đảm bảo không bao giờ tự ý đăng xuất người dùng hợp lệ, truy vấn Firestore có timeout 1200ms an toàn.
 */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signInAnonymously, signInWithCustomToken, setPersistence, browserLocalPersistence } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getDatabase } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";
import { getFirestore, doc, getDoc, setDoc, serverTimestamp, query, collection, orderBy, limit, getDocs, runTransaction, where } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

async function initEduFirebase() {
    if (typeof EDU_CONFIG === 'undefined') {
        console.error("EDU_CONFIG is missing. Cannot init Firebase.");
        return;
    }

    const keys = (typeof getEduKeys === 'function') ? await getEduKeys() : {};

    const firebaseConfig = {
        apiKey: keys.firebase || EDU_CONFIG.firebaseApiKey,
        authDomain: keys.fbAuthDomain || EDU_CONFIG.firebaseAuthDomain,
        databaseURL: keys.fbDatabaseURL || EDU_CONFIG.firebaseDatabaseURL,
        projectId: keys.fbProjectId || EDU_CONFIG.firebaseProjectId,
        storageBucket: keys.fbStorageBucket || EDU_CONFIG.firebaseStorageBucket,
        messagingSenderId: keys.fbMessagingSenderId || EDU_CONFIG.firebaseMessagingSenderId,
        appId: keys.fbAppId || EDU_CONFIG.firebaseAppId,
        measurementId: keys.fbMeasurementId || EDU_CONFIG.firebaseMeasurementId
    };

    const effectiveApiKey = keys.firebase || EDU_CONFIG.firebaseApiKey;
    const effectiveAppId = keys.fbAppId || EDU_CONFIG.firebaseAppId;
    if (typeof isSet === 'function' && (!isSet(effectiveApiKey) || !isSet(effectiveAppId))) {
        console.warn('Firebase credentials missing or contain placeholders. Skipping Firebase initialization.');
        window.dispatchEvent(new Event('firebase-missing'));
        return;
    }

    try {
        const app = initializeApp(firebaseConfig);
        const auth = getAuth(app);
        try {
            setPersistence(auth, browserLocalPersistence).catch(() => {});
        } catch (_) {}
        const db = getDatabase(app);
        const firestore = getFirestore(app);

        // Export globally to window
        window.firebaseApp = app;
        window.firebaseAuth = auth;
        window.firebaseDb = db;
        window.firebaseFirestore = firestore;
        window.signInWithCustomToken = signInWithCustomToken;
        window.onAuthStateChanged = onAuthStateChanged;
        window.doc = doc;
        window.getDoc = getDoc;
        window.setDoc = setDoc;
        window.collection = collection;

        // Ensure test environment guard is loaded across all pages
        if (!document.getElementById('lc-test-env-guard-script') && !window.LCTestEnvironment) {
            const guardScript = document.createElement('script');
            guardScript.id = 'lc-test-env-guard-script';
            guardScript.src = '/assets/js/test-environment-guard.js';
            guardScript.defer = true;
            document.head.appendChild(guardScript);
        }

        // Bridge helper methods onto auth instance for universal compatibility
        if (!auth.onAuthStateChanged) {
            auth.onAuthStateChanged = (cb) => onAuthStateChanged(auth, cb);
        }
        if (!auth.signOut) {
            auth.signOut = async () => {
                const { signOut } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js");
                return signOut(auth);
            };
        }

        // Auto sync user role & profile with LC Edu navigation & storage
        // Fetch role safely from Firestore with timeout to prevent hanging
        onAuthStateChanged(auth, async (user) => {
            if (user) {
                let role = 'member', eduRole = 'student', adminLevel = null, teacherTier = 'standard', isVerifiedTeacher = false, lcid = '', ndid = '', fullname = '', photoURL = '', grade = 'Khác', yob = null, codeId = '', customGeminiKey = '';

                // Read existing local cache for fast initial state
                try {
                    const raw = localStorage.getItem('nd_user');
                    if (raw) {
                        const old = JSON.parse(raw);
                        role = old.role || 'member';
                        adminLevel = old.adminLevel || null;
                        teacherTier = old.teacherTier || 'standard';
                        isVerifiedTeacher = Boolean(old.isVerifiedTeacher);
                        eduRole = old.eduRole || 'student';
                        lcid = old.lcid || old.ndid || '';
                        ndid = old.ndid || old.lcid || '';
                        fullname = old.displayName || old.fullname || '';
                        photoURL = old.photoURL || '';
                        grade = old.grade || 'Khác';
                        yob = old.yob || null;
                        codeId = old.codeId || '';
                        customGeminiKey = old.customGeminiKey || '';
                    }
                } catch (_) {}

                const isNumericCodeId = (v) => typeof v === 'string' && /^\d{4,}$/.test(v) && !(v.length > 4 && v.startsWith('0'));
                let targetCodeId = isNumericCodeId(codeId) ? codeId : null;

                if (!targetCodeId && isNumericCodeId(user.uid)) {
                    targetCodeId = user.uid;
                }

                // Resolve target CodeID from lcids index if not cached
                if (!targetCodeId && user.email) {
                    try {
                        const rawEmail = (user.email || '').trim().toLowerCase();
                        const prefix = (rawEmail.split('@')[0] || '').replace(/[^a-zA-Z0-9_.]/g, '').toLowerCase();

                        // 1. Look up lcids collection where email == rawEmail
                        const qLcid = query(collection(firestore, 'lcids'), where('email', '==', rawEmail));
                        const lcidSnap = await Promise.race([
                            getDocs(qLcid),
                            new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 2000))
                        ]);
                        if (lcidSnap && !lcidSnap.empty) {
                            const ld = lcidSnap.docs[0].data();
                            if (isNumericCodeId(ld.codeId)) targetCodeId = ld.codeId;
                            else if (isNumericCodeId(ld.uid)) targetCodeId = ld.uid;
                        }

                        // 2. Look up lcids/{prefix}
                        if (!targetCodeId && prefix) {
                            const pSnap = await Promise.race([
                                getDoc(doc(firestore, 'lcids', prefix)),
                                new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 1500))
                            ]);
                            if (pSnap && pSnap.exists && pSnap.exists()) {
                                const ld = pSnap.data();
                                if (isNumericCodeId(ld.codeId)) targetCodeId = ld.codeId;
                                else if (isNumericCodeId(ld.uid)) targetCodeId = ld.uid;
                            }
                        }
                    } catch (_) {}
                }

                if (!targetCodeId && user.uid) {
                    try {
                        const qUid = query(collection(firestore, 'lcids'), where('fbUid', '==', user.uid));
                        const uidSnap = await Promise.race([
                            getDocs(qUid),
                            new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 2000))
                        ]);
                        if (uidSnap && !uidSnap.empty) {
                            const ld = uidSnap.docs[0].data();
                            if (isNumericCodeId(ld.codeId)) targetCodeId = ld.codeId;
                            else if (isNumericCodeId(ld.uid)) targetCodeId = ld.uid;
                        }
                    } catch (_) {}
                }

                // Fetch fresh profile from Firestore users/{targetCodeId} with 2000ms timeout
                if (targetCodeId) {
                    try {
                        const fetchTimeout = new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 2000));
                        const snap = await Promise.race([
                            getDoc(doc(firestore, 'users', targetCodeId)),
                            fetchTimeout
                        ]);

                        if (snap && snap.exists && snap.exists()) {
                            const data = snap.data();
                            const rawRole = data.role || 'student';
                            const rawSubrole = data.subrole || '';

                            if (rawRole === 'admin') {
                                role = 'admin';
                            } else {
                                role = 'member';
                            }

                            adminLevel = data.adminLevel || null;
                            teacherTier = data.teacherTier || (data.isVerifiedTeacher ? 'verified' : 'standard');
                            isVerifiedTeacher = Boolean(data.isVerifiedTeacher || data.teacherTier === 'verified');

                            eduRole = data.eduRole || '';
                            if (!eduRole) {
                                if (rawRole === 'admin') {
                                    eduRole = rawSubrole || 'student';
                                } else if (rawRole === 'teacher') {
                                    eduRole = 'teacher';
                                } else {
                                    eduRole = 'student';
                                }
                            }

                            // Rule #2: Preserve RAW string from DB
                            lcid = data.lcid || data.ndid || lcid;
                            ndid = data.ndid || data.lcid || ndid;
                            fullname = data.fullname || data.displayName || fullname;
                            photoURL = data.photoURL || user.photoURL || photoURL;
                            grade = data.grade || grade;
                            yob = data.yob || yob;
                            if (data.codeId && isNumericCodeId(data.codeId)) {
                                codeId = data.codeId;
                            } else {
                                codeId = targetCodeId;
                            }
                            customGeminiKey = data.customGeminiKey || customGeminiKey;
                        }
                    } catch (e) {
                        // Timeout or offline: gracefully use cached or derived info
                    }
                }

                // Check custom claims from token & auto refresh if missing
                try {
                    if (typeof user.getIdTokenResult === 'function') {
                        let tokenRes = await user.getIdTokenResult();
                        if ((!tokenRes?.claims?.codeId || !tokenRes?.claims?.role) && typeof user.getIdToken === 'function') {
                            await user.getIdToken(true);
                            tokenRes = await user.getIdTokenResult();
                        }
                        if (tokenRes?.claims?.adminLevel) {
                            adminLevel = tokenRes.claims.adminLevel;
                        }
                        if (tokenRes?.claims?.role) {
                            role = tokenRes.claims.role;
                        }
                        if (tokenRes?.claims?.isVerifiedTeacher) {
                            isVerifiedTeacher = true;
                            teacherTier = 'verified';
                        }
                    }
                } catch (_) {}

                // Deterministic fallback if not resolved from DB
                if (!lcid && !ndid) {
                    if (user.email && user.email.includes('@')) {
                        const prefix = user.email.split('@')[0];
                        lcid = prefix;
                        ndid = prefix;
                    } else {
                        lcid = user.displayName || 'user';
                        ndid = lcid;
                    }
                } else if (!lcid) {
                    lcid = ndid;
                } else if (!ndid) {
                    ndid = lcid;
                }

                const _avatarColors = ['#0284c7', '#2563eb', '#4f46e5', '#7c3aed', '#059669', '#0d9488', '#d97706', '#e11d48'];
                function _resolveAvatarInitials(pUrl, nameOrLcid) {
                    if (pUrl && typeof pUrl === 'string') {
                        const trimmed = pUrl.trim();
                        if (trimmed && !trimmed.includes('/assets/images/logo.') && !trimmed.endsWith('logo.svg') && !trimmed.endsWith('logo.png')) {
                            return trimmed;
                        }
                    }
                    const clean = String(nameOrLcid || 'LC').trim();
                    const parts = clean.split(/\s+/).filter(Boolean);
                    let text = 'LC';
                    if (parts.length >= 2) {
                        text = (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
                    } else if (clean) {
                        text = clean.slice(0, 2).toUpperCase();
                    }
                    let hash = 0;
                    for (let i = 0; i < clean.length; i++) {
                        hash = (hash << 5) - hash + clean.charCodeAt(i);
                        hash |= 0;
                    }
                    const bg = _avatarColors[Math.abs(hash) % _avatarColors.length];
                    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100"><rect width="100" height="100" rx="50" fill="${bg}"/><text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle" fill="#ffffff" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="38" font-weight="700" letter-spacing="1">${text}</text></svg>`;
                    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
                }

                if (!fullname) fullname = user.displayName || lcid || 'Thành viên LC Edu';
                photoURL = _resolveAvatarInitials(photoURL || user.photoURL, fullname || lcid);

                // Resolve final sequential CodeID: strictly ^[0-9]{4,}$
                const finalCodeId = isNumericCodeId(codeId) ? codeId : (isNumericCodeId(targetCodeId) ? targetCodeId : '0000');

                // Save session into localStorage & (window.LCAccounts || window.NDAccounts)
                const sessionData = {
                    uid: finalCodeId,
                    codeId: finalCodeId,
                    lcid: lcid,
                    ndid: ndid,
                    displayName: fullname,
                    name: fullname,
                    email: user.email || '',
                    photoURL: photoURL,
                    role: role,
                    adminLevel: adminLevel,
                    eduRole: eduRole,
                    teacherTier: teacherTier,
                    isVerifiedTeacher: isVerifiedTeacher,
                    verifiedTeacher: isVerifiedTeacher,
                    grade: grade,
                    yob: yob,
                    customGeminiKey: customGeminiKey
                };
                localStorage.setItem('lc_user', JSON.stringify(sessionData)); localStorage.setItem('nd_user', JSON.stringify(sessionData));

                if ((window.LCAccounts || window.NDAccounts) && typeof (window.LCAccounts || window.NDAccounts).saveAccount === 'function') {
                    (window.LCAccounts || window.NDAccounts).saveAccount(sessionData, true);
                }

                // Dispatch global events to inform React navbar and apps
                window.dispatchEvent(new CustomEvent('lc-auth-state-changed', { detail: { state: 'authenticated', codeId: sessionData.codeId, firebaseUser: user, profile: sessionData } })); window.dispatchEvent(new CustomEvent('nd-auth-state-changed', {
                    detail: {
                        state: 'authenticated',
                        codeId: sessionData.codeId,
                        firebaseUser: user,
                        profile: sessionData
                    }
                }));
                window.dispatchEvent(new CustomEvent('nd_auth_changed', { detail: sessionData }));

            } else {
                // Bảo vệ phiên đăng nhập: Kiểm tra xem thiết bị đã có tài khoản đã lưu hay chưa
                let localProfile = null;
                try {
                    const raw = localStorage.getItem('nd_user') || localStorage.getItem('lc_user');
                    if (raw) localProfile = JSON.parse(raw);
                } catch (_) {}

                if (!localProfile && (window.NDAccounts || window.LCAccounts)) {
                    try {
                        localProfile = (window.NDAccounts || window.LCAccounts).getActiveAccount();
                    } catch (_) {}
                }

                if (localProfile && (localProfile.codeId || localProfile.uid || localProfile.lcid)) {
                    // Còn dữ liệu đăng nhập trong máy -> Duy trì trạng thái authenticated
                    window.dispatchEvent(new CustomEvent('lc-auth-state-changed', {
                        detail: { state: 'authenticated', codeId: localProfile.codeId || localProfile.uid, profile: localProfile }
                    }));
                    window.dispatchEvent(new CustomEvent('nd-auth-state-changed', {
                        detail: { state: 'authenticated', codeId: localProfile.codeId || localProfile.uid, profile: localProfile }
                    }));
                    window.dispatchEvent(new CustomEvent('nd_auth_changed', { detail: localProfile }));
                } else {
                    const localAccounts = localStorage.getItem('nd_accounts') || localStorage.getItem('lc_accounts');
                    if (!localAccounts) {
                        localStorage.removeItem('nd_user');
                        localStorage.removeItem('lc_user');
                        localStorage.removeItem('nd_active_index');
                    }
                    window.dispatchEvent(new CustomEvent('lc-auth-state-changed', { detail: { state: 'unauthenticated', codeId: null, profile: null } }));
                    window.dispatchEvent(new CustomEvent('nd-auth-state-changed', {
                        detail: { state: 'unauthenticated', codeId: null, profile: null }
                    }));
                }
            }
        });

        console.log("🔥 Firebase Modular SDK Initialized for LC Edu");
        window.dispatchEvent(new Event('firebase-ready'));
    } catch (err) {
        console.error("Firebase init error", err);
    }
}

// Export loadDynamicLessons for pages to fetch exams from Firestore
window.loadDynamicLessons = async function(firestore) {
    if (!firestore) return;
    try {
        const { collection, getDocs, query, orderBy } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js');
        if (typeof window.quizList === 'undefined') {
            window.quizList = [];
        }

        // Exams are loaded directly from their single source-of-truth collection.
        const quizSnapshot = await getDocs(collection(firestore, 'quizzes'));
        quizSnapshot.forEach(quizDoc => {
            const quiz = quizDoc.data() || {};
            const quizData = quiz.quizData || quiz;
            const id = quizDoc.id;
            const catalogItem = {
                id,
                quizId: id,
                type: 'quiz',
                title: quiz.title || quiz.eduspaceV3?.exam?.title || quizData.title || id,
                description: quiz.description || quiz.eduspaceV3?.exam?.description || quizData.description || '',
                class: quiz.class || quiz.grade || quizData.class || quizData.grade || '',
                subject: quiz.subject || quizData.subject || '',
                duration: quiz.duration || quiz.eduspaceV3?.exam?.durationMinutes || quizData.duration || 45,
                tag: quiz.tag || '',
                isHot: !!quiz.isHot,
                isComingSoon: !!quiz.isComingSoon
            };
            const existingIndex = window.quizList.findIndex(item => String(item.id).toLowerCase() === id.toLowerCase());
            if (existingIndex === -1) window.quizList.push(catalogItem);
            else window.quizList[existingIndex] = { ...window.quizList[existingIndex], ...catalogItem };
        });

        // Keep lesson content separate; old quiz rows in this collection are legacy pointers only.
        const lessonSnapshot = await getDocs(query(collection(firestore, 'eduspace_lessons'), orderBy('createdAt', 'desc')));
        lessonSnapshot.forEach(lessonDoc => {
            const data = lessonDoc.data() || {};
            if (data.type === 'quiz' || data.quizId) return;
            if (window.quizList.some(item => String(item.id).toLowerCase() === String(data.id || lessonDoc.id).toLowerCase())) return;
            window.quizList.push({ id: data.id || lessonDoc.id, ...data });
        });
        console.log("🔥 Loaded dynamic lessons from Firestore:", window.quizList.length);
    } catch(e) {
        console.error("Lỗi khi tải bài học động từ Firebase:", e);
    }
};

// Khởi chạy khi script được tải
initEduFirebase();
