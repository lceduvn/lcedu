import React, { useEffect, useState } from 'react';
import Navbar from '@/src/components/Navbar';
import {
  Users,
  Bell,
  Shield,
  Search,
  RefreshCw,
  Send,
  Trash2,
  GraduationCap,
  CheckCircle2,
  ShieldAlert,
  ArrowRight,
  UserCheck,
  Lock,
  LockOpen,
  Edit2,
  Calendar,
  Clock,
  X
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

export default function AdminDashApp({ hideNavbar = false }: { hideNavbar?: boolean } = {}) {
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [isDenied, setIsDenied] = useState(false);

  // Tab State
  const [activeTab, setActiveTab] = useState<'notifications' | 'users'>('notifications');

  // Tab 1: Notifications State (NO CUSTOM SENDER NAME ALLOWED - ONLY SENDER COLLABORATORS)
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

  // Tab 2: Users State (ONLY PERMITTED TO GRANT TEACHER ROLE)
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserRecord | null>(null);
  const [modalEduRole, setModalEduRole] = useState<'student' | 'teacher'>('teacher');
  const [updatingTeacherRole, setUpdatingTeacherRole] = useState(false);

  // Lock modal state (Admin có thể khóa)
  const [lockModal, setLockModal] = useState<UserRecord | null>(null);
  const [lockReason, setLockReason] = useState('');
  const [lockPreset, setLockPreset] = useState('1d');
  const [lockCustomDays, setLockCustomDays] = useState(7);
  const [locking, setLocking] = useState(false);

  // 1. Auth Gate (Admin or Owner)
  useEffect(() => {
    let unsubscribe: (() => void) | null = null;
    let firestoreUnsub: (() => void) | null = null;
    let pollInterval: any = null;

    async function bindDirectFirestore(uid: string) {
      if (!uid) return;
      try {
        const db = (window as any).firebaseFirestore;
        if (db) {
          const { doc, onSnapshot } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js');
          if (firestoreUnsub) firestoreUnsub();
          firestoreUnsub = onSnapshot(doc(db, 'users', uid), (snap: any) => {
            if (snap && snap.exists && snap.exists()) {
              const fresh = snap.data();
              setCurrentUser((prev: any) => {
                const merged = { ...prev, ...fresh, uid, codeId: fresh.codeId || uid };
                const isAdmin = merged.role === 'admin' || merged.adminLevel === 'admin' || merged.adminLevel === 'owner' || merged.codeId === '0000';
                setIsDenied(!isAdmin || merged.status === 'banned');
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
          window.location.href = `/auth/login/?redirect=${encodeURIComponent(window.location.pathname)}`;
          return;
        }

        if (state === 'authenticated') {
          const p = authData.profile || canonicalAuth.getUserProfile();
          if (!p) {
            window.location.href = '/auth/login/?redirect=/admin/dash/';
            return;
          }

          setCurrentUser(p);
          const isAdmin = p.role === 'admin' || p.adminLevel === 'admin' || p.adminLevel === 'owner' || p.codeId === '0000';

          if (!isAdmin || p.status === 'banned') {
            setIsDenied(true);
          } else {
            setIsDenied(false);
          }
          setLoading(false);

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

    // Fallback: nếu sau 8s canonicalAuth vẫn chưa có thì redirect
    const authTimeout = setTimeout(() => {
      if ((window as any).canonicalAuth) return;
      window.location.href = `/auth/login/?redirect=${encodeURIComponent(window.location.pathname)}`;
    }, 8000);

    const hash = window.location.hash.replace('#/', '');
    if (hash === 'users' || hash === 'notifications') {
      setActiveTab(hash as any);
    }

    const onHashChange = () => {
      const h = window.location.hash.replace('#/', '');
      if (h === 'users' || h === 'notifications') {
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

  const switchTab = (tab: 'notifications' | 'users') => {
    setActiveTab(tab);
    window.location.hash = `#/${tab}`;
  };

  // 2. Load Notifications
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

  // 3. Load Users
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
    } catch (err) {
      console.error('Lỗi tải người dùng:', err);
    } finally {
      setUsersLoading(false);
    }
  };

  useEffect(() => {
    if (!currentUser || isDenied) return;
    if (activeTab === 'notifications') {
      loadNotificationsList();
    } else if (activeTab === 'users' && users.length === 0) {
      loadUsersList();
    }
  }, [activeTab, currentUser, isDenied]);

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
    // Scroll smoothly to form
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
      alert('Vui lòng nhập tiêu đề và nội dung.');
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

      // Sender is fixed to the current admin, no custom sender name allowed
      const adminName = currentUser?.displayName || currentUser?.ndid || 'Admin';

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
          type: 'admin',
          name: adminName,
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
        setTimeout(() => reject(new Error('Yêu cầu lưu thông báo Firestore bị quá thời gian chờ (8s). Vui lòng thử lại.')), 8000)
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

      const successMsg = isEdit ? 'Đã cập nhật thông báo thành công!' : 'Đã phát thông báo thành công!';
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
    if (!confirm('Bạn có chắc chắn muốn xóa thông báo này?')) return;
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

  // Open User Teacher Modal
  const openTeacherModal = (u: UserRecord) => {
    setSelectedUser(u);
    setModalEduRole(u.eduRole === 'teacher' ? 'teacher' : 'student');
  };

  // Update only Teacher Permission for target user
  const saveTeacherRole = async () => {
    if (!selectedUser) return;
    setUpdatingTeacherRole(true);
    try {
      const codeId = selectedUser.codeId;
      if (!codeId) throw new Error('Không tìm thấy CodeID người dùng.');

      const canonicalAuth = (window as any).canonicalAuth;
      if (typeof canonicalAuth.updateUserEduRole === 'function') {
        await canonicalAuth.updateUserEduRole({
          targetCodeId: codeId,
          eduRole: modalEduRole
        });
      } else {
        // Direct update via Firestore using valid sequential CodeID
        const db = (window as any).firebaseFirestore;
        const { doc, getDoc, updateDoc } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any);
        const docRef = doc(db, 'users', codeId);
        const updatePayload: Record<string, any> = {
          eduRole: modalEduRole,
          updatedAt: Date.now()
        };
        if (modalEduRole === 'student') {
          updatePayload.isVerifiedTeacher = false;
          updatePayload.verifiedTeacher = false;
          updatePayload.teacherTier = 'standard';
          updatePayload.teacherVerificationRequested = false;
        }
        await updateDoc(docRef, updatePayload);
      }

      alert(`Đã cập nhật vai trò giáo dục cho ${selectedUser.ndid || selectedUser.codeId} thành công!`);
      setSelectedUser(null);
      loadUsersList();
    } catch (err: any) {
      alert('Không thể cập nhật quyền giáo dục: ' + (err.message || 'Lỗi'));
    } finally {
      setUpdatingTeacherRole(false);
    }
  };

  // Khóa tài khoản tạm thời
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
          lockedBy: currentUser?.codeId || currentUser?.ndid || 'admin',
          lockedAt: Date.now(),
        };
        const candidates = Array.from(new Set([
          lockModal.codeId,
          lockModal.uid,
          ...(lockModal.allDocIds || [])
        ])).filter(Boolean);
        let locked = false;
        for (const tId of candidates) {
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

  // Mở khóa tài khoản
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
        const candidates = Array.from(new Set([
          u.codeId,
          u.uid,
          ...(u.allDocIds || [])
        ])).filter(Boolean);
        let unlocked = false;
        for (const tId of candidates) {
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
            <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-sm font-semibold text-slate-500">Đang xác thực quyền Quản trị viên...</p>
          </div>
        ) : isDenied ? (
          <div className="max-w-md mx-auto my-12 bg-white rounded-3xl border border-rose-100 p-8 text-center shadow-xl space-y-4">
            <div className="w-16 h-16 bg-rose-50 text-rose-600 rounded-2xl flex items-center justify-center text-3xl mx-auto">
              <ShieldAlert size={32} />
            </div>
            <h2 className="text-xl font-black text-slate-900">Quyền truy cập bị từ chối</h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              Bạn không có quyền truy cập vào Bảng điều khiển Quản trị viên (/admin/dash). Yêu cầu tài khoản quyền Quản trị viên (Admin) hoặc Chủ sở hữu (Owner).
            </p>
            <div className="pt-2 flex justify-center gap-3">
              <a
                href="/admin/"
                className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors"
              >
                Về Admin Hub
              </a>
              <a
                href="/"
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md transition-colors"
              >
                Về trang chủ
              </a>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Top Bar Banner */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-sky-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0">
                  <Shield size={24} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-xl font-black text-slate-900 tracking-tight">
                      Bảng điều khiển Quản trị viên (Admin Dash)
                    </h1>
                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-300">
                      Admin
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Phát thông báo hệ thống và xét duyệt cấp quyền Giáo viên.
                  </p>
                </div>
              </div>

              <a
                href="/admin/"
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors self-start sm:self-auto"
              >
                Về Admin Hub
              </a>
            </div>

            {/* Tab Pill Navigation */}
            <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-xs">
              <button
                type="button"
                onClick={() => switchTab('notifications')}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                  activeTab === 'notifications'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Bell size={16} />
                <span>Phát & Quản lý Thông báo</span>
              </button>

              <button
                type="button"
                onClick={() => switchTab('users')}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                  activeTab === 'users'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Users size={16} />
                <span>Xem Người dùng & Cấp quyền Giáo viên</span>
              </button>
            </div>

            {/* TAB 1: NOTIFICATIONS (NO CUSTOM SENDER NAME, ONLY COLLABORATORS) */}
            {activeTab === 'notifications' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Send Notification Form */}
                <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs space-y-4">
                  <div className="border-b border-slate-100 pb-3 flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-black text-slate-900 tracking-tight flex items-center gap-2">
                        {editingNotifId ? <Edit2 size={18} className="text-amber-600" /> : <Send size={18} className="text-blue-600" />}
                        <span>{editingNotifId ? 'Chỉnh sửa thông báo' : 'Soạn & Phát thông báo'}</span>
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {editingNotifId
                          ? `Đang chỉnh sửa nội dung thông báo #${editingNotifId}.`
                          : 'Tên người gửi tự động gắn thẻ Admin của bạn. Bạn có thể thêm LCID cộng tác viên.'}
                      </p>
                    </div>
                    {editingNotifId && (
                      <button
                        type="button"
                        onClick={handleCancelEdit}
                        className="px-2.5 py-1 text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition-colors cursor-pointer flex items-center gap-1"
                      >
                        <X size={13} />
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
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 focus:outline-none focus:border-blue-500"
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

                    {/* Sender Box: Fixed Admin, only collaborators allowed */}
                    <div className="bg-blue-50/50 border border-blue-100 rounded-2xl p-3.5 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-black text-blue-900">Người gửi thông báo (Sender)</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 border border-blue-200">
                          Cố định Admin
                        </span>
                      </div>
                      <div className="p-2.5 bg-white border border-slate-200 rounded-xl flex items-center gap-2 text-xs font-bold text-slate-800">
                        <Shield size={14} className="text-blue-600" />
                        <span>Thẻ Admin: {currentUser?.ndid || currentUser?.displayName || 'Admin'}</span>
                      </div>

                      {/* Cộng tác viên */}
                      <div>
                        <label className="block text-[11px] font-bold text-blue-900 mb-1">
                          Thêm cộng tác viên (nếu có)
                        </label>
                        <input
                          type="text"
                          value={notifCollaborators}
                          onChange={e => setNotifCollaborators(e.target.value)}
                          placeholder="Nhập LCID cộng tác, cách nhau bằng dấu phẩy..."
                          className="w-full px-3 py-2 bg-white border border-blue-200 rounded-xl text-xs font-mono focus:outline-none focus:border-blue-500"
                        />
                        <p className="text-[10px] text-slate-400 mt-1">
                          Chỉ được thêm danh sách LCID cộng tác, không được tùy chỉnh tên người gửi chính.
                        </p>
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
                            className="text-blue-600"
                          />
                          <span>Toàn hệ thống</span>
                        </label>
                        <label className="flex items-center gap-1.5 p-2 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                          <input
                            type="radio"
                            name="targetType"
                            checked={notifTargetType === 'group'}
                            onChange={() => setNotifTargetType('group')}
                            className="text-blue-600"
                          />
                          <span>Theo nhóm</span>
                        </label>
                        <label className="flex items-center gap-1.5 p-2 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                          <input
                            type="radio"
                            name="targetType"
                            checked={notifTargetType === 'user'}
                            onChange={() => setNotifTargetType('user')}
                            className="text-blue-600"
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
                        placeholder="Nội dung thông báo..."
                        value={notifContent}
                        onChange={e => setNotifContent(e.target.value)}
                        className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800 focus:outline-none focus:border-blue-500"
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
                                ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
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
                              className="flex-1 px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono focus:outline-none focus:border-blue-500"
                            />
                            {notifMediaUrl && (
                              <a
                                href={notifMediaUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-3 py-2 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 rounded-xl font-bold text-[11px] whitespace-nowrap transition-colors"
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
                    <div className="bg-blue-50/40 border border-blue-100 rounded-2xl p-3.5 space-y-2">
                      <label className="font-bold text-blue-900 block">Tùy chỉnh Nút thao tác & Liên kết đích</label>
                      <p className="text-[11px] text-blue-700 leading-relaxed font-normal">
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
                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-500"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 mb-1 text-[11px]">Đường dẫn đích (URL)</label>
                          <input
                            type="text"
                            placeholder="VD: /edu/exam/?id=... hoặc /edu/timetable/"
                            value={notifLink}
                            onChange={e => setNotifLink(e.target.value)}
                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono text-slate-800 focus:outline-none focus:border-blue-500"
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
                          className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4"
                        />
                        <span className="flex items-center gap-1.5">
                          <Calendar size={13} className="text-blue-600" />
                          <span>Hẹn giờ phát thông báo (Tự động hiển thị khi đến giờ)</span>
                        </span>
                      </label>
                      {notifIsScheduled && (
                        <div className="pt-1 space-y-1">
                          <input
                            type="datetime-local"
                            value={notifScheduledDate}
                            onChange={e => setNotifScheduledDate(e.target.value)}
                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono text-slate-800 focus:outline-none focus:border-blue-500"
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
                            : 'bg-blue-600 hover:bg-blue-700 shadow-blue-600/20'
                        }`}
                      >
                        {editingNotifId ? <Edit2 size={14} /> : <Send size={14} />}
                        <span>
                          {sendingNotif
                            ? (editingNotifId ? 'Đang cập nhật...' : 'Đang phát...')
                            : (editingNotifId ? 'Lưu cập nhật thông báo' : 'Phát thông báo ngay')}
                        </span>
                      </button>
                    </div>
                  </form>
                </div>

                {/* Notifications History List */}
                <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <h2 className="text-base font-black text-slate-900 tracking-tight">Lịch sử thông báo đã phát</h2>
                      <p className="text-xs text-slate-500 mt-0.5">Hiển thị các thông báo trong hệ thống.</p>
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
                        className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-blue-500 font-medium"
                      />
                    </div>
                    <select
                      value={notifFilterAudience}
                      onChange={e => setNotifFilterAudience(e.target.value as any)}
                      className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-blue-500"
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
                            {notifications.length === 0 ? 'Chưa có thông báo nào.' : 'Không tìm thấy thông báo phù hợp.'}
                          </p>
                        );
                      }

                      return filtered.map(n => (
                        <div 
                          key={n.id} 
                          className={`p-4 rounded-2xl border transition-all space-y-2 ${
                            editingNotifId === n.id
                              ? 'border-amber-400 bg-amber-50/40 ring-2 ring-amber-400/20'
                              : 'border-slate-200 hover:border-blue-200 bg-slate-50/50'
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
                                className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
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
                            <span className="font-bold text-slate-700 bg-white border border-slate-200 px-2 py-0.5 rounded-md">
                              Gửi bởi: {n.sender?.name || n.sender?.adminNdid || 'Admin'}
                            </span>
                            {n.sender?.collaborators && n.sender.collaborators.length > 0 && (
                              <span className="text-[10px] text-blue-600 font-bold">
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

            {/* TAB 2: USERS DIRECTORY & GRANT TEACHER ROLE ONLY */}
            {activeTab === 'users' && (
              <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden p-6 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-black text-slate-900 tracking-tight">
                      Xem danh sách người dùng & Cấp quyền Giáo viên
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Tại Bảng điều khiển Admin Dash, bạn có quyền tra cứu người dùng và chỉ được cấp/hủy quyền Giáo viên cho các NDID khác.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={loadUsersList}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors cursor-pointer self-start"
                  >
                    <RefreshCw size={14} className={usersLoading ? 'animate-spin' : ''} />
                    <span>Làm mới</span>
                  </button>
                </div>

                {/* Filters */}
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="flex-1 relative">
                    <Search size={16} className="absolute left-3.5 top-3 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Lọc theo LCID, Mã tài khoản hoặc Tên..."
                      value={userSearch}
                      onChange={e => setUserSearch(e.target.value)}
                      className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-blue-500 transition-colors"
                    />
                  </div>
                  <select
                    value={userRoleFilter}
                    onChange={e => setUserRoleFilter(e.target.value)}
                    className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-blue-500"
                  >
                    <option value="">Tất cả</option>
                    <option value="teacher">Giáo viên (teacher)</option>
                    <option value="admin">Quản trị viên (admin)</option>
                    <option value="user">Người dùng (user)</option>
                  </select>
                </div>

                {/* Table */}
                <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                        <th className="py-3 px-4">Mã CodeID</th>
                        <th className="py-3 px-4">LCID</th>
                        <th className="py-3 px-4">Họ và tên</th>
                        <th className="py-3 px-4">Email</th>
                        <th className="py-3 px-4">Quyền Giáo viên</th>
                        <th className="py-3 px-4">Trạng thái</th>
                        <th className="py-3 px-4 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {usersLoading ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-slate-400 font-medium">
                            Đang tải danh sách tài khoản...
                          </td>
                        </tr>
                      ) : filteredUsers.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-slate-400 font-medium">
                            Không tìm thấy tài khoản phù hợp.
                          </td>
                        </tr>
                      ) : (
                        filteredUsers.map(u => {
                          const isTeacher = u.eduRole === 'teacher';
                          const isLocked = u.status === 'banned' || (u.lockedUntil && u.lockedUntil > Date.now());
                          const hasError = !u.ndid;

                          return (
                            <tr key={u.codeId} className="hover:bg-slate-50/70 transition-colors">
                              <td className="py-3 px-4 font-mono font-bold text-slate-900">
                                {u.codeId}
                                {hasError && <span className="ml-1 px-1 py-0.5 rounded text-[9px] font-black bg-yellow-50 text-yellow-700 border border-yellow-200">Lỗi</span>}
                              </td>
                              {/* RAW STRING NDID */}
                              <td className="py-3 px-4 font-bold text-slate-800">{u.ndid || <span className="text-slate-300 font-normal">—</span>}</td>
                              <td className="py-3 px-4 text-slate-700 font-semibold">{u.displayName || '—'}</td>
                              <td className="py-3 px-4 font-mono text-slate-500">{u.email || '—'}</td>
                              <td className="py-3 px-4">
                                {isTeacher ? (
                                  <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1">
                                    <GraduationCap size={12} /> Giáo viên
                                  </span>
                                ) : (
                                  <span className="text-[11px] text-slate-400">Học sinh / Thành viên</span>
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
                                    onClick={() => openTeacherModal(u)}
                                    className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold rounded-lg transition-colors cursor-pointer text-[11px]"
                                  >
                                    Quyền GV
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
          </div>
        )}
      </main>

      {/* TEACHER ROLE ASSIGNMENT MODAL (ONLY EDU ROLE) */}
      {selectedUser && (
        <div className="fixed inset-0 z-[100050] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in zoom-in-95 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <UserCheck size={18} />
                </div>
                <h3 className="text-base font-black text-slate-900">Cấp quyền Giáo viên</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="text-slate-400 hover:text-slate-600 font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-1.5">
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
            </div>

            <div className="space-y-2 pt-2">
              <label className="block font-bold text-slate-700">Quyền Giáo dục LC Edu</label>
              <select
                value={modalEduRole}
                onChange={e => setModalEduRole(e.target.value as any)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 focus:outline-none focus:border-emerald-500"
              >
                <option value="teacher">Giáo viên (Có quyền tạo đề, soạn bài, quản lý lớp học)</option>
                <option value="student">Học sinh / Thành viên thông thường</option>
              </select>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Là Admin, bạn có quyền duyệt cấp hoặc thu hồi tư cách Giáo viên cho tài khoản này. Quyền quản trị viên cấp cao khác chỉ do Owner quyết định.
              </p>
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
                disabled={updatingTeacherRole}
                onClick={saveTeacherRole}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md shadow-emerald-600/20 cursor-pointer disabled:opacity-50"
              >
                {updatingTeacherRole ? 'Đang lưu...' : 'Xác nhận cấp quyền'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LOCK MODAL — Admin khóa tài khoản tạm thời */}
      {lockModal && (
        <div className="fixed inset-0 z-[100060] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in zoom-in-95 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <Lock size={18} />
                </div>
                <h3 className="text-base font-black text-slate-900">Khóa tài khoản tạm thời</h3>
              </div>
              <button
                type="button"
                onClick={() => setLockModal(null)}
                className="text-slate-400 hover:text-slate-600 font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Thông tin user */}
            <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">CodeID:</span>
                <span className="font-mono font-bold text-slate-900">{lockModal.codeId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">LCID:</span>
                {/* RAW STRING */}
                <span className="font-bold text-slate-900">{lockModal.ndid || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Tên:</span>
                <span className="font-bold text-slate-800">{lockModal.displayName || '—'}</span>
              </div>
            </div>

            {/* Lý do */}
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

            {/* Thời gian */}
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
              <button
                type="button"
                onClick={() => setLockModal(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer"
              >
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
    </div>
  );
}
