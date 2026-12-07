import React, { useState, useMemo } from 'react';
import {
  Search,
  ExternalLink,
  Edit,
  Trash2,
  Link as LinkIcon,
  Layers,
  Flame,
  Clock,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  Users,
  Settings2,
  BarChart3,
  LayoutGrid,
  Table as TableIcon,
  Play,
  Copy,
  ChevronDown,
  X,
  School,
  Calendar,
  Check,
  Eye,
  EyeOff,
  Plus,
} from 'lucide-react';
import { canUserEditQuiz, canUserDeleteQuiz, canUserSeeQuizInList } from '../services/firebaseService';
import { ExamAnalyticsModal } from './modals/ExamAnalyticsModal';
import { HideExamModal } from './modals/HideExamModal';
import { ExamInspectionModal } from './modals/ExamInspectionModal';
import type { QuizRecord, AdminUser } from '../types';

interface PostsTabProps {
  quizzes: QuizRecord[];
  user: AdminUser | null;
  isRealtimeConnected: boolean;
  isAdminView?: boolean;
  onLoadToEditor: (id: string) => void;
  onDeleteQuiz: (id: string) => void;
  onCopyShareLink: (id: string) => void;
  onToggleHot?: (id: string, currentVal: boolean) => void;
  onToggleVerified?: (id: string, currentVal: boolean) => void;
  onToggleHidden?: (
    id: string,
    currentVal: boolean,
    hideLevel?: 'standard' | 'strict',
    allowTakeWhenHidden?: boolean,
    targetVal?: boolean
  ) => void;
  onOpenCategoryManager?: () => void;
}

