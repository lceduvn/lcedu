import React, { useState, useEffect, useRef } from 'react';
import { AuthModal } from './AuthModal';
import { LCAIAssistantModal } from './LCAIAssistantModal';
import { getUserAvatarUrl } from '../utils/avatarHelper';
import { getUserRoleInfo } from '../utils/userRoleHelper';
import { SYSTEM_VERSION } from '../config/version';
import { initVersionBadge } from '../platform/versionBadge';
import { 
  Home, 
  GraduationCap, 
  Monitor, 
  Heart, 
  Gamepad2, 
  ShieldCheck, 
  Bell, 
  Menu, 
  X, 
  ChevronDown,
  ChevronRight,
  ChevronLeft, 
  User as UserIcon, 
  LogOut, 
  Settings, 
  UserPlus, 
  ExternalLink,
  QrCode,
  Calculator,
  Timer,
  FileText,
  Copy,
  Check,
  Bot,
  Sparkles,
  Headset,
  Calendar,
  Crown,
  Compass,
  Zap,
  Sliders,
  CheckCheck,
  Clock,
  Share2,
  Rss,
  BookOpen
} from 'lucide-react';

export interface UserSession {
  uid: string;
  ndid: string;
  displayName: string;
  email?: string;
  photoURL?: string;
  role: 'member' | 'admin' | string;
  eduRole?: 'student' | 'teacher' | 'admin' | string;
  adminLevel?: string;
  codeId?: string;
}

export interface NotificationItem {
  id?: string;
  stt?: number;
  title: string;
  info?: string;
  content?: string;
  image?: string;
  mediaType?: 'image' | 'gif' | 'video' | 'none';
  mediaUrl?: string;
  mediaLink?: string;
  link?: string;
  linkText?: string;
  actionText?: string;
  actionUrl?: string;
  titleColor?: string;
  textColor?: string;
  sender?: {
    type?: string;
    name?: string;
    adminNdid?: string;
    adminCodeId?: string;
    collaborators?: string[];
  };
  target?: {
    type?: string;
    groupRole?: string;
    recipients?: string[];
  };
  date?: string;
  time?: string;
  color?: string;
  scheduled?: boolean;
  scheduledTimestamp?: number;
  createdAt?: number;
  updatedAt?: number;
}

function formatNotifTime(createdAt?: number, dateStr?: string, timeStr?: string): string {
  if (createdAt && typeof createdAt === 'number' && !isNaN(createdAt) && createdAt > 0) {
    const diffMs = Date.now() - createdAt;
    if (diffMs < 0) return 'Sắp tới';
    if (diffMs < 60000) return 'Vừa xong';
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 60) return `${diffMins} phút trước`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours} giờ trước`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays} ngày trước`;
    const d = new Date(createdAt);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${min} ${dd}/${mm}/${yyyy}`;
  }
  if (dateStr && timeStr) return `${timeStr} ${dateStr}`;
  if (dateStr) return dateStr;
  if (timeStr) return timeStr;
  return 'Gần đây';
}

function playNotificationChime() {
  try {
    const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch (_) {}
}

function getYouTubeEmbedUrl(url?: string): string | null {
  if (!url) return null;
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  return (match && match[2].length === 11)
    ? `https://www.youtube-nocookie.com/embed/${match[2]}`
    : null;
}

function isVideoMedia(url?: string, type?: string): boolean {
  if (type === 'video') return true;
  if (!url) return false;
  return /youtube\.com|youtu\.be|\.(mp4|webm|ogg)($|\?)/i.test(url);
}

