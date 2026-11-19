/**
 * LC Edu — Multi-Account Management Core (Hệ thống quản lý đa tài khoản phong cách Google)
 * Hỗ trợ tối đa 10 tài khoản (chỉ mục từ 0 đến 9), định tuyến thông qua tham số URL `?u=<0..9>`.
 */

(function () {
  const MAX_ACCOUNTS = 10;

  // Lấy chỉ mục tài khoản hiện tại từ URL query (?u=0..9)
  function getActiveIndexFromUrl() {
    try {
      const params = new URLSearchParams(window.location.search);
      const u = params.get('u');
      if (u !== null && !isNaN(parseInt(u, 10))) {
        const idx = parseInt(u, 10);
        if (idx >= 0 && idx < MAX_ACCOUNTS) return idx;
      }
    } catch (_) {}
    
    // Nếu URL không có ?u=, lấy từ localStorage
    try {
      const storedIdx = (localStorage.getItem('lc_active_index') || localStorage.getItem('nd_active_index'));
      if (storedIdx !== null && !isNaN(parseInt(storedIdx, 10))) {
        const idx = parseInt(storedIdx, 10);
        if (idx >= 0 && idx < MAX_ACCOUNTS) return idx;
      }
    } catch (_) {}

    return 0; // Mặc định tài khoản 0
  }

  // Lấy danh sách tất cả tài khoản đã đăng nhập
  function getAllAccounts() {
    try {
      const raw = (localStorage.getItem('lc_accounts') || localStorage.getItem('nd_accounts'));
      if (raw) {
        const list = JSON.parse(raw);
        if (Array.isArray(list)) return list.slice(0, MAX_ACCOUNTS);
      }
    } catch (_) {}

    // Fallback: nếu chưa có nd_accounts nhưng có nd_user đơn lẻ
    try {
      const single = (localStorage.getItem('lc_user') || localStorage.getItem('nd_user'));
      if (single) {
        const u = JSON.parse(single);
        if (u && (u.uid || u.ndid || u.lcid || u.email)) {
          const list = [u];
          localStorage.setItem('lc_accounts', JSON.stringify(list)); localStorage.setItem('nd_accounts', JSON.stringify(list));
          return list;
        }
      }
    } catch (_) {}

    return [];
  }

  // Lấy thông tin tài khoản hiện đang active
  function getActiveAccount() {
    const accounts = getAllAccounts();
    const activeIdx = getActiveIndexFromUrl();
    if (accounts.length === 0) return null;
    return accounts[activeIdx] || accounts[0] || null;
  }

  // Đồng bộ session tài khoản active vào nd_user để tương thích 100% các trang
  function syncActiveAccountToSession() {
    const active = getActiveAccount();
    const activeIdx = getActiveIndexFromUrl();
    if (active) {
      localStorage.setItem('lc_user', JSON.stringify(active)); localStorage.setItem('nd_user', JSON.stringify(active));
      localStorage.setItem('lc_active_index', activeIdx.toString()); localStorage.setItem('nd_active_index', activeIdx.toString());
    }
  }

  // Thêm hoặc cập nhật tài khoản vào danh sách đa tài khoản
  function saveAccount(accountData, setAsActive = true) {
    if (!accountData) return;
    const accounts = getAllAccounts();
    
    // Tìm xem tài khoản đã tồn tại chưa:
    // NGUYÊN TẮC BẮT BUỘC: Hai tài khoản có email khác nhau tuyệt đối KHÔNG ĐƯỢC gộp làm một!
    const existingIdx = accounts.findIndex(a => {
      const aEmail = (a.email || '').trim().toLowerCase();
      const newEmail = (accountData.email || '').trim().toLowerCase();
      
      // 1. Nếu cả 2 đều có email
      if (aEmail && newEmail) {
        return aEmail === newEmail;
      }
      
      // 2. Nếu một trong 2 không có email, so sánh theo Firebase UID thật
      if (a.uid && accountData.uid && a.uid === accountData.uid && a.uid.length > 10) {
        return true;
      }
      
      // 3. So sánh theo CodeID (chỉ khi cả 2 đều có CodeID hợp lệ và không phải '0000')
      const aCode = (a.codeId || '').trim();
      const newCode = (accountData.codeId || '').trim();
      if (aCode && newCode && aCode !== '0000' && aCode === newCode) {
        if (!aEmail || !newEmail) return true;
      }
      
      // 4. So sánh theo LCID / NDID duy nhất
      const aLcid = (a.lcid || a.ndid || '').trim().toLowerCase();
      const newLcid = (accountData.lcid || accountData.ndid || '').trim().toLowerCase();
      if (aLcid && newLcid && aLcid === newLcid) {
        if (!aEmail || !newEmail) return true;
      }
      
      return false;
    });

    let targetIdx = 0;
    if (existingIdx >= 0) {
      // Cập nhật thông tin tài khoản đã có, bảo vệ các trường định danh không bị lẫn lộn
      accounts[existingIdx] = { ...accounts[existingIdx], ...accountData };
      targetIdx = existingIdx;
    } else {
      // Thêm mới nếu chưa đủ 10 tài khoản
      if (accounts.length < MAX_ACCOUNTS) {
        accounts.push(accountData);
        targetIdx = accounts.length - 1;
      } else {
        // Nếu đã đủ 10 tài khoản, ghi đè tài khoản active hiện tại
        const curr = getActiveIndexFromUrl();
        accounts[curr] = accountData;
        targetIdx = curr;
      }
    }

    localStorage.setItem('lc_accounts', JSON.stringify(accounts)); localStorage.setItem('nd_accounts', JSON.stringify(accounts));
    if (setAsActive) {
      localStorage.setItem('lc_active_index', targetIdx.toString()); localStorage.setItem('nd_active_index', targetIdx.toString());
      localStorage.setItem('lc_user', JSON.stringify(accounts[targetIdx])); localStorage.setItem('nd_user', JSON.stringify(accounts[targetIdx]));
    }
    return targetIdx;
  }

  // Chuyển đổi sang tài khoản tại chỉ mục index (0..9)
  function switchAccount(index) {
    const accounts = getAllAccounts();
    if (index >= 0 && index < accounts.length) {
      localStorage.setItem('lc_active_index', index.toString()); localStorage.setItem('nd_active_index', index.toString());
      localStorage.setItem('lc_user', JSON.stringify(accounts[index])); localStorage.setItem('nd_user', JSON.stringify(accounts[index]));
      
      const currentUrl = new URL(window.location.href);
      if (index === 0) {
        currentUrl.searchParams.delete('u');
      } else {
        currentUrl.searchParams.set('u', index.toString());
      }
      window.location.href = currentUrl.toString();
    }
  }

  // Đăng xuất một tài khoản cụ thể theo index
  async function removeAccount(index) {
    let accounts = getAllAccounts();
    if (index >= 0 && index < accounts.length) {
      accounts.splice(index, 1);
      localStorage.setItem('lc_accounts', JSON.stringify(accounts)); localStorage.setItem('nd_accounts', JSON.stringify(accounts));
      
      // Đăng xuất Firebase Auth để tránh tự động nhận diện lại tài khoản cũ
      try {
        if (window.firebaseAuth) {
          const { signOut } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js');
          await signOut(window.firebaseAuth);
        }
      } catch (_) {}

      if (accounts.length === 0) {
        localStorage.removeItem('lc_accounts'); localStorage.removeItem('nd_accounts');
        localStorage.removeItem('lc_user'); localStorage.removeItem('nd_user');
        localStorage.removeItem('lc_active_index'); localStorage.removeItem('nd_active_index');
        try { sessionStorage.clear(); } catch (_) {}
        window.location.href = '/auth/login/';
      } else {
        const nextIdx = Math.max(0, Math.min(index, accounts.length - 1));
        localStorage.setItem('lc_active_index', nextIdx.toString()); localStorage.setItem('nd_active_index', nextIdx.toString());
        localStorage.setItem('lc_user', JSON.stringify(accounts[nextIdx])); localStorage.setItem('nd_user', JSON.stringify(accounts[nextIdx]));

        const currentUrl = new URL(window.location.href);
        if (nextIdx === 0) {
          currentUrl.searchParams.delete('u');
        } else {
          currentUrl.searchParams.set('u', nextIdx.toString());
        }
        window.location.href = currentUrl.toString();
      }
    }
  }

  // Đăng xuất toàn bộ tài khoản
  async function removeAllAccounts() {
    localStorage.removeItem('lc_accounts'); localStorage.removeItem('nd_accounts');
    localStorage.removeItem('lc_user'); localStorage.removeItem('nd_user');
    localStorage.removeItem('lc_active_index'); localStorage.removeItem('nd_active_index');
    try { sessionStorage.clear(); } catch (_) {}

    // Đăng xuất Firebase Auth
    try {
      if (window.firebaseAuth) {
        const { signOut } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js');
        await signOut(window.firebaseAuth);
      }
    } catch (_) {}

    window.location.href = '/auth/login/';
  }

  // Tạo URL kèm tham số ?u= tương ứng
  function buildUrlWithAccount(urlStr, targetIndex = null) {
    try {
      const url = new URL(urlStr, window.location.origin);
      const activeIdx = targetIndex !== null ? targetIndex : getActiveIndexFromUrl();
      if (activeIdx > 0) {
        url.searchParams.set('u', activeIdx.toString());
      }
      return url.pathname + url.search + url.hash;
    } catch (_) {
      return urlStr;
    }
  }

  // Khởi chạy đồng bộ
  syncActiveAccountToSession();

  // Export toàn cục
  window.LCAccounts = window.NDAccounts = {
    MAX_ACCOUNTS,
    getActiveIndexFromUrl,
    getAllAccounts,
    getActiveAccount,
    saveAccount,
    switchAccount,
    removeAccount,
    removeAllAccounts,
    buildUrlWithAccount,
    syncActiveAccountToSession
  };
})();
