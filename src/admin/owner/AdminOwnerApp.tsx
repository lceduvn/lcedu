import React, { useEffect, useState } from 'react';
import Navbar from '@/src/components/Navbar';
import {
  subscribeProctoringSystemFlags,
  saveProctoringSystemFlags,
  DEFAULT_PROCTORING_SYSTEM_FLAGS,
} from '../edu/services/firebaseService';
import type { ProctoringSystemFlags } from '../edu/types';
import {
  Users,
  Bell,
  Key,
  Shield,
  Crown,
  Search,
  RefreshCw,
  Plus,
  Trash2,
  Eye,
  CheckCircle2,
  XCircle,
  ExternalLink,
  MessageSquare,
  Sparkles,
  ShieldAlert,
  Send,
  Calendar,
  Lock,
  LockOpen,
  Headset,
  Sliders,
  Check,
  UserX,
  Globe,
  Power,
  Layers,
  EyeOff,
  LogIn,
  LogOut,
  AlertTriangle,
  Edit2,
  Clock
} from 'lucide-react';
import { deduplicateAndMergeUsers, type UserRecord } from '../userUtils';
import { isUserEligibleForNotification } from '../../utils/notificationAudience';

interface NotificationItem {
  id: string;
  title: string;
  content: string;
  image?: string;
  mediaType?: 'image' | 'gif' | 'video' | 'none';
  mediaUrl?: string;
  mediaLink?: string;
  link?: string;
  linkText?: string;
  actionText?: string;
  actionUrl?: string;
  titleColor?: string;
  createdAt?: number;
  updatedAt?: number;
  scheduled?: boolean;
  scheduledTimestamp?: number;
  stt?: number;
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
}

function getYouTubeEmbedUrl(url: string): string | null {
  if (!url) return null;
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  return (match && match[2].length === 11)
    ? `https://www.youtube-nocookie.com/embed/${match[2]}`
    : null;
}

function getYouTubeThumbnail(url: string): string | null {
  if (!url) return null;
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  return (match && match[2].length === 11)
    ? `https://img.youtube.com/vi/${match[2]}/hqdefault.jpg`
    : null;
}

function cleanFirestoreData<T>(obj: T): T {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj !== 'object') return obj;
  if (obj instanceof Date) return obj;
  if (Array.isArray(obj)) {
    return obj.map(item => cleanFirestoreData(item)).filter(item => item !== undefined) as any;
  }
  const result: Record<string, any> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val !== undefined) {
      result[key] = cleanFirestoreData(val);
    }
  }
  return result as T;
}

