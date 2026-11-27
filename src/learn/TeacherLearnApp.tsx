import React, { useState, useEffect, useMemo } from 'react';
import type { LearnLesson } from './types';
import {
  fetchLearnLessons,
  deleteLearnLesson,
  toggleLessonVerified,
  toggleLessonHot,
  toggleLessonHidden,
} from './services/learnService';
import {
  BookOpen,
  Plus,
  Edit,
  FileText,
  Sparkles,
  Eye,
  EyeOff,
  Trash2,
  Clock,
  Layers,
  Wand2,
  Search,
  Filter,
  ShieldCheck,
  CheckCircle2,
  Flame,
  LayoutGrid,
  Table as TableIcon,
  Link as LinkIcon,
  ExternalLink,
  Award,
  Users,
} from 'lucide-react';
import { getCurrentUserStored, isAdminOrAbove } from '../utils/roleHierarchy';
import { LearnInspectionModal } from './components/LearnInspectionModal';
import { HideLessonModal } from './components/HideLessonModal';

export const TeacherLearnApp: React.FC = () => {
  const [currentUser] = useState(() => getCurrentUserStored());
  const [lessons, setLessons] = useState<LearnLesson[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Filters & State
  const [selectedSubject, setSelectedSubject] = useState<string>('');
  const [selectedGrade, setSelectedGrade] = useState<string>('');
  const [selectedYear, setSelectedYear] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<'all' | 'verified' | 'hot' | 'mine' | 'hidden'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');

  // Modals
  const [inspectingLesson, setInspectingLesson] = useState<LearnLesson | null>(null);
  const [hidingLesson, setHidingLesson] = useState<LearnLesson | null>(null);
  const [toastMessage, setToastMessage] = useState<string>('');

  const isAdmin = isAdminOrAbove(currentUser);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3000);
  };

  const loadData = () => {
    setLoading(true);
    fetchLearnLessons()
      .then((data) => {
        setLessons(data);
        setLoading(false);
      })
      .catch((err) => {
        console.warn('Lỗi tải bài học:', err);
        setLoading(false);
      });
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateNew = () => {
    const target = '/teacher/learn/editor';
    if (typeof window !== 'undefined' && (window as any).navigateToPath) {
      (window as any).navigateToPath(target);
    } else {
      window.location.href = target;
    }
  };

  const handleEditLesson = (id: string) => {
    const target = `/teacher/learn/editor?id=${id}`;
    if (typeof window !== 'undefined' && (window as any).navigateToPath) {
      (window as any).navigateToPath(target);
    } else {
      window.location.href = target;
    }
  };

  const handleCopyLink = (id: string) => {
    const url = `${window.location.origin}/learn/${encodeURIComponent(id)}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(() => {
        showToast('Đã sao chép liên kết bài học vào bộ nhớ tạm.');
      });
    } else {
      window.prompt('Sao chép liên kết bài học:', url);
    }
  };

  // Hành động Xóa bài học
  const handleDeleteLesson = async (id: string, title: string) => {
    if (!window.confirm(`Bạn có chắc chắn muốn xóa vĩnh viễn bài học "${title}"?`)) {
      return;
    }

    try {
      showToast('Đang xóa bài học...');
      await deleteLearnLesson(id);
      showToast(`Đã xóa bài học "${title}" thành công.`);
      setLessons((prev) => prev.filter((l) => l.id !== id));
      if (inspectingLesson?.id === id) {
        setInspectingLesson(null);
      }
    } catch (err: any) {
      showToast('Lỗi khi xóa bài học: ' + (err?.message || err));
    }
  };

  // Bật / tắt duyệt chuẩn
  const handleToggleVerified = async (lesson: LearnLesson) => {
    try {
      const adminNdid = currentUser?.ndid || currentUser?.lcid || 'Admin';
      const newVal = await toggleLessonVerified(lesson.id, Boolean(lesson.isVerified), adminNdid);
      showToast(newVal ? 'Đã duyệt chuẩn bài học thành công!' : 'Đã hủy nhãn duyệt chuẩn.');
      setLessons((prev) =>
        prev.map((l) => (l.id === lesson.id ? { ...l, isVerified: newVal } : l))
      );
      if (inspectingLesson?.id === lesson.id) {
        setInspectingLesson({ ...inspectingLesson, isVerified: newVal });
      }
    } catch (err: any) {
      showToast('Lỗi cập nhật duyệt bài học: ' + (err?.message || err));
    }
  };

  // Bật / tắt Hot
  const handleToggleHot = async (lesson: LearnLesson) => {
    try {
      const newVal = await toggleLessonHot(lesson.id, Boolean(lesson.isHot));
      showToast(newVal ? 'Đã gắn nhãn Nổi bật cho bài học!' : 'Đã bỏ thẻ Nổi bật.');
      setLessons((prev) =>
        prev.map((l) => (l.id === lesson.id ? { ...l, isHot: newVal } : l))
      );
      if (inspectingLesson?.id === lesson.id) {
        setInspectingLesson({ ...inspectingLesson, isHot: newVal });
      }
    } catch (err: any) {
      showToast('Lỗi cập nhật thẻ nổi bật: ' + (err?.message || err));
    }
  };

  // Xác nhận ẩn / hiện bài học
  const handleConfirmHide = async (lessonId: string, shouldHide: boolean) => {
    try {
      await toggleLessonHidden(lessonId, shouldHide);
      showToast(shouldHide ? 'Đã tạm thời ẩn bài học.' : 'Đã công khai hiển thị lại bài học.');
      setLessons((prev) =>
        prev.map((l) => (l.id === lessonId ? { ...l, isHidden: shouldHide } : l))
      );
    } catch (err: any) {
      showToast('Lỗi cập nhật trạng thái ẩn: ' + (err?.message || err));
    }
  };

  // Kiểm tra quyền chỉnh sửa / xóa bài học
  const canUserManageLesson = (lesson: LearnLesson): boolean => {
    if (!currentUser) return false;
    if (isAdmin) return true;
    const cid = currentUser.codeId || currentUser.uid;
    if (lesson.authorCodeId && cid && lesson.authorCodeId === cid) return true;
    if (lesson.authorLcid && currentUser.lcid && lesson.authorLcid.toLowerCase() === currentUser.lcid.toLowerCase()) return true;
    return false;
  };

  // Lọc danh sách bài học
  const subjects = useMemo(() => {
    const set = new Set<string>();
    lessons.forEach((l) => {
      if (l.subject) set.add(l.subject);
    });
    return Array.from(set).sort();
  }, [lessons]);

  const grades = useMemo(() => {
    const set = new Set<string>();
    lessons.forEach((l) => {
      if (l.grade) set.add(l.grade);
    });
    return Array.from(set).sort();
  }, [lessons]);

  const schoolYears = useMemo(() => {
    const set = new Set<string>();
    lessons.forEach((l) => {
      if (l.schoolYear && l.schoolYear.trim()) set.add(l.schoolYear.trim());
    });
    return Array.from(set).sort().reverse();
  }, [lessons]);

  const filteredLessons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const userCid = currentUser?.codeId || currentUser?.uid;
    const userLcid = currentUser?.lcid ? currentUser.lcid.toLowerCase() : '';

    return lessons.filter((l) => {
      if (selectedSubject && l.subject !== selectedSubject) return false;
      if (selectedGrade && l.grade !== selectedGrade) return false;
      if (selectedYear && l.schoolYear !== selectedYear) return false;

      if (selectedStatus === 'verified' && !l.isVerified) return false;
      if (selectedStatus === 'hot' && !l.isHot) return false;
      if (selectedStatus === 'hidden' && !l.isHidden) return false;
      if (selectedStatus === 'mine') {
        const isMine =
          (l.authorCodeId && userCid && l.authorCodeId === userCid) ||
          (l.authorLcid && userLcid && l.authorLcid.toLowerCase() === userLcid);
        if (!isMine) return false;
      }

      if (q) {
        const matchTitle = (l.title || '').toLowerCase().includes(q);
        const matchDesc = (l.description || '').toLowerCase().includes(q);
        const matchAuthor = (l.authorName || '').toLowerCase().includes(q);
        const matchId = (l.id || '').toLowerCase().includes(q);
        const matchYear = (l.schoolYear || '').toLowerCase().includes(q);
        if (!matchTitle && !matchDesc && !matchAuthor && !matchId && !matchYear) return false;
      }

      return true;
    });
  }, [lessons, selectedSubject, selectedGrade, selectedYear, selectedStatus, searchQuery, currentUser]);

  return (
    <div className="h-full w-full bg-transparent font-sans flex flex-col overflow-hidden min-h-0">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 bg-slate-900 text-white text-xs font-extrabold px-4 py-2.5 rounded-xl shadow-2xl animate-in fade-in slide-in-from-top-2">
          {toastMessage}
        </div>
      )}

      {/* Top Header */}
      <div className="shrink-0 bg-white border-b border-slate-200 py-5 px-4 sm:px-8">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200/60 mb-2">
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
              <span>Studio Bài Giảng &amp; Tài Liệu Số</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Quản Lý Bài Giảng Giáo Viên
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 max-w-xl">
              Biên soạn bài giảng trực quan dạng Docx, vẽ đồ thị LaTeX, kiểm duyệt toàn diện, gắn liên kết bài tập /exam và quản lý kho học liệu số tương tự Cổng Khảo thí.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleCreateNew}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm rounded-xl shadow-sm transition-all cursor-pointer active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>Tạo Bài Học Mới</span>
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 min-h-0 w-full overflow-y-auto px-4 sm:px-8 py-6">
        <div className="max-w-6xl mx-auto space-y-6 pb-20">
          {/* Quick AI Action Card */}
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-2xl p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center shrink-0">
              <Wand2 className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h2 className="text-base font-bold">Chuyển Đổi Giáo Án Bằng Trí Tuệ Nhân Tạo (AI)</h2>
              <p className="text-xs text-blue-100 mt-1 max-w-xl leading-relaxed">
                Tải lên tệp Word (.docx) hoặc PDF bài giảng có sẵn. AI sẽ tự động phân tích cấu trúc, chuyển công thức sang chuẩn KaTeX và tạo bài tập củng cố liên kết sang /exam.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCreateNew}
            className="shrink-0 px-4 py-2 bg-white text-blue-700 font-bold text-xs rounded-xl shadow-xs hover:bg-blue-50 transition-all cursor-pointer"
          >
            Nhập Tệp &amp; Chuyển Đổi Ngay
          </button>
        </div>

        {/* Thanh tìm kiếm & Bộ lọc hiện đại chuẩn /teacher/exam */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm theo tiêu đề bài học, tác giả, mô tả hoặc mã ID..."
                className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 cursor-pointer"
              >
                <option value="">Tất cả môn học</option>
                {subjects.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>

              <select
                value={selectedGrade}
                onChange={(e) => setSelectedGrade(e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 cursor-pointer"
              >
                <option value="">Tất cả khối lớp</option>
                {grades.map((g) => (
                  <option key={g} value={g}>Khối {g}</option>
                ))}
              </select>

              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 cursor-pointer"
              >
                <option value="">Tất cả niên khóa</option>
                {schoolYears.map((yr) => (
                  <option key={yr} value={yr}>Niên khóa {yr}</option>
                ))}
              </select>

              {/* View mode toggle */}
              <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/70">
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                    viewMode === 'table' ? 'bg-white text-blue-600 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                  title="Chế độ bảng dữ liệu"
                >
                  <TableIcon className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                    viewMode === 'grid' ? 'bg-white text-blue-600 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                  title="Chế độ thẻ lưới"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Quick status tabs */}
          <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setSelectedStatus('all')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                selectedStatus === 'all' ? 'bg-slate-900 text-white shadow-2xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Tất cả ({lessons.length})
            </button>

            <button
              type="button"
              onClick={() => setSelectedStatus('verified')}
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                selectedStatus === 'verified' ? 'bg-blue-600 text-white shadow-2xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Đã kiểm duyệt ({lessons.filter((l) => l.isVerified).length})</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedStatus('hot')}
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                selectedStatus === 'hot' ? 'bg-amber-600 text-white shadow-2xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>Nổi bật ({lessons.filter((l) => l.isHot).length})</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedStatus('mine')}
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                selectedStatus === 'mine' ? 'bg-indigo-600 text-white shadow-2xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Bài của tôi</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedStatus('hidden')}
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                selectedStatus === 'hidden' ? 'bg-slate-700 text-white shadow-2xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span>Đang ẩn ({lessons.filter((l) => l.isHidden).length})</span>
            </button>
          </div>
        </div>

        {/* BẢNG HIỂN THỊ DỮ LIỆU (Table View) */}
        {viewMode === 'table' && (
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto w-full">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/90 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4 w-28">Mã bài</th>
                    <th className="py-3 px-4 min-w-[260px]">Tên bài giảng</th>
                    <th className="py-3 px-3 w-36">Môn &amp; Lớp</th>
                    <th className="py-3 px-3 w-32">Nội dung</th>
                    <th className="py-3 px-4 min-w-[150px]">Tác giả</th>
                    <th className="py-3 px-3 w-36">Trạng thái</th>
                    <th className="py-3 px-4 w-44 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredLessons.map((lesson) => {
                    const canManage = canUserManageLesson(lesson);
                    const blocksCount = lesson.blocks?.length || 0;
                    const examsCount = lesson.attachedExams?.length || 0;

                    return (
                      <tr key={lesson.id} className="hover:bg-slate-50/70 transition-colors group">
                        {/* ID */}
                        <td className="py-3 px-4 align-top">
                          <span className="font-mono font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded text-[11px] border border-slate-200 inline-block">
                            {lesson.id}
                          </span>
                        </td>

                        {/* Title */}
                        <td className="py-3 px-4 align-top">
                          <div className="space-y-0.5">
                            <h4
                              onClick={() => handleEditLesson(lesson.id)}
                              className="font-bold text-slate-900 hover:text-blue-600 cursor-pointer line-clamp-2 transition-colors leading-snug"
                              title={lesson.title}
                            >
                              {lesson.title}
                            </h4>
                            {lesson.description && (
                              <p className="text-[11px] text-slate-400 line-clamp-1">
                                {lesson.description}
                              </p>
                            )}
                          </div>
                        </td>

                        {/* Môn & Lớp */}
                        <td className="py-3 px-3 align-top">
                          <div className="flex flex-col gap-1 items-start">
                            {lesson.subject && (
                              <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200/60 text-[10px] font-bold">
                                {lesson.subject}
                              </span>
                            )}
                            {lesson.grade && (
                              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">
                                Khối {lesson.grade}
                              </span>
                            )}
                            {lesson.schoolYear && (
                              <span className="px-2 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200/60 text-[10px] font-bold">
                                {lesson.schoolYear}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Blocks & Bài tập kèm */}
                        <td className="py-3 px-3 align-top text-slate-600 font-medium">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1 font-semibold text-slate-800">
                              <Layers className="w-3 h-3 text-slate-400" />
                              <span>{blocksCount} mục</span>
                            </div>
                            {examsCount > 0 && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-200/60">
                                <Award className="w-3 h-3" />
                                <span>{examsCount} đề thi</span>
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Tác giả */}
                        <td className="py-3 px-4 align-top text-slate-600">
                          <p className="font-semibold text-slate-800 truncate max-w-[140px]" title={lesson.authorName}>
                            {lesson.authorName || '—'}
                          </p>
                          <p className="text-[10px] font-mono text-slate-400 truncate max-w-[140px]">
                            {lesson.authorLcid || ''}
                          </p>
                        </td>

                        {/* Trạng thái */}
                        <td className="py-3 px-3 align-top">
                          <div className="flex items-center gap-1 flex-wrap">
                            {lesson.isHidden ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
                                <EyeOff className="w-3 h-3 text-amber-600" />
                                <span>Đang ẩn</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                <span>Công khai</span>
                              </span>
                            )}

                            {lesson.isVerified && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold">
                                <ShieldCheck className="w-3 h-3 text-blue-600" />
                                <span>Chuẩn</span>
                              </span>
                            )}

                            {lesson.isHot && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold">
                                <Flame className="w-3 h-3 text-amber-500" />
                                <span>Hot</span>
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Thao tác */}
                        <td className="py-3 px-4 align-top text-right">
                          <div className="flex items-center justify-end gap-1">
                            {/* Xem duyệt */}
                            <button
                              type="button"
                              onClick={() => setInspectingLesson(lesson)}
                              className="p-1.5 text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition cursor-pointer"
                              title="Xem duyệt chi tiết toàn bộ bài học"
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                            </button>

                            {/* Sửa bài */}
                            <button
                              type="button"
                              onClick={() => handleEditLesson(lesson.id)}
                              disabled={!canManage}
                              className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition cursor-pointer disabled:opacity-30"
                              title="Chỉnh sửa bài học"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>

                            {/* Ẩn / Hiện */}
                            {canManage && (
                              <button
                                type="button"
                                onClick={() => setHidingLesson(lesson)}
                                className={`p-1.5 rounded-lg transition cursor-pointer ${
                                  lesson.isHidden
                                    ? 'text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200'
                                    : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
                                }`}
                                title={lesson.isHidden ? 'Chỉnh sửa cài đặt tạm ẩn bài học' : 'Tạm thời ẩn bài học'}
                              >
                                {lesson.isHidden ? <EyeOff className="w-3.5 h-3.5 text-amber-600" /> : <Eye className="w-3.5 h-3.5" />}
                              </button>
                            )}

                            {/* Copy link */}
                            <button
                              type="button"
                              onClick={() => handleCopyLink(lesson.id)}
                              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition cursor-pointer"
                              title="Sao chép link bài học"
                            >
                              <LinkIcon className="w-3.5 h-3.5" />
                            </button>

                            {/* Giao diện người học */}
                            <a
                              href={`/learn/${encodeURIComponent(lesson.id)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition"
                              title="Mở giao diện người học"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>

                            {/* Nút Xóa bài học */}
                            {canManage && (
                              <button
                                type="button"
                                onClick={() => handleDeleteLesson(lesson.id, lesson.title)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                                title="Xóa vĩnh viễn bài học"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* DẠNG THẺ LƯỚI (Grid View) */}
        {viewMode === 'grid' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredLessons.map((lesson) => {
              const canManage = canUserManageLesson(lesson);
              const blocksCount = lesson.blocks?.length || 0;
              const examsCount = lesson.attachedExams?.length || 0;

              return (
                <div
                  key={lesson.id}
                  className={`rounded-2xl p-5 border transition-all flex flex-col justify-between space-y-4 ${
                    lesson.isHidden
                      ? 'bg-amber-50/20 border-amber-300 shadow-2xs'
                      : 'bg-white border-slate-200 hover:border-slate-300 shadow-2xs hover:shadow-xs'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-1.5 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono font-bold text-[11px] border border-slate-200">
                          {lesson.id}
                        </span>
                        {lesson.subject && (
                          <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200/60 text-[10px] font-bold">
                            {lesson.subject}
                          </span>
                        )}
                        {lesson.grade && (
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">
                            Khối {lesson.grade}
                          </span>
                        )}
                        {lesson.schoolYear && (
                          <span className="px-2 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200/60 text-[10px] font-bold">
                            {lesson.schoolYear}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        {lesson.isVerified && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold">
                            <ShieldCheck className="w-3 h-3 text-blue-600" />
                            <span>Chuẩn</span>
                          </span>
                        )}
                        {lesson.isHot && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold">
                            <Flame className="w-3 h-3 text-amber-500" />
                            <span>Hot</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <h3
                      onClick={() => handleEditLesson(lesson.id)}
                      className="font-bold text-slate-900 text-base leading-snug line-clamp-2 hover:text-blue-600 cursor-pointer transition"
                    >
                      {lesson.title}
                    </h3>

                    {lesson.description && (
                      <p className="text-xs text-slate-400 line-clamp-2">
                        {lesson.description}
                      </p>
                    )}

                    <div className="flex items-center gap-2 text-xs text-slate-500 pt-1 flex-wrap">
                      <span className="flex items-center gap-1 font-semibold text-slate-700">
                        <Layers className="w-3 h-3 text-slate-400" />
                        <span>{blocksCount} mục</span>
                      </span>
                      {examsCount > 0 && (
                        <>
                          <span>•</span>
                          <span className="flex items-center gap-1 font-bold text-indigo-700">
                            <Award className="w-3 h-3 text-indigo-500" />
                            <span>{examsCount} đề thi kèm</span>
                          </span>
                        </>
                      )}
                      <span>•</span>
                      <span className="truncate max-w-[120px] text-slate-600">
                        {lesson.authorName || 'Giáo viên'}
                      </span>
                    </div>
                  </div>

                  {/* Actions Toolbar */}
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setInspectingLesson(lesson)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs rounded-lg transition cursor-pointer border border-blue-200"
                        title="Xem duyệt chi tiết bài học"
                      >
                        <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                        <span>Xem duyệt</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleEditLesson(lesson.id)}
                        disabled={!canManage}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-lg transition cursor-pointer disabled:opacity-30"
                        title="Chỉnh sửa bài học"
                      >
                        <Edit className="w-3.5 h-3.5 text-slate-600" />
                        <span>Sửa</span>
                      </button>

                      {canManage && (
                        <button
                          type="button"
                          onClick={() => setHidingLesson(lesson)}
                          className={`p-1.5 rounded-lg transition cursor-pointer border ${
                            lesson.isHidden
                              ? 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100'
                              : 'bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-800'
                          }`}
                          title={lesson.isHidden ? 'Chỉnh sửa ẩn bài học' : 'Tạm thời ẩn bài học'}
                        >
                          {lesson.isHidden ? <EyeOff className="w-3.5 h-3.5 text-amber-600" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleCopyLink(lesson.id)}
                        className="p-1.5 bg-slate-50 hover:bg-slate-100 text-slate-600 rounded-lg transition cursor-pointer border border-slate-200"
                        title="Sao chép liên kết"
                      >
                        <LinkIcon className="w-3.5 h-3.5" />
                      </button>

                      <a
                        href={`/learn/${encodeURIComponent(lesson.id)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 bg-slate-50 hover:bg-slate-100 text-slate-600 rounded-lg transition border border-slate-200"
                        title="Mở giao diện người học"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>

                    {canManage && (
                      <button
                        type="button"
                        onClick={() => handleDeleteLesson(lesson.id, lesson.title)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                        title="Xóa bài học"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Empty state */}
        {!loading && filteredLessons.length === 0 && (
          <div className="p-12 text-center bg-white rounded-2xl border border-slate-200/90 text-slate-400 space-y-2 shadow-2xs">
            <BookOpen className="w-10 h-10 mx-auto text-slate-300" />
            <p className="font-bold text-sm text-slate-800">Không tìm thấy bài giảng phù hợp</p>
            <p className="text-xs text-slate-400">Hãy thử đổi từ khóa tìm kiếm hoặc chọn bộ lọc môn/lớp khác.</p>
          </div>
        )}
        </div>
      </div>

      {/* Modal Xem Duyệt Bài Học Toàn Diện */}
      {inspectingLesson && (
        <LearnInspectionModal
          isOpen={true}
          lesson={inspectingLesson}
          onClose={() => setInspectingLesson(null)}
          onToggleVerified={handleToggleVerified}
          onToggleHot={handleToggleHot}
          isAdmin={isAdmin}
        />
      )}

      {/* Modal Cài Đặt Ẩn Bài Học */}
      {hidingLesson && (
        <HideLessonModal
          isOpen={true}
          lesson={hidingLesson}
          onClose={() => setHidingLesson(null)}
          onConfirm={handleConfirmHide}
        />
      )}
    </div>
  );
};
