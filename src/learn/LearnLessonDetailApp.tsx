import React, { useState, useEffect, useRef } from 'react';
import type { LearnLesson, LearnLessonComment } from './types';
import { fetchLessonById, fetchLessonComments, addLessonComment, deleteLessonComment, updateLessonComment } from './services/learnService';
import { RichMediaRenderer } from '../status/components/RichMediaRenderer';
import { getUserAvatarUrl } from '../utils/avatarHelper';
import { printElementInIframe } from '../utils/printDocument';
import { LearnBlockRenderer } from './components/LearnBlockRenderer';
import { DocumentViewer } from './components/DocumentViewer';
import { LCRichEditor } from '../components/LCRichEditor';
import {
  ArrowLeft,
  Share2,
  Bookmark,
  MessageSquare,
  Send,
  User,
  Calendar,
  Sparkles,
  Printer,
  ChevronRight,
  Clock,
  BookOpen,
  FileText,
  Layers,
  FileQuestion,
  PlayCircle,
  ExternalLink,
  Award,
  Trash2,
  Edit2,
  Check,
  X as XIcon,
} from 'lucide-react';

interface LearnLessonDetailAppProps {
  lessonId: string;
}

export const LearnLessonDetailApp: React.FC<LearnLessonDetailAppProps> = ({ lessonId }) => {
  const [lesson, setLesson] = useState<LearnLesson | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [comments, setComments] = useState<LearnLessonComment[]>([]);
  const [commentInput, setCommentInput] = useState<string>('');
  const [submittingComment, setSubmittingComment] = useState<boolean>(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [viewTab, setViewTab] = useState<'blocks' | 'file'>('blocks');
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState<string>('');

  // Đọc thông tin người dùng từ localStorage / window.LCAccounts
  useEffect(() => {
    try {
      const rawUser = localStorage.getItem('nd_user');
      if (rawUser) {
        setCurrentUser(JSON.parse(rawUser));
      }
    } catch (_) {}
  }, []);

  // Nạp bài học & bình luận
  useEffect(() => {
    let isMounted = true;
    setLoading(true);

    Promise.all([fetchLessonById(lessonId), fetchLessonComments(lessonId)]).then(
      ([lessonData, commentsData]) => {
        if (isMounted) {
          setLesson(lessonData);
          setComments(commentsData);
          if (lessonData?.originalDocument?.displayMode === 'embed') {
            setViewTab('file');
          } else {
            setViewTab('blocks');
          }
          setLoading(false);
        }
      }
    );

    return () => {
      isMounted = false;
    };
  }, [lessonId]);

  const handleBack = () => {
    if (typeof window !== 'undefined' && (window as any).navigateToPath) {
      (window as any).navigateToPath('/learn');
    } else {
      window.location.href = '/learn';
    }
  };

  const handleSendComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentInput.trim() || !lesson) return;

    setSubmittingComment(true);
    try {
      const authorCodeId = currentUser?.codeId || currentUser?.uid || 'guest_user';
      const authorName = currentUser?.name || currentUser?.displayName || 'Học viên';
      const authorLcid = currentUser?.lcid || 'guest';
      const authorPhotoURL = currentUser?.photoURL || '';

      const newC = await addLessonComment(lesson.id, {
        authorCodeId,
        authorName,
        authorLcid,
        authorPhotoURL,
        content: commentInput.trim(),
      });

      setComments((prev) => [newC, ...prev]);
      setCommentInput('');
    } catch (err) {
      console.error('Lỗi khi gửi bình luận:', err);
    } finally {
      setSubmittingComment(false);
    }
  };

  const isOwner = currentUser?.adminLevel === 'owner' || currentUser?.role === 'owner';
  const isAdmin = isOwner || currentUser?.role === 'admin' || currentUser?.adminLevel === 'admin' || currentUser?.codeId === '0000';

  const handleDeleteComment = async (commentId: string) => {
    if (!lesson) return;
    if (!window.confirm('Bạn có chắc chắn muốn xóa bình luận này?')) return;
    try {
      await deleteLessonComment(lesson.id, commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    } catch (err) {
      console.error('Lỗi khi xóa bình luận:', err);
    }
  };

  const handleStartEdit = (c: LearnLessonComment) => {
    setEditingCommentId(c.id);
    setEditingContent(c.content);
  };

  const handleSaveEdit = async (commentId: string) => {
    if (!lesson || !editingContent.trim()) return;
    try {
      await updateLessonComment(lesson.id, commentId, editingContent.trim());
      setComments((prev) =>
        prev.map((c) => (c.id === commentId ? { ...c, content: editingContent.trim() } : c))
      );
      setEditingCommentId(null);
    } catch (err) {
      console.error('Lỗi khi cập nhật bình luận:', err);
    }
  };

  const printAreaRef = useRef<HTMLDivElement | null>(null);

  const handlePrint = () => {
    if (viewTab === 'file' && lesson?.originalDocument?.fileUrl) {
      window.open(lesson.originalDocument.fileUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    printElementInIframe(printAreaRef.current, lesson?.title || 'Bài giảng LC Edu');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-transparent flex items-center justify-center p-6">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 text-center max-w-sm w-full">
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-700">Đang nạp trang bài giảng...</p>
        </div>
      </div>
    );
  }

  if (!lesson) {
    return (
      <div className="min-h-screen bg-transparent flex items-center justify-center p-6">
        <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200 text-center max-w-md w-full">
          <BookOpen className="w-12 h-12 text-slate-400 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-slate-800">Không tìm thấy bài học</h2>
          <p className="text-xs text-slate-500 mt-1 mb-5">
            Bài học này có thể đã bị xóa hoặc đường dẫn chưa chính xác.
          </p>
          <button
            type="button"
            onClick={handleBack}
            className="px-4 py-2 bg-blue-600 text-white font-semibold text-xs rounded-xl shadow-sm hover:bg-blue-700 cursor-pointer"
          >
            Quay lại danh sách bài học
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-transparent py-6 px-3 sm:px-6">
      <div className="max-w-5xl mx-auto">
        {/* Navigation / Action bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4 print:hidden">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-white/80 backdrop-blur-md rounded-xl text-xs font-semibold text-slate-700 border border-slate-200/90 shadow-2xs hover:bg-white cursor-pointer active:scale-95"
            >
              <ArrowLeft className="w-4 h-4 text-slate-500" />
              <span>Quay lại</span>
            </button>

            {/* Chuyển đổi tab nếu bài học có kèm tệp gốc (DOCX / PPTX / PDF) */}
            {lesson.originalDocument && lesson.originalDocument.displayMode === 'both' && (
              <div className="flex bg-white/80 backdrop-blur-md p-1 rounded-xl border border-slate-200/90 shadow-2xs text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setViewTab('blocks')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg transition-all cursor-pointer ${
                    viewTab === 'blocks'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Bài Học A4</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewTab('file')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg transition-all cursor-pointer ${
                    viewTab === 'file'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Tài Liệu Gốc ({lesson.originalDocument.fileType.toUpperCase()})</span>
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {viewTab !== 'file' && (lesson.allowDownload || lesson.originalDocument?.allowDownload) && (
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-white/80 backdrop-blur-md rounded-xl text-xs font-semibold text-slate-700 border border-slate-200/90 shadow-2xs hover:bg-white cursor-pointer"
                title="In bài học hoặc lưu dưới dạng PDF"
              >
                <Printer className="w-4 h-4 text-slate-600" />
                <span className="hidden sm:inline">In / Xuất PDF</span>
              </button>
            )}
          </div>
        </div>

        {/* Khung Hiển Thị Tài Liệu: Tệp gốc hoặc Trang Word A4 */}
        {viewTab === 'file' && lesson.originalDocument ? (
          <div className="mb-8">
            <DocumentViewer
              fileUrl={lesson.originalDocument.fileUrl}
              fileName={lesson.originalDocument.fileName}
              fileType={lesson.originalDocument.fileType}
              allowDownload={!!lesson.originalDocument.allowDownload}
            />
          </div>
        ) : (
          /* Khung Docx Page Container (Bố cục tựa như trang Word A4 sang trọng) */
          <div
            ref={printAreaRef}
            className="bg-white/90 backdrop-blur-md rounded-2xl shadow-xs border border-slate-200/90 p-6 sm:p-12 md:p-16 mb-8 print:shadow-none print:border-none print:p-0"
          >
            {/* Header Metadata trang bài học */}
            <div className="border-b border-slate-200 pb-5 mb-6">
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                  {lesson.subject}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                  Khối {lesson.grade}
                </span>
                {lesson.schoolYear && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-teal-50 text-teal-700 border border-teal-200">
                    Niên khóa: {lesson.schoolYear}
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight leading-snug">
                {lesson.title}
              </h1>

              {lesson.description && (
                <p className="mt-2 text-sm sm:text-base text-slate-600 italic leading-relaxed">
                  {lesson.description}
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-500 font-medium">
                <div className="flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-slate-400" />
                  <span>Biên soạn: <strong className="text-slate-700">{lesson.authorName}</strong></span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>{new Date(lesson.updatedAt || lesson.createdAt).toLocaleDateString('vi-VN')}</span>
                </div>
              </div>
            </div>

            {/* Khung nội dung chính từng khối (Blocks) */}
            <article className="prose prose-slate max-w-none text-slate-800">
              {(lesson.blocks || []).map((block) => (
                <LearnBlockRenderer key={block.id} block={block} />
              ))}
            </article>
          </div>
        )}

        {/* BENTO CARD: Bài tập củng cố kiến thức (hiển thị ở cả tab PDF và tab Canvas) */}
        {lesson.attachedExams && lesson.attachedExams.length > 0 && (
          <div className="bg-white/90 backdrop-blur-md rounded-2xl shadow-xs border border-slate-200/90 p-6 sm:p-8 mb-8 print:hidden">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center">
                <Award className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Bài Tập Củng Cố Kiến Thức
                </h3>
                <p className="text-xs text-slate-500">
                  Luyện tập và kiểm tra ngay để nắm vững các nội dung vừa học
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {lesson.attachedExams.map((exam, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-2xl bg-gradient-to-br from-emerald-50/60 to-teal-50/40 border border-emerald-200/90 shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="px-2 py-0.5 rounded-lg text-xs font-mono font-bold bg-white text-emerald-700 border border-emerald-200 shadow-2xs">
                        Mã đề: {exam.examId}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100/80 text-emerald-800">
                        {exam.mode === 'exam' ? 'Kiểm tra tính điểm' : 'Luyện tập tự do'}
                      </span>
                    </div>

                    <h4 className="text-sm font-bold text-slate-900 mb-1">
                      {exam.title || `Bài tập mã ${exam.examId}`}
                    </h4>

                    {exam.description && (
                      <p className="text-xs text-slate-600 mb-3 italic leading-relaxed">
                        {exam.description}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-emerald-100 flex items-center justify-between">
                    <span className="text-[11px] text-slate-500 font-medium flex items-center gap-1">
                      <FileQuestion className="w-3.5 h-3.5 text-emerald-600" />
                      Hệ thống khảo thí LC Edu
                    </span>

                    <a
                      href={`/exam?id=${encodeURIComponent(exam.examId)}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-2xs active:scale-95 cursor-pointer"
                    >
                      <PlayCircle className="w-3.5 h-3.5" />
                      <span>Bắt Đầu Làm Bài</span>
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Khung Thảo luận & Bình luận (Comments) */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-300/80 p-5 sm:p-8 print:hidden">
          <div className="flex items-center justify-between mb-5 pb-3 border-b border-slate-200">
            <div className="flex items-center gap-2 text-base font-bold text-slate-800">
              <MessageSquare className="w-5 h-5 text-blue-600" />
              <span>Góc Thảo Luận & Hỏi Đáp ({comments.length})</span>
            </div>
          </div>

          {/* Form gửi bình luận */}
          <form onSubmit={handleSendComment} className="mb-6 space-y-3">
            <div className="bg-slate-50/70 p-1.5 rounded-2xl border border-slate-200">
              <LCRichEditor
                value={commentInput}
                onChange={setCommentInput}
                placeholder="Đặt câu hỏi hoặc chia sẻ ý kiến về bài học này (hỗ trợ công thức Toán, hình ảnh, tệp đính kèm)..."
                minHeight="100px"
                enableToolbar={true}
                enableImageUpload={true}
                enableFileUpload={true}
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submittingComment || !commentInput.trim()}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl shadow-xs cursor-pointer transition-all active:scale-95"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submittingComment ? 'Đang gửi...' : 'Gửi Thảo Luận'}</span>
              </button>
            </div>
          </form>

          {/* Danh sách bình luận */}
          <div className="space-y-4">
            {comments.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4 italic">
                Chưa có bình luận nào. Hãy là người đầu tiên đặt câu hỏi!
              </p>
            ) : (
              comments.map((c) => {
                const isAuthor = currentUser && (currentUser.codeId === c.authorCodeId || currentUser.lcid === c.authorLcid);
                const canDelete = isAuthor || isAdmin || isOwner;
                const canEdit = isAuthor;
                const isEditing = editingCommentId === c.id;

                return (
                  <div key={c.id} className="p-3.5 bg-slate-50/70 border border-slate-200/80 rounded-xl flex gap-3">
                    <a
                      href={`/status/${encodeURIComponent(c.authorLcid || '')}`}
                      className="shrink-0 hover:opacity-85 transition-opacity"
                      title="Xem trang cá nhân"
                    >
                      <img
                        src={getUserAvatarUrl(c.authorPhotoURL, c.authorName || c.authorLcid)}
                        alt={c.authorName || 'Avatar'}
                        className="w-8 h-8 rounded-full object-cover border border-slate-200"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = getUserAvatarUrl('', c.authorName || c.authorLcid);
                        }}
                      />
                    </a>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <a
                            href={`/status/${encodeURIComponent(c.authorLcid || '')}`}
                            className="text-xs font-bold text-slate-800 hover:text-blue-600 transition-colors truncate"
                          >
                            {c.authorName || 'Thành viên'}
                          </a>
                          {c.authorLcid && (
                            <span className="text-[10px] text-slate-400 font-mono">
                              {c.authorLcid}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-slate-400 shrink-0">
                            {new Date(c.createdAt).toLocaleTimeString('vi-VN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}{' '}
                            - {new Date(c.createdAt).toLocaleDateString('vi-VN')}
                          </span>
                          {canEdit && !isEditing && (
                            <button
                              type="button"
                              onClick={() => handleStartEdit(c)}
                              className="p-1 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                              title="Chỉnh sửa bình luận"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canDelete && !isEditing && (
                            <button
                              type="button"
                              onClick={() => handleDeleteComment(c.id)}
                              className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                              title="Xóa bình luận"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {isEditing ? (
                        <div className="space-y-2 mt-2">
                          <LCRichEditor
                            value={editingContent}
                            onChange={setEditingContent}
                            placeholder="Nhập nội dung chỉnh sửa..."
                            minRows={2}
                            enableToolbar={true}
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingCommentId(null)}
                              className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-200/60 rounded-lg font-medium cursor-pointer"
                            >
                              Hủy
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveEdit(c.id)}
                              className="px-3.5 py-1.5 text-xs bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold cursor-pointer"
                            >
                              Lưu thay đổi
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                          <RichMediaRenderer content={c.content} />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
