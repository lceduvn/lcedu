import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  X,
  BookOpen,
  Filter,
  CheckCircle2,
  ArrowRight,
  Loader2,
  Calendar,
  User,
  ExternalLink,
} from 'lucide-react';
import type { LearnLesson } from '../../../../learn/types';
import { fetchLearnLessons } from '../../../../learn/services/learnService';

interface LessonPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectLesson: (lesson: {
    lessonId: string;
    title: string;
    subject?: string;
    grade?: string;
  }) => void;
  currentLinkedLessonId?: string;
}

export const LessonPickerModal: React.FC<LessonPickerModalProps> = ({
  isOpen,
  onClose,
  onSelectLesson,
  currentLinkedLessonId,
}) => {
  const [lessons, setLessons] = useState<LearnLesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('all');
  const [selectedGrade, setSelectedGrade] = useState('all');

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    fetchLearnLessons()
      .then((items) => {
        // Lọc bỏ bài học ẩn hoặc chưa công khai
        const validLessons = items.filter((l) => !l.isHidden);
        setLessons(validLessons);
      })
      .catch((err) => {
        console.error('[LessonPickerModal] Fetch error:', err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [isOpen]);

  // Extract subjects and grades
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

  // Filtered lessons
  const filteredLessons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return lessons.filter((lesson) => {
      const subj = (lesson.subject || '').toLowerCase();
      const grd = (lesson.grade || '').toLowerCase();

      if (selectedSubject !== 'all' && subj !== selectedSubject.toLowerCase()) return false;
      if (selectedGrade !== 'all' && grd !== selectedGrade.toLowerCase()) return false;

      if (!q) return true;

      const title = (lesson.title || '').toLowerCase();
      const id = (lesson.id || '').toLowerCase();
      const author = (lesson.authorName || '').toLowerCase();
      const desc = (lesson.description || '').toLowerCase();

      return title.includes(q) || id.includes(q) || author.includes(q) || desc.includes(q);
    });
  }, [lessons, searchQuery, selectedSubject, selectedGrade]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100070] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-4 sm:p-6 border-b border-slate-100 flex items-center justify-between gap-3 bg-gradient-to-r from-slate-50 via-white to-violet-50/40">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-violet-600 text-white flex items-center justify-center shadow-md shadow-violet-500/20 shrink-0">
              <BookOpen size={22} />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-800">
                Chọn Bài Học Lý Thuyết Từ /learn
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                Tìm kiếm bài học lý thuyết có sẵn trên hệ thống để liên kết với đề kiểm tra này
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* Search & Filters Box — Khung tìm to */}
        <div className="p-4 sm:p-5 border-b border-slate-100 bg-slate-50/60 space-y-3">
          {/* Big search input */}
          <div className="relative">
            <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Nhập tên bài học, mã bài học (#{id}), môn học, khối lớp, tác giả..."
              className="w-full pl-12 pr-10 py-3 bg-white rounded-2xl border border-slate-200 text-sm font-bold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-violet-500 shadow-xs"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={16} />
              </button>
            )}
          </div>

          {/* Filter Chips */}
          <div className="flex items-center gap-2 flex-wrap text-xs">
            <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1">
              <Filter size={12} />
              <span>Bộ lọc:</span>
            </span>

            {/* Subject dropdown */}
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 focus:outline-none focus:ring-1 focus:ring-violet-500 cursor-pointer"
            >
              <option value="all">Tất cả môn</option>
              {subjects.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>

            {/* Grade dropdown */}
            <select
              value={selectedGrade}
              onChange={(e) => setSelectedGrade(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 focus:outline-none focus:ring-1 focus:ring-violet-500 cursor-pointer"
            >
              <option value="all">Tất cả khối lớp</option>
              {grades.map((g) => (
                <option key={g} value={g}>Khối {g}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Lessons List Container */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2.5 min-h-[300px]">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-400 gap-3">
              <Loader2 size={32} className="animate-spin text-violet-600" />
              <p className="text-xs font-bold">Đang tải danh sách bài học từ /learn...</p>
            </div>
          ) : filteredLessons.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-400 text-center gap-2">
              <BookOpen size={44} className="text-slate-300 stroke-1" />
              <p className="text-sm font-bold text-slate-700">Không tìm thấy bài học phù hợp</p>
              <p className="text-xs text-slate-400 max-w-sm">
                Vui lòng thử tìm với từ khóa khác hoặc kiểm tra xem bài học đã được xuất bản trên /learn chưa.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredLessons.map((lesson) => {
                const isCurrent = currentLinkedLessonId === lesson.id;
                const subj = lesson.subject || 'Chung';
                const grd = lesson.grade || 'Tự do';
                const blocksCount = lesson.blocks?.length || 0;

                return (
                  <div
                    key={lesson.id}
                    className={`p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 text-left ${
                      isCurrent
                        ? 'bg-violet-50/60 border-violet-300 shadow-sm'
                        : 'bg-white hover:bg-violet-50/20 border-slate-200 hover:border-violet-300 hover:shadow-md'
                    }`}
                  >
                    <div className="space-y-2">
                      {/* Top Badges */}
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold bg-slate-100 text-slate-700 border border-slate-200">
                          #{lesson.id}
                        </span>
                        <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-violet-50 text-violet-700 border border-violet-200">
                          {subj} • Khối {grd}
                        </span>
                        {lesson.originalDocument && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-50 text-blue-700 uppercase">
                            .{lesson.originalDocument.fileType || 'Docx'}
                          </span>
                        )}
                      </div>

                      {/* Title */}
                      <h4 className="text-sm font-extrabold text-slate-800 line-clamp-2 leading-snug">
                        {lesson.title || `Bài học mã ${lesson.id}`}
                      </h4>

                      {/* Description */}
                      {lesson.description && (
                        <p className="text-xs text-slate-500 line-clamp-2 font-medium">
                          {lesson.description}
                        </p>
                      )}

                      {/* Metadata */}
                      <div className="flex items-center gap-3 text-xs text-slate-400 font-semibold pt-1">
                        <span className="flex items-center gap-1">
                          <User size={12} className="text-slate-500" />
                          <span className="truncate max-w-[140px]">{lesson.authorName || lesson.authorLcid}</span>
                        </span>
                        <span>•</span>
                        <span>{blocksCount} khối nội dung</span>
                      </div>
                    </div>

                    {/* Bottom Action */}
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                      <a
                        href={`/learn/${encodeURIComponent(lesson.id)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-bold text-slate-500 hover:text-violet-600 underline flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span>Xem bài học</span>
                        <ExternalLink size={11} />
                      </a>

                      {isCurrent ? (
                        <span className="text-xs font-bold text-violet-600 inline-flex items-center gap-1 bg-violet-100/70 px-2.5 py-1 rounded-xl">
                          <CheckCircle2 size={13} className="text-violet-600" />
                          <span>Đang liên kết</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectLesson({
                              lessonId: lesson.id,
                              title: lesson.title || lesson.id,
                              subject: lesson.subject,
                              grade: lesson.grade,
                            });
                            onClose();
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
                        >
                          <span>Chọn liên kết</span>
                          <ArrowRight size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3.5 sm:p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between text-xs text-slate-500">
          <span>
            Tìm thấy <strong>{filteredLessons.length}</strong> bài học phù hợp
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold transition-colors cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