export const PostsTab: React.FC<PostsTabProps> = ({
  quizzes,
  user,
  isRealtimeConnected,
  isAdminView = false,
  onLoadToEditor,
  onDeleteQuiz,
  onCopyShareLink,
  onToggleHot,
  onToggleVerified,
  onToggleHidden,
  onOpenCategoryManager,
}) => {
  const [selectedGrade, setSelectedGrade] = useState<string>('');
  const [selectedSubject, setSelectedSubject] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<'all' | 'published' | 'draft' | 'verified' | 'hot' | 'mine' | 'hidden'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('table');
  const [analyzingQuiz, setAnalyzingQuiz] = useState<QuizRecord | null>(null);
  const [inspectingQuiz, setInspectingQuiz] = useState<QuizRecord | null>(null);
  const [hidingQuiz, setHidingQuiz] = useState<QuizRecord | null>(null);

  const isAdmin =
    user?.adminLevel === 'owner' || user?.role === 'admin' || user?.adminLevel === 'admin';

  // Base list of quizzes visible to this user
  const visibleQuizzes = useMemo(() => {
    return quizzes.filter((item) => canUserSeeQuizInList(user, item, isAdminView));
  }, [quizzes, user, isAdminView]);

  // Extract dynamic grades with counts from visible quizzes
  const gradeFacets = useMemo(() => {
    const map = new Map<string, number>();
    visibleQuizzes.forEach((q) => {
      const g = (q.grade || q.class || q.quizData?.grade || q.quizData?.class || '').trim();
      if (g) {
        map.set(g, (map.get(g) || 0) + 1);
      }
    });

    return Array.from(map.entries())
      .map(([grade, count]) => ({ grade, count }))
      .sort((a, b) => a.grade.localeCompare(b.grade, undefined, { numeric: true }));
  }, [visibleQuizzes]);

  // Extract dynamic subjects
  const subjectOptions = useMemo(() => {
    const set = new Set<string>();
    visibleQuizzes.forEach((q) => {
      const s = (q.subject || q.quizData?.subject || '').trim();
      if (s) set.add(s);
    });
    return Array.from(set).sort();
  }, [visibleQuizzes]);

  // Filter quizzes
  const filteredQuizzes = useMemo(() => {
    const qLower = searchQuery.trim().toLowerCase();

    return visibleQuizzes.filter((item) => {
      const g = (item.grade || item.class || item.quizData?.grade || item.quizData?.class || '').trim();
      const s = (item.subject || item.quizData?.subject || '').trim();
      const title = (item.title || item.quizData?.title || '').toLowerCase();
      const desc = (item.description || item.quizData?.description || '').toLowerCase();
      const id = (item.id || '').toLowerCase();
      const author = (item.author || item.quizData?.author || '').toLowerCase();

      if (selectedGrade && g !== selectedGrade) return false;
      if (selectedSubject && s !== selectedSubject) return false;

      // Status filter
      const isItemHidden = Boolean(item.isHidden || item.quizData?.isHidden);
      if (selectedStatus === 'published' && (item.isDraft || item.status === 'draft' || isItemHidden)) return false;
      if (selectedStatus === 'draft' && !item.isDraft && item.status !== 'draft') return false;
      if (selectedStatus === 'verified' && !item.isVerified) return false;
      if (selectedStatus === 'hot' && !item.isHot) return false;
      if (selectedStatus === 'mine') {
        const isMine = canUserEditQuiz(user, item);
        if (!isMine) return false;
      }
      if (selectedStatus === 'hidden' && !isItemHidden) return false;

      if (qLower) {
        const matches =
          id.includes(qLower) ||
          title.includes(qLower) ||
          desc.includes(qLower) ||
          s.toLowerCase().includes(qLower) ||
          g.toLowerCase().includes(qLower) ||
          author.includes(qLower);
        if (!matches) return false;
      }

      return true;
    });
  }, [visibleQuizzes, selectedGrade, selectedSubject, selectedStatus, searchQuery, user]);

  return (
    <div className="space-y-4 animate-in fade-in">
      {/* Search & Filter Header */}
      <div className="bg-white rounded-xl p-4 sm:p-5 shadow-2xs border border-slate-200/80 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-base font-bold text-slate-900 tracking-tight">
              {isAdmin ? 'Danh Mục Đề Thi Toàn Hệ Thống' : 'Kho Đề Thi Cá Nhân & Cộng Tác'}
            </h2>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>{filteredQuizzes.length} / {quizzes.length} đề thi</span>
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Primary Action: Tạo đề mới */}
            <button
              type="button"
              onClick={() => {
                if (typeof (window as any).navigateTo === 'function') {
                  (window as any).navigateTo('/teacher/exam/taode');
                } else {
                  window.location.href = '/teacher/exam/taode';
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 active:scale-98 text-white font-extrabold text-xs rounded-xl shadow-sm hover:shadow transition-all cursor-pointer"
              title="Tạo đề thi mới (Trình tạo đề GDPT 2018)"
            >
              <Plus className="w-4 h-4" />
              <span>Tạo đề mới</span>
            </button>

            {/* View Mode Toggle */}
            <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200/80">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-white text-slate-900 shadow-2xs border border-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Chế độ xem Bảng dữ liệu (Table view)"
              >
                <TableIcon className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Dạng bảng</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-white text-slate-900 shadow-2xs border border-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Chế độ xem Thẻ (Grid cards)"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Dạng thẻ</span>
              </button>
            </div>

            {isAdmin && onOpenCategoryManager && (
              <button
                type="button"
                onClick={onOpenCategoryManager}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/90 font-semibold text-xs rounded-lg transition-all cursor-pointer shadow-2xs"
              >
                <Settings2 className="w-3.5 h-3.5 text-slate-500" />
                <span>Danh mục</span>
              </button>
            )}
          </div>
        </div>

        {/* Filter Controls Row */}
        <div className="grid grid-cols-1 md:grid-cols-4 xl:grid-cols-6 gap-2.5 pt-1">
          {/* Search Input */}
          <div className="relative md:col-span-2 xl:col-span-4">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Tìm theo mã đề, tên đề thi, môn học, tác giả..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-8 py-2 bg-slate-50/80 hover:bg-slate-50 focus:bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Grade Selector */}
          <div>
            <select
              value={selectedGrade}
              onChange={(e) => setSelectedGrade(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50/80 hover:bg-slate-50 focus:bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-all cursor-pointer"
            >
              <option value="">Tất cả khối lớp</option>
              {gradeFacets.map(({ grade, count }) => (
                <option key={grade} value={grade}>
                  {grade} ({count})
                </option>
              ))}
            </select>
          </div>

          {/* Subject Selector */}
          <div>
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50/80 hover:bg-slate-50 focus:bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-all cursor-pointer"
            >
              <option value="">Tất cả môn học</option>
              {subjectOptions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-slate-100">
          <span className="text-xs font-medium text-slate-400 mr-1">Bộ lọc:</span>

          <button
            type="button"
            onClick={() => setSelectedStatus('all')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              selectedStatus === 'all'
                ? 'bg-slate-900 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
            }`}
          >
            Tất cả ({visibleQuizzes.length})
          </button>

          <button
            type="button"
            onClick={() => setSelectedStatus('published')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              selectedStatus === 'published'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Đã xuất bản ({visibleQuizzes.filter((q) => !q.isDraft && q.status !== 'draft' && !q.isHidden).length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedStatus('draft')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              selectedStatus === 'draft'
                ? 'bg-amber-600 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Bản nháp ({visibleQuizzes.filter((q) => q.isDraft || q.status === 'draft').length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedStatus('verified')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              selectedStatus === 'verified'
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Đã kiểm duyệt ({visibleQuizzes.filter((q) => q.isVerified).length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedStatus('hot')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              selectedStatus === 'hot'
                ? 'bg-amber-600 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>Nổi bật ({visibleQuizzes.filter((q) => q.isHot).length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedStatus('mine')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              selectedStatus === 'mine'
                ? 'bg-slate-800 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Đề của tôi & Cộng tác</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedStatus('hidden')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              selectedStatus === 'hidden'
                ? 'bg-amber-600 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
            }`}
          >
            <EyeOff className="w-3.5 h-3.5" />
            <span>Đã ẩn ({visibleQuizzes.filter((q) => q.isHidden || q.quizData?.isHidden).length})</span>
          </button>
        </div>
      </div>

      {/* TABLE VIEW (Enterprise Data Grid) */}
      {viewMode === 'table' && (
        <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto w-full">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4 w-28">Mã đề</th>
                  <th className="py-3 px-4 min-w-[240px]">Tên đề thi</th>
                  <th className="py-3 px-3 w-36">Khối & Môn</th>
                  <th className="py-3 px-3 w-32">Thời lượng</th>
                  <th className="py-3 px-4 min-w-[160px]">Tác giả & Đơn vị</th>
                  <th className="py-3 px-3 w-40">Trạng thái</th>
                  <th className="py-3 px-4 w-44 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredQuizzes.map((quiz) => {
                  const qData = quiz.quizData || (quiz as any);
                  const qCount = qData.questions?.length || quiz.questions?.length || 0;
                  const displayDuration =
                    quiz.matrixDuration || qData.matrixDuration || quiz.duration || qData.duration || 45;
                  const authorName = quiz.author || qData.author || '';
                  const rawSchool = quiz.school || qData.school || '';
                  const schoolName = (!rawSchool || rawSchool === 'LC Edu') ? 'LC Edu' : rawSchool;
                  const canEdit = canUserEditQuiz(user, quiz);
                  const canDelete = canUserDeleteQuiz(user, quiz);

                  return (
                    <tr
                      key={quiz.id}
                      className="hover:bg-slate-50/70 transition-colors group"
                    >
                      {/* Mã đề */}
                      <td className="py-3 px-4 align-top">
                        <span className="font-mono font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded text-[11px] border border-slate-200/70 inline-block">
                          {quiz.id}
                        </span>
                      </td>

                      {/* Tiêu đề & Mô tả */}
                      <td className="py-3 px-4 align-top">
                        <div className="space-y-0.5">
                          <h4
                            onClick={() => onLoadToEditor(quiz.id)}
                            className="font-bold text-slate-900 hover:text-blue-600 cursor-pointer line-clamp-2 transition-colors leading-snug"
                            title={quiz.title || qData.title || 'Đề thi không có tiêu đề'}
                          >
                            {quiz.title || qData.title || 'Đề thi không có tiêu đề'}
                          </h4>
                          {quiz.description && (
                            <p className="text-[11px] text-slate-400 line-clamp-1">
                              {quiz.description}
                            </p>
                          )}
                        </div>
                      </td>

                      {/* Khối & Môn */}
                      <td className="py-3 px-3 align-top">
                        <div className="flex flex-col gap-1 items-start">
                          {(quiz.grade || quiz.class) && (
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">
                              {quiz.grade || quiz.class}
                            </span>
                          )}
                          {quiz.subject && (
                            <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200/60 text-[10px] font-bold">
                              {quiz.subject}
                            </span>
                          )}
                          {(quiz.year || qData.year) && (
                            <span className="px-2 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200/60 text-[10px] font-bold">
                              {quiz.year || qData.year}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Thời lượng & Số câu */}
                      <td className="py-3 px-3 align-top text-slate-600 font-medium">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1 font-semibold text-slate-800">
                            <Clock className="w-3 h-3 text-slate-400" />
                            <span>{displayDuration} phút</span>
                          </div>
                          <div className="flex items-center gap-1 text-[11px] text-slate-500">
                            <Layers className="w-3 h-3 text-slate-400" />
                            <span>{qCount} câu</span>
                          </div>
                        </div>
                      </td>

                      {/* Tác giả & Đơn vị */}
                      <td className="py-3 px-4 align-top text-slate-600">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1 truncate max-w-[150px]">
                            <p className="font-semibold text-slate-800 truncate" title={authorName}>
                              {authorName || '—'}
                            </p>
                            {(quiz.isVerifiedTeacher || quiz.authorVerified) && (
                              <CheckCircle2 className="w-3.5 h-3.5 fill-blue-600 text-white shrink-0" title="Giáo viên đã xác thực" />
                            )}
                          </div>
                          {schoolName && (
                            <p className="text-[11px] text-slate-400 truncate max-w-[150px]" title={schoolName}>
                              {schoolName}
                            </p>
                          )}
                        </div>
                      </td>

                      {/* Trạng thái & Toggle */}
                      <td className="py-3 px-3 align-top">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-1 flex-wrap">
                            {quiz.isDraft || qData.isDraft ? (
                              <span
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#ffedd5] text-[#b45309] border border-amber-200 text-[10px] font-extrabold"
                                title="Đề đang ở dạng bản nháp - chưa xuất bản lên kho đề công khai"
                              >
                                <Clock className="w-3 h-3 text-[#d97706]" />
                                <span>Bản nháp</span>
                              </span>
                            ) : null}

                            {(quiz.isHidden || qData.isHidden) ? (
                              <button
                                type="button"
                                onClick={() => (isAdmin || canEdit) && setHidingQuiz(quiz)}
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold transition-all cursor-pointer ${
                                  (quiz.hideLevel || qData.hideLevel) === 'strict'
                                    ? 'bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100'
                                    : 'bg-[#e0e7ff] text-[#4338ca] border border-indigo-200 hover:bg-indigo-100'
                                }`}
                                title={`Đang tạm ẩn: ${
                                  (quiz.hideLevel || qData.hideLevel) === 'strict'
                                    ? 'Cấp cao (Ẩn hoàn toàn khỏi Cổng khảo thí)'
                                    : 'Tiêu chuẩn (Chỉ ẩn với học sinh/khách)'
                                }${(quiz.allowTakeWhenHidden ?? qData.allowTakeWhenHidden) ? ' • Cho phép làm bài qua link/mã' : ''} - Bấm để chỉnh sửa`}
                              >
                                <EyeOff className="w-3 h-3 text-current" />
                                <span>{(quiz.hideLevel || qData.hideLevel) === 'strict' ? 'Ẩn triệt để' : 'Tạm ẩn'}</span>
                                {(quiz.allowTakeWhenHidden ?? qData.allowTakeWhenHidden) && (
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" title="Cho phép làm khi ẩn" />
                                )}
                              </button>
                            ) : !(quiz.isDraft || qData.isDraft) ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#d1fae5] text-[#047857] border border-emerald-200 text-[10px] font-extrabold">
                                <CheckCircle2 className="w-3 h-3 text-[#059669]" />
                                <span>Đã xuất bản</span>
                              </span>
                            ) : null}

                            {quiz.isVerified ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold">
                                <ShieldCheck className="w-3 h-3 text-blue-600" />
                                <span>Chuẩn</span>
                              </span>
                            ) : null}

                            {quiz.isHot ? (
                              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold">
                                <Flame className="w-3 h-3 text-amber-500" />
                                <span>Hot</span>
                              </span>
                            ) : null}
                          </div>

                          {/* Fast Toggle Actions for Admin & Teachers */}
                          <div className="flex items-center gap-1 flex-wrap">
                            {(isAdmin || canEdit) && onToggleHidden && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (quiz.isHidden || qData.isHidden) {
                                    onToggleHidden(quiz.id, true);
                                  } else {
                                    setHidingQuiz(quiz);
                                  }
                                }}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer ${
                                  (quiz.isHidden || qData.isHidden)
                                    ? 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                }`}
                                title={(quiz.isHidden || qData.isHidden) ? 'Mở hiển thị lại đề thi' : 'Cài đặt tạm ẩn đề thi'}
                              >
                                {(quiz.isHidden || qData.isHidden) ? 'Hiện đề' : 'Ẩn đề'}
                              </button>
                            )}

                            {isAdmin && (
                              <>
                                {onToggleVerified && (
                                  <button
                                    type="button"
                                    onClick={() => onToggleVerified(quiz.id, Boolean(quiz.isVerified))}
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer ${
                                      quiz.isVerified
                                        ? 'bg-blue-100 text-blue-800 hover:bg-blue-200'
                                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                    }`}
                                    title="Bật/Tắt kiểm duyệt đạt chuẩn"
                                  >
                                    {quiz.isVerified ? 'Hủy chuẩn' : '+ Chuẩn'}
                                  </button>
                                )}

                                {onToggleHot && (
                                  <button
                                    type="button"
                                    onClick={() => onToggleHot(quiz.id, Boolean(quiz.isHot))}
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer ${
                                      quiz.isHot
                                        ? 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                    }`}
                                    title="Bật/Tắt thẻ nổi bật"
                                  >
                                    {quiz.isHot ? 'Bỏ Hot' : '+ Hot'}
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Thao tác */}
                      <td className="py-3 px-4 align-top text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setInspectingQuiz(quiz)}
                            className="p-1.5 text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-all cursor-pointer font-bold"
                            title="Xem duyệt chi tiết toàn bộ câu hỏi, đáp án, barem & ma trận"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => onLoadToEditor(quiz.id)}
                            disabled={!canEdit}
                            className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all cursor-pointer disabled:opacity-30"
                            title="Sửa đề thi"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>

                          {(isAdmin || canEdit) && onToggleHidden && (
                            <button
                              type="button"
                              onClick={() => {
                                if (quiz.isHidden) {
                                  setHidingQuiz(quiz);
                                } else {
                                  setHidingQuiz(quiz);
                                }
                              }}
                              className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                                quiz.isHidden
                                  ? 'text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200'
                                  : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
                              }`}
                              title={quiz.isHidden ? 'Chỉnh sửa cài đặt tạm ẩn đề thi' : 'Tạm thời ẩn đề thi'}
                            >
                              {quiz.isHidden ? <EyeOff className="w-3.5 h-3.5 text-amber-600" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onCopyShareLink(quiz.id)}
                            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-all cursor-pointer"
                            title="Sao chép link làm bài"
                          >
                            <LinkIcon className="w-3.5 h-3.5" />
                          </button>

                          <a
                            href={`/exam/?id=${encodeURIComponent(quiz.id)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-all"
                            title="Mở phòng thi học sinh"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>

                          <button
                            type="button"
                            onClick={() => setAnalyzingQuiz(quiz)}
                            className="p-1.5 text-slate-600 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-all cursor-pointer"
                            title="Phân tích phổ điểm"
                          >
                            <BarChart3 className="w-3.5 h-3.5" />
                          </button>

                          <a
                            href={`/teacher/proctoring?examId=${encodeURIComponent(quiz.id)}`}
                            className="p-1.5 text-slate-600 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                            title="Giám sát phòng thi & Video bằng chứng"
                          >
                            <ShieldAlert className="w-3.5 h-3.5" />
                          </a>

                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => onDeleteQuiz(quiz.id)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all cursor-pointer"
                              title="Xóa đề thi"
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

      {/* GRID VIEW (Modern Cards) */}
      {viewMode === 'grid' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3.5">
          {filteredQuizzes.map((quiz) => {
            const qData = quiz.quizData || (quiz as any);
            const qCount = qData.questions?.length || quiz.questions?.length || 0;
            const displayDuration =
              quiz.matrixDuration || qData.matrixDuration || quiz.duration || qData.duration || 45;
            const authorName = quiz.author || qData.author || '';
            const rawSchool = quiz.school || qData.school || '';
            const schoolName = (!rawSchool || rawSchool === 'LC Edu') ? 'LC Edu' : rawSchool;
            const canEdit = canUserEditQuiz(user, quiz);
            const canDelete = canUserDeleteQuiz(user, quiz);

            return (
              <div
                key={quiz.id}
                className={`rounded-xl p-4 border transition-all flex flex-col justify-between space-y-3 ${
                  quiz.isHidden
                    ? 'bg-amber-50/20 border-amber-300/80 shadow-2xs'
                    : 'bg-white border-slate-200/80 hover:border-slate-300 shadow-2xs hover:shadow-xs'
                }`}
              >
                {/* Card Top: ID & Badges */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-1.5 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono font-bold text-[11px] border border-slate-200/60">
                        {quiz.id}
                      </span>

                      {(quiz.grade || quiz.class) && (
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">
                          {quiz.grade || quiz.class}
                        </span>
                      )}

                      {quiz.subject && (
                        <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200/60 text-[10px] font-semibold">
                          {quiz.subject}
                        </span>
                      )}

                      {(quiz.year || qData.year) && (
                        <span className="px-2 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200/60 text-[10px] font-semibold">
                          {quiz.year || qData.year}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 flex-wrap">
                      {quiz.isDraft || qData.isDraft ? (
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#ffedd5] text-[#b45309] border border-amber-200 text-[10px] font-extrabold"
                          title="Bản nháp"
                        >
                          <Clock className="w-3 h-3 text-[#d97706]" />
                          <span>Bản nháp</span>
                        </span>
                      ) : null}

                      {(quiz.isHidden || qData.isHidden) ? (
                        <button
                          type="button"
                          onClick={() => (isAdmin || canEdit) && setHidingQuiz(quiz)}
                          className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold transition-all cursor-pointer ${
                            (quiz.hideLevel || qData.hideLevel) === 'strict'
                              ? 'bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100'
                              : 'bg-[#e0e7ff] text-[#4338ca] border border-indigo-200 hover:bg-indigo-100'
                          }`}
                          title={`Đề thi đang tạm ẩn (${
                            (quiz.hideLevel || qData.hideLevel) === 'strict'
                              ? 'Cấp cao: Ẩn hoàn toàn khỏi Cổng khảo thí'
                              : 'Tiêu chuẩn: Chỉ ẩn với học sinh'
                          })${(quiz.allowTakeWhenHidden ?? qData.allowTakeWhenHidden) ? ' • Cho phép làm bài qua link/mã' : ''} - Bấm để chỉnh sửa`}
                        >
                          <EyeOff className="w-3 h-3 text-current" />
                          <span>{(quiz.hideLevel || qData.hideLevel) === 'strict' ? 'Ẩn triệt để' : 'Tạm ẩn'}</span>
                          {(quiz.allowTakeWhenHidden ?? qData.allowTakeWhenHidden) && (
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" title="Cho phép làm khi ẩn" />
                          )}
                        </button>
                      ) : !(quiz.isDraft || qData.isDraft) ? (
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#d1fae5] text-[#047857] border border-emerald-200 text-[10px] font-extrabold"
                          title="Đã xuất bản"
                        >
                          <CheckCircle2 className="w-3 h-3 text-[#059669]" />
                          <span>Đã đăng</span>
                        </span>
                      ) : null}

                      {quiz.isVerified && (
                        <span
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold"
                          title="Đã kiểm duyệt đạt chuẩn"
                        >
                          <ShieldCheck className="w-3 h-3 text-blue-600" />
                          <span>Chuẩn</span>
                        </span>
                      )}

                      {quiz.isHot && (
                        <span
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold"
                          title="Đề thi nổi bật"
                        >
                          <Flame className="w-3 h-3 text-amber-500" />
                          <span>Hot</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <h3
                    onClick={() => onLoadToEditor(quiz.id)}
                    className="font-bold text-slate-900 text-sm leading-snug line-clamp-2 hover:text-blue-600 cursor-pointer transition-colors"
                  >
                    {quiz.title || qData.title || 'Đề thi không có tiêu đề'}
                  </h3>

                  {quiz.description && (
                    <p className="text-xs text-slate-400 line-clamp-1">{quiz.description}</p>
                  )}

                  {/* Metadata line */}
                  <div className="flex items-center gap-2 text-xs text-slate-500 pt-1 flex-wrap">
                    <span className="flex items-center gap-1 font-semibold text-slate-700">
                      <Clock className="w-3 h-3 text-slate-400" />
                      <span>{displayDuration}p</span>
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1 font-semibold text-slate-700">
                      <Layers className="w-3 h-3 text-slate-400" />
                      <span>{qCount} câu</span>
                    </span>
                    {authorName && (
                      <>
                        <span>•</span>
                        <span className="truncate max-w-[130px] text-slate-600 inline-flex items-center gap-1" title={`Tác giả: ${authorName}${quiz.isVerifiedTeacher || quiz.authorVerified ? ' (Giáo viên đã xác thực)' : ''}`}>
                          <span>{authorName}</span>
                          {(quiz.isVerifiedTeacher || quiz.authorVerified) && (
                            <CheckCircle2 className="w-3.5 h-3.5 fill-blue-600 text-white shrink-0" title="Giáo viên đã xác thực" />
                          )}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Card Controls */}
                {(isAdmin || (canEdit && onToggleHidden)) && (
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
                      Trạng thái:
                    </span>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {onToggleHidden && (
                        <button
                          type="button"
                          onClick={() => {
                            if (quiz.isHidden) {
                              onToggleHidden(quiz.id, true);
                            } else {
                              setHidingQuiz(quiz);
                            }
                          }}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer ${
                            quiz.isHidden
                              ? 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                              : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                          }`}
                        >
                          {quiz.isHidden ? 'Hiện đề' : 'Ẩn đề'}
                        </button>
                      )}

                      {isAdmin && onToggleVerified && (
                        <button
                          type="button"
                          onClick={() => onToggleVerified(quiz.id, Boolean(quiz.isVerified))}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer ${
                            quiz.isVerified
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                          }`}
                        >
                          {quiz.isVerified ? 'Bỏ chuẩn' : 'Duyệt chuẩn'}
                        </button>
                      )}

                      {isAdmin && onToggleHot && (
                        <button
                          type="button"
                          onClick={() => onToggleHot(quiz.id, Boolean(quiz.isHot))}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer ${
                            quiz.isHot
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                          }`}
                        >
                          {quiz.isHot ? 'Bỏ Hot' : 'Gắn Hot'}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Card Bottom: Action Toolbar */}
                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setInspectingQuiz(quiz)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs rounded-lg transition-all cursor-pointer border border-blue-200"
                      title="Xem duyệt chi tiết toàn bộ câu hỏi, đáp án, barem & ma trận"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                      <span>Xem duyệt</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onLoadToEditor(quiz.id)}
                      disabled={!canEdit}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-lg transition-all cursor-pointer disabled:opacity-30"
                      title="Sửa đề thi"
                    >
                      <Edit className="w-3.5 h-3.5 text-slate-600" />
                      <span>Sửa</span>
                    </button>

                    {(isAdmin || canEdit) && onToggleHidden && (
                      <button
                        type="button"
                        onClick={() => {
                          setHidingQuiz(quiz);
                        }}
                        className={`p-1.5 rounded-lg transition-all cursor-pointer border ${
                          (quiz.isHidden || qData.isHidden)
                            ? 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100'
                            : 'bg-slate-50 border-slate-200/60 text-slate-500 hover:text-slate-800 hover:bg-slate-100'
                        }`}
                        title={(quiz.isHidden || qData.isHidden) ? 'Chỉnh sửa cài đặt tạm ẩn đề thi' : 'Tạm thời ẩn đề thi'}
                      >
                        {(quiz.isHidden || qData.isHidden) ? <EyeOff className="w-3.5 h-3.5 text-amber-600" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onCopyShareLink(quiz.id)}
                      className="p-1.5 bg-slate-50 hover:bg-slate-100 text-slate-600 rounded-lg transition-all cursor-pointer border border-slate-200/60"
                      title="Sao chép link làm bài"
                    >
                      <LinkIcon className="w-3.5 h-3.5" />
                    </button>

                    <a
                      href={`/exam/?id=${encodeURIComponent(quiz.id)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 bg-slate-50 hover:bg-slate-100 text-slate-600 rounded-lg transition-all border border-slate-200/60"
                      title="Mở phòng thi"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>

                    <button
                      type="button"
                      onClick={() => setAnalyzingQuiz(quiz)}
                      className="p-1.5 bg-slate-50 hover:bg-slate-100 text-slate-600 rounded-lg transition-all cursor-pointer border border-slate-200/60"
                      title="Phổ điểm & Đánh giá"
                    >
                      <BarChart3 className="w-3.5 h-3.5" />
                    </button>

                    <a
                      href={`/teacher/proctoring?examId=${encodeURIComponent(quiz.id)}`}
                      className="p-1.5 bg-slate-50 hover:bg-rose-50 text-slate-600 hover:text-rose-600 rounded-lg transition-all border border-slate-200/60"
                      title="Giám sát phòng thi & Video bằng chứng"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => onDeleteQuiz(quiz.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all cursor-pointer"
                      title="Xóa đề thi"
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

      {/* Empty State */}
      {filteredQuizzes.length === 0 && (
        <div className="p-12 text-center bg-white rounded-xl border border-slate-200/90 text-slate-400 space-y-2 shadow-2xs">
          <Layers className="w-9 h-9 mx-auto text-slate-300" />
          <p className="font-bold text-sm text-slate-800">Không tìm thấy đề thi phù hợp</p>
          <p className="text-xs text-slate-400">Thử điều chỉnh bộ lọc hoặc từ khóa tìm kiếm.</p>
        </div>
      )}

      {/* Realtime Exam Analytics Modal */}
      {analyzingQuiz && (
        <ExamAnalyticsModal
          isOpen={true}
          onClose={() => setAnalyzingQuiz(null)}
          examId={analyzingQuiz.id}
          examTitle={analyzingQuiz.title || analyzingQuiz.quizData?.title || 'Đề thi'}
          questions={analyzingQuiz.quizData?.questions || analyzingQuiz.questions || []}
        />
      )}

      {/* Hide Exam Config Modal */}
      {hidingQuiz && (
        <HideExamModal
          isOpen={true}
          quiz={hidingQuiz}
          onClose={() => setHidingQuiz(null)}
          onConfirm={(quizId, shouldHide, hideLevel, allowTakeWhenHidden) => {
            if (!shouldHide) {
              onToggleHidden?.(quizId, true, 'standard', false, false);
            } else {
              onToggleHidden?.(quizId, false, hideLevel, allowTakeWhenHidden, true);
            }
            setHidingQuiz(null);
          }}
        />
      )}

      {/* Comprehensive Exam Inspection Modal */}
      {inspectingQuiz && (
        <ExamInspectionModal
          isOpen={true}
          quiz={inspectingQuiz}
          onClose={() => setInspectingQuiz(null)}
          onToggleVerified={(q) => onToggleVerified?.(q.id, Boolean(q.isVerified))}
          onToggleHot={(q) => onToggleHot?.(q.id, Boolean(q.isHot))}
          isAdmin={isAdmin}
        />
      )}
    </div>
  );
};