export default function AdminOwnerApp({ hideNavbar = false }: { hideNavbar?: boolean } = {}) {
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [isDenied, setIsDenied] = useState(false);

  // Active Tab
  const [activeTab, setActiveTab] = useState<'users' | 'notifications' | 'ai-config' | 'support-config' | 'env-config' | 'portal-config' | 'proctoring-flags'>('users');

  // Proctoring System Flags (Tắt/bật các tính năng tốn hạn mức trên toàn hệ thống)
  const [proctoringFlags, setProctoringFlags] = useState<ProctoringSystemFlags>(DEFAULT_PROCTORING_SYSTEM_FLAGS);
  const [savingProctoringFlags, setSavingProctoringFlags] = useState(false);
  const [proctoringFlagsMsg, setProctoringFlagsMsg] = useState('');

  // Tab 5: Multi-Site Environment State (Công khai & Thử nghiệm)
  const [stagingActive, setStagingActive] = useState<boolean>(true);
  const [productionActive, setProductionActive] = useState<boolean>(true);
  const [envMaintenanceMessage, setEnvMaintenanceMessage] = useState<string>(
    'Quay lại sau nhé bạn yêu, chúng mình đang nâng cấp để cho bạn một môi trường học tập thật tốt!'
  );
  const [envStickerUrl, setEnvStickerUrl] = useState<string>(
    'https://cdn.pixabay.com/animation/2022/12/05/15/23/15-23-06-837_512.gif'
  );
  const [envStatus, setEnvStatus] = useState<'idle' | 'loading' | 'saved' | 'error'>('idle');
  const [envLastUpdated, setEnvLastUpdated] = useState<string>('');
  const [envUpdatedBy, setEnvUpdatedBy] = useState<string>('');
  const [envPreviewOpen, setEnvPreviewOpen] = useState<boolean>(false);
  const [envPreviewSite, setEnvPreviewSite] = useState<'staging' | 'production'>('staging');
  const [envToastMsg, setEnvToastMsg] = useState<{ text: string; type: 'success' | 'danger' } | null>(null);

  // Tab 6: Portal Homepage & Social Links State
  const [portalIntroTitle, setPortalIntroTitle] = useState('LC Edu — Nền tảng Giáo dục & Khảo thí Trực tuyến');
  const [portalIntroTagline, setPortalIntroTagline] = useState('Học tập thông minh · Khảo thí chuẩn mực · Tương tác thời gian thực');
  const [portalIntroDescription, setPortalIntroDescription] = useState('Hệ thống tích hợp toàn diện các phân hệ: Soạn bài học & tài liệu đa phương tiện, khảo thí GDPT 2018, đấu trí Quiz trực tiếp, mô phỏng thí nghiệm vật lý, thời khóa biểu và quản lý lớp học trực tuyến.');
  const [portalSocialLinks, setPortalSocialLinks] = useState<Array<{ id: string; name: string; url: string; icon?: string; color?: string }>>([
    { id: 'fb', name: 'Facebook', url: 'https://facebook.com', icon: 'facebook' },
    { id: 'yt', name: 'YouTube', url: 'https://youtube.com', icon: 'youtube' },
    { id: 'tt', name: 'TikTok', url: 'https://tiktok.com', icon: 'tiktok' },
  ]);
  const [portalStatus, setPortalStatus] = useState<'idle' | 'loading' | 'saved' | 'error'>('idle');
  const [portalLastUpdated, setPortalLastUpdated] = useState('');
  const [portalUpdatedBy, setPortalUpdatedBy] = useState('');
  const [newSocialName, setNewSocialName] = useState('');
  const [newSocialUrl, setNewSocialUrl] = useState('');
  const [newSocialIcon, setNewSocialIcon] = useState('facebook');
  const [customIconUrl, setCustomIconUrl] = useState('');


  // In-Page Owner Login State (Chỉ mở khi truy cập đúng đường dẫn /admin/owner)
  const [loginIdentity, setLoginIdentity] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Tab 1: Users State
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserRecord | null>(null);
  const [modalRole, setModalRole] = useState('user');
  const [modalLevel, setModalLevel] = useState('');
  const [modalEduRole, setModalEduRole] = useState('student');
  const [updatingRole, setUpdatingRole] = useState(false);

  // Lock modal state (Owner có thể khóa)
  const [lockModal, setLockModal] = useState<UserRecord | null>(null);
  const [lockReason, setLockReason] = useState('');
  const [lockPreset, setLockPreset] = useState('1d');
  const [lockCustomDays, setLockCustomDays] = useState(7);
  const [locking, setLocking] = useState(false);

  // Delete permanent modal state (Chỉ Owner)
  const [deleteModal, setDeleteModal] = useState<UserRecord | null>(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [reconciling, setReconciling] = useState(false);

  // Tab 2: Notifications State
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notifsLoading, setNotifsLoading] = useState(false);
  const [notifTitle, setNotifTitle] = useState('');
  const [notifContent, setNotifContent] = useState('');
  const [notifImage, setNotifImage] = useState('');
  const [notifMediaType, setNotifMediaType] = useState<'none' | 'image' | 'gif' | 'video'>('none');
  const [notifMediaUrl, setNotifMediaUrl] = useState('');
  const [notifLink, setNotifLink] = useState('');
  const [notifLinkText, setNotifLinkText] = useState('Xem chi tiết');
  const [notifTitleColor, setNotifTitleColor] = useState('#0f172a');
  const [notifSenderType, setNotifSenderType] = useState<'admin' | 'custom'>('admin');
  const [notifCustomSender, setNotifCustomSender] = useState('Ban Quản trị LC Edu');
  const [notifCollaborators, setNotifCollaborators] = useState('');
  const [notifTargetType, setNotifTargetType] = useState<'all' | 'group' | 'user'>('all');
  const [notifTargetGroup, setNotifTargetGroup] = useState('student');
  const [notifRecipients, setNotifRecipients] = useState('');
  const [notifIsScheduled, setNotifIsScheduled] = useState(false);
  const [notifScheduledDate, setNotifScheduledDate] = useState('');
  const [editingNotifId, setEditingNotifId] = useState<string | null>(null);
  const [editingNotifCreatedAt, setEditingNotifCreatedAt] = useState<number | null>(null);
  const [notifSearch, setNotifSearch] = useState('');
  const [notifFilterAudience, setNotifFilterAudience] = useState<'all' | 'group' | 'user' | ''>('');
  const [sendingNotif, setSendingNotif] = useState(false);

  // Tab 3: AI Config State
  const [aiKey, setAiKey] = useState('');
  const [aiStatus, setAiStatus] = useState<'idle' | 'loading' | 'saved' | 'error'>('idle');
  const [aiLastUpdated, setAiLastUpdated] = useState<string>('');

  // Tab 4: Support & Contact on React Navbar Config State
  const [supportModalTitle, setSupportModalTitle] = useState('Liên hệ Hỗ trợ & Duyệt Giáo viên');
  const [supportModalSubtitle, setSupportModalSubtitle] = useState('Chọn kênh kết nối trực tiếp với Quản trị viên LC Edu');
  const [supportModalNotice, setSupportModalNotice] = useState('Để đăng bài thi, giao bài tập cho lớp và quản trị học sinh, bạn vui lòng nhắn tin cho Admin kèm NDID và thông tin trường/lớp để được duyệt quyền nhanh chóng.');
  const [supportEmail, setSupportEmail] = useState('lcedu.vn@gmail.com');
  const [supportChatUrl, setSupportChatUrl] = useState('/chat?admin');
  const [supportTeamName, setSupportTeamName] = useState('LC Edu Support Team');
  const [savingSupport, setSavingSupport] = useState(false);
  const [supportSavedMsg, setSupportSavedMsg] = useState(false);

  // 1. Auth Gate (Strictly Owner Only)
  useEffect(() => {
    let unsubscribe: (() => void) | null = null;
    let firestoreUnsub: (() => void) | null = null;
    let pollInterval: any = null;

    async function bindDirectFirestore(uid: string) {
      if (!uid) return;
      try {
        let db = (window as any).firebaseFirestore;
        if (!db) {
          await new Promise((resolve) => {
            if ((window as any).firebaseFirestore) return resolve(true);
            window.addEventListener('firebase-ready', () => resolve(true), { once: true });
            setTimeout(resolve, 2000);
          });
          db = (window as any).firebaseFirestore;
        }
        if (db) {
          const { doc, onSnapshot } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js');
          if (firestoreUnsub) firestoreUnsub();
          firestoreUnsub = onSnapshot(doc(db, 'users', uid), (snap: any) => {
            if (snap && snap.exists && snap.exists()) {
              const fresh = snap.data();
              setCurrentUser((prev: any) => {
                const merged = { ...prev, ...fresh, uid, codeId: fresh.codeId || uid };
                const isOwner = merged.adminLevel === 'owner' || merged.role === 'owner';
                setIsDenied(!isOwner || merged.status === 'banned');
                setLoading(false);
                return merged;
              });
            }
          });
        }
      } catch (_) {}
    }

    function setupAuth() {
      const canonicalAuth = (window as any).canonicalAuth;
      if (!canonicalAuth || typeof canonicalAuth.onAuthStateChanged !== 'function') return false;
      if (pollInterval) { clearInterval(pollInterval); pollInterval = null; }

      unsubscribe = canonicalAuth.onAuthStateChanged((authData: any) => {
        const state = typeof authData === 'string' ? authData : authData?.state;
        if (state === 'unauthenticated' || state === 'error') {
          // Không redirect sang /auth/login - hiển thị form đăng nhập Owner ngay tại /admin/owner
          setCurrentUser(null);
          setIsDenied(true);
          setLoading(false);
          return;
        }
        if (state === 'authenticated') {
          const p = authData.profile || canonicalAuth.getUserProfile();
          if (!p) {
            setCurrentUser(null);
            setIsDenied(true);
            setLoading(false);
            return;
          }
          setCurrentUser(p);
          const isOwner = p.adminLevel === 'owner' || p.role === 'owner';
          if (isOwner && p.status !== 'banned') {
            setIsDenied(false);
            setLoading(false);
          } else {
            setTimeout(() => {
              setCurrentUser((latest: any) => {
                const checkOwner = latest?.adminLevel === 'owner' || latest?.role === 'owner';
                setIsDenied(!checkOwner || latest?.status === 'banned');
                setLoading(false);
                return latest;
              });
            }, 500);
          }

          const targetUid = p.codeId || p.uid || authData.codeId || authData.uid;
          if (targetUid) {
            bindDirectFirestore(targetUid);
          }
        }
      });
      return true;
    }

    if (!setupAuth()) {
      pollInterval = setInterval(() => { setupAuth(); }, 150);
    }

    // Fallback: sau 4s nếu vẫn chưa xong auth thì tắt spinner để hiện khung đăng nhập
    const authTimeout = setTimeout(() => {
      setLoading(false);
    }, 4000);

    // Sync tab from hash
    const hash = window.location.hash.replace('#/', '');
    if (hash === 'users' || hash === 'notifications' || hash === 'ai-config' || hash === 'support-config' || hash === 'env-config' || hash === 'portal-config' || hash === 'proctoring-flags') {
      setActiveTab(hash as any);
    }

    const onHashChange = () => {
      const h = window.location.hash.replace('#/', '');
      if (h === 'users' || h === 'notifications' || h === 'ai-config' || h === 'support-config' || h === 'env-config' || h === 'portal-config' || h === 'proctoring-flags') {
        setActiveTab(h as any);
      }
    };
    window.addEventListener('hashchange', onHashChange);

    return () => {
      if (pollInterval) clearInterval(pollInterval);
      if (unsubscribe) unsubscribe();
      if (firestoreUnsub) firestoreUnsub();
      clearTimeout(authTimeout);
      window.removeEventListener('hashchange', onHashChange);
    };
  }, []);

  // Realtime synchronization for Environment Configuration (Firestore onSnapshot)
  useEffect(() => {
    let unsub: (() => void) | null = null;
    let cancelled = false;

    async function bindRealtimeEnvironment() {
      try {
        let db = (window as any).firebaseFirestore;
        if (!db) {
          await new Promise((res) => {
            if ((window as any).firebaseFirestore) return res(true);
            window.addEventListener('firebase-ready', () => res(true), { once: true });
            setTimeout(res, 2000);
          });
          db = (window as any).firebaseFirestore;
        }
        if (db && !cancelled) {
          const { doc, onSnapshot } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any);
          unsub = onSnapshot(doc(db, 'system_config', 'environment'), (snap: any) => {
            if (snap && snap.exists && snap.exists()) {
              const data = snap.data() || {};
              if (data.staging && typeof data.staging.active !== 'undefined') {
                setStagingActive(data.staging.active !== false);
              } else if (typeof data.testEnvironmentActive !== 'undefined') {
                setStagingActive(data.testEnvironmentActive !== false);
              }
              if (data.production && typeof data.production.active !== 'undefined') {
                setProductionActive(data.production.active !== false);
              } else if (typeof data.publicEnvironmentActive !== 'undefined') {
                setProductionActive(data.publicEnvironmentActive !== false);
              }
              if (data.staging?.maintenanceMessage) {
                setEnvMaintenanceMessage(data.staging.maintenanceMessage);
              } else if (data.maintenanceMessage) {
                setEnvMaintenanceMessage(data.maintenanceMessage);
              }
              if (data.staging?.stickerUrl) {
                setEnvStickerUrl(data.staging.stickerUrl);
              } else if (data.stickerUrl) {
                setEnvStickerUrl(data.stickerUrl);
              }
              if (data.updatedAt) {
                const d = data.updatedAt.toDate ? data.updatedAt.toDate() : new Date(data.updatedAt);
                setEnvLastUpdated(d.toLocaleString('vi-VN'));
              }
              if (data.updatedByLcid || data.updatedBy) {
                setEnvUpdatedBy(data.updatedByLcid || data.updatedBy);
              }
            }
          }, (err: any) => {
            console.warn('Realtime env snapshot error:', err);
          });
        }
      } catch (_) {}
    }

    bindRealtimeEnvironment();
    return () => {
      cancelled = true;
      if (unsub) unsub();
    };
  }, []);

  // Xử lý Đăng nhập Chủ sở hữu (Owner) ngay tại /admin/owner
  const handleOwnerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginIdentity.trim() || !loginPassword.trim()) {
      setLoginError('Vui lòng nhập tài khoản (LCID hoặc Email) và mật khẩu.');
      return;
    }
    setLoginLoading(true);
    setLoginError('');
    try {
      const canonicalAuth = (window as any).canonicalAuth;
      if (!canonicalAuth || typeof canonicalAuth.login !== 'function') {
        throw new Error('Hệ thống xác thực chưa sẵn sàng. Vui lòng tải lại trang.');
      }
      const res = await canonicalAuth.login(loginIdentity.trim(), loginPassword.trim());
      const profile = res?.profile || canonicalAuth.getUserProfile();
      const isOwner = profile && (
        profile.adminLevel === 'owner' ||
        profile.role === 'owner'
      );

      if (!isOwner || profile?.status === 'banned') {
        setCurrentUser(profile);
        setIsDenied(true);
        setLoginError('Tài khoản này không có quyền Chủ sở hữu (Owner). Vui lòng đăng nhập đúng tài khoản Owner.');
        return;
      }

      setCurrentUser(profile);
      setIsDenied(false);
      setLoginError('');
      setLoginPassword('');
    } catch (err: any) {
      console.error('Lỗi đăng nhập Owner:', err);
      setLoginError(err.message || 'Đăng nhập không thành công. Vui lòng kiểm tra lại tài khoản hoặc mật khẩu.');
    } finally {
      setLoginLoading(false);
    }
  };

  // Đăng xuất tài khoản không phải Owner
  const handleOwnerLogout = async () => {
    try {
      const canonicalAuth = (window as any).canonicalAuth;
      if (canonicalAuth && typeof canonicalAuth.logout === 'function') {
        await canonicalAuth.logout();
      }
    } catch (_) {}
    setCurrentUser(null);
    setIsDenied(true);
    setLoginIdentity('');
    setLoginPassword('');
    setLoginError('');
  };

  useEffect(() => {
    let unsub: (() => void) | null = null;
    let active = true;
    subscribeProctoringSystemFlags((flags) => {
      if (active) setProctoringFlags(flags);
    }).then((u) => {
      if (active) unsub = u;
      else u();
    });
    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, []);

  // Change tab helper
  const switchTab = (tab: 'users' | 'notifications' | 'ai-config' | 'support-config' | 'env-config' | 'portal-config' | 'proctoring-flags') => {
    setActiveTab(tab);
    window.location.hash = `#/${tab}`;
  };

  // 2. Load Users
  const loadUsersList = async () => {
    setUsersLoading(true);
    try {
      let db = (window as any).firebaseFirestore;
      if (!db) {
        await new Promise((res) => {
          if ((window as any).firebaseFirestore) return res(true);
          window.addEventListener('firebase-ready', () => res(true), { once: true });
          setTimeout(res, 2000);
        });
        db = (window as any).firebaseFirestore;
      }
      if (db) {
        const { collection, getDocs, query, limit } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any);
        const snap = await getDocs(query(collection(db, 'users'), limit(500)));
        const rawList: { docId: string; data: any }[] = [];
        snap.forEach((d: any) => {
          rawList.push({ docId: d.id, data: d.data() });
        });
        const mergedList = deduplicateAndMergeUsers(rawList);
        setUsers(mergedList);
      }
    } catch (err: any) {
      console.error('Lỗi tải danh sách người dùng:', err);
    } finally {
      setUsersLoading(false);
    }
  };

  // 3. Load Notifications
  const loadNotificationsList = async () => {
    setNotifsLoading(true);
    try {
      const db = (window as any).firebaseFirestore;
      if (db) {
        const { collection, getDocs, query, orderBy, limit } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any);
        const q = query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(50));
        const snap = await getDocs(q);
        const items: NotificationItem[] = [];
        snap.forEach((d: any) => items.push({ id: d.id, ...d.data() }));
        setNotifications(items);
      }
    } catch (err) {
      console.error('Lỗi tải thông báo:', err);
    } finally {
      setNotifsLoading(false);
    }
  };

  // 4. Load AI Config
  const loadAIConfig = async () => {
    try {
      const db = (window as any).firebaseFirestore;
      if (db) {
        const { doc, getDoc } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any);
        const snap = await getDoc(doc(db, 'system_config', 'ai_config'));
        if (snap.exists()) {
          const data = snap.data();
          if (data.geminiApiKey) setAiKey(data.geminiApiKey);
          if (data.updatedAt) {
            const d = data.updatedAt.toDate ? data.updatedAt.toDate() : new Date(data.updatedAt);
            setAiLastUpdated(d.toLocaleString('vi-VN'));
          }
        }
      }
    } catch (e) {
      console.error('Lỗi đọc AI config:', e);
    }
  };

  // 5. Load Support Config
  const loadSupportConfig = async () => {
    try {
      const db = (window as any).firebaseFirestore;
      if (db) {
        const { doc, getDoc } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any);
        const snap = await getDoc(doc(db, 'system_config', 'contact_config'));
        if (snap.exists()) {
          const data = snap.data();
          if (data.supportTitle) setSupportModalTitle(data.supportTitle);
          if (data.supportSubtitle) setSupportModalSubtitle(data.supportSubtitle);
          if (data.supportNotice) setSupportModalNotice(data.supportNotice);
          if (data.contactEmail) setSupportEmail(data.contactEmail);
          if (data.supportChatUrl) setSupportChatUrl(data.supportChatUrl);
          if (data.supportName) setSupportTeamName(data.supportName);
        }
      }
    } catch (e) {
      console.error('Lỗi tải cấu hình hỗ trợ:', e);
    }
  };

  // 6. Load Multi-Site Environment Config
  const loadEnvironmentConfig = async () => {
    try {
      const db = (window as any).firebaseFirestore;
      if (db) {
        const { doc, getDoc } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any);
        const snap = await getDoc(doc(db, 'system_config', 'environment'));
        if (snap.exists()) {
          const data = snap.data();
          if (data.staging && typeof data.staging.active !== 'undefined') {
            setStagingActive(data.staging.active !== false);
          } else if (typeof data.testEnvironmentActive !== 'undefined') {
            setStagingActive(data.testEnvironmentActive !== false);
          }
          if (data.production && typeof data.production.active !== 'undefined') {
            setProductionActive(data.production.active !== false);
          } else if (typeof data.publicEnvironmentActive !== 'undefined') {
            setProductionActive(data.publicEnvironmentActive !== false);
          }
          if (data.staging?.maintenanceMessage) {
            setEnvMaintenanceMessage(data.staging.maintenanceMessage);
          } else if (data.maintenanceMessage) {
            setEnvMaintenanceMessage(data.maintenanceMessage);
          }
          if (data.staging?.stickerUrl) {
            setEnvStickerUrl(data.staging.stickerUrl);
          } else if (data.stickerUrl) {
            setEnvStickerUrl(data.stickerUrl);
          }
          if (data.updatedAt) {
            const d = data.updatedAt.toDate ? data.updatedAt.toDate() : new Date(data.updatedAt);
            setEnvLastUpdated(d.toLocaleString('vi-VN'));
          }
          if (data.updatedByLcid || data.updatedBy) {
            setEnvUpdatedBy(data.updatedByLcid || data.updatedBy);
          }
        }
      }
    } catch (e) {
      console.error('Lỗi tải cấu hình môi trường:', e);
    }
  };

  // 7. Load Portal Homepage Config
  const loadPortalConfig = async () => {
    try {
      let db = (window as any).firebaseFirestore || (window as any).firestoreDb || (window as any).db;
      let rtdb = (window as any).firebaseDb || (window as any).rtdb;
      if (!db && !rtdb) {
        await new Promise((res) => {
          if ((window as any).firebaseFirestore || (window as any).firebaseDb) return res(true);
          window.addEventListener('firebase-ready', () => res(true), { once: true });
          setTimeout(res, 2000);
        });
        db = (window as any).firebaseFirestore || (window as any).firestoreDb || (window as any).db;
        rtdb = (window as any).firebaseDb || (window as any).rtdb;
      }

      if (db) {
        const { doc, getDoc } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any);
        const snap = await getDoc(doc(db, 'system_config', 'portal_homepage'));
        if (snap.exists()) {
          const data = snap.data();
          if (data.introTitle) setPortalIntroTitle(data.introTitle);
          if (data.introTagline) setPortalIntroTagline(data.introTagline);
          if (data.introDescription) setPortalIntroDescription(data.introDescription);
          if (Array.isArray(data.socialLinks)) setPortalSocialLinks(data.socialLinks);
          if (data.updatedAt) {
            const d = data.updatedAt.toDate ? data.updatedAt.toDate() : new Date(data.updatedAt);
            setPortalLastUpdated(d.toLocaleString('vi-VN'));
          }
          if (data.updatedByLcid || data.updatedBy) {
            setPortalUpdatedBy(data.updatedByLcid || data.updatedBy);
          }
          return;
        }
      }

      if (rtdb) {
        const { ref, get } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js' as any);
        const rtdbSnap = await get(ref(rtdb, 'system_config/portal_homepage'));
        if (rtdbSnap.exists()) {
          const data = rtdbSnap.val();
          if (data.introTitle) setPortalIntroTitle(data.introTitle);
          if (data.introTagline) setPortalIntroTagline(data.introTagline);
          if (data.introDescription) setPortalIntroDescription(data.introDescription);
          if (Array.isArray(data.socialLinks)) setPortalSocialLinks(data.socialLinks);
          if (data.updatedAt) {
            const d = new Date(data.updatedAt);
            setPortalLastUpdated(d.toLocaleString('vi-VN'));
          }
          if (data.updatedByLcid || data.updatedBy) {
            setPortalUpdatedBy(data.updatedByLcid || data.updatedBy);
          }
        }
      }
    } catch (e) {
      console.error('Lỗi tải cấu hình Portal Homepage:', e);
    }
  };

  // Effect on tab change to trigger loader
  useEffect(() => {
    if (!currentUser || isDenied) return;
    if (activeTab === 'users' && users.length === 0) {
      loadUsersList();
    } else if (activeTab === 'notifications') {
      loadNotificationsList();
    } else if (activeTab === 'ai-config') {
      loadAIConfig();
    } else if (activeTab === 'support-config') {
      loadSupportConfig();
    } else if (activeTab === 'env-config') {
      loadEnvironmentConfig();
    } else if (activeTab === 'portal-config') {
      loadPortalConfig();
    }
  }, [activeTab, currentUser, isDenied]);

  // Open User Modal
  const openUserModal = (u: UserRecord) => {
    setSelectedUser(u);
    setModalRole(u.role || 'user');
    setModalLevel(u.adminLevel || '');
    setModalEduRole(u.eduRole || 'student');
  };

  // Save User Role changes
  const saveUserRole = async () => {
    if (!selectedUser) return;
    if (modalLevel === 'owner' && selectedUser.adminLevel !== 'owner') {
      if (!confirm('CẢNH BÁO: Hệ thống chỉ có DUY NHẤT một Chủ sở hữu (Owner). Nếu bạn cấp quyền Owner cho người này, bạn sẽ chuyển giao quyền hạn cao nhất. Bạn có chắc chắn không?')) {
        return;
      }
    }

    setUpdatingRole(true);
    try {
      let db = (window as any).firebaseFirestore;
      if (!db) {
        await new Promise((res) => {
          if ((window as any).firebaseFirestore) return res(true);
          window.addEventListener('firebase-ready', () => res(true), { once: true });
          setTimeout(res, 2000);
        });
        db = (window as any).firebaseFirestore;
      }
      if (db) {
        const { doc, getDoc, updateDoc, setDoc } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any);
        const candidates = Array.from(new Set([
          selectedUser.codeId,
          selectedUser.uid,
          ...(selectedUser.allDocIds || [])
        ])).filter(Boolean);
        const updateData = {
          role: modalRole,
          adminLevel: modalLevel || null,
          eduRole: modalEduRole,
          displayName: selectedUser.displayName || undefined,
          email: selectedUser.email || undefined,
          ndid: selectedUser.ndid || undefined,
          lcid: selectedUser.ndid || undefined,
          codeId: selectedUser.codeId,
          updatedAt: Date.now()
        };

        let updated = false;
        // Kiểm tra document tồn tại trước khi cập nhật
        for (const targetId of candidates) {
          const docRef = doc(db, 'users', targetId);
          const snap = await getDoc(docRef);
          if (snap.exists && snap.exists()) {
            await updateDoc(docRef, updateData);
            updated = true;
          }
        }

        // Nếu document chưa tồn tại, dùng setDoc với merge: true
        if (!updated) {
          const fallbackId = selectedUser.uid || selectedUser.codeId;
          const fallbackRef = doc(db, 'users', fallbackId);
          await setDoc(fallbackRef, {
            ...selectedUser,
            ...updateData,
            createdAt: selectedUser.createdAt || Date.now()
          }, { merge: true });
        }
      }

      alert('Cập nhật phân quyền người dùng thành công!');
      setSelectedUser(null);
      loadUsersList();
    } catch (err: any) {
      alert('Không thể cập nhật: ' + (err.message || 'Lỗi không xác định'));
    } finally {
      setUpdatingRole(false);
    }
  };

  // Khóa tài khoản tạm thời (Owner)
  const handleLockUser = async () => {
    if (!lockModal || !lockReason.trim()) return;
    setLocking(true);
    try {
      let durationMs: number;
      switch (lockPreset) {
        case '1h': durationMs = 3600000; break;
        case '1d': durationMs = 86400000; break;
        case '7d': durationMs = 7 * 86400000; break;
        case '30d': durationMs = 30 * 86400000; break;
        case '6m': durationMs = 183 * 86400000; break;
        case '1y': durationMs = 365 * 86400000; break;
        case '5y': durationMs = Math.floor(5 * 365.25 * 86400000); break;
        default: durationMs = Math.min(lockCustomDays, 1826) * 86400000;
      }
      const canonicalAuth = (window as any).canonicalAuth;
      if (typeof canonicalAuth.lockUser === 'function') {
        await canonicalAuth.lockUser({ targetCodeId: lockModal.codeId, reason: lockReason.trim(), durationMs });
      } else {
        const db = (window as any).firebaseFirestore;
        const { doc, getDoc, updateDoc, setDoc } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any);
        const lockData = {
          status: 'banned',
          lockedUntil: Date.now() + durationMs,
          lockReason: lockReason.trim(),
          lockedBy: currentUser?.codeId || currentUser?.ndid || 'owner',
          lockedAt: Date.now(),
        };

        const targetCandidates = Array.from(new Set([
          lockModal.codeId,
          lockModal.uid,
          ...(lockModal.allDocIds || [])
        ])).filter(Boolean);
        let locked = false;
        for (const tId of targetCandidates) {
          const docRef = doc(db, 'users', tId);
          const snap = await getDoc(docRef);
          if (snap.exists && snap.exists()) {
            await updateDoc(docRef, lockData);
            locked = true;
          }
        }
        if (!locked) {
          const fallbackId = lockModal.uid || lockModal.codeId;
          await setDoc(doc(db, 'users', fallbackId), {
            ...lockModal,
            ...lockData
          }, { merge: true });
        }
      }
      alert(`Đã khóa tài khoản ${lockModal.ndid || lockModal.codeId} thành công.`);
      setLockModal(null);
      setLockReason('');
      setLockPreset('1d');
      loadUsersList();
    } catch (err: any) {
      alert('Lỗi khóa tài khoản: ' + (err.message || 'Không xác định'));
    } finally {
      setLocking(false);
    }
  };

  // Mở khóa tài khoản (Owner)
  const handleUnlockUser = async (u: UserRecord) => {
    if (!confirm(`Mở khóa tài khoản "${u.ndid || u.codeId}"?`)) return;
    try {
      const canonicalAuth = (window as any).canonicalAuth;
      if (typeof canonicalAuth.unlockUser === 'function') {
        await canonicalAuth.unlockUser({ targetCodeId: u.codeId });
      } else {
        const db = (window as any).firebaseFirestore;
        const { doc, getDoc, updateDoc, setDoc, deleteField } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any);
        const unlockData = {
          status: 'active',
          lockedUntil: deleteField(),
          lockReason: deleteField(),
          lockedBy: deleteField(),
        };
        const targetCandidates = Array.from(new Set([
          u.codeId,
          u.uid,
          ...(u.allDocIds || [])
        ])).filter(Boolean);
        let unlocked = false;
        for (const tId of targetCandidates) {
          const docRef = doc(db, 'users', tId);
          const snap = await getDoc(docRef);
          if (snap.exists && snap.exists()) {
            await updateDoc(docRef, unlockData);
            unlocked = true;
          }
        }
        if (!unlocked) {
          const fallbackId = u.uid || u.codeId;
          await setDoc(doc(db, 'users', fallbackId), {
            ...u,
            status: 'active'
          }, { merge: true });
        }
      }
      alert('Đã mở khóa tài khoản.');
      loadUsersList();
    } catch (err: any) {
      alert('Lỗi mở khóa: ' + (err.message || 'Không xác định'));
    }
  };

  // Xóa vĩnh viễn tài khoản (CHỈ OWNER)
  const handleDeletePermanent = async () => {
    if (!deleteModal || !deleteReason.trim()) return;
    if (deleteConfirmText !== deleteModal.codeId) {
      alert('Mã CodeID xác nhận không khớp. Vui lòng nhập đúng để xác nhận.');
      return;
    }
    setDeleting(true);
    try {
      const canonicalAuth = (window as any).canonicalAuth;
      if (typeof canonicalAuth.deleteUserPermanent === 'function') {
        await canonicalAuth.deleteUserPermanent({ targetCodeId: deleteModal.codeId, reason: deleteReason.trim() });
      } else {
        const db = (window as any).firebaseFirestore;
        const { doc, deleteDoc } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any);
        const targetCandidates = Array.from(new Set([
          deleteModal.codeId,
          deleteModal.uid,
          ...(deleteModal.allDocIds || [])
        ])).filter(Boolean);
        for (const tId of targetCandidates) {
          try {
            await deleteDoc(doc(db, 'users', tId));
          } catch (_) {}
        }
      }
      alert(`Đã xóa vĩnh viễn tài khoản ${deleteModal.ndid || deleteModal.codeId}.`);
      setDeleteModal(null);
      setDeleteReason('');
      setDeleteConfirmText('');
      loadUsersList();
    } catch (err: any) {
      alert('Lỗi xóa vĩnh viễn: ' + (err.message || 'Không xác định'));
    } finally {
      setDeleting(false);
    }
  };

  // Đồng bộ hóa & Hợp nhất toàn diện các document Firestore phân mảnh
  const handleReconcileUsers = async () => {
    if (!confirm('Hệ thống sẽ đồng bộ hóa và hợp nhất thông tin (Họ tên, Email, Vai trò, Giáo viên) vào tất cả các Document phân mảnh trên Firestore theo từng CodeID. Tiếp tục?')) return;
    setReconciling(true);
    try {
      const db = (window as any).firebaseFirestore;
      if (!db) throw new Error('Firestore chưa sẵn sàng');
      const { doc, setDoc } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any);
      let count = 0;
      for (const u of users) {
        if (u.allDocIds && u.allDocIds.length > 1) {
          for (const docId of u.allDocIds) {
            await setDoc(doc(db, 'users', docId), {
              codeId: u.codeId,
              ndid: u.ndid,
              lcid: u.ndid,
              displayName: u.displayName,
              fullname: u.displayName,
              email: u.email,
              role: u.role,
              adminLevel: u.adminLevel,
              eduRole: u.eduRole,
              status: u.status,
              updatedAt: Date.now(),
            }, { merge: true });
            count++;
          }
        }
      }
      alert(`Đã đồng bộ hóa thành công ${count} tài liệu Firestore!`);
      loadUsersList();
    } catch (err: any) {
      alert('Lỗi đồng bộ: ' + (err.message || 'Không xác định'));
    } finally {
      setReconciling(false);
    }
  };

  // Start editing existing notification
  const handleStartEdit = (n: NotificationItem) => {
    setEditingNotifId(n.id);
    setEditingNotifCreatedAt(n.createdAt || Date.now());
    setNotifTitle(n.title || '');
    setNotifTitleColor(n.titleColor || '#0f172a');
    setNotifContent(n.content || '');
    setNotifMediaType(n.mediaType || 'none');
    setNotifMediaUrl(n.mediaUrl || n.image || '');
    setNotifImage(n.image || '');
    setNotifLink(n.link || n.actionUrl || '');
    setNotifLinkText(n.linkText || n.actionText || 'Xem chi tiết');
    setNotifSenderType((n.sender?.type as any) === 'custom' ? 'custom' : 'admin');
    if (n.sender?.type === 'custom' && n.sender?.name) {
      setNotifCustomSender(n.sender.name);
    }
    setNotifCollaborators(n.sender?.collaborators ? n.sender.collaborators.join(', ') : '');
    setNotifTargetType((n.target?.type as any) || 'all');
    setNotifTargetGroup(n.target?.groupRole || 'student');
    setNotifRecipients(n.target?.recipients ? n.target.recipients.join(', ') : '');
    if (n.scheduled && n.scheduledTimestamp) {
      setNotifIsScheduled(true);
      const d = new Date(n.scheduledTimestamp);
      const iso = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      setNotifScheduledDate(iso);
    } else {
      setNotifIsScheduled(false);
      setNotifScheduledDate('');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEdit = () => {
    setEditingNotifId(null);
    setEditingNotifCreatedAt(null);
    setNotifTitle('');
    setNotifTitleColor('#0f172a');
    setNotifContent('');
    setNotifMediaType('none');
    setNotifMediaUrl('');
    setNotifImage('');
    setNotifLink('');
    setNotifLinkText('Xem chi tiết');
    setNotifSenderType('admin');
    setNotifCustomSender('Ban Quản trị LC Edu');
    setNotifCollaborators('');
    setNotifTargetType('all');
    setNotifTargetGroup('student');
    setNotifRecipients('');
    setNotifIsScheduled(false);
    setNotifScheduledDate('');
  };

  // Send or Update Notification
  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifTitle.trim() || !notifContent.trim()) {
      alert('Vui lòng nhập tiêu đề và nội dung thông báo.');
      return;
    }

    setSendingNotif(true);
    try {
      let db = (window as any).firebaseFirestore;
      if (!db) {
        await new Promise((res) => {
          if ((window as any).firebaseFirestore) return res(true);
          window.addEventListener('firebase-ready', () => res(true), { once: true });
          setTimeout(res, 2500);
        });
        db = (window as any).firebaseFirestore;
      }
      if (!db) {
        throw new Error('Chưa thể kết nối tới Cloud Firestore. Vui lòng kiểm tra kết nối mạng hoặc tải lại trang.');
      }

      const { doc, setDoc } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any);

      const isEdit = Boolean(editingNotifId);
      const notifId = editingNotifId || ('notif_' + Date.now());
      const collabs = notifCollaborators
        ? notifCollaborators.split(',').map(s => s.trim().replace(/^@/, '')).filter(Boolean)
        : [];

      const finalMediaUrl = notifMediaUrl.trim() || notifImage.trim();
      let detectedMediaType = notifMediaType;
      if (detectedMediaType === 'none' && finalMediaUrl) {
        if (/youtube\.com|youtu\.be|\.(mp4|webm)($|\?)/i.test(finalMediaUrl)) {
          detectedMediaType = 'video';
        } else if (/\.gif($|\?)/i.test(finalMediaUrl)) {
          detectedMediaType = 'gif';
        } else {
          detectedMediaType = 'image';
        }
      }

      let bannerImage = finalMediaUrl;
      if (detectedMediaType === 'video' && finalMediaUrl) {
        const ytThumb = getYouTubeThumbnail(finalMediaUrl);
        if (ytThumb) bannerImage = ytThumb;
      }

      const scheduledTimestamp = notifIsScheduled && notifScheduledDate ? new Date(notifScheduledDate).getTime() : undefined;

      const rawPayload: Record<string, any> = {
        id: notifId,
        title: notifTitle.trim(),
        content: notifContent.trim(),
        mediaType: detectedMediaType,
        titleColor: notifTitleColor,
        createdAt: isEdit && editingNotifCreatedAt ? editingNotifCreatedAt : Date.now(),
        sender: {
          type: notifSenderType,
          name: notifSenderType === 'admin' ? (currentUser?.displayName || 'Admin') : notifCustomSender.trim(),
          adminNdid: currentUser?.ndid || currentUser?.codeId || 'Admin',
          adminCodeId: currentUser?.codeId || '',
          collaborators: collabs
        },
        target: {
          type: notifTargetType
        }
      };

      if (bannerImage) rawPayload.image = bannerImage;
      if (finalMediaUrl) {
        rawPayload.mediaUrl = finalMediaUrl;
        rawPayload.mediaLink = finalMediaUrl;
      }
      if (notifLink.trim()) {
        rawPayload.link = notifLink.trim();
        rawPayload.actionUrl = notifLink.trim();
      }
      if (notifLinkText.trim()) {
        rawPayload.linkText = notifLinkText.trim();
        rawPayload.actionText = notifLinkText.trim();
      }
      if (isEdit) {
        rawPayload.updatedAt = Date.now();
      }
      if (notifIsScheduled && scheduledTimestamp) {
        rawPayload.scheduled = true;
        rawPayload.scheduledTimestamp = scheduledTimestamp;
      } else {
        rawPayload.scheduled = false;
      }
      if (notifTargetType === 'group' && notifTargetGroup) {
        rawPayload.target.groupRole = notifTargetGroup;
      }
      if (notifTargetType === 'user' && notifRecipients.trim()) {
        rawPayload.target.recipients = notifRecipients.split(',').map(s => s.trim().replace(/^@/, '')).filter(Boolean);
      }

      const payload = cleanFirestoreData(rawPayload);

      // 1. Lưu vào Firestore với Timeout an toàn (8 giây) để triệt tiêu hoàn toàn lỗi treo
      const saveFirestorePromise = setDoc(doc(db, 'notifications', notifId), payload, { merge: true });
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Lưu dữ liệu Firestore bị quá thời gian chờ (8s). Vui lòng thử lại.')), 8000)
      );
      await Promise.race([saveFirestorePromise, timeoutPromise]);

      // 2. Lưu đồng bộ Realtime Database dự phòng (chạy song song, timeout 3s, không làm nghẽn tiến trình)
      const rtdb = (window as any).firebaseDb;
      if (rtdb) {
        try {
          const { ref, set } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js' as any);
          const rtdbTimeout = new Promise((_, reject) => setTimeout(() => reject(new Error('RTDB timeout')), 3000));
          await Promise.race([set(ref(rtdb, `notifications/${notifId}`), payload), rtdbTimeout]);
        } catch (rtdbErr) {
          console.warn('Ghi RTDB dự phòng không thành công (đã lưu Firestore):', rtdbErr);
        }
      }

      // 3. Hiển thị thông báo trên thiết bị Admin nếu Admin chính là người nhận (hoặc thông báo gửi cho toàn hệ thống)
      if (!isEdit && !payload.scheduled) {
        try {
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            if (isUserEligibleForNotification(payload.target, currentUser)) {
              (window as any).LCEduPWA?.showDeviceNotification?.(payload);
            }
          }
        } catch (_) {}
      }

      const successMsg = isEdit ? 'Đã cập nhật thông báo thành công!' : 'Đã phát thông báo thành công tới người dùng!';
      if (typeof (window as any).showToast === 'function') {
        (window as any).showToast(successMsg, 'success');
      } else {
        alert(successMsg);
      }
      handleCancelEdit();
      loadNotificationsList();
    } catch (err: any) {
      console.error('Lỗi phát thông báo:', err);
      const errMsg = 'Lỗi phát thông báo: ' + (err.message || 'Lỗi không xác định');
      if (typeof (window as any).showToast === 'function') {
        (window as any).showToast(errMsg, 'error');
      } else {
        alert(errMsg);
      }
    } finally {
      setSendingNotif(false);
    }
  };

  // Delete notification
  const handleDeleteNotification = async (id: string) => {
    if (!confirm('Bạn có chắc chắn muốn xóa thông báo này không?')) return;
    try {
      const db = (window as any).firebaseFirestore;
      const rtdb = (window as any).firebaseDb;
      if (db) {
        const { doc, deleteDoc } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any);
        await deleteDoc(doc(db, 'notifications', id));
      }
      if (rtdb) {
        try {
          const { ref, remove } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js' as any);
          await remove(ref(rtdb, `notifications/${id}`));
        } catch (_) {}
      }
      loadNotificationsList();
    } catch (err: any) {
      alert('Không thể xóa: ' + err.message);
    }
  };

  // Save AI API Key
  const handleSaveAIKey = async () => {
    if (!aiKey.trim()) {
      alert('Vui lòng nhập API Key hợp lệ.');
      return;
    }
    setAiStatus('loading');
    try {
      const db = (window as any).firebaseFirestore;
      if (db) {
        const { doc, setDoc, serverTimestamp } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any);
        await setDoc(doc(db, 'system_config', 'ai_config'), {
          geminiApiKey: aiKey.trim(),
          updatedAt: serverTimestamp(),
          updatedBy: currentUser?.ndid || currentUser?.codeId || 'Owner'
        }, { merge: true });
        setAiStatus('saved');
        setAiLastUpdated(new Date().toLocaleString('vi-VN'));
        setTimeout(() => setAiStatus('idle'), 3000);
      }
    } catch (err: any) {
      alert('Lỗi lưu khóa API: ' + err.message);
      setAiStatus('error');
    }
  };

  // Save Support & Contact configuration (directly reflects on React Navbar)
  const handleSaveSupportConfig = async () => {
    setSavingSupport(true);
    try {
      const db = (window as any).firebaseFirestore;
      const rtdb = (window as any).firebaseDb;
      const { doc, setDoc, serverTimestamp } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any);

      const contactLinks = [
        {
          name: `ChatND với Admin (${supportTeamName.trim() || 'LC Edu'})`,
          url: supportChatUrl.trim() || '/chat?admin',
          icon: 'message-square',
          logo: '/assets/images/logo.svg',
          color: '#0284c7'
        },
        {
          name: `Email hỗ trợ (${supportEmail.trim() || 'lcedu.vn@gmail.com'})`,
          url: `mailto:${supportEmail.trim() || 'lcedu.vn@gmail.com'}`,
          icon: 'mail',
          logo: '/assets/images/logo.svg',
          color: '#475569'
        }
      ];

      const payload = {
        supportTitle: supportModalTitle.trim(),
        supportSubtitle: supportModalSubtitle.trim(),
        supportNotice: supportModalNotice.trim(),
        contactEmail: supportEmail.trim(),
        supportChatUrl: supportChatUrl.trim(),
        supportName: supportTeamName.trim(),
        contactLinks: contactLinks,
        updatedAt: serverTimestamp(),
        updatedBy: currentUser?.ndid || currentUser?.codeId || 'Owner'
      };

      if (db) {
        await setDoc(doc(db, 'system_config', 'contact_config'), payload, { merge: true });
      }
      if (rtdb) {
        try {
          const { ref, set } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js' as any);
          await set(ref(rtdb, 'system_config/contact_config'), {
            ...payload,
            updatedAt: Date.now()
          });
        } catch (_) {}
      }

      setSupportSavedMsg(true);
      setTimeout(() => setSupportSavedMsg(false), 3000);
      alert('Đã lưu cấu hình hỗ trợ thành công! Hộp thoại Hỗ trợ trên Navbar React sẽ lập tức đồng bộ theo thông tin mới.');
    } catch (err: any) {
      alert('Lỗi lưu cấu hình: ' + err.message);
    } finally {
      setSavingSupport(false);
    }
  };

  // 7. Save / Toggle Multi-Site Environment Config (Bật/tắt bản thân, bật/tắt chéo)
  const handleSaveEnvironmentConfig = async (
    targetSite?: 'staging' | 'production' | 'both' | 'invert',
    newStatus?: boolean
  ) => {
    setEnvStatus('loading');
    try {
      let nextStaging = stagingActive;
      let nextProduction = productionActive;

      if (targetSite === 'staging' && typeof newStatus === 'boolean') {
        nextStaging = newStatus;
      } else if (targetSite === 'production' && typeof newStatus === 'boolean') {
        nextProduction = newStatus;
      } else if (targetSite === 'both' && typeof newStatus === 'boolean') {
        nextStaging = newStatus;
        nextProduction = newStatus;
      } else if (targetSite === 'invert') {
        nextStaging = !stagingActive;
        nextProduction = !productionActive;
      }

      const db = (window as any).firebaseFirestore;
      const rtdb = (window as any).firebaseDb;
      const { doc, setDoc, serverTimestamp } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any);

      const payload = {
        staging: {
          active: nextStaging,
          domain: 'lcedu-vn.web.app',
          name: 'Web Thử nghiệm (lcedu-vn.web.app)',
          maintenanceMessage: envMaintenanceMessage.trim(),
          stickerUrl: envStickerUrl.trim()
        },
        production: {
          active: nextProduction,
          domain: 'lceduvn.web.app',
          name: 'Web Công khai (lceduvn.web.app)',
          maintenanceMessage: envMaintenanceMessage.trim(),
          stickerUrl: envStickerUrl.trim()
        },
        testEnvironmentActive: nextStaging,
        publicEnvironmentActive: nextProduction,
        updatedAt: serverTimestamp(),
        updatedBy: currentUser?.codeId || currentUser?.uid || 'Owner',
        updatedByLcid: currentUser?.lcid || currentUser?.ndid || 'Owner'
      };

      if (db) {
        try {
          await setDoc(doc(db, 'system_config', 'environment'), payload, { merge: true });
        } catch (dbErr) {
          console.warn('[AdminOwnerApp] Firestore save warning, fallbacking:', dbErr);
        }
      }
      if (rtdb) {
        try {
          import('https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js' as any)
            .then(({ ref, set }: any) => {
              set(ref(rtdb, 'system_config/environment'), {
                ...payload,
                updatedAt: Date.now()
              }).catch(() => {});
            }).catch(() => {});
        } catch (_) {}
      }

      // Lưu state cục bộ an toàn
      try {
        localStorage.setItem('lc_env_multi_state', JSON.stringify({
          staging: payload.staging,
          production: payload.production,
          testEnvironmentActive: nextStaging,
          publicEnvironmentActive: nextProduction,
          updatedAt: Date.now()
        }));
      } catch (_) {}

      setStagingActive(nextStaging);
      setProductionActive(nextProduction);
      setEnvStatus('saved');
      setEnvLastUpdated(new Date().toLocaleString('vi-VN'));
      setEnvUpdatedBy(currentUser?.lcid || currentUser?.ndid || 'Owner');

      // Tạo thông báo Toast rõ ràng, nổi bật cho Owner (chỉ 1 icon biểu thị trạng thái)
      let notifTxt = '';
      let isPositive = true;
      if (targetSite === 'staging') {
        notifTxt = nextStaging ? 'Đã bật Web Thử nghiệm (lcedu-vn.web.app)' : 'Đã tắt Web Thử nghiệm (lcedu-vn.web.app)';
        isPositive = nextStaging;
      } else if (targetSite === 'production') {
        notifTxt = nextProduction ? 'Đã bật Web Công khai (lceduvn.web.app)' : 'Đã tắt Web Công khai (lceduvn.web.app)';
        isPositive = nextProduction;
      } else if (targetSite === 'both') {
        notifTxt = nextStaging ? 'Đã bật cả hai trang web' : 'Đã tắt cả hai trang web';
        isPositive = nextStaging;
      } else if (targetSite === 'invert') {
        notifTxt = 'Đã đảo trạng thái cả 2 trang web';
        isPositive = true;
      } else {
        notifTxt = 'Đã lưu cấu hình thông báo và hình ảnh';
        isPositive = true;
      }
      setEnvToastMsg({
        text: notifTxt + ' thành công!',
        type: isPositive ? 'success' : 'danger'
      });
      setTimeout(() => setEnvToastMsg(null), 5000);

      try {
        window.dispatchEvent(new CustomEvent('lc-test-env-changed', { detail: payload }));
      } catch (_) {}

      setTimeout(() => setEnvStatus('idle'), 3000);
    } catch (err: any) {
      console.error('Lỗi cập nhật cấu hình môi trường:', err);
      setEnvToastMsg({
        text: 'Lỗi cập nhật môi trường: ' + (err.message || 'Lỗi không xác định'),
        type: 'danger'
      });
      setEnvStatus('error');
    }
  };

  // Social Links Handlers (Tab 6: portal-config)
  const handleAddSocialLink = () => {
    if (!newSocialName.trim()) {
      alert('Vui lòng nhập tên mạng xã hội (VD: Facebook, YouTube, TikTok...)');
      return;
    }
    if (!newSocialUrl.trim()) {
      alert('Vui lòng nhập đường dẫn URL');
      return;
    }

    const newId = 'social_' + Date.now();
    const item = {
      id: newId,
      name: newSocialName.trim(),
      url: newSocialUrl.trim(),
      icon: customIconUrl.trim() || newSocialIcon
    };

    setPortalSocialLinks(prev => [...prev, item]);
    setNewSocialName('');
    setNewSocialUrl('');
    setCustomIconUrl('');
  };

  const handleRemoveSocialLink = (id: string) => {
    setPortalSocialLinks(prev => prev.filter(item => item.id !== id));
  };

  const savePortalConfig = async () => {
    try {
      setPortalStatus('loading');
      let db = (window as any).firebaseFirestore || (window as any).firestoreDb || (window as any).db;
      let rtdb = (window as any).firebaseDb || (window as any).rtdb;

      if (!db && !rtdb) {
        await new Promise((res) => {
          if ((window as any).firebaseFirestore || (window as any).firebaseDb) return res(true);
          window.addEventListener('firebase-ready', () => res(true), { once: true });
          setTimeout(res, 2000);
        });
        db = (window as any).firebaseFirestore || (window as any).firestoreDb || (window as any).db;
        rtdb = (window as any).firebaseDb || (window as any).rtdb;
      }

      if (!db && !rtdb) {
        alert('Không tìm thấy kết nối cơ sở dữ liệu Firestore hoặc Realtime Database.');
        setPortalStatus('error');
        return;
      }

      let savedOk = false;

      // 1. Lưu vào Firestore
      if (db) {
        try {
          const { doc, setDoc, serverTimestamp } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any);
          const payload = {
            introTitle: portalIntroTitle.trim(),
            introTagline: portalIntroTagline.trim(),
            introDescription: portalIntroDescription.trim(),
            socialLinks: portalSocialLinks,
            updatedAt: serverTimestamp(),
            updatedBy: currentUser?.codeId || currentUser?.uid || 'Owner',
            updatedByLcid: currentUser?.lcid || currentUser?.ndid || 'Owner'
          };
          await setDoc(doc(db, 'system_config', 'portal_homepage'), payload, { merge: true });
          savedOk = true;
        } catch (fsErr) {
          console.warn('Lỗi ghi Firestore portal_homepage:', fsErr);
        }
      }

      // 2. Đồng bộ song song vào Realtime Database
      if (rtdb) {
        try {
          const { ref, set } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js' as any);
          const rtdbPayload = {
            introTitle: portalIntroTitle.trim(),
            introTagline: portalIntroTagline.trim(),
            introDescription: portalIntroDescription.trim(),
            socialLinks: portalSocialLinks,
            updatedAt: Date.now(),
            updatedBy: currentUser?.codeId || currentUser?.uid || 'Owner',
            updatedByLcid: currentUser?.lcid || currentUser?.ndid || 'Owner'
          };
          await set(ref(rtdb, 'system_config/portal_homepage'), rtdbPayload);
          savedOk = true;
        } catch (rtdbErr) {
          console.warn('Lỗi ghi RTDB portal_homepage:', rtdbErr);
        }
      }

      if (!savedOk) {
        throw new Error('Không thể ghi cấu hình vào cơ sở dữ liệu.');
      }

      setPortalStatus('saved');
      setPortalLastUpdated(new Date().toLocaleString('vi-VN'));
      setPortalUpdatedBy(currentUser?.lcid || currentUser?.ndid || 'Owner');

      setTimeout(() => {
        setPortalStatus('idle');
      }, 3000);
    } catch (err: any) {
      console.error('Lỗi lưu cấu hình Portal Homepage:', err);
      alert('Lỗi lưu cấu hình: ' + (err.message || 'Lỗi không xác định'));
      setPortalStatus('error');
    }
  };

  // Filtered users
  const filteredUsers = users.filter(u => {
    const q = userSearch.toLowerCase().trim();
    const matchQ = !q ||
      (u.codeId && u.codeId.toLowerCase().includes(q)) ||
      (u.ndid && u.ndid.toLowerCase().includes(q)) ||
      (u.displayName && u.displayName.toLowerCase().includes(q)) ||
      (u.email && u.email.toLowerCase().includes(q));

    const matchRole = !userRoleFilter || u.role === userRoleFilter || (userRoleFilter === 'teacher' && u.eduRole === 'teacher');
    return matchQ && matchRole;
  });

  return (
    <div className="min-h-full w-full bg-transparent text-slate-800 flex flex-col font-sans">
      {!hideNavbar && <Navbar />}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 space-y-4">
            <div className="w-12 h-12 border-4 border-rose-600 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-sm font-semibold text-slate-500">Đang xác thực quyền Chủ sở hữu (Owner)...</p>
          </div>
        ) : (!currentUser || isDenied) ? (
          <div className="max-w-md mx-auto my-12 bg-white rounded-3xl border border-rose-100 p-8 shadow-2xl space-y-6 relative overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Top accent line */}
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-rose-600 via-red-500 to-amber-500" />

            {/* Header Icon & Title */}
            <div className="text-center space-y-2">
              <div className="w-16 h-16 bg-rose-50 text-rose-600 rounded-2xl flex items-center justify-center mx-auto shadow-sm">
                <Crown size={32} />
              </div>
              <h2 className="text-xl font-black text-slate-900 tracking-tight">
                Đăng nhập Chủ sở hữu (Owner)
              </h2>
              <p className="text-xs text-slate-500 leading-relaxed max-w-xs mx-auto">
                Vui lòng đăng nhập bằng tài khoản Chủ sở hữu để tiếp tục.
              </p>
            </div>

            {/* Warning if logged in with non-owner account */}
            {currentUser && isDenied && (
              <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-900 space-y-2">
                <div className="flex items-center gap-2 font-bold text-amber-800">
                  <ShieldAlert size={16} className="text-amber-600 shrink-0" />
                  <span>Tài khoản không đủ quyền hạn</span>
                </div>
                <p className="text-[11.5px] leading-relaxed text-amber-950">
                  Bạn đang đăng nhập bằng: <strong>{currentUser.lcid || currentUser.ndid || currentUser.displayName}</strong> ({currentUser.role || 'Người dùng'}). Tài khoản này không có quyền Owner.
                </p>
                <button
                  type="button"
                  onClick={handleOwnerLogout}
                  className="w-full py-2 px-3 bg-amber-200/80 hover:bg-amber-300 text-amber-900 font-bold rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <LogOut size={14} />
                  <span>Đăng xuất tài khoản này</span>
                </button>
              </div>
            )}

            {/* Owner Login Form */}
            <form onSubmit={handleOwnerLogin} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">
                  Tài khoản Owner (LCID hoặc Email) *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="Nhập LCID hoặc email..."
                    value={loginIdentity}
                    onChange={(e) => setLoginIdentity(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800 focus:outline-none focus:border-rose-500 focus:bg-white transition-all text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1.5">
                  Mật khẩu *
                </label>
                <div className="relative flex items-center">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="Nhập mật khẩu..."
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800 focus:outline-none focus:border-rose-500 focus:bg-white transition-all text-xs pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 text-slate-400 hover:text-slate-600 cursor-pointer p-1"
                    title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {loginError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-bold text-rose-700 flex items-center gap-2 animate-in fade-in">
                  <AlertTriangle size={16} className="text-rose-600 shrink-0" />
                  <span>{loginError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loginLoading}
                className="w-full py-3 bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-700 hover:to-red-700 text-white font-black text-xs rounded-xl shadow-lg shadow-rose-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {loginLoading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Đang xác thực...</span>
                  </>
                ) : (
                  <>
                    <LogIn size={16} />
                    <span>Đăng nhập Chủ sở hữu</span>
                  </>
                )}
              </button>
            </form>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
              <a
                href="/"
                className="text-slate-600 hover:text-slate-900 font-bold hover:underline"
              >
                ← Về trang chủ
              </a>
              <span className="text-slate-400 font-medium">Bảo vệ Quản trị</span>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Top Bar Banner */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-rose-600 to-red-600 text-white flex items-center justify-center shadow-md shadow-rose-500/20 shrink-0">
                  <Crown size={24} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-xl font-black text-slate-900 tracking-tight">
                      Trung tâm Chủ sở hữu (Owner Panel)
                    </h1>
                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                      Cấp cao nhất
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Toàn quyền kiểm soát và quản trị cấu hình hệ sinh thái.
                  </p>
                </div>
              </div>

              {/* Navigation to other panels */}
              <div className="flex items-center gap-2">
                <a
                  href="/admin/dash/"
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors"
                >
                  Admin Dash
                </a>
                <a
                  href="/admin/"
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors"
                >
                  Admin Hub
                </a>
              </div>
            </div>

            {/* Tab Navigation Pill Bar */}
            <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-xs">
              <button
                type="button"
                onClick={() => switchTab('users')}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                  activeTab === 'users'
                    ? 'bg-rose-600 text-white shadow-md shadow-rose-600/20'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Users size={16} />
                <span>Quản lý Người dùng ({users.length})</span>
              </button>

              <button
                type="button"
                onClick={() => switchTab('notifications')}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                  activeTab === 'notifications'
                    ? 'bg-rose-600 text-white shadow-md shadow-rose-600/20'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Bell size={16} />
                <span>Phát & Quản lý Thông báo</span>
              </button>

              <button
                type="button"
                onClick={() => switchTab('support-config')}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                  activeTab === 'support-config'
                    ? 'bg-rose-600 text-white shadow-md shadow-rose-600/20'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Headset size={16} />
                <span>Cấu hình Hỗ trợ Navbar React</span>
              </button>

              <button
                type="button"
                onClick={() => switchTab('ai-config')}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                  activeTab === 'ai-config'
                    ? 'bg-rose-600 text-white shadow-md shadow-rose-600/20'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Key size={16} />
                <span>Cấu hình API AI Toàn hệ thống</span>
              </button>

              <button
                type="button"
                onClick={() => switchTab('proctoring-flags')}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                  activeTab === 'proctoring-flags'
                    ? 'bg-rose-600 text-white shadow-md shadow-rose-600/20'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <ShieldAlert size={16} />
                <span>Giám sát &amp; Hạn mức</span>
              </button>

              <button
                type="button"
                onClick={() => switchTab('env-config')}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                  activeTab === 'env-config'
                    ? 'bg-rose-600 text-white shadow-md shadow-rose-600/20'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Power size={16} />
                <span>Môi trường Web & Nâng cấp</span>
                <span className="flex items-center gap-1 ml-1 px-1.5 py-0.5 rounded-full text-[10px] bg-slate-100">
                  <span className={`w-2 h-2 rounded-full ${productionActive ? 'bg-emerald-500' : 'bg-rose-500'}`} title="Web Công khai"></span>
                  <span className={`w-2 h-2 rounded-full ${stagingActive ? 'bg-emerald-500' : 'bg-rose-500'}`} title="Web Thử nghiệm"></span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => switchTab('portal-config')}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                  activeTab === 'portal-config'
                    ? 'bg-rose-600 text-white shadow-md shadow-rose-600/20'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Globe size={16} />
                <span>Trang chủ & Mạng xã hội</span>
              </button>
            </div>

            {/* TAB 1: USERS DIRECTORY & FULL ROLE PROMOTION */}
            {activeTab === 'users' && (
              <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden p-6 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-black text-slate-900 tracking-tight">Danh sách tài khoản người dùng</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Là Owner, bạn có toàn quyền cấp hoặc thu hồi quyền Admin, Owner, hoặc Giáo viên cho bất kỳ tài khoản nào.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 self-start flex-wrap">
                    <button
                      type="button"
                      disabled={reconciling}
                      onClick={handleReconcileUsers}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs rounded-xl border border-rose-200 transition-colors cursor-pointer disabled:opacity-50"
                      title="Tự động đồng bộ và hợp nhất các Document Firestore phân mảnh theo từng CodeID"
                    >
                      <Sparkles size={14} className={reconciling ? 'animate-spin text-rose-600' : 'text-rose-500'} />
                      <span>{reconciling ? 'Đang đồng bộ...' : 'Hợp nhất Firestore'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={loadUsersList}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors cursor-pointer"
                    >
                      <RefreshCw size={14} className={usersLoading ? 'animate-spin' : ''} />
                      <span>Làm mới</span>
                    </button>
                  </div>
                </div>

                {/* Filters */}
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="flex-1 relative">
                    <Search size={16} className="absolute left-3.5 top-3 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Tìm kiếm theo LCID, Mã tài khoản, Tên..."
                      value={userSearch}
                      onChange={e => setUserSearch(e.target.value)}
                      className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-rose-500 transition-colors"
                    />
                  </div>
                  <select
                    value={userRoleFilter}
                    onChange={e => setUserRoleFilter(e.target.value)}
                    className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-rose-500"
                  >
                    <option value="">Tất cả vai trò</option>
                    <option value="admin">Quản trị viên (Admin)</option>
                    <option value="teacher">Giáo viên (Teacher)</option>
                    <option value="user">Người dùng (User)</option>
                  </select>
                </div>

                {/* Users Table */}
                <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                        <th className="py-3 px-4">Mã CodeID</th>
                        <th className="py-3 px-4">LCID</th>
                        <th className="py-3 px-4">Họ và tên</th>
                        <th className="py-3 px-4">Email</th>
                        <th className="py-3 px-4">Vai trò hệ thống</th>
                        <th className="py-3 px-4">Cấp Owner/Admin</th>
                        <th className="py-3 px-4">Giáo dục Edu</th>
                        <th className="py-3 px-4">Trạng thái</th>
                        <th className="py-3 px-4 text-right">Hành động</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {usersLoading ? (
                        <tr>
                          <td colSpan={9} className="py-8 text-center text-slate-400 font-medium">
                            Đang tải danh sách người dùng từ hệ thống...
                          </td>
                        </tr>
                      ) : filteredUsers.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-8 text-center text-slate-400 font-medium">
                            Không tìm thấy tài khoản người dùng phù hợp.
                          </td>
                        </tr>
                      ) : (
                        filteredUsers.map(u => {
                          const isUserOwner = u.adminLevel === 'owner';
                          const isUserAdmin = u.role === 'admin';
                          const isUserTeacher = u.eduRole === 'teacher';
                          const isLocked = u.status === 'banned' || (u.lockedUntil && u.lockedUntil > Date.now());
                          const hasError = !u.ndid;

                          return (
                            <tr key={u.codeId} className="hover:bg-slate-50/70 transition-colors">
                              <td className="py-3 px-4 font-mono font-bold text-slate-900">
                                {u.codeId}
                                {hasError && <span className="ml-1 px-1 py-0.5 rounded text-[9px] font-black bg-yellow-50 text-yellow-700 border border-yellow-200">Lỗi</span>}
                              </td>
                              {/* Quy tắc NDID: RAW STRING, không cộng thêm @ */}
                              <td className="py-3 px-4 font-bold text-slate-800">{u.ndid || <span className="text-slate-300 font-normal">—</span>}</td>
                              <td className="py-3 px-4 text-slate-700 font-semibold">{u.displayName || '—'}</td>
                              <td className="py-3 px-4 font-mono text-slate-500">{u.email || '—'}</td>
                              <td className="py-3 px-4">
                                {isUserAdmin ? (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-50 text-amber-700 border border-amber-300">
                                    Admin
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600">
                                    User
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4">
                                {isUserOwner ? (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-50 text-rose-600 border border-rose-200">
                                    Owner
                                  </span>
                                ) : u.adminLevel ? (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-700">
                                    {u.adminLevel}
                                  </span>
                                ) : (
                                  <span className="text-slate-300">—</span>
                                )}
                              </td>
                              <td className="py-3 px-4">
                                {isUserTeacher ? (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    Giáo viên
                                  </span>
                                ) : (
                                  <span className="text-[10px] font-medium text-slate-500">
                                    {u.eduRole || 'Học sinh'}
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4">
                                {u.status === 'active' ? (
                                  <span className="inline-flex items-center gap-1.5 text-emerald-600 font-bold text-[11px]">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                    Hoạt động
                                  </span>
                                ) : isLocked ? (
                                  <span className="inline-flex items-center gap-1.5 text-amber-600 font-bold text-[11px]">
                                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                                    Bị khóa
                                    {u.lockedUntil && <span className="font-normal text-[10px] text-amber-500 ml-0.5">({Math.max(0, Math.ceil((u.lockedUntil - Date.now()) / 86400000))}n)</span>}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 text-rose-600 font-bold text-[11px]">
                                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                                    {u.status}
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => openUserModal(u)}
                                    className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold rounded-lg transition-colors cursor-pointer text-[11px]"
                                  >
                                    Phân quyền
                                  </button>
                                  {isLocked ? (
                                    <button
                                      type="button"
                                      onClick={() => handleUnlockUser(u)}
                                      className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold rounded-lg transition-colors cursor-pointer text-[11px] inline-flex items-center gap-1"
                                    >
                                      <LockOpen size={11} /> Mở khóa
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => { setLockModal(u); setLockReason(''); setLockPreset('1d'); }}
                                      className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-700 font-bold rounded-lg transition-colors cursor-pointer text-[11px] inline-flex items-center gap-1"
                                    >
                                      <Lock size={11} /> Khóa
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => { setDeleteModal(u); setDeleteReason(''); setDeleteConfirmText(''); }}
                                    className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold rounded-lg transition-colors cursor-pointer text-[11px] inline-flex items-center gap-1"
                                  >
                                    <UserX size={11} /> Xóa
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 2: NOTIFICATIONS MANAGEMENT & SENDER WITH CUSTOM NAME & COLLABORATORS */}
            {activeTab === 'notifications' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Notification Form */}
                <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs space-y-4">
                  <div className="border-b border-slate-100 pb-3 flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-black text-slate-900 tracking-tight flex items-center gap-2">
                        {editingNotifId ? <Edit2 size={18} className="text-amber-600" /> : <Send size={18} className="text-rose-600" />}
                        <span>{editingNotifId ? 'Chỉnh sửa thông báo' : 'Soạn & Phát thông báo'}</span>
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {editingNotifId
                          ? `Đang chỉnh sửa nội dung thông báo #${editingNotifId}.`
                          : 'Là Owner, bạn có thể tùy chọn gắn thẻ Admin hoặc đặt tên người gửi tùy ý, kèm thêm cộng tác viên.'}
                      </p>
                    </div>
                    {editingNotifId && (
                      <button
                        type="button"
                        onClick={handleCancelEdit}
                        className="px-2.5 py-1 text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition-colors cursor-pointer flex items-center gap-1"
                      >
                        <XCircle size={13} />
                        <span>Hủy sửa</span>
                      </button>
                    )}
                  </div>

                  <form onSubmit={handleSendNotification} className="space-y-4 text-xs">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Tiêu đề thông báo *</label>
                      <input
                        type="text"
                        required
                        placeholder="Nhập tiêu đề..."
                        value={notifTitle}
                        onChange={e => setNotifTitle(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 focus:outline-none focus:border-rose-500"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Màu tiêu đề</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={notifTitleColor}
                          onChange={e => setNotifTitleColor(e.target.value)}
                          className="w-8 h-8 rounded-lg cursor-pointer border border-slate-200"
                        />
                        <span className="font-mono text-slate-500">{notifTitleColor}</span>
                      </div>
                    </div>

                    {/* Sender Section (Owner has custom sender option) */}
                    <div className="bg-rose-50/50 border border-rose-100 rounded-2xl p-3.5 space-y-3">
                      <span className="font-black text-rose-900 block">Người gửi thông báo (Sender)</span>
                      <div className="grid grid-cols-2 gap-2 font-bold">
                        <label className="flex items-center gap-2 p-2 rounded-xl bg-white border border-slate-200 cursor-pointer">
                          <input
                            type="radio"
                            name="senderType"
                            checked={notifSenderType === 'admin'}
                            onChange={() => setNotifSenderType('admin')}
                            className="text-rose-600"
                          />
                          <span>Gắn thẻ Admin ({currentUser?.ndid || 'Admin'})</span>
                        </label>
                        <label className="flex items-center gap-2 p-2 rounded-xl bg-white border border-slate-200 cursor-pointer">
                          <input
                            type="radio"
                            name="senderType"
                            checked={notifSenderType === 'custom'}
                            onChange={() => setNotifSenderType('custom')}
                            className="text-rose-600"
                          />
                          <span>Tùy chỉnh tên</span>
                        </label>
                      </div>

                      {notifSenderType === 'custom' && (
                        <div>
                          <label className="block text-[11px] font-bold text-rose-800 mb-1">Tên người gửi tùy chỉnh</label>
                          <input
                            type="text"
                            value={notifCustomSender}
                            onChange={e => setNotifCustomSender(e.target.value)}
                            placeholder="VD: Ban Quản trị LC Edu, Tổ Khảo thí..."
                            className="w-full px-3 py-2 bg-white border border-rose-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-rose-500"
                          />
                        </div>
                      )}

                      {/* Cộng tác viên */}
                      <div>
                        <label className="block text-[11px] font-bold text-purple-800 mb-1">
                          Gắn thẻ Cộng tác viên (nếu có)
                        </label>
                        <input
                          type="text"
                          value={notifCollaborators}
                          onChange={e => setNotifCollaborators(e.target.value)}
                          placeholder="Nhập LCID cộng tác, cách nhau bằng dấu phẩy..."
                          className="w-full px-3 py-2 bg-white border border-purple-200 rounded-xl text-xs font-mono focus:outline-none focus:border-purple-500"
                        />
                      </div>
                    </div>

                    {/* Audience Target */}
                    <div className="space-y-2">
                      <label className="block font-bold text-slate-700">Đối tượng nhận thông báo</label>
                      <div className="grid grid-cols-3 gap-2 font-bold text-[11px]">
                        <label className="flex items-center gap-1.5 p-2 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                          <input
                            type="radio"
                            name="targetType"
                            checked={notifTargetType === 'all'}
                            onChange={() => setNotifTargetType('all')}
                            className="text-purple-600"
                          />
                          <span>Toàn hệ thống</span>
                        </label>
                        <label className="flex items-center gap-1.5 p-2 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                          <input
                            type="radio"
                            name="targetType"
                            checked={notifTargetType === 'group'}
                            onChange={() => setNotifTargetType('group')}
                            className="text-purple-600"
                          />
                          <span>Theo nhóm</span>
                        </label>
                        <label className="flex items-center gap-1.5 p-2 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                          <input
                            type="radio"
                            name="targetType"
                            checked={notifTargetType === 'user'}
                            onChange={() => setNotifTargetType('user')}
                            className="text-purple-600"
                          />
                          <span>Cá nhân</span>
                        </label>
                      </div>

                      {notifTargetType === 'group' && (
                        <select
                          value={notifTargetGroup}
                          onChange={e => setNotifTargetGroup(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700"
                        >
                          <option value="student">Tất cả Học sinh</option>
                          <option value="teacher">Giáo viên (teacher)</option>
                          <option value="admin">Quản trị viên (admin)</option>
                          <option value="member">Thành viên đã đăng ký</option>
                        </select>
                      )}

                      {notifTargetType === 'user' && (
                        <input
                          type="text"
                          value={notifRecipients}
                          onChange={e => setNotifRecipients(e.target.value)}
                          placeholder="Nhập LCID hoặc CodeID nhận tin, cách nhau bằng dấu phẩy..."
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                        />
                      )}
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Nội dung chi tiết *</label>
                      <textarea
                        required
                        rows={5}
                        placeholder="Nội dung thông báo (hỗ trợ **in đậm**, *nghiêng*, liên kết...)"
                        value={notifContent}
                        onChange={e => setNotifContent(e.target.value)}
                        className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800 focus:outline-none focus:border-purple-500"
                      />
                    </div>

                    {/* Media Attachments (Image, GIF, Video) */}
                    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-3">
                      <div className="flex items-center justify-between">
                        <label className="font-bold text-slate-800">Phương tiện đính kèm (Ảnh, GIF, Video)</label>
                        <span className="text-[10px] text-slate-400 font-medium">Hỗ trợ ảnh, GIF & YouTube/MP4</span>
                      </div>

                      {/* Media Type Selector */}
                      <div className="grid grid-cols-4 gap-1.5 font-bold text-[11px]">
                        {[
                          { id: 'none', label: 'Không có' },
                          { id: 'image', label: '🖼️ Hình ảnh' },
                          { id: 'gif', label: '✨ Ảnh GIF' },
                          { id: 'video', label: '🎬 Video' },
                        ].map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              setNotifMediaType(m.id as any);
                              if (m.id === 'none') {
                                setNotifMediaUrl('');
                                setNotifImage('');
                              }
                            }}
                            className={`py-1.5 px-2 rounded-xl border text-center transition-all cursor-pointer ${
                              notifMediaType === m.id
                                ? 'bg-purple-600 border-purple-600 text-white shadow-xs'
                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>

                      {notifMediaType !== 'none' && (
                        <div className="space-y-2 pt-1">
                          <div className="flex items-center gap-2">
                            <input
                              type="url"
                              placeholder={
                                notifMediaType === 'video'
                                  ? 'Nhập link YouTube (https://youtu.be/...) hoặc link MP4...'
                                  : notifMediaType === 'gif'
                                  ? 'Nhập link ảnh GIF (https://.../sample.gif)...'
                                  : 'Nhập link hình ảnh (https://.../image.png)...'
                              }
                              value={notifMediaUrl}
                              onChange={(e) => {
                                setNotifMediaUrl(e.target.value);
                                setNotifImage(e.target.value);
                              }}
                              className="flex-1 px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono focus:outline-none focus:border-purple-500"
                            />
                            {notifMediaUrl && (
                              <a
                                href={notifMediaUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-3 py-2 bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200 rounded-xl font-bold text-[11px] whitespace-nowrap transition-colors"
                              >
                                Mở media ↗
                              </a>
                            )}
                          </div>

                          {/* Live Media Preview in Admin Composer */}
                          {notifMediaUrl && (
                            <div className="rounded-xl overflow-hidden border border-slate-200 bg-white p-2">
                              {notifMediaType === 'video' ? (
                                getYouTubeEmbedUrl(notifMediaUrl) ? (
                                  <div className="aspect-video w-full rounded-lg overflow-hidden bg-black">
                                    <iframe
                                      src={getYouTubeEmbedUrl(notifMediaUrl)!}
                                      title="Video preview"
                                      className="w-full h-full border-0"
                                      allowFullScreen
                                    />
                                  </div>
                                ) : (
                                  <video
                                    src={notifMediaUrl}
                                    controls
                                    className="max-h-48 w-full object-contain rounded-lg bg-black"
                                  />
                                )
                              ) : (
                                <img
                                  src={notifMediaUrl}
                                  alt="Preview"
                                  className="max-h-48 w-full object-contain rounded-lg"
                                />
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Action Button & Target Destination */}
                    <div className="bg-rose-50/40 border border-rose-100 rounded-2xl p-3.5 space-y-2">
                      <label className="font-bold text-rose-900 block">Tùy chỉnh Nút thao tác & Liên kết đích</label>
                      <p className="text-[11px] text-rose-700 leading-relaxed font-normal">
                        Nút thao tác này sẽ hiển thị trên thông báo thiết bị (PWA Notification) và trong hộp thoại thông báo. Khi người dùng bấm vào sẽ được mở đúng trang đích được chỉ định.
                      </p>
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <div>
                          <label className="block font-bold text-slate-700 mb-1 text-[11px]">Tên nút thao tác</label>
                          <input
                            type="text"
                            placeholder="VD: Làm bài thi ngay, Xem chi tiết..."
                            value={notifLinkText}
                            onChange={e => setNotifLinkText(e.target.value)}
                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:border-rose-500"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 mb-1 text-[11px]">Đường dẫn đích (URL)</label>
                          <input
                            type="text"
                            placeholder="VD: /edu/exam/?id=... hoặc /edu/timetable/"
                            value={notifLink}
                            onChange={e => setNotifLink(e.target.value)}
                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono text-slate-800 focus:outline-none focus:border-rose-500"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Scheduled Notification (Hẹn giờ phát) */}
                    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
                      <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-800 text-xs">
                        <input
                          type="checkbox"
                          checked={notifIsScheduled}
                          onChange={e => setNotifIsScheduled(e.target.checked)}
                          className="rounded text-rose-600 focus:ring-rose-500 w-4 h-4"
                        />
                        <span className="flex items-center gap-1.5">
                          <Calendar size={13} className="text-rose-600" />
                          <span>Hẹn giờ phát thông báo (Tự động hiển thị khi đến giờ)</span>
                        </span>
                      </label>
                      {notifIsScheduled && (
                        <div className="pt-1 space-y-1">
                          <input
                            type="datetime-local"
                            value={notifScheduledDate}
                            onChange={e => setNotifScheduledDate(e.target.value)}
                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono text-slate-800 focus:outline-none focus:border-rose-500"
                          />
                          <p className="text-[10px] text-slate-400">
                            Người dùng sẽ chỉ nhìn thấy thông báo này từ thời điểm bạn hẹn giờ trở đi.
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      {editingNotifId && (
                        <button
                          type="button"
                          onClick={handleCancelEdit}
                          className="py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all cursor-pointer"
                        >
                          Hủy
                        </button>
                      )}
                      <button
                        type="submit"
                        disabled={sendingNotif}
                        className={`flex-1 py-2.5 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 ${
                          editingNotifId
                            ? 'bg-amber-600 hover:bg-amber-700 shadow-amber-600/20'
                            : 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/20'
                        }`}
                      >
                        {editingNotifId ? <Edit2 size={14} /> : <Send size={14} />}
                        <span>
                          {sendingNotif
                            ? (editingNotifId ? 'Đang cập nhật...' : 'Đang phát thông báo...')
                            : (editingNotifId ? 'Lưu cập nhật thông báo' : 'Phát thông báo ngay')}
                        </span>
                      </button>
                    </div>
                  </form>
                </div>

                {/* Notifications History */}
                <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <h2 className="text-base font-black text-slate-900 tracking-tight">Lịch sử thông báo đã phát</h2>
                      <p className="text-xs text-slate-500 mt-0.5">Hiển thị tối đa 50 thông báo gần nhất.</p>
                    </div>
                    <button
                      type="button"
                      onClick={loadNotificationsList}
                      className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl cursor-pointer self-start sm:self-auto"
                      title="Tải lại danh sách thông báo"
                    >
                      <RefreshCw size={14} className={notifsLoading ? 'animate-spin' : ''} />
                    </button>
                  </div>

                  {/* Filter and Search Bar for History */}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="flex-1 relative">
                      <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Tìm theo tiêu đề, nội dung..."
                        value={notifSearch}
                        onChange={e => setNotifSearch(e.target.value)}
                        className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-rose-500 font-medium"
                      />
                    </div>
                    <select
                      value={notifFilterAudience}
                      onChange={e => setNotifFilterAudience(e.target.value as any)}
                      className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-rose-500"
                    >
                      <option value="">Tất cả đối tượng</option>
                      <option value="all">Toàn hệ thống</option>
                      <option value="group">Theo nhóm</option>
                      <option value="user">Cá nhân</option>
                    </select>
                  </div>

                  <div className="space-y-3 max-h-[650px] overflow-y-auto pr-1">
                    {notifsLoading ? (
                      <p className="text-center py-10 text-slate-400 text-xs font-semibold">Đang tải thông báo...</p>
                    ) : (() => {
                      const filtered = notifications.filter(n => {
                        if (notifFilterAudience) {
                          const tType = n.target?.type || 'all';
                          if (tType !== notifFilterAudience) return false;
                        }
                        if (notifSearch.trim()) {
                          const q = notifSearch.toLowerCase();
                          const matchTitle = (n.title || '').toLowerCase().includes(q);
                          const matchContent = (n.content || '').toLowerCase().includes(q);
                          if (!matchTitle && !matchContent) return false;
                        }
                        return true;
                      });

                      if (filtered.length === 0) {
                        return (
                          <p className="text-center py-10 text-slate-400 text-xs font-semibold">
                            {notifications.length === 0 ? 'Chưa có thông báo nào được phát.' : 'Không tìm thấy thông báo phù hợp.'}
                          </p>
                        );
                      }

                      return filtered.map(n => (
                        <div 
                          key={n.id} 
                          className={`p-4 rounded-2xl border transition-all space-y-2 ${
                            editingNotifId === n.id
                              ? 'border-amber-400 bg-amber-50/40 ring-2 ring-amber-400/20'
                              : 'border-slate-200 hover:border-rose-200 bg-slate-50/50'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="space-y-1 min-w-0">
                              <span
                                className="font-black text-sm block leading-snug break-words"
                                style={{ color: n.titleColor || '#0f172a' }}
                              >
                                {n.title}
                              </span>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {!n.target || n.target.type === 'all' || !n.target.type ? (
                                  <span className="text-[9.5px] font-bold text-sky-700 bg-sky-50 px-1.5 py-0.5 rounded border border-sky-200">
                                    Toàn hệ thống
                                  </span>
                                ) : n.target.type === 'group' ? (
                                  <span className="text-[9.5px] font-bold text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded border border-purple-200">
                                    Nhóm: {n.target.groupRole}
                                  </span>
                                ) : (
                                  <span className="text-[9.5px] font-bold text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                                    Cá nhân ({n.target.recipients?.length || 0})
                                  </span>
                                )}

                                {n.scheduled && n.scheduledTimestamp && (
                                  <span className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded border flex items-center gap-1 ${
                                    n.scheduledTimestamp > Date.now()
                                      ? 'text-amber-800 bg-amber-100 border-amber-300'
                                      : 'text-emerald-700 bg-emerald-50 border-emerald-200'
                                  }`}>
                                    <Clock size={10} />
                                    <span>
                                      {n.scheduledTimestamp > Date.now()
                                        ? `Hẹn giờ: ${new Date(n.scheduledTimestamp).toLocaleString('vi-VN')}`
                                        : 'Đã đến giờ phát'}
                                    </span>
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleStartEdit(n)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                title="Chỉnh sửa thông báo"
                              >
                                <Edit2 size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteNotification(n.id)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                title="Xóa thông báo"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                          <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed whitespace-pre-wrap">{n.content}</p>

                          {/* Media link preview */}
                          {(n.mediaUrl || n.image) && (
                            <div className="flex items-center gap-1.5 text-[11px] font-bold text-blue-600 bg-blue-50/80 px-2 py-1 rounded-lg border border-blue-200/60 w-fit">
                              <span>{n.mediaType === 'video' ? '🎬 Video' : n.mediaType === 'gif' ? '🎞️ GIF' : '🖼️ Hình ảnh'}:</span>
                              <a href={n.mediaUrl || n.image} target="_blank" rel="noopener noreferrer" className="underline truncate max-w-[240px]">
                                {n.mediaUrl || n.image}
                              </a>
                            </div>
                          )}

                          {/* Action link */}
                          {(n.link || n.actionUrl) && (
                            <div className="flex items-center gap-1 text-[11px] text-slate-500 font-mono truncate">
                              <span className="font-bold text-slate-700">👉 {n.linkText || n.actionText || 'Xem chi tiết'}:</span>
                              <a href={n.link || n.actionUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 underline">
                                {n.link || n.actionUrl}
                              </a>
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-slate-500">
                            {/* Sender badge */}
                            <span className="font-bold text-slate-700 bg-white border border-slate-200 px-2 py-0.5 rounded-md">
                              Gửi bởi: {n.sender?.name || n.sender?.adminNdid || 'Admin'}
                            </span>
                            {n.sender?.collaborators && n.sender.collaborators.length > 0 && (
                              <span className="text-[10px] text-rose-600 font-bold">
                                + Cộng tác: {n.sender.collaborators.join(', ')}
                              </span>
                            )}
                            <div className="ml-auto flex items-center gap-2 text-[10px] text-slate-400">
                              {n.updatedAt && (
                                <span className="text-amber-700 font-medium">
                                  (Đã sửa: {new Date(n.updatedAt).toLocaleString('vi-VN')})
                                </span>
                              )}
                              <span>
                                {n.createdAt ? new Date(n.createdAt).toLocaleString('vi-VN') : ''}
                              </span>
                            </div>
                          </div>
                        </div>
                      ));
                    })()}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: SUPPORT & CONTACT ON REACT NAVBAR CONFIG */}
            {activeTab === 'support-config' && (
              <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-xs max-w-3xl space-y-6">
                <div className="border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-rose-600 uppercase tracking-wider mb-1">
                    <Headset size={16} />
                    <span>Hộp thoại Hỗ trợ & Duyệt Giáo viên trên Thanh điều hướng (Navbar)</span>
                  </div>
                  <h2 className="text-xl font-black text-slate-900 tracking-tight">
                    Cấu hình Hỗ trợ Navbar React
                  </h2>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Tùy chỉnh nội dung tiêu đề, hướng dẫn duyệt quyền giáo viên và các kênh liên hệ trực tiếp hiển thị khi người dùng bấm nút <strong>Hỗ trợ</strong> trên thanh Navbar toàn hệ sinh thái.
                  </p>
                </div>

                <div className="space-y-4 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Tiêu đề modal hỗ trợ</label>
                    <input
                      type="text"
                      value={supportModalTitle}
                      onChange={e => setSupportModalTitle(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 focus:outline-none focus:border-rose-500"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Mô tả phụ</label>
                    <input
                      type="text"
                      value={supportModalSubtitle}
                      onChange={e => setSupportModalSubtitle(e.target.value)}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-700 focus:outline-none focus:border-rose-500"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Hướng dẫn quy trình cấp quyền Giáo viên</label>
                    <textarea
                      rows={3}
                      value={supportModalNotice}
                      onChange={e => setSupportModalNotice(e.target.value)}
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800 focus:outline-none focus:border-rose-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Tên bộ phận hỗ trợ</label>
                      <input
                        type="text"
                        value={supportTeamName}
                        onChange={e => setSupportTeamName(e.target.value)}
                        className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Đường dẫn ChatND hỗ trợ (Live Support)</label>
                      <input
                        type="text"
                        value={supportChatUrl}
                        onChange={e => setSupportChatUrl(e.target.value)}
                        className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-800"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Email tiếp nhận liên hệ & pháp lý</label>
                    <input
                      type="email"
                      value={supportEmail}
                      onChange={e => setSupportEmail(e.target.value)}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-800"
                    />
                  </div>

                  <div className="pt-4 flex items-center gap-3">
                    <button
                      type="button"
                      disabled={savingSupport}
                      onClick={handleSaveSupportConfig}
                      className="px-6 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-md shadow-rose-600/20 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      <Check size={16} />
                      <span>{savingSupport ? 'Đang lưu...' : 'Lưu cấu hình hỗ trợ'}</span>
                    </button>
                    {supportSavedMsg && (
                      <span className="text-xs font-bold text-emerald-600 flex items-center gap-1 animate-in fade-in">
                        <CheckCircle2 size={16} /> Đã cập nhật thành công!
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB: PROCTORING SYSTEM FLAGS */}
            {activeTab === 'proctoring-flags' && (
              <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-xs max-w-3xl space-y-6">
                <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-bold text-rose-600 uppercase tracking-wider mb-1">
                      <ShieldAlert size={16} />
                      <span>Kiểm soát tài nguyên hệ thống</span>
                    </div>
                    <h2 className="text-xl font-black text-slate-900 tracking-tight">
                      Bật / Tắt Tính Năng Giám Sát Thi
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">
                      Tắt nhanh các tính năng truyền video, camera trực tiếp hoặc phân tích realtime khi đưa lên chính thức để tránh vượt hạn mức Firebase.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setProctoringFlags({
                          enableVideoUpload: true,
                          enableLiveCameraFeed: true,
                          enableLiveAnswersSync: true,
                          enableEyeGazeAnalysis: true,
                          enableAudioAnalysis: true,
                          enableRealtimeLogs: true,
                        })
                      }
                      className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-xs border border-emerald-200 cursor-pointer"
                    >
                      Bật toàn bộ
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setProctoringFlags((prev) => ({
                          ...prev,
                          enableVideoUpload: false,
                          enableLiveCameraFeed: false,
                          enableLiveAnswersSync: false,
                        }))
                      }
                      className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-xs border border-amber-200 cursor-pointer"
                    >
                      Tiết kiệm hạn mức
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    {
                      key: 'enableVideoUpload' as const,
                      title: 'Đẩy video lên máy chủ',
                      desc: 'Tải từng đoạn video 45s và ảnh bằng chứng lên Firebase Storage.',
                    },
                    {
                      key: 'enableLiveCameraFeed' as const,
                      title: 'Xem camera trực tiếp realtime',
                      desc: 'Truyền khung hình camera siêu nhẹ khi giáo viên mở xem thí sinh.',
                    },
                    {
                      key: 'enableLiveAnswersSync' as const,
                      title: 'Xem bài làm trực tiếp realtime',
                      desc: 'Đồng bộ câu đang làm và đáp án thí sinh chọn về trang giám sát.',
                    },
                    {
                      key: 'enableEyeGazeAnalysis' as const,
                      title: 'Phân tích ánh mắt & quay đầu',
                      desc: 'Chạy FaceLandmarker trên máy học sinh để cảnh báo liếc mắt / quay người.',
                    },
                    {
                      key: 'enableAudioAnalysis' as const,
                      title: 'Phân tích âm thanh phòng thi',
                      desc: 'Lọc dải thoại 300–3400Hz và nhận diện giọng nói bằng YAMNet.',
                    },
                    {
                      key: 'enableRealtimeLogs' as const,
                      title: 'Ghi nhận nhật ký vi phạm realtime',
                      desc: 'Đẩy từng sự kiện vi phạm lên Firestore ngay lập tức.',
                    },
                  ].map((item) => (
                    <label
                      key={item.key}
                      className={`p-4 rounded-2xl border flex items-start justify-between gap-3 cursor-pointer transition-all ${
                        proctoringFlags[item.key]
                          ? 'bg-emerald-50/40 border-emerald-200'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div>
                        <span className="text-xs font-extrabold text-slate-900 block">{item.title}</span>
                        <span className="text-[11px] text-slate-500 leading-relaxed">{item.desc}</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={proctoringFlags[item.key]}
                        onChange={(e) =>
                          setProctoringFlags((prev) => ({
                            ...prev,
                            [item.key]: e.target.checked,
                          }))
                        }
                        className="mt-1 rounded text-rose-600 focus:ring-rose-500"
                      />
                    </label>
                  ))}
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    disabled={savingProctoringFlags}
                    onClick={async () => {
                      setSavingProctoringFlags(true);
                      setProctoringFlagsMsg('');
                      try {
                        await saveProctoringSystemFlags(
                          proctoringFlags,
                          ownerProfile?.lcid || ownerProfile?.ndid || 'Owner'
                        );
                        setProctoringFlagsMsg('Đã lưu cấu hình giám sát toàn hệ thống!');
                      } catch (err: any) {
                        setProctoringFlagsMsg(err?.message || 'Lỗi lưu cấu hình.');
                      } finally {
                        setSavingProctoringFlags(false);
                      }
                    }}
                    className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-extrabold text-xs cursor-pointer shadow-sm"
                  >
                    {savingProctoringFlags ? 'Đang lưu...' : 'Lưu cấu hình giám sát'}
                  </button>
                  {proctoringFlagsMsg && (
                    <span className="text-xs font-bold text-emerald-700">{proctoringFlagsMsg}</span>
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: AI API KEY CONFIG */}
            {activeTab === 'ai-config' && (
              <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-xs max-w-2xl space-y-6">
                <div className="border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-rose-600 uppercase tracking-wider mb-1">
                    <Key size={16} />
                    <span>Cấu hình AI</span>
                  </div>
                  <h2 className="text-xl font-black text-slate-900 tracking-tight">
                    Khóa Google Gemini API Toàn hệ thống
                  </h2>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Khóa API được lưu trữ tập trung tại <code className="text-rose-600 font-mono">system_config/ai_config</code>. Các phân hệ trợ lý EduAI, NDAI và khảo thí sẽ áp dụng ngay lập tức mà không cần build lại mã nguồn.
                  </p>
                </div>

                <div className="space-y-4 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Google Gemini API Key *</label>
                    <input
                      type="password"
                      placeholder="AIzaSy..."
                      value={aiKey}
                      onChange={e => setAiKey(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-xs focus:outline-none focus:border-rose-500"
                    />
                    {aiLastUpdated && (
                      <p className="text-[11px] text-slate-400 mt-1">Cập nhật lần cuối: {aiLastUpdated}</p>
                    )}
                  </div>

                  <div className="pt-2 flex items-center gap-3">
                    <button
                      type="button"
                      disabled={aiStatus === 'loading'}
                      onClick={handleSaveAIKey}
                      className="px-6 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-md shadow-rose-600/20 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      <Check size={16} />
                      <span>{aiStatus === 'loading' ? 'Đang lưu...' : 'Lưu khóa API'}</span>
                    </button>
                    {aiStatus === 'saved' && (
                      <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                        <CheckCircle2 size={16} /> Đã lưu thành công!
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: MULTI-SITE ENVIRONMENT CONFIG (PUBLIC & STAGING) */}
            {activeTab === 'env-config' && (
              <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-xs max-w-4xl space-y-8 animate-in fade-in duration-200">
                <div className="border-b border-slate-100 pb-5">
                  <div className="flex items-center gap-2 text-xs font-bold text-rose-600 uppercase tracking-wider mb-1">
                    <Power size={16} />
                    <span>Trạng thái Môi trường Web</span>
                  </div>
                  <h2 className="text-xl font-black text-slate-900 tracking-tight">
                    Bật / Tắt Môi trường Web
                  </h2>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Quản lý trạng thái hoạt động của Web Công khai (<code>lceduvn.web.app</code>) và Web Thử nghiệm (<code>lcedu-vn.web.app</code>).
                  </p>
                </div>

                {/* Instant Toast Notification Banner */}
                {envToastMsg && (
                  <div className={`p-4 rounded-2xl flex items-center justify-between gap-3 border shadow-md font-bold text-xs animate-in slide-in-from-top-2 duration-200 ${
                    envToastMsg.type === 'danger'
                      ? 'bg-rose-50 border-rose-300 text-rose-900'
                      : 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  }`}>
                    <div className="flex items-center gap-2.5">
                      <span className="text-base">{envToastMsg.type === 'danger' ? '🔴' : '🟢'}</span>
                      <span className="text-sm tracking-tight">{envToastMsg.text}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEnvToastMsg(null)}
                      className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer font-black text-sm"
                      title="Đóng thông báo"
                    >
                      ✕
                    </button>
                  </div>
                )}

                {/* Dual Sites Control Cards Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Card 1: Public Web (Production) */}
                  <div className={`p-6 rounded-3xl border transition-all ${
                    productionActive
                      ? 'bg-emerald-50/40 border-emerald-200 shadow-sm'
                      : 'bg-rose-50/40 border-rose-200 shadow-sm'
                  }`}>
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2.5">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-white shadow-xs ${
                          productionActive ? 'bg-emerald-600' : 'bg-rose-600'
                        }`}>
                          <Globe size={18} />
                        </div>
                        <div>
                          <h3 className="text-sm font-black text-slate-900">Web Công khai</h3>
                          <span className="text-[11px] font-mono text-slate-500">lceduvn.web.app</span>
                        </div>
                      </div>
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                        productionActive
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : 'bg-rose-100 text-rose-800 border border-rose-300 animate-pulse'
                      }`}>
                        {productionActive ? '● Đang Mở' : '■ Đang Tắt'}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 mb-5 leading-relaxed min-h-[36px]">
                      {productionActive
                        ? 'Trang web đang mở và hoạt động bình thường.'
                        : 'Trang web đang đóng (chế độ bảo trì).'}
                    </p>

                    <div className="flex items-center gap-2 pt-2 border-t border-slate-200/60">
                      <button
                        type="button"
                        disabled={envStatus === 'loading'}
                        onClick={() => handleSaveEnvironmentConfig('production', !productionActive)}
                        className={`flex-1 py-2.5 px-4 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer ${
                          productionActive
                            ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/20'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20'
                        }`}
                      >
                        <Power size={14} />
                        <span>{productionActive ? 'Tắt Web Công khai' : 'Bật Web Công khai'}</span>
                      </button>
                      <a
                        href="https://lceduvn.web.app"
                        target="_blank"
                        rel="noreferrer"
                        className="p-2.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl transition-colors cursor-pointer"
                        title="Mở lceduvn.web.app"
                      >
                        <ExternalLink size={16} />
                      </a>
                    </div>
                  </div>

                  {/* Card 2: Staging Web (Test Environment) */}
                  <div className={`p-6 rounded-3xl border transition-all ${
                    stagingActive
                      ? 'bg-blue-50/40 border-blue-200 shadow-sm'
                      : 'bg-rose-50/40 border-rose-200 shadow-sm'
                  }`}>
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2.5">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-white shadow-xs ${
                          stagingActive ? 'bg-blue-600' : 'bg-rose-600'
                        }`}>
                          <Sparkles size={18} />
                        </div>
                        <div>
                          <h3 className="text-sm font-black text-slate-900">Web Thử nghiệm</h3>
                          <span className="text-[11px] font-mono text-slate-500">lcedu-vn.web.app</span>
                        </div>
                      </div>
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                        stagingActive
                          ? 'bg-blue-100 text-blue-800 border border-blue-300'
                          : 'bg-rose-100 text-rose-800 border border-rose-300 animate-pulse'
                      }`}>
                        {stagingActive ? '● Đang Mở' : '■ Đang Tắt'}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 mb-5 leading-relaxed min-h-[36px]">
                      {stagingActive
                        ? 'Trang web đang mở và hoạt động bình thường.'
                        : 'Trang web đang đóng (chế độ bảo trì).'}
                    </p>

                    <div className="flex items-center gap-2 pt-2 border-t border-slate-200/60">
                      <button
                        type="button"
                        disabled={envStatus === 'loading'}
                        onClick={() => handleSaveEnvironmentConfig('staging', !stagingActive)}
                        className={`flex-1 py-2.5 px-4 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer ${
                          stagingActive
                            ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/20'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20'
                        }`}
                      >
                        <Power size={14} />
                        <span>{stagingActive ? 'Tắt Web Thử nghiệm' : 'Bật Web Thử nghiệm'}</span>
                      </button>
                      <a
                        href="https://lcedu-vn.web.app"
                        target="_blank"
                        rel="noreferrer"
                        className="p-2.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl transition-colors cursor-pointer"
                        title="Mở lcedu-vn.web.app"
                      >
                        <ExternalLink size={16} />
                      </a>
                    </div>
                  </div>
                </div>

                {/* Quick Multi-Site Actions */}
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="font-bold text-slate-700 flex items-center gap-1.5">
                    <Layers size={16} className="text-slate-500" />
                    <span>Thao tác nhanh cả hai môi trường:</span>
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={envStatus === 'loading'}
                      onClick={() => handleSaveEnvironmentConfig('both', true)}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg transition-colors cursor-pointer"
                    >
                      Mở cả 2 trang web
                    </button>
                    <button
                      type="button"
                      disabled={envStatus === 'loading'}
                      onClick={() => handleSaveEnvironmentConfig('both', false)}
                      className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg transition-colors cursor-pointer"
                    >
                      Tắt cả 2 trang web
                    </button>
                    <button
                      type="button"
                      disabled={envStatus === 'loading'}
                      onClick={() => handleSaveEnvironmentConfig('invert')}
                      className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-lg transition-colors cursor-pointer"
                      title="Đảo trạng thái hoạt động giữa hai trang web"
                    >
                      Đảo trạng thái
                    </button>
                  </div>
                </div>

                {/* Maintenance Message & Sticker Configuration */}
                <div className="space-y-5 pt-4 border-t border-slate-100 text-xs">
                  <h3 className="text-sm font-black text-slate-900">
                    Tùy chỉnh thông báo bảo trì
                  </h3>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Nội dung thông báo *
                    </label>
                    <textarea
                      rows={2}
                      value={envMaintenanceMessage}
                      onChange={e => setEnvMaintenanceMessage(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-rose-500"
                      placeholder="Quay lại sau nhé bạn yêu, chúng mình đang nâng cấp để cho bạn một môi trường học tập thật tốt!"
                    />
                    <div className="flex justify-end mt-1">
                      <button
                        type="button"
                        onClick={() => setEnvMaintenanceMessage('Quay lại sau nhé bạn yêu, chúng mình đang nâng cấp để cho bạn một môi trường học tập thật tốt!')}
                        className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
                      >
                        Khôi phục mặc định
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Đường dẫn hình ảnh / sticker *
                    </label>
                    <input
                      type="text"
                      value={envStickerUrl}
                      onChange={e => setEnvStickerUrl(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-xs focus:outline-none focus:border-rose-500"
                      placeholder="https://cdn.pixabay.com/animation/..."
                    />
                    <div className="flex justify-end mt-1">
                      <button
                        type="button"
                        onClick={() => setEnvStickerUrl('https://cdn.pixabay.com/animation/2022/12/05/15/23/15-23-06-837_512.gif')}
                        className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
                      >
                        Khôi phục mặc định
                      </button>
                    </div>
                  </div>

                  {/* Sticker Preview Box */}
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row items-center gap-4">
                    <div className="w-24 h-24 rounded-xl bg-white border border-slate-200 flex items-center justify-center overflow-hidden shrink-0 shadow-xs">
                      <img
                        src={envStickerUrl || 'https://cdn.pixabay.com/animation/2022/12/05/15/23/15-23-06-837_512.gif'}
                        alt="Sticker xem trước"
                        onError={(e: any) => { e.currentTarget.src = '/assets/images/maintenance.gif'; }}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="space-y-0.5">
                      <div className="font-bold text-slate-900">Xem trước hình ảnh</div>
                      <p className="text-[11px] text-slate-500 leading-relaxed">
                        Hình ảnh hiển thị trên màn hình bảo trì khi trang web đang đóng.
                      </p>
                    </div>
                  </div>

                  {/* Actions & Live Preview */}
                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={envStatus === 'loading'}
                      onClick={() => handleSaveEnvironmentConfig()}
                      className="px-6 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-md shadow-rose-600/20 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      <Check size={16} />
                      <span>{envStatus === 'loading' ? 'Đang lưu...' : 'Lưu thay đổi'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setEnvPreviewSite('staging');
                        setEnvPreviewOpen(true);
                      }}
                      className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors flex items-center gap-2 cursor-pointer"
                    >
                      <Eye size={16} />
                      <span>Xem trước giao diện</span>
                    </button>

                    {envStatus === 'saved' && (
                      <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                        <CheckCircle2 size={16} /> Đã lưu thành công!
                      </span>
                    )}

                    {envLastUpdated && (
                      <span className="text-[11px] text-slate-400 ml-auto">
                        Cập nhật lần cuối: {envLastUpdated} {envUpdatedBy ? `bởi ${envUpdatedBy}` : ''}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 6: HOMEPAGE & SOCIAL LINKS CONFIG */}
            {activeTab === 'portal-config' && (
              <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-xs max-w-4xl space-y-8 animate-in fade-in duration-200">
                <div className="border-b border-slate-100 pb-5">
                  <div className="flex items-center gap-2 text-xs font-bold text-rose-600 uppercase tracking-wider mb-1">
                    <Globe size={16} />
                    <span>Cấu hình Trang Chủ & Mạng Xã Hội</span>
                  </div>
                  <h2 className="text-xl font-black text-slate-900 tracking-tight">
                    Thông tin Giới thiệu & Kênh Kết nối LC Edu
                  </h2>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Tùy chỉnh thông tin giới thiệu xuất hiện trên Trang chủ (<code>/</code>) và quản lý danh sách các mạng xã hội chính thức của LC Edu.
                  </p>
                </div>

                {/* Section 1: Introduction Details */}
                <div className="space-y-4 text-xs">
                  <h3 className="text-sm font-black text-slate-900 border-b border-slate-100 pb-2">
                    1. Giới thiệu nền tảng LC Edu
                  </h3>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Tiêu đề chính Trang chủ</label>
                    <input
                      type="text"
                      value={portalIntroTitle}
                      onChange={(e) => setPortalIntroTitle(e.target.value)}
                      placeholder="VD: LC Edu — Nền tảng Giáo dục & Khảo thí Trực tuyến"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-rose-500 text-xs font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Khẩu hiệu / Tagline ngắn</label>
                    <input
                      type="text"
                      value={portalIntroTagline}
                      onChange={(e) => setPortalIntroTagline(e.target.value)}
                      placeholder="VD: Học tập thông minh · Khảo thí chuẩn mực · Tương tác thời gian thực"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-rose-500 text-xs font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Đoạn văn Giới thiệu chi tiết</label>
                    <textarea
                      rows={4}
                      value={portalIntroDescription}
                      onChange={(e) => setPortalIntroDescription(e.target.value)}
                      placeholder="Mô tả tóm tắt về mục đích, các phân hệ và giá trị của LC Edu..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-rose-500 text-xs font-medium resize-y leading-relaxed"
                    />
                  </div>
                </div>

                {/* Section 2: Social Media Links */}
                <div className="space-y-4 text-xs pt-4 border-t border-slate-100">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-black text-slate-900">
                        2. Các liên kết mạng xã hội
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Hiển thị dạng badge/card kết nối trên Trang chủ cho học sinh & giáo viên truy cập nhanh.
                      </p>
                    </div>
                  </div>

                  {/* List of current social links */}
                  <div className="space-y-2">
                    {portalSocialLinks.length === 0 ? (
                      <div className="p-4 rounded-xl border border-dashed border-slate-200 text-center text-slate-400 font-medium">
                        Chưa có liên kết mạng xã hội nào. Hãy thêm ở khung bên dưới.
                      </div>
                    ) : (
                      portalSocialLinks.map((item, idx) => (
                        <div
                          key={item.id || idx}
                          className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center font-bold text-slate-600 text-xs shrink-0">
                              {item.icon && item.icon.startsWith('http') ? (
                                <img src={item.icon} alt="" className="w-4 h-4 object-contain" />
                              ) : (
                                item.name.charAt(0).toUpperCase()
                              )}
                            </span>
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 truncate">{item.name}</div>
                              <a
                                href={item.url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[11px] text-blue-600 hover:underline truncate block"
                              >
                                {item.url}
                              </a>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleRemoveSocialLink(item.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-white transition-colors cursor-pointer shrink-0"
                            title="Xóa liên kết này"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Add New Social Link Form */}
                  <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200 space-y-3">
                    <div className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                      <Plus size={14} className="text-rose-600" />
                      <span>Thêm mạng xã hội mới</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Tên mạng xã hội</label>
                        <input
                          type="text"
                          value={newSocialName}
                          onChange={(e) => setNewSocialName(e.target.value)}
                          placeholder="VD: Facebook, YouTube, TikTok, Zalo..."
                          className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 focus:outline-none focus:border-rose-500 text-xs font-semibold"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Đường dẫn liên kết (URL)</label>
                        <input
                          type="text"
                          value={newSocialUrl}
                          onChange={(e) => setNewSocialUrl(e.target.value)}
                          placeholder="https://..."
                          className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 focus:outline-none focus:border-rose-500 text-xs font-semibold"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Icon / Logo có sẵn</label>
                        <select
                          value={newSocialIcon}
                          onChange={(e) => setNewSocialIcon(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 focus:outline-none focus:border-rose-500 text-xs font-bold"
                        >
                          <option value="facebook">Facebook</option>
                          <option value="youtube">YouTube</option>
                          <option value="tiktok">TikTok</option>
                          <option value="zalo">Zalo</option>
                          <option value="telegram">Telegram</option>
                          <option value="discord">Discord</option>
                          <option value="github">GitHub</option>
                          <option value="globe">Trang Web / Khác</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Hoặc URL ảnh logo tùy chỉnh (không bắt buộc)</label>
                        <input
                          type="text"
                          value={customIconUrl}
                          onChange={(e) => setCustomIconUrl(e.target.value)}
                          placeholder="https://... (URL ảnh png/svg)"
                          className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 focus:outline-none focus:border-rose-500 text-xs"
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleAddSocialLink}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
                    >
                      <Plus size={14} />
                      <span>Thêm vào danh sách</span>
                    </button>
                  </div>
                </div>

                {/* Section 3: Save Button & Status */}
                <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={portalStatus === 'loading'}
                    onClick={savePortalConfig}
                    className="px-6 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-md shadow-rose-600/20 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <Check size={16} />
                    <span>{portalStatus === 'loading' ? 'Đang lưu...' : 'Lưu Cấu Hình Trang Chủ'}</span>
                  </button>

                  <a
                    href="/"
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors flex items-center gap-2 cursor-pointer"
                  >
                    <Eye size={16} />
                    <span>Xem Trang Chủ</span>
                  </a>

                  {portalStatus === 'saved' && (
                    <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                      <CheckCircle2 size={16} /> Đã lưu thành công!
                    </span>
                  )}

                  {portalLastUpdated && (
                    <span className="text-[11px] text-slate-400 ml-auto">
                      Cập nhật lần cuối: {portalLastUpdated} {portalUpdatedBy ? `bởi ${portalUpdatedBy}` : ''}
                    </span>
                  )}
                </div>
              </div>
            )}

          </div>
        )}
      </main>

      {/* USER ROLE MODAL (OWNER PERMISSION GATING) */}
      {selectedUser && (
        <div className="fixed inset-0 z-[100050] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in zoom-in-95 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-black text-slate-900">Chi tiết & Phân quyền Tài khoản</h3>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="text-slate-400 hover:text-slate-600 font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Mã CodeID:</span>
                <span className="font-mono font-bold text-slate-900">{selectedUser.codeId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">LCID:</span>
                {/* Bảo toàn RAW STRING */}
                <span className="font-bold text-slate-900">{selectedUser.ndid || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Họ và tên:</span>
                <span className="font-bold text-slate-800">{selectedUser.displayName || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Email:</span>
                <span className="font-mono text-slate-600">{selectedUser.email || '—'}</span>
              </div>
            </div>

            <div className="space-y-3 pt-1">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Vai trò hệ thống (Role)</label>
                <select
                  value={modalRole}
                  onChange={e => setModalRole(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800"
                >
                  <option value="user">Người dùng (user)</option>
                  <option value="admin">Quản trị viên (admin)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Cấp Quản trị (Admin Level)</label>
                <select
                  value={modalLevel}
                  onChange={e => setModalLevel(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800"
                >
                  <option value="">Không có (Dành cho user thông thường)</option>
                  <option value="admin">Quản trị viên thường (admin)</option>
                  <option value="owner">Chủ sở hữu hệ thống (owner)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Vai trò Giáo dục (EduRole)</label>
                <select
                  value={modalEduRole}
                  onChange={e => setModalEduRole(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800"
                >
                  <option value="student">Học sinh (student)</option>
                  <option value="teacher">Giáo viên (teacher)</option>
                </select>
              </div>
            </div>

            <div className="pt-4 flex items-center justify-end gap-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={updatingRole}
                onClick={saveUserRole}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl shadow-md shadow-rose-600/20 cursor-pointer disabled:opacity-50"
              >
                {updatingRole ? 'Đang lưu...' : 'Lưu thay đổi'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LOCK USER MODAL */}
      {lockModal && (
        <div className="fixed inset-0 z-[100050] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in zoom-in-95 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <Lock size={18} />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Khóa tài khoản</h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">Tài khoản bị khóa sẽ không thể đăng nhập</p>
                </div>
              </div>
              <button type="button" onClick={() => setLockModal(null)} className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer text-slate-500">✕</button>
            </div>

            <div className="bg-slate-50 rounded-2xl p-4 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">CodeID:</span>
                <span className="font-mono font-bold text-slate-800">{lockModal.codeId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">LCID:</span>
                <span className="font-bold text-slate-800">{lockModal.ndid || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Tên:</span>
                <span className="font-bold text-slate-800">{lockModal.displayName || '—'}</span>
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Lý do khóa *</label>
              <textarea
                rows={3}
                value={lockReason}
                onChange={e => setLockReason(e.target.value)}
                placeholder="Nhập lý do khóa tài khoản..."
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800 focus:outline-none focus:border-amber-500 resize-none"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Thời gian khóa</label>
              <select
                value={lockPreset}
                onChange={e => setLockPreset(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 focus:outline-none focus:border-amber-500"
              >
                <option value="1h">1 giờ</option>
                <option value="1d">1 ngày</option>
                <option value="7d">7 ngày</option>
                <option value="30d">30 ngày</option>
                <option value="6m">6 tháng</option>
                <option value="1y">1 năm</option>
                <option value="5y">5 năm (tối đa)</option>
                <option value="custom">Tùy chỉnh (số ngày)</option>
              </select>
              {lockPreset === 'custom' && (
                <input
                  type="number"
                  min={1}
                  max={1826}
                  value={lockCustomDays}
                  onChange={e => setLockCustomDays(Number(e.target.value))}
                  placeholder="Số ngày (1–1826)"
                  className="mt-2 w-full px-3 py-2 bg-slate-50 border border-amber-200 rounded-xl font-bold text-slate-800 focus:outline-none focus:border-amber-500"
                />
              )}
            </div>

            <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
              <button type="button" onClick={() => setLockModal(null)} className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer">
                Hủy
              </button>
              <button
                type="button"
                disabled={locking || !lockReason.trim()}
                onClick={handleLockUser}
                className="px-5 py-2 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-xl shadow-md shadow-amber-500/20 cursor-pointer disabled:opacity-50 inline-flex items-center gap-2"
              >
                <Lock size={14} />
                {locking ? 'Đang khóa...' : 'Xác nhận khóa'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE PERMANENT MODAL */}
      {deleteModal && (
        <div className="fixed inset-0 z-[100060] bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-rose-200 space-y-4 animate-in zoom-in-95 text-xs">
            <div className="flex items-center justify-between border-b border-rose-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                  <UserX size={18} />
                </div>
                <div>
                  <h3 className="text-base font-black text-rose-700">Xóa tài khoản vĩnh viễn</h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">Hành động này không thể hoàn tác</p>
                </div>
              </div>
              <button type="button" onClick={() => setDeleteModal(null)} className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer text-slate-500">✕</button>
            </div>

            <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-rose-600">CodeID:</span>
                <span className="font-mono font-bold text-rose-800">{deleteModal.codeId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-rose-600">LCID:</span>
                <span className="font-bold text-rose-800">{deleteModal.ndid || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-rose-600">Tên:</span>
                <span className="font-bold text-rose-800">{deleteModal.displayName || '—'}</span>
              </div>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-amber-800 text-[11px] font-medium leading-relaxed">
              ⚠ Bài kiểm tra và tài liệu nhóm sẽ chuyển thành của chung. Thời khóa biểu cá nhân sẽ bị xóa hoàn toàn.
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Lý do xóa *</label>
              <textarea
                rows={3}
                value={deleteReason}
                onChange={e => setDeleteReason(e.target.value)}
                placeholder="Nhập lý do xóa tài khoản vĩnh viễn..."
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800 focus:outline-none focus:border-rose-500 resize-none"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Nhập CodeID <span className="font-mono text-rose-600">{deleteModal.codeId}</span> để xác nhận
              </label>
              <input
                type="text"
                value={deleteConfirmText}
                onChange={e => setDeleteConfirmText(e.target.value)}
                placeholder="Nhập CodeID..."
                className="w-full px-3 py-2 bg-slate-50 border border-rose-200 rounded-xl font-mono font-bold text-slate-800 focus:outline-none focus:border-rose-500"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2 border-t border-rose-100">
              <button type="button" onClick={() => setDeleteModal(null)} className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer">
                Hủy
              </button>
              <button
                type="button"
                disabled={deleting || !deleteReason.trim() || deleteConfirmText !== deleteModal.codeId}
                onClick={handleDeletePermanent}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl shadow-md shadow-rose-600/20 cursor-pointer disabled:opacity-50 inline-flex items-center gap-2"
              >
                <UserX size={14} />
                {deleting ? 'Đang xóa...' : 'Xóa vĩnh viễn'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LIVE PREVIEW MODAL FOR MAINTENANCE SCREEN */}
      {envPreviewOpen && (
        <div className="fixed inset-0 z-[100060] bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="relative w-full max-w-lg">
            {/* Top Preview Bar */}
            <div className="mb-3 flex items-center justify-between text-xs text-white">
              <span className="flex items-center gap-2 font-bold bg-rose-600/90 px-3 py-1 rounded-full shadow-sm">
                <Eye size={14} /> Xem trước giao diện nâng cấp
              </span>
              <button
                type="button"
                onClick={() => setEnvPreviewOpen(false)}
                className="w-7 h-7 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center font-bold text-sm transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Exactly Replicating User-Facing Card */}
            <div className="bg-white rounded-[28px] p-8 text-center shadow-2xl relative overflow-hidden border border-white/20">
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-blue-600 via-sky-400 to-rose-500"></div>

              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-black uppercase tracking-wider mb-4">
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping"></span>
                <span>{envPreviewSite === 'staging' ? 'Web Thử nghiệm' : 'Web Công khai'}</span>
              </div>

              <div className="w-36 h-36 mx-auto mb-5 rounded-3xl bg-slate-50 border-2 border-slate-100 flex items-center justify-center overflow-hidden shadow-inner">
                <img
                  src={envStickerUrl || 'https://cdn.pixabay.com/animation/2022/12/05/15/23/15-23-06-837_512.gif'}
                  alt="Hình ảnh xem trước"
                  onError={(e: any) => { e.currentTarget.src = '/assets/images/maintenance.gif'; }}
                  className="w-full h-full object-contain"
                />
              </div>

              <h2 className="text-lg font-black text-slate-900 mb-2">
                Thông báo từ LC Edu
              </h2>

              <p className="text-sm font-semibold text-slate-600 leading-relaxed mb-6">
                {envMaintenanceMessage}
              </p>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => alert('Đây là màn hình xem trước. Khi chạy thực tế, nút này sẽ tải lại trang.')}
                  className="w-full py-3 px-6 rounded-2xl bg-gradient-to-r from-blue-600 to-blue-700 text-white font-extrabold text-xs shadow-lg shadow-blue-600/30 hover:shadow-blue-600/40 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RefreshCw size={14} />
                  <span>Thử tải lại trang</span>
                </button>

                <button
                  type="button"
                  onClick={() => setEnvPreviewOpen(false)}
                  className="text-xs font-bold text-slate-400 hover:text-slate-600 underline cursor-pointer py-1"
                >
                  Đóng bản xem trước
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
