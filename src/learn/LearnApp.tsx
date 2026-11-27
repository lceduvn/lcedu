import React, { useState, useEffect, useMemo } from 'react';
import type { LearnLesson } from './types';
import { fetchLearnLessons } from './services/learnService';
import { isTeacherOrAbove, getCurrentUserStored } from '../utils/roleHierarchy';
import {
  BookOpen,
  Search,
  Filter,
  Sparkles,
  ArrowRight,
  GraduationCap,
  Layers,
  PlusCircle,
  Clock,
  User,
  CheckCircle2,
  FileText,
  KeyRound,
  Play,
  X,
} from 'lucide-react';

interface LearnAppProps {
  currentPath?: string;
}

const SUBJECT_LIST = [
  'Tất cả môn',
  'Toán học',
  'Vật lý',
  'Hóa học',
  'Sinh học',
  'Ngữ văn',
  'Lịch sử',
  'Địa lí',
  'Tin học',
  'Tiếng Anh',
];

const GRADE_LIST = ['Tất cả khối', '10', '11', '12', 'ĐH'];

export const LearnApp: React.FC<LearnAppProps> = () => {
  const [lessons, setLessons] = useState<LearnLesson[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedSubject, setSelectedSubject] = useState<string>('Tất cả môn');
  const [selectedGrade, setSelectedGrade] = useState<string>('Tất cả khối');
  const [selectedSchoolYear, setSelectedSchoolYear] = useState<string>('Tất cả niên khóa');
  
  // Quick Code input state
  const [quickLessonCode, setQuickLessonCode] = useState<string>('');
  const [quickCodeError, setQuickCodeError] = useState<string>('');
  const [showCodeModal, setShowCodeModal] = useState<boolean>(false);

  // Xác định cấp bậc người dùng: Nút giáo viên CHỈ HIỆN nếu cấp bậc >= giáo viên
  const [userProfile, setUserProfile] = useState(() => getCurrentUserStored());

  // Trích xuất danh sách niên khóa hiện có
  const availableSchoolYears = useMemo(() => {
    const set = new Set<string>();
    lessons.forEach((l) => {
      if (l.schoolYear && l.schoolYear.trim()) {
        set.add(l.schoolYear.trim());
      }
    });
    return Array.from(set).sort().reverse();
  }, [lessons]);

  useEffect(() => {
    let isMounted = true;
    fetchLearnLessons().then((data) => {
      if (isMounted) {
        setLessons(data);
        setLoading(false);
      }
    });

    const handleAuthChange = () => {
      setUserProfile(getCurrentUserStored());
    };
    const handleOpenCodeModal = () => {
      setShowCodeModal(true);
    };

    window.addEventListener('storage', handleAuthChange);
    window.addEventListener('nd-auth-state-changed', handleAuthChange);
    window.addEventListener('cl-learn-open-code', handleOpenCodeModal);
    return () => {
      isMounted = false;
      window.removeEventListener('storage', handleAuthChange);
      window.removeEventListener('nd-auth-state-changed', handleAuthChange);
      window.removeEventListener('cl-learn-open-code', handleOpenCodeModal);
    };
  }, []);

  const canAccessTeacherTools = isTeacherOrAbove(userProfile);

  const filteredLessons = lessons.filter((lesson) => {
    // Ẩn tài liệu khỏi cổng công khai /learn nếu đã bị giáo viên/quản trị viên ẩn (tương tự /exam)
    if (lesson.isHidden) return false;
    if (selectedSubject !== 'Tất cả môn' && lesson.subject !== selectedSubject) return false;
    if (selectedGrade !== 'Tất cả khối' && lesson.grade !== selectedGrade) return false;
    if (selectedSchoolYear !== 'Tất cả niên khóa' && lesson.schoolYear !== selectedSchoolYear) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = lesson.title.toLowerCase().includes(q);
      const matchDesc = (lesson.description || '').toLowerCase().includes(q);
      const matchAuthor = (lesson.authorName || '').toLowerCase().includes(q);
      const matchYear = (lesson.schoolYear || '').toLowerCase().includes(q);
      return matchTitle || matchDesc || matchAuthor || matchYear;
    }
    return true;
  });

  const handleOpenLesson = (id: string) => {
    const targetUrl = `/learn/${encodeURIComponent(id)}`;
    if (typeof window !== 'undefined' && (window as any).navigateTo) {
      (window as any).navigateTo(targetUrl);
    } else if (typeof window !== 'undefined' && (window as any).navigateToPath) {
      (window as any).navigateToPath(targetUrl);
    } else {
      window.location.href = targetUrl;
    }
  };

  const handleQuickCodeSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = quickLessonCode.trim();
    if (!trimmed) {
      setQuickCodeError('Vui lòng nhập mã bài học.');
      return;
    }

    let cleanCode = trimmed;
    try {
      if (cleanCode.includes('?id=')) {
        cleanCode = cleanCode.split('?id=')[1].split('&')[0];
      } else if (cleanCode.includes('?lessonId=')) {
        cleanCode = cleanCode.split('?lessonId=')[1].split('&')[0];
      } else if (cleanCode.includes('/learn/')) {
        cleanCode = cleanCode.split('/learn/')[1].split('?')[0].split('#')[0];
      }
      cleanCode = decodeURIComponent(cleanCode).trim();
    } catch (_) {}

    if (!cleanCode) {
      setQuickCodeError('Mã bài học không hợp lệ.');
      return;
    }

    handleOpenLesson(cleanCode);
  };

  const handleGoToTeacherStudio = () => {
    if (typeof window !== 'undefined' && (window as any).navigateToPath) {
      (window as any).navigateToPath('/teacher/learn');
    } else {
      window.location.href = '/teacher/learn';
    }
  };

  return (
    <div className="min-h-screen bg-transparent text-[#1e293b] font-['Nunito',sans-serif] pb-24 selection:bg-[#dbeafe] selection:text-[#1d4ed8]">
      {/* Main Container */}
      <div className="max-w-[1120px] mx-auto px-4 sm:px-6 pt-6 space-y-6">
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* HERO BANNER - Phong cách chuẩn đồng bộ với /exam (EduPortal) */}
          <section
            className="reveal relative overflow-hidden rounded-[20px] p-8 sm:p-10 text-white shadow-lg shadow-blue-600/15"
            style={{ background: 'linear-gradient(135deg, #1d4ed8 0%, #3b82f6 55%, #93c5fd 130%)' }}
          >
            {/* Background Glass Highlights */}
            <div className="absolute right-[-50px] top-[-50px] w-[240px] h-[240px] rounded-full bg-white/10 pointer-events-none" />
            <div className="absolute right-[60px] bottom-[-70px] w-[180px] h-[180px] rounded-full bg-[#e0f2fe]/30 pointer-events-none" />

            <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 mb-4">
              <div className="flex items-center gap-4 sm:gap-5">
                {/* Brand Logo Box */}
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-[18px] bg-white/20 border-2 border-white/60 flex items-center justify-center shrink-0 shadow-inner p-2 backdrop-blur-xs">
                  <img src="/assets/images/logo.svg" alt="LC Edu" className="w-full h-full object-contain drop-shadow" />
                </div>
                <div>
                  <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-none text-white">
                    LC <span className="text-[#bae6fd]">Learn</span>
                  </h1>
                  <p className="text-xs sm:text-sm font-semibold text-white/90 mt-1.5">
                    Kho Tri Thức &amp; Bài Giảng Đa Phương Tiện Chuẩn GDPT 2018
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setShowCodeModal(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[14px] bg-white text-[#1d4ed8] hover:bg-[#eff6ff] font-extrabold text-xs sm:text-sm shadow-md shadow-blue-950/15 transition-all cursor-pointer active:scale-95"
                >
                  <KeyRound className="w-4 h-4 text-blue-600" />
                  <span>Vào bằng mã bài học</span>
                </button>

                {/* Nút Cổng Giáo Viên: CHỈ HIỆN VỚI NGƯỜI CÓ CẤP BẰNG HOẶC CAO HƠN GIÁO VIÊN */}
                {canAccessTeacherTools && (
                  <button
                    type="button"
                    onClick={handleGoToTeacherStudio}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[14px] bg-white/20 hover:bg-white/30 text-white font-extrabold text-xs sm:text-sm border border-white/30 backdrop-blur-xs shadow-md shadow-blue-950/15 transition-all cursor-pointer active:scale-95"
                  >
                    <PlusCircle className="w-4 h-4 text-white" />
                    <span>Cổng Biên Soạn Giáo Viên</span>
                  </button>
                )}
              </div>
            </div>

            {/* Tagline */}
            <div className="relative z-10 max-w-2xl mb-6">
              <p className="text-xs sm:text-sm leading-relaxed text-white/95 font-medium">
                Tài liệu học tập toàn diện với văn bản phong phú, minh họa trực quan, công thức Toán - Lý - Hóa LaTeX và sơ đồ tương tác.
              </p>
            </div>

            {/* QUICK LESSON CODE INPUT EMBEDDED IN HERO */}
            <div className="relative z-10 bg-white/15 backdrop-blur-md p-4 sm:p-5 rounded-[18px] border border-white/30 max-w-2xl shadow-md">
              <div className="flex items-center gap-2 mb-2 text-xs font-black uppercase tracking-wider text-white">
                <KeyRound className="w-4 h-4 text-amber-300" />
                <span>Vào học nhanh bằng mã bài học</span>
              </div>

              <form onSubmit={handleQuickCodeSubmit} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="relative flex-1">
                  <KeyRound className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={quickLessonCode}
                    onChange={(e) => {
                      setQuickLessonCode(e.target.value);
                      if (quickCodeError) setQuickCodeError('');
                    }}
                    placeholder="Nhập mã bài học (VD: menh-de-toan-10, quang-hoc-11...)"
                    className="w-full pl-10 pr-4 py-3 bg-white text-[#1e293b] rounded-[14px] text-xs sm:text-sm font-bold placeholder-slate-400 border border-transparent focus:outline-none focus:ring-2 focus:ring-[#3b82f6] shadow-sm"
                  />
                </div>

                <button
                  type="submit"
                  className="px-6 py-3 bg-white hover:bg-[#eff6ff] text-[#1d4ed8] font-extrabold text-xs sm:text-sm rounded-[14px] shadow-md shadow-blue-900/20 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer shrink-0"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Vào học ngay</span>
                </button>
              </form>

              {quickCodeError && (
                <p className="text-xs font-black text-rose-200 mt-2 bg-rose-900/40 px-3 py-1 rounded-lg inline-block">
                  {quickCodeError}
                </p>
              )}
            </div>
          </section>

          {/* SEARCH & FILTERS BAR - Đồng bộ tinh gọn như /exam */}
          <section className="bg-white rounded-[20px] p-5 md:p-6 shadow-sm border border-[rgba(30,41,59,0.08)] space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* Search Input */}
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm tên bài học, chủ đề, giáo viên..."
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

              {/* Lọc Khối Lớp */}
              <div>
                <select
                  value={selectedGrade}
                  onChange={(e) => setSelectedGrade(e.target.value)}
                  aria-label="Lọc theo khối lớp"
                  className="w-full px-3.5 py-2.5 bg-[#eff6ff] border border-[#bfdbfe] rounded-[14px] text-xs font-bold text-slate-700 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#3b82f6] transition-all cursor-pointer"
                >
                  {GRADE_LIST.map((gr) => (
                    <option key={gr} value={gr}>
                      {gr === 'Tất cả khối' ? 'Tất cả khối lớp' : `Khối ${gr}`}
                    </option>
                  ))}
                </select>
              </div>

              {/* Lọc Môn Học */}
              <div>
                <select
                  value={selectedSubject}
                  onChange={(e) => setSelectedSubject(e.target.value)}
                  aria-label="Lọc theo môn học"
                  className="w-full px-3.5 py-2.5 bg-[#eff6ff] border border-[#bfdbfe] rounded-[14px] text-xs font-bold text-slate-700 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#3b82f6] transition-all cursor-pointer"
                >
                  {SUBJECT_LIST.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub === 'Tất cả môn' ? 'Tất cả môn học' : sub}
                    </option>
                  ))}
                </select>
              </div>

              {/* Lọc Niên Khóa */}
              <div>
                <select
                  value={selectedSchoolYear}
                  onChange={(e) => setSelectedSchoolYear(e.target.value)}
                  aria-label="Lọc theo niên khóa"
                  className="w-full px-3.5 py-2.5 bg-[#eff6ff] border border-[#bfdbfe] rounded-[14px] text-xs font-bold text-slate-700 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#3b82f6] transition-all cursor-pointer"
                >
                  <option value="Tất cả niên khóa">Tất cả niên khóa</option>
                  {availableSchoolYears.map((yr) => (
                    <option key={yr} value={yr}>
                      Niên khóa {yr}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* MAIN LESSONS CATALOG */}
          <div className="space-y-4">
            <div className="flex items-center justify-between px-1">
              <span className="text-sm font-black text-[#1e293b] flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#2563eb]" />
                <span>Danh sách bài học ({filteredLessons.length})</span>
              </span>

              <button
                type="button"
                onClick={() => setShowCodeModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-blue-50 text-blue-700 hover:bg-blue-100 font-extrabold text-xs border border-blue-200/60 transition-all cursor-pointer active:scale-95"
              >
                <KeyRound className="w-3.5 h-3.5 text-blue-600" />
                <span>Vào bằng mã bài học</span>
              </button>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div key={i} className="bg-white rounded-[20px] p-5 border border-slate-200/80 shadow-xs animate-pulse space-y-3">
                    <div className="h-4 bg-slate-200 rounded w-1/3" />
                    <div className="h-5 bg-slate-200 rounded w-4/5" />
                    <div className="h-3 bg-slate-100 rounded w-full" />
                    <div className="h-8 bg-slate-100 rounded-xl" />
                  </div>
                ))}
              </div>
            ) : filteredLessons.length === 0 ? (
              <div className="p-16 text-center bg-white rounded-[20px] border border-[rgba(30,41,59,0.08)] text-slate-400 space-y-3 shadow-sm">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-blue-50 text-blue-500 flex items-center justify-center">
                  <BookOpen className="w-7 h-7" />
                </div>
                <h4 className="text-base font-extrabold text-slate-700">Chưa tìm thấy bài học phù hợp</h4>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  Vui lòng thử tìm kiếm với từ khóa khác hoặc xóa bộ lọc để xem toàn bộ danh mục bài học.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredLessons.map((lesson) => (
                  <div
                    key={lesson.id}
                    onClick={() => handleOpenLesson(lesson.id)}
                    className="bg-white rounded-[20px] p-5 border border-[rgba(30,41,59,0.08)] hover:border-[#3b82f6] shadow-[0_2px_8px_rgba(30,58,138,0.04)] hover:shadow-[0_8px_24px_rgba(59,130,246,0.12)] transition-all group flex flex-col justify-between cursor-pointer"
                  >
                    <div className="space-y-3">
                      {/* Badges Header */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-[8px] bg-blue-50 text-blue-700 border border-blue-200/60">
                            {lesson.subject}
                          </span>
                          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-[8px] bg-slate-100 text-slate-600">
                            Lớp {lesson.grade}
                          </span>
                          {lesson.schoolYear && (
                            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-[8px] bg-teal-50 text-teal-700 border border-teal-200/60">
                              {lesson.schoolYear}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Title */}
                      <h3 className="font-extrabold text-[#1e293b] text-base leading-snug line-clamp-2 group-hover:text-[#2563eb] transition-colors">
                        {lesson.title}
                      </h3>

                      {/* Description */}
                      <p className="text-xs text-[#64748b] line-clamp-2 font-medium">
                        {lesson.description || 'Bài học lý thuyết chuyên đề cùng sơ đồ và các ví dụ minh họa trực quan.'}
                      </p>

                      {/* Author Info */}
                      <div className="flex items-center gap-2 text-xs font-bold text-slate-500 pt-1">
                        <span className="truncate max-w-[180px] text-slate-600 inline-flex items-center gap-1">
                          <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{lesson.authorName || 'Giáo viên'}</span>
                        </span>
                      </div>
                    </div>

                    {/* Footer Action */}
                    <div className="pt-3 mt-4 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-400">
                        {lesson.createdAt ? new Date(lesson.createdAt).toLocaleDateString('vi-VN') : 'Mới cập nhật'}
                      </span>

                      <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-gradient-to-r from-[#2563eb] to-[#3b82f6] group-hover:from-[#1d4ed8] group-hover:to-[#2563eb] text-white font-extrabold text-xs rounded-[12px] shadow-sm shadow-blue-500/25 transition-all ml-auto">
                        <span>Học ngay</span>
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* QUICK LESSON CODE MODAL */}
      {showCodeModal && (
        <div className="fixed inset-0 z-[100010] bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-[24px] shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-[14px] bg-[#eff6ff] text-[#2563eb] flex items-center justify-center border border-[#bfdbfe]">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-[#1e293b]">Vào bài học bằng mã</h3>
                  <p className="text-xs text-slate-500 font-medium">Nhập mã bài học hoặc dán liên kết tài liệu được chia sẻ</p>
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
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Mã bài học / Tài liệu</label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={quickLessonCode}
                    onChange={(e) => {
                      setQuickLessonCode(e.target.value);
                      if (quickCodeError) setQuickCodeError('');
                    }}
                    placeholder="VD: menh-de-toan-10, quang-hoc-11..."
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
                  Mở bài học ngay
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
    </div>
  );
};
