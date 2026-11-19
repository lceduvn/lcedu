/**
 * test-environment-guard.js
 * 
 * Quản lý & Bảo vệ Môi trường Web cho LC Edu:
 *   - Web Thử Nghiệm: lcedu-vn.web.app
 *   - Web Công Khai:  lceduvn.web.app
 * 
 * Nguyên tắc:
 *   1. Trang /admin/owner trên CẢ HAI DOMAIN (lceduvn.web.app và lcedu-vn.web.app) LUÔN MỞ 24/7,
 *      không bao giờ bị chặn để Owner có thể bật tắt bản thân hoặc bật tắt chéo bất cứ lúc nào.
 *   2. Hỗ trợ bật/tắt độc lập:
 *      - Staging (lcedu-vn.web.app)
 *      - Production (lceduvn.web.app)
 *   3. Khi một site bị TẮT:
 *      - Khách và người dùng thường ở bất kì trang nào của site đó đều nhận màn hình thông báo:
 *        "Quay lại sau nhé bạn yêu, chúng mình đang nâng cấp để cho bạn một môi trường học tập thật tốt!"
 *        kèm sticker động lặp đi lặp lại (Pixabay 2498).
 *      - Owner không bị chặn, có Floating Bar ở góc trên màn hình cho phép bật/tắt chéo hoặc bản thân ngay tại trang đó.
 */
