import React, { useState, useEffect } from 'react';
import { 
  Bell, 
  CheckCheck, 
  Clock, 
  ExternalLink, 
  Check, 
  Copy, 
  Search, 
  Filter, 
  ArrowLeft,
  Volume2,
  Share2,
  Sparkles,
  AlertCircle,
  Mail,
  Settings,
  Send
} from 'lucide-react';
import { NotificationItem } from '../components/Navbar';
import { isUserEligibleForNotification } from '../utils/notificationAudience';
import {
  isBrowserNotificationEnabled,
  setBrowserNotificationEnabled,
  requestBrowserNotificationPermission,
  sendTestBrowserNotification,
} from '../services/browserNotificationService';
import {
  getEmailJSConfig,
  saveEmailJSConfig,
  isEmailNotificationEnabled,
  setEmailNotificationEnabled,
  getSavedNotificationEmail,
  saveNotificationEmail,
  sendEmailNotification,
  isValidRealEmail,
} from '../services/emailNotificationService';

interface NotificationsPageProps {
  onBack?: () => void;
}

function formatDetailTime(createdAt?: number, dateStr?: string, timeStr?: string): string {
  if (createdAt && typeof createdAt === 'number' && !isNaN(createdAt) && createdAt > 0) {
    const d = new Date(createdAt);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    
    const diffMs = Date.now() - createdAt;
    let relative = '';
    if (diffMs < 60000) relative = 'Vừa xong';
    else if (diffMs < 3600000) relative = `${Math.floor(diffMs / 60000)} phút trước`;
    else if (diffMs < 86400000) relative = `${Math.floor(diffMs / 3600000)} giờ trước`;
    else relative = `${Math.floor(diffMs / 86400000)} ngày trước`;

    return `${hh}:${min} - ${dd}/${mm}/${yyyy} (${relative})`;
  }
  if (dateStr && timeStr) return `${timeStr} ${dateStr}`;
  if (dateStr) return dateStr;
  return 'Gần đây';
}

function formatRichNotification(text?: string): string {
  if (!text) return '';
  return text
    .replace(/\*\*(.*?)\*\*/g, '<strong class="font-extrabold text-slate-900">$1</strong>')
    .replace(/\*(.*?)\*/g, '<em class="italic">$1</em>')
    .replace(/__(.*?)__/g, '<u class="underline underline-offset-2">$1</u>')
    .replace(/`([^`]+)`/g, '<code class="px-1.5 py-0.5 rounded bg-slate-100 text-blue-600 font-mono text-[11px]">$1</code>')
    .replace(/\n/g, '<br/>');
}

function isVideoMedia(url?: string, type?: string): boolean {
  if (type === 'video') return true;
  if (!url) return false;
  return /youtube\.com|youtu\.be|\.(mp4|webm|mov|ogg)($|\?)/i.test(url);
}

function getYouTubeEmbedUrl(url: string): string | null {
  const match = url.match(/^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/);
  return match && match[2].length === 11 ? `https://www.youtube.com/embed/${match[2]}?autoplay=0&rel=0` : null;
}

