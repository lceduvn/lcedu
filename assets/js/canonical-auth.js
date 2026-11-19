/**
 * LC Edu — Canonical Auth Client Adapter
 * Direct Firebase Auth & Firestore Client SDK Adapter for lcedu-vn.
 */

(function (window) {
  'use strict';

  let _currentAuthState = 'loading'; // 'loading' | 'authenticated' | 'unauthenticated' | 'error'
  let _currentCodeId = null;
  let _currentFirebaseUser = null;
  let _currentUserProfile = null;
  let _isAuthenticating = false;
  const _listeners = new Set();

  // Fast synchronous hydration from local storage
  try {
    const _cachedRaw = typeof localStorage !== 'undefined' ? localStorage.getItem('nd_user') : null;
    if (_cachedRaw) {
      const _cached = JSON.parse(_cachedRaw);
      if (_cached && (_cached.codeId || _cached.uid)) {
        _currentCodeId = _cached.codeId || _cached.uid;
        _currentUserProfile = _cached;
        _currentAuthState = 'authenticated';
      }
    }
  } catch (_) {}

  function getFirebaseAuth() {
    return window.firebaseAuth || (window.firebase && window.firebase.auth && window.firebase.auth()) || null;
  }

  function getFirebaseFirestore() {
    return window.firebaseFirestore || (window.firebase && window.firebase.firestore && window.firebase.firestore()) || null;
  }

  function _withTimeout(promise, ms = 1200) {
    return Promise.race([
      promise,
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))
    ]);
  }

  function _getCurrentSessionId() {
    try {
      let sId = sessionStorage.getItem('nd_canonical_session_id');
      if (!sId) {
        sId = `ses_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
        sessionStorage.setItem('nd_canonical_session_id', sId);
      }
      return sId;
    } catch {
      return `ses_${Date.now()}_temp`;
    }
  }

  function _notifyStateChange() {
    const payload = {
      state: _currentAuthState,
      codeId: _currentCodeId,
      firebaseUser: _currentFirebaseUser,
      profile: _currentUserProfile,
    };
    _listeners.forEach((callback) => {
      try {
        callback(payload);
      } catch (err) {
        console.error('[CanonicalAuth] Error in auth listener callback:', err);
      }
    });
    window.dispatchEvent(new CustomEvent('nd-auth-state-changed', { detail: payload }));
  }

  async function _resolveCodeIdForAuthUser(user) {
    if (!user) return null;
    if (isValidCodeId(user.uid)) return user.uid;
    const db = getFirebaseFirestore();
    if (!db) return null;
    try {
      const { doc, getDoc, collection, query, where, getDocs } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
      const rawEmail = (user.email || '').trim().toLowerCase();
      const derivedLcid = (rawEmail.split('@')[0] || '').replace(/[^a-zA-Z0-9_.]/g, '').toLowerCase();

      // 1. Direct query in lcids collection where email == rawEmail (PUBLIC READ)
      if (rawEmail) {
        try {
          const qLcidEmail = query(collection(db, 'lcids'), where('email', '==', rawEmail));
          const snap = await _withTimeout(getDocs(qLcidEmail), 2500);
          if (snap && !snap.empty) {
            const d = snap.docs[0].data();
            if (isValidCodeId(d.codeId)) return d.codeId;
            if (isValidCodeId(d.uid)) return d.uid;
          }
        } catch (_) {}
      }

      // 2. Direct query in lcids collection where fbUid == user.uid
      if (user.uid) {
        try {
          const qLcidUid = query(collection(db, 'lcids'), where('fbUid', '==', user.uid));
          const snap = await _withTimeout(getDocs(qLcidUid), 2500);
          if (snap && !snap.empty) {
            const d = snap.docs[0].data();
            if (isValidCodeId(d.codeId)) return d.codeId;
            if (isValidCodeId(d.uid)) return d.uid;
          }
        } catch (_) {}
      }

      // 3. Check lcids/{derivedLcid}
      if (derivedLcid) {
        try {
          const lcidSnap = await _withTimeout(getDoc(doc(db, 'lcids', derivedLcid)), 2000);
          if (lcidSnap && lcidSnap.exists && lcidSnap.exists()) {
            const ld = lcidSnap.data();
            if (isValidCodeId(ld.codeId)) return ld.codeId;
            if (isValidCodeId(ld.uid)) return ld.uid;
          }
        } catch (_) {}
      }

      // 4. Query users collection where email == rawEmail
      if (rawEmail) {
        try {
          const qEmail = query(collection(db, 'users'), where('email', '==', rawEmail));
          const qEmailSnap = await _withTimeout(getDocs(qEmail), 2500);
          if (qEmailSnap && !qEmailSnap.empty) {
            const uDoc = qEmailSnap.docs[0].data();
            if (isValidCodeId(uDoc.codeId)) return uDoc.codeId;
          }
        } catch (_) {}
      }

      // 5. Query users collection where fbUid == user.uid
      if (user.uid) {
        try {
          const qUid = query(collection(db, 'users'), where('fbUid', '==', user.uid));
          const qUidSnap = await _withTimeout(getDocs(qUid), 2500);
          if (qUidSnap && !qUidSnap.empty) {
            const uDoc = qUidSnap.docs[0].data();
            if (isValidCodeId(uDoc.codeId)) return uDoc.codeId;
          }
        } catch (_) {}
      }
    } catch (e) {
      console.warn('[CanonicalAuth] Error resolving codeId for auth user:', e);
    }
    return null;
  }

  async function _resolveProfileFromFirestore(codeId) {
    const db = getFirebaseFirestore();
    if (!db || !isValidCodeId(codeId)) return null;
    try {
      if (typeof db.collection === 'function') {
        const snap = await _withTimeout(db.collection('users').doc(codeId).get(), 1500);
        if (snap.exists) return snap.data();
      } else if (window.getDoc && window.doc) {
        const snap = await _withTimeout(window.getDoc(window.doc(db, 'users', codeId)), 1500);
        if (snap.exists()) return snap.data();
      } else {
        const { doc, getDoc } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
        const snap = await _withTimeout(getDoc(doc(db, 'users', codeId)), 1500);
        if (snap.exists()) return snap.data();
      }
    } catch (err) {
      console.warn('[CanonicalAuth] Firestore profile load skipped or timed out:', err.message);
    }
    return null;
  }

  function _syncLegacyPresentationStorage(profile, firebaseUser) {
    if (!profile && !firebaseUser) {
      try {
        let hasAccounts = false;
        if (window.NDAccounts || window.LCAccounts) {
          const list = (window.NDAccounts || window.LCAccounts).getAllAccounts();
          if (Array.isArray(list) && list.length > 0) hasAccounts = true;
        }
        if (!hasAccounts) {
          localStorage.removeItem('nd_user');
          localStorage.removeItem('lc_user');
        }
      } catch {}
      return;
    }

    const _avatarColors = ['#0284c7', '#2563eb', '#4f46e5', '#7c3aed', '#059669', '#0d9488', '#d97706', '#e11d48'];
    function _generateInitialsAvatar(nameOrLcid) {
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

    function _resolveUserAvatar(photoURL, nameOrLcid) {
      if (photoURL && typeof photoURL === 'string') {
        const trimmed = photoURL.trim();
        if (trimmed && !trimmed.includes('/assets/images/logo.') && !trimmed.endsWith('logo.svg') && !trimmed.endsWith('logo.png')) {
          return trimmed;
        }
      }
      return _generateInitialsAvatar(nameOrLcid);
    }
    const canonicalCodeId = profile ? profile.codeId : '';
    const resolvedName = profile ? (profile.displayName || profile.name || profile.lcid || profile.ndid) : '';
    const legacyPayload = {
      uid: canonicalCodeId,
      codeId: canonicalCodeId,
      lcid: profile ? profile.lcid || profile.ndid : '',
      ndid: profile ? profile.ndid || profile.lcid : '',
      displayName: profile ? (profile.displayName || profile.name) : 'Thành viên LC Edu',
      name: profile ? profile.name : '',
      email: profile ? profile.email : '',
      photoURL: profile ? _resolveUserAvatar(profile.photoURL, resolvedName) : _resolveUserAvatar(null, 'LC'),
      role: profile ? (profile.role || 'member') : 'member',
      adminLevel: profile ? profile.adminLevel : null,
      status: profile ? profile.status : 'active',
      eduRole: profile ? (profile.eduRole || 'student') : 'student',
      teacherTier: profile ? (profile.teacherTier || 'standard') : 'standard',
      isVerifiedTeacher: Boolean(profile?.isVerifiedTeacher || profile?.teacherTier === 'verified'),
      verifiedTeacher: Boolean(profile?.verifiedTeacher || profile?.isVerifiedTeacher),
    };

    try {
      if ((window.LCAccounts || window.NDAccounts) && typeof (window.LCAccounts || window.NDAccounts).saveAccount === 'function') {
        (window.LCAccounts || window.NDAccounts).saveAccount(legacyPayload, true);
      } else {
        localStorage.setItem('lc_user', JSON.stringify(legacyPayload)); localStorage.setItem('nd_user', JSON.stringify(legacyPayload));
      }
    } catch {}
  }

  async function _initAuthBootstrap() {
    const auth = getFirebaseAuth();
    if (!auth) {
      window.addEventListener('firebase-ready', _initAuthBootstrap, { once: true });
      return;
    }

    const authCallback = async (user) => {
      if (!user) {
        if (_isAuthenticating) return;

        // BẢO VỆ PHIÊN ĐĂNG NHẬP: Kiểm tra thông tin đã lưu trong máy (localStorage, NDAccounts, LCAccounts)
        let localProfile = _currentUserProfile;
        if (!localProfile) {
          try {
            const rawUser = localStorage.getItem('nd_user') || localStorage.getItem('lc_user');
            if (rawUser) localProfile = JSON.parse(rawUser);
          } catch (_) {}
        }
        if (!localProfile && (window.NDAccounts || window.LCAccounts)) {
          try {
            localProfile = (window.NDAccounts || window.LCAccounts).getActiveAccount();
          } catch (_) {}
        }

        if (localProfile && (localProfile.codeId || localProfile.uid || localProfile.lcid)) {
          _currentAuthState = 'authenticated';
          _currentCodeId = localProfile.codeId || localProfile.uid;
          _currentUserProfile = localProfile;
          _syncLegacyPresentationStorage(localProfile, null);
          _notifyStateChange();
          return;
        }

        // Người dùng thực sự chưa từng đăng nhập hoặc đã bấm Đăng xuất rõ ràng
        _currentAuthState = 'unauthenticated';
        _currentCodeId = null;
        _currentFirebaseUser = null;
        _currentUserProfile = null;
        _syncLegacyPresentationStorage(null, null);
        _notifyStateChange();
        return;
      }

      // Authoritative CodeID resolution
      let codeId = await _resolveCodeIdForAuthUser(user);

      if (!codeId) {
        const db = getFirebaseFirestore();
        if (db) {
          try {
            codeId = await _allocateNextCodeId(db);
          } catch (_) {
            codeId = '0000';
          }
        } else {
          codeId = '0000';
        }
      }

      _currentFirebaseUser = user;
      _currentCodeId = codeId;

      let profile = null;
      try {
        const rawCached = localStorage.getItem('nd_user');
        if (rawCached) {
          const parsed = JSON.parse(rawCached);
          if (parsed && parsed.codeId === codeId) {
            profile = parsed;
          }
        }
      } catch (_) {}

      // Luôn truy vấn Firestore users/{codeId} để đồng bộ quyền mới nhất (admin/owner/verified)
      const freshFirestore = await _resolveProfileFromFirestore(codeId);
      if (freshFirestore) {
        profile = profile ? { ...profile, ...freshFirestore, codeId, uid: codeId } : { ...freshFirestore, codeId, uid: codeId };
      }

      if (!profile) {
        const rawEmail = (user.email || '').trim().toLowerCase();
        const derivedLcid = (rawEmail.split('@')[0] || `user_${codeId}`).replace(/[^a-zA-Z0-9_.]/g, '');
        profile = {
          codeId: codeId,
          uid: codeId,
          fbUid: user.uid,
          lcid: derivedLcid,
          ndid: derivedLcid,
          displayName: user.displayName || derivedLcid,
          name: user.displayName || derivedLcid,
          email: rawEmail,
          photoURL: _resolveUserAvatar(user.photoURL, user.displayName || derivedLcid),
          role: codeId === '0000' ? 'admin' : 'member',
          adminLevel: codeId === '0000' ? 'owner' : null,
          eduRole: 'student',
          teacherTier: 'standard',
          isVerifiedTeacher: false,
          status: 'active',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };

        const db = getFirebaseFirestore();
        if (db) {
          try {
            const { doc, setDoc } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
            // Ghi DUY NHẤT vào users/{codeId} và lcids/{derivedLcid}
            await setDoc(doc(db, 'users', codeId), profile, { merge: true });
            await setDoc(doc(db, 'lcids', derivedLcid.toLowerCase()), {
              codeId,
              uid: codeId,
              fbUid: user.uid,
              lcid: derivedLcid,
              email: rawEmail,
              updatedAt: new Date().toISOString()
            }, { merge: true });
          } catch (_) {}
        }
      }

      // Kiểm tra Firebase Auth custom claims & Force refresh nếu claims chưa có
      try {
        if (typeof user.getIdTokenResult === 'function') {
          let tokenRes = await user.getIdTokenResult();
          if ((!tokenRes?.claims?.codeId || !tokenRes?.claims?.role) && typeof user.getIdToken === 'function') {
            await user.getIdToken(true);
            tokenRes = await user.getIdTokenResult();
          }
          if (tokenRes?.claims?.adminLevel) {
            profile.adminLevel = tokenRes.claims.adminLevel;
          }
          if (tokenRes?.claims?.role) {
            profile.role = tokenRes.claims.role;
          }
          if (tokenRes?.claims?.isVerifiedTeacher) {
            profile.isVerifiedTeacher = true;
            profile.teacherTier = 'verified';
          }
        }
      } catch (_) {}

      _currentUserProfile = profile;
      _currentAuthState = 'authenticated';
      _syncLegacyPresentationStorage(profile, user);
      _notifyStateChange();

      // Realtime listener DUY NHẤT trên users/{codeId}
      const db = getFirebaseFirestore();
      if (db) {
        try {
          const { doc, onSnapshot } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
          if (_userDocRealtimeUnsub) _userDocRealtimeUnsub();
          _userDocRealtimeUnsub = onSnapshot(doc(db, 'users', codeId), (snap) => {
            if (snap && snap.exists && (typeof snap.exists === 'function' ? snap.exists() : snap.exists)) {
              const fresh = snap.data();
              _currentUserProfile = {
                ..._currentUserProfile,
                ...fresh,
                uid: codeId,
                codeId: codeId,
                role: fresh.role || _currentUserProfile?.role || 'member',
                adminLevel: fresh.adminLevel || _currentUserProfile?.adminLevel || null,
                eduRole: fresh.eduRole || _currentUserProfile?.eduRole || 'student',
                isVerifiedTeacher: Boolean(fresh.isVerifiedTeacher || fresh.teacherTier === 'verified'),
                teacherTier: fresh.teacherTier || (fresh.isVerifiedTeacher ? 'verified' : 'standard'),
              };
              _syncLegacyPresentationStorage(_currentUserProfile, user);
              _notifyStateChange();
            }
          });
        } catch (_) {}
      }
    };

    if (typeof auth.onAuthStateChanged === 'function') {
      return auth.onAuthStateChanged(authCallback);
    } else if (window.onAuthStateChanged) {
      return window.onAuthStateChanged(auth, authCallback);
    } else {
      try {
        const { onAuthStateChanged } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js");
        return onAuthStateChanged(auth, authCallback);
      } catch (err) {
        console.error('[CanonicalAuth] Could not bind onAuthStateChanged:', err);
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', _initAuthBootstrap);
  } else {
    _initAuthBootstrap();
  }

  /**
   * Resolves an identifier (LCID, CodeID, or Email) to authentic Firebase Auth email candidates.
   * Strict rule: Cấm tuyệt đối thông tin ảo hoặc tự gắn đuôi @lcedu.vn.
   */
  async function _resolveIdentifierToEmails(rawId) {
    const raw = (rawId || '').trim();
    if (!raw) return [];

    const candidateEmails = [];
    const normalized = raw.toLowerCase();
    const db = getFirebaseFirestore();

    // Case 1: Identifier is an email address
    if (raw.includes('@')) {
      candidateEmails.push(normalized);
      if (raw !== normalized && !candidateEmails.includes(raw)) {
        candidateEmails.push(raw);
      }

      // 1a. If user typed email like "nhatdang@gmail.com" or "kim286@gmail.com",
      // the prefix before '@' may be an LCID whose registered email is different (e.g. nhatdang10.nd@gmail.com, kimanhtran2777@gmail.com)
      const prefix = normalized.split('@')[0].replace(/[^a-z0-9_.]/g, '');
      if (prefix && db) {
        try {
          let lcidData = null;
          if (typeof db.collection === 'function') {
            const snap = await _withTimeout(db.collection('lcids').doc(prefix).get(), 1800);
            if (snap.exists) lcidData = snap.data();
          } else {
            const { doc, getDoc } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
            const snap = await _withTimeout(getDoc(doc(db, 'lcids', prefix)), 1800);
            if (snap && snap.exists && snap.exists()) lcidData = snap.data();
          }

          if (lcidData && lcidData.email && lcidData.email.includes('@')) {
            const actualEmail = lcidData.email.trim();
            if (!candidateEmails.includes(actualEmail)) {
              candidateEmails.unshift(actualEmail); // Prioritize authentic registered email
            }
          }
        } catch (_) {}
      }

      // 1b. Query lcids where email == normalized
      if (db) {
        try {
          if (typeof db.collection === 'function') {
            const snap = await _withTimeout(db.collection('lcids').where('email', '==', normalized).limit(1).get(), 1800);
            if (!snap.empty) {
              const ld = snap.docs[0].data();
              if (ld.email && !candidateEmails.includes(ld.email.trim())) {
                candidateEmails.unshift(ld.email.trim());
              }
            }
          } else {
            const { collection, query, where, getDocs } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
            const q = query(collection(db, 'lcids'), where('email', '==', normalized));
            const snap = await _withTimeout(getDocs(q), 1800);
            if (!snap.empty) {
              const ld = snap.docs[0].data();
              if (ld.email && !candidateEmails.includes(ld.email.trim())) {
                candidateEmails.unshift(ld.email.trim());
              }
            }
          }
        } catch (_) {}
      }

      return candidateEmails;
    }

    // Case 2: Identifier is an LCID or CodeID
    const cleanId = raw.toLowerCase();

    if (db) {
      try {
        let resolvedEmail = null;

        // 1. Check lcids collection first (public read permitted in firestore.rules)
        let lcidData = null;
        try {
          if (typeof db.collection === 'function') {
            const snap = await _withTimeout(db.collection('lcids').doc(cleanId).get(), 1800);
            if (snap.exists) lcidData = snap.data();
          } else {
            const { doc, getDoc } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
            const snap = await _withTimeout(getDoc(doc(db, 'lcids', cleanId)), 1800);
            if (snap.exists && snap.exists()) lcidData = snap.data();
          }
        } catch (_) {}

        if (lcidData) {
          if (lcidData.email && lcidData.email.includes('@')) {
            resolvedEmail = lcidData.email.trim();
          } else if (lcidData.codeId || lcidData.uid) {
            const targetId = lcidData.codeId || lcidData.uid;
            const userProfile = await _resolveProfileFromFirestore(targetId);
            if (userProfile && (userProfile.email || userProfile.recoveryEmail)) {
              resolvedEmail = (userProfile.email || userProfile.recoveryEmail).trim();
            }
          }
        }

        // 2. If raw is a CodeID (like 0000, 0001, 0005)
        if (!resolvedEmail && /^\d{4,}$/.test(raw)) {
          const userProfile = await _resolveProfileFromFirestore(raw);
          if (userProfile && (userProfile.email || userProfile.recoveryEmail)) {
            resolvedEmail = (userProfile.email || userProfile.recoveryEmail).trim();
          }
        }

        if (resolvedEmail && !candidateEmails.includes(resolvedEmail)) {
          candidateEmails.push(resolvedEmail);
        }
      } catch (err) {
        console.warn('[CanonicalAuth] Identifier resolution notice:', err);
      }
    }

    // 3. Fallback: Only actual registered email patterns from user database
    const cleanAlnum = cleanId.replace(/[^a-z0-9_.]/g, '');
    const gmailEmail = `${cleanAlnum}@gmail.com`;
    if (!candidateEmails.includes(gmailEmail)) candidateEmails.push(gmailEmail);

    return candidateEmails;
  }

  /**
   * Canonical CodeID pure helpers (Phase 01-C1)
   * Principle:
   * - Counter path: counters/code_ids
   * - Internal state: nextNumericValue (starts at 0)
   * - Allocation sequence: 0000, 0001, ..., 9999, 10000, 10001, ...
   * - 0000 to 9999 is zero-padded to 4 digits
   * - >= 10000 expands naturally without fixed max length and without padding
   */
  function formatCodeId(num) {
    if (typeof num !== 'number' || !Number.isFinite(num) || num < 0) return '0000';
    const intVal = Math.floor(num);
    if (intVal < 10000) return String(intVal).padStart(4, '0');
    return String(intVal);
  }

  function isValidCodeId(codeId) {
    if (!codeId || typeof codeId !== 'string') return false;
    if (!/^\d{4,}$/.test(codeId)) return false;
    if (codeId.length > 4 && codeId.startsWith('0')) return false;
    return true;
  }

  async function _allocateNextCodeId(db) {
    if (!db) return '0000';
    try {
      const { doc, runTransaction } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
      const counterRef = doc(db, 'counters', 'code_ids');
      if (typeof runTransaction === 'function') {
        const codeId = await runTransaction(db, async (transaction) => {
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
        return codeId;
      }
    } catch (_) {}

    try {
      const { doc, getDoc, setDoc } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
      const counterRef = doc(db, 'counters', 'code_ids');
      const snap = await _withTimeout(getDoc(counterRef), 1200);
      let nextVal = 0;
      if (snap && snap.exists && snap.exists()) {
        const d = snap.data() || {};
        if (typeof d.nextNumericValue === 'number' && Number.isFinite(d.nextNumericValue)) {
          nextVal = Math.floor(d.nextNumericValue);
        }
      }
      const codeId = formatCodeId(nextVal);
      setDoc(counterRef, {
        nextNumericValue: nextVal + 1,
        updatedAt: new Date().toISOString()
      }, { merge: true }).catch(() => {});
      return codeId;
    } catch (_) {
      return '0000';
    }
  }

  /**
   * Canonical Auth API Object
   */
  const canonicalAuth = {
    onAuthStateChanged(callback) {
      if (typeof callback !== 'function') return () => {};
      _listeners.add(callback);
      callback({
        state: _currentAuthState,
        codeId: _currentCodeId,
        firebaseUser: _currentFirebaseUser,
        profile: _currentUserProfile,
      });
      return () => _listeners.delete(callback);
    },

    getState() {
      return _currentAuthState;
    },

    getCurrentCodeId() {
      return _currentCodeId;
    },

    getCurrentUser() {
      return _currentFirebaseUser;
    },

    getUserProfile() {
      return _currentUserProfile;
    },

    getCurrentProfile() {
      return _currentUserProfile;
    },

    async refreshUserProfile() {
      if (!_currentCodeId) return null;
      const profile = await _resolveProfileFromFirestore(_currentCodeId);
      if (profile) {
        _currentUserProfile = profile;
        _syncLegacyPresentationStorage(profile, _currentFirebaseUser);
        _notifyStateChange();
      }
      return _currentUserProfile;
    },

    /**
     * Authenticates with LCID or Email directly via Firebase Auth on lcedu-vn.
     */
    async login(arg1, arg2) {
      _isAuthenticating = true;
      try {
        let identifier = '';
        let password = '';
        if (typeof arg1 === 'object' && arg1 !== null) {
          identifier = arg1.identifier || arg1.email || arg1.lcid || arg1.ndid || '';
          password = arg1.password || '';
        } else {
          identifier = arg1 || '';
          password = arg2 || '';
        }

        const rawId = (identifier || '').trim();
        if (!rawId || !password) {
          throw new Error('Vui lòng nhập đầy đủ tài khoản (LCID hoặc Email) và mật khẩu.');
        }

        const auth = getFirebaseAuth();
        if (!auth) {
          throw new Error('Firebase Auth chưa sẵn sàng trên trình duyệt.');
        }

        try {
          const { setPersistence, browserLocalPersistence } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js");
          if (auth && setPersistence && browserLocalPersistence) {
            await setPersistence(auth, browserLocalPersistence);
          }
        } catch (_) {}

        let cred = null;
        let lastAuthErr = null;

        // 1. Try server-side authority API first (Vite local dev or Vercel production)
        try {
          const res = await _withTimeout(
            fetch('/api/auth?action=loginUser', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ identifier: rawId, password }),
            }),
            3000
          );

          if (res.ok) {
            const rawText = await res.text();
            let data = null;
            try {
              data = rawText ? JSON.parse(rawText) : null;
            } catch (_) {}

            if (data && data.success && data.customToken) {
              const { signInWithCustomToken } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js");
              cred = await signInWithCustomToken(auth, data.customToken);
            } else if (data && data.error) {
              if (data.error.code === 'ACCOUNT_LOCKED') {
                throw new Error('Tài khoản đã bị tạm khóa do nhập sai mật khẩu quá 5 lần.');
              } else if (data.error.code === 'ACCOUNT_DISABLED' || data.error.code === 'ACCOUNT_BANNED') {
                throw new Error('Tài khoản đã bị vô hiệu hóa hoặc khóa quyền truy cập.');
              }
            }
          }
        } catch (fetchErr) {
          if (fetchErr.message && (fetchErr.message.includes('tạm khóa') || fetchErr.message.includes('vô hiệu hóa'))) {
            throw fetchErr;
          }
        }

        // 2. Client-side direct Firebase Auth fallback
        if (!cred) {
          const { signInWithEmailAndPassword, fetchSignInMethodsForEmail } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js");

          // Resolve identifier (LCID, CodeID, or Email) to actual candidate emails
          const targetEmails = await _resolveIdentifierToEmails(rawId);

          if (!targetEmails || targetEmails.length === 0) {
            throw new Error(`Không tìm thấy tài khoản tương ứng với "${rawId}". Vui lòng kiểm tra lại LCID hoặc Email.`);
          }

          let attemptedEmail = targetEmails[0];
          for (const targetEmail of targetEmails) {
            try {
              attemptedEmail = targetEmail;
              cred = await signInWithEmailAndPassword(auth, targetEmail, password);
              if (cred) break;
            } catch (authErr) {
              lastAuthErr = authErr;
              if (authErr.code === 'auth/wrong-password' || authErr.code === 'auth/invalid-credential' || authErr.code === 'auth/invalid-login-credentials') {
                // Will evaluate after trying all candidate emails
              } else if (authErr.code === 'auth/too-many-requests') {
                throw new Error('Đăng nhập thất bại quá nhiều lần. Vui lòng thử lại sau ít phút.');
              }
            }
          }

          if (!cred) {
            // Check if this account is registered via Google provider only
            if (attemptedEmail) {
              try {
                const methods = await fetchSignInMethodsForEmail(auth, attemptedEmail);
                if (methods && methods.includes('google.com') && !methods.includes('password')) {
                  throw new Error(`Tài khoản (${attemptedEmail}) được đăng ký bằng Google. Vui lòng nhấn nút "Đăng nhập với Google" bên dưới, hoặc sử dụng tính năng "Quên mật khẩu" để tạo mật khẩu đăng nhập trực tiếp.`);
                }
              } catch (methodErr) {
                if (methodErr.message && methodErr.message.includes('Google')) {
                  throw methodErr;
                }
              }
            }

            if (lastAuthErr && (lastAuthErr.code === 'auth/wrong-password' || lastAuthErr.code === 'auth/invalid-credential' || lastAuthErr.code === 'auth/invalid-login-credentials')) {
              throw new Error('Mật khẩu không chính xác. Vui lòng kiểm tra lại hoặc nhấn Quên mật khẩu.');
            }
            throw new Error('Tài khoản hoặc mật khẩu không chính xác. Vui lòng kiểm tra lại.');
          }
        }

        const fbUser = cred.user;

        // Auto self-heal: Ensure lcids has the user's authentic Firebase Auth email
        try {
          const db = getFirebaseFirestore();
          if (db && fbUser.email) {
            const { doc, setDoc } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
            const cleanId = (rawId.includes('@') ? rawId.split('@')[0] : rawId).toLowerCase();
            if (cleanId) {
              setDoc(doc(db, 'lcids', cleanId), {
                email: fbUser.email,
                updatedAt: new Date().toISOString()
              }, { merge: true }).catch(() => {});
            }
          }
        } catch (_) {}

        let codeId = await _resolveCodeIdForAuthUser(fbUser);
        const fallbackLcid = (rawId.includes('@') ? rawId.split('@')[0] : rawId).replace(/[^a-zA-Z0-9_.]/g, '');
        const cleanLcid = fallbackLcid.toLowerCase();

        if (!codeId) {
          const db = getFirebaseFirestore();
          if (db) {
            try {
              const { doc, getDoc } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
              const lcidSnap = await getDoc(doc(db, 'lcids', cleanLcid));
              if (lcidSnap.exists && lcidSnap.exists()) {
                const ld = lcidSnap.data();
                if (isValidCodeId(ld.codeId)) codeId = ld.codeId;
              }
            } catch (_) {}
          }
        }

        if (!codeId) {
          const db = getFirebaseFirestore();
          codeId = db ? await _allocateNextCodeId(db) : '0000';
        }

        let profile = await _resolveProfileFromFirestore(codeId);

        if (!profile) {
          profile = {
            codeId: codeId,
            uid: codeId,
            fbUid: fbUser.uid,
            lcid: fallbackLcid,
            ndid: fallbackLcid,
            displayName: fbUser.displayName || fallbackLcid,
            name: fbUser.displayName || fallbackLcid,
            email: fbUser.email || (targetEmails ? targetEmails[0] : ''),
            photoURL: _resolveUserAvatar(fbUser.photoURL, fbUser.displayName || fallbackLcid),
            role: codeId === '0000' ? 'admin' : 'member',
            adminLevel: codeId === '0000' ? 'owner' : null,
            eduRole: 'student',
            status: 'active',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };

          const db = getFirebaseFirestore();
          if (db) {
            try {
              const { doc, setDoc } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
              // Lưu DUY NHẤT theo users/{codeId}
              await setDoc(doc(db, 'users', codeId), profile, { merge: true });
              await setDoc(doc(db, 'lcids', cleanLcid), {
                codeId,
                uid: codeId,
                fbUid: fbUser.uid,
                lcid: fallbackLcid,
                email: profile.email,
                updatedAt: new Date().toISOString(),
              }, { merge: true });
            } catch (_) {}
          }
        }

        _currentAuthState = 'authenticated';
        _currentCodeId = codeId;
        _currentFirebaseUser = fbUser;
        _currentUserProfile = profile;
        _syncLegacyPresentationStorage(profile, fbUser);

        try {
          sessionStorage.setItem('nd_auth_just_logged_in', Date.now().toString());
        } catch (_) {}

        _notifyStateChange();

        return {
          success: true,
          codeId: codeId,
          user: profile,
        };
      } finally {
        _isAuthenticating = false;
      }
    },

    /**
     * Registers a new account directly via Firebase Auth on lcedu-vn.
     */
    async register({ lcid, ndid, password, email, name, displayName }) {
      _isAuthenticating = true;
      try {
        const chosenId = (lcid || ndid || '').trim();
        if (!chosenId) {
          throw new Error('Vui lòng nhập mã tài khoản LCID.');
        }

        if (!/^[a-zA-Z0-9_.]+$/.test(chosenId)) {
          throw new Error('LCID chỉ được chứa chữ cái (không dấu), chữ số, dấu gạch dưới (_) và dấu chấm (.).');
        }

        if (chosenId.length < 3) {
          throw new Error('LCID phải có độ dài tối thiểu từ 3 ký tự trở lên.');
        }

        if (!password || password.length < 6) {
          throw new Error('Mật khẩu bảo mật phải có ít nhất 6 ký tự.');
        }

        const auth = getFirebaseAuth();
        if (!auth) {
          throw new Error('Firebase Auth chưa sẵn sàng trên trình duyệt.');
        }

        const { signInWithCustomToken, signInWithEmailAndPassword, createUserWithEmailAndPassword } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js");

        if (!email || !email.includes('@')) {
          throw new Error('Vui lòng cung cấp địa chỉ email thật để bảo mật và xác thực tài khoản.');
        }
        const targetEmail = email.trim();
        const resolvedDisplayName = displayName || name || chosenId;

        let serverAllocated = null;

        // 1. Try server API to create user in Firebase Auth with UID === CodeID (0000, 0001, ...)
        try {
          const res = await fetch('/api/auth?action=registerUser', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ndid: chosenId,
              lcid: chosenId,
              password,
              displayName: resolvedDisplayName,
              email: targetEmail,
            }),
          });

          // SAFE PARSE: prevent "Unexpected end of JSON input" on empty/HTML responses
          const rawText = await res.text();
          let data = null;
          try {
            data = rawText ? JSON.parse(rawText) : null;
          } catch (_) {}

          if (res.ok && data && data.success) {
            serverAllocated = data;
          } else if (data && data.error) {
            throw new Error(data.error.message || 'Đăng ký không thành công.');
          }
        } catch (fetchErr) {
          if (fetchErr.message && !fetchErr.message.includes('json') && !fetchErr.message.includes('fetch') && !fetchErr.message.includes('Failed to') && !fetchErr.message.includes('Unexpected')) {
            throw fetchErr;
          }
          console.warn('[CanonicalAuth] Server registration endpoint not available, falling back to direct Firebase client registration:', fetchErr);
        }

        let fbUser;
        let allocatedCodeId;
        let role = 'member';
        let adminLevel = null;
        let teacherTier = 'standard';
        let isVerifiedTeacher = false;

        if (serverAllocated) {
          // 2a. Server authority succeeded: sign in with custom token
          let cred;
          try {
            cred = await signInWithCustomToken(auth, serverAllocated.customToken);
          } catch (tokenErr) {
            console.warn('[CanonicalAuth] CustomToken fallback to Email/Password:', tokenErr);
            cred = await signInWithEmailAndPassword(auth, targetEmail, password);
          }
          fbUser = cred.user;
          allocatedCodeId = serverAllocated.codeId;
          role = serverAllocated.user?.role || 'member';
          adminLevel = serverAllocated.user?.adminLevel || null;
          teacherTier = serverAllocated.user?.teacherTier || 'standard';
          isVerifiedTeacher = Boolean(serverAllocated.user?.isVerifiedTeacher);
        } else {
          // 2b. Direct client fallback (when running on static hosting without server API)
          const db = getFirebaseFirestore();
          if (!db) {
            throw new Error('Cơ sở dữ liệu Firestore chưa sẵn sàng.');
          }

          const { doc, getDoc, setDoc } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");

          // Check LCID uniqueness in lcids/{chosenId}
          const lcidRef = doc(db, 'lcids', chosenId.toLowerCase());
          const lcidSnap = await getDoc(lcidRef);
          if (lcidSnap.exists && lcidSnap.exists()) {
            throw new Error('Tên tài khoản LCID đã tồn tại, vui lòng chọn tên khác.');
          }

          // Allocate sequential CodeID via Firestore counter
          allocatedCodeId = await _allocateNextCodeId(db);

          // Create Firebase Auth user
          let cred;
          try {
            cred = await createUserWithEmailAndPassword(auth, targetEmail, password);
          } catch (authErr) {
            if (authErr.code === 'auth/email-already-in-use') {
              throw new Error('Tên tài khoản hoặc email đã được sử dụng.');
            }
            throw new Error(authErr.message || 'Không thể tạo tài khoản xác thực.');
          }

          fbUser = cred.user;

          // If first user (0000), set as Admin/Owner
          if (allocatedCodeId === '0000') {
            role = 'admin';
            adminLevel = 'owner';
            teacherTier = 'verified';
            isVerifiedTeacher = true;
          }

          // Write Firestore records
          const nowIso = new Date().toISOString();
          const userDoc = {
            codeId: allocatedCodeId,
            uid: allocatedCodeId,
            fbUid: fbUser.uid,
            lcid: chosenId,
            ndid: chosenId,
            displayName: resolvedDisplayName,
            name: resolvedDisplayName,
            email: targetEmail,
            photoURL: _resolveUserAvatar(fbUser.photoURL, resolvedDisplayName || chosenId),
            role,
            adminLevel,
            eduRole: 'student',
            teacherTier,
            isVerifiedTeacher,
            status: 'active',
            createdAt: nowIso,
            updatedAt: nowIso,
          };

          // Ghi dữ liệu DUY NHẤT vào users/{allocatedCodeId} và lcids/{chosenId}
          await setDoc(doc(db, 'users', allocatedCodeId), userDoc, { merge: true });
          await setDoc(lcidRef, { codeId: allocatedCodeId, uid: allocatedCodeId, fbUid: fbUser.uid, lcid: chosenId, email: targetEmail, createdAt: nowIso });
        }

        const profile = {
          uid: allocatedCodeId,
          codeId: allocatedCodeId,
          lcid: chosenId,
          ndid: chosenId,
          displayName: resolvedDisplayName,
          name: resolvedDisplayName,
          email: targetEmail,
          photoURL: _resolveUserAvatar(fbUser.photoURL, resolvedDisplayName || chosenId),
          role,
          adminLevel,
          eduRole: 'student',
          teacherTier,
          isVerifiedTeacher,
          status: 'active',
        };

        _currentAuthState = 'authenticated';
        _currentCodeId = allocatedCodeId;
        _currentFirebaseUser = fbUser;
        _currentUserProfile = profile;
        _syncLegacyPresentationStorage(profile, fbUser);

        try {
          sessionStorage.setItem('nd_auth_just_logged_in', Date.now().toString());
        } catch (_) {}

        _notifyStateChange();

        return {
          success: true,
          codeId: allocatedCodeId,
          user: profile,
        };
      } finally {
        _isAuthenticating = false;
      }
    },

    /**
     * Signs in with Google using standard Firebase Auth popup and creates/syncs Firestore user.
     */
    async loginWithGoogle() {
      _isAuthenticating = true;
      try {
        const auth = getFirebaseAuth();
        if (!auth) {
          throw new Error('Firebase Auth chưa sẵn sàng trên trình duyệt.');
        }

        const { GoogleAuthProvider, signInWithPopup } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js");

        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });

        const cred = await signInWithPopup(auth, provider);
        const fbUser = cred.user;

        let codeId = await _resolveCodeIdForAuthUser(fbUser);
        const rawEmail = (fbUser.email || '').trim().toLowerCase();
        const derivedLcid = (rawEmail.split('@')[0] || `user_${fbUser.uid.substring(0, 6)}`).replace(/[^a-zA-Z0-9_.]/g, '');
        const cleanLcid = derivedLcid.toLowerCase();

        if (!codeId) {
          const db = getFirebaseFirestore();
          if (db) {
            try {
              const { doc, getDoc } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
              const lcidSnap = await getDoc(doc(db, 'lcids', cleanLcid));
              if (lcidSnap.exists && lcidSnap.exists()) {
                const ld = lcidSnap.data();
                if (isValidCodeId(ld.codeId)) codeId = ld.codeId;
              }
            } catch (_) {}
          }
        }

        if (!codeId) {
          const db = getFirebaseFirestore();
          codeId = db ? await _allocateNextCodeId(db) : '0000';
        }

        let profile = await _resolveProfileFromFirestore(codeId);

        if (!profile) {
          const chosenName = fbUser.displayName || derivedLcid;
          profile = {
            codeId: codeId,
            uid: codeId,
            fbUid: fbUser.uid,
            lcid: derivedLcid,
            ndid: derivedLcid,
            displayName: chosenName,
            name: chosenName,
            email: rawEmail,
            photoURL: _resolveUserAvatar(fbUser.photoURL, chosenName || derivedLcid),
            role: codeId === '0000' ? 'admin' : 'member',
            adminLevel: codeId === '0000' ? 'owner' : null,
            eduRole: 'student',
            teacherTier: 'standard',
            isVerifiedTeacher: false,
            status: 'active',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };

          const db = getFirebaseFirestore();
          if (db) {
            try {
              const { doc, setDoc } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
              // Lưu DUY NHẤT theo users/{codeId}
              await setDoc(doc(db, 'users', codeId), profile, { merge: true });
              await setDoc(doc(db, 'lcids', cleanLcid), {
                codeId,
                uid: codeId,
                fbUid: fbUser.uid,
                lcid: derivedLcid,
                email: rawEmail,
                updatedAt: new Date().toISOString(),
              }, { merge: true });
            } catch (err) {
              console.warn('[CanonicalAuth] Google user sync warning:', err);
            }
          }
        }

        _currentAuthState = 'authenticated';
        _currentCodeId = codeId;
        _currentFirebaseUser = fbUser;
        _currentUserProfile = profile;
        _syncLegacyPresentationStorage(profile, fbUser);

        try {
          sessionStorage.setItem('nd_auth_just_logged_in', Date.now().toString());
        } catch (_) {}

        _notifyStateChange();

        return {
          success: true,
          codeId: codeId,
          user: profile,
        };
      } finally {
        _isAuthenticating = false;
      }
    },

    /**
     * Signs out the current user session.
     */
    async logout() {
      const auth = getFirebaseAuth();
      if (auth) {
        try {
          if (typeof auth.signOut === 'function') {
            await auth.signOut();
          } else {
            const { signOut } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js");
            await signOut(auth);
          }
        } catch (e) {
          console.warn('[CanonicalAuth] SignOut warning:', e);
        }
      }

      try {
        sessionStorage.removeItem('nd_auth_just_logged_in');
        sessionStorage.removeItem('nd_canonical_session_id');
        localStorage.removeItem('nd_user');
      } catch (_) {}

      _currentAuthState = 'unauthenticated';
      _currentCodeId = null;
      _currentFirebaseUser = null;
      _currentUserProfile = null;
      _syncLegacyPresentationStorage(null, null);
      _notifyStateChange();
    },

    /**
     * Password recovery via Firebase Auth email reset
     */
    /**
     * Change user password with dual-tier support (Server API + Client Firebase Auth).
     */
    async changePassword({ currentPassword, newPassword }) {
      const auth = getFirebaseAuth();
      if (!auth || !auth.currentUser) {
        throw new Error('Yêu cầu phiên đăng nhập hợp lệ để đổi mật khẩu.');
      }
      if (!newPassword || newPassword.length < 6) {
        throw new Error('Mật khẩu mới phải có ít nhất 6 ký tự.');
      }

      const fbUser = auth.currentUser;
      let token = null;
      try {
        token = await fbUser.getIdToken();
      } catch (_) {}

      // 1. Try server API
      let serverUpdated = false;
      if (token) {
        try {
          const res = await _withTimeout(
            fetch('/api/auth?action=changePassword', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
              },
              body: JSON.stringify({ currentPassword, newPassword }),
            }),
            3000
          );
          const data = await res.json().catch(() => null);
          if (res.ok && data && data.success) {
            serverUpdated = true;
          } else if (data && data.error) {
            throw new Error(data.error.message || 'Đổi mật khẩu không thành công.');
          }
        } catch (serverErr) {
          if (serverErr.message && !serverErr.message.includes('fetch') && !serverErr.message.includes('Failed to') && !serverErr.message.includes('timeout')) {
            throw serverErr;
          }
        }
      }

      // 2. Direct client fallback with Firebase Auth
      if (!serverUpdated) {
        const { updatePassword, EmailAuthProvider, reauthenticateWithCredential, linkWithCredential } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js");
        const hasPassword = fbUser.providerData && fbUser.providerData.some(p => p.providerId === 'password');

        if (hasPassword) {
          if (currentPassword && fbUser.email) {
            try {
              const credential = EmailAuthProvider.credential(fbUser.email, currentPassword);
              await reauthenticateWithCredential(fbUser, credential);
            } catch (reauthErr) {
              if (reauthErr.code === 'auth/wrong-password' || reauthErr.code === 'auth/invalid-credential') {
                throw new Error('Mật khẩu hiện tại không chính xác.');
              }
            }
          }
          await updatePassword(fbUser, newPassword);
        } else {
          // Account registered via Google: link email/password credentials directly
          if (fbUser.email) {
            try {
              const credential = EmailAuthProvider.credential(fbUser.email, newPassword);
              await linkWithCredential(fbUser, credential);
            } catch (linkErr) {
              if (linkErr.code === 'auth/provider-already-linked') {
                await updatePassword(fbUser, newPassword);
              } else {
                throw linkErr;
              }
            }
          } else {
            await updatePassword(fbUser, newPassword);
          }
        }
      }

      return { success: true };
    },

    async requestPasswordReset(identifier) {
      const auth = getFirebaseAuth();
      if (!auth) throw new Error('Firebase Auth chưa sẵn sàng.');

      const { sendPasswordResetEmail } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js");

      const targetEmails = await _resolveIdentifierToEmails(identifier);
      const targetEmail = targetEmails[0] || identifier.trim();

      await sendPasswordResetEmail(auth, targetEmail);
      return { success: true, email: targetEmail };
    },

    async registerCurrentSession() {
      return null;
    },

    mapError(err) {
      if (!err) return 'Đã xảy ra lỗi không xác định.';
      const code = err.code || '';
      const msg = err.message || '';

      switch (code) {
        case 'auth/invalid-credential':
        case 'auth/user-not-found':
        case 'auth/wrong-password':
          return 'Tài khoản (LCID hoặc Email) hoặc mật khẩu không chính xác.';
        case 'auth/email-already-in-use':
          return 'Tài khoản hoặc Email này đã tồn tại trong hệ thống.';
        case 'auth/popup-closed-by-user':
          return 'Bạn đã đóng cửa sổ đăng nhập Google trước khi hoàn tất.';
        case 'auth/popup-blocked':
          return 'Trình duyệt đã chặn cửa sổ popup. Vui lòng cấp quyền mở popup cho trang.';
        case 'auth/too-many-requests':
          return 'Bạn đang gửi yêu cầu quá nhanh. Vui lòng chờ ít phút và thử lại.';
        case 'auth/weak-password':
          return 'Mật khẩu phải có ít nhất 6 ký tự.';
        default:
          if (msg.includes('network') || msg.includes('Failed to fetch')) {
            return 'Không thể kết nối máy chủ Firebase. Vui lòng kiểm tra lại mạng.';
          }
          return msg || 'Đã xảy ra sự cố. Vui lòng thử lại sau.';
      }
    },
  };

  window.canonicalAuth = canonicalAuth;

})(window);
