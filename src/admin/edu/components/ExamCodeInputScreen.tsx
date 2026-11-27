import React, { useState, useEffect } from 'react';
import { ArrowRight, KeyRound, Loader2, AlertCircle, BookOpen, GraduationCap, Clock, Hash } from 'lucide-react';
import { fetchQuizById } from '../services/firebaseService';
import type { QuizRecord } from '../types';

const SUBJECT_TABS = [
  { label: 'Tất cả', value: '' },
  { label: 'Toán', value: 'toán' },
  { label: 'Lý', value: 'lý' },
  { label: 'Hóa', value: 'hóa' },
  { label: 'Sinh', value: 'sinh' },
  { label: 'Văn', value: 'văn' },
  { label: 'Anh', value: 'anh' },
  { label: 'Sử', value: 'sử' },
  { label: 'Địa', value: 'địa' },
];

const SUBJECT_COLOR: Record<string, string> = {
  toán: 'bg-blue-100 text-blue-700',
  lý: 'bg-purple-100 text-purple-700',
  hóa: 'bg-green-100 text-green-700',
  sinh: 'bg-emerald-100 text-emerald-700',
  văn: 'bg-pink-100 text-pink-700',
  sử: 'bg-amber-100 text-amber-700',
  địa: 'bg-orange-100 text-orange-700',
  anh: 'bg-cyan-100 text-cyan-700',
};

function getSubjectColor(subject?: string): string {
  if (!subject) return 'bg-slate-100 text-slate-600';
  const lower = subject.toLowerCase();
  for (const key of Object.keys(SUBJECT_COLOR)) {
    if (lower.includes(key)) return SUBJECT_COLOR[key];
  }
  return 'bg-slate-100 text-slate-600';
}

async function fetchLatestQuizzes(): Promise<QuizRecord[]> {
  try {
    let db: any = null;
    let fs: any = null;

    if ((window as any).firebaseFirestore) {
      db = (window as any).firebaseFirestore;
      fs = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any);
    } else {
      fs = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any);
      const app = (window as any).firebaseApp || (window as any).__FIREBASE_APP__;
      if (!app) return [];
      db = fs.getFirestore(app);
    }

    const q = fs.query(
      fs.collection(db, 'quizzes'),
      fs.where('isDraft', '==', false),
      fs.where('isHidden', '==', false),
      fs.orderBy('createdAt', 'desc'),
      fs.limit(24)
    );
    const snap = await fs.getDocs(q);
    return snap.docs
      .map((d: any) => ({ id: d.id, ...d.data() } as QuizRecord))
      .filter((q: any) => {
        if (q.status === 'draft' || q.isDraft || q.quizData?.isDraft) return false;
        const isHidden = Boolean(q.isHidden || q.quizData?.isHidden);
        if (isHidden) return false;
        return true;
      });
  } catch {
    return [];
  }
}

interface ExamCodeInputScreenProps {
  onSelectExamId: (id: string) => void;
  initialError?: string;
}