export const NotificationsPage: React.FC<NotificationsPageProps> = ({ onBack }) => {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterTab, setFilterTab] = useState<'all' | 'unread' | 'system' | 'personal'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNotif, setSelectedNotif] = useState<NotificationItem | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [devicePermission, setDevicePermission] = useState<string>(() => {
    return typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'default';
  });
  const [browserNotifEnabled, setBrowserNotifEnabled] = useState<boolean>(() => isBrowserNotificationEnabled());
  const [showNotifSettings, setShowNotifSettings] = useState<boolean>(false);
  const [emailNotifEnabled, setEmailNotifEnabled] = useState<boolean>(() => isEmailNotificationEnabled());
  const [userNotifEmail, setUserNotifEmail] = useState<string>(() => getSavedNotificationEmail());
  const [emailJsServiceId, setEmailJsServiceId] = useState<string>(() => getEmailJSConfig()?.serviceId || '');
  const [emailJsTemplateId, setEmailJsTemplateId] = useState<string>(() => getEmailJSConfig()?.templateId || '');
  const [emailJsPublicKey, setEmailJsPublicKey] = useState<string>(() => getEmailJSConfig()?.publicKey || '');
  const [emailTestStatus, setEmailTestStatus] = useState<string>('');
  const [isSendingTestEmail, setIsSendingTestEmail] = useState<boolean>(false);

  const [readNotifIds, setReadNotifIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('nd_read_notif_ids') || '[]');
    } catch {
      return [];
    }
  });

  const currentUser = (() => {
    try {
      if ((window as any).NDAccounts) return (window as any).NDAccounts.getActiveAccount();
      const raw = localStorage.getItem('nd_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  })();

  const isUserAdmin = currentUser && (
    currentUser.role === 'admin' ||
    currentUser.role === 'owner' ||
    currentUser.adminLevel === 'owner' ||
    currentUser.adminLevel === 'master'
  );

  const isNotifUnread = (item: NotificationItem) => {
    if (item.id && readNotifIds.includes(item.id)) return false;
    const lastRead = parseInt(localStorage.getItem('nd_last_read_stt') || '0', 10);
    const itemTime = item.createdAt || item.stt || 0;
    return itemTime > lastRead;
  };

  // Load and subscribe notifications
  useEffect(() => {
    let unsubFirestore: (() => void) | null = null;

    const processNotificationData = (data: Record<string, NotificationItem> | null) => {
      if (!data) {
        setNotifications([]);
        setLoading(false);
        return;
      }
      let list = Object.values(data).filter(item => {
        if (!item || !item.title) return false;
        if (item.scheduled && item.scheduledTimestamp && item.scheduledTimestamp > Date.now()) {
          return false;
        }
        return isUserEligibleForNotification(item.target, currentUser);
      });

      list.sort((a, b) => (b.createdAt || b.stt || 0) - (a.createdAt || a.stt || 0));
      setNotifications(list);
      setLoading(false);
    };

    async function loadData() {
      try {
        if ((window as any).firebaseFirestore) {
          const { collection, onSnapshot, query, orderBy, limit } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any);
          const q = query(collection((window as any).firebaseFirestore, 'notifications'), orderBy('createdAt', 'desc'), limit(100));
          const unsub = onSnapshot(q, (snapshot: any) => {
            const notifs: Record<string, NotificationItem> = {};
            snapshot.forEach((doc: any) => {
              notifs[doc.id] = { id: doc.id, ...doc.data() };
            });
            processNotificationData(notifs);
          }, (err: any) => {
            console.warn("Firestore snapshot error, falling back to RTDB:", err);
            fallbackRtdb();
          });
          unsubFirestore = () => unsub();
          return;
        }
      } catch (_) {}
      fallbackRtdb();
    }

    async function fallbackRtdb() {
      try {
        if ((window as any).firebaseDb) {
          const { ref, onValue } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js' as any);
          const notifRef = ref((window as any).firebaseDb, 'notifications');
          onValue(notifRef, (snapshot: any) => {
            processNotificationData(snapshot.val());
          });
          return;
        }
        const res = await fetch("https://lcedu-vn-default-rtdb.asia-southeast1.firebasedatabase.app/notifications.json");
        const data = await res.json();
        processNotificationData(data);
      } catch (e) {
        setLoading(false);
      }
    }

    loadData();
    return () => {
      if (unsubFirestore) unsubFirestore();
    };
  }, []);

  const handleMarkAllRead = () => {
    const allIds = notifications.map(n => n.id).filter(Boolean) as string[];
    const merged = Array.from(new Set([...readNotifIds, ...allIds]));
    setReadNotifIds(merged);
    try {
      localStorage.setItem('nd_read_notif_ids', JSON.stringify(merged));
    } catch (_) {}
    const maxTime = Math.max(...notifications.map(n => n.createdAt || n.stt || 0), Date.now());
    localStorage.setItem('nd_last_read_stt', maxTime.toString());
  };

  const handleToggleReadStatus = (itemId?: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!itemId) return;
    const isRead = readNotifIds.includes(itemId);
    let next: string[];
    if (isRead) {
      next = readNotifIds.filter(id => id !== itemId);
    } else {
      next = [...readNotifIds, itemId];
    }
    setReadNotifIds(next);
    try {
      localStorage.setItem('nd_read_notif_ids', JSON.stringify(next));
    } catch (_) {}
  };

  const handleOpenNotification = (item: NotificationItem) => {
    if (item.id && !readNotifIds.includes(item.id)) {
      const next = [...readNotifIds, item.id];
      setReadNotifIds(next);
      try {
        localStorage.setItem('nd_read_notif_ids', JSON.stringify(next));
      } catch (_) {}
    }
    setSelectedNotif(item);
  };

  const handleRequestDevicePermission = async () => {
    const res = await requestBrowserNotificationPermission();
    setDevicePermission(res);
    if (res === 'granted') {
      setBrowserNotifEnabled(true);
      setBrowserNotificationEnabled(true);
    }
  };

  const handleToggleBrowserNotif = (enabled: boolean) => {
    setBrowserNotifEnabled(enabled);
    setBrowserNotificationEnabled(enabled);
  };

  const handleSaveEmailSettings = () => {
    setEmailNotificationEnabled(emailNotifEnabled);
    saveNotificationEmail(userNotifEmail);
    if (emailJsServiceId.trim() && emailJsTemplateId.trim() && emailJsPublicKey.trim()) {
      saveEmailJSConfig({
        serviceId: emailJsServiceId.trim(),
        templateId: emailJsTemplateId.trim(),
        publicKey: emailJsPublicKey.trim(),
      });
    }
    setEmailTestStatus('Đã lưu cài đặt thông báo Email.');
  };

  const handleSendTestEmail = async () => {
    if (!isValidRealEmail(userNotifEmail)) {
      setEmailTestStatus('Vui lòng nhập địa chỉ email hợp lệ.');
      return;
    }
    handleSaveEmailSettings();
    setIsSendingTestEmail(true);
    setEmailTestStatus('Đang gửi email thử nghiệm...');
    const res = await sendEmailNotification({
      toEmail: userNotifEmail.trim(),
      toName: currentUser?.lcid || currentUser?.name || 'Bạn',
      subject: 'LC Edu — Thông báo thử nghiệm qua Email',
      message: 'Hệ thống thông báo qua Email miễn phí của LC Edu đã được kết nối thành công!',
      actionUrl: window.location.origin + '/notifications',
    });
    setIsSendingTestEmail(false);
    setEmailTestStatus(
      res.success
        ? 'Đã gửi email thử nghiệm thành công!'
        : `Gửi thất bại: ${res.error || 'Lỗi không xác định'}`
    );
  };

  const filteredNotifications = notifications.filter(item => {
    // Tab filter
    if (filterTab === 'unread' && !isNotifUnread(item)) return false;
    if (filterTab === 'personal' && item.target?.type !== 'user') return false;
    if (filterTab === 'system' && (item.target?.type === 'user' || item.target?.type === 'group')) return false;

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const titleMatch = (item.title || '').toLowerCase().includes(q);
      const contentMatch = (item.content || item.info || '').toLowerCase().includes(q);
      const senderMatch = (item.sender?.name || item.sender?.adminNdid || '').toLowerCase().includes(q);
      return titleMatch || contentMatch || senderMatch;
    }
    return true;
  });

  const unreadCount = notifications.filter(isNotifUnread).length;

  return (
    <div className="flex-1 w-full max-w-5xl mx-auto px-3 sm:px-6 py-4 sm:py-6 flex flex-col gap-4">
      {/* Top Header Card */}
      <div className="bg-white rounded-3xl p-4 sm:p-6 shadow-sm border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="p-2 -ml-1 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-all cursor-pointer"
              title="Quay lại"
            >
              <ArrowLeft size={20} />
            </button>
          )}
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0">
            <Bell size={24} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">Trung tâm Thông báo</h1>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-xs font-black bg-rose-500 text-white animate-pulse">
                  {unreadCount} mới
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              Cập nhật tin tức, đề thi mới, trao đổi học tập và thông tin hệ thống LC Edu
            </p>
          </div>
        </div>

        {/* Actions bar */}
        <div className="flex items-center gap-2 self-end sm:self-auto flex-wrap">
          {devicePermission !== 'granted' && (
            <button
              type="button"
              onClick={handleRequestDevicePermission}
              className="px-3.5 py-2 rounded-xl text-xs font-black bg-amber-500 hover:bg-amber-600 text-white shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
              title="Bật nhận thông báo trực tiếp trên máy tính hoặc điện thoại"
            >
              <Bell size={14} />
              <span>Bật chuông thiết bị</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowNotifSettings((prev) => !prev)}
            className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all border flex items-center gap-1.5 cursor-pointer ${
              showNotifSettings
                ? 'bg-slate-800 text-white border-slate-800'
                : 'bg-white text-slate-700 hover:bg-slate-50 border-slate-200'
            }`}
          >
            <Settings size={14} />
            <span>Cài đặt kênh</span>
          </button>

          <button
            type="button"
            onClick={handleMarkAllRead}
            disabled={unreadCount === 0}
            className="px-3.5 py-2 rounded-xl text-xs font-black bg-blue-50 text-blue-600 hover:bg-blue-100 transition-all border border-blue-200 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCheck size={14} />
            <span>Đã đọc tất cả</span>
          </button>
        </div>
      </div>

      {/* Notification Channels Settings Panel */}
      {showNotifSettings && (
        <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-xs border border-slate-200/80 grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Browser Notification */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/70 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bell size={16} className="text-blue-600" />
                <h3 className="text-sm font-black text-slate-800">Thông báo trình duyệt</h3>
              </div>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={browserNotifEnabled && devicePermission === 'granted'}
                  disabled={devicePermission !== 'granted'}
                  onChange={(e) => handleToggleBrowserNotif(e.target.checked)}
                  className="w-4 h-4 accent-blue-600 rounded"
                />
                <span className="text-xs font-bold text-slate-600">
                  {devicePermission === 'granted' ? (browserNotifEnabled ? 'Đang bật' : 'Đang tắt') : 'Chưa cấp quyền'}
                </span>
              </label>
            </div>
            <p className="text-xs text-slate-500">
              Hiển thị thông báo ngay trên trình duyệt khi có tin mới, bài viết được nhắc tới hoặc lịch thi.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {devicePermission !== 'granted' ? (
                <button
                  type="button"
                  onClick={handleRequestDevicePermission}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white cursor-pointer"
                >
                  Cấp quyền trình duyệt
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => sendTestBrowserNotification()}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <Send size={12} />
                  <span>Gửi thử thông báo</span>
                </button>
              )}
            </div>
          </div>

          {/* Email Notification (EmailJS Free) */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/70 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Mail size={16} className="text-emerald-600" />
                <h3 className="text-sm font-black text-slate-800">Thông báo qua Email (EmailJS)</h3>
              </div>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={emailNotifEnabled}
                  onChange={(e) => setEmailNotifEnabled(e.target.checked)}
                  className="w-4 h-4 accent-emerald-600 rounded"
                />
                <span className="text-xs font-bold text-slate-600">{emailNotifEnabled ? 'Đang bật' : 'Đang tắt'}</span>
              </label>
            </div>
            <div className="space-y-2">
              <input
                type="email"
                value={userNotifEmail}
                onChange={(e) => setUserNotifEmail(e.target.value)}
                placeholder="Email nhận thông báo (vd: ten@gmail.com)"
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-800 focus:outline-none focus:border-emerald-500"
              />
              <div className="grid grid-cols-3 gap-1.5">
                <input
                  type="text"
                  value={emailJsServiceId}
                  onChange={(e) => setEmailJsServiceId(e.target.value)}
                  placeholder="Service ID"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-medium text-slate-700 focus:outline-none focus:border-emerald-500"
                />
                <input
                  type="text"
                  value={emailJsTemplateId}
                  onChange={(e) => setEmailJsTemplateId(e.target.value)}
                  placeholder="Template ID"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-medium text-slate-700 focus:outline-none focus:border-emerald-500"
                />
                <input
                  type="text"
                  value={emailJsPublicKey}
                  onChange={(e) => setEmailJsPublicKey(e.target.value)}
                  placeholder="Public Key"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-medium text-slate-700 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSaveEmailSettings}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-900 text-white cursor-pointer"
              >
                Lưu cấu hình
              </button>
              <button
                type="button"
                disabled={isSendingTestEmail}
                onClick={handleSendTestEmail}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <Send size={12} />
                <span>{isSendingTestEmail ? 'Đang gửi...' : 'Gửi thử Email'}</span>
              </button>
            </div>
            {emailTestStatus && (
              <p className="text-[11px] font-semibold text-slate-600">{emailTestStatus}</p>
            )}
          </div>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-2xl p-2 sm:p-3 shadow-xs border border-slate-200/80 flex flex-col sm:flex-row items-center justify-between gap-3">
        {/* Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto w-full sm:w-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => setFilterTab('all')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer ${
              filterTab === 'all'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Tất cả ({notifications.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('unread')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
              filterTab === 'unread'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <span>Chưa đọc</span>
            {unreadCount > 0 && (
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${filterTab === 'unread' ? 'bg-white text-blue-600' : 'bg-blue-100 text-blue-600'}`}>
                {unreadCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('personal')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer ${
              filterTab === 'personal'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Cá nhân
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('system')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer ${
              filterTab === 'system'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Hệ thống
          </button>
        </div>

        {/* Search Input */}
        <div className="relative w-full sm:w-64">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm kiếm thông báo..."
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-blue-500 focus:bg-white transition-all font-medium"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Main Notification List */}
      <div className="bg-white rounded-3xl shadow-sm border border-slate-200/80 overflow-hidden divide-y divide-slate-100">
        {loading ? (
          <div className="p-12 text-center text-slate-400 space-y-3">
            <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs font-bold">Đang tải danh sách thông báo...</p>
          </div>
        ) : filteredNotifications.length === 0 ? (
          <div className="p-16 text-center text-slate-400 space-y-2">
            <div className="w-16 h-16 rounded-3xl bg-slate-50 text-slate-300 flex items-center justify-center mx-auto mb-3">
              <Bell size={28} />
            </div>
            <p className="text-sm font-black text-slate-700">
              {filterTab === 'unread' ? '✨ Bạn đã đọc hết tất cả thông báo!' : 'Không có thông báo nào'}
            </p>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              {searchQuery
                ? 'Không tìm thấy thông báo phù hợp với từ khóa.'
                : 'Các thông báo mới từ giáo viên, đề thi hoặc hệ thống LC Edu sẽ xuất hiện tại đây.'}
            </p>
          </div>
        ) : (
          filteredNotifications.map((item, idx) => {
            const unread = isNotifUnread(item);
            const mediaUrl = item.mediaUrl || item.image;
            const isVideo = isVideoMedia(mediaUrl, item.mediaType);
            const ytEmbed = isVideo ? getYouTubeEmbedUrl(mediaUrl!) : null;
            const timeDisplay = formatDetailTime(item.createdAt, item.date, item.time);

            const targetBadge = !item.target || item.target.type === 'all' || !item.target.type ? (
              <span className="text-[9.5px] font-black text-sky-700 bg-sky-50 px-2 py-0.5 rounded-md border border-sky-200">
                Toàn hệ thống
              </span>
            ) : item.target.type === 'group' ? (
              <span className="text-[9.5px] font-black text-purple-700 bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200">
                Nhóm: {item.target.groupRole}
              </span>
            ) : (
              <span className="text-[9.5px] font-black text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                Cá nhân bạn
              </span>
            );

            return (
              <article
                key={item.id || idx}
                onClick={() => handleOpenNotification(item)}
                className={`p-4 sm:p-5 transition-all flex gap-3 sm:gap-4 text-left cursor-pointer items-start group relative hover:bg-slate-50/80 ${
                  unread ? 'bg-blue-50/40' : ''
                }`}
              >
                {/* Left status bar */}
                <div
                  className={`w-1.5 self-stretch rounded-full shrink-0 transition-all ${
                    unread ? 'bg-blue-600 shadow-xs' : 'bg-slate-200 group-hover:bg-slate-300'
                  }`}
                  style={{ backgroundColor: unread ? undefined : (item.color || undefined) }}
                />

                <div className="flex-1 min-w-0">
                  {/* Meta header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {item.sender?.type === 'admin' || item.sender?.adminNdid ? (
                        <span className="text-[10px] font-extrabold text-amber-900 bg-amber-100/80 px-2 py-0.5 rounded-md inline-flex items-center gap-1 border border-amber-200">
                          🛡️ {item.sender.adminNdid || item.sender.name || 'Ban Quản trị'}
                        </span>
                      ) : item.sender?.name ? (
                        <span className="text-[10px] font-extrabold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md">
                          👤 {item.sender.name}
                        </span>
                      ) : null}
                      {targetBadge}
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-400 font-mono flex items-center gap-1">
                        <Clock size={11} className="text-slate-300" />
                        {timeDisplay}
                      </span>
                      {unread && (
                        <span className="w-2.5 h-2.5 rounded-full bg-blue-600 shrink-0 shadow-xs" title="Chưa đọc" />
                      )}
                    </div>
                  </div>

                  {/* Title */}
                  <h3
                    className={`text-sm sm:text-base leading-snug mb-1.5 ${
                      unread ? 'font-black text-slate-900' : 'font-extrabold text-slate-800'
                    }`}
                    style={{ color: item.textColor || item.titleColor || undefined }}
                  >
                    {item.title || 'Thông báo mới'}
                  </h3>

                  {/* Content Preview */}
                  <div
                    className="text-xs sm:text-sm text-slate-600 leading-relaxed break-words line-clamp-3 mb-2"
                    dangerouslySetInnerHTML={{ __html: formatRichNotification(item.info || item.content || '') }}
                  />

                  {/* Thumbnail Preview */}
                  {mediaUrl && (
                    <div className="my-2 max-w-sm rounded-xl overflow-hidden border border-slate-200 bg-slate-100 max-h-48 flex items-center justify-center">
                      {isVideo ? (
                        <div className="relative w-full aspect-video bg-black flex items-center justify-center">
                          <img
                            src={ytEmbed ? `https://img.youtube.com/vi/${(mediaUrl.match(/^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/) || [])[2]}/hqdefault.jpg` : mediaUrl}
                            alt=""
                            className="w-full h-full object-cover opacity-80"
                          />
                          <span className="absolute px-2.5 py-1 rounded-lg bg-black/70 text-white text-[11px] font-black flex items-center gap-1">
                            🎬 Xem Video
                          </span>
                        </div>
                      ) : (
                        <img
                          src={mediaUrl}
                          alt="Thumbnail"
                          className="w-full max-h-48 object-cover"
                          loading="lazy"
                        />
                      )}
                    </div>
                  )}

                  {/* Bottom Actions */}
                  <div className="pt-2 flex items-center justify-between gap-2 flex-wrap" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={(e) => handleToggleReadStatus(item.id, e)}
                      className="text-[11px] font-bold text-slate-500 hover:text-blue-600 flex items-center gap-1.5 px-2 py-1 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                      <Check size={13} className={unread ? 'text-slate-400' : 'text-blue-600'} />
                      <span>{unread ? 'Đánh dấu đã đọc' : 'Đã đọc'}</span>
                    </button>

                    {(item.link || item.actionUrl) && (
                      <a
                        href={item.link || item.actionUrl}
                        target={(item.link || item.actionUrl || '').startsWith('http') ? '_blank' : '_self'}
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs shadow-xs hover:shadow-md transition-all cursor-pointer whitespace-nowrap"
                      >
                        <span>{item.linkText || item.actionText || 'Mở trang liên kết'}</span>
                        <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Detail Modal */}
      {selectedNotif && (
        <div className="fixed inset-0 z-[100030] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-4 sm:p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto space-y-4 animate-in zoom-in-95 flex flex-col">
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                  {selectedNotif.sender?.type === 'admin' || selectedNotif.sender?.adminNdid ? (
                    <span className="text-[10px] font-black text-amber-900 bg-amber-100 px-2 py-0.5 rounded-md border border-amber-200">
                      🛡️ {selectedNotif.sender.adminNdid || selectedNotif.sender.name || 'Ban Quản trị'}
                    </span>
                  ) : selectedNotif.sender?.name ? (
                    <span className="text-[10px] font-black text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md">
                      👤 {selectedNotif.sender.name}
                    </span>
                  ) : null}
                  <span className="text-[11px] text-slate-400 font-mono">
                    {formatDetailTime(selectedNotif.createdAt, selectedNotif.date, selectedNotif.time)}
                  </span>
                </div>
                <h2
                  className="text-base sm:text-lg font-black text-slate-900 leading-snug"
                  style={{ color: selectedNotif.textColor || selectedNotif.titleColor || undefined }}
                >
                  {selectedNotif.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNotif(null)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700 text-sm font-bold cursor-pointer transition-colors shrink-0"
              >
                ✕
              </button>
            </div>

            {/* Media if any */}
            {(() => {
              const mediaUrl = selectedNotif.mediaUrl || selectedNotif.image;
              if (!mediaUrl) return null;
              const isVideo = isVideoMedia(mediaUrl, selectedNotif.mediaType);
              const ytEmbed = isVideo ? getYouTubeEmbedUrl(mediaUrl) : null;

              if (isVideo) {
                return (
                  <div className="space-y-2">
                    <div className="aspect-video w-full rounded-2xl overflow-hidden bg-black border border-slate-200 shadow-sm flex items-center justify-center">
                      {ytEmbed ? (
                        <iframe
                          src={ytEmbed}
                          title={selectedNotif.title || "Video"}
                          className="w-full h-full border-0"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      ) : (
                        <video
                          src={mediaUrl}
                          controls
                          className="w-full max-h-80 object-contain bg-black"
                        />
                      )}
                    </div>
                  </div>
                );
              }

              return (
                <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-50 max-h-80 flex items-center justify-center">
                  <img
                    src={mediaUrl}
                    alt="Banner"
                    className="w-full max-h-80 object-contain"
                  />
                </div>
              );
            })()}

            {/* Content Body */}
            <div
              className="text-xs sm:text-sm text-slate-700 leading-relaxed break-words space-y-2 py-1"
              dangerouslySetInnerHTML={{ __html: formatRichNotification(selectedNotif.content || selectedNotif.info) }}
            />

            {/* Bottom Actions */}
            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleToggleReadStatus(selectedNotif.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-black text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <CheckCheck size={14} className={isNotifUnread(selectedNotif) ? "text-slate-400" : "text-blue-600"} />
                  <span>{isNotifUnread(selectedNotif) ? "Đánh dấu đã đọc" : "Đã đọc"}</span>
                </button>

                {(selectedNotif.link || selectedNotif.actionUrl) && (
                  <button
                    type="button"
                    onClick={() => {
                      const linkToCopy = selectedNotif.link || selectedNotif.actionUrl || '';
                      if (linkToCopy) {
                        navigator.clipboard.writeText(linkToCopy);
                        setCopiedLink(true);
                        setTimeout(() => setCopiedLink(false), 2000);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-black text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    {copiedLink ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                    <span>{copiedLink ? "Đã sao chép" : "Sao chép link"}</span>
                  </button>
                )}
              </div>

              {(selectedNotif.link || selectedNotif.actionUrl) && (
                <a
                  href={selectedNotif.link || selectedNotif.actionUrl}
                  target={(selectedNotif.link || selectedNotif.actionUrl || '').startsWith('http') ? '_blank' : '_self'}
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs shadow-md shadow-blue-500/20 transition-all cursor-pointer"
                >
                  <span>{selectedNotif.linkText || selectedNotif.actionText || 'Mở trang liên kết'}</span>
                  <ExternalLink size={14} />
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationsPage;
