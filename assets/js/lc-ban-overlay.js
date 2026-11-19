/**
 * lc-ban-overlay.js
 * Lắng nghe thông báo khóa/xóa tài khoản từ Firebase RTDB.
 * Hiển thị overlay toàn màn hình ngay lập tức khi có hành động từ admin/owner.
 * Load script này trên mọi trang của ứng dụng.
 */
(function () {
  'use strict';

  var _rtdbRef = null;
  var _overlayEl = null;
  var _countdownInterval = null;
  var _currentCodeId = null;

  /* ─── Styles ─────────────────────────────────────────────────── */
  var OVERLAY_CSS = [
    '#nd-ban-overlay{',
      'position:fixed;inset:0;z-index:2147483647;',
      'background:rgba(15,23,42,0.97);',
      'display:flex;align-items:center;justify-content:center;',
      'font-family:"Plus Jakarta Sans",-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;',
      'animation:ndBanIn .3s ease;',
    '}',
    '@keyframes ndBanIn{from{opacity:0;transform:scale(.97)}to{opacity:1;transform:scale(1)}}',
    '#nd-ban-overlay .nd-card{',
      'background:#fff;border-radius:24px;padding:36px 32px;',
      'max-width:440px;width:90%;text-align:center;',
      'box-shadow:0 25px 60px rgba(0,0,0,.45);',
    '}',
    '#nd-ban-overlay .nd-icon{font-size:48px;margin-bottom:16px;line-height:1}',
    '#nd-ban-overlay .nd-title{font-size:20px;font-weight:900;color:#0f172a;margin:0 0 8px}',
    '#nd-ban-overlay .nd-sub{font-size:13px;color:#64748b;margin:0 0 20px;line-height:1.6}',
    '#nd-ban-overlay .nd-box{',
      'background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;',
      'padding:12px 16px;margin-bottom:12px;text-align:left;',
    '}',
    '#nd-ban-overlay .nd-box-label{font-size:10px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px}',
    '#nd-ban-overlay .nd-box-val{font-size:13px;font-weight:600;color:#334155;word-break:break-word}',
    '#nd-ban-overlay .nd-cd{font-size:40px;font-weight:900;color:#ef4444;margin:16px 0 4px}',
    '#nd-ban-overlay .nd-cd-label{font-size:12px;color:#94a3b8;margin-bottom:20px}',
    '#nd-ban-overlay .nd-btn{',
      'display:inline-flex;align-items:center;justify-content:center;gap:8px;',
      'padding:12px 28px;border-radius:12px;font-size:13px;font-weight:700;',
      'cursor:pointer;border:none;transition:opacity .2s;pointer-events:auto;',
    '}',
    '#nd-ban-overlay .nd-btn:hover{opacity:.85}',
    '#nd-ban-overlay .nd-btn-blue{background:#3b82f6;color:#fff}',
    '#nd-ban-overlay .nd-btn-red{background:#ef4444;color:#fff}',
    'body.nd-ban-active{pointer-events:none!important;overflow:hidden!important}',
    '#nd-ban-overlay *{pointer-events:auto}'
  ].join('');

  function injectCSS() {
    if (document.getElementById('nd-ban-css')) return;
    var s = document.createElement('style');
    s.id = 'nd-ban-css';
    s.textContent = OVERLAY_CSS;
    document.head.appendChild(s);
  }

  function esc(str) {
    return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  function fmtDate(ts) {
    if (!ts) return '';
    try {
      return new Date(ts).toLocaleDateString('vi-VN', {
        day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit'
      });
    } catch(e) { return ''; }
  }

  function removeOverlay() {
    if (_countdownInterval) { clearInterval(_countdownInterval); _countdownInterval = null; }
    if (_overlayEl) { _overlayEl.remove(); _overlayEl = null; }
    document.body.classList.remove('nd-ban-active');
  }

  function doLogout() {
    removeOverlay();
    var done = false;
    function go() {
      if (done) return; done = true;
      window.location.href = '/auth/login/';
    }
    try {
      if (window.canonicalAuth && typeof window.canonicalAuth.signOut === 'function') {
        window.canonicalAuth.signOut().then(go, go);
      } else if (window.firebase && window.firebase.auth) {
        window.firebase.auth().signOut().then(go, go);
      } else { go(); }
    } catch(e) { go(); }
  }

  /* ─── Show overlays ────────────────────────────────────────── */
  function showDeleteOverlay(data) {
    injectCSS();
    removeOverlay();
    document.body.classList.add('nd-ban-active');

    var reasonHtml = data.reason ? (
      '<div class="nd-box"><div class="nd-box-label">Lý do</div>' +
      '<div class="nd-box-val">' + esc(data.reason) + '</div></div>'
    ) : '';
    var byHtml = data.performedBy ? (
      '<div class="nd-box"><div class="nd-box-label">Thực hiện bởi</div>' +
      '<div class="nd-box-val">' + esc(data.performedBy) + '</div></div>'
    ) : '';

    _overlayEl = document.createElement('div');
    _overlayEl.id = 'nd-ban-overlay';
    _overlayEl.innerHTML =
      '<div class="nd-card">' +
        '<div class="nd-icon">🗑️</div>' +
        '<h2 class="nd-title">Tài khoản đã bị xóa</h2>' +
        '<p class="nd-sub">Tài khoản của bạn đã bị xóa vĩnh viễn khỏi hệ thống bởi quản trị viên.</p>' +
        reasonHtml + byHtml +
        '<div class="nd-cd" id="nd-ban-cd">20</div>' +
        '<div class="nd-cd-label">Tự động đăng xuất sau vài giây</div>' +
        '<button class="nd-btn nd-btn-red" id="nd-ban-quit">Thoát ngay</button>' +
      '</div>';
    document.body.appendChild(_overlayEl);

    var remaining = 20;
    var cdEl = document.getElementById('nd-ban-cd');
    _countdownInterval = setInterval(function() {
      remaining--;
      if (cdEl) cdEl.textContent = remaining;
      if (remaining <= 0) { clearInterval(_countdownInterval); _countdownInterval = null; doLogout(); }
    }, 1000);

    var btn = document.getElementById('nd-ban-quit');
    if (btn) btn.addEventListener('click', doLogout);
  }

  function showLockOverlay(data) {
    injectCSS();
    removeOverlay();
    document.body.classList.add('nd-ban-active');

    var reasonHtml = data.reason ? (
      '<div class="nd-box"><div class="nd-box-label">Lý do</div>' +
      '<div class="nd-box-val">' + esc(data.reason) + '</div></div>'
    ) : '';
    var untilHtml = data.lockedUntil ? (
      '<div class="nd-box"><div class="nd-box-label">Khóa đến</div>' +
      '<div class="nd-box-val">' + esc(fmtDate(data.lockedUntil)) + '</div></div>'
    ) : '';
    var byHtml = data.performedBy ? (
      '<div class="nd-box"><div class="nd-box-label">Thực hiện bởi</div>' +
      '<div class="nd-box-val">' + esc(data.performedBy) + '</div></div>'
    ) : '';

    _overlayEl = document.createElement('div');
    _overlayEl.id = 'nd-ban-overlay';
    _overlayEl.innerHTML =
      '<div class="nd-card">' +
        '<div class="nd-icon">🔒</div>' +
        '<h2 class="nd-title">Tài khoản đang bị khóa</h2>' +
        '<p class="nd-sub">Tài khoản của bạn đã bị quản trị viên tạm khóa. Bạn không thể sử dụng dịch vụ trong thời gian này.</p>' +
        reasonHtml + untilHtml + byHtml +
        '<button class="nd-btn nd-btn-blue" id="nd-ban-dismiss" style="margin-top:12px">Đã hiểu, đăng xuất</button>' +
      '</div>';
    document.body.appendChild(_overlayEl);

    var btn = document.getElementById('nd-ban-dismiss');
    if (btn) btn.addEventListener('click', doLogout);
  }

  /* ─── RTDB listener ─────────────────────────────────────────── */
  function detachListener() {
    if (_rtdbRef && _currentCodeId) {
      try { _rtdbRef.off('value'); } catch(e) { /* ignore */ }
    }
    _rtdbRef = null;
  }

  function attachListener(codeId) {
    if (!codeId) return;
    if (_currentCodeId === codeId && _rtdbRef) return; // already attached

    detachListener();
    _currentCodeId = codeId;

    function tryAttach() {
      var db = window.firebaseDb;
      if (!db || typeof db.ref !== 'function') return false;
      try {
        _rtdbRef = db.ref('userActions/' + codeId);
        _rtdbRef.on('value', function(snap) {
          var data = snap && snap.val();
          if (!data) { removeOverlay(); return; }
          if (data.type === 'delete') {
            showDeleteOverlay(data);
          } else if (data.type === 'lock' || data.type === 'ban') {
            showLockOverlay(data);
          }
        }, function(err) {
          console.warn('[nd-ban-overlay] RTDB listener error:', err);
        });
        return true;
      } catch(e) {
        console.warn('[nd-ban-overlay] Could not attach RTDB listener:', e);
        return false;
      }
    }

    if (!tryAttach()) {
      // Retry when firebaseDb becomes available
      var retries = 0;
      var iv = setInterval(function() {
        retries++;
        if (tryAttach() || retries > 20) clearInterval(iv);
      }, 500);
    }
  }

  /* ─── Get codeId from session ───────────────────────────────── */
  function getCodeId() {
    try {
      if ((window.LCAccounts || window.NDAccounts) && typeof window.NDAccounts.getCurrentAccount === 'function') {
        var acc = window.NDAccounts.getCurrentAccount();
        if (acc && acc.codeId) return acc.codeId;
      }
    } catch(e) { /* ignore */ }
    try {
      if (window.canonicalAuth && typeof window.canonicalAuth.getCurrentUser === 'function') {
        var u = window.canonicalAuth.getCurrentUser();
        if (u && u.codeId) return u.codeId;
      }
    } catch(e) { /* ignore */ }
    return null;
  }

  /* ─── Init ──────────────────────────────────────────────────── */
  function init() {
    // Hook into canonicalAuth events
    if (window.canonicalAuth && typeof window.canonicalAuth.onAuthStateChanged === 'function') {
      window.canonicalAuth.onAuthStateChanged(function(user) {
        if (user && user.codeId) { attachListener(user.codeId); }
        else { detachListener(); removeOverlay(); }
      });
    } else {
      // Fallback: poll for firebaseAuth
      var authPoller = setInterval(function() {
        if (window.firebaseAuth && typeof window.firebaseAuth.onAuthStateChanged === 'function') {
          clearInterval(authPoller);
          window.firebaseAuth.onAuthStateChanged(function(user) {
            if (user) {
              var codeId = getCodeId();
              if (codeId) attachListener(codeId);
            } else { detachListener(); removeOverlay(); }
          });
        }
      }, 300);
    }

    // Try immediately (already logged in)
    var codeId = getCodeId();
    if (codeId) attachListener(codeId);

    // Retry after delays for late initialization
    setTimeout(function() { var c = getCodeId(); if (c) attachListener(c); }, 1500);
    setTimeout(function() { var c = getCodeId(); if (c) attachListener(c); }, 4000);

    // Listen for account switch
    window.addEventListener('nd-account-changed', function(e) {
      var codeId = e && e.detail && e.detail.codeId;
      if (codeId) { attachListener(codeId); }
      else { detachListener(); removeOverlay(); }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