function formatRichNotification(text?: string): string {
  if (!text) return '';
  let safe = String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // Headings
  safe = safe.replace(/^### (.*$)/gim, '<h4 class="text-xs font-black text-slate-800 mt-2 mb-1">$1</h4>');
  safe = safe.replace(/^## (.*$)/gim, '<h3 class="text-sm font-black text-slate-900 mt-2.5 mb-1">$1</h3>');
  safe = safe.replace(/^# (.*$)/gim, '<h2 class="text-base font-black text-slate-900 mt-3 mb-1.5">$1</h2>');

  // bold: **text**
  safe = safe.replace(/\*\*(.*?)\*\*/g, '<strong class="font-bold text-slate-900">$1</strong>');
  // italic: *text*
  safe = safe.replace(/\*(.*?)\*/g, '<em class="italic">$1</em>');
  // underline: __text__ or <u>text</u>
  safe = safe.replace(/__(.*?)__/g, '<u class="underline decoration-slate-400">$1</u>');
  safe = safe.replace(/&lt;u&gt;(.*?)&lt;\/u&gt;/gi, '<u class="underline decoration-slate-400">$1</u>');
  // strikethrough: ~~text~~
  safe = safe.replace(/~~(.*?)~~/g, '<del class="line-through opacity-70">$1</del>');
  // code: `code`
  safe = safe.replace(/`([^`]+)`/g, '<code class="px-1.5 py-0.5 rounded bg-slate-100 text-rose-600 font-mono text-[11px] font-semibold">$1</code>');
  // custom color: [color:#hex]text[/color]
  safe = safe.replace(/\[color:(#[0-9a-fA-F]{3,8}|[a-zA-Z]+)\]([\s\S]*?)\[\/color\]/g, '<span style="color: $1">$2</span>');
  // bullet lists: - item or * item
  safe = safe.replace(/^[-*] (.*$)/gim, '<div class="flex items-start gap-2 ml-1 my-0.5"><span class="text-blue-500 font-bold">•</span><span>$1</span></div>');
  // links: [title](url)
  safe = safe.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-blue-600 underline font-bold hover:text-blue-700">$1</a>');
  // mentions: @ndid (Rule #2 & #3: preserve raw string, no extra @)
  safe = safe.replace(/@([a-zA-Z0-9_.@#-]+)/g, '<span class="font-bold text-blue-600 bg-blue-50 px-1 py-0.5 rounded border border-blue-200">@$1</span>');
  // line breaks
  safe = safe.replace(/\n/g, '<br />');

  return safe;
}

export default function Navbar({ currentPath: propPath }: { currentPath?: string } = {}) {
  const [currentUser, setCurrentUser] = useState<UserSession | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [selectedNotif, setSelectedNotif] = useState<NotificationItem | null>(null);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [activeToolTab, setActiveToolTab] = useState<'qr' | 'calc' | 'timer' | 'notes'>('qr');
  const [supportModalOpen, setSupportModalOpen] = useState(false);
  const [supportModalTitle, setSupportModalTitle] = useState("Liên hệ Hỗ trợ & Duyệt Giáo viên");
    const [supportModalSubtitle, setSupportModalSubtitle] = useState("Chọn kênh kết nối trực tiếp với Quản trị viên LC Edu");
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [lcaiModalOpen, setLcaiModalOpen] = useState(false);
  const [lcaiInitialPrompt, setLcaiInitialPrompt] = useState<string | undefined>(undefined);
  const [eduAiDisabled, setEduAiDisabled] = useState<boolean>(() => Boolean((window as any).eduAIExamModeGate));
  const [supportModalNotice, setSupportModalNotice] = useState("Để đăng bài thi, giao bài tập cho lớp và quản trị học sinh, bạn vui lòng nhắn tin cho Admin kèm LCID và thông tin trường/lớp để được duyệt quyền nhanh chóng.");
  const [contactLinks, setContactLinks] = useState<any[]>([
    {
      name: "ChatND với Admin",
      url: "/chat?admin",
      icon: "message-square",
      logo: "/assets/images/logo.svg",
      color: "#0284c7"
    },
    {
      name: "Email hỗ trợ chính thức",
      url: "mailto:lcedu.vn@gmail.com",
      icon: "mail",
      logo: "/assets/images/logo.svg",
      color: "#475569"
    }
  ]);
  
  // Realtime notifications state
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notifFilterTab, setNotifFilterTab] = useState<'all' | 'unread'>('all');
  const [readNotifIds, setReadNotifIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('nd_read_notif_ids') || '[]');
    } catch {
      return [];
    }
  });
  const [devicePermission, setDevicePermission] = useState<string>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'unsupported';
  });
  const [copiedNotifLink, setCopiedNotifLink] = useState(false);
  const [accountsList, setAccountsList] = useState<any[]>([]);
  const [activeAccountIdx, setActiveAccountIdx] = useState(0);

  // Quick Tools: Copied state for QR
  const [copiedUrl, setCopiedUrl] = useState(false);
  // Quick Tools: Notes
  const [quickNote, setQuickNote] = useState(() => localStorage.getItem('nd_quick_notes') || '');
  // Quick Tools: Calc
  const [calcDisplay, setCalcDisplay] = useState('0');
  const [calcExpr, setCalcExpr] = useState('');
  // Quick Tools: Timer
  const [timerSeconds, setTimerSeconds] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  const accountMenuRef = useRef<HTMLDivElement>(null);
  const notificationMenuRef = useRef<HTMLDivElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const mobileBtnRef = useRef<HTMLButtonElement>(null);
  const desktopNavRef = useRef<HTMLElement>(null);
  const [desktopNavOverflow, setDesktopNavOverflow] = useState({ left: false, right: false });

  // Reactive current path tracking for instant SPA highlighting
  const [currentPath, setCurrentPath] = useState(() => {
    return propPath || (typeof window !== 'undefined' ? window.location.pathname : '/');
  });

  useEffect(() => {
    initVersionBadge();
    if (propPath) {
      setCurrentPath(propPath);
    }
  }, [propPath]);

  useEffect(() => {
    const handleRouteSync = (e: any) => {
      if (e?.detail?.path) {
        setCurrentPath(e.detail.path);
      } else if (typeof window !== 'undefined') {
        setCurrentPath(window.location.pathname);
      }

      const accMgr = (window as any).NDAccounts || (window as any).LCAccounts;
      if (accMgr) {
        setActiveAccountIdx(accMgr.getActiveIndexFromUrl() || 0);
        setAccountsList(accMgr.getAllAccounts() || []);
        const activeAcc = accMgr.getActiveAccount();
        if (activeAcc) setCurrentUser(activeAcc);
      }
    };
    window.addEventListener('cl-route-changed', handleRouteSync);
    window.addEventListener('popstate', handleRouteSync);
    window.addEventListener('nd-account-switched', handleRouteSync);

    const handleOpenLCAI = (e: any) => {
      if ((window as any).eduAIExamModeGate) return;
      setLcaiInitialPrompt(e?.detail?.prompt);
      setLcaiModalOpen(true);
    };
    const handleAiGateChange = () => {
      const disabled = Boolean((window as any).eduAIExamModeGate);
      setEduAiDisabled(disabled);
      if (disabled) {
        setLcaiModalOpen(false);
        setLcaiInitialPrompt(undefined);
      }
    };
    window.addEventListener('lcai-open-assistant', handleOpenLCAI);
    window.addEventListener('edu-ai-gate-changed', handleAiGateChange);

    return () => {
      window.removeEventListener('cl-route-changed', handleRouteSync);
      window.removeEventListener('popstate', handleRouteSync);
      window.removeEventListener('nd-account-switched', handleRouteSync);
      window.removeEventListener('lcai-open-assistant', handleOpenLCAI);
      window.removeEventListener('edu-ai-gate-changed', handleAiGateChange);
    };
  }, []);

  // 1. Sync User Session
  useEffect(() => {
    function loadUser() {
      try {
        const raw = localStorage.getItem('nd_user') || localStorage.getItem('lc_user');
        if (raw) {
          const parsed = JSON.parse(raw);
          setCurrentUser(parsed);
        } else if ((window as any).NDAccounts || (window as any).LCAccounts) {
          const acc = ((window as any).NDAccounts || (window as any).LCAccounts).getActiveAccount();
          if (acc) {
            setCurrentUser(acc);
            try { localStorage.setItem('nd_user', JSON.stringify(acc)); } catch (_) {}
          } else {
            setCurrentUser(null);
          }
        } else {
          setCurrentUser(null);
        }
      } catch {
        setCurrentUser(null);
      }

      if ((window as any).NDAccounts || (window as any).LCAccounts) {
        const accMgr = (window as any).NDAccounts || (window as any).LCAccounts;
        setAccountsList(accMgr.getAllAccounts() || []);
        setActiveAccountIdx(accMgr.getActiveIndexFromUrl() || 0);
      }
    }

    loadUser();

    const handleAuthChange = (e: any) => {
      if (e?.detail?.profile) {
        setCurrentUser(e.detail.profile);
      } else if (e?.detail?.codeId === null) {
        // Bảo vệ phiên đăng nhập: Nếu trong máy còn dữ liệu thì KHÔNG đưa về null!
        const existingRaw = localStorage.getItem('nd_user') || localStorage.getItem('lc_user');
        if (existingRaw) {
          loadUser();
          return;
        }
        if ((window as any).NDAccounts || (window as any).LCAccounts) {
          const acc = ((window as any).NDAccounts || (window as any).LCAccounts).getActiveAccount();
          if (acc) {
            setCurrentUser(acc);
            return;
          }
        }
        setCurrentUser(null);
      } else {
        loadUser();
      }
    };

    window.addEventListener('nd-auth-state-changed', handleAuthChange);
    window.addEventListener('lc-auth-state-changed', handleAuthChange);
    window.addEventListener('canonical-auth-state-changed', handleAuthChange);
    window.addEventListener('nd-account-switched', loadUser);
    window.addEventListener('storage', loadUser);

    return () => {
      window.removeEventListener('nd-auth-state-changed', handleAuthChange);
      window.removeEventListener('lc-auth-state-changed', handleAuthChange);
      window.removeEventListener('canonical-auth-state-changed', handleAuthChange);
      window.removeEventListener('nd-account-switched', loadUser);
      window.removeEventListener('storage', loadUser);
    };
  }, []);

  // 1a. Realtime sync user profile & permissions from Firestore users/{codeId}
  useEffect(() => {
    const targetCodeId = currentUser?.codeId || currentUser?.uid;
    if (!targetCodeId || !/^\d{4,}$/.test(String(targetCodeId))) return;

    let unsubSnapshot: (() => void) | null = null;
    let isCancelled = false;

    async function bindUserRealtime() {
      try {
        if ((window as any).firebaseFirestore) {
          const { doc, onSnapshot } = await import(
            /* @vite-ignore */ 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
          );
          if (isCancelled) return;
          const userDocRef = doc((window as any).firebaseFirestore, 'users', String(targetCodeId));
          unsubSnapshot = onSnapshot(userDocRef, (snap: any) => {
            if (snap.exists() && !isCancelled) {
              const data = snap.data();
              setCurrentUser((prev: any) => {
                if (!prev) return prev;
                const updated = {
                  ...prev,
                  role: data.role || prev.role || 'member',
                  adminLevel: data.adminLevel !== undefined ? data.adminLevel : prev.adminLevel,
                  eduRole: data.eduRole || prev.eduRole || 'student',
                  isVerifiedTeacher: Boolean(data.isVerifiedTeacher || data.teacherTier === 'verified'),
                  teacherTier: data.teacherTier || (data.isVerifiedTeacher ? 'verified' : prev.teacherTier),
                  grade: data.grade || prev.grade,
                  displayName: data.fullname || data.displayName || prev.displayName,
                  photoURL: data.photoURL || prev.photoURL,
                };
                try {
                  localStorage.setItem('nd_user', JSON.stringify(updated));
                  localStorage.setItem('lc_user', JSON.stringify(updated));
                } catch (_) {}
                return updated;
              });
            }
          }, (err: any) => {
            console.warn('[Navbar] Firestore user realtime sync warning:', err);
          });
        }
      } catch (err) {
        console.warn('[Navbar] Could not attach realtime user listener:', err);
      }
    }

    bindUserRealtime();
    const handleFirebaseReady = () => bindUserRealtime();
    window.addEventListener('firebase-ready', handleFirebaseReady);

    return () => {
      isCancelled = true;
      if (unsubSnapshot) unsubSnapshot();
      window.removeEventListener('firebase-ready', handleFirebaseReady);
    };
  }, [currentUser?.codeId, currentUser?.uid]);

  // 1b. Realtime Support & Contact Channels Config Listener
  useEffect(() => {
    let unsubscribeFirestore = null;
    async function bindSupportConfig() {
      try {
        if (window.firebaseFirestore) {
          const { doc, onSnapshot } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any);
          const unsub = onSnapshot(doc(window.firebaseFirestore, 'system_config', 'contact_config'), (snap) => {
            if (snap.exists()) {
              const data = snap.data();
              if (data.supportTitle) setSupportModalTitle(data.supportTitle);
              if (data.supportSubtitle) setSupportModalSubtitle(data.supportSubtitle);
              if (data.supportNotice) setSupportModalNotice(data.supportNotice);
              if (Array.isArray(data.contactLinks) && data.contactLinks.length > 0) {
                const cleaned = data.contactLinks.filter((item: any) => {
                  const u = (item.url || '').toLowerCase();
                  return !u.includes('facebook') && !u.includes('m.me') && !u.includes('messenger');
                });
                setContactLinks(cleaned);
              } else if (data.supportChatUrl || data.contactEmail) {
                setContactLinks([
                  {
                    name: 'ChatND với Admin (' + (data.supportName || 'LC Edu Support') + ')',
                    url: data.supportChatUrl || '/chat?admin',
                    icon: 'message-square',
                    logo: '/assets/images/logo.svg',
                    color: '#0284c7'
                  },
                  {
                    name: 'Email hỗ trợ chính thức (' + (data.contactEmail || 'lcedu.vn@gmail.com') + ')',
                    url: 'mailto:' + (data.contactEmail || 'lcedu.vn@gmail.com'),
                    icon: 'mail',
                    logo: '/assets/images/logo.svg',
                    color: '#475569'
                  }
                ]);
              }
            }
          });
          unsubscribeFirestore = () => unsub();
        }
      } catch (err) {
        console.warn('[Navbar] Could not listen to contact_config:', err);
      }
    }
    bindSupportConfig();
    const handleFirebaseReady = () => bindSupportConfig();
    window.addEventListener('firebase-ready', handleFirebaseReady);
    return () => {
      if (unsubscribeFirestore) unsubscribeFirestore();
      window.removeEventListener('firebase-ready', handleFirebaseReady);
    };
  }, []);

    // 1c. Listen for open auth modal events across all pages
  useEffect(() => {
    const handleAuthModalOpen = (e: any) => {
      if (e?.detail?.mode === 'register') {
        setAuthModalMode('register');
      } else {
        setAuthModalMode('login');
      }
      setAuthModalOpen(true);
    };
    window.addEventListener('lc-auth-modal-open', handleAuthModalOpen);
    window.addEventListener('cl-edu-open-auth', handleAuthModalOpen);
    return () => {
      window.removeEventListener('lc-auth-modal-open', handleAuthModalOpen);
      window.removeEventListener('cl-edu-open-auth', handleAuthModalOpen);
    };
  }, []);

  // 2. Realtime Notifications Listener (Firestore Primary + RTDB Fallback)
  useEffect(() => {
    let unsubscribeFirebase: (() => void) | null = null;

    async function initNotifications() {
      const processNotificationData = (data: Record<string, NotificationItem> | null) => {
        if (!data) {
          setNotifications([]);
          setHasUnread(false);
          return;
        }

        const now = Date.now();
        const rawUser = localStorage.getItem('nd_user');
        let userProfile: any = currentUser;
        if (!userProfile && rawUser) {
          try { userProfile = JSON.parse(rawUser); } catch (_) {}
        }
        const isUserAdmin = userProfile && (userProfile.role === 'admin' || userProfile.adminLevel === 'owner');

        const list = Object.entries(data).map(([id, item]) => ({
          ...item,
          id: item.id || id
        })).filter(item => {
          if (item.scheduled && item.scheduledTimestamp && item.scheduledTimestamp > now) {
            return false;
          }
          // Audience filtering
          if (!item.target || item.target.type === 'all' || !item.target.type) return true;
          if (item.target.type === 'group') {
            if (isUserAdmin) return true;
            if (!userProfile) return false;
            const g = item.target.groupRole;
            if (g === 'student' && (userProfile.eduRole === 'student' || !userProfile.eduRole)) return true;
            if (g === 'teacher' && userProfile.eduRole === 'teacher') return true;
            if (g === 'admin' && userProfile.role === 'admin') return true;
            if (g === 'member' && userProfile) return true;
            if (g === 'grade_10' && String(userProfile.grade).includes('10')) return true;
            if (g === 'grade_11' && String(userProfile.grade).includes('11')) return true;
            if (g === 'grade_12' && String(userProfile.grade).includes('12')) return true;
            return false;
          }
          if (item.target.type === 'user') {
            if (isUserAdmin) return true;
            if (!userProfile) return false;
            const recipients = item.target.recipients || [];
            const myNdid = (userProfile.ndid || '').toLowerCase().trim();
            const myLcid = (userProfile.lcid || '').toLowerCase().trim();
            const myCodeId = (userProfile.codeId || userProfile.uid || '').toLowerCase().trim();
            return recipients.some(r => {
              const target = String(r).toLowerCase().trim().replace(/^@/, '');
              return (
                target === myNdid || 
                target === myLcid || 
                target === myCodeId ||
                (userProfile.email && target === userProfile.email.toLowerCase().trim())
              );
            });
          }
          return true;
        });

        list.sort((a, b) => (b.createdAt || b.stt || 0) - (a.createdAt || a.stt || 0));
        setNotifications(list);

        // Kích hoạt chuông và thông báo trên thiết bị nếu có thông báo mới gửi trong 2 phút gần nhất
        if (list.length > 0) {
          const newest = list[0];
          const notifTime = newest.createdAt || newest.stt || 0;
          const lastRead = parseInt(localStorage.getItem('nd_last_read_stt') || '0', 10);
          const lastNotifiedId = localStorage.getItem('nd_last_device_notified_id');
          const isRecent = (Date.now() - notifTime) < 120000;
          if (notifTime > lastRead && isRecent && lastNotifiedId !== (newest.id || String(notifTime))) {
            localStorage.setItem('nd_last_device_notified_id', newest.id || String(notifTime));
            playNotificationChime();
            if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
              import('../utils/notifyHelper').then(({ showToast }) => {
                const body = (newest as any).message || newest.content || newest.info || '';
                showToast(body ? `${newest.title || 'Thông báo mới'}: ${body}` : (newest.title || 'Bạn có thông báo mới'), 'info', 4500);
              }).catch(() => {});
            }
            import('../services/browserNotificationService').then(({ showBrowserNotification }) => {
              showBrowserNotification(newest as any);
            }).catch(() => {});
          }
        }
      };

      try {
        if ((window as any).firebaseFirestore) {
          const { collection, onSnapshot, query, orderBy, limit } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any);
          const q = query(collection((window as any).firebaseFirestore, 'notifications'), orderBy('createdAt', 'desc'), limit(50));
          const unsub = onSnapshot(q, (snapshot: any) => {
            const notifs: Record<string, NotificationItem> = {};
            snapshot.forEach((doc: any) => {
              notifs[doc.id] = { id: doc.id, ...doc.data() };
            });
            processNotificationData(notifs);
          }, (err: any) => {
            console.warn("Firestore snapshot unavailable, using RTDB fallback:", err);
            tryRtdb();
          });
          unsubscribeFirebase = () => unsub();
          return;
        }
      } catch {
        // Fallback
      }

      async function tryRtdb() {
        try {
          if ((window as any).firebaseDb) {
            const { ref, onValue } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js' as any);
            const notifRef = ref((window as any).firebaseDb, 'notifications');
            const unsub = onValue(notifRef, (snapshot: any) => {
              processNotificationData(snapshot.val());
            });
            unsubscribeFirebase = () => unsub();
          } else {
            const dbUrl = "https://lcedu-vn-default-rtdb.asia-southeast1.firebasedatabase.app/notifications.json";
            const res = await fetch(`${dbUrl}?nocache=${Date.now()}`);
            if (res.ok) {
              const data = await res.json();
              processNotificationData(data);
            }
          }
        } catch {}
      }

      tryRtdb();
    }

    initNotifications();

    const handleFirebaseReady = () => initNotifications();
    window.addEventListener('firebase-ready', handleFirebaseReady);

    return () => {
      if (unsubscribeFirebase) unsubscribeFirebase();
      window.removeEventListener('firebase-ready', handleFirebaseReady);
    };
  }, [currentUser]);

  // 3. Close menus on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent | TouchEvent) {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
      if (notificationMenuRef.current && !notificationMenuRef.current.contains(e.target as Node)) {
        setNotificationsOpen(false);
      }
      if (
        mobileMenuRef.current && 
        !mobileMenuRef.current.contains(e.target as Node) &&
        mobileBtnRef.current &&
        !mobileBtnRef.current.contains(e.target as Node)
      ) {
        setMobileMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  // 4. Quick Tools: Pomodoro timer tick
  useEffect(() => {
    let interval: any = null;
    if (timerRunning && timerSeconds > 0) {
      interval = setInterval(() => {
        setTimerSeconds(prev => prev - 1);
      }, 1000);
    } else if (timerSeconds === 0 && timerRunning) {
      setTimerRunning(false);
      alert('Pomodoro hoàn thành! Hãy nghỉ ngơi chút nhé.');
      setTimerSeconds(25 * 60);
    }
    return () => clearInterval(interval);
  }, [timerRunning, timerSeconds]);

  const isNotifUnread = (item: NotificationItem) => {
    if (item.id && readNotifIds.includes(item.id)) return false;
    const itemTime = item.createdAt || item.stt || 0;
    const lastReadStt = parseInt(localStorage.getItem('nd_last_read_stt') || '0', 10);
    if (lastReadStt > 0 && itemTime <= lastReadStt) return false;
    return true;
  };

  const unreadCount = notifications.filter(isNotifUnread).length;
  const hasUnread = unreadCount > 0;

  const handleMarkAllRead = () => {
    const allIds = notifications.map(n => n.id).filter(Boolean) as string[];
    const mergedIds = Array.from(new Set([...readNotifIds, ...allIds]));
    setReadNotifIds(mergedIds);
    try {
      localStorage.setItem('nd_read_notif_ids', JSON.stringify(mergedIds));
    } catch (_) {}
    const maxTime = Math.max(...notifications.map(n => n.createdAt || n.stt || 0), Date.now());
    localStorage.setItem('nd_last_read_stt', maxTime.toString());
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
    setNotificationsOpen(false);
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

  const handleRequestDevicePermission = async () => {
    if ((window as any).LCEduPWA?.requestNotificationPermission) {
      const res = await (window as any).LCEduPWA.requestNotificationPermission();
      setDevicePermission(res);
    } else if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const res = await Notification.requestPermission();
        setDevicePermission(res);
      } catch (_) {}
    }
  };

  const handleLogoutCurrent = () => {
    if ((window as any).canonicalAuth) {
      try { (window as any).canonicalAuth.logout(); } catch (_) {}
    }
    if ((window as any).NDAccounts) {
      (window as any).NDAccounts.removeAccount(activeAccountIdx);
    } else {
      localStorage.removeItem('nd_user');
      window.location.reload();
    }
  };

  const handleLogoutAll = () => {
    if ((window as any).canonicalAuth) {
      try { (window as any).canonicalAuth.logout(); } catch (_) {}
    }
    if ((window as any).NDAccounts) {
      (window as any).NDAccounts.removeAllAccounts();
    } else {
      localStorage.removeItem('nd_user');
      localStorage.removeItem('nd_accounts');
      window.location.reload();
    }
  };

  const copyPageUrl = () => {
    const url = window.location.href;
    navigator.clipboard.writeText(url).then(() => {
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    });
  };

  const handleCalcClick = (val: string) => {
    if (val === 'C') {
      setCalcExpr('');
      setCalcDisplay('0');
    } else if (val === 'back') {
      const next = calcExpr.slice(0, -1);
      setCalcExpr(next);
      setCalcDisplay(next || '0');
    } else if (val === '=') {
      try {
        if (!calcExpr.trim()) return;
        const clean = calcExpr.replace(/[^0-9+\-*/().]/g, '');
        // Safe calculation of basic math
        const res = new Function(`return ${clean}`)();
        const formatted = Number(res).toLocaleString('vi-VN', { maximumFractionDigits: 4 });
        setCalcDisplay(formatted);
        setCalcExpr(String(res));
      } catch {
        setCalcDisplay('Lỗi');
        setCalcExpr('');
      }
    } else {
      const next = calcExpr + val;
      setCalcExpr(next);
      setCalcDisplay(next);
    }
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Navigation Links Definition
  interface NavLinkItem {
    href: string;
    label: string;
    icon: any;
    exact?: boolean;
    external?: boolean;
    tab?: 'exam' | 'timetable' | 'physics-lab' | 'quiz' | 'status' | 'learn';
    mobileLabel?: string;
  }

  const navLinks: NavLinkItem[] = [
    { href: '/', label: 'Trang chủ', mobileLabel: 'Trang chủ', icon: Home, tab: 'home' },
    { href: '/status', label: 'Status', mobileLabel: 'Status LC', icon: Rss, tab: 'status' },
    { href: '/learn', label: 'Tài liệu', mobileLabel: 'Tài liệu học tập', icon: BookOpen, tab: 'learn' },
    { href: '/exam', label: 'Kiểm tra', mobileLabel: 'Bài kiểm tra', icon: GraduationCap, tab: 'exam' },
    { href: '/quiz', label: 'Quiz', mobileLabel: 'Quiz LC', icon: Zap, tab: 'quiz' },
    { href: '/physics-lab', label: 'Thí nghiệm', mobileLabel: 'Thí nghiệm Vật lý', icon: Compass, tab: 'physics-lab' },
    // { href: '/timetable', label: 'TKB', mobileLabel: 'Thời khóa biểu', icon: Calendar, tab: 'timetable' },
  ];

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    // If user holds modifier keys or uses non-left click, allow native browser new tab/window handling
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) {
      return;
    }

    setMobileMenuOpen(false);

    // If an SPA router is registered on window AND can handle this route:
    if (typeof (window as any).navigateTo === 'function') {
      try {
        const url = new URL(href, window.location.origin);
        let p = (url.pathname || '/').toLowerCase().replace(/\/+$/, '') || '/';
        if (p === '/edu' || p === '/edu/') p = '/';
        else if (p.startsWith('/edu/')) p = p.substring(4) || '/';

        const isAppShellRoute =
          p === '/' ||
          p === '/index.html' ||
          p.startsWith('/quiz') ||
          p.startsWith('/learn') ||
          p.startsWith('/timetable') ||
          p.startsWith('/timtable') ||
          p.startsWith('/physics-lab') ||
          p.startsWith('/exam') ||
          p.startsWith('/class') ||
          p.startsWith('/teacher') ||
          p.startsWith('/admin') ||
          p.startsWith('/settings') ||
          p.startsWith('/auth/settings') ||
          p.startsWith('/auth/login') ||
          p.startsWith('/auth/register') ||
          p.startsWith('/auth/recovery') ||
          p.startsWith('/status');

        if (isAppShellRoute) {
          e.preventDefault();
          (window as any).navigateTo(href);
          return;
        }
      } catch (err) {
        console.warn('[Navbar] SPA navigate error, falling back to full navigation:', err);
      }
    }

    // Otherwise, perform real browser navigation to load the target page cleanly
    // Guarantees document navigation across all independent modules (Owner, Dash, Hub, Settings, etc.)
    e.preventDefault();
    window.location.href = href;
  };

  const currentRoleInfo = getUserRoleInfo(currentUser);
  const isOwner = Boolean(currentUser && currentRoleInfo.roleType === 'owner');
  const isAdmin = Boolean(currentUser && (isOwner || currentRoleInfo.roleType === 'admin'));
  const isTeacherUser = Boolean(currentUser && (isAdmin || currentRoleInfo.roleType === 'teacher'));
  const classHref = '/class';

  const normalizedCurrent = (currentPath || '/').toLowerCase().replace(/\/+$/, '') || '/';
  const cleanCurrentPath = normalizedCurrent.replace(/^\/edu/, '') || '/';
  const isTeacherManagementPath = cleanCurrentPath.startsWith('/teacher');

  useEffect(() => {
    const nav = desktopNavRef.current;
    if (!nav) return;
    const alignActiveTab = (behavior: ScrollBehavior = 'smooth') => {
      const activeTab = nav.querySelector<HTMLElement>('[data-nav-active="true"]');
      if (!activeTab) return;
      const maxScroll = Math.max(0, nav.scrollWidth - nav.clientWidth);
      const tabLeft = activeTab.getBoundingClientRect().left - nav.getBoundingClientRect().left + nav.scrollLeft;
      const targetLeft = activeTab.offsetWidth >= nav.clientWidth
        ? tabLeft
        : tabLeft - (nav.clientWidth - activeTab.offsetWidth) / 2;
      nav.scrollTo({ left: Math.max(0, Math.min(maxScroll, targetLeft)), behavior });
    };
    const updateOverflow = () => {
      setDesktopNavOverflow({
        left: nav.scrollLeft > 2,
        right: nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 2,
      });
    };
    updateOverflow();
    nav.addEventListener('scroll', updateOverflow, { passive: true });

    // Cuộn mượt bằng con lăn chuột (wheel) chuyển thành cuộn ngang
    const handleWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        nav.scrollBy({ left: e.deltaY * 1.2, behavior: 'smooth' });
      }
    };
    nav.addEventListener('wheel', handleWheel, { passive: false });

    // Kéo rê chuột ngang mượt mà (Mouse Drag to scroll)
    let isDown = false;
    let startX = 0;
    let scrollStart = 0;
    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      isDown = true;
      startX = e.pageX - nav.offsetLeft;
      scrollStart = nav.scrollLeft;
      nav.classList.add('cursor-grabbing');
      nav.classList.remove('cursor-grab');
    };
    const onMouseMove = (e: MouseEvent) => {
      if (!isDown) return;
      e.preventDefault();
      const x = e.pageX - nav.offsetLeft;
      const walk = (x - startX) * 1.5;
      nav.scrollLeft = scrollStart - walk;
    };
    const onMouseUp = () => {
      isDown = false;
      nav.classList.remove('cursor-grabbing');
      nav.classList.add('cursor-grab');
    };
    const onMouseLeave = () => {
      isDown = false;
      nav.classList.remove('cursor-grabbing');
      nav.classList.add('cursor-grab');
    };

    nav.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    nav.addEventListener('mouseleave', onMouseLeave);

    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => {
      updateOverflow();
      requestAnimationFrame(() => alignActiveTab('auto'));
    }) : null;
    observer?.observe(nav);
    nav.querySelectorAll<HTMLElement>(':scope > a').forEach((tab) => observer?.observe(tab));
    requestAnimationFrame(() => alignActiveTab('auto'));

    return () => {
      nav.removeEventListener('scroll', updateOverflow);
      nav.removeEventListener('wheel', handleWheel);
      nav.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      nav.removeEventListener('mouseleave', onMouseLeave);
      observer?.disconnect();
    };
  }, [currentUser, currentPath]);

  return (
    <>
      <header 
        data-nd-react-navbar="true"
        className="w-full h-[54px] bg-white border-b border-[rgba(30,41,59,0.08)] shadow-[0_1px_3px_rgba(30,58,138,0.06),0_4px_16px_rgba(59,130,246,0.05)] font-['Nunito',sans-serif] transition-all relative z-50"
      >
        <div className="max-w-[1600px] h-full mx-auto px-3 sm:px-4 flex items-center justify-between gap-2 select-none relative">
          
          {/* Left: Brand */}
          <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0 h-full">
            <a 
              href="/" 
              onClick={(e) => handleNavClick(e, '/')}
              className="flex items-center gap-2.5 text-blue-600 font-extrabold text-base tracking-tight shrink-0 whitespace-nowrap hover:opacity-90 transition-opacity"
            >
              <img
                src="/assets/images/logo.svg"
                alt="LC Edu"
                className="w-8 h-8 object-contain shrink-0 drop-shadow-sm"
              />
              <span className="hidden sm:inline font-black text-lg tracking-tight whitespace-nowrap text-[#1e293b]">
                LC <span className="text-[#2563eb]">Edu</span>
              </span>
            </a>

            {/* Subtle Divider */}
            <div className="hidden md:block w-px h-5 bg-slate-200 mx-0.5 shrink-0"></div>

            {/* Desktop Navigation Links */}
            {/* Left Scroll Indicator */}
            {desktopNavOverflow.left && (
              <button
                type="button"
                onClick={() => {
                  if (desktopNavRef.current) {
                    desktopNavRef.current.scrollBy({ left: -160, behavior: 'smooth' });
                  }
                }}
                className="hidden md:inline-flex items-center justify-center w-6 h-6 rounded-full bg-blue-50 text-blue-600 hover:bg-blue-100 transition-all shrink-0 animate-pulse border border-blue-200 shadow-xs cursor-pointer mr-0.5"
                title="Lướt sang trái"
                aria-label="Lướt sang trái"
              >
                <ChevronLeft size={14} className="stroke-[2.5]" />
              </button>
            )}
            <nav
              ref={desktopNavRef}
              style={{ maskImage: `${desktopNavOverflow.left ? 'linear-gradient(to right, transparent 0, #000 20px, ' : 'linear-gradient(to right, #000 0, '}${desktopNavOverflow.right ? '#000 calc(100% - 20px), transparent 100%)' : '#000 100%)'}` }}
              className="hidden md:flex flex-1 min-w-0 items-center gap-1 overflow-x-auto overscroll-x-contain select-none cursor-grab active:cursor-grabbing scroll-smooth [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
            >
              {navLinks.map((link) => {
                const isHomeActive = link.tab === 'home' && (cleanCurrentPath === '/' || cleanCurrentPath === '/index.html');
                const isExamActive = link.tab === 'exam' && (cleanCurrentPath.startsWith('/exam'));
                const isQuizActive = link.tab === 'quiz' && cleanCurrentPath.startsWith('/quiz');
                const isLearnActive = link.tab === 'learn' && (cleanCurrentPath.startsWith('/learn'));
                const isTimetableActive = link.tab === 'timetable' && (cleanCurrentPath.startsWith('/timetable') || cleanCurrentPath.startsWith('/timtable'));
                const isPhysicsLabActive = link.tab === 'physics-lab' && cleanCurrentPath.startsWith('/physics-lab');
                const isStatusActive = link.tab === 'status' && cleanCurrentPath.startsWith('/status');
                const isActive = link.tab === 'home' ? isHomeActive : (link.tab === 'learn' ? isLearnActive : (link.tab === 'quiz' ? isQuizActive : (link.tab === 'timetable' ? isTimetableActive : (link.tab === 'physics-lab' ? isPhysicsLabActive : (link.tab === 'status' ? isStatusActive : isExamActive)))));
                const Icon = link.icon;

                return (
                  <a
                    key={link.href}
                    href={link.href}
                    data-nav-active={isActive ? 'true' : undefined}
                    onClick={(e) => handleNavClick(e, link.href)}
                    target={link.external ? '_blank' : undefined}
                    rel={link.external ? 'noopener noreferrer' : undefined}
                    title={link.label}
                    className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-xl text-xs font-extrabold shrink-0 whitespace-nowrap transition-all ${
                      isActive 
                        ? 'bg-gradient-to-r from-blue-600 to-sky-600 text-white shadow-sm shadow-blue-500/25' 
                        : 'text-slate-600 hover:text-blue-600 hover:bg-blue-50/70'
                    }`}
                  >
                    <Icon size={14} className={`${isActive ? 'text-white' : 'text-slate-500'} shrink-0`} />
                    <span className="whitespace-nowrap">{link.label}</span>
                  </a>
                );
              })}

              <div className="w-px h-5 bg-slate-200 mx-1 shrink-0" aria-hidden="true" />
              <a
                href={classHref}
                data-nav-active={cleanCurrentPath.startsWith('/class') ? 'true' : undefined}
                onClick={(e) => handleNavClick(e, classHref)}
                title="Lớp học"
                className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-xl text-xs font-extrabold shrink-0 whitespace-nowrap transition-all ${
                  cleanCurrentPath.startsWith('/class')
                    ? 'bg-teal-600 text-white shadow-sm shadow-teal-500/25'
                    : 'text-teal-700 hover:text-teal-800 hover:bg-teal-50/80'
                }`}
              >
                <GraduationCap size={14} className="shrink-0" />
                <span>Lớp học</span>
              </a>

              {/* Teacher link — chỉ hiện nếu là teacher hoặc admin */}
              {isTeacherUser && (
                <>
                  <div className="w-px h-4 bg-slate-200 mx-0.5 shrink-0" />
                  <a
                    href="/teacher"
                    data-nav-active={isTeacherManagementPath ? 'true' : undefined}
                    onClick={(e) => handleNavClick(e, '/teacher')}
                    title="Công cụ Giáo viên"
                    className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-xl text-xs font-extrabold shrink-0 whitespace-nowrap transition-all ${
                      cleanCurrentPath.startsWith('/teacher')
                        ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-500/25'
                        : 'text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50/80'
                    }`}
                  >
                    <BookOpen size={14} className="shrink-0" />
                    <span>Giáo viên</span>
                  </a>
                </>
              )}

              {/* Admin link — chỉ hiện nếu là admin/owner */}
              {currentUser && (isAdmin || isOwner) && (
                <>
                  <div className="w-px h-4 bg-slate-200 mx-0.5 shrink-0" aria-hidden="true" />
                  <a
                    href="/admin"
                    data-nav-active={cleanCurrentPath.startsWith('/admin') ? 'true' : undefined}
                    onClick={(e) => handleNavClick(e, '/admin')}
                    title="Trung tâm Quản trị"
                    className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-xl text-xs font-extrabold shrink-0 whitespace-nowrap transition-all ${
                      cleanCurrentPath.startsWith('/admin')
                        ? 'bg-orange-500 text-white shadow-sm shadow-orange-500/25'
                        : 'text-orange-600 hover:text-orange-700 hover:bg-orange-50/80'
                    }`}
                  >
                    <ShieldCheck size={14} className="shrink-0" />
                    <span>Admin</span>
                  </a>
                </>
              )}
            </nav>
            {/* Scroll Indicator: Icon xanh nhấp nháy biểu thị có thể lướt sang để xem tiếp nếu bị che phủ */}
            {desktopNavOverflow.right && (
              <button
                type="button"
                onClick={() => {
                  if (desktopNavRef.current) {
                    desktopNavRef.current.scrollBy({ left: 160, behavior: 'smooth' });
                  }
                }}
                className="hidden md:inline-flex items-center justify-center w-6 h-6 rounded-full bg-blue-50 text-blue-600 hover:bg-blue-100 transition-all shrink-0 animate-pulse border border-blue-200 shadow-xs cursor-pointer ml-0.5"
                title="Lướt sang để xem tiếp các mục"
                aria-label="Lướt sang để xem tiếp"
              >
                <ChevronRight size={14} className="stroke-[2.5]" />
              </button>
            )}
          </div>

          {/* Right Section: Tools, Notifications, Auth */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            
            {/* Quick Tools Button */}
            <button
              type="button"
              onClick={() => setToolsOpen(prev => !prev)}
              title="Công cụ tiện ích"
              className={`p-2 rounded-xl border text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer ${
                toolsOpen 
                  ? 'bg-blue-50 border-blue-200 text-blue-600 shadow-sm' 
                  : 'bg-white/80 border-slate-200/80 text-slate-600 hover:bg-slate-100 hover:text-blue-600'
              }`}
            >
              <QrCode size={16} className="shrink-0" />
              <span className="hidden xl:inline text-[11px] whitespace-nowrap">Tiện ích</span>
            </button>

            {/* Huy hiệu số phiên bản - Đã ẩn khỏi Navbar */}

            {/* LCAI AI Button (Trừ khi đang ở chế độ kiểm tra exam) */}
            {!eduAiDisabled && (
              <button
                type="button"
                onClick={() => setLcaiModalOpen(true)}
                title="Trợ lý Học tập LCAI"
                className="p-2 rounded-xl border border-blue-200 bg-gradient-to-r from-blue-500 to-indigo-600 text-white hover:from-blue-600 hover:to-indigo-700 shadow-xs hover:shadow-md transition-all flex items-center gap-1.5 font-bold cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Sparkles size={15} className="text-amber-300 shrink-0" />
                <span className="hidden sm:inline text-[11px] font-black whitespace-nowrap">LCAI</span>
              </button>
            )}

            {/* Notification Bell */}
            <div className="relative shrink-0" ref={notificationMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setNotificationsOpen(prev => !prev);
                  setAccountMenuOpen(false);
                }}
                title="Thông báo"
                className="relative p-2 rounded-xl bg-white/80 border border-slate-200/80 text-slate-600 hover:bg-slate-100 hover:text-blue-600 transition-all shrink-0 cursor-pointer"
              >
                <Bell size={16} className="shrink-0" />
                {hasUnread && (
                  <span className="absolute -top-1 -right-1 px-1.5 py-0.2 min-w-[17px] h-[17px] text-[9.5px] font-black leading-tight text-white bg-rose-500 rounded-full border-2 border-white shadow-xs flex items-center justify-center animate-pulse">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>

              {/* Notification Dropdown */}
              {notificationsOpen && (
                <div 
                  className="fixed sm:absolute inset-x-2 sm:inset-x-auto sm:right-0 top-[60px] sm:top-12 sm:w-[480px] max-w-[calc(100vw-16px)] bg-white rounded-3xl shadow-2xl border border-slate-200/90 overflow-hidden z-[100010] animate-in fade-in zoom-in-95 duration-150 flex flex-col mx-auto"
                >
                  {/* Dropdown Header */}
                  <div className="px-4 py-3 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center">
                        <Bell size={15} />
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-black text-slate-800 uppercase tracking-wider">Thông báo</span>
                        {unreadCount > 0 && (
                          <span className="text-[10px] font-extrabold text-blue-700 bg-blue-100/80 px-2 py-0.5 rounded-full border border-blue-200">
                            {unreadCount} mới
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        disabled={unreadCount === 0}
                        className="text-[11px] font-bold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer disabled:opacity-40 disabled:hover:text-blue-600 disabled:hover:no-underline disabled:cursor-not-allowed flex items-center gap-1"
                        title="Đánh dấu tất cả thông báo là đã đọc"
                      >
                        <CheckCheck size={13} />
                        <span>Đã đọc tất cả</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setNotificationsOpen(false)}
                        className="text-slate-400 hover:text-slate-600 text-sm font-bold w-6 h-6 rounded-lg hover:bg-slate-200 flex items-center justify-center cursor-pointer transition-colors"
                      >
                        ✕
                      </button>
                    </div>
                  </div>

                  {/* Filter Tabs: Tất cả / Chưa đọc */}
                  <div className="px-3 pt-2 pb-1.5 bg-white border-b border-slate-100 flex items-center justify-between gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-xl text-xs font-bold shrink-0">
                      <button
                        type="button"
                        onClick={() => setNotifFilterTab('all')}
                        className={`px-2.5 sm:px-3 py-1 rounded-lg transition-all cursor-pointer text-[11px] sm:text-xs ${
                          notifFilterTab === 'all'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        Tất cả ({notifications.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setNotifFilterTab('unread')}
                        className={`px-2.5 sm:px-3 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 text-[11px] sm:text-xs ${
                          notifFilterTab === 'unread'
                            ? 'bg-white text-blue-600 shadow-xs'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        <span>Chưa đọc</span>
                        {unreadCount > 0 && (
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-600"></span>
                        )}
                        <span>({unreadCount})</span>
                      </button>
                    </div>

                    {/* Quick permission state */}
                    {devicePermission === 'granted' ? (
                      <span className="text-[10px] text-emerald-600 font-bold flex items-center gap-1 shrink-0 whitespace-nowrap pr-1" title="Đã kích hoạt thông báo trên thiết bị">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                        Đã bật thiết bị
                      </span>
                    ) : devicePermission !== 'unsupported' ? (
                      <button
                        type="button"
                        onClick={handleRequestDevicePermission}
                        className="text-[10px] font-bold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-2 py-1 rounded-lg border border-blue-200 transition-colors flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
                        title="Bật nhận thông báo trên thiết bị máy tính / điện thoại"
                      >
                        <Bell size={11} />
                        <span>Bật thông báo</span>
                      </button>
                    ) : null}
                  </div>

                  {/* Notifications List */}
                  <div className="max-h-[560px] overflow-y-auto divide-y divide-slate-100">
                    {(() => {
                      const displayedList = notifFilterTab === 'unread'
                        ? notifications.filter(isNotifUnread)
                        : notifications;

                      if (displayedList.length === 0) {
                        return (
                          <div className="p-8 text-center text-slate-400 text-xs font-medium space-y-1">
                            <p className="font-bold text-slate-600">
                              {notifFilterTab === 'unread'
                                ? '✨ Bạn đã đọc hết tất cả thông báo!'
                                : 'Chưa có thông báo nào'}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {notifFilterTab === 'unread'
                                ? 'Bấm vào "Tất cả" để xem lại các thông báo trước đó.'
                                : 'Các thông báo mới từ hệ thống sẽ xuất hiện tại đây.'}
                            </p>
                          </div>
                        );
                      }

                      return displayedList.map((item, idx) => {
                        const unread = isNotifUnread(item);
                        const targetBadge = !item.target || item.target.type === 'all' || !item.target.type ? (
                          <span className="text-[9px] font-extrabold text-sky-600 bg-sky-50 px-1.5 py-0.5 rounded border border-sky-200">Toàn hệ thống</span>
                        ) : item.target.type === 'group' ? (
                          <span className="text-[9px] font-extrabold text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded border border-purple-200">Nhóm: {item.target.groupRole}</span>
                        ) : (
                          <span className="text-[9px] font-extrabold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">Cá nhân</span>
                        );

                        const mediaUrl = item.mediaUrl || item.image;
                        const isVideo = isVideoMedia(mediaUrl, item.mediaType);
                        const ytEmbed = isVideo ? getYouTubeEmbedUrl(mediaUrl) : null;
                        const timeDisplay = formatNotifTime(item.createdAt, item.date, item.time);

                        return (
                          <div 
                            key={item.id || idx} 
                            onClick={() => handleOpenNotification(item)}
                            className={`p-4 transition-colors flex gap-3 text-left cursor-pointer items-start group relative ${
                              unread ? 'bg-blue-50/40 hover:bg-blue-50/70' : 'hover:bg-slate-50/70'
                            }`}
                          >
                            <div 
                              className={`w-1 self-stretch rounded-full flex-shrink-0 mt-1 transition-all ${
                                unread ? 'bg-blue-600 w-1.5 shadow-xs' : ''
                              }`}
                              style={{ backgroundColor: unread ? undefined : (item.color || '#94a3b8') }} 
                            />
                            <div className="flex-1 min-w-0">
                              {/* Sender & Target */}
                              <div className="flex items-center justify-between gap-1.5 mb-1.5">
                                <div className="flex items-center gap-1 min-w-0">
                                  {item.sender?.type === 'admin' || item.sender?.adminNdid ? (
                                    <span className="text-[9.5px] font-bold text-amber-800 bg-amber-100/70 px-1.5 py-0.5 rounded inline-flex items-center gap-1 border border-amber-200/60">
                                      🛡️ {item.sender.adminNdid || item.sender.name || 'Admin'}
                                    </span>
                                  ) : item.sender?.name ? (
                                    <span className="text-[9.5px] font-bold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                                      👤 {item.sender.name}
                                    </span>
                                  ) : null}
                                </div>
                                <div className="flex items-center gap-1.5">
                                  {targetBadge}
                                  {unread && (
                                    <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" title="Chưa đọc" />
                                  )}
                                </div>
                              </div>

                              {/* Title & Time */}
                              <div className="flex items-center justify-between gap-2 mb-1">
                                <h4 
                                  className={`text-[13px] leading-snug truncate ${
                                    unread ? 'font-black text-slate-900' : 'font-bold text-slate-800'
                                  }`}
                                  style={{ color: item.textColor || item.titleColor || undefined }}
                                >
                                  {item.title || 'Thông báo mới'}
                                </h4>
                                <span className="text-[10px] text-slate-400 font-mono flex-shrink-0 flex items-center gap-1">
                                  <Clock size={10} className="text-slate-300" />
                                  {timeDisplay}
                                </span>
                              </div>

                              {/* Direct Media Preview (Image, GIF, Video Player) */}
                              {mediaUrl && (
                                <div className="my-2" onClick={(e) => e.stopPropagation()}>
                                  {isVideo ? (
                                    <div className="space-y-1.5">
                                      <div className="aspect-video w-full rounded-2xl overflow-hidden bg-black border border-slate-200 shadow-xs flex items-center justify-center">
                                        {ytEmbed ? (
                                          <iframe
                                            src={ytEmbed}
                                            title={item.title || "Video thông báo"}
                                            className="w-full h-full border-0"
                                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                            allowFullScreen
                                          />
                                        ) : (
                                          <video
                                            src={mediaUrl}
                                            controls
                                            preload="metadata"
                                            className="w-full max-h-56 object-contain bg-black"
                                          />
                                        )}
                                      </div>
                                      <div className="flex justify-end">
                                        <a
                                          href={mediaUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 text-[10.5px] font-bold text-blue-600 hover:text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200 transition-colors"
                                        >
                                          <span>Mở liên kết Video</span>
                                          <ExternalLink size={11} />
                                        </a>
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="space-y-1.5">
                                      <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-50 flex items-center justify-center max-h-60 shadow-xs">
                                        <img 
                                          src={mediaUrl} 
                                          alt="Media" 
                                          className="w-full max-h-60 object-contain hover:scale-[1.01] transition-transform duration-200" 
                                          loading="lazy"
                                        />
                                      </div>
                                      <div className="flex justify-end">
                                        <a
                                          href={mediaUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 text-[10.5px] font-bold text-blue-600 hover:text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200 transition-colors"
                                        >
                                          <span>Xem ảnh gốc / GIF</span>
                                          <ExternalLink size={11} />
                                        </a>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )}

                              {/* Formatted Content Body */}
                              <div 
                                className="text-xs text-slate-600 leading-relaxed break-words line-clamp-3"
                                dangerouslySetInnerHTML={{ __html: formatRichNotification(item.info || item.content || '') }}
                              />

                              {/* Footer Actions */}
                              <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between gap-2" onClick={(e) => e.stopPropagation()}>
                                <button
                                  type="button"
                                  onClick={(e) => handleToggleReadStatus(item.id, e)}
                                  className="text-[10px] font-bold text-slate-500 hover:text-blue-600 flex items-center gap-1 p-1 rounded transition-colors cursor-pointer"
                                  title={unread ? "Đánh dấu đã đọc" : "Đánh dấu chưa đọc"}
                                >
                                  {unread ? (
                                    <>
                                      <Check size={12} className="text-blue-600" />
                                      <span>Đánh dấu đã đọc</span>
                                    </>
                                  ) : (
                                    <>
                                      <span className="w-2 h-2 rounded-full border-2 border-slate-400 block" />
                                      <span>Đánh dấu chưa đọc</span>
                                    </>
                                  )}
                                </button>

                                {(item.link || item.actionUrl) && (
                                  <a
                                    href={item.link || item.actionUrl}
                                    target={(item.link || item.actionUrl || '').startsWith('http') ? '_blank' : '_self'}
                                    rel="noopener noreferrer"
                                    onClick={() => setNotificationsOpen(false)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] shadow-xs hover:shadow-md transition-all cursor-pointer whitespace-nowrap"
                                  >
                                    <span>{item.linkText || item.actionText || 'Xem chi tiết'}</span>
                                    <ExternalLink size={11} />
                                  </a>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>

                  {/* Dropdown Footer: Link to dedicated /noti page */}
                  <div className="p-2.5 bg-slate-50/90 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500 font-medium px-1 truncate">
                      Lịch sử thông báo
                    </span>
                    <a
                      href="/noti"
                      onClick={(e) => {
                        e.preventDefault();
                        setNotificationsOpen(false);
                        handleNavClick(e, '/noti');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs shadow-xs transition-all cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      <span>Mở trang thông báo</span>
                      <ExternalLink size={12} />
                    </a>
                  </div>
                </div>
              )}
            </div>

            {/* Auth / Account Profile */}
            {currentUser ? (
              <div className="relative shrink-0" ref={accountMenuRef}>
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen(prev => !prev)}
                  className="relative p-0.5 rounded-full hover:ring-2 hover:ring-blue-400 transition-all cursor-pointer shrink-0"
                  title={currentUser.lcid || currentUser.ndid || currentUser.displayName || 'Tài khoản'}
                >
                  {/* Role badge — góc trên phải avatar */}
                  {currentUser && (
                    <span
                      className={`absolute -top-2 -right-1.5 z-10 min-w-[18px] h-[18px] flex items-center justify-center text-[9px] font-black px-1 rounded-full border-2 border-white shadow-md whitespace-nowrap transition-all ${currentRoleInfo.avatarBadgeClasses}`}
                      title={`Vai trò: ${currentRoleInfo.label}`}
                    >
                      {currentRoleInfo.shortBadge}
                    </span>
                  )}
                  <img
                    src={getUserAvatarUrl(currentUser.photoURL, currentUser.displayName || currentUser.lcid || currentUser.ndid)}
                    alt="Avatar"
                    className="w-8 h-8 rounded-full object-cover border-2 border-white shadow-sm shrink-0"
                    onError={(e) => { 
                      (e.target as HTMLImageElement).src = getUserAvatarUrl('', currentUser.displayName || currentUser.lcid || currentUser.ndid); 
                    }}
                  />
                </button>

                {/* Account Popover */}
                {accountMenuOpen && (
                  <div className="absolute right-0 top-12 w-[300px] max-w-[92vw] bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden z-[100010] animate-in fade-in zoom-in-95 duration-150 p-3">
                    <div className="pb-2 border-b border-slate-100 mb-2">
                      <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                        Tài khoản ({accountsList.length || 1}/10)
                      </span>
                    </div>

                    {/* Accounts Switcher List */}
                    <div className="max-h-[180px] overflow-y-auto space-y-1.5 mb-2">
                      {(accountsList.length > 0 ? accountsList : [currentUser]).map((acc, idx) => {
                        const isCurrent = idx === activeAccountIdx;
                        const targetUrl = idx === 0 ? window.location.pathname : `${window.location.pathname}?u=${idx}`;
                        const accRoleInfo = getUserRoleInfo(acc);

                        return (
                          <div 
                            key={idx} 
                            className={`flex items-center justify-between p-2 rounded-xl border transition-all ${
                              isCurrent 
                                ? 'bg-blue-50/70 border-blue-200' 
                                : 'bg-white border-slate-100 hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <img
                                src={getUserAvatarUrl(acc.photoURL, acc.displayName || acc.fullname || acc.lcid || acc.ndid)}
                                alt="avatar"
                                className="w-7 h-7 rounded-full object-cover flex-shrink-0"
                                onError={(e) => { 
                                  (e.target as HTMLImageElement).src = getUserAvatarUrl('', acc.displayName || acc.fullname || acc.lcid || acc.ndid); 
                                }}
                              />
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-bold text-slate-800 truncate flex items-center gap-1.5">
                                  <span className="truncate">{acc.displayName || acc.fullname || 'Thành viên LC Edu'}</span>
                                  <span
                                    className={`shrink-0 inline-flex items-center px-1.5 py-0.2 rounded-md text-[9px] font-black border uppercase tracking-wider ${accRoleInfo.badgeClasses}`}
                                    title={`Vai trò: ${accRoleInfo.label}`}
                                  >
                                    {accRoleInfo.label}
                                  </span>
                                </div>
                                {/* RAW STRING LCID */}
                                <div className="text-[10px] text-slate-500 font-mono truncate flex items-center gap-1">
                                  <span>{acc.lcid || acc.ndid || '—'}</span>
                                  {acc.grade && <span className="text-slate-400">· {acc.grade}</span>}
                                </div>
                              </div>
                            </div>

                            {isCurrent ? (
                              <span className="text-[9px] font-extrabold bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                                Đang dùng
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  const accMgr = (window as any).NDAccounts || (window as any).LCAccounts;
                                  if (accMgr) {
                                    accMgr.switchAccount(idx);
                                    setActiveAccountIdx(idx);
                                    const activeAcc = accMgr.getActiveAccount();
                                    if (activeAcc) setCurrentUser(activeAcc);
                                  }
                                  const searchParams = new URLSearchParams(window.location.search);
                                  if (idx === 0) {
                                    searchParams.delete('u');
                                  } else {
                                    searchParams.set('u', String(idx));
                                  }
                                  const newSearch = searchParams.toString() ? `?${searchParams.toString()}` : '';
                                  const newUrl = `${window.location.pathname}${newSearch}${window.location.hash}`;
                                  if (typeof (window as any).navigateTo === 'function') {
                                    (window as any).navigateTo(newUrl);
                                  } else {
                                    window.history.pushState(null, '', newUrl);
                                  }
                                  window.dispatchEvent(new CustomEvent('nd-account-switched', { detail: { index: idx } }));
                                  window.dispatchEvent(new CustomEvent('cl-route-changed', { detail: { path: window.location.pathname, search: newSearch } }));
                                }}
                                className="text-[10px] font-bold text-blue-600 bg-white hover:bg-blue-50 border border-slate-200 px-2 py-1 rounded-lg cursor-pointer transition-colors"
                              >
                                Chuyển
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Actions */}
                    <div className="pt-2 border-t border-slate-100 flex flex-col gap-1">
                      {(isAdmin || isOwner) && (
                        <a
                          href="/admin"
                          onClick={(e) => {
                            setAccountMenuOpen(false);
                            handleNavClick(e, '/admin');
                          }}
                          className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 transition-all border border-amber-200"
                          title="Trung tâm Quản trị Admin"
                        >
                          <ShieldCheck size={14} className="text-amber-600" />
                          <span>Admin</span>
                        </a>
                      )}
                      {(currentUser?.eduRole === 'teacher' || currentUser?.isVerifiedTeacher || currentUser?.teacherTier === 'verified' || isAdmin) && (
                        <a
                          href="/teacher"
                          onClick={(e) => {
                            setAccountMenuOpen(false);
                            handleNavClick(e, '/teacher');
                          }}
                          className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 transition-all border border-emerald-200"
                        >
                          <GraduationCap size={14} className="text-emerald-600" />
                          <span>Công cụ Giáo viên</span>
                        </a>
                      )}
                      {accountsList.length < 10 && (
                        <a
                          href="/auth/login/?addAccount=true"
                          onClick={(e) => {
                            setAccountMenuOpen(false);
                            handleNavClick(e, '/auth/login/?addAccount=true');
                          }}
                          className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-blue-600 bg-blue-50/60 hover:bg-blue-100/70 transition-all border border-blue-200/50"
                        >
                          <UserPlus size={14} />
                          <span>Thêm tài khoản khác</span>
                        </a>
                      )}
                      <a
                        href="/auth/settings/"
                        onClick={(e) => {
                          setAccountMenuOpen(false);
                          handleNavClick(e, '/auth/settings/');
                        }}
                        className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 transition-all"
                      >
                        <Settings size={14} />
                        <span>Cài đặt tài khoản</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => { setAccountMenuOpen(false); setSupportModalOpen(true); }}
                        className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-blue-600 hover:bg-blue-50 transition-all text-left w-full"
                      >
                        <Headset size={14} />
                        <span>Hỗ trợ & Duyệt GV</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleLogoutCurrent}
                        className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 transition-all text-left"
                      >
                        <LogOut size={14} />
                        <span>Đăng xuất tài khoản này</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleLogoutAll}
                        className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 transition-all text-left"
                      >
                        <LogOut size={14} />
                        <span>Đăng xuất tất cả</span>
                      </button>

                      {/* Hiển thị số phiên bản hệ thống */}
                      <div className="pt-2 mt-1 border-t border-slate-100 px-3 py-1 flex items-center justify-between text-[10px] text-slate-400 font-mono">
                        <span>Phiên bản LC Edu</span>
                        <span className="font-bold text-slate-500">{SYSTEM_VERSION}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setAuthModalMode('login');
                    setAuthModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-black text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-sm shadow-blue-500/25 transition-all cursor-pointer whitespace-nowrap"
                  title="Đăng nhập tài khoản LCID"
                >
                  <UserIcon size={13} className="shrink-0" />
                  <span>Đăng nhập LCID</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthModalMode('register');
                    setAuthModalOpen(true);
                  }}
                  className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-blue-600 bg-blue-50 hover:bg-blue-100/80 border border-blue-200 transition-all cursor-pointer whitespace-nowrap"
                  title="Đăng ký tài khoản LCID mới"
                >
                  <UserPlus size={13} className="shrink-0" />
                  <span>Đăng ký</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    window.dispatchEvent(new CustomEvent('cl-edu-open-code'));
                  }}
                  className="hidden xl:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 border border-slate-200 transition-all cursor-pointer whitespace-nowrap"
                  title="Vào thi ngay bằng mã đề"
                >
                  <span>Mã đề</span>
                </button>
              </div>
            )}

            {/* Mobile Menu Hamburger */}
            <button
              ref={mobileBtnRef}
              type="button"
              onClick={() => setMobileMenuOpen(prev => !prev)}
              className="md:hidden p-2 rounded-xl bg-white/80 border border-slate-200 text-slate-600 hover:bg-slate-100 transition-all shrink-0 cursor-pointer"
              aria-label="Menu"
            >
              {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>

        </div>

        {/* Mobile Navigation Popover Card — Kiểu hộp popover lơ lửng giống mục user */}
        {mobileMenuOpen && (
          <>
            <div
              className="md:hidden fixed inset-0 z-[100005] bg-slate-900/20 backdrop-blur-2xs animate-in fade-in duration-150"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <div
              ref={mobileMenuRef}
              className="md:hidden absolute right-2 sm:right-4 top-[56px] w-[320px] max-w-[calc(100vw-1rem)] bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden z-[100010] animate-in fade-in zoom-in-95 duration-150 p-3 max-h-[82vh] overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden flex flex-col gap-1.5"
            >
            {currentUser && (
              <div className="flex items-center gap-2.5 p-2.5 mb-2 bg-slate-50/90 rounded-2xl border border-slate-200/80">
                <div className="relative shrink-0">
                  <img
                    src={getUserAvatarUrl(currentUser.photoURL, currentUser.displayName || currentUser.lcid || currentUser.ndid)}
                    alt="Avatar"
                    className="w-9 h-9 rounded-full object-cover border border-slate-200 shadow-2xs"
                  />
                  <span
                    className={`absolute -top-1.5 -right-1 z-10 min-w-[16px] h-[16px] flex items-center justify-center text-[8px] font-black px-1 rounded-full border border-white shadow-xs ${currentRoleInfo.avatarBadgeClasses}`}
                    title={currentRoleInfo.label}
                  >
                    {currentRoleInfo.shortBadge}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-bold text-slate-900 truncate">
                      {currentUser.displayName || currentUser.fullname || 'Thành viên'}
                    </span>
                    <span
                      className={`inline-flex items-center px-1.5 py-0.2 rounded-md text-[9px] font-black border uppercase ${currentRoleInfo.badgeClasses}`}
                    >
                      {currentRoleInfo.label}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono truncate">
                    {currentUser.lcid || currentUser.ndid || '—'}
                  </div>
                </div>
              </div>
            )}
            <div className="px-3.5 pb-1 text-[10px] font-black uppercase tracking-wider text-slate-400">Khám phá & học tập</div>
            {navLinks.map((link) => {
              const isHomeActive = link.tab === 'home' && (cleanCurrentPath === '/' || cleanCurrentPath === '/index.html');
              const isExamActive = link.tab === 'exam' && (cleanCurrentPath.startsWith('/exam'));
              const isQuizActive = link.tab === 'quiz' && cleanCurrentPath.startsWith('/quiz');
              const isLearnActive = link.tab === 'learn' && (cleanCurrentPath.startsWith('/learn'));
              const isTimetableActive = link.tab === 'timetable' && (cleanCurrentPath.startsWith('/timetable') || cleanCurrentPath.startsWith('/timtable'));
              const isPhysicsLabActive = link.tab === 'physics-lab' && cleanCurrentPath.startsWith('/physics-lab');
              const isStatusActive = link.tab === 'status' && cleanCurrentPath.startsWith('/status');
              const isActive = link.tab === 'home' ? isHomeActive : (link.tab === 'learn' ? isLearnActive : (link.tab === 'quiz' ? isQuizActive : (link.tab === 'timetable' ? isTimetableActive : (link.tab === 'physics-lab' ? isPhysicsLabActive : (link.tab === 'status' ? isStatusActive : isExamActive)))));
              const Icon = link.icon;

              return (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={(e) => handleNavClick(e, link.href)}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-extrabold transition-all ${
                    isActive 
                      ? 'bg-blue-600 text-white' 
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon size={16} />
                    <span>{link.mobileLabel || link.label}</span>
                  </div>
                </a>
              );
            })}

            <div className="mt-2 border-t border-slate-100 pt-2">
              <div className="px-3.5 pb-1 text-[10px] font-black uppercase tracking-wider text-slate-400">Lớp học</div>
            </div>
            <a
              href={classHref}
              onClick={(e) => handleNavClick(e, classHref)}
              className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-extrabold transition-all ${
                cleanCurrentPath.startsWith('/class')
                  ? 'bg-teal-600 text-white'
                  : 'text-teal-700 bg-teal-50 hover:bg-teal-100'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <GraduationCap size={16} />
                <span>Lớp học</span>
              </div>
            </a>

            {currentUser && (
              <div className="pt-2.5 mt-1 border-t border-slate-100 flex flex-col gap-1.5">
                <div className="px-3.5 pb-1 text-[10px] font-black uppercase tracking-wider text-slate-400">Công cụ quản lý</div>
                {isTeacherUser && (
                  <a
                    href="/teacher"
                    onClick={(e) => {
                      setMobileMenuOpen(false);
                      handleNavClick(e, '/teacher');
                    }}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 transition-all border border-emerald-200"
                  >
                    <GraduationCap size={16} className="text-emerald-600" />
                    <span>Công cụ Giáo viên</span>
                  </a>
                )}
                {(isAdmin || isOwner) && (
                  <a
                    href="/admin"
                    onClick={(e) => {
                      setMobileMenuOpen(false);
                      handleNavClick(e, '/admin');
                    }}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold text-orange-700 bg-orange-50 hover:bg-orange-100 transition-all border border-orange-200"
                    title="Trung tâm Quản trị Admin"
                  >
                    <ShieldCheck size={16} className="text-orange-600" />
                    <span>Admin</span>
                  </a>
                )}
                <a
                  href="/auth/settings/"
                  onClick={(e) => {
                    setMobileMenuOpen(false);
                    handleNavClick(e, '/auth/settings/');
                  }}
                  className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 transition-all"
                >
                  <Settings size={16} />
                  <span>Cài đặt tài khoản</span>
                </a>
                <button
                  type="button"
                  onClick={() => { setMobileMenuOpen(false); setSupportModalOpen(true); }}
                  className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold text-blue-600 hover:bg-blue-50 transition-all text-left w-full border border-blue-100"
                >
                  <Headset size={16} className="text-blue-600" />
                  <span>Hỗ trợ & Duyệt GV</span>
                </button>
              </div>
            )}

            {!currentUser && (
              <div className="pt-2.5 mt-1 border-t border-slate-100 flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setAuthModalMode('login');
                    setAuthModalOpen(true);
                  }}
                  className="flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl text-xs font-black text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 transition-all shadow-sm"
                >
                  <UserIcon size={14} />
                  <span>Đăng nhập LCID</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setAuthModalMode('register');
                    setAuthModalOpen(true);
                  }}
                  className="flex items-center justify-center gap-2 w-full py-2 px-4 rounded-xl text-xs font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 transition-colors border border-blue-200"
                >
                  <UserPlus size={14} />
                  <span>Đăng ký tài khoản</span>
                </button>
              </div>
            )}

            {/* Hiển thị số phiên bản hệ thống trên mobile drawer */}
            <div className="pt-2.5 mt-1 border-t border-slate-100 flex items-center justify-between px-3.5 py-1.5 text-[11px] text-slate-400 font-mono">
              <span>Phiên bản LC Edu</span>
              <span className="font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-lg border border-slate-200/70">
                {SYSTEM_VERSION}
              </span>
            </div>
          </div>
        </>
      )}
      </header>

      {/* Floating Quick Tools Modal */}
      {toolsOpen && (
        <div className="fixed top-16 right-4 sm:right-8 w-[320px] bg-white/95 backdrop-blur-2xl rounded-2xl shadow-2xl border border-slate-200/90 z-[100015] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
          {/* Header Tabs */}
          <div className="flex border-b border-slate-100 bg-slate-50/80 p-1 gap-1">
            <button
              type="button"
              onClick={() => setActiveToolTab('qr')}
              className={`flex-1 py-1.5 rounded-xl text-[10px] font-bold flex flex-col items-center gap-1 transition-all ${
                activeToolTab === 'qr' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <QrCode size={13} />
              <span>Mã QR</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveToolTab('calc')}
              className={`flex-1 py-1.5 rounded-xl text-[10px] font-bold flex flex-col items-center gap-1 transition-all ${
                activeToolTab === 'calc' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Calculator size={13} />
              <span>Máy tính</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveToolTab('timer')}
              className={`flex-1 py-1.5 rounded-xl text-[10px] font-bold flex flex-col items-center gap-1 transition-all ${
                activeToolTab === 'timer' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Timer size={13} />
              <span>Đồng hồ</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveToolTab('notes')}
              className={`flex-1 py-1.5 rounded-xl text-[10px] font-bold flex flex-col items-center gap-1 transition-all ${
                activeToolTab === 'notes' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <FileText size={13} />
              <span>Ghi chú</span>
            </button>
            <button
              type="button"
              onClick={() => setToolsOpen(false)}
              className="px-2 text-slate-400 hover:text-slate-600 text-xs font-bold"
            >
              ✕
            </button>
          </div>

          <div className="p-4">
            {/* Tab: QR Code */}
            {activeToolTab === 'qr' && (
              <div className="flex flex-col items-center gap-3">
                <div className="p-2 bg-white rounded-xl border border-slate-200 shadow-sm">
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(typeof window !== 'undefined' ? window.location.href : '')}`}
                    alt="QR Code"
                    className="w-32 h-32"
                  />
                </div>
                <button
                  type="button"
                  onClick={copyPageUrl}
                  className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-all"
                >
                  {copiedUrl ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedUrl ? 'Đã sao chép link!' : 'Sao chép link trang'}</span>
                </button>
              </div>
            )}

            {/* Tab: Calculator */}
            {activeToolTab === 'calc' && (
              <div className="space-y-2">
                <div className="bg-slate-100 rounded-xl p-2.5 text-right font-mono text-base font-bold text-slate-800 min-h-[38px] truncate">
                  {calcDisplay}
                </div>
                <div className="grid grid-cols-4 gap-1 text-xs font-bold">
                  {['C', '(', ')', '/'].map(btn => (
                    <button key={btn} onClick={() => handleCalcClick(btn)} className="p-2 rounded-lg bg-sky-50 text-sky-700 hover:bg-sky-100">{btn}</button>
                  ))}
                  {['7', '8', '9', '*'].map(btn => (
                    <button key={btn} onClick={() => handleCalcClick(btn)} className={`p-2 rounded-lg ${btn === '*' ? 'bg-sky-50 text-sky-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>{btn === '*' ? '×' : btn}</button>
                  ))}
                  {['4', '5', '6', '-'].map(btn => (
                    <button key={btn} onClick={() => handleCalcClick(btn)} className={`p-2 rounded-lg ${btn === '-' ? 'bg-sky-50 text-sky-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>{btn}</button>
                  ))}
                  {['1', '2', '3', '+'].map(btn => (
                    <button key={btn} onClick={() => handleCalcClick(btn)} className={`p-2 rounded-lg ${btn === '+' ? 'bg-sky-50 text-sky-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>{btn}</button>
                  ))}
                  <button onClick={() => handleCalcClick('0')} className="p-2 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200">0</button>
                  <button onClick={() => handleCalcClick('.')} className="p-2 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200">.</button>
                  <button onClick={() => handleCalcClick('back')} className="p-2 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100">⌫</button>
                  <button onClick={() => handleCalcClick('=')} className="p-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700">=</button>
                </div>
              </div>
            )}

            {/* Tab: Pomodoro Timer */}
            {activeToolTab === 'timer' && (
              <div className="flex flex-col items-center gap-3 py-1">
                <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Đồng hồ Pomodoro</span>
                <div className="text-3xl font-extrabold font-mono text-slate-800 tracking-tight">
                  {formatTimer(timerSeconds)}
                </div>
                <div className="flex gap-2 w-full">
                  <button
                    type="button"
                    onClick={() => setTimerRunning(!timerRunning)}
                    className="flex-1 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-all"
                  >
                    {timerRunning ? 'Tạm dừng' : 'Bắt đầu'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTimerRunning(false);
                      setTimerSeconds(25 * 60);
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-all"
                  >
                    Đặt lại
                  </button>
                </div>
              </div>
            )}

            {/* Tab: Quick Notes */}
            {activeToolTab === 'notes' && (
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider block">Ghi chú cá nhân</span>
                <textarea
                  value={quickNote}
                  onChange={(e) => {
                    setQuickNote(e.target.value);
                    localStorage.setItem('nd_quick_notes', e.target.value);
                  }}
                  placeholder="Ghi chú nhanh ở đây... (Tự động lưu)"
                  className="w-full h-28 p-2.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Notification Detail Modal */}
      {selectedNotif && (
        <div 
          onClick={() => setSelectedNotif(null)}
          className="fixed inset-0 z-[100020] bg-slate-900/40 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-lg w-full max-h-[85vh] overflow-y-auto p-6 shadow-2xl border border-slate-100 flex flex-col gap-4 text-left animate-in zoom-in-95 duration-200"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-mono font-bold text-slate-500 flex items-center gap-1">
                  <Clock size={12} className="text-slate-400" />
                  {formatNotifTime(selectedNotif.createdAt, selectedNotif.date, selectedNotif.time)}
                </span>
                {!selectedNotif.target || selectedNotif.target.type === 'all' || !selectedNotif.target.type ? (
                  <span className="text-[10px] font-extrabold text-sky-600 bg-sky-50 px-2 py-0.5 rounded-full border border-sky-200">Toàn hệ thống</span>
                ) : selectedNotif.target.type === 'group' ? (
                  <span className="text-[10px] font-extrabold text-purple-600 bg-purple-50 px-2 py-0.5 rounded-full border border-purple-200">Nhóm: {selectedNotif.target.groupRole}</span>
                ) : (
                  <span className="text-[10px] font-extrabold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">Cá nhân</span>
                )}
              </div>
              <button 
                type="button"
                onClick={() => setSelectedNotif(null)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold text-xs flex items-center justify-center transition-all cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Sender */}
            {selectedNotif.sender && (
              <div className="flex items-center gap-2 flex-wrap text-xs">
                {selectedNotif.sender.type === 'admin' || selectedNotif.sender.adminNdid ? (
                  <span className="font-bold text-amber-800 bg-amber-100/80 px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5 border border-amber-200">
                    🛡️ {selectedNotif.sender.adminNdid || selectedNotif.sender.name || 'Quản trị viên'}
                  </span>
                ) : selectedNotif.sender.name ? (
                  <span className="font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5 border border-slate-200">
                    👤 {selectedNotif.sender.name}
                  </span>
                ) : null}

                {selectedNotif.sender.collaborators && selectedNotif.sender.collaborators.length > 0 && (
                  <span className="text-slate-500 text-[11px] flex items-center gap-1">
                    cùng {selectedNotif.sender.collaborators.map((c, i) => (
                      <span key={i} className="font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                        {c}
                      </span>
                    ))}
                  </span>
                )}
              </div>
            )}

            {/* Title */}
            <h3 
              className="text-lg font-extrabold leading-snug"
              style={{ color: selectedNotif.textColor || '#0f172a' }}
            >
              {selectedNotif.title}
            </h3>

            {/* Attached Media (Image, GIF, Video) */}
            {(() => {
              const mediaUrl = selectedNotif.mediaUrl || selectedNotif.image;
              const isVideo = isVideoMedia(mediaUrl, selectedNotif.mediaType);
              const ytEmbed = isVideo ? getYouTubeEmbedUrl(mediaUrl) : null;

              if (!mediaUrl) return null;

              if (isVideo) {
                return (
                  <div className="space-y-2">
                    <div className="rounded-2xl overflow-hidden border border-slate-200 bg-black aspect-video w-full flex items-center justify-center">
                      {ytEmbed ? (
                        <iframe
                          src={ytEmbed}
                          title="Video thông báo"
                          className="w-full h-full border-0"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                          allowFullScreen
                        />
                      ) : (
                        <video
                          src={mediaUrl}
                          controls
                          className="w-full max-h-72 object-contain bg-black"
                        />
                      )}
                    </div>
                    <div className="flex justify-end">
                      <a
                        href={mediaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-[11px] font-bold text-blue-600 hover:text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-200 transition-colors"
                      >
                        <span>Mở liên kết Video</span>
                        <ExternalLink size={12} />
                      </a>
                    </div>
                  </div>
                );
              }

              return (
                <div className="space-y-2">
                  <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-50 max-h-72 flex items-center justify-center">
                    <img 
                      src={mediaUrl} 
                      alt="Banner" 
                      className="w-full max-h-72 object-contain"
                    />
                  </div>
                  <div className="flex justify-end">
                    <a
                      href={mediaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold text-blue-600 hover:text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-200 transition-colors"
                    >
                      <span>Xem ảnh gốc / GIF</span>
                      <ExternalLink size={12} />
                    </a>
                  </div>
                </div>
              );
            })()}

            {/* Content Body */}
            <div 
              className="text-sm text-slate-700 leading-relaxed break-words"
              dangerouslySetInnerHTML={{ __html: formatRichNotification(selectedNotif.content || selectedNotif.info) }}
            />

            {/* Modal Bottom Actions Bar */}
            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleToggleReadStatus(selectedNotif.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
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
                        setCopiedNotifLink(true);
                        setTimeout(() => setCopiedNotifLink(false), 2000);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                    title="Sao chép liên kết"
                  >
                    {copiedNotifLink ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                    <span>{copiedNotifLink ? "Đã sao chép" : "Sao chép link"}</span>
                  </button>
                )}
              </div>

              {(selectedNotif.link || selectedNotif.actionUrl) && (
                <a
                  href={selectedNotif.link || selectedNotif.actionUrl}
                  target={(selectedNotif.link || selectedNotif.actionUrl || '').startsWith('http') ? '_blank' : '_self'}
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md shadow-blue-500/20 transition-all cursor-pointer"
                >
                  <span>{selectedNotif.linkText || selectedNotif.actionText || 'Xem chi tiết'}</span>
                  <ExternalLink size={13} />
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Support & Teacher Verification Channels Modal */}
      {supportModalOpen && (
        <div className="fixed inset-0 z-[100030] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Headset size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900">
                    Liên hệ Hỗ trợ &amp; Duyệt Giáo viên
                  </h3>
                  <p className="text-[11px] text-slate-400 font-medium">
                    Chọn kênh kết nối trực tiếp với Quản trị viên LC Edu
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSupportModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-3 bg-blue-50/70 border border-blue-100 rounded-2xl text-xs text-blue-900 space-y-1">
              <span className="font-extrabold block">Quy trình cấp quyền Giáo viên:</span>
              <p className="text-[11px] text-blue-800 leading-relaxed font-normal">
                Để đăng bài thi, giao bài tập cho lớp và quản trị học sinh, bạn vui lòng nhắn tin cho Admin kèm <strong>LCID</strong> và thông tin trường/lớp để được duyệt quyền nhanh chóng.
              </p>
            </div>

            <div className="space-y-2 pt-1">
              {contactLinks.map((contact, idx) => (
                <a
                  key={idx}
                  href={contact.url}
                  target={contact.url.startsWith('/') ? '_self' : '_blank'}
                  rel="noopener noreferrer"
                  className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 hover:border-blue-500 hover:bg-slate-50 transition-all group cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    {contact.logo ? (
                      <img src={contact.logo} alt="" className="w-6 h-6 object-contain shrink-0" />
                    ) : (
                      <div className="w-6 h-6 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center font-black text-xs shrink-0">
                        💬
                      </div>
                    )}
                    <span className="text-xs font-bold text-slate-800 group-hover:text-blue-600 transition-colors">
                      {contact.name}
                    </span>
                  </div>
                  <ExternalLink size={14} className="text-slate-400 group-hover:text-blue-600 transition-colors shrink-0" />
                </a>
              ))}
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => setSupportModalOpen(false)}
                className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Universal LC Edu Authentication Popup Modal */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        defaultMode={authModalMode}
        onSuccess={(user) => {
          setCurrentUser(user as any);
        }}
      />
      {/* Universal LCAI Assistant React Modal */}
      <LCAIAssistantModal
        isOpen={lcaiModalOpen}
        onClose={() => {
          setLcaiModalOpen(false);
          setLcaiInitialPrompt(undefined);
        }}
        initialPrompt={lcaiInitialPrompt}
      />
    </>
  );
}

