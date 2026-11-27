import React, { useState, useEffect } from 'react';
import {
  StickyNote,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertCircle,
  ExternalLink,
  Trash2,
  Check,
  RotateCcw,
  Tag,
  Shield,
  Crown,
  Globe,
  Calendar,
  User,
  X,
  MessageSquare,
  Sparkles,
} from 'lucide-react';

export interface AdminDevNote {
  id: string;
  lcid: string;
  codeId: string;
  role: 'owner' | 'admin';
  roleName: string;
  type: 'feature' | 'bug' | 'todo' | 'note';
  title: string;
  content: string;
  pageUrl: string;
  isFixed: boolean;
  fixedAt?: any;
  fixedByLcid?: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  count?: number;
  lastSeenAt?: any;
  createdAt: any;
  updatedAt: any;
}

export default function AdminNotesApp({ hideNavbar = false }: { hideNavbar?: boolean } = {}) {
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isDenied, setIsDenied] = useState<boolean>(false);

  // Notes state
  const [notes, setNotes] = useState<AdminDevNote[]>([]);
  const [loadingNotes, setLoadingNotes] = useState<boolean>(true);

  // Form modal state
  const [showModal, setShowModal] = useState<boolean>(false);
  const [editingNote, setEditingNote] = useState<AdminDevNote | null>(null);
  const [formType, setFormType] = useState<AdminDevNote['type']>('bug');
  const [formPriority, setFormPriority] = useState<AdminDevNote['priority']>('medium');
  const [formTitle, setFormTitle] = useState<string>('');
  const [formContent, setFormContent] = useState<string>('');
  const [formPageUrl, setFormPageUrl] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unfixed' | 'fixed'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'bug' | 'feature' | 'todo' | 'note'>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | 'low' | 'medium' | 'high' | 'critical'>('all');

  // Toast
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  // Auth gate: chỉ owner hoặc admin
  useEffect(() => {
    let firestoreUnsub: any = null;
    let unsubscribe: any = null;
    let pollInterval: any = null;

    async function syncFirestore(uid: string) {
      try {
        const db = (window as any).firebaseFirestore;
        if (db) {
          const { doc, onSnapshot } = await import(
            'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
          );
          if (firestoreUnsub) firestoreUnsub();
          firestoreUnsub = onSnapshot(doc(db, 'users', uid), (snap: any) => {
            if (snap && snap.exists && snap.exists()) {
              const fresh = snap.data();
              setCurrentUser((prev: any) => {
                const merged = { ...prev, ...fresh, uid, codeId: fresh.codeId || uid };
                const isAdmin =
                  merged.role === 'admin' ||
                  merged.adminLevel === 'admin' ||
                  merged.adminLevel === 'owner' ||
                  merged.codeId === '0000';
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
      if (pollInterval) {
        clearInterval(pollInterval);
        pollInterval = null;
      }

      unsubscribe = canonicalAuth.onAuthStateChanged((authData: any) => {
        const state = typeof authData === 'string' ? authData : authData?.state;
        if (state === 'unauthenticated' || state === 'error') {
          window.location.href = `/auth/login/?redirect=${encodeURIComponent(window.location.pathname)}`;
          return;
        }

        if (state === 'authenticated') {
          const p = authData.profile || canonicalAuth.getUserProfile();
          if (!p) {
            window.location.href = '/auth/login/?redirect=/admin/notes/';
            return;
          }

          setCurrentUser(p);
          const isAdmin =
            p.role === 'admin' ||
            p.adminLevel === 'admin' ||
            p.adminLevel === 'owner' ||
            p.codeId === '0000';

          if (!isAdmin || p.status === 'banned') {
            setIsDenied(true);
          } else {
            setIsDenied(false);
          }
          setLoading(false);

          const targetUid = p.codeId || p.uid || authData.codeId || authData.uid;
          if (targetUid) syncFirestore(targetUid);
        }
      });
      return true;
    }

    if (!setupAuth()) {
      pollInterval = setInterval(() => {
        if (setupAuth()) clearInterval(pollInterval);
      }, 200);
    }

    return () => {
      if (unsubscribe) unsubscribe();
      if (firestoreUnsub) firestoreUnsub();
      if (pollInterval) clearInterval(pollInterval);
    };
  }, []);

  // Realtime subscription vào collection admin_dev_notes
  useEffect(() => {
    if (isDenied || loading) return;

    let unsub: any = null;

    const initNotes = async () => {
      setLoadingNotes(true);
      try {
        let db = (window as any).firebaseFirestore;
        if (!db) {
          await new Promise((resolve) => {
            if ((window as any).firebaseFirestore) return resolve(true);
            window.addEventListener('firebase-ready', () => resolve(true), { once: true });
            setTimeout(resolve, 2500);
          });
          db = (window as any).firebaseFirestore;
        }

        if (!db) {
          setLoadingNotes(false);
          return;
        }

        const { collection, onSnapshot, query, orderBy } = await import(
          'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
        );

        // Lắng nghe dữ liệu ghi chú, sắp xếp theo createdAt giảm dần (hoặc fallback nếu chưa có index/timestamp rỗng)
        let q: any;
        try {
          q = query(collection(db, 'admin_dev_notes'), orderBy('createdAt', 'desc'));
        } catch (_) {
          q = collection(db, 'admin_dev_notes');
        }

        unsub = onSnapshot(
          q,
          (snapshot: any) => {
            const list: AdminDevNote[] = [];
            snapshot.forEach((d: any) => {
              const data = d.data();
              list.push({
                id: d.id,
                ...data,
              });
            });

            // Đảm bảo client-side sort luôn sắp xếp chính xác theo ngày giờ mới nhất lên đầu
            list.sort((a, b) => {
              const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : new Date(a.createdAt || 0).getTime();
              const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : new Date(b.createdAt || 0).getTime();
              return timeB - timeA;
            });

            setNotes(list);
            setLoadingNotes(false);
          },
          (err: any) => {
            console.warn('Lỗi lắng nghe ghi chú admin, chuyển sang fallback query:', err);
            // Fallback: Nếu câu lệnh orderBy gặp lỗi (chẳng hạn do document có field null hoặc quyền), lắng nghe collection thuần
            try {
              const fallbackUnsub = onSnapshot(
                collection(db, 'admin_dev_notes'),
                (snapshot: any) => {
                  const list: AdminDevNote[] = [];
                  snapshot.forEach((d: any) => {
                    list.push({ id: d.id, ...d.data() });
                  });
                  list.sort((a, b) => {
                    const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : new Date(a.createdAt || 0).getTime();
                    const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : new Date(b.createdAt || 0).getTime();
                    return timeB - timeA;
                  });
                  setNotes(list);
                  setLoadingNotes(false);
                },
                (fbErr: any) => {
                  console.error('Fallback notes failed:', fbErr);
                  setLoadingNotes(false);
                }
              );
              unsub = fallbackUnsub;
            } catch (_) {
              setLoadingNotes(false);
            }
          }
        );
      } catch (err) {
        console.warn('Khởi tạo realtime notes:', err);
        setLoadingNotes(false);
      }
    };

    initNotes();

    return () => {
      if (unsub) unsub();
    };
  }, [isDenied, loading]);

  // Open modal create/edit
  const handleOpenCreate = () => {
    setEditingNote(null);
    setFormType('bug');
    setFormPriority('medium');
    setFormTitle('');
    setFormContent('');
    setFormPageUrl(window.location.pathname);
    setShowModal(true);
  };

  const handleOpenEdit = (n: AdminDevNote) => {
    setEditingNote(n);
    setFormType(n.type);
    setFormPriority(n.priority || 'medium');
    setFormTitle(n.title);
    setFormContent(n.content);
    setFormPageUrl(n.pageUrl || '');
    setShowModal(true);
  };

  // Submit note (create or update)
  const handleSubmitNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formContent.trim()) {
      showToast('Vui lòng nhập đầy đủ tiêu đề và nội dung.', 'error');
      return;
    }

    setSubmitting(true);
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
      if (!db) throw new Error('Firestore chưa sẵn sàng. Vui lòng thử lại sau vài giây.');

      const { doc, setDoc, updateDoc, serverTimestamp, collection } = await import(
        'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
      );

      // Định danh người dùng chuẩn theo quy định: LCID hiển thị nguyên bản, CodeID lưu trữ
      const rawLcid =
        currentUser?.lcid ||
        currentUser?.username ||
        currentUser?.ndid ||
        currentUser?.displayName ||
        'admin';
      const isOwner = currentUser?.adminLevel === 'owner' || currentUser?.role === 'owner';
      const role = isOwner ? 'owner' : 'admin';
      const roleName = isOwner ? 'Chủ sở hữu (Owner)' : 'Quản trị viên (Admin)';

      if (editingNote) {
        // Cập nhật note cũ
        const ref = doc(db, 'admin_dev_notes', editingNote.id);
        await updateDoc(ref, {
          title: formTitle.trim(),
          content: formContent.trim(),
          type: formType,
          priority: formPriority,
          pageUrl: formPageUrl.trim(),
          updatedAt: serverTimestamp(),
        });
        showToast('Đã cập nhật ghi chú thành công!');
      } else {
        // Tạo note mới
        const ref = doc(collection(db, 'admin_dev_notes'));
        const newPayload = {
          lcid: rawLcid,
          codeId: currentUser?.codeId || currentUser?.uid || '',
          role,
          roleName,
          type: formType,
          priority: formPriority,
          title: formTitle.trim(),
          content: formContent.trim(),
          pageUrl: formPageUrl.trim() || '/',
          isFixed: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(ref, newPayload);
        showToast('Đã thêm ghi chú mới thành công!');
      }

      setShowModal(false);
    } catch (err: any) {
      console.error(err);
      showToast(err?.message || 'Có lỗi xảy ra khi lưu ghi chú.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Toggle Fix Status
  const handleToggleFix = async (n: AdminDevNote) => {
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
      if (!db) return;

      const { doc, updateDoc, serverTimestamp } = await import(
        'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
      );

      const ref = doc(db, 'admin_dev_notes', n.id);
      const newStatus = !n.isFixed;
      const rawLcid = currentUser?.lcid || currentUser?.username || currentUser?.ndid || 'admin';

      await updateDoc(ref, {
        isFixed: newStatus,
        fixedAt: newStatus ? serverTimestamp() : null,
        fixedByLcid: newStatus ? rawLcid : null,
        updatedAt: serverTimestamp(),
      });

      showToast(newStatus ? 'Đã đánh dấu ĐÃ FIX lỗi/tính năng!' : 'Đã chuyển lại thành CHƯA FIX.');
    } catch (err: any) {
      showToast('Lỗi cập nhật trạng thái fix: ' + (err?.message || ''), 'error');
    }
  };

  // Delete note
  const handleDeleteNote = async (id: string) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa ghi chú này?')) return;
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
      if (!db) return;

      const { doc, deleteDoc } = await import(
        'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
      );

      await deleteDoc(doc(db, 'admin_dev_notes', id));
      showToast('Đã xóa ghi chú.');
    } catch (err: any) {
      showToast('Lỗi khi xóa ghi chú: ' + (err?.message || ''), 'error');
    }
  };

  // Format date helper
  const formatDate = (val: any) => {
    if (!val) return 'Vừa xong';
    try {
      const d = val.toDate ? val.toDate() : new Date(val);
      if (isNaN(d.getTime())) return 'Vừa xong';
      const time = d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
      const date = d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
      return `${time} • ${date}`;
    } catch (_) {
      return 'Vừa xong';
    }
  };

  // Filter notes
  const filteredNotes = notes.filter((n) => {
    // Status filter
    if (statusFilter === 'unfixed' && n.isFixed) return false;
    if (statusFilter === 'fixed' && !n.isFixed) return false;

    // Type filter
    if (typeFilter !== 'all' && n.type !== typeFilter) return false;

    // Priority filter
    if (priorityFilter !== 'all' && n.priority !== priorityFilter) return false;

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const match =
        (n.title && n.title.toLowerCase().includes(q)) ||
        (n.content && n.content.toLowerCase().includes(q)) ||
        (n.lcid && n.lcid.toLowerCase().includes(q)) ||
        (n.pageUrl && n.pageUrl.toLowerCase().includes(q));
      if (!match) return false;
    }

    return true;
  });

  const unfixedCount = notes.filter((n) => !n.isFixed).length;
  const fixedCount = notes.filter((n) => n.isFixed).length;

  if (loading) {
    return (
      <div className="min-h-screen bg-transparent flex items-center justify-center p-4">
        <div className="w-8 h-8 border-3 border-amber-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (isDenied) {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-800 rounded-3xl p-8 border border-slate-700 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center mx-auto text-3xl font-black">
            🔒
          </div>
          <h2 className="text-xl font-black text-rose-400">Yêu Cầu Quyền Quản Trị</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Trang ghi chú lỗi và tính năng nội bộ chỉ dành riêng cho Quản trị viên (Admin) và Chủ sở hữu (Owner).
          </p>
          <a
            href="/"
            className="inline-block px-5 py-2.5 bg-slate-700 hover:bg-slate-600 text-white rounded-xl text-xs font-bold transition-all"
          >
            Quay lại trang chủ
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-transparent text-slate-800 pb-20">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-4 right-4 z-[100060] px-4 py-3 rounded-2xl shadow-xl border text-xs font-black flex items-center gap-2 animate-in slide-in-from-top duration-200 ${
            toast.type === 'error'
              ? 'bg-rose-50 text-rose-900 border-rose-300'
              : 'bg-emerald-50 text-emerald-900 border-emerald-300'
          }`}
        >
          {toast.type === 'error' ? <AlertCircle className="w-4 h-4 text-rose-600" /> : <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-amber-500 to-yellow-600 text-white flex items-center justify-center shadow-md shadow-amber-500/20 shrink-0">
              <StickyNote className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-black text-slate-900">
                  Sổ Ghi Chú Tính Năng &amp; Lỗi Hệ Thống
                </h1>
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-black uppercase">
                  Admin &amp; Owner
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium">
                Ghi nhớ phản hồi, theo dõi bug, đường dẫn trang và trạng thái fix thời gian thực
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="/admin"
              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all"
            >
              Về Admin Hub
            </a>
            <button
              type="button"
              onClick={handleOpenCreate}
              className="px-4 py-2 bg-gradient-to-r from-amber-600 to-yellow-600 hover:from-amber-700 hover:to-yellow-700 text-white text-xs font-black rounded-xl shadow-md shadow-amber-600/20 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Ghi chú mới</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* KPI Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
              Tổng số ghi chú
            </span>
            <span className="text-2xl font-black text-slate-900 mt-1 block">{notes.length}</span>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-rose-200/90 shadow-2xs">
            <span className="text-[11px] font-bold text-rose-600 uppercase tracking-wider block flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              <span>Chưa sửa (Unfixed)</span>
            </span>
            <span className="text-2xl font-black text-rose-700 mt-1 block">{unfixedCount}</span>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-emerald-200/90 shadow-2xs">
            <span className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider block flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Đã khắc phục (Fixed)</span>
            </span>
            <span className="text-2xl font-black text-emerald-700 mt-1 block">{fixedCount}</span>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-blue-200/90 shadow-2xs">
            <span className="text-[11px] font-bold text-blue-600 uppercase tracking-wider block flex items-center gap-1">
              <User className="w-3.5 h-3.5" />
              <span>Người ghi (LCID)</span>
            </span>
            <span className="text-xs font-black text-blue-800 mt-2 block truncate">
              {currentUser?.lcid || currentUser?.username || currentUser?.ndid || 'Admin'}
            </span>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="flex items-center gap-2 bg-slate-100 px-3.5 py-2 rounded-xl flex-1 border border-slate-200">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                placeholder="Tìm theo tiêu đề, nội dung, LCID người ghi, hoặc địa chỉ trang..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full text-xs font-bold text-slate-800 bg-transparent focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Quick Status Tabs */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold shrink-0">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  statusFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tất cả ({notes.length})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('unfixed')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                  statusFilter === 'unfixed' ? 'bg-rose-600 text-white shadow-xs' : 'text-rose-600 hover:bg-rose-50'
                }`}
              >
                <span>Chưa fix</span>
                <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-rose-200 text-rose-900 font-black">
                  {unfixedCount}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('fixed')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                  statusFilter === 'fixed' ? 'bg-emerald-600 text-white shadow-xs' : 'text-emerald-700 hover:bg-emerald-50'
                }`}
              >
                <span>Đã fix</span>
                <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-200 text-emerald-900 font-black">
                  {fixedCount}
                </span>
              </button>
            </div>
          </div>

          {/* Secondary Type & Priority filters */}
          <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-slate-100 text-xs">
            <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1">
              <Filter className="w-3.5 h-3.5" />
              <span>Phân loại:</span>
            </span>

            {[
              { id: 'all', label: 'Tất cả' },
              { id: 'bug', label: '🐛 Bug / Lỗi' },
              { id: 'feature', label: '✨ Tính năng' },
              { id: 'todo', label: '📋 Việc cần làm' },
              { id: 'note', label: '📝 Ghi chú' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTypeFilter(t.id as any)}
                className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all cursor-pointer ${
                  typeFilter === t.id
                    ? 'bg-amber-100 text-amber-900 border border-amber-300'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}

            <span className="text-[11px] font-bold text-slate-400 ml-2">Mức độ:</span>
            {[
              { id: 'all', label: 'Tất cả' },
              { id: 'critical', label: 'Khẩn cấp' },
              { id: 'high', label: 'Cao' },
              { id: 'medium', label: 'Vừa' },
              { id: 'low', label: 'Thấp' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPriorityFilter(p.id as any)}
                className={`px-2 py-0.5 rounded-lg font-bold text-[10px] transition-all cursor-pointer ${
                  priorityFilter === p.id
                    ? 'bg-slate-800 text-white'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Notes Grid List */}
        {loadingNotes ? (
          <div className="py-16 text-center space-y-3">
            <div className="w-8 h-8 border-3 border-amber-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs font-bold text-slate-500">Đang tải danh sách ghi chú...</p>
          </div>
        ) : filteredNotes.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-3xl border border-dashed border-slate-200 space-y-3">
            <StickyNote className="w-12 h-12 text-slate-300 mx-auto" />
            <h3 className="text-sm font-black text-slate-700">Chưa có ghi chú nào phù hợp bộ lọc</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Nhấn nút "Ghi chú mới" để ghi lại các tính năng, lỗi phát sinh hoặc ý tưởng sửa đổi cho hệ thống.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredNotes.map((note) => {
              const isBug = note.type === 'bug';
              const isFeature = note.type === 'feature';

              const badgeType = isBug
                ? 'bg-rose-100 text-rose-800 border-rose-200'
                : isFeature
                ? 'bg-purple-100 text-purple-800 border-purple-200'
                : note.type === 'todo'
                ? 'bg-blue-100 text-blue-800 border-blue-200'
                : 'bg-slate-100 text-slate-800 border-slate-200';

              const priorityBadge =
                note.priority === 'critical'
                  ? 'bg-rose-600 text-white'
                  : note.priority === 'high'
                  ? 'bg-orange-500 text-white'
                  : note.priority === 'medium'
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-slate-100 text-slate-600';

              return (
                <div
                  key={note.id}
                  className={`bg-white rounded-3xl p-5 border transition-all flex flex-col justify-between space-y-4 shadow-2xs hover:shadow-md ${
                    note.isFixed
                      ? 'border-emerald-200 bg-emerald-50/20 opacity-80'
                      : note.priority === 'critical'
                      ? 'border-rose-300 ring-2 ring-rose-500/20'
                      : 'border-slate-200'
                  }`}
                >
                  {/* Top Bar: Type, Priority & Fix Status */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase border ${badgeType}`}>
                        {note.type === 'bug'
                          ? '🐛 Bug'
                          : note.type === 'feature'
                          ? '✨ Feature'
                          : note.type === 'todo'
                          ? '📋 To-do'
                          : '📝 Note'}
                      </span>

                      <span className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase ${priorityBadge}`}>
                        {note.priority === 'critical'
                          ? 'Khẩn cấp'
                          : note.priority === 'high'
                          ? 'Mức cao'
                          : note.priority === 'medium'
                          ? 'Mức vừa'
                          : 'Mức thấp'}
                      </span>

                      {note.count && note.count > 1 ? (
                        <span className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-rose-100 text-rose-800 border border-rose-300 animate-pulse" title={`Lỗi này đã được ghi nhận tự động ${note.count} lần`}>
                          🔥 Lặp {note.count} lần
                        </span>
                      ) : null}
                    </div>

                    {/* Fix toggle button */}
                    <button
                      type="button"
                      onClick={() => handleToggleFix(note)}
                      className={`px-3 py-1 rounded-xl text-[11px] font-black flex items-center gap-1 transition-all cursor-pointer ${
                        note.isFixed
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-700 border border-slate-200'
                      }`}
                    >
                      {note.isFixed ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>ĐÃ FIX</span>
                        </>
                      ) : (
                        <>
                          <Clock className="w-3.5 h-3.5" />
                          <span>CHƯA FIX</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Body Content */}
                  <div className="space-y-2 flex-1">
                    <h3
                      className={`text-sm font-black text-slate-900 leading-snug ${
                        note.isFixed ? 'line-through opacity-70' : ''
                      }`}
                    >
                      {note.title}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-wrap">
                      {note.content}
                    </p>
                  </div>

                  {/* Metadata: Page URL */}
                  {note.pageUrl && (
                    <div className="flex items-center gap-2 p-2 bg-slate-50 rounded-xl border border-slate-200/80 text-[11px] text-slate-600">
                      <Globe className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      <span className="font-mono truncate flex-1">{note.pageUrl}</span>
                      <a
                        href={note.pageUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-600 hover:text-blue-700 flex items-center gap-1 font-bold shrink-0"
                      >
                        <span>Mở trang</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}

                  {/* Footer Bar: LCID, Role, Date, Action buttons */}
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between flex-wrap gap-2 text-[11px]">
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* RAW STRING LCID: tuyệt đối không thêm tiền tố @ */}
                      <span className="font-bold text-slate-900 flex items-center gap-1">
                        {note.role === 'owner' ? (
                          <Crown className="w-3.5 h-3.5 text-amber-500" />
                        ) : (
                          <Shield className="w-3.5 h-3.5 text-blue-600" />
                        )}
                        <span>{note.lcid}</span>
                      </span>

                      <span className="text-slate-400">•</span>
                      <span className="text-slate-500 font-medium">{note.roleName}</span>
                      <span className="text-slate-400">•</span>
                      <span className="text-slate-400 font-mono flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        <span>{formatDate(note.createdAt)}</span>
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 ml-auto">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(note)}
                        className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold text-[11px] transition-all cursor-pointer"
                      >
                        Sửa
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteNote(note.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-all cursor-pointer"
                        title="Xóa ghi chú"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Create / Edit Note */}
      {showModal && (
        <div className="fixed inset-0 z-[100050] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-5 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                  <StickyNote className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-black text-slate-900">
                  {editingNote ? 'Chỉnh Sửa Ghi Chú' : 'Thêm Ghi Chú Mới (Admin/Owner)'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitNote} className="space-y-4">
              {/* Type & Priority selector */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Loại ghi chú</label>
                  <select
                    value={formType}
                    onChange={(e) => setFormType(e.target.value as any)}
                    className="w-full text-xs font-bold p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-amber-500 bg-white"
                  >
                    <option value="bug">🐛 Bug / Báo Lỗi</option>
                    <option value="feature">✨ Tính Năng Mới</option>
                    <option value="todo">📋 Việc Cần Sửa / Làm</option>
                    <option value="note">📝 Ghi Chú Chung</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Mức độ ưu tiên</label>
                  <select
                    value={formPriority}
                    onChange={(e) => setFormPriority(e.target.value as any)}
                    className="w-full text-xs font-bold p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-amber-500 bg-white"
                  >
                    <option value="critical">🚨 Khẩn cấp (Sửa ngay)</option>
                    <option value="high">🔥 Ưu tiên cao</option>
                    <option value="medium">⚡ Trung bình</option>
                    <option value="low">🌱 Thấp / Khi rảnh</option>
                  </select>
                </div>
              </div>

              {/* Title */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Tiêu đề tóm tắt <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Ví dụ: Lỗi hiển thị điểm thi trên Safari..."
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full text-xs font-bold p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-amber-500"
                  required
                />
              </div>

              {/* Page URL */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Địa chỉ trang (URL / Route)
                </label>
                <input
                  type="text"
                  placeholder="Ví dụ: /exam, /teacher/class, /status..."
                  value={formPageUrl}
                  onChange={(e) => setFormPageUrl(e.target.value)}
                  className="w-full text-xs font-mono p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-amber-500"
                />
              </div>

              {/* Content */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nội dung chi tiết &amp; Hướng khắc phục <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={4}
                  placeholder="Mô tả cụ thể hành vi xảy ra lỗi, các bước tái hiện hoặc tính năng cần bổ sung..."
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-amber-500"
                  required
                />
              </div>

              {/* Author badge preview */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-[11px] text-slate-600 flex items-center justify-between">
                <span>Người ghi: <strong>{currentUser?.lcid || currentUser?.ndid || 'Admin'}</strong></span>
                <span className="font-bold text-amber-700">
                  {currentUser?.adminLevel === 'owner' || currentUser?.role === 'owner'
                    ? 'Chủ sở hữu (Owner)'
                    : 'Quản trị viên (Admin)'}
                </span>
              </div>

              {/* Action buttons */}
              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 bg-gradient-to-r from-amber-600 to-yellow-600 hover:from-amber-700 hover:to-yellow-700 text-white text-xs font-black rounded-xl shadow-md shadow-amber-600/20 transition-all cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Đang lưu...' : editingNote ? 'Cập nhật ghi chú' : 'Lưu ghi chú'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
