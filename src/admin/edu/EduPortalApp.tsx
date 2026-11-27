import React, { useState, useEffect, useMemo } from 'react';
import { isTeacherOrAbove } from '../../utils/roleHierarchy';
import {
  Search,
  BookOpen,
  GraduationCap,
  Clock,
  Layers,
  Flame,
  ShieldCheck,
  Play,
  ArrowRight,
  Filter,
  Sparkles,
  ExternalLink,
  Calendar,
  KeyRound,
  X,
  CheckCircle2,
  HelpCircle,
  Maximize2,
  Compass,
  Zap,
  EyeOff,
  Eye,
} from 'lucide-react';
import { Toast } from './components/Toast';
import { ExamInspectionModal } from './components/modals/ExamInspectionModal';
import {
  listenToAdminAuth,
  subscribeToQuizzesRealtime,
  subscribeToCategoriesRealtime,
  canUserViewQuiz,
  canUserSeeQuizInList,
  DEFAULT_CATEGORIES,
} from './services/firebaseService';
import type { QuizRecord, AdminUser, EduCategoriesConfig, ToastMessage } from './types';

export const EduPortalApp: React.FC = () => {
  const [user, setUser] = useState<AdminUser | null>(null);
  const isTeacherUser = isTeacherOrAbove(user);
  const [quizzes, setQuizzes] = useState<QuizRecord[]>([]);
  const [categories, setCategories] = useState<EduCategoriesConfig>(DEFAULT_CATEGORIES);
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Filters for Exams
  const [selectedGrade, setSelectedGrade] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [selectedExamType, setSelectedExamType] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [selectedTab, setSelectedTab] = useState<'verified' | 'all' | 'hidden' | 'hot'>('verified');
  const [searchQuery, setSearchQuery] = useState('');

  // Quick Code input state
  const [quickExamCode, setQuickExamCode] = useState('');
  const [quickCodeError, setQuickCodeError] = useState('');
  const [showCodeModal, setShowCodeModal] = useState(false);

  // Modal xem chi tiết / kiểm duyệt đề thi
  const [inspectQuiz, setInspectQuiz] = useState<QuizRecord | null>(null);

  const handleQuickCodeSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = quickExamCode.trim();
    if (!trimmed) {
      setQuickCodeError('Vui lòng nhập mã đề thi.');
      return;
    }
    let cleanCode = trimmed;
    try {
      if (cleanCode.includes('?id=')) {
        cleanCode = cleanCode.split('?id=')[1].split('&')[0];
      } else if (cleanCode.includes('/exam/')) {
        cleanCode = cleanCode.split('/exam/')[1].split('?')[0].split('#')[0];
      }
      cleanCode = decodeURIComponent(cleanCode).trim();
    } catch (_) {}

    if (!cleanCode) {
      setQuickCodeError('Mã đề thi không hợp lệ.');
      return;
    }

    const targetUrl = `/exam/?id=${encodeURIComponent(cleanCode)}`;
    if (typeof (window as any).navigateTo === 'function') {
      (window as any).navigateTo(targetUrl);
    } else {
      window.location.href = targetUrl;
    }
  };

  // Sync external events for quick code modal
  useEffect(() => {
    const handleOpenCodeModal = () => {
      setShowCodeModal(true);
    };

    window.addEventListener('cl-edu-open-code', handleOpenCodeModal);
    return () => {
      window.removeEventListener('cl-edu-open-code', handleOpenCodeModal);
    };
  }, []);

  const addToast = (text: string, isError = false) => {
    const id = `${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    setToasts((prev) => [...prev, { id, text, type: isError ? 'error' : 'success' }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // 1. Auth Listener
  useEffect(() => {
    let unsubAuth: (() => void) | null = null;
    listenToAdminAuth((authedUser) => {
      setUser(authedUser);
    }).then((u) => {
      unsubAuth = u;
    });

    return () => {
      if (unsubAuth) unsubAuth();
    };
  }, []);

  // 2. Realtime Categories
  useEffect(() => {
    let unsubCat: (() => void) | null = null;
    subscribeToCategoriesRealtime((cat) => {
      setCategories(cat);
    }).then((u) => {
      unsubCat = u;
    });

    return () => {
      if (unsubCat) unsubCat();
    };
  }, []);

  // 3. Realtime Quizzes
  useEffect(() => {
    let unsubQuiz: (() => void) | null = null;
    subscribeToQuizzesRealtime(
      (remoteQuizzes) => {
        setQuizzes(remoteQuizzes);
        setIsRealtimeConnected(true);
      },
      () => {
        setIsRealtimeConnected(false);
      }
    ).then((u) => {
      unsubQuiz = u;
    });

    return () => {
      if (unsubQuiz) unsubQuiz();
    };
  }, []);

  // Visible quizzes
  const accessibleQuizzes = useMemo(() => {
    return quizzes.filter((q) => {
      // 1. Ẩn đề thi tạm thời (Ưu tiên kiểm tra trước tiên):
      const isQuizHidden = Boolean(q.isHidden || q.quizData?.isHidden);
      if (isQuizHidden) {
        const hideLevel = String(q.hideLevel || q.quizData?.hideLevel || 'standard').toLowerCase().trim();
        // Cấp cao 'strict' (Ẩn triệt để): không hiện trong giao diện cổng khảo thí đối với bất kỳ ai (kể cả admin và giáo viên)
        if (hideLevel === 'strict' || hideLevel === 'triet_de') {
          return false;
        }
        // Cấp 'standard' (Ẩn tiêu chuẩn): chỉ quản trị viên hoặc người ra đề/cộng tác viên mới thấy
        const isSysAdmin =
          user?.adminLevel === 'owner' || user?.role === 'admin' || user?.adminLevel === 'admin';
        const isCreatorOrCollab = canUserSeeQuizInList(user, q, false);
        if (!isSysAdmin && !isCreatorOrCollab) {
          return false;
        }
      }

      // 2. Đề nháp chưa xuất bản hoặc đang chờ duyệt:
      if (q.isDraft || q.status === 'draft' || q.status === 'pending_approval' || q.quizData?.isDraft) {
        const isSysAdmin =
          user?.adminLevel === 'owner' || user?.role === 'admin' || user?.adminLevel === 'admin';
        const isCreatorOrCollab = canUserSeeQuizInList(user, q, false);
        return Boolean(isSysAdmin || isCreatorOrCollab);
      }

      if (q.visibility === 'private') {
        return canUserViewQuiz(user, q);
      }

      // Quy định GDPT 2018: Để xuất hiện trên cổng khảo thí chính thức công khai cho học sinh tìm đề làm:
      // BẮT BUỘC: Giáo viên đã xác thực VÀ đề đã được Admin duyệt chuẩn
      const isTeacherVerified = Boolean(q.isVerifiedTeacher || q.authorVerified);
      const isApprovedByAdmin = Boolean(q.isVerified || (q as any).isApprovedByAdmin);
      const isSysAdmin =
        user?.adminLevel === 'owner' || user?.role === 'admin' || user?.adminLevel === 'admin';
      const isCreatorOrCollab = canUserSeeQuizInList(user, q, false);

      // Nếu không phải là tác giả, cộng tác viên hoặc admin: Phải thỏa mãn đã xác thực & đã duyệt
      if (!isSysAdmin && !isCreatorOrCollab) {
        if (!isTeacherVerified || !isApprovedByAdmin) {
          return false;
        }
      }

      return true;
    });
  }, [quizzes, user]);

  // Counts
  const verifiedCount = useMemo(() => accessibleQuizzes.filter((q) => q.isVerified).length, [accessibleQuizzes]);
  const hiddenCount = useMemo(() => accessibleQuizzes.filter((q) => q.isHidden).length, [accessibleQuizzes]);
  const hotCount = useMemo(() => accessibleQuizzes.filter((q) => q.isHot).length, [accessibleQuizzes]);
  const isTeacherOrAdmin = Boolean(
    user?.role === 'teacher' ||
      user?.role === 'admin' ||
      user?.adminLevel === 'admin' ||
      user?.adminLevel === 'owner' ||
      user?.isVerifiedTeacher
  );

  // Trích xuất danh sách niên khóa hiện có
  const availableYears = useMemo(() => {
    const set = new Set<string>();
    accessibleQuizzes.forEach((q) => {
      const y = (q.year || q.quizData?.year || '').trim();
      if (y) set.add(y);
    });
    return Array.from(set).sort().reverse();
  }, [accessibleQuizzes]);

  // Filtered quizzes
  const filteredQuizzes = useMemo(() => {
    const qLower = searchQuery.trim().toLowerCase();
    const userGrade = (user as any)?.grade || (user as any)?.class || '';
    const userFavoriteSubject = (user as any)?.favoriteSubject || (user as any)?.favSubject || '';

    const list = accessibleQuizzes.filter((item) => {
      const g = (item.grade || item.class || item.quizData?.grade || item.quizData?.class || '').trim();
      const s = (item.subject || item.quizData?.subject || '').trim();
      const t = (item.examType || item.quizData?.examType || '').trim();
      const y = (item.year || item.quizData?.year || '').trim();
      const title = (item.title || item.quizData?.title || '').toLowerCase();
      const id = (item.id || '').toLowerCase();
      const author = (item.author || item.quizData?.author || '').toLowerCase();

      if (selectedGrade && g !== selectedGrade) return false;
      if (selectedSubject && s !== selectedSubject) return false;
      if (selectedExamType && t !== selectedExamType) return false;
      if (selectedYear && y !== selectedYear) return false;

      if (selectedTab === 'verified' && !item.isVerified) return false;
      if (selectedTab === 'hidden' && !item.isHidden) return false;
      if (selectedTab === 'hot' && !item.isHot) return false;

      if (qLower) {
        const matches =
          id.includes(qLower) ||
          title.includes(qLower) ||
          s.toLowerCase().includes(qLower) ||
          g.toLowerCase().includes(qLower) ||
          author.includes(qLower) ||
          y.toLowerCase().includes(qLower);
        if (!matches) return false;
      }

      return true;
    });

    return list.sort((a, b) => {
      if (userGrade && !selectedGrade) {
        const aGradeMatch = String(a.grade || a.class || '').includes(String(userGrade));
        const bGradeMatch = String(b.grade || b.class || '').includes(String(userGrade));
        if (aGradeMatch && !bGradeMatch) return -1;
        if (!aGradeMatch && bGradeMatch) return 1;
      }

      if (userFavoriteSubject) {
        const aFav = (a.subject || '').toLowerCase().includes(userFavoriteSubject.toLowerCase());
        const bFav = (b.subject || '').toLowerCase().includes(userFavoriteSubject.toLowerCase());
        if (aFav && !bFav) return -1;
        if (!aFav && bFav) return 1;
      }

      if (a.isHot && !b.isHot) return -1;
      if (!a.isHot && b.isHot) return 1;

      if (a.isVerified && !b.isVerified) return -1;
      if (!a.isVerified && b.isVerified) return 1;

      return 0;
    });
  }, [accessibleQuizzes, selectedGrade, selectedSubject, selectedExamType, selectedYear, selectedTab, searchQuery, user]);

  return (
    <div className="min-h-screen bg-transparent text-[#1e293b] font-['Nunito',sans-serif] pb-24 selection:bg-[#dbeafe] selection:text-[#1d4ed8]">
      <Toast toasts={toasts} onDismiss={dismissToast} />

      {/* Main Container */}
      <div className="max-w-[1120px] mx-auto px-4 sm:px-6 pt-6 space-y-6">

        <div className="space-y-6 animate-in fade-in duration-200">
          {/* HERO BANNER - Styled precisely per template_cledu.html */}
          <section
            className="reveal relative overflow-hidden rounded-[20px] p-8 sm:p-10 text-white shadow-lg shadow-blue-600/15"
            style={{ background: 'linear-gradient(135deg, #1d4ed8 0%, #3b82f6 55%, #93c5fd 130%)' }}
          >
            {/* Background Glass Highlights */}
            <div className="absolute right-[-50px] top-[-50px] w-[240px] h-[240px] rounded-full bg-white/10 pointer-events-none" />
            <div className="absolute right-[60px] bottom-[-70px] w-[180px] h-[180px] rounded-full bg-[#e0f2fe]/30 pointer-events-none" />

            <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 mb-5">
              <div className="flex items-center gap-4 sm:gap-5">
                {/* Brand Logo Box */}
                <div className="w-16 h-16 rounded-[18px] bg-white/20 border-2 border-white/60 flex items-center justify-center shrink-0 shadow-inner p-2 backdrop-blur-xs">
                  <img src="/assets/images/logo.svg" alt="LC Edu" className="w-full h-full object-contain drop-shadow" />
                </div>
                <div>
                  <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-none text-white">
                    LC <span className="text-[#bae6fd]">Edu</span>
                  </h1>
                </div>
              </div>

              {/* Action Buttons & Status */}
              <div className="flex items-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setShowCodeModal(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[14px] bg-white text-[#1d4ed8] hover:bg-[#eff6ff] font-extrabold text-xs sm:text-sm shadow-md shadow-blue-950/15 transition-all cursor-pointer active:scale-95"
                >
                  <KeyRound className="w-4 h-4 text-blue-600" />
                  <span>Vào bằng mã đề</span>
                </button>

                {/* Status Indicator */}
                <div className="hidden sm:flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/15 backdrop-blur-md text-xs font-bold text-white border border-white/25 shadow-xs">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isRealtimeConnected ? 'bg-emerald-400 animate-pulse' : 'bg-rose-300'
                    }`}
                  />
                  <span className="font-mono text-[11px]">
                    {isRealtimeConnected ? 'Realtime' : 'Offline'}
                  </span>
                </div>
              </div>
            </div>

              {/* Tagline */}
              <div className="relative z-10 max-w-2xl mb-6">
                <p className="text-sm sm:text-base leading-relaxed text-white/95 font-extrabold">
                  Học thông minh — Rõ ràng mỗi bước
                </p>
              </div>

              {/* QUICK EXAM CODE INPUT EMBEDDED IN HERO */}
              <div className="relative z-10 bg-white/15 backdrop-blur-md p-4 sm:p-5 rounded-[18px] border border-white/30 max-w-2xl shadow-md">
                <div className="flex items-center gap-2 mb-2 text-xs font-black uppercase tracking-wider text-white">
                  <KeyRound className="w-4 h-4 text-amber-300" />
                  <span>Vào thi nhanh bằng mã đề</span>
                </div>

                <form onSubmit={handleQuickCodeSubmit} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <div className="relative flex-1">
                    <KeyRound className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={quickExamCode}
                      onChange={(e) => {
                        setQuickExamCode(e.target.value);
                        if (quickCodeError) setQuickCodeError('');
                      }}
                      placeholder="Nhập mã đề (VD: toan-10-gk1, vatly-11-tx1...)"
                      className="w-full pl-10 pr-4 py-3 bg-white text-[#1e293b] rounded-[14px] text-xs sm:text-sm font-bold placeholder-slate-400 border border-transparent focus:outline-none focus:ring-2 focus:ring-[#3b82f6] shadow-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    className="px-6 py-3 bg-white hover:bg-[#eff6ff] text-[#1d4ed8] font-extrabold text-xs sm:text-sm rounded-[14px] shadow-md shadow-blue-900/20 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer shrink-0"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Vào thi ngay</span>
                  </button>
                </form>

                {quickCodeError && (
                  <p className="text-xs font-black text-rose-200 mt-2 bg-rose-900/40 px-3 py-1 rounded-lg inline-block">
                    {quickCodeError}
                  </p>
                )}
              </div>
            </section>

            {/* SEARCH & FILTERS BAR */}
            <section className="bg-white rounded-[20px] p-5 md:p-6 shadow-sm border border-[rgba(30,41,59,0.08)] space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {/* Search Input */}
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm tên đề, mã đề, tác giả..."
                    className="w-full pl-9 pr-8 py-2.5 bg-[#eff6ff] border border-[#bfdbfe] rounded-[14px] text-xs font-bold text-[#1e293b] placeholder-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#3b82f6] transition-all"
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

                {/* Grade Selector */}
                <div>
                  <select
                    value={selectedGrade}
                    onChange={(e) => setSelectedGrade(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#eff6ff] border border-[#bfdbfe] rounded-[14px] text-xs font-bold text-slate-700 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#3b82f6] transition-all cursor-pointer"
                  >
                    <option value="">Tất cả khối lớp</option>
                    {categories.grades.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Exam Type Selector */}
                <div>
                  <select
                    value={selectedExamType}
                    onChange={(e) => setSelectedExamType(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#eff6ff] border border-[#bfdbfe] rounded-[14px] text-xs font-bold text-slate-700 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#3b82f6] transition-all cursor-pointer"
                  >
                    <option value="">Tất cả loại bài kiểm tra</option>
                    {categories.examTypes.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Academic Year Selector */}
                <div>
                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(e.target.value)}
                    aria-label="Lọc theo niên khóa"
                    className="w-full px-3.5 py-2.5 bg-[#eff6ff] border border-[#bfdbfe] rounded-[14px] text-xs font-bold text-slate-700 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#3b82f6] transition-all cursor-pointer"
                  >
                    <option value="">Tất cả niên khóa</option>
                    {availableYears.map((yr) => (
                      <option key={yr} value={yr}>
                        Niên khóa {yr}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Status Filter Badges per CL Edu Brand Guide */}
              <div className="flex items-center gap-2 pt-2 border-t border-slate-100 flex-wrap">
                <button
                  type="button"
                  onClick={() => setSelectedTab('verified')}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-extrabold transition-all cursor-pointer ${
                    selectedTab === 'verified'
                      ? 'bg-[#059669] text-white shadow-sm'
                      : 'bg-[#d1fae5] text-[#047857] hover:bg-[#a7f3d0]'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Đề kiểm duyệt ({verifiedCount})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedTab('all')}
                  className={`px-4 py-2 rounded-full text-xs font-extrabold transition-all cursor-pointer ${
                    selectedTab === 'all'
                      ? 'bg-[#1e293b] text-white shadow-sm'
                      : 'bg-[#eff6ff] text-slate-600 hover:bg-[#dbeafe]'
                  }`}
                >
                  Tất cả đề ({accessibleQuizzes.length})
                </button>

                {isTeacherOrAdmin && (
                  <button
                    type="button"
                    onClick={() => setSelectedTab('hidden')}
                    className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-extrabold transition-all cursor-pointer ${
                      selectedTab === 'hidden'
                        ? 'bg-amber-600 text-white shadow-sm'
                        : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                    }`}
                  >
                    <span>Đề ẩn ({hiddenCount})</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setSelectedTab('hot')}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-extrabold transition-all cursor-pointer ${
                    selectedTab === 'hot'
                      ? 'bg-[#d97706] text-white shadow-sm'
                      : 'bg-[#ffedd5] text-[#b45309] hover:bg-[#fed7aa]'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5" />
                  <span>Đề nổi bật ({hotCount})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowCodeModal(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-blue-50 text-blue-700 hover:bg-blue-100 font-extrabold text-xs border border-blue-200/60 transition-all cursor-pointer active:scale-95"
                >
                  <KeyRound className="w-3.5 h-3.5 text-blue-600" />
                  <span>Vào bằng mã đề</span>
                </button>

                {/* Reset button if any filter applied */}
                {(selectedGrade || selectedSubject || selectedExamType || selectedYear || searchQuery || selectedTab !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedGrade('');
                      setSelectedSubject('');
                      setSelectedExamType('');
                      setSelectedYear('');
                      setSelectedTab('all');
                      setSearchQuery('');
                    }}
                    className="ml-auto text-xs font-bold text-[#2563eb] hover:underline cursor-pointer"
                  >
                    Xóa bộ lọc
                  </button>
                )}
              </div>
            </section>

            {/* EXAMS CARDS GRID */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredQuizzes.map((quiz) => {
                const qData = quiz.quizData || (quiz as any);
                const qCount = qData.questions?.length || quiz.questions?.length || 0;
                const displayDuration =
                  quiz.matrixDuration || qData.matrixDuration || quiz.duration || qData.duration || 45;
                const authorName = quiz.author || qData.author || '';
                const rawSchool = quiz.school || qData.school || '';
                const schoolName = !rawSchool || rawSchool === 'CL Edu' || rawSchool === 'LC Edu' ? 'LC Edu' : rawSchool;

                return (
                  <div
                    key={quiz.id}
                    className="swatch bg-white rounded-[18px] p-5 border border-[rgba(30,41,59,0.08)] shadow-sm hover:border-[#93c5fd] transition-all flex flex-col justify-between space-y-4 group"
                  >
                    {/* Header of card */}
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {/* Monospace Exam Code Tag */}
                          <span className="px-2.5 py-0.5 rounded-full bg-[#e0f2fe] text-[#0369a1] font-mono font-bold text-xs border border-[#bae6fd]">
                            {quiz.id}
                          </span>
                          {(quiz.grade || quiz.class) && (
                            <span className="px-2.5 py-0.5 rounded-full bg-[#eff6ff] text-[#1d4ed8] text-[10.5px] font-extrabold border border-[#dbeafe]">
                              {quiz.grade || quiz.class}
                            </span>
                          )}
                          {quiz.subject && (
                            <span className="px-2.5 py-0.5 rounded-full bg-[#e0e7ff] text-[#4338ca] text-[10.5px] font-extrabold border border-[#c7d2fe]">
                              {quiz.subject}
                            </span>
                          )}
                          {(quiz.year || qData.year) && (
                            <span className="px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-700 text-[10.5px] font-extrabold border border-teal-200">
                              {quiz.year || qData.year}
                            </span>
                          )}
                          {(quiz.examDisplayMode === 'file_only' || qData.examDisplayMode === 'file_only' || quiz.attachedDocument || qData.attachedDocument) && (
                            <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-extrabold border border-indigo-100">
                              Đề tệp
                            </span>
                          )}
                          {((quiz.examVariants && quiz.examVariants.length > 0) || (qData.examVariants && qData.examVariants.length > 0)) && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-extrabold border border-amber-100">
                              {(quiz.examVariants || qData.examVariants).length} mã đề
                            </span>
                          )}
                        </div>

                        {/* Status Badges */}
                        <div className="flex items-center gap-1">
                          {(quiz.isHidden || quiz.quizData?.isHidden) && (
                            <span
                              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#fef3c7] text-[#92400e] text-[10px] font-extrabold border border-[#fde68a]"
                              title="Đề thi đang tạm ẩn (chỉ bạn và quản trị viên thấy)"
                            >
                              <EyeOff className="w-3 h-3 text-[#d97706]" />
                              <span>Tạm ẩn</span>
                            </span>
                          )}
                          {quiz.isVerified && (
                            <span
                              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#d1fae5] text-[#047857] text-[10px] font-extrabold"
                              title="Đề thi đã được kiểm duyệt chuẩn GDPT 2018"
                            >
                              <ShieldCheck className="w-3 h-3 text-[#059669]" />
                              <span>Chuẩn</span>
                            </span>
                          )}
                          {quiz.isHot && (
                            <span
                              className="inline-flex items-center gap-0.5 px-2.5 py-0.5 rounded-full bg-[#ffedd5] text-[#b45309] text-[10px] font-extrabold"
                              title="Đề thi nổi bật"
                            >
                              <Flame className="w-3 h-3 text-[#d97706]" />
                              <span>Hot</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Title */}
                      <h3 className="font-extrabold text-[#1e293b] text-base leading-snug line-clamp-2 group-hover:text-[#2563eb] transition-colors">
                        {quiz.title || qData.title || 'Đề thi không có tiêu đề'}
                      </h3>

                      {quiz.description && (
                        <p className="text-xs text-[#64748b] line-clamp-2 font-medium">
                          {quiz.description}
                        </p>
                      )}

                      {/* Meta Details */}
                      <div className="flex items-center gap-3 text-xs font-bold text-slate-500 pt-1 flex-wrap">
                        <span className="flex items-center gap-1 text-slate-700">
                          <Clock className="w-3.5 h-3.5 text-[#2563eb]" />
                          <span className="font-mono">{displayDuration}</span> phút
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1 text-slate-700">
                          <Layers className="w-3.5 h-3.5 text-[#4338ca]" />
                          <span className="font-mono">{qCount}</span> câu
                        </span>
                        {authorName && (
                          <>
                            <span>•</span>
                            <span className="truncate max-w-[140px] text-slate-600 inline-flex items-center gap-1" title={`Tác giả: ${authorName}${quiz.isVerifiedTeacher || quiz.authorVerified ? ' (Giáo viên đã xác thực)' : ''}`}>
                              <span>{authorName}</span>
                              {(quiz.isVerifiedTeacher || quiz.authorVerified) && (
                                <CheckCircle2 className="w-3.5 h-3.5 fill-blue-600 text-white shrink-0 inline-block" />
                              )}
                            </span>
                          </>
                        )}
                      </div>

                      {schoolName && (
                        <div className="text-[11px] text-slate-400 font-medium pt-0.5 truncate">
                          🏫 {schoolName}
                        </div>
                      )}
                    </div>

                    {/* Footer Action */}
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                      {quiz.examType ? (
                        <span className="text-[10px] font-extrabold text-[#1e40af] bg-[#eff6ff] px-2.5 py-1 rounded-[10px] border border-[#dbeafe]">
                          {quiz.examType}
                        </span>
                      ) : (
                        <span />
                      )}

                      <div className="flex items-center gap-2 ml-auto">
                        <button
                          type="button"
                          onClick={() => setInspectQuiz(quiz)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs rounded-[14px] transition-all cursor-pointer"
                          title="Xem chi tiết đề thi và tài liệu đính kèm"
                        >
                          <Eye className="w-3.5 h-3.5 text-slate-600" />
                          <span>Chi tiết</span>
                        </button>

                        {(quiz.linkedLessonId || qData.linkedLessonId) && (
                          <a
                            href={`/learn/${encodeURIComponent(quiz.linkedLessonId || qData.linkedLessonId)}`}
                            className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#f0fdf4] hover:bg-[#dcfce7] text-[#15803d] font-extrabold text-xs rounded-[14px] border border-[#bbf7d0] transition-all cursor-pointer"
                            title={`Xem bài học lý thuyết liên kết: ${quiz.linkedLessonTitle || qData.linkedLessonTitle || quiz.linkedLessonId || qData.linkedLessonId}`}
                          >
                            <GraduationCap className="w-3.5 h-3.5 text-[#16a34a]" />
                            <span>Xem bài học</span>
                          </a>
                        )}

                        <a
                          href={`/exam/?id=${encodeURIComponent(quiz.id)}`}
                          className="inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-[#2563eb] to-[#3b82f6] hover:from-[#1d4ed8] hover:to-[#2563eb] text-white font-extrabold text-xs rounded-[14px] shadow-sm shadow-blue-500/25 transition-all cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Làm bài thi</span>
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Empty State */}
            {filteredQuizzes.length === 0 && (
              <div className="p-16 text-center bg-white rounded-[20px] border border-[rgba(30,41,59,0.08)] text-slate-400 space-y-3 shadow-sm">
                <div className="w-14 h-14 rounded-2xl bg-[#eff6ff] border border-[#bfdbfe] flex items-center justify-center text-[#2563eb] mx-auto">
                  <BookOpen className="w-7 h-7" />
                </div>
                <h4 className="font-black text-base text-[#1e293b]">Chưa tìm thấy đề thi phù hợp</h4>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Vui lòng thử chọn khối lớp khác, loại bài kiểm tra khác hoặc xóa bộ lọc tìm kiếm hiện tại.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedGrade('');
                    setSelectedSubject('');
                    setSelectedExamType('');
                    setSelectedYear('');
                    setSelectedTab('all');
                    setSearchQuery('');
                  }}
                  className="px-4 py-2 rounded-[12px] bg-[#2563eb] text-white font-bold text-xs shadow-sm cursor-pointer"
                >
                  Xem tất cả đề thi
                </button>
              </div>
            )}
          </div>
        </div>

      {/* QUICK EXAM CODE MODAL */}
      {showCodeModal && (
        <div className="fixed inset-0 z-[100010] bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-[24px] shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-[14px] bg-[#eff6ff] text-[#2563eb] flex items-center justify-center border border-[#bfdbfe]">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-[#1e293b]">Vào thi bằng mã đề</h3>
                  <p className="text-xs text-slate-500 font-medium">Nhập mã đề hoặc mã phòng thi được cung cấp</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowCodeModal(false);
                  setQuickCodeError('');
                }}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center font-bold text-xs transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleQuickCodeSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Mã đề thi</label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={quickExamCode}
                    onChange={(e) => {
                      setQuickExamCode(e.target.value);
                      if (quickCodeError) setQuickCodeError('');
                    }}
                    placeholder="VD: toan-10-gk1, vatly-11-tx1..."
                    autoFocus
                    className="w-full pl-10 pr-4 py-2.5 bg-[#eff6ff] border border-[#bfdbfe] rounded-[14px] text-xs font-bold text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#3b82f6]"
                  />
                </div>
                {quickCodeError && (
                  <p className="text-xs font-bold text-rose-600 mt-1">{quickCodeError}</p>
                )}
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2.5 px-4 bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-extrabold text-xs rounded-[14px] shadow-sm transition-all cursor-pointer"
                >
                  Vào làm bài ngay
                </button>
                <button
                  type="button"
                  onClick={() => setShowCodeModal(false)}
                  className="py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-[14px] transition-all cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* INSPECTION / DETAIL MODAL */}
      <ExamInspectionModal
        isOpen={Boolean(inspectQuiz)}
        onClose={() => setInspectQuiz(null)}
        quiz={inspectQuiz}
        isAdmin={false}
      />
    </div>
  );
};