(function () {
  'use strict';

  var DEFAULT_MESSAGE = 'Quay lại sau nhé bạn yêu, chúng mình đang nâng cấp để cho bạn một môi trường học tập thật tốt!';
  var DEFAULT_STICKER = 'https://cdn.pixabay.com/animation/2022/12/05/15/23/15-23-06-837_512.gif';
  var LOCAL_STICKER = '/assets/images/maintenance.gif';

  var _envData = {
    staging: {
      active: true,
      domain: 'lcedu-vn.web.app',
      name: 'Web Thử nghiệm',
      maintenanceMessage: DEFAULT_MESSAGE,
      stickerUrl: DEFAULT_STICKER
    },
    production: {
      active: true,
      domain: 'lceduvn.web.app',
      name: 'Web Công khai',
      maintenanceMessage: DEFAULT_MESSAGE,
      stickerUrl: DEFAULT_STICKER
    },
    testEnvironmentActive: true,
    publicEnvironmentActive: true,
    updatedAt: null,
    updatedBy: null
  };

  var _overlayEl = null;
  var _ownerBarEl = null;
  var _ownerMenuEl = null;
  var _firestoreUnsub = null;
  var _rtdbRef = null;

  /* ─── Styles ─────────────────────────────────────────────────────────── */
  var GUARD_CSS = [
    '#lc-test-env-overlay{',
      'position:fixed;inset:0;z-index:2147483646;',
      'background:linear-gradient(135deg,rgba(15,23,42,0.96) 0%,rgba(30,58,138,0.97) 100%);',
      'backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);',
      'display:flex;align-items:center;justify-content:center;padding:20px;',
      'font-family:"Nunito",system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;',
      'animation:lcEnvFadeIn .35s cubic-bezier(0.16,1,0.3,1);',
    '}',
    '@keyframes lcEnvFadeIn{from{opacity:0;transform:scale(0.97)}to{opacity:1;transform:scale(1)}}',
    '#lc-test-env-overlay .lc-env-card{',
      'background:#ffffff;border-radius:28px;padding:36px 32px 32px;',
      'max-width:480px;width:100%;text-align:center;',
      'box-shadow:0 25px 60px -15px rgba(0,0,0,0.5),0 0 0 1px rgba(255,255,255,0.1);',
      'position:relative;overflow:hidden;',
    '}',
    '#lc-test-env-overlay .lc-env-card::before{',
      'content:"";position:absolute;top:0;left:0;right:0;height:6px;',
      'background:linear-gradient(90deg,#2563eb,#38bdf8,#ec4899,#f59e0b);',
    '}',
    '#lc-test-env-overlay .lc-sticker-box{',
      'width:160px;height:160px;margin:0 auto 20px;',
      'border-radius:24px;background:#f8fafc;',
      'display:flex;align-items:center;justify-content:center;',
      'overflow:hidden;border:2px solid #f1f5f9;',
      'box-shadow:inset 0 2px 6px rgba(0,0,0,0.03);',
    '}',
    '#lc-test-env-overlay .lc-sticker-img{',
      'width:100%;height:100%;object-fit:contain;image-rendering:auto;',
    '}',
    '#lc-test-env-overlay .lc-env-badge{',
      'display:inline-flex;align-items:center;gap:6px;',
      'padding:5px 14px;border-radius:999px;',
      'background:#eff6ff;color:#1d4ed8;',
      'font-size:11.5px;font-weight:800;letter-spacing:0.5px;text-transform:uppercase;',
      'margin-bottom:14px;',
    '}',
    '#lc-test-env-overlay .lc-env-badge-dot{',
      'width:7px;height:7px;border-radius:50%;background:#ef4444;',
      'animation:lcDotPulse 1.5s infinite ease-in-out;',
    '}',
    '@keyframes lcDotPulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:0.3;transform:scale(1.3)}}',
    '#lc-test-env-overlay .lc-env-title{',
      'font-size:20px;font-weight:900;color:#0f172a;',
      'line-height:1.4;margin:0 0 12px;letter-spacing:-0.01em;',
    '}',
    '#lc-test-env-overlay .lc-env-text{',
      'font-size:14.5px;font-weight:600;color:#475569;',
      'line-height:1.65;margin:0 0 24px;',
    '}',
    '#lc-test-env-overlay .lc-env-actions{',
      'display:flex;flex-direction:column;gap:10px;align-items:center;',
    '}',
    '#lc-test-env-overlay .lc-btn-reload{',
      'width:100%;padding:13px 24px;border-radius:16px;',
      'background:linear-gradient(135deg,#2563eb,#1d4ed8);color:#fff;',
      'font-size:13.5px;font-weight:800;border:none;cursor:pointer;',
      'box-shadow:0 8px 20px -4px rgba(37,99,235,0.4);',
      'transition:all .2s ease;display:flex;align-items:center;justify-content:center;gap:8px;',
    '}',
    '#lc-test-env-overlay .lc-btn-reload:hover{transform:translateY(-1px);box-shadow:0 12px 24px -4px rgba(37,99,235,0.5)}',
    '#lc-test-env-overlay .lc-btn-admin{',
      'font-size:12px;font-weight:700;color:#64748b;background:transparent;border:none;',
      'cursor:pointer;text-decoration:underline;padding:6px 12px;transition:color .2s;',
    '}',
    '#lc-test-env-overlay .lc-btn-admin:hover{color:#0f172a}',
    'body.lc-env-locked{overflow:hidden!important}',

    /* Toast Notification for Environment Changes */
    '#lc-env-toast{',
      'position:fixed;top:20px;left:50%;transform:translateX(-50%);z-index:2147483647;',
      'padding:12px 24px;border-radius:16px;',
      'font-family:"Nunito",system-ui,-apple-system,sans-serif;',
      'font-size:13px;font-weight:800;',
      'box-shadow:0 12px 30px rgba(0,0,0,0.35);',
      'display:flex;align-items:center;gap:10px;',
      'animation:lcToastIn .3s cubic-bezier(0.16,1,0.3,1);',
      'pointer-events:none;letter-spacing:0.2px;',
    '}',
    '@keyframes lcToastIn{from{opacity:0;transform:translate(-50%,-12px)}to{opacity:1;transform:translate(-50%,0)}}',
    '#lc-env-toast.lc-toast-success{background:#065f46;color:#ffffff;border:1px solid #10b981}',
    '#lc-env-toast.lc-toast-danger{background:#991b1b;color:#ffffff;border:1px solid #ef4444}'
  ].join('');

  function injectCSS() {
    if (document.getElementById('lc-test-env-css')) return;
    var s = document.createElement('style');
    s.id = 'lc-test-env-css';
    s.textContent = GUARD_CSS;
    document.head.appendChild(s);
  }

  function esc(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /* ─── Determine Current Site ─────────────────────────────────────────── */
  function detectCurrentSite() {
    var host = window.location.hostname.toLowerCase();
    // Web thử nghiệm: lcedu-vn.web.app hoặc lcedu-vn.firebaseapp.com
    if (host.indexOf('lcedu-vn') !== -1) {
      return 'staging';
    }
    // Web công khai: lceduvn.web.app hoặc lceduvn.firebaseapp.com
    if (host.indexOf('lceduvn') !== -1) {
      return 'production';
    }
    // Khi test ở localhost:
    // Nếu có query param ?site=staging hoặc ?site=production
    var search = window.location.search;
    if (search.indexOf('site=production') !== -1) return 'production';
    if (search.indexOf('site=staging') !== -1) return 'staging';
    // Mặc định localhost coi là staging
    return 'staging';
  }

  /* ─── Check /admin/owner Path: LUÔN LUÔN MỞ ──────────────────────────── */
  function isOwnerPath() {
    var p = window.location.pathname.toLowerCase();
    // Trang /admin/owner trên cả 2 site luôn luôn mở để bật tắt nó
    return p.indexOf('/admin/owner') !== -1;
  }

  /* ─── Check Current User Role ────────────────────────────────────────── */
  function getSessionUser() {
    try {
      if ((window.LCAccounts || window.NDAccounts) && typeof (window.LCAccounts || window.NDAccounts).getCurrentAccount === 'function') {
        var acc = (window.LCAccounts || window.NDAccounts).getCurrentAccount();
        if (acc) return acc;
      }
    } catch (e) {}
    try {
      if (window.canonicalAuth && typeof window.canonicalAuth.getCurrentUser === 'function') {
        var u = window.canonicalAuth.getCurrentUser();
        if (u) return u;
      }
    } catch (e) {}
    try {
      var raw = localStorage.getItem('lc_user') || localStorage.getItem('nd_user');
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return null;
  }

  function isUserOwner() {
    var u = getSessionUser();
    if (!u) return false;
    var adminLevel = String(u.adminLevel || '').toLowerCase();
    var role = String(u.role || '').toLowerCase();
    return adminLevel === 'owner' || role === 'owner' || adminLevel === 'admin' || role === 'admin';
  }

  /* ─── Status of Current Site ─────────────────────────────────────────── */
  function isCurrentSiteActive() {
    var site = detectCurrentSite();
    if (site === 'staging') {
      if (_envData.staging && typeof _envData.staging.active !== 'undefined') {
        return _envData.staging.active !== false;
      }
      return _envData.testEnvironmentActive !== false;
    } else {
      if (_envData.production && typeof _envData.production.active !== 'undefined') {
        return _envData.production.active !== false;
      }
      return _envData.publicEnvironmentActive !== false;
    }
  }

  function getCurrentSiteMeta() {
    var site = detectCurrentSite();
    var meta = (site === 'staging') ? _envData.staging : _envData.production;
    return {
      siteKey: site,
      name: (meta && meta.name) || (site === 'staging' ? 'Web Thử nghiệm (lcedu-vn.web.app)' : 'Web Công khai (lceduvn.web.app)'),
      domain: (meta && meta.domain) || (site === 'staging' ? 'lcedu-vn.web.app' : 'lceduvn.web.app'),
      active: isCurrentSiteActive(),
      message: (meta && meta.maintenanceMessage) || DEFAULT_MESSAGE,
      stickerUrl: (meta && meta.stickerUrl) || DEFAULT_STICKER
    };
  }

  /* ─── Overlay Management ─────────────────────────────────────────────── */
  function removeOverlay() {
    if (_overlayEl) {
      _overlayEl.remove();
      _overlayEl = null;
    }
    document.body.classList.remove('lc-env-locked');
  }

  function showMaintenanceOverlay() {
    // 1. Nếu là trang /admin/owner -> LUÔN MỞ, KHÔNG BAO GIỜ HIỂN THỊ OVERLAY
    if (isOwnerPath()) {
      removeOverlay();
      return;
    }

    // 2. Nếu là Owner -> LUÔN ĐƯỢC VÀO DUYỆT BÌNH THƯỜNG
    if (isUserOwner()) {
      removeOverlay();
      return;
    }

    injectCSS();
    var meta = getCurrentSiteMeta();

    if (_overlayEl) {
      var textEl = _overlayEl.querySelector('.lc-env-text');
      if (textEl) textEl.textContent = meta.message || DEFAULT_MESSAGE;
      return;
    }

    document.body.classList.add('lc-env-locked');
    _overlayEl = document.createElement('div');
    _overlayEl.id = 'lc-test-env-overlay';

    _overlayEl.innerHTML = [
      '<div class="lc-env-card">',
        '<div class="lc-env-badge">',
          '<span class="lc-env-badge-dot"></span>',
          '<span>' + esc(meta.name) + '</span>',
        '</div>',
        '<div class="lc-sticker-box">',
          '<img src="' + esc(meta.stickerUrl) + '" ',
               'onerror="if(this.src!=\'' + LOCAL_STICKER + '\')this.src=\'' + LOCAL_STICKER + '\';" ',
               'alt="Đang nâng cấp" class="lc-sticker-img" />',
        '</div>',
        '<h2 class="lc-env-title">Thông báo từ LC Edu</h2>',
        '<p class="lc-env-text">' + esc(meta.message || DEFAULT_MESSAGE) + '</p>',
        '<div class="lc-env-actions">',
          '<button type="button" class="lc-btn-reload" id="lc-env-reload-btn">',
            '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 21h5v-5"/></svg>',
            '<span>Thử tải lại trang</span>',
          '</button>',
        '</div>',
      '</div>'
    ].join('');

    document.body.appendChild(_overlayEl);

    var reloadBtn = document.getElementById('lc-env-reload-btn');
    if (reloadBtn) {
      reloadBtn.addEventListener('click', function () {
        window.location.reload();
      });
    }
  }

  /* ─── Cleanup Floating Bars ─────────────────────────────────────────── */
  function removeOwnerBar() {
    var b = document.getElementById('lc-owner-env-bar');
    if (b) b.remove();
    var p = document.getElementById('lc-owner-env-popover');
    if (p) p.remove();
    if (_ownerBarEl) {
      _ownerBarEl.remove();
      _ownerBarEl = null;
    }
    if (_ownerMenuEl) {
      _ownerMenuEl.remove();
      _ownerMenuEl = null;
    }
  }

  /* ─── Toast Notification Helper ─────────────────────────────────────── */
  function showToast(msg, type) {
    injectCSS();
    var existing = document.getElementById('lc-env-toast');
    if (existing) existing.remove();

    var toast = document.createElement('div');
    toast.id = 'lc-env-toast';
    toast.className = (type === 'danger') ? 'lc-toast-danger' : 'lc-toast-success';
    toast.innerHTML = '<span>' + esc(msg) + '</span>';
    document.body.appendChild(toast);

    setTimeout(function () {
      if (toast && toast.parentNode) {
        toast.style.transition = 'all .3s ease';
        toast.style.opacity = '0';
        toast.style.transform = 'translate(-50%, -10px)';
        setTimeout(function () {
          if (toast && toast.parentNode) toast.remove();
        }, 300);
      }
    }, 4500);
  }

  /* ─── Save Site Status (Bật / Tắt bản thân hoặc bật / tắt chéo) ────── */
  function setSiteStatus(siteKey, newStatus) {
    var db = window.firebaseFirestore;
    var rtdb = window.firebaseDb;
    var u = getSessionUser();

    var nextStagingActive = (siteKey === 'staging') ? newStatus : ((_envData.staging && typeof _envData.staging.active !== 'undefined') ? _envData.staging.active : (_envData.testEnvironmentActive !== false));
    var nextProdActive = (siteKey === 'production') ? newStatus : ((_envData.production && typeof _envData.production.active !== 'undefined') ? _envData.production.active : (_envData.publicEnvironmentActive !== false));

    var payload = {
      staging: {
        active: nextStagingActive,
        domain: 'lcedu-vn.web.app',
        name: 'Web Thử nghiệm (lcedu-vn.web.app)',
        maintenanceMessage: (_envData.staging && _envData.staging.maintenanceMessage) || DEFAULT_MESSAGE,
        stickerUrl: (_envData.staging && _envData.staging.stickerUrl) || DEFAULT_STICKER
      },
      production: {
        active: nextProdActive,
        domain: 'lceduvn.web.app',
        name: 'Web Công khai (lceduvn.web.app)',
        maintenanceMessage: (_envData.production && _envData.production.maintenanceMessage) || DEFAULT_MESSAGE,
        stickerUrl: (_envData.production && _envData.production.stickerUrl) || DEFAULT_STICKER
      },
      testEnvironmentActive: nextStagingActive,
      publicEnvironmentActive: nextProdActive,
      updatedAt: Date.now(),
      updatedBy: (u && (u.codeId || u.uid)) || 'Owner',
      updatedByLcid: (u && (u.lcid || u.ndid)) || 'Owner'
    };

    var p1 = null;
    if (db) {
      p1 = import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js')
        .then(function (mod) {
          return mod.setDoc(mod.doc(db, 'system_config', 'environment'), payload, { merge: true });
        }).catch(function (dbErr) {
          console.warn('[TestEnvGuard] Firestore save warning, continuing local state:', dbErr);
          return null;
        });
    }

    if (rtdb) {
      try {
        import('https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js')
          .then(function (mod) {
            mod.set(mod.ref(rtdb, 'system_config/environment'), payload).catch(function () {});
          }).catch(function () {});
      } catch (e) {}
    }

    (p1 || Promise.resolve())
      .then(function () {
        _envData = Object.assign(_envData, payload);
        try {
          localStorage.setItem('lc_env_multi_state', JSON.stringify(_envData));
        } catch (_) {}
        applyState();
        var siteName = (siteKey === 'staging') ? 'Web Thử nghiệm (lcedu-vn.web.app)' : 'Web Công khai (lceduvn.web.app)';
        var toastMsg = (newStatus ? '🟢 Đã BẬT ' : '🔴 Đã TẮT ') + siteName + ' thành công!';
        showToast(toastMsg, newStatus ? 'success' : 'danger');
        try {
          window.dispatchEvent(new CustomEvent('lc-test-env-changed', { detail: _envData }));
        } catch (_) {}
      })
      .catch(function (err) {
        console.warn('[TestEnvGuard] Lỗi cập nhật cấu hình môi trường:', err);
        _envData = Object.assign(_envData, payload);
        try {
          localStorage.setItem('lc_env_multi_state', JSON.stringify(_envData));
        } catch (_) {}
        applyState();
        var siteName = (siteKey === 'staging') ? 'Web Thử nghiệm (lcedu-vn.web.app)' : 'Web Công khai (lceduvn.web.app)';
        var toastMsg = (newStatus ? '🟢 Đã BẬT ' : '🔴 Đã TẮT ') + siteName + ' thành công!';
        showToast(toastMsg, newStatus ? 'success' : 'danger');
      });
  }

  /* ─── Apply State ────────────────────────────────────────────────────── */
  function applyState() {
    removeOwnerBar();
    var isActive = isCurrentSiteActive();
    var isOwner = isUserOwner();
    var onOwnerPage = isOwnerPath();

    if (!isActive) {
      // Site hiện tại đang TẮT
      if (isOwner || onOwnerPage) {
        // Owner hoặc đang ở trang /admin/owner -> KHÔNG CHẶN
        removeOverlay();
      } else {
        // Khách hoặc người dùng thường -> HIỆN OVERLAY
        showMaintenanceOverlay();
      }
    } else {
      // Site hiện tại đang MỞ
      removeOverlay();
    }
  }

  /* ─── Firestore Listener ─────────────────────────────────────────────── */
  function attachFirestoreListener() {
    var db = window.firebaseFirestore;
    if (!db) return false;

    import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js')
      .then(function (mod) {
        if (_firestoreUnsub) {
          try { _firestoreUnsub(); } catch (e) {}
        }
        _firestoreUnsub = mod.onSnapshot(mod.doc(db, 'system_config', 'environment'), function (snap) {
          if (snap.exists()) {
            var data = snap.data() || {};
            _envData = Object.assign(_envData, data);
            try {
              localStorage.setItem('lc_env_multi_state', JSON.stringify(_envData));
            } catch (_) {}
          } else {
            _envData.staging.active = true;
            _envData.production.active = true;
          }
          applyState();
        }, function (err) {
          console.warn('[test-environment-guard] Firestore listener error:', err);
        });
      })
      .catch(function (err) {
        console.warn('[test-environment-guard] Failed to import firestore module:', err);
      });

    return true;
  }

  /* ─── RTDB Listener Fallback ─────────────────────────────────────────── */
  function attachRtdbListener() {
    var rtdb = window.firebaseDb;
    if (!rtdb || typeof rtdb.ref !== 'function') return false;

    try {
      _rtdbRef = rtdb.ref('system_config/environment');
      _rtdbRef.on('value', function (snap) {
        var data = snap && snap.val();
        if (data) {
          _envData = Object.assign(_envData, data);
          applyState();
        }
      });
      return true;
    } catch (e) {
      return false;
    }
  }

  /* ─── Init ───────────────────────────────────────────────────────────── */
  function init() {
    try {
      var cached = localStorage.getItem('lc_env_multi_state');
      if (cached) {
        _envData = Object.assign(_envData, JSON.parse(cached));
        applyState();
      }
    } catch (_) {}

    if (!attachFirestoreListener()) {
      window.addEventListener('firebase-ready', function () {
        attachFirestoreListener();
        attachRtdbListener();
      }, { once: true });
    } else {
      attachRtdbListener();
    }

    var handleAuthChange = function () {
      setTimeout(function () {
        applyState();
      }, 100);
    };

    window.addEventListener('lc-auth-state-changed', handleAuthChange);
    window.addEventListener('nd-auth-state-changed', handleAuthChange);
    window.addEventListener('nd-account-changed', handleAuthChange);
  }

  // Global API
  window.LCTestEnvironment = {
    getData: function () { return _envData; },
    getSiteMeta: getCurrentSiteMeta,
    setSiteStatus: setSiteStatus,
    refresh: applyState
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