export const ExamCodeInputScreen: React.FC<ExamCodeInputScreenProps> = ({
  onSelectExamId,
  initialError = '',
}) => {
  const [code, setCode] = useState('');
  const [error, setError] = useState(initialError);
  const [searching, setSearching] = useState(false);
  const [previewQuiz, setPreviewQuiz] = useState<QuizRecord | null>(null);

  // Latest quizzes list
  const [quizList, setQuizList] = useState<QuizRecord[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('');

  useEffect(() => {
    setListLoading(true);
    fetchLatestQuizzes()
      .then(setQuizList)
      .finally(() => setListLoading(false));
  }, []);

  const filteredQuizzes = activeTab
    ? quizList.filter((q) => (q.subject || '').toLowerCase().includes(activeTab))
    : quizList;

  // Debounce search preview
  useEffect(() => {
    const trimmed = code.trim().toLowerCase();
    if (trimmed.length < 3) {
      setPreviewQuiz(null);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const found = await fetchQuizById(trimmed);
        if (found) { setPreviewQuiz(found); setError(''); }
        else setPreviewQuiz(null);
      } catch { setPreviewQuiz(null); }
      finally { setSearching(false); }
    }, 400);
    return () => clearTimeout(timer);
  }, [code]);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = code.trim();
    if (!trimmed) { setError('Vui lòng nhập mã đề thi.'); return; }
    setError('');
    onSelectExamId(trimmed);
  };

  return (
    <div className="min-h-screen overflow-y-auto bg-gradient-to-b from-blue-50/40 to-white">
      {/* ── HEADER / SEARCH BOX ── */}
      <div className="max-w-lg mx-auto px-4 pt-6 pb-4">
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5">
          {/* Title */}
          <div className="flex items-center gap-2.5 mb-4">
            <div className="w-8 h-8 rounded-xl bg-blue-600 flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4 text-white" />
            </div>
            <div>
              <h1 className="text-sm font-black text-slate-900 leading-tight">Phòng thi LC Edu</h1>
              <p className="text-[11px] text-slate-500">Nhập mã hoặc chọn đề bên dưới</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="flex gap-2">
            <div className="flex-1 min-w-0">
              <input
                type="text"
                autoFocus
                value={code}
                onChange={(e) => { setCode(e.target.value); if (error) setError(''); }}
                placeholder="Nhập mã đề (thptqg-2026-v1)..."
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-xl text-sm font-mono font-bold tracking-wider text-slate-900 focus:outline-none transition-all placeholder:font-sans placeholder:text-xs placeholder:text-slate-400 placeholder:tracking-normal uppercase"
              />
              {error && (
                <div className="flex items-center gap-1.5 mt-1.5 text-rose-500 text-xs font-bold">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
            </div>
            <button
              type="submit"
              className="shrink-0 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-black text-sm rounded-xl shadow-sm transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>Vào thi</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Search preview */}
          {searching && (
            <div className="mt-3 p-2.5 bg-slate-50 rounded-xl border border-slate-100 flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600 shrink-0" />
              <span>Đang tra cứu mã đề...</span>
            </div>
          )}
          {previewQuiz && !searching && (() => {
            const pqData = previewQuiz.quizData || (previewQuiz as any);
            return (
              <div className="mt-3 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-left animate-in fade-in duration-150">
                <div className="flex items-center gap-1.5 text-[10px] font-black text-emerald-700 mb-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Tìm thấy đề thi
                </div>
                <div className="text-xs font-bold text-slate-900 line-clamp-1">{previewQuiz.title}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {[previewQuiz.subject, previewQuiz.grade, previewQuiz.school].filter(Boolean).join(' · ')}
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* ── EXAM LIST ── */}
      <div className="max-w-3xl mx-auto px-4 pb-10">
        {/* Section header + tabs */}
        <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-blue-600" />
            <span className="text-sm font-black text-slate-800">Đề kiểm tra mới nhất</span>
          </div>
          {/* Subject filter tabs */}
          <div className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none] pb-0.5">
            {SUBJECT_TABS.map(tab => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setActiveTab(tab.value)}
                className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === tab.value
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-600 hover:border-blue-300 hover:text-blue-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Skeleton loading */}
        {listLoading && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-white border border-slate-100 rounded-2xl p-3.5 animate-pulse">
                <div className="h-3 bg-slate-100 rounded w-3/4 mb-2" />
                <div className="h-2.5 bg-slate-100 rounded w-1/2 mb-3" />
                <div className="flex gap-2">
                  <div className="h-5 bg-slate-100 rounded w-16" />
                  <div className="h-5 bg-slate-100 rounded w-20" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Quiz cards grid */}
        {!listLoading && filteredQuizzes.length === 0 && (
          <div className="text-center py-12 text-slate-400 text-sm">
            {activeTab ? `Chưa có đề ${activeTab} nào được đăng.` : 'Chưa có đề nào được đăng.'}
          </div>
        )}

        {!listLoading && filteredQuizzes.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredQuizzes.map((q) => {
              const qd = q.quizData || (q as any);
              const title = q.title || qd.title || 'Đề kiểm tra';
              const subject = q.subject || qd.subject || '';
              const grade = q.grade || qd.grade || '';
              const school = q.school || qd.school || '';
              const duration = q.matrixDuration || qd.matrixDuration || q.duration || qd.duration || 45;
              const qCount = (qd.questions || q.questions || []).length || 0;
              const author = q.author || qd.author || '';
              const subjectColor = getSubjectColor(subject);

              return (
                <div
                  key={q.id}
                  className="group bg-white border border-slate-100 rounded-2xl p-3.5 hover:border-blue-300 hover:shadow-sm transition-all cursor-pointer"
                  onClick={() => onSelectExamId(q.id)}
                >
                  {/* Subject badge */}
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {subject && (
                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-lg ${subjectColor}`}>
                          {subject}
                        </span>
                      )}
                      {grade && (
                        <span className="text-[10px] font-bold text-slate-500 bg-slate-50 px-2 py-0.5 rounded-lg border border-slate-100">
                          {grade}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onSelectExamId(q.id); }}
                      className="shrink-0 text-[11px] font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-lg transition-all whitespace-nowrap opacity-0 group-hover:opacity-100"
                    >
                      Làm bài →
                    </button>
                  </div>

                  <div className="text-xs font-bold text-slate-800 line-clamp-2 leading-snug mb-2">
                    {title}
                  </div>

                  <div className="flex items-center gap-3 text-[10px] text-slate-400 font-medium flex-wrap">
                    {qCount > 0 && (
                      <span className="flex items-center gap-1">
                        <Hash className="w-3 h-3" />
                        {qCount} câu
                      </span>
                    )}
                    {duration && (
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {duration} phút
                      </span>
                    )}
                    {school && school !== 'LC Edu' && (
                      <span className="flex items-center gap-1 truncate max-w-[120px]">
                        <GraduationCap className="w-3 h-3 shrink-0" />
                        <span className="truncate">{school}</span>
                      </span>
                    )}
                    {author && (
                      <span className="truncate max-w-[100px]">{author}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
