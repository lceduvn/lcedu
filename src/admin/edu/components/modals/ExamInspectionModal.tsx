import React, { useState } from 'react';
import {
  X,
  ShieldCheck,
  Clock,
  Layers,
  User,
  School,
  BookOpen,
  Calendar,
  CheckCircle2,
  HelpCircle,
  Award,
  ExternalLink,
  Flame,
  AlertCircle,
  FileText,
  Sliders,
  Sparkles,
  Shuffle,
  Eye,
  Check,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { LatexRenderer } from '../LatexRenderer';
import { AudioPlayer } from '../AudioPlayer';
import { VideoEmbed } from '../VideoEmbed';
import { DocumentViewer } from '../../../../learn/components/DocumentViewer';
import type { QuizRecord, Question, PassageContext, ExamStructure, AttachedExamDocument } from '../types';

interface ExamInspectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  quiz: QuizRecord | null;
  onToggleVerified?: (quiz: QuizRecord) => void;
  onToggleHot?: (quiz: QuizRecord) => void;
  isAdmin?: boolean;
}

export const ExamInspectionModal: React.FC<ExamInspectionModalProps> = ({
  isOpen,
  onClose,
  quiz,
  onToggleVerified,
  onToggleHot,
  isAdmin = false,
}) => {
  const [filterType, setFilterType] = useState<string>('all');
  const [filterCognitive, setFilterCognitive] = useState<string>('all');
  const [expandedExplanations, setExpandedExplanations] = useState<Record<number, boolean>>({});
  const [showAllExplanations, setShowAllExplanations] = useState<boolean>(true);

  if (!isOpen || !quiz) return null;

  const qData = quiz.quizData || (quiz as any);
  const questions: Question[] = qData?.questions || quiz.questions || [];
  const passages: PassageContext[] = qData?.passages || quiz.passages || [];
  const structure: ExamStructure | undefined =
    qData?.examStructure || quiz.examStructure || qData?.structure || quiz.structure;

  const title = quiz.title || qData?.title || 'Đề thi không có tiêu đề';
  const subject = quiz.subject || qData?.subject || 'Chưa phân môn';
  const grade = quiz.grade || qData?.grade || quiz.class || qData?.class || 'Chưa phân lớp';
  const school = quiz.school || qData?.school || 'LC Edu';
  const author = quiz.author || qData?.author || 'Giáo viên';
  const year = qData?.year || quiz.year || '';
  const book = qData?.book || quiz.book || '';
  const examType = qData?.examType || quiz.examType || '';
  const matrixDuration = quiz.matrixDuration || qData?.matrixDuration || quiz.duration || 45;
  const fullDuration = quiz.fullDuration || qData?.fullDuration || 90;

  // Tệp đề thi đính kèm & Chế độ hiển thị
  const attachedDoc: AttachedExamDocument | null = quiz.attachedDocument || qData?.attachedDocument || null;
  const examDisplayMode = quiz.examDisplayMode || qData?.examDisplayMode || (attachedDoc ? 'both' : 'interactive_only');
  const examVariants = Array.isArray(quiz.examVariants) ? quiz.examVariants : Array.isArray(qData?.examVariants) ? qData.examVariants : [];
  const linkedLessonId = quiz.linkedLessonId || qData?.linkedLessonId || '';
  const linkedLessonTitle = quiz.linkedLessonTitle || qData?.linkedLessonTitle || '';
  const [showAttachedDocPreview, setShowAttachedDocPreview] = useState<boolean>(true);

  // Ma trận kiểm tra
  const matrixCounts = structure?.counts || {};
  const isMatrixEnabled = Boolean(structure?.enabled);

  // Thống kê phân bổ câu hỏi & mức độ nhận thức
  const cognitiveCounts = {
    nhan_biet: questions.filter((q) => q.cognitiveLevel === 'nhan_biet').length,
    thong_hieu: questions.filter((q) => q.cognitiveLevel === 'thong_hieu').length,
    van_dung: questions.filter((q) => q.cognitiveLevel === 'van_dung').length,
    van_dung_cao: questions.filter((q) => q.cognitiveLevel === 'van_dung_cao').length,
    unassigned: questions.filter((q) => !q.cognitiveLevel).length,
  };

  const typeCounts: Record<string, number> = {};
  questions.forEach((q) => {
    typeCounts[q.type] = (typeCounts[q.type] || 0) + 1;
  });

  const filteredQuestions = questions.filter((q, idx) => {
    if (filterType !== 'all' && q.type !== filterType) return false;
    if (filterCognitive !== 'all') {
      if (filterCognitive === 'unassigned' && q.cognitiveLevel) return false;
      if (filterCognitive !== 'unassigned' && q.cognitiveLevel !== filterCognitive) return false;
    }
    return true;
  });

  const toggleExplanation = (idx: number) => {
    setExpandedExplanations((prev) => ({
      ...prev,
      [idx]: prev[idx] !== undefined ? !prev[idx] : !showAllExplanations,
    }));
  };

  const isExpVisible = (idx: number) => {
    if (expandedExplanations[idx] !== undefined) return expandedExplanations[idx];
    return showAllExplanations;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-5 animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-5xl w-full h-[92vh] max-h-[95vh] shadow-2xl border border-slate-200 flex flex-col overflow-hidden text-slate-800 font-sans">
        {/* HEADER BAR */}
        <div className="p-4 sm:p-5 bg-slate-900 text-white flex items-center justify-between gap-3 shrink-0 border-b border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-blue-600/30 border border-blue-500/40 text-blue-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-400/30">
                  Hồ Sơ Kiểm Duyệt Toàn Diện
                </span>
                <span className="text-[10px] font-mono font-bold text-slate-400">
                  Mã đề: {quiz.id}
                </span>
                {quiz.isVerified ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                    <span>ĐÃ DUYỆT ĐẠT CHUẨN</span>
                  </span>
                ) : (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    Chờ duyệt
                  </span>
                )}
              </div>
              <h2 className="text-base sm:text-lg font-black text-white truncate max-w-xl sm:max-w-2xl mt-0.5" title={title}>
                {title}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onToggleHot && (
              <button
                type="button"
                onClick={() => onToggleHot(quiz)}
                className={`p-2 rounded-xl text-xs font-bold transition cursor-pointer border ${
                  quiz.isHot
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-amber-300'
                }`}
                title={quiz.isHot ? 'Bỏ nổi bật' : 'Gắn nổi bật'}
              >
                <Flame className="w-4 h-4 fill-current" />
              </button>
            )}

            {onToggleVerified && (
              <button
                type="button"
                onClick={() => onToggleVerified(quiz)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition cursor-pointer ${
                  quiz.isVerified
                    ? 'bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 border border-rose-500/40'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/30'
                }`}
              >
                {quiz.isVerified ? (
                  <>
                    <X className="w-4 h-4" />
                    <span>Hủy Chuẩn</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Duyệt Đạt Chuẩn</span>
                  </>
                )}
              </button>
            )}

            <a
              href={`/exam/?id=${encodeURIComponent(quiz.id)}`}
              target="_blank"
              rel="noreferrer"
              className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 border border-slate-700 transition"
              title="Mở phòng thi thí sinh"
            >
              <ExternalLink className="w-4 h-4" />
            </a>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 border border-slate-700 transition cursor-pointer"
              title="Đóng trình duyệt"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* BODY SCROLLABLE */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 bg-slate-50">
          {/* 1. KHỐI THÔNG TIN HÀNH CHÍNH & MA TRẬN CHÍNH THỨC */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* THẺ METADATA HÀNH CHÍNH (Trường, Lớp, Môn, Tác giả, Thời gian) */}
            <div className="lg:col-span-2 bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-2xs space-y-3.5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <span className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-blue-600" />
                  <span>Thông Tin Hành Chính Đề Thi</span>
                </span>
                <span className="text-[11px] font-bold text-slate-400">
                  Tổng {questions.length} câu hỏi
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Trường / Đơn vị</span>
                  <div className="font-black text-slate-800 flex items-center gap-1.5 mt-0.5 truncate" title={school}>
                    <School className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span className="truncate">{school}</span>
                  </div>
                </div>

                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Môn học & Khối lớp</span>
                  <div className="font-black text-slate-800 flex items-center gap-1.5 mt-0.5">
                    <BookOpen className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span>{subject} • {grade}</span>
                  </div>
                </div>

                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Tác giả & Đơn vị tạo</span>
                  <div className="font-black text-slate-800 flex items-center gap-1.5 mt-0.5 truncate" title={author}>
                    <User className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="truncate">{author}</span>
                  </div>
                </div>

                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Thời lượng làm bài</span>
                  <div className="font-black text-slate-800 flex items-center gap-1.5 mt-0.5">
                    <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>Ma trận: {matrixDuration}p • Full: {fullDuration}p</span>
                  </div>
                </div>

                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Phân loại đề thi</span>
                  <div className="font-black text-slate-800 flex items-center gap-1.5 mt-0.5 truncate">
                    <Layers className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                    <span className="truncate">{examType || 'Đề kiểm tra thường quy'}</span>
                  </div>
                </div>

                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Niên khóa / Bộ sách</span>
                  <div className="font-black text-slate-800 flex items-center gap-1.5 mt-0.5 truncate">
                    <Calendar className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                    <span className="truncate">{year ? `Năm ${year}` : ''} {book ? `(${book})` : '' || '—'}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* THẺ MA TRẬN CHÍNH THỨC KHI THI & PHÂN BỔ MỨC ĐỘ */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-2xs space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <span className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Sliders className="w-4 h-4 text-indigo-600" />
                  <span>Ma Trận &amp; Cấu Trúc Đề</span>
                </span>
                <span
                  className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                    isMatrixEnabled ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {isMatrixEnabled ? 'Ma trận đang BẬT' : 'Toàn bộ câu hỏi'}
                </span>
              </div>

              {/* Chi tiết số câu ma trận rút ngẫu nhiên khi thi */}
              <div className="grid grid-cols-3 gap-1.5 text-center text-xs">
                <div className="p-2 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 block uppercase">Trắc nghiệm</span>
                  <span className="font-black text-blue-700 text-sm">
                    {matrixCounts.multiple ?? typeCounts.multiple ?? 0}
                  </span>
                </div>
                <div className="p-2 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 block uppercase">Đúng / Sai</span>
                  <span className="font-black text-emerald-700 text-sm">
                    {matrixCounts.truefalse ?? typeCounts.truefalse ?? 0}
                  </span>
                </div>
                <div className="p-2 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 block uppercase">Điền số</span>
                  <span className="font-black text-amber-700 text-sm">
                    {matrixCounts.short ?? typeCounts.short ?? 0}
                  </span>
                </div>
                <div className="p-2 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 block uppercase">Tự luận</span>
                  <span className="font-black text-purple-700 text-sm">
                    {matrixCounts.essay ?? typeCounts.essay ?? 0}
                  </span>
                </div>
                <div className="p-2 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 block uppercase">Nối cặp / Khuyết</span>
                  <span className="font-black text-teal-700 text-sm">
                    {(matrixCounts.matching ?? 0) + (matrixCounts.cloze ?? 0) + (matrixCounts.ordering ?? 0)}
                  </span>
                </div>
                <div className="p-2 bg-indigo-50/70 rounded-xl border border-indigo-100">
                  <span className="text-[10px] font-bold text-indigo-400 block uppercase">Tổng câu thi</span>
                  <span className="font-black text-indigo-900 text-sm">
                    {isMatrixEnabled
                      ? (matrixCounts.multiple || 0) +
                        (matrixCounts.truefalse || 0) +
                        (matrixCounts.short || 0) +
                        (matrixCounts.essay || 0) +
                        (matrixCounts.matching || 0) +
                        (matrixCounts.cloze || 0) +
                        (matrixCounts.ordering || 0)
                      : questions.length}
                  </span>
                </div>
              </div>

              {/* Phân bố 4 mức độ nhận thức GDPT 2018 */}
              <div className="pt-2 border-t border-slate-100 space-y-1.5">
                <span className="text-[11px] font-bold text-slate-500 block">
                  Phân bố 4 mức độ nhận thức:
                </span>
                <div className="grid grid-cols-4 gap-1 text-[10px] font-bold text-center">
                  <div className="py-1 px-1.5 rounded bg-sky-50 text-sky-700 border border-sky-100">
                    NB: {cognitiveCounts.nhan_biet}
                  </div>
                  <div className="py-1 px-1.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-100">
                    TH: {cognitiveCounts.thong_hieu}
                  </div>
                  <div className="py-1 px-1.5 rounded bg-amber-50 text-amber-700 border border-amber-100">
                    VD: {cognitiveCounts.van_dung}
                  </div>
                  <div className="py-1 px-1.5 rounded bg-purple-50 text-purple-700 border border-purple-100">
                    VDC: {cognitiveCounts.van_dung_cao}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 1.5. KHỐI TỆP ĐỀ THI ĐÍNH KÈM (DOCX / PDF / ẢNH) NẾU CÓ */}
          {attachedDoc && attachedDoc.fileUrl && (
            <div className="bg-white rounded-2xl p-4 sm:p-5 border border-indigo-100 shadow-2xs space-y-3.5">
              <div className="flex items-center justify-between border-b border-indigo-50 pb-2.5 flex-wrap gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-indigo-900 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-indigo-600" />
                  <span>Tài Liệu Đề Thi Đính Kèm ({attachedDoc.fileType?.toUpperCase() || 'FILE'})</span>
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold text-slate-500">
                    {attachedDoc.fileName || 'Tài liệu đề thi'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAttachedDocPreview((prev) => !prev)}
                    className="px-2.5 py-1 text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition cursor-pointer"
                  >
                    {showAttachedDocPreview ? 'Thu gọn tệp' : 'Xem tệp trực tiếp'}
                  </button>
                  {attachedDoc.allowDownload && (
                    <a
                      href={attachedDoc.fileUrl}
                      download={attachedDoc.fileName || 'de-thi'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition inline-flex items-center gap-1"
                    >
                      <span>Tải về</span>
                    </a>
                  )}
                </div>
              </div>

              {showAttachedDocPreview && (
                <div className="h-[480px] w-full border border-slate-200 rounded-xl overflow-hidden bg-slate-50">
                  <DocumentViewer
                    fileUrl={attachedDoc.fileUrl}
                    fileName={attachedDoc.fileName || 'de-thi'}
                    fileType={attachedDoc.fileType as any}
                    allowDownload={attachedDoc.allowDownload}
                    className="w-full h-full border-none"
                  />
                </div>
              )}
            </div>
          )}

          {/* 2. CHÙM NGỮ LIỆU ĐỌC HIỂU (NẾU CÓ) */}
          {passages.length > 0 && (
            <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-2xs space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-blue-600" />
                  <span>Ngữ Liệu Chung Đọc Hiểu / Thí Nghiệm ({passages.length})</span>
                </span>
              </div>
              <div className="grid grid-cols-1 gap-3">
                {passages.map((p, pIdx) => (
                  <div key={p.id || pIdx} className="p-3.5 bg-blue-50/50 rounded-xl border border-blue-100 text-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-blue-900">
                        {p.title || `Ngữ liệu ${pIdx + 1}`} (Mã: {p.id})
                      </span>
                    </div>
                    <div className="text-slate-700 leading-relaxed max-h-40 overflow-y-auto pr-1">
                      <LatexRenderer text={p.content} />
                    </div>
                    {p.imageUrl && (
                      <div className="max-h-40 overflow-hidden rounded-lg border border-slate-200 inline-block">
                        <img src={p.imageUrl} alt="Ảnh ngữ liệu" className="max-h-40 object-contain" />
                      </div>
                    )}
                    {p.audioUrl && <AudioPlayer url={p.audioUrl} maxPlays={p.maxAudioPlays} />}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. THANH ĐIỀU HƯỚNG BỘ LỌC CÂU HỎI & XEM LỜI GIẢI */}
          <div className="bg-white rounded-2xl p-3 sm:p-4 border border-slate-200/90 shadow-2xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-black text-slate-700">Bộ lọc câu hỏi:</span>
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 cursor-pointer"
              >
                <option value="all">Tất cả loại câu ({questions.length})</option>
                <option value="multiple">Trắc nghiệm 4 lựa chọn ({typeCounts.multiple || 0})</option>
                <option value="truefalse">Đúng / Sai ({typeCounts.truefalse || 0})</option>
                <option value="short">Trả lời ngắn / Điền số ({typeCounts.short || 0})</option>
                <option value="essay">Tự luận / Barem ({typeCounts.essay || 0})</option>
                <option value="matching">Nối cặp ({typeCounts.matching || 0})</option>
                <option value="cloze">Điền khuyết ({typeCounts.cloze || 0})</option>
                <option value="ordering">Sắp xếp ({typeCounts.ordering || 0})</option>
              </select>

              <select
                value={filterCognitive}
                onChange={(e) => setFilterCognitive(e.target.value)}
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 cursor-pointer"
              >
                <option value="all">Tất cả mức độ nhận thức</option>
                <option value="nhan_biet">Nhận biết ({cognitiveCounts.nhan_biet})</option>
                <option value="thong_hieu">Thông hiểu ({cognitiveCounts.thong_hieu})</option>
                <option value="van_dung">Vận dụng ({cognitiveCounts.van_dung})</option>
                <option value="van_dung_cao">Vận dụng cao ({cognitiveCounts.van_dung_cao})</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => setShowAllExplanations((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5 text-blue-600" />
              <span>{showAllExplanations ? 'Thu gọn toàn bộ giải thích' : 'Mở bung tất cả giải thích'}</span>
            </button>
          </div>

          {/* 4. DANH SÁCH CHI TIẾT TẤT CẢ CÂU HỎI, ĐÁP ÁN, GIẢI THÍCH, BAREM */}
          <div className="space-y-4">
            {filteredQuestions.map((q, filteredIdx) => {
              const originalIdx = questions.indexOf(q);
              const displayNum = originalIdx >= 0 ? originalIdx + 1 : filteredIdx + 1;
              const isExpanded = isExpVisible(originalIdx);

              return (
                <div
                  key={q.id || originalIdx}
                  className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-2xs space-y-3.5 hover:border-blue-300 transition-all"
                >
                  {/* TIÊU ĐỀ CÂU HỎI & HUY HIỆU */}
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-lg bg-blue-600 text-white font-black text-xs">
                        Câu {displayNum}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-extrabold uppercase">
                        {q.type === 'multiple'
                          ? 'Trắc nghiệm 4 lựa chọn'
                          : q.type === 'truefalse'
                          ? 'Đúng / Sai'
                          : q.type === 'short'
                          ? 'Trả lời ngắn / Điền số'
                          : q.type === 'essay'
                          ? 'Tự luận'
                          : q.type === 'matching'
                          ? 'Nối cặp'
                          : q.type === 'cloze'
                          ? 'Điền khuyết'
                          : q.type === 'ordering'
                          ? 'Sắp xếp'
                          : q.type === 'multiselect'
                          ? 'Nhiều đáp án'
                          : q.type === 'grouping'
                          ? 'Phân nhóm'
                          : 'Tìm lỗi sai'}
                      </span>

                      {q.cognitiveLevel && (
                        <span
                          className={`px-2 py-0.5 text-[10px] font-extrabold rounded-md uppercase ${
                            q.cognitiveLevel === 'nhan_biet'
                              ? 'bg-sky-100 text-sky-800'
                              : q.cognitiveLevel === 'thong_hieu'
                              ? 'bg-emerald-100 text-emerald-800'
                              : q.cognitiveLevel === 'van_dung'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-purple-100 text-purple-800'
                          }`}
                        >
                          {q.cognitiveLevel === 'nhan_biet'
                            ? 'Nhận biết'
                            : q.cognitiveLevel === 'thong_hieu'
                            ? 'Thông hiểu'
                            : q.cognitiveLevel === 'van_dung'
                            ? 'Vận dụng'
                            : 'Vận dụng cao'}
                        </span>
                      )}

                      {q.points !== undefined && (
                        <span className="text-[11px] font-bold text-slate-500">
                          ({q.points} điểm)
                        </span>
                      )}

                      {q.passageId && (
                        <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-bold">
                          Thuộc ngữ liệu: {q.passageId}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* NỘI DUNG CÂU HỎI */}
                  <div className="text-slate-900 font-semibold text-xs sm:text-sm leading-relaxed">
                    <LatexRenderer text={q.question} />
                  </div>

                  {/* ĐÍNH KÈM HÌNH ẢNH / ÂM THANH / VIDEO */}
                  {q.imageUrl && (
                    <div className="my-2 rounded-xl overflow-hidden border border-slate-200 max-h-72 bg-slate-50 flex items-center justify-center">
                      <img src={q.imageUrl} alt="Hình ảnh câu hỏi" className="max-h-72 object-contain" />
                    </div>
                  )}
                  {q.audioUrl && <AudioPlayer url={q.audioUrl} maxPlays={q.maxAudioPlays} />}
                  {q.videoUrl && <VideoEmbed url={q.videoUrl} />}

                  {/* CHI TIẾT CÁC LỰA CHỌN VÀ ĐÁP ÁN ĐÚNG CHÍNH THỨC */}

                  {/* 1. Trắc nghiệm 4 lựa chọn */}
                  {q.type === 'multiple' && Array.isArray((q as any).options) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      {(q as any).options.map((opt: string, optIdx: number) => {
                        const letter = ['A', 'B', 'C', 'D'][optIdx] || `${optIdx + 1}`;
                        const isCorrect = (q as any).correct === optIdx;

                        return (
                          <div
                            key={optIdx}
                            className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-xs leading-snug transition-all ${
                              isCorrect
                                ? 'bg-emerald-50/90 border-emerald-500 font-bold text-emerald-950 shadow-2xs'
                                : 'bg-slate-50/60 border-slate-200 text-slate-700'
                            }`}
                          >
                            <span
                              className={`w-6 h-6 rounded-lg font-black text-xs flex items-center justify-center shrink-0 ${
                                isCorrect
                                  ? 'bg-emerald-600 text-white shadow-2xs'
                                  : 'bg-white border border-slate-300 text-slate-600'
                              }`}
                            >
                              {letter}
                            </span>
                            <div className="flex-1 pt-0.5">
                              <LatexRenderer text={opt || `Lựa chọn ${letter}`} />
                            </div>
                            {isCorrect && (
                              <span className="shrink-0 px-2 py-0.5 bg-emerald-600 text-white rounded-md text-[10px] font-black uppercase">
                                Đáp án đúng
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* 2. Đúng / Sai (4 ý a, b, c, d) */}
                  {q.type === 'truefalse' && Array.isArray((q as any).options) && (
                    <div className="space-y-2 pt-1">
                      {(q as any).options.map((stmt: string, sIdx: number) => {
                        const letter = ['a', 'b', 'c', 'd'][sIdx] || `${sIdx + 1}`;
                        const correctVal = Array.isArray((q as any).correctAnswers)
                          ? (q as any).correctAnswers[sIdx]
                          : undefined;

                        return (
                          <div
                            key={sIdx}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 bg-slate-50/80 rounded-xl border border-slate-200 text-xs"
                          >
                            <div className="flex items-start gap-2 flex-1">
                              <span className="font-black text-blue-600 uppercase text-xs pt-0.5">
                                {letter})
                              </span>
                              <div className="text-slate-800 font-medium">
                                <LatexRenderer text={stmt || `Mệnh đề ${letter}`} />
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <span
                                className={`px-2.5 py-1 rounded-lg text-xs font-black flex items-center gap-1 ${
                                  correctVal === true
                                    ? 'bg-emerald-600 text-white shadow-2xs'
                                    : 'bg-slate-200 text-slate-600'
                                }`}
                              >
                                {correctVal === true && <Check className="w-3.5 h-3.5" />}
                                Đúng
                              </span>
                              <span
                                className={`px-2.5 py-1 rounded-lg text-xs font-black flex items-center gap-1 ${
                                  correctVal === false
                                    ? 'bg-rose-600 text-white shadow-2xs'
                                    : 'bg-slate-200 text-slate-600'
                                }`}
                              >
                                {correctVal === false && <Check className="w-3.5 h-3.5" />}
                                Sai
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* 3. Trả lời ngắn / Điền số */}
                  {q.type === 'short' && (
                    <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl flex items-center justify-between gap-3 text-xs">
                      <span className="font-extrabold text-emerald-900">
                        Đáp án số chuẩn:
                      </span>
                      <span className="font-mono font-black text-emerald-700 bg-white px-3 py-1 rounded-lg border border-emerald-300 text-sm">
                        {(q as any).correct || 'Chưa thiết lập'}
                      </span>
                    </div>
                  )}

                  {/* 4. Tự luận & Barem Rubric chấm điểm */}
                  {q.type === 'essay' && (
                    <div className="space-y-3 pt-1">
                      {(q as any).correct && (
                        <div className="p-3 bg-indigo-50/70 border border-indigo-200 rounded-xl text-xs space-y-1">
                          <span className="font-extrabold text-indigo-900 block uppercase tracking-wider text-[11px]">
                            Hướng dẫn giải mẫu / Đáp án tự luận:
                          </span>
                          <div className="text-slate-800 leading-relaxed font-medium">
                            <LatexRenderer text={(q as any).correct} />
                          </div>
                        </div>
                      )}

                      {/* BAREM RUBRIC CHI TIẾT */}
                      {((q as any).rubric || (q as any).rubrics) &&
                        ((q as any).rubric || (q as any).rubrics).length > 0 && (
                          <div className="p-3.5 bg-amber-50/60 border border-amber-200 rounded-xl space-y-2 text-xs">
                            <span className="font-black text-amber-900 block uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                              <Award className="w-4 h-4 text-amber-600" />
                              <span>Barem Chấm Điểm Chi Tiết (Rubric)</span>
                            </span>
                            <div className="space-y-1.5">
                              {((q as any).rubric || (q as any).rubrics).map((r: any, rIdx: number) => (
                                <div
                                  key={r.step || rIdx}
                                  className="flex items-center justify-between p-2 bg-white rounded-lg border border-amber-200/70 text-xs"
                                >
                                  <span className="text-slate-800 font-medium">
                                    <b className="text-amber-800">Bước {r.step || rIdx + 1}:</b>{' '}
                                    {r.description}
                                  </span>
                                  <span className="font-black text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200 shrink-0 ml-2">
                                    +{r.points} điểm
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                    </div>
                  )}

                  {/* 5. Nối cặp */}
                  {q.type === 'matching' && Array.isArray((q as any).pairs) && (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs">
                      <span className="font-extrabold text-slate-700 block text-[11px] uppercase">
                        Các cặp nối đúng chuẩn:
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {(q as any).pairs.map((p: any, pIdx: number) => (
                          <div
                            key={pIdx}
                            className="p-2 bg-white rounded-lg border border-slate-200 flex items-center justify-between gap-2"
                          >
                            <span className="font-bold text-slate-800">{p.left}</span>
                            <span className="text-blue-600 font-black">➔</span>
                            <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                              {p.right}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 6. Điền khuyết */}
                  {q.type === 'cloze' && Array.isArray((q as any).blanks) && (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs">
                      <span className="font-extrabold text-slate-700 block text-[11px] uppercase">
                        Đáp án các vị trí khuyết:
                      </span>
                      <div className="flex items-center gap-2 flex-wrap">
                        {(q as any).blanks.map((b: any, bIdx: number) => (
                          <div
                            key={bIdx}
                            className="px-2.5 py-1 bg-white rounded-lg border border-slate-200 font-bold text-slate-800"
                          >
                            Vị trí [{b.id || bIdx + 1}]:{' '}
                            <span className="text-emerald-700 font-black">{b.correct}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 7. Sắp xếp */}
                  {q.type === 'ordering' && Array.isArray((q as any).items) && (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs">
                      <span className="font-extrabold text-slate-700 block text-[11px] uppercase">
                        Thứ tự chuẩn xác:
                      </span>
                      <div className="space-y-1">
                        {(q as any).items.map((it: any, itIdx: number) => (
                          <div
                            key={itIdx}
                            className="p-1.5 bg-white rounded border border-slate-200 flex items-center gap-2 font-medium"
                          >
                            <span className="w-5 h-5 rounded-full bg-blue-600 text-white font-black text-[10px] flex items-center justify-center">
                              {itIdx + 1}
                            </span>
                            <span>{it.text}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* LỜI GIẢI THÍCH CHI TIẾT (EXPLANATION) */}
                  {q.explanation && (
                    <div className="pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => toggleExplanation(originalIdx)}
                        className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1.5 transition cursor-pointer select-none"
                      >
                        <HelpCircle className="w-3.5 h-3.5 text-blue-600" />
                        <span>Lời giải thích &amp; Căn cứ học liệu</span>
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>

                      {isExpanded && (
                        <div className="mt-2 p-3 bg-blue-50/70 border border-blue-100 rounded-xl text-xs text-slate-800 leading-relaxed font-medium animate-in fade-in">
                          <LatexRenderer text={q.explanation} />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* FOOTER BAR */}
        <div className="p-3.5 sm:p-4 bg-white border-t border-slate-200 flex items-center justify-between text-xs font-semibold text-slate-500 shrink-0">
          <div>
            Đang hiển thị <b>{filteredQuestions.length}</b> / <b>{questions.length}</b> câu hỏi đã tạo.
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold rounded-xl transition cursor-pointer"
            >
              Đóng lại
            </button>
            {onToggleVerified && (
              <button
                type="button"
                onClick={() => onToggleVerified(quiz)}
                className={`px-4 py-2 rounded-xl font-black text-white transition cursor-pointer ${
                  quiz.isVerified
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-emerald-600 hover:bg-emerald-700 shadow-md shadow-emerald-600/20'
                }`}
              >
                {quiz.isVerified ? 'Hủy duyệt chuẩn' : 'Xác nhận duyệt đề này'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
