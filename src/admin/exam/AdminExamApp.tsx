import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldCheck,
  Search,
  CheckCircle2,
  XCircle,
  Eye,
  Trash2,
  ExternalLink,
  Flame,
  Clock,
  Layers,
  ArrowLeft,
  RefreshCw,
  AlertCircle,
  EyeOff,
  User,
  GraduationCap,
  BadgeCheck,
  List,
} from 'lucide-react';
import type { QuizRecord, AdminUser } from '../edu/types';
import {
  subscribeToQuizzesRealtime,
  toggleQuizVerified,
  toggleQuizHot,
  toggleQuizHidden,
  deleteQuizFromFirestore,
  fetchQuizById,
  subscribeToUsersRealtime,
  toggleUserTeacherVerification,
  promoteUserToTeacher,
} from '../edu/services/firebaseService';
import { getCurrentUserStored, isAdminOrAbove } from '../../utils/roleHierarchy';
import { ExamReader } from '../edu/components/ExamReader';
import { HideExamModal } from '../edu/components/modals/HideExamModal';
import { ExamInspectionModal } from '../edu/components/modals/ExamInspectionModal';
import { TeacherManagementTab } from '../edu/components/TeacherManagementTab';

interface AdminExamAppProps {
  currentPath?: string;
}

export const AdminExamApp: React.FC<AdminExamAppProps> = ({ currentPath = '/admin/exam' }) => {
  const [currentUser] = useState(() => getCurrentUserStored());
  const [activeTab, setActiveTab] = useState<'exams' | 'teachers'>('exams');
  const [quizzes, setQuizzes] = useState<QuizRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [isRealtime, setIsRealtime] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [filterSubject, setFilterSubject] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'verified' | 'unverified' | 'hot' | 'hidden'>('all');
  const [toastMessage, setToastMessage] = useState<string>('');
  const [hidingQuiz, setHidingQuiz] = useState<QuizRecord | null>(null);
  const [inspectingQuizModal, setInspectingQuizModal] = useState<QuizRecord | null>(null);

  // Danh sách giáo viên / người dùng phục vụ tab Duyệt Giáo Viên
  const [usersList, setUsersList] = useState<AdminUser[]>([]);
  const [isUsersLoading, setIsUsersLoading] = useState<boolean>(true);

  // Trích xuất mã đề thi nếu truy cập theo link /admin/exam/:examId hoặc ?id=...
  const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const pathId = currentPath.replace(/^\/admin\/exam\/?/, '').split('/')[0].split('?')[0].trim();
  const activeExamId = urlParams.get('id') || (pathId && pathId !== 'index.html' ? pathId : null);

  // Chi tiết đề thi đang xem duyệt
  const [inspectQuiz, setInspectQuiz] = useState<QuizRecord | null>(null);
  const [inspectLoading, setInspectLoading] = useState<boolean>(false);

  const isUserAdmin = isAdminOrAbove(currentUser);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3000);
  };

  // Lắng nghe realtime danh sách đề thi
  useEffect(() => {
    setLoading(true);
    let unsub: any = null;
    subscribeToQuizzesRealtime(
      (list) => {
        setQuizzes(list);
        setLoading(false);
        setIsRealtime(true);
      },
      (err) => {
        console.warn('Lỗi realtime đề thi admin:', err);
        setLoading(false);
      }
    ).then((u) => {
      unsub = u;
    });
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, []);

  // Lắng nghe realtime danh sách người dùng cho tab Duyệt Giáo Viên
  useEffect(() => {
    let unsubUsers: any = null;
    if (isUserAdmin) {
      subscribeToUsersRealtime(
        (remoteUsers) => {
          setUsersList(remoteUsers);
          setIsUsersLoading(false);
        },
        (err) => {
          console.warn('Lỗi realtime danh sách người dùng admin:', err);
          setIsUsersLoading(false);
        }
      ).then((u) => {
        unsubUsers = u;
      });
    } else {
      setIsUsersLoading(false);
    }
    return () => {
      if (typeof unsubUsers === 'function') unsubUsers();
    };
  }, [isUserAdmin]);

  // Hành động cấp / thu hồi tích xanh cho giáo viên
  const handleToggleTeacherVerification = async (userCodeId: string, currentStatus: boolean, userNdid: string) => {
    try {
      const adminNdid = currentUser?.ndid || currentUser?.lcid || 'Admin';
      const newStatus = await toggleUserTeacherVerification(userCodeId, currentStatus, adminNdid);
      showToast(
        newStatus
          ? `Đã cấp tích xanh giáo viên cho ${userNdid} thành công!`
          : `Đã thu hồi tích xanh của ${userNdid}.`
      );
    } catch (err: any) {
      showToast('Lỗi cập nhật xác thực giáo viên: ' + (err?.message || err));
    }
  };

  // Hành động nâng quyền / chuyển đổi vai trò Giáo viên
  const handlePromoteTeacher = async (userCodeId: string, isPromoting: boolean) => {
    try {
      await promoteUserToTeacher(userCodeId, isPromoting);
      showToast(isPromoting ? 'Đã nâng tài khoản lên Giáo viên!' : 'Đã chuyển tài khoản về Học sinh.');
    } catch (err: any) {
      showToast('Lỗi chuyển đổi quyền giáo viên: ' + (err?.message || err));
    }
  };

  // Khi có activeExamId trên link URL, nạp chi tiết đề thi để duyệt
  useEffect(() => {
    if (activeExamId) {
      setInspectLoading(true);
      fetchQuizById(activeExamId)
        .then((q) => {
          setInspectQuiz(q);
          setInspectLoading(false);
        })
        .catch(() => {
          setInspectQuiz(null);
          setInspectLoading(false);
        });
    } else {
      setInspectQuiz(null);
    }
  }, [activeExamId]);

  const handleNavigateToExam = (id: string) => {
    const target = `/admin/exam/${encodeURIComponent(id)}`;
    if (typeof window !== 'undefined' && (window as any).navigateToPath) {
      (window as any).navigateToPath(target);
    } else {
      window.location.href = target;
    }
  };

  const handleBackToList = () => {
    if (typeof window !== 'undefined' && (window as any).navigateToPath) {
      (window as any).navigateToPath('/admin/exam');
    } else {
      window.location.href = '/admin/exam';
    }
  };

  const handleToggleVerified = async (quiz: QuizRecord) => {
    if (!isUserAdmin) {
      showToast('Bạn không có quyền quản trị.');
      return;
    }
    try {
      const adminNdid = currentUser?.ndid || currentUser?.lcid || 'admin';
      const newVal = await toggleQuizVerified(quiz.id, !!quiz.isVerified, adminNdid);
      showToast(`Đã ${newVal ? 'phê duyệt chuẩn GDPT' : 'hủy nhãn duyệt'} đề thi.`);
      setQuizzes((prev) =>
        prev.map((q) => (q.id === quiz.id ? { ...q, isVerified: newVal } : q))
      );
      if (inspectQuiz && inspectQuiz.id === quiz.id) {
        setInspectQuiz({ ...inspectQuiz, isVerified: newVal });
      }
    } catch (e: any) {
      showToast(e.message || 'Lỗi khi cập nhật trạng thái duyệt.');
    }
  };

  const handleToggleHot = async (quiz: QuizRecord) => {
    try {
      const newVal = await toggleQuizHot(quiz.id, !!quiz.isHot);
      showToast(`Đã ${newVal ? 'gắn' : 'bỏ'} thẻ Nổi bật cho đề thi.`);
      setQuizzes((prev) =>
        prev.map((q) => (q.id === quiz.id ? { ...q, isHot: newVal } : q))
      );
      if (inspectQuiz && inspectQuiz.id === quiz.id) {
        setInspectQuiz({ ...inspectQuiz, isHot: newVal });
      }
    } catch (e: any) {
      showToast(e.message || 'Lỗi cập nhật nổi bật.');
    }
  };

  const handleDelete = async (quizId: string) => {
    if (!window.confirm(`Xác nhận xóa vĩnh viễn đề thi mã: ${quizId}?`)) return;
    try {
      await deleteQuizFromFirestore(quizId);
      showToast('Đã xóa đề thi khỏi hệ thống.');
      setQuizzes((prev) => prev.filter((q) => q.id !== quizId));
      if (inspectQuiz && inspectQuiz.id === quizId) {
        handleBackToList();
      }
    } catch (e: any) {
      showToast(e.message || 'Lỗi khi xóa đề thi.');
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
            Phân hệ Quản Trị Khảo Thí chỉ dành riêng cho Quản trị viên và Ban điều hành hệ thống.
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

  // 1. GIAO DIỆN XEM NỘI DUNG & DUYỆT ĐỀ THEO LINK MÃ ĐỀ (/admin/exam/:id)
  if (activeExamId) {
    const qData = inspectQuiz?.quizData || (inspectQuiz as any);
    const questions = qData?.questions || inspectQuiz?.questions || [];
    const passages = qData?.passages || inspectQuiz?.passages || [];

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
              <span>Danh Sách Đề Thi</span>
            </button>

            {inspectQuiz && (
              <div className="flex items-center gap-2">
                <a
                  href={`/exam/?id=${encodeURIComponent(inspectQuiz.id)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-50 text-blue-600 hover:bg-blue-100 font-extrabold text-xs transition"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Phòng thi học sinh</span>
                </a>

                <button
                  type="button"
                  onClick={() => handleToggleHot(inspectQuiz)}
                  className={`p-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                    inspectQuiz.isHot ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500 hover:bg-amber-50 hover:text-amber-600'
                  }`}
                  title={inspectQuiz.isHot ? 'Bỏ nổi bật' : 'Gắn thẻ nổi bật'}
                >
                  <Flame className="w-4 h-4 fill-current" />
                </button>

                <button
                  type="button"
                  onClick={() => handleToggleVerified(inspectQuiz)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer ${
                    inspectQuiz.isVerified
                      ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/25'
                  }`}
                >
                  {inspectQuiz.isVerified ? (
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
              <p className="text-xs font-bold text-slate-500">Đang đọc toàn văn đề thi...</p>
            </div>
          ) : !inspectQuiz ? (
            <div className="p-16 text-center bg-white rounded-3xl border border-slate-200 space-y-3">
              <AlertCircle className="w-12 h-12 text-slate-300 mx-auto" />
              <h3 className="text-base font-extrabold text-slate-800">Không tìm thấy đề thi</h3>
              <p className="text-xs text-slate-400">Mã đề <code className="text-rose-600">{activeExamId}</code> không tồn tại trên hệ thống.</p>
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
              {/* Metadata */}
              <div className="border-b border-slate-100 pb-5 space-y-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200/60">
                    {inspectQuiz.subject || qData?.subject || 'Môn học'}
                  </span>
                  {(inspectQuiz.grade || qData?.grade) && (
                    <span className="text-[10px] font-extrabold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600">
                      Khối {inspectQuiz.grade || qData?.grade}
                    </span>
                  )}
                  {inspectQuiz.isVerified ? (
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
                    Mã đề: {inspectQuiz.id}
                  </span>
                </div>

                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight leading-tight">
                  {inspectQuiz.title || qData?.title || 'Đề thi không có tiêu đề'}
                </h1>

                <div className="flex items-center gap-4 text-xs text-slate-500 font-semibold pt-1 flex-wrap">
                  <span className="flex items-center gap-1.5">
                    <User className="w-4 h-4 text-slate-400" />
                    <span>Tác giả: <strong className="text-slate-800">{inspectQuiz.author || qData?.author || 'Giáo viên'}</strong></span>
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-slate-400" />
                    <span>Thời gian: {inspectQuiz.matrixDuration || inspectQuiz.duration || 45} phút</span>
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-slate-400" />
                    <span>Số câu hỏi: {questions.length} câu</span>
                  </span>
                </div>
              </div>

              {/* Trình hiển thị nội dung câu hỏi để duyệt */}
              <div className="space-y-4">
                <ExamReader
                  examId={inspectQuiz.id}
                  quizTitle={inspectQuiz.title || qData?.title || 'Đề thi'}
                  questions={questions}
                  passages={passages}
                  author={inspectQuiz.author || qData?.author}
                  school={inspectQuiz.school || qData?.school}
                  duration={inspectQuiz.matrixDuration || inspectQuiz.duration || 45}
                  fullDuration={inspectQuiz.fullDuration || 90}
                  allowShuffle={false}
                  allowReview={true}
                  isSimulation={true}
                  isInspectionMode={true}
                  attachedDocument={inspectQuiz.attachedDocument || qData?.attachedDocument}
                  examDisplayMode={inspectQuiz.examDisplayMode || qData?.examDisplayMode}
                  examVariants={inspectQuiz.examVariants || qData?.examVariants}
                  variantShuffleMode={inspectQuiz.variantShuffleMode || qData?.variantShuffleMode}
                  linkedLessonId={inspectQuiz.linkedLessonId || qData?.linkedLessonId}
                  linkedLessonTitle={inspectQuiz.linkedLessonTitle || qData?.linkedLessonTitle}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // 2. GIAO DIỆN DANH SÁCH ĐỀ THI (/admin/exam)
  const filteredList = quizzes.filter((q) => {
    const qd = q.quizData || (q as any);
    const sub = (q.subject || qd.subject || '').toLowerCase();
    if (filterSubject !== 'all' && !sub.includes(filterSubject.toLowerCase())) return false;
    if (filterStatus === 'verified' && !q.isVerified) return false;
    if (filterStatus === 'unverified' && q.isVerified) return false;
    if (filterStatus === 'hot' && !q.isHot) return false;
    if (filterStatus === 'hidden' && !q.isHidden) return false;
    if (searchTerm.trim()) {
      const kw = searchTerm.toLowerCase();
      const matchTitle = (q.title || qd.title || '').toLowerCase().includes(kw);
      const matchId = (q.id || '').toLowerCase().includes(kw);
      const matchAuthor = (q.author || qd.author || '').toLowerCase().includes(kw);
      return matchTitle || matchId || matchAuthor;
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

      {hidingQuiz && (
        <HideExamModal
          isOpen={!!hidingQuiz}
          quiz={hidingQuiz}
          onClose={() => setHidingQuiz(null)}
          onConfirm={(id, isHidden, hideLevel, allowTakeWhenHidden) => {
            toggleQuizHidden(id, !!hidingQuiz.isHidden, hideLevel, allowTakeWhenHidden, isHidden);
            setQuizzes((prev) =>
              prev.map((q) => (q.id === id ? { ...q, isHidden, hideLevel, allowTakeWhenHidden } : q))
            );
            showToast(isHidden ? 'Đã tạm ẩn đề thi.' : 'Đã công khai lại đề thi.');
          }}
        />
      )}

      {inspectingQuizModal && (
        <ExamInspectionModal
          isOpen={true}
          quiz={inspectingQuizModal}
          onClose={() => setInspectingQuizModal(null)}
          onToggleVerified={handleToggleVerified}
          onToggleHot={handleToggleHot}
          isAdmin={isUserAdmin}
        />
      )}

      <div className="max-w-[1120px] mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* Banner Quản trị đề thi */}
        <section
          className="reveal relative overflow-hidden rounded-[20px] p-8 sm:p-10 text-white shadow-lg shadow-blue-600/15"
          style={{ background: 'linear-gradient(135deg, #1d4ed8 0%, #3b82f6 55%, #93c5fd 130%)' }}
        >
          <div className="absolute right-[-50px] top-[-50px] w-[240px] h-[240px] rounded-full bg-white/10 pointer-events-none" />
          <div className="relative z-10 flex items-center justify-between gap-4 flex-wrap">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/15 backdrop-blur-md rounded-full text-xs font-extrabold text-blue-100 mb-2 border border-white/20">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
                <span>Cổng Quản Trị Khảo Thí &amp; Đề Thi</span>
              </div>
              <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-none text-white">
                Kiểm Duyệt Khảo Thí
              </h1>
            </div>

            <div className="shrink-0 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (window.history.length > 1) {
                    window.history.back();
                  } else if (typeof (window as any).navigateTo === 'function') {
                    (window as any).navigateTo('/admin/hub');
                  } else {
                    window.location.href = '/admin/hub';
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[14px] bg-white/15 hover:bg-white/25 text-white font-extrabold text-xs sm:text-sm border border-white/25 backdrop-blur-md transition cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Quay lại</span>
              </button>
              <a
                href="/admin/learn"
                className="px-4 py-2.5 rounded-[14px] bg-white text-[#1d4ed8] hover:bg-[#eff6ff] font-extrabold text-xs sm:text-sm shadow-md transition"
              >
                Sang Duyệt Bài Học
              </a>
            </div>
          </div>
        </section>

        {/* Tab chuyển đổi: Kiểm Duyệt Đề Thi & Xác Thực Giáo Viên */}
        <div className="bg-white p-1.5 rounded-[18px] border border-slate-200/90 shadow-sm flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('exams')}
            className={`flex items-center gap-2 px-4 py-2 rounded-[12px] font-extrabold text-xs sm:text-sm transition cursor-pointer ${
              activeTab === 'exams'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Kiểm Duyệt Đề Thi</span>
            <span
              className={`ml-1 px-2 py-0.5 rounded-full text-[10px] font-black ${
                activeTab === 'exams' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              {quizzes.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('teachers')}
            className={`flex items-center gap-2 px-4 py-2 rounded-[12px] font-extrabold text-xs sm:text-sm transition cursor-pointer ${
              activeTab === 'teachers'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <BadgeCheck className="w-4 h-4 text-emerald-400" />
            <span>Xác Thực Giáo Viên</span>
            <span
              className={`ml-1 px-2 py-0.5 rounded-full text-[10px] font-black ${
                activeTab === 'teachers' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              {usersList.filter((u) => u.isVerifiedTeacher || u.teacherTier === 'verified').length}
            </span>
          </button>
        </div>

        {/* NỘI DUNG THEO TAB ĐANG CHỌN */}
        {activeTab === 'teachers' ? (
          <TeacherManagementTab
            users={usersList}
            currentAdmin={currentUser}
            onToggleVerification={handleToggleTeacherVerification}
            onPromoteTeacher={handlePromoteTeacher}
            isLoading={isUsersLoading}
          />
        ) : (
          <>
            {/* Thanh tìm kiếm & lọc */}
            <section className="bg-white rounded-[20px] p-5 shadow-sm border border-[rgba(30,41,59,0.08)] flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[240px]">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Tìm theo tiêu đề, tác giả, mã đề..."
                  className="w-full pl-9 pr-4 py-2.5 bg-[#eff6ff] border border-[#bfdbfe] rounded-[14px] text-xs font-bold text-[#1e293b] placeholder-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#3b82f6]"
                />
              </div>

              <div className="w-40">
                <select
                  value={filterStatus}
                  onChange={(e: any) => setFilterStatus(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#eff6ff] border border-[#bfdbfe] rounded-[14px] text-xs font-bold text-slate-700 cursor-pointer"
                >
                  <option value="all">Tất cả trạng thái</option>
                  <option value="verified">Đã duyệt chuẩn</option>
                  <option value="unverified">Chưa duyệt</option>
                  <option value="hot">Đề nổi bật</option>
                  <option value="hidden">Đang ẩn</option>
                </select>
              </div>
            </section>

            {/* Danh sách đề thi */}
            <div className="space-y-4">
              <div className="flex items-center justify-between px-1">
                <span className="text-sm font-black text-[#1e293b] flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#2563eb]" />
                  <span>Kho đề thi hệ thống ({filteredList.length})</span>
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
                  <AlertCircle className="w-12 h-12 text-slate-300 mx-auto" />
                  <h4 className="text-base font-extrabold text-slate-700">Chưa tìm thấy đề thi phù hợp</h4>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    Vui lòng xóa bộ lọc hoặc tìm kiếm theo từ khóa khác.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredList.map((quiz) => {
                    const qd = quiz.quizData || (quiz as any);
                    const title = quiz.title || qd.title || 'Đề thi';
                    const subject = quiz.subject || qd.subject || '';
                    const grade = quiz.grade || qd.grade || '';
                    const author = quiz.author || qd.author || '';
                    const duration = quiz.matrixDuration || quiz.duration || 45;
                    const qCount = (qd.questions || quiz.questions || []).length;

                    return (
                      <div
                        key={quiz.id}
                        className="bg-white rounded-[20px] p-5 border border-[rgba(30,41,59,0.08)] hover:border-[#3b82f6] shadow-[0_2px_8px_rgba(30,58,138,0.04)] hover:shadow-[0_8px_24px_rgba(59,130,246,0.12)] transition-all flex flex-col justify-between"
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {subject && (
                                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-[8px] bg-blue-50 text-blue-700 border border-blue-200/60">
                                  {subject}
                                </span>
                              )}
                              {grade && (
                                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-[8px] bg-slate-100 text-slate-600">
                                  Khối {grade}
                                </span>
                              )}
                              {quiz.isHidden && (
                                <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                                  Đang ẩn
                                </span>
                              )}
                            </div>

                            {quiz.isVerified && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                                <ShieldCheck className="w-3 h-3 text-emerald-600" />
                                <span>Chuẩn</span>
                              </span>
                            )}
                          </div>

                          <h3 className="font-extrabold text-[#1e293b] text-base leading-snug line-clamp-2">
                            {title}
                          </h3>

                          <div className="flex items-center gap-3 text-xs text-slate-500 font-bold">
                            <span className="flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-blue-600" />
                              <span>{duration}p</span>
                            </span>
                            <span>•</span>
                            <span className="flex items-center gap-1">
                              <Layers className="w-3.5 h-3.5 text-indigo-600" />
                              <span>{qCount} câu</span>
                            </span>
                          </div>

                          <div className="text-[11px] text-slate-500 font-semibold flex items-center justify-between pt-1">
                            <span className="truncate max-w-[140px]">Tác giả: {author || 'Giáo viên'}</span>
                            <span className="font-mono text-slate-400 text-[10px]">{quiz.id}</span>
                          </div>
                        </div>

                        {/* Actions Bar */}
                        <div className="pt-3 mt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDelete(quiz.id)}
                              className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                              title="Xóa đề thi"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setHidingQuiz(quiz)}
                              className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition cursor-pointer"
                              title="Cài đặt ẩn đề"
                            >
                              <EyeOff className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleHot(quiz)}
                              className={`p-1.5 rounded-lg transition cursor-pointer ${quiz.isHot ? 'text-amber-500' : 'text-slate-300 hover:text-amber-500'}`}
                              title="Gắn nổi bật"
                            >
                              <Flame className="w-4 h-4 fill-current" />
                            </button>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setInspectingQuizModal(quiz)}
                              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-black transition cursor-pointer shadow-sm ${
                                quiz.isVerified
                                  ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                                  : 'bg-blue-600 hover:bg-blue-700 text-white'
                              }`}
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>{quiz.isVerified ? 'Đã duyệt' : 'Duyệt'}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
