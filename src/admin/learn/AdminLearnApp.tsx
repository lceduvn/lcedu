import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  Search,
  CheckCircle2,
  XCircle,
  Eye,
  Trash2,
  ExternalLink,
  ShieldCheck,
  Clock,
  User,
  ArrowLeft,
  Sparkles,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import type { LearnLesson } from '../../learn/types';
import { fetchLearnLessons, toggleLessonVerified, deleteLearnLesson, fetchLessonById } from '../../learn/services/learnService';
import { getCurrentUserStored, isAdminOrAbove } from '../../utils/roleHierarchy';
import { LearnBlockRenderer } from '../../learn/components/LearnBlockRenderer';

interface AdminLearnAppProps {
  currentPath?: string;
}

export const AdminLearnApp: React.FC<AdminLearnAppProps> = ({ currentPath = '/admin/learn' }) => {
  const [currentUser] = useState(() => getCurrentUserStored());
  const [lessons, setLessons] = useState<LearnLesson[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [filterSubject, setFilterSubject] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'verified' | 'unverified'>('all');
  const [toastMessage, setToastMessage] = useState<string>('');

  // Trích xuất mã bài học nếu truy cập dạng /admin/learn/:lessonId hoặc ?id=...
  const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const pathId = currentPath.replace(/^\/admin\/learn\/?/, '').split('/')[0].split('?')[0].trim();
  const activeLessonId = urlParams.get('id') || (pathId && pathId !== 'index.html' ? pathId : null);

  // Chi tiết bài học đang xem duyệt
  const [inspectLesson, setInspectLesson] = useState<LearnLesson | null>(null);
  const [inspectLoading, setInspectLoading] = useState<boolean>(false);

  const isUserAdmin = isAdminOrAbove(currentUser);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3000);
  };

  const loadLessons = () => {
    setLoading(true);
    fetchLearnLessons()
      .then((data) => {
        setLessons(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error('Lỗi tải bài học admin:', err);
        setLoading(false);
      });
  };

  useEffect(() => {
    loadLessons();
  }, []);

  // Khi có activeLessonId trên URL, nạp chi tiết bài học để duyệt
  useEffect(() => {
    if (activeLessonId) {
      setInspectLoading(true);
      fetchLessonById(activeLessonId)
        .then((l) => {
          setInspectLesson(l);
          setInspectLoading(false);
        })
        .catch(() => {
          setInspectLesson(null);
          setInspectLoading(false);
        });
    } else {
      setInspectLesson(null);
    }
  }, [activeLessonId]);

  const handleNavigateToLesson = (id: string) => {
    const target = `/admin/learn/${encodeURIComponent(id)}`;
    if (typeof window !== 'undefined' && (window as any).navigateToPath) {
      (window as any).navigateToPath(target);
    } else {
      window.location.href = target;
    }
  };

  const handleBackToList = () => {
    if (typeof window !== 'undefined' && (window as any).navigateToPath) {
      (window as any).navigateToPath('/admin/learn');
    } else {
      window.location.href = '/admin/learn';
    }
  };

  const handleToggleVerify = async (lesson: LearnLesson) => {
    if (!isUserAdmin) {
      showToast('Bạn không có quyền quản trị để duyệt bài học.');
      return;
    }
    try {
      const adminNdid = currentUser?.ndid || currentUser?.lcid || 'admin';
      const newVal = await toggleLessonVerified(lesson.id, !!lesson.isVerified, adminNdid);
      showToast(`Đã ${newVal ? 'phê duyệt chuẩn GDPT' : 'hủy nhãn duyệt'} bài học.`);
      
      // Cập nhật state
      setLessons((prev) =>
        prev.map((l) => (l.id === lesson.id ? { ...l, isVerified: newVal } : l))
      );
      if (inspectLesson && inspectLesson.id === lesson.id) {
        setInspectLesson({ ...inspectLesson, isVerified: newVal });
      }
    } catch (e: any) {
      showToast(e.message || 'Lỗi khi cập nhật trạng thái duyệt.');
    }
  };

  const handleDelete = async (lessonId: string) => {
    if (!window.confirm(`Xác nhận xóa vĩnh viễn bài học mã: ${lessonId}?`)) return;
    try {
      await deleteLearnLesson(lessonId);
      showToast('Đã xóa bài học thành công.');
      setLessons((prev) => prev.filter((l) => l.id !== lessonId));
      if (inspectLesson && inspectLesson.id === lessonId) {
        handleBackToList();
      }
    } catch (e: any) {
      showToast(e.message || 'Lỗi khi xóa bài học.');
    }
  };

  if (!isUserAdmin) {
    return (
      <div className="min-h-screen bg-transparent flex items-center justify-center p-4 font-['Nunito',sans-serif]">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 text-center border border-slate-200 shadow-xl space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <AlertCircle className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-black text-slate-900">Quyền Truy Cập Bị Giới Hạn</h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            Phân hệ Kiểm Duyệt Bài Học chỉ dành riêng cho Quản trị viên và Ban điều hành hệ thống.
          </p>
          <a
            href="/"
            className="inline-block px-5 py-2.5 bg-blue-600 text-white font-extrabold text-xs rounded-xl hover:bg-blue-700 transition"
          >
            Quay Về Trang Chủ
          </a>
        </div>
      </div>
    );
  }

  // GIAO DIỆN XEM CHI TIẾT ĐỂ DUYỆT BÀI HỌC THEO LINK MÃ BÀI (/admin/learn/:id)
  if (activeLessonId) {
    return (
      <div className="min-h-screen bg-transparent text-[#1e293b] font-['Nunito',sans-serif] pb-24">
        {toastMessage && (
          <div className="fixed top-20 right-6 z-50 bg-slate-900 text-white text-xs font-extrabold px-4 py-2.5 rounded-xl shadow-2xl animate-in fade-in slide-in-from-top-2">
            {toastMessage}
          </div>
        )}

        <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
          {/* Header Action Bar */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleBackToList}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Danh Sách Bài Học</span>
            </button>

            {inspectLesson && (
              <div className="flex items-center gap-2">
                <a
                  href={`/learn/${encodeURIComponent(inspectLesson.id)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-50 text-blue-600 hover:bg-blue-100 font-extrabold text-xs transition"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Xem giao diện học sinh</span>
                </a>

                <button
                  type="button"
                  onClick={() => handleToggleVerify(inspectLesson)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer ${
                    inspectLesson.isVerified
                      ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/25'
                  }`}
                >
                  {inspectLesson.isVerified ? (
                    <>
                      <XCircle className="w-4 h-4" />
                      <span>Hủy Nhãn Chuẩn</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Duyệt Đạt Chuẩn GDPT</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {inspectLoading ? (
            <div className="p-16 text-center bg-white rounded-3xl border border-slate-200 space-y-3">
              <RefreshCw className="w-8 h-8 text-blue-600 animate-spin mx-auto" />
              <p className="text-xs font-bold text-slate-500">Đang tải nội dung bài học từ hệ thống...</p>
            </div>
          ) : !inspectLesson ? (
            <div className="p-16 text-center bg-white rounded-3xl border border-slate-200 space-y-3">
              <BookOpen className="w-12 h-12 text-slate-300 mx-auto" />
              <h3 className="text-base font-extrabold text-slate-800">Không tìm thấy bài học</h3>
              <p className="text-xs text-slate-400">Mã bài học <code className="text-rose-600">{activeLessonId}</code> không tồn tại hoặc đã bị xóa.</p>
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
              {/* Metadata Header */}
              <div className="border-b border-slate-100 pb-5 space-y-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200/60">
                    {inspectLesson.subject}
                  </span>
                  <span className="text-[10px] font-extrabold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600">
                    Lớp {inspectLesson.grade}
                  </span>
                  {inspectLesson.isVerified ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-black px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-200">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      <span>ĐÃ DUYỆT ĐẠT CHUẨN</span>
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200">
                      Chờ duyệt
                    </span>
                  )}
                  <span className="text-[10px] font-mono text-slate-400 ml-auto">
                    ID: {inspectLesson.id}
                  </span>
                </div>

                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight leading-tight">
                  {inspectLesson.title}
                </h1>

                {inspectLesson.description && (
                  <p className="text-sm text-slate-600 leading-relaxed font-medium">
                    {inspectLesson.description}
                  </p>
                )}

                <div className="flex items-center gap-4 text-xs text-slate-500 font-semibold pt-2">
                  <span className="flex items-center gap-1.5">
                    <User className="w-4 h-4 text-slate-400" />
                    <span>Tác giả: <strong className="text-slate-800">{inspectLesson.authorName || inspectLesson.authorLcid}</strong></span>
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-slate-400" />
                    <span>Ngày đăng: {new Date(inspectLesson.createdAt).toLocaleDateString('vi-VN')}</span>
                  </span>
                </div>
              </div>

              {/* Body Content Blocks */}
              <div className="space-y-4">
                <div className="text-xs font-black uppercase tracking-wider text-slate-400">
                  Nội dung chi tiết bài giảng ({inspectLesson.blocks?.length || 0} phần)
                </div>

                {inspectLesson.blocks && inspectLesson.blocks.length > 0 ? (
                  <div className="space-y-4 bg-slate-50/50 p-4 sm:p-6 rounded-2xl border border-slate-100">
                    {inspectLesson.blocks.map((block) => (
                      <LearnBlockRenderer key={block.id} block={block} />
                    ))}
                  </div>
                ) : (
                  <div className="p-8 text-center bg-slate-50 rounded-2xl text-slate-400 text-xs">
                    Bài học này không có khối văn bản biên soạn (có thể chỉ đính kèm tài liệu tệp).
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // GIAO DIỆN DANH SÁCH BÀI HỌC CẦN DUYỆT (/admin/learn)
  const filteredList = lessons.filter((l) => {
    if (filterSubject !== 'all' && l.subject !== filterSubject) return false;
    if (filterStatus === 'verified' && !l.isVerified) return false;
    if (filterStatus === 'unverified' && l.isVerified) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const matchTitle = (l.title || '').toLowerCase().includes(q);
      const matchAuthor = (l.authorName || l.authorLcid || '').toLowerCase().includes(q);
      const matchId = (l.id || '').toLowerCase().includes(q);
      return matchTitle || matchAuthor || matchId;
    }
    return true;
  });

  return (
    <div className="min-h-screen bg-transparent text-[#1e293b] font-['Nunito',sans-serif] pb-24 selection:bg-[#dbeafe] selection:text-[#1d4ed8]">
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 bg-slate-900 text-white text-xs font-extrabold px-4 py-2.5 rounded-xl shadow-2xl animate-in fade-in slide-in-from-top-2">
          {toastMessage}
        </div>
      )}

      <div className="max-w-[1120px] mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* Banner Quản trị bài học */}
        <section
          className="reveal relative overflow-hidden rounded-[20px] p-8 sm:p-10 text-white shadow-lg shadow-blue-600/15"
          style={{ background: 'linear-gradient(135deg, #1d4ed8 0%, #3b82f6 55%, #93c5fd 130%)' }}
        >
          <div className="absolute right-[-50px] top-[-50px] w-[240px] h-[240px] rounded-full bg-white/10 pointer-events-none" />
          <div className="relative z-10 flex items-center justify-between gap-4 flex-wrap">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/15 backdrop-blur-md rounded-full text-xs font-extrabold text-blue-100 mb-2 border border-white/20">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
                <span>Cổng Quản Trị Khảo Thí &amp; Học Liệu</span>
              </div>
              <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-none text-white">
                Kiểm Duyệt Bài Học
              </h1>
              <p className="text-xs sm:text-sm font-semibold text-white/90 mt-2 max-w-2xl">
                Duyệt chuẩn nội dung bài học, gán nhãn Đạt chuẩn GDPT cho kho học liệu số LC Edu. Mọi thao tác kiểm duyệt đều mở trực tiếp theo link bài học.
              </p>
            </div>

            <div className="shrink-0 flex items-center gap-2">
              <a
                href="/admin/exam"
                className="px-4 py-2.5 rounded-[14px] bg-white text-[#1d4ed8] hover:bg-[#eff6ff] font-extrabold text-xs sm:text-sm shadow-md transition"
              >
                Sang Duyệt Khảo Thí
              </a>
            </div>
          </div>
        </section>

        {/* Thanh tìm kiếm & lọc */}
        <section className="bg-white rounded-[20px] p-5 shadow-sm border border-[rgba(30,41,59,0.08)] flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm theo tiêu đề, tác giả, mã bài học..."
              className="w-full pl-9 pr-4 py-2.5 bg-[#eff6ff] border border-[#bfdbfe] rounded-[14px] text-xs font-bold text-[#1e293b] placeholder-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#3b82f6]"
            />
          </div>

          <div className="w-36">
            <select
              value={filterStatus}
              onChange={(e: any) => setFilterStatus(e.target.value)}
              className="w-full px-3 py-2.5 bg-[#eff6ff] border border-[#bfdbfe] rounded-[14px] text-xs font-bold text-slate-700 cursor-pointer"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="verified">Đã duyệt chuẩn</option>
              <option value="unverified">Chưa duyệt</option>
            </select>
          </div>

          <button
            type="button"
            onClick={loadLessons}
            className="p-2.5 rounded-[14px] bg-slate-100 hover:bg-slate-200 text-slate-600 transition cursor-pointer"
            title="Tải lại danh sách"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </section>

        {/* Danh sách bài học */}
        <div className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <span className="text-sm font-black text-[#1e293b] flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#2563eb]" />
              <span>Danh mục bài học ({filteredList.length})</span>
            </span>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="bg-white rounded-[20px] p-5 border border-slate-200 shadow-xs animate-pulse space-y-3">
                  <div className="h-4 bg-slate-200 rounded w-1/3" />
                  <div className="h-5 bg-slate-200 rounded w-4/5" />
                  <div className="h-8 bg-slate-100 rounded-xl" />
                </div>
              ))}
            </div>
          ) : filteredList.length === 0 ? (
            <div className="p-16 text-center bg-white rounded-[20px] border border-[rgba(30,41,59,0.08)] text-slate-400 space-y-3 shadow-sm">
              <BookOpen className="w-12 h-12 text-slate-300 mx-auto" />
              <h4 className="text-base font-extrabold text-slate-700">Chưa có bài học nào trong hệ thống</h4>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                Khi giáo viên đăng bài giảng mới tại Cổng Biên Soạn, danh sách bài sẽ xuất hiện tại đây để Quản trị viên thẩm định và duyệt.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredList.map((lesson) => (
                <div
                  key={lesson.id}
                  className="bg-white rounded-[20px] p-5 border border-[rgba(30,41,59,0.08)] hover:border-[#3b82f6] shadow-[0_2px_8px_rgba(30,58,138,0.04)] hover:shadow-[0_8px_24px_rgba(59,130,246,0.12)] transition-all flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-[8px] bg-blue-50 text-blue-700 border border-blue-200/60">
                          {lesson.subject}
                        </span>
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-[8px] bg-slate-100 text-slate-600">
                          Lớp {lesson.grade}
                        </span>
                      </div>

                      {lesson.isVerified && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                          <ShieldCheck className="w-3 h-3 text-emerald-600" />
                          <span>Chuẩn</span>
                        </span>
                      )}
                    </div>

                    <h3 className="font-extrabold text-[#1e293b] text-base leading-snug line-clamp-2">
                      {lesson.title}
                    </h3>

                    <p className="text-xs text-[#64748b] line-clamp-2 font-medium">
                      {lesson.description || 'Chưa có mô tả bài học.'}
                    </p>

                    <div className="text-[11px] text-slate-500 font-semibold flex items-center justify-between pt-1">
                      <span className="truncate max-w-[140px]">Tác giả: {lesson.authorName || lesson.authorLcid}</span>
                      <span className="font-mono text-slate-400 text-[10px]">{lesson.id}</span>
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div className="pt-3 mt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleDelete(lesson.id)}
                      className="p-2 text-rose-500 hover:bg-rose-50 rounded-xl transition cursor-pointer"
                      title="Xóa bài học"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleVerify(lesson)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer ${
                          lesson.isVerified
                            ? 'bg-rose-50 text-rose-600 hover:bg-rose-100'
                            : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        }`}
                      >
                        {lesson.isVerified ? 'Hủy duyệt' : 'Duyệt'}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleNavigateToLesson(lesson.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow-sm transition cursor-pointer"
                      >
                        <span>Chi tiết</span>
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
