import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  FolderOpen,
  Search,
  Filter,
  X,
  FileJson,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Layers,
  BookOpen,
  User,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import { subscribeToQuizzesRealtime } from '../../services/firebaseService';
import type { QuizRecord } from '../../types';

interface LoadExamModalProps {
  isOpen: boolean;
  onClose: () => void;
  quizzes?: QuizRecord[];
  onSelectQuiz: (id: string) => void;
  onUploadJson?: (jsonData: any) => void;
}

export const LoadExamModal: React.FC<LoadExamModalProps> = ({
  isOpen,
  onClose,
  quizzes: initialQuizzes,
  onSelectQuiz,
  onUploadJson,
}) => {
  const [activeTab, setActiveTab] = useState<'cloud' | 'json'>('cloud');
  const [quizzes, setQuizzes] = useState<QuizRecord[]>(initialQuizzes || []);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [selectedGrade, setSelectedGrade] = useState<string>('all');
  const [selectedAuditFilter, setSelectedAuditFilter] = useState<'all' | 'audited' | 'pending'>('all');

  // JSON upload state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [jsonPreview, setJsonPreview] = useState<any | null>(null);
  const [jsonError, setJsonError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (initialQuizzes && initialQuizzes.length > 0) {
      setQuizzes(initialQuizzes);
      return;
    }

    // Subscribe or fetch if not passed
    setIsLoading(true);
    let unsub: (() => void) | null = null;
    subscribeToQuizzesRealtime(
      (list) => {
        setQuizzes(list);
        setIsLoading(false);
      },
      (err) => {
        console.warn('Lỗi tải danh sách đề thi:', err);
        setIsLoading(false);
      }
    ).then((u) => {
      unsub = u;
    });

    return () => {
      if (unsub) unsub();
    };
  }, [isOpen, initialQuizzes]);

  // Unique subjects and grades for filters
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
      const g = q.grade || q.class || q.quizData?.class || q.quizData?.grade;
      if (g) set.add(g);
    });
    return Array.from(set).sort();
  }, [quizzes]);

  // Filtered exams
  const filteredQuizzes = useMemo(() => {
    return quizzes.filter((q) => {
      const title = (q.title || q.quizData?.title || '').toLowerCase();
      const id = (q.id || '').toLowerCase();
      const author = (q.author || q.quizData?.author || '').toLowerCase();
      const query = searchQuery.trim().toLowerCase();

      if (query && !title.includes(query) && !id.includes(query) && !author.includes(query)) {
        return false;
      }

      const s = q.subject || q.quizData?.subject;
      if (selectedSubject !== 'all' && s !== selectedSubject) return false;

      const g = q.grade || q.class || q.quizData?.class || q.quizData?.grade;
      if (selectedGrade !== 'all' && g !== selectedGrade) return false;

      const auditScore = q.auditScore ?? q.quizData?.auditScore;
      if (selectedAuditFilter === 'audited' && (auditScore === undefined || auditScore < 80)) return false;
      if (selectedAuditFilter === 'pending' && auditScore !== undefined && auditScore >= 80) return false;

      return true;
    });
  }, [quizzes, searchQuery, selectedSubject, selectedGrade, selectedAuditFilter]);

  // Handle JSON file upload
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setJsonError(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const parsed = JSON.parse(text);
        if (!parsed.questions && !parsed.quizData?.questions && !Array.isArray(parsed)) {
          throw new Error('Tệp JSON không chứa danh sách câu hỏi hợp lệ.');
        }
        setJsonPreview(parsed);
      } catch (err: any) {
        setJsonError(err?.message || 'Không thể đọc tệp JSON. Vui lòng kiểm tra lại cấu trúc file.');
        setJsonPreview(null);
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmJsonImport = () => {
    if (!jsonPreview) return;
    if (onUploadJson) {
      onUploadJson(jsonPreview);
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-in fade-in">
      <div className="bg-white w-full max-w-4xl max-h-[90vh] rounded-2xl shadow-2xl border border-slate-200/90 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shadow-xs">
              <FolderOpen className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-slate-900 text-base">Nạp Đề Vào Trình Soạn Thảo</h3>
              <p className="text-xs text-slate-500 font-medium">
                Chọn đề thi có sẵn trên đám mây hoặc tải lên từ tệp JSON
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition-all cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab switchers */}
        <div className="flex items-center gap-2 px-5 pt-3 border-b border-slate-100 bg-white">
          <button
            type="button"
            onClick={() => setActiveTab('cloud')}
            className={`flex items-center gap-2 px-4 py-2 font-bold text-xs border-b-2 transition-all cursor-pointer ${
              activeTab === 'cloud'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Kho Đề Hệ Thống ({quizzes.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('json')}
            className={`flex items-center gap-2 px-4 py-2 font-bold text-xs border-b-2 transition-all cursor-pointer ${
              activeTab === 'json'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <FileJson className="w-4 h-4" />
            <span>Tải Lên Tệp JSON</span>
          </button>
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {activeTab === 'cloud' ? (
            <div className="space-y-4">
              {/* Search & Filter Toolbar */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <div className="sm:col-span-5 relative">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm theo tiêu đề, mã đề, tác giả..."
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="sm:col-span-3">
                  <select
                    value={selectedSubject}
                    onChange={(e) => setSelectedSubject(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="all">Tất cả môn học</option>
                    {subjects.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <select
                    value={selectedGrade}
                    onChange={(e) => setSelectedGrade(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="all">Tất cả khối</option>
                    {grades.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <select
                    value={selectedAuditFilter}
                    onChange={(e) => setSelectedAuditFilter(e.target.value as any)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="all">Mọi thẩm định</option>
                    <option value="audited">Đạt chuẩn (≥80)</option>
                    <option value="pending">Chưa đạt/Chờ</option>
                  </select>
                </div>
              </div>

              {/* List / Cards */}
              {isLoading ? (
                <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-400">
                  <RefreshCw className="w-6 h-6 animate-spin text-blue-600" />
                  <span className="text-xs font-bold">Đang tải danh sách đề thi...</span>
                </div>
              ) : filteredQuizzes.length === 0 ? (
                <div className="py-12 text-center bg-slate-50/60 rounded-2xl border border-dashed border-slate-200">
                  <p className="text-xs font-bold text-slate-600 mb-1">
                    Không tìm thấy đề thi nào phù hợp với bộ lọc.
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Hãy thử thay đổi từ khóa hoặc bộ lọc môn học / khối lớp.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredQuizzes.map((quiz) => {
                    const qData = quiz.quizData || (quiz as any);
                    const title = quiz.title || qData.title || 'Đề thi chưa đặt tên';
                    const id = quiz.id;
                    const subject = quiz.subject || qData.subject || 'Tổng hợp';
                    const grade = quiz.grade || quiz.class || qData.class || qData.grade || 'Toàn trường';
                    const questionCount = (quiz.questions || qData.questions || []).length;
                    const duration = quiz.duration || qData.matrixDuration || qData.fullDuration || 45;
                    const author = quiz.author || qData.author || 'Hệ thống';
                    const auditScore = quiz.auditScore ?? qData.auditScore;
                    const isAuditPassed = auditScore !== undefined && auditScore >= 80;

                    return (
                      <div
                        key={id}
                        className="p-3.5 bg-white rounded-xl border border-slate-200/80 hover:border-blue-400/80 hover:shadow-md transition-all flex flex-col justify-between gap-3 group"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-[10px] font-black px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200/80">
                                {id}
                              </span>
                              {quiz.isHidden && (
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                  Đã ẩn
                                </span>
                              )}
                            </div>
                            {auditScore !== undefined ? (
                              <span
                                className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black ${
                                  isAuditPassed
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                                }`}
                              >
                                <ShieldCheck className="w-3 h-3" />
                                <span>{auditScore}/100</span>
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                Chưa thẩm định
                              </span>
                            )}
                          </div>

                          <h4 className="font-extrabold text-slate-900 text-xs sm:text-sm line-clamp-2 leading-snug group-hover:text-blue-600 transition-colors">
                            {title}
                          </h4>

                          <div className="flex items-center gap-2 flex-wrap text-[11px] text-slate-500 font-medium">
                            <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold">
                              {subject}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold">
                              {grade}
                            </span>
                            <span>• {questionCount} câu</span>
                            <span>• {duration} phút</span>
                            <span>• {author}</span>
                          </div>
                        </div>

                        <div className="flex items-center justify-end pt-2 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectQuiz(id);
                              onClose();
                            }}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg shadow-xs transition-all cursor-pointer"
                          >
                            <span>Nạp đề này</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* Upload JSON Tab */
            <div className="space-y-4 max-w-xl mx-auto py-4">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-2xl p-8 text-center cursor-pointer transition-all bg-slate-50 hover:bg-blue-50/30 flex flex-col items-center justify-center gap-3"
              >
                <div className="w-12 h-12 rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center">
                  <Upload className="w-6 h-6" />
                </div>
                <div>
                  <p className="font-extrabold text-slate-800 text-sm">
                    Nhấp để chọn tệp JSON hoặc kéo thả vào đây
                  </p>
                  <p className="text-xs text-slate-500 font-medium mt-1">
                    Hỗ trợ tệp định dạng .json xuất từ LC Edu hoặc ngân hàng chuẩn
                  </p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>

              {jsonError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2.5 text-xs text-rose-700 font-bold">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{jsonError}</span>
                </div>
              )}

              {jsonPreview && (
                <div className="p-4 bg-emerald-50/60 border border-emerald-200 rounded-2xl space-y-3">
                  <div className="flex items-center gap-2 text-emerald-800 font-extrabold text-xs">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Tệp JSON hợp lệ! Đã phát hiện cấu trúc đề thi:</span>
                  </div>

                  <div className="bg-white p-3 rounded-xl border border-emerald-100 text-xs space-y-1">
                    <p className="font-bold text-slate-800">
                      Tiêu đề: {jsonPreview.title || jsonPreview.quizTitle || 'Không tên'}
                    </p>
                    <p className="text-slate-600">
                      Môn:{' '}
                      <span className="font-bold text-slate-800">
                        {jsonPreview.subject || 'Tổng hợp'}
                      </span>{' '}
                      | Khối:{' '}
                      <span className="font-bold text-slate-800">
                        {jsonPreview.grade || jsonPreview.class || 'N/A'}
                      </span>
                    </p>
                    <p className="text-slate-600">
                      Số câu hỏi:{' '}
                      <span className="font-black text-blue-600">
                        {(jsonPreview.questions || []).length} câu
                      </span>
                    </p>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleConfirmJsonImport}
                      className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Xác nhận nạp vào Editor</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 sm:p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>Tìm thấy {filteredQuizzes.length} đề thi sẵn sàng</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-200/80 hover:bg-slate-300 text-slate-700 font-bold rounded-lg transition-all cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
