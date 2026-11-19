import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  X,
  GraduationCap,
  Clock,
  Layers,
  CheckCircle2,
  ShieldCheck,
  Flame,
  ArrowRight,
  Loader2,
  Filter,
} from 'lucide-react';
import type { QuizRecord } from '../../admin/edu/types';
import { subscribeToQuizzesRealtime } from '../../admin/edu/services/firebaseService';

interface ExamPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectExam: (exam: {
    examId: string;
    title: string;
    mode?: 'practice' | 'exam';
    description?: string;
  }) => void;
  alreadyLinkedExamIds?: string[];
}

export const ExamPickerModal: React.FC<ExamPickerModalProps> = ({
  isOpen,
  onClose,
  onSelectExam,
  alreadyLinkedExamIds = [],
}) => {
  const [quizzes, setQuizzes] = useState<QuizRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('all');
  const [selectedGrade, setSelectedGrade] = useState('all');
  const [selectedMode, setSelectedMode] = useState<'practice' | 'exam'>('practice');

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    let unsub: (() => void) | null = null;
    subscribeToQuizzesRealtime(
      (items) => {
        // Lọc bỏ các đề nháp hoặc đề ẩn triệt để
        const validExams = items.filter((q) => !q.isDraft && q.status !== 'draft');
        setQuizzes(validExams);
        setLoading(false);
      },
      () => {
        setLoading(false);
      }
    ).then((u) => {
      unsub = u;
    });

    return () => {
      if (unsub) unsub();
    };
  }, [isOpen]);

  // Extract available subjects and grades
  const subjects = useMemo(() => {
    const set = new Set<string>();
    quizzes.forEach((q) => {
      const s = q.subject || q.quizData?.subject;
      if (s) set.add(s);
    });
    return Array.from(set).sort();
  }, [quizzes]);

  const grades = useMemo(() => {
    const set = new Set<string>();
    quizzes.forEach((q) => {
      const g = q.grade || q.class || q.quizData?.grade || q.quizData?.class;
      if (g) set.add(g);
    });
    return Array.from(set).sort();
  }, [quizzes]);

  // Filtered exams
  const filteredExams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return quizzes.filter((exam) => {
      const examSub = (exam.subject || exam.quizData?.subject || '').toLowerCase();
      const examGrade = (exam.grade || exam.class || exam.quizData?.grade || exam.quizData?.class || '').toLowerCase();

      if (selectedSubject !== 'all' && examSub !== selectedSubject.toLowerCase()) return false;
      if (selectedGrade !== 'all' && examGrade !== selectedGrade.toLowerCase()) return false;

      if (!q) return true;

      const title = (exam.title || exam.quizData?.title || '').toLowerCase();
      const id = (exam.id || '').toLowerCase();
      const author = (exam.author || '').toLowerCase();
      const desc = (exam.description || '').toLowerCase();

      return title.includes(q) || id.includes(q) || author.includes(q) || desc.includes(q);
    });
  }, [quizzes, searchQuery, selectedSubject, selectedGrade]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100070] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-4 sm:p-6 border-b border-slate-100 flex items-center justify-between gap-3 bg-gradient-to-r from-slate-50 via-white to-blue-50/30">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0">
              <GraduationCap size={22} />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-800">
                Chọn Đề Kiểm Tra Từ Cổng Khảo Thí (/exam)
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                Tìm kiếm và liên kết đề thi có sẵn trên hệ thống vào bài học lý thuyết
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
              placeholder="Nhập tên đề thi, mã đề (ID), môn học, khối lớp, tác giả..."
              className="w-full pl-12 pr-10 py-3 bg-white rounded-2xl border border-slate-200 text-sm font-bold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 shadow-xs"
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

          {/* Filter Chips & Mode selector */}
          <div className="flex items-center justify-between gap-3 flex-wrap text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1">
                <Filter size={12} />
                <span>Bộ lọc:</span>
              </span>

              {/* Subject dropdown */}
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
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
                className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
              >
                <option value="all">Tất cả khối lớp</option>
                {grades.map((g) => (
                  <option key={g} value={g}>Khối {g}</option>
                ))}
              </select>
            </div>

            {/* Default mode when linked */}
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-slate-500">Chế độ mặc định:</span>
              <div className="flex bg-slate-200/70 p-0.5 rounded-xl text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setSelectedMode('practice')}
                  className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                    selectedMode === 'practice' ? 'bg-white text-emerald-700 shadow-2xs font-extrabold' : 'text-slate-600'
                  }`}
                >
                  Luyện tập
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMode('exam')}
                  className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                    selectedMode === 'exam' ? 'bg-white text-blue-700 shadow-2xs font-extrabold' : 'text-slate-600'
                  }`}
                >
                  Kiểm tra
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Exams List Container */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2.5 min-h-[300px]">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-400 gap-3">
              <Loader2 size={32} className="animate-spin text-blue-600" />
              <p className="text-xs font-bold">Đang tải danh sách đề thi từ Cổng Khảo thí...</p>
            </div>
          ) : filteredExams.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-400 text-center gap-2">
              <GraduationCap size={44} className="text-slate-300 stroke-1" />
              <p className="text-sm font-bold text-slate-700">Không tìm thấy đề thi phù hợp</p>
              <p className="text-xs text-slate-400 max-w-sm">
                Vui lòng thử tìm với từ khóa khác hoặc kiểm tra xem đề thi đã được xuất bản trên /exam chưa.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredExams.map((exam) => {
                const isAlreadyLinked = alreadyLinkedExamIds.includes(exam.id);
                const qCount = exam.questions?.length || exam.quizData?.questions?.length || 0;
                const duration = exam.duration || exam.matrixDuration || exam.quizData?.duration || 45;
                const subj = exam.subject || exam.quizData?.subject || 'Chung';
                const grd = exam.grade || exam.class || exam.quizData?.grade || exam.quizData?.class || 'Tự do';

                return (
                  <div
                    key={exam.id}
                    className={`p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 text-left ${
                      isAlreadyLinked
                        ? 'bg-slate-50 border-slate-200 opacity-60'
                        : 'bg-white hover:bg-blue-50/30 border-slate-200 hover:border-blue-400 hover:shadow-md'
                    }`}
                  >
                    <div className="space-y-2">
                      {/* Top Badges */}
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold bg-slate-100 text-slate-700 border border-slate-200">
                            #{exam.id}
                          </span>
                          <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                            {subj} • Khối {grd}
                          </span>
                          {exam.isVerified && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-200">
                              <ShieldCheck size={11} />
                              <span>Chuẩn</span>
                            </span>
                          )}
                          {exam.isHot && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-700 text-[10px] font-bold border border-amber-200">
                              <Flame size={11} />
                              <span>Hot</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Title */}
                      <h4 className="text-sm font-extrabold text-slate-800 line-clamp-2 leading-snug">
                        {exam.title || exam.quizData?.title || `Đề thi mã ${exam.id}`}
                      </h4>

                      {/* Description */}
                      {exam.description && (
                        <p className="text-xs text-slate-500 line-clamp-2 font-medium">
                          {exam.description}
                        </p>
                      )}

                      {/* Metadata */}
                      <div className="flex items-center gap-3 text-xs text-slate-400 font-semibold pt-1">
                        <span className="flex items-center gap-1">
                          <Clock size={12} className="text-blue-600" />
                          <span>{duration} phút</span>
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Layers size={12} className="text-indigo-600" />
                          <span>{qCount} câu</span>
                        </span>
                        {exam.author && (
                          <>
                            <span>•</span>
                            <span className="truncate max-w-[120px]">{exam.author}</span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Bottom Action */}
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                      <a
                        href={`/exam?id=${encodeURIComponent(exam.id)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-bold text-slate-500 hover:text-blue-600 underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        Xem thử đề
                      </a>

                      {isAlreadyLinked ? (
                        <span className="text-xs font-bold text-slate-400 inline-flex items-center gap-1">
                          <CheckCircle2 size={13} className="text-emerald-500" />
                          <span>Đã liên kết</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectExam({
                              examId: exam.id,
                              title: exam.title || exam.quizData?.title || exam.id,
                              mode: selectedMode,
                              description: exam.description,
                            });
                            onClose();
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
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
            Tìm thấy <strong>{filteredExams.length}</strong> đề thi phù hợp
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
