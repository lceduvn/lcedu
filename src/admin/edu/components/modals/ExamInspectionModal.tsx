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
  Copy,
  QrCode,
  Bot,
  BrainCircuit,
  ShieldAlert,
  GraduationCap,
  Download,
  Share2,
  Lock,
  Globe,
  Tag,
} from 'lucide-react';
import { LatexRenderer } from '../LatexRenderer';
import { DocumentViewer } from '../../../../learn/components/DocumentViewer';
import { AIReviewModal } from './AIReviewModal';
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
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [showAttachedDocPreview, setShowAttachedDocPreview] = useState<boolean>(false);
  const [showAIReviewModal, setShowAIReviewModal] = useState<boolean>(false);
  const [localAudit, setLocalAudit] = useState<{
    score: number;
    remarks: string;
    passed: boolean;
    signature: string;
    timestamp: number;
  } | null>(null);

  if (!isOpen || !quiz) return null;

  const qData = quiz.quizData || (quiz as any);
  const questions: Question[] = qData?.questions || quiz.questions || [];
  const passages: PassageContext[] = qData?.passages || quiz.passages || [];
  const structure: ExamStructure | undefined =
    qData?.examStructure || quiz.examStructure || qData?.structure || quiz.structure;

  const title = quiz.title || qData?.title || 'Đề thi không có tiêu đề';
  const description = quiz.description || qData?.description || '';
  const subject = quiz.subject || qData?.subject || 'Chưa phân môn';
  const grade = quiz.grade || qData?.grade || quiz.class || qData?.class || 'Chưa phân lớp';
  const school = quiz.school || qData?.school || 'LC Edu';
  const author = quiz.author || qData?.author || 'Giáo viên';
  const year = qData?.year || quiz.year || '';
  const examType = qData?.examType || quiz.examType || '';
  const tag = quiz.tag || qData?.tag || '';
  const matrixDuration = quiz.matrixDuration || qData?.matrixDuration || quiz.duration || 45;
  const fullDuration = quiz.fullDuration || qData?.fullDuration || 90;

  // Tệp đề thi đính kèm & Chế độ hiển thị
  const attachedDoc: AttachedExamDocument | null = quiz.attachedDocument || qData?.attachedDocument || null;
  const examDisplayMode = quiz.examDisplayMode || qData?.examDisplayMode || (attachedDoc ? 'both' : 'interactive_only');
  const examVariants = Array.isArray(quiz.examVariants) ? quiz.examVariants : Array.isArray(qData?.examVariants) ? qData.examVariants : [];
  const variantShuffleMode = quiz.variantShuffleMode || qData?.variantShuffleMode || 'fixed_variants';
  const linkedLessonId = quiz.linkedLessonId || qData?.linkedLessonId || '';
  const linkedLessonTitle = quiz.linkedLessonTitle || qData?.linkedLessonTitle || '';

  // Giám sát AI & Proctoring
  const proctoring = quiz.proctoring || qData?.proctoring || qData?.config?.proctoring || null;
  const isProctoringEnabled = Boolean(proctoring?.enabled);

  // Thẩm định AI
  const rawAuditScore = quiz.auditScore !== undefined ? quiz.auditScore : qData?.auditScore;
  const rawAuditPassed = quiz.auditPassed !== undefined ? quiz.auditPassed : qData?.auditPassed;
  const rawAuditRemarks = quiz.auditRemarks || qData?.auditRemarks || '';
  const rawAuditSignature = quiz.auditSignature || qData?.auditSignature || '';
  const rawAuditTimestamp = quiz.auditTimestamp || qData?.auditTimestamp;

  const auditScore = localAudit ? localAudit.score : rawAuditScore;
  const auditPassed = localAudit
    ? localAudit.passed
    : Boolean(rawAuditPassed || (rawAuditScore !== undefined && rawAuditScore >= 80));
  const auditRemarks = localAudit ? localAudit.remarks : rawAuditRemarks;
  const auditSignature = localAudit ? localAudit.signature : rawAuditSignature;
  const auditTimestamp = localAudit ? localAudit.timestamp : rawAuditTimestamp;
  const auditDetails = quiz.auditDetails || qData?.auditDetails || null;

  // Phê chuẩn Admin
  const isVerified = Boolean(quiz.isVerified || (quiz as any).isApprovedByAdmin);
  const verifiedBy = quiz.verifiedBy || (quiz as any).approvedBy || '';
  const verifiedAt = quiz.verifiedAt || (quiz as any).approvedAt || null;

  // Quyền truy cập & Xem lại
  const visibility = quiz.visibility || qData?.visibility || 'public';
  const accessType = quiz.accessType || qData?.accessType || 'all';
  const allowReview = quiz.allowReview !== undefined ? quiz.allowReview : qData?.allowReview ?? true;
  const isAuthorVerified = Boolean(quiz.isVerifiedTeacher || quiz.authorVerified);

  // Ma trận kiểm tra
  const matrixCounts = structure?.counts || {};
  const isMatrixEnabled = Boolean(structure?.enabled);

  // Thống kê phân bổ câu hỏi & mức độ nhận thức
  const totalQuestions = questions.length;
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

  const matrixTotalQuestions = isMatrixEnabled
    ? (matrixCounts.multiple || 0) +
      (matrixCounts.truefalse || 0) +
      (matrixCounts.short || 0) +
      (matrixCounts.essay || 0) +
      (matrixCounts.matching || 0) +
      (matrixCounts.cloze || 0) +
      (matrixCounts.ordering || 0)
    : totalQuestions;

  // Tính phần trăm mức độ nhận thức
  const pctNb = totalQuestions > 0 ? Math.round((cognitiveCounts.nhan_biet / totalQuestions) * 100) : 0;
  const pctTh = totalQuestions > 0 ? Math.round((cognitiveCounts.thong_hieu / totalQuestions) * 100) : 0;
  const pctVd = totalQuestions > 0 ? Math.round((cognitiveCounts.van_dung / totalQuestions) * 100) : 0;
  const pctVdc = totalQuestions > 0 ? Math.round((cognitiveCounts.van_dung_cao / totalQuestions) * 100) : 0;

  // Đường dẫn làm bài và Mã QR
  const shareBaseUrl = typeof window !== 'undefined' ? window.location.origin : 'https://lcedu-vn.web.app';
  const examUrl = `${shareBaseUrl}/exam/?id=${encodeURIComponent(quiz.id)}`;
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(examUrl)}&bgcolor=ffffff&color=1e293b&margin=1`;

  const copyExamCode = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(quiz.id);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const copyExamLink = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(examUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const formatTimestamp = (ts: any) => {
    if (!ts) return '';
    try {
      if (typeof ts === 'object' && ts.toDate) {
        return ts.toDate().toLocaleString('vi-VN');
      }
      if (typeof ts === 'number') {
        return new Date(ts).toLocaleString('vi-VN');
      }
      if (typeof ts === 'string') {
        return new Date(ts).toLocaleString('vi-VN');
      }
    } catch {
      return '';
    }
    return '';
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
                  Hồ Sơ Đề Thi Khảo Thí
                </span>
                <span className="text-[10px] font-mono font-bold text-slate-400">
                  Mã đề: {quiz.id}
                </span>
                {isVerified ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                    <span>ĐÃ PHÊ CHUẨN ĐẠT CHUẨN</span>
                  </span>
                ) : (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    Chờ phê chuẩn
                  </span>
                )}
                {quiz.isHot && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    <Flame className="w-3 h-3 text-amber-400" />
                    <span>Nổi bật</span>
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
                  isVerified
                    ? 'bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 border border-rose-500/40'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/30'
                }`}
              >
                {isVerified ? (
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
              href={examUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold shadow-md shadow-blue-600/30 transition"
              title="Mở phòng thi thí sinh"
            >
              <ExternalLink className="w-4 h-4" />
              <span className="hidden sm:inline">Làm bài</span>
            </a>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 border border-slate-700 transition cursor-pointer"
              title="Đóng cửa sổ"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* BODY SCROLLABLE (Bento Grid) */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-slate-50">
          {/* 1. KHỐI ĐỊNH DANH ĐỀ THI & MÃ QR LÀM BÀI TRỰC TIẾP */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Cột 1 & 2: Thông Tin Hành Chính & Nhận Diện */}
            <div className="lg:col-span-2 bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-2xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <span className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-blue-600" />
                  <span>Thông Tin Định Danh Đề Thi</span>
                </span>
                <span className="text-[11px] font-bold text-slate-400">
                  Tổng {totalQuestions} câu hỏi trong ngân hàng
                </span>
              </div>

              {/* Title & Description */}
              <div className="space-y-1.5">
                <h3 className="text-base sm:text-lg font-black text-slate-900 leading-snug">
                  {title}
                </h3>
                {description && (
                  <p className="text-xs text-slate-500 leading-relaxed font-medium">
                    {description}
                  </p>
                )}
              </div>

              {/* Grid Chi Tiết Hành Chính */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                {/* Người tạo */}
                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Người tạo (Tác giả)</span>
                  <div className="font-black text-slate-800 flex items-center gap-1.5 mt-0.5 truncate" title={author}>
                    <User className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="truncate">{author}</span>
                    {isAuthorVerified && (
                      <CheckCircle2 className="w-3.5 h-3.5 fill-blue-600 text-white shrink-0" title="Giáo viên đã xác thực" />
                    )}
                  </div>
                </div>

                {/* Cơ sở tạo */}
                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Cơ sở tạo (Trường/Đơn vị)</span>
                  <div className="font-black text-slate-800 flex items-center gap-1.5 mt-0.5 truncate" title={school}>
                    <School className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span className="truncate">{school}</span>
                  </div>
                </div>

                {/* Môn học & Khối lớp */}
                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Môn học & Khối lớp</span>
                  <div className="font-black text-slate-800 flex items-center gap-1.5 mt-0.5">
                    <BookOpen className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span>{subject} • {grade}</span>
                  </div>
                </div>

                {/* Thời gian làm bài */}
                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Thời lượng làm bài</span>
                  <div className="font-black text-slate-800 flex items-center gap-1.5 mt-0.5">
                    <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>Ma trận: {matrixDuration} phút (Full: {fullDuration}p)</span>
                  </div>
                </div>

                {/* Phân loại đề */}
                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Loại bài kiểm tra</span>
                  <div className="font-black text-slate-800 flex items-center gap-1.5 mt-0.5 truncate">
                    <Layers className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                    <span className="truncate">{examType || 'Đề thường quy'}</span>
                  </div>
                </div>

                {/* Niên khóa */}
                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Niên khóa</span>
                  <div className="font-black text-slate-800 flex items-center gap-1.5 mt-0.5 truncate">
                    <Calendar className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                    <span className="truncate">{year ? year : '—'}</span>
                  </div>
                </div>
              </div>

              {/* Thanh chia sẻ: Mã đề & Đường dẫn trực tiếp */}
              <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 text-xs">
                <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200/80">
                  <span className="text-slate-400 font-bold uppercase text-[10px]">Mã đề thi:</span>
                  <span className="font-mono font-black text-slate-900 text-sm tracking-wider">{quiz.id}</span>
                  <button
                    type="button"
                    onClick={copyExamCode}
                    className="p-1 text-slate-500 hover:text-blue-600 hover:bg-white rounded-md transition cursor-pointer"
                    title="Sao chép mã đề"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200/80 flex-1 min-w-0">
                  <Share2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="font-mono text-[11px] text-slate-600 truncate flex-1">{examUrl}</span>
                  <button
                    type="button"
                    onClick={copyExamLink}
                    className="px-2 py-0.5 bg-white text-slate-700 hover:text-blue-600 border border-slate-200 rounded-md font-bold text-[10px] shrink-0 transition cursor-pointer"
                  >
                    {copiedLink ? 'Đã sao chép!' : 'Chép link'}
                  </button>
                </div>
              </div>
            </div>

            {/* Cột 3: Thẻ Mã QR Làm Bài Trực Tiếp */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-2xs flex flex-col items-center justify-between text-center space-y-3">
              <div className="w-full flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <QrCode className="w-4 h-4 text-indigo-600" />
                  <span>Mã QR Bài Thi</span>
                </span>
                <span className="text-[10px] font-bold text-slate-400">Quét làm bài</span>
              </div>

              {/* QR Image */}
              <div className="p-2.5 bg-slate-50 border border-slate-200/80 rounded-2xl shadow-inner">
                <img
                  src={qrCodeUrl}
                  alt={`Mã QR đề ${quiz.id}`}
                  className="w-36 h-36 object-contain rounded-lg"
                  loading="lazy"
                />
              </div>

              <div className="space-y-1">
                <p className="text-[11px] font-bold text-slate-700">Quét bằng camera điện thoại</p>
                <p className="text-[10px] text-slate-400">Học sinh mở ngay phòng thi mà không cần gõ mã</p>
              </div>

              <a
                href={qrCodeUrl}
                download={`QR_DeThi_${quiz.id}.png`}
                target="_blank"
                rel="noreferrer"
                className="w-full py-1.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition inline-flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Tải ảnh mã QR</span>
              </a>
            </div>
          </div>

          {/* 2. KHỐI TRẠNG THÁI PHÊ CHUẨN & THẨM ĐỊNH CHẤT LƯỢNG AI */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Card 1: Trạng thái phê chuẩn */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-2xs space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <span className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>Trạng Thái Phê Chuẩn Đề Thi</span>
                </span>
                <span
                  className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${
                    isVerified
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                      : 'bg-amber-100 text-amber-800 border border-amber-200'
                  }`}
                >
                  {isVerified ? 'ĐÃ PHÊ CHUẨN ĐẠT CHUẨN' : 'CHỜ DUYỆT / CHƯA PHÊ CHUẨN'}
                </span>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl">
                  <span className="text-slate-500 font-bold">Tiêu chuẩn kiểm duyệt:</span>
                  <span className="font-extrabold text-slate-900">Chương trình GDPT 2018</span>
                </div>
                <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl">
                  <span className="text-slate-500 font-bold">Người phê chuẩn:</span>
                  <span className="font-extrabold text-slate-900">
                    {verifiedBy || (isVerified ? 'Quản trị viên LC Edu' : 'Chưa có')}
                  </span>
                </div>
                <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl">
                  <span className="text-slate-500 font-bold">Thời gian phê chuẩn:</span>
                  <span className="font-extrabold text-slate-900">
                    {verifiedAt ? formatTimestamp(verifiedAt) : isVerified ? 'Đã duyệt đạt chuẩn' : 'Chưa duyệt'}
                  </span>
                </div>
                <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl">
                  <span className="text-slate-500 font-bold">Đề thi nổi bật (Hot):</span>
                  <span className="font-extrabold text-slate-900">
                    {quiz.isHot ? '🔥 Đang nổi bật trên cổng' : 'Không'}
                  </span>
                </div>
              </div>
            </div>

            {/* Card 2: Thẩm định chất lượng AI */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-2xs space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <span className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <BrainCircuit className="w-4 h-4 text-purple-600" />
                  <span>Thẩm Định Sư Phạm Bằng AI</span>
                </span>
                {auditScore !== undefined ? (
                  <span
                    className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${
                      auditPassed || auditScore >= 80
                        ? 'bg-purple-100 text-purple-800 border border-purple-200'
                        : 'bg-amber-100 text-amber-800 border border-amber-200'
                    }`}
                  >
                    {auditScore} / 100 ĐIỂM
                  </span>
                ) : (
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500">
                    Chưa thẩm định AI
                  </span>
                )}
              </div>

              <div className="space-y-2 text-xs">
                {auditScore !== undefined ? (
                  <>
                    <div className="flex items-center justify-between p-2.5 bg-purple-50/60 rounded-xl border border-purple-100">
                      <span className="text-purple-900 font-bold">Kết quả thẩm định:</span>
                      <span className="font-black text-purple-900">
                        {auditPassed || auditScore >= 80 ? '✅ Đạt chuẩn sư phạm GDPT' : '⚠️ Cần hoàn thiện thêm'}
                      </span>
                    </div>

                    {auditRemarks && (
                      <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                        <span className="text-[10px] font-bold text-slate-400 uppercase block">Nhận xét của AI:</span>
                        <p className="text-slate-700 leading-relaxed font-medium italic text-[11px]">
                          "{auditRemarks}"
                        </p>
                      </div>
                    )}

                    {auditSignature && (
                      <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
                        <span>Chữ ký số: <code className="font-mono text-slate-600">{auditSignature.substring(0, 16)}...</code></span>
                        {auditTimestamp && <span>Ngày: {formatTimestamp(auditTimestamp)}</span>}
                      </div>
                    )}

                    {isAdmin && (
                      <div className="pt-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => setShowAIReviewModal(true)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 font-bold text-xs border border-purple-200 transition cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Thẩm định lại</span>
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-center space-y-2.5">
                    <Sparkles className="w-6 h-6 text-slate-400 mx-auto" />
                    <p className="text-slate-600 font-bold">Đề thi chưa thực hiện thẩm định AI</p>
                    <p className="text-slate-400 text-[11px]">
                      Hệ thống tự động chấm điểm độ chuẩn hóa ngôn ngữ, tính sư phạm và độ cân bằng ma trận khi thẩm định.
                    </p>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => setShowAIReviewModal(true)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold text-xs shadow-sm transition cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Thẩm định đề thi</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 3. KHỐI MA TRẬN CHÍNH THỨC & CẤU TRÚC ĐỀ THI */}
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 flex-wrap gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <Sliders className="w-4 h-4 text-indigo-600" />
                <span>Ma Trận Đề Thi Chính Thức (GDPT 2018)</span>
              </span>
              <div className="flex items-center gap-2">
                <span
                  className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${
                    isMatrixEnabled
                      ? 'bg-blue-100 text-blue-800 border border-blue-200'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {isMatrixEnabled ? 'Ma trận đang BẬT' : 'Toàn bộ câu hỏi'}
                </span>
                <span className="text-xs font-extrabold text-indigo-900 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-100">
                  Số câu khi thi: {matrixTotalQuestions} câu
                </span>
              </div>
            </div>

            {/* Phân bổ dạng thức câu hỏi */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider block">
                Phân bổ theo định dạng câu hỏi:
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2 text-center text-xs">
                {/* Phần I: Trắc nghiệm 4 lựa chọn */}
                <div className="p-2.5 bg-blue-50/60 rounded-xl border border-blue-100">
                  <span className="text-[10px] font-bold text-blue-600 block uppercase">Trắc nghiệm</span>
                  <span className="font-black text-blue-900 text-base">
                    {matrixCounts.multiple ?? typeCounts.multiple ?? 0}
                  </span>
                  <span className="text-[10px] text-blue-400 block">câu hỏi</span>
                </div>

                {/* Phần II: Đúng / Sai */}
                <div className="p-2.5 bg-emerald-50/60 rounded-xl border border-emerald-100">
                  <span className="text-[10px] font-bold text-emerald-600 block uppercase">Đúng / Sai</span>
                  <span className="font-black text-emerald-900 text-base">
                    {matrixCounts.truefalse ?? typeCounts.truefalse ?? 0}
                  </span>
                  <span className="text-[10px] text-emerald-400 block">câu hỏi</span>
                </div>

                {/* Phần III: Trả lời ngắn / Điền số */}
                <div className="p-2.5 bg-amber-50/60 rounded-xl border border-amber-100">
                  <span className="text-[10px] font-bold text-amber-600 block uppercase">Trả lời ngắn</span>
                  <span className="font-black text-amber-900 text-base">
                    {matrixCounts.short ?? typeCounts.short ?? 0}
                  </span>
                  <span className="text-[10px] text-amber-400 block">câu hỏi</span>
                </div>

                {/* Tự luận */}
                <div className="p-2.5 bg-purple-50/60 rounded-xl border border-purple-100">
                  <span className="text-[10px] font-bold text-purple-600 block uppercase">Tự luận</span>
                  <span className="font-black text-purple-900 text-base">
                    {matrixCounts.essay ?? typeCounts.essay ?? 0}
                  </span>
                  <span className="text-[10px] text-purple-400 block">câu hỏi</span>
                </div>

                {/* Nối cặp & Khuyết & Sắp xếp */}
                <div className="p-2.5 bg-teal-50/60 rounded-xl border border-teal-100">
                  <span className="text-[10px] font-bold text-teal-600 block uppercase">Dạng mở rộng</span>
                  <span className="font-black text-teal-900 text-base">
                    {(matrixCounts.matching ?? typeCounts.matching ?? 0) +
                      (matrixCounts.cloze ?? typeCounts.cloze ?? 0) +
                      (matrixCounts.ordering ?? typeCounts.ordering ?? 0)}
                  </span>
                  <span className="text-[10px] text-teal-400 block">câu hỏi</span>
                </div>

                {/* Tổng câu ngân hàng */}
                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-500 block uppercase">Tổng ngân hàng</span>
                  <span className="font-black text-slate-900 text-base">{totalQuestions}</span>
                  <span className="text-[10px] text-slate-400 block">câu gốc</span>
                </div>
              </div>
            </div>

            {/* Phân bổ 4 Mức độ nhận thức GDPT 2018 */}
            <div className="pt-2 border-t border-slate-100 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-extrabold text-slate-700">Phân bổ 4 mức độ nhận thức GDPT 2018:</span>
                <span className="text-slate-400 text-[11px] font-medium">Chuẩn ma trận GDĐT</span>
              </div>

              {/* Progress bar trực quan */}
              <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden flex shadow-inner">
                <div style={{ width: `${pctNb}%` }} className="bg-sky-500 transition-all" title={`Nhận biết: ${pctNb}%`} />
                <div style={{ width: `${pctTh}%` }} className="bg-emerald-500 transition-all" title={`Thông hiểu: ${pctTh}%`} />
                <div style={{ width: `${pctVd}%` }} className="bg-amber-500 transition-all" title={`Vận dụng: ${pctVd}%`} />
                <div style={{ width: `${pctVdc}%` }} className="bg-purple-500 transition-all" title={`Vận dụng cao: ${pctVdc}%`} />
              </div>

              {/* Grid 4 mức độ */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="p-2.5 bg-sky-50 rounded-xl border border-sky-100">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sky-800">1. Nhận biết</span>
                    <span className="font-black text-sky-900">{pctNb}%</span>
                  </div>
                  <div className="text-[11px] text-sky-600 mt-0.5">{cognitiveCounts.nhan_biet} câu hỏi</div>
                </div>

                <div className="p-2.5 bg-emerald-50 rounded-xl border border-emerald-100">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-800">2. Thông hiểu</span>
                    <span className="font-black text-emerald-900">{pctTh}%</span>
                  </div>
                  <div className="text-[11px] text-emerald-600 mt-0.5">{cognitiveCounts.thong_hieu} câu hỏi</div>
                </div>

                <div className="p-2.5 bg-amber-50 rounded-xl border border-amber-100">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-amber-800">3. Vận dụng</span>
                    <span className="font-black text-amber-900">{pctVd}%</span>
                  </div>
                  <div className="text-[11px] text-amber-600 mt-0.5">{cognitiveCounts.van_dung} câu hỏi</div>
                </div>

                <div className="p-2.5 bg-purple-50 rounded-xl border border-purple-100">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-purple-800">4. Vận dụng cao</span>
                    <span className="font-black text-purple-900">{pctVdc}%</span>
                  </div>
                  <div className="text-[11px] text-purple-600 mt-0.5">{cognitiveCounts.van_dung_cao} câu hỏi</div>
                </div>
              </div>
            </div>
          </div>

          {/* 4. KHỐI TÍNH NĂNG HỖ TRỢ AI & GIÁM SÁT THÔNG MINH */}
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-2xs space-y-3.5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <span className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <Bot className="w-4 h-4 text-blue-600" />
                <span>Tính Năng Trí Tuệ Nhân Tạo (AI) &amp; Giám Sát Phòng Thi</span>
              </span>
              <span className="text-[11px] font-bold text-slate-400">LC Edu AI Engine</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {/* AI Giải thích thông minh */}
              {(() => {
                const allowedModesVal = structure?.allowedModes || quiz.allowedModes || qData.allowedModes || 'both';
                const allowAiInPractice =
                  allowedModesVal !== 'exam' &&
                  (structure?.allowAiSupport ?? quiz.allowAiSupport ?? qData.allowAiSupport ?? true) !== false;
                return (
                  <div className={`p-3 rounded-xl border space-y-1 ${allowAiInPractice ? 'bg-blue-50/50 border-blue-100' : 'bg-slate-50 border-slate-200'}`}>
                    <div className={`flex items-center gap-1.5 font-extrabold ${allowAiInPractice ? 'text-blue-900' : 'text-slate-700'}`}>
                      <Sparkles className={`w-4 h-4 ${allowAiInPractice ? 'text-blue-600' : 'text-slate-400'}`} />
                      <span>Trợ Lý AI (LCAI)</span>
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      {allowAiInPractice
                        ? 'Hỗ trợ giải thích và hướng dẫn làm bài ở chế độ Luyện tập. Chế độ Kiểm tra luôn tắt.'
                        : allowedModesVal === 'exam'
                        ? 'Đề thi chỉ cho phép chế độ Kiểm tra nên trợ lý LCAI luôn tắt.'
                        : 'Giáo viên đã tắt trợ lý LCAI cho đề thi này.'}
                    </p>
                    <div className="pt-1">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold ${allowAiInPractice ? 'bg-blue-100 text-blue-800' : 'bg-slate-200 text-slate-700'}`}>
                        {allowAiInPractice ? 'Có hỗ trợ (Luyện tập)' : 'Không hỗ trợ'}
                      </span>
                    </div>
                  </div>
                );
              })()}

              {/* Giám sát AI Proctoring */}
              <div className="p-3 bg-indigo-50/50 rounded-xl border border-indigo-100 space-y-1">
                <div className="flex items-center gap-1.5 text-indigo-900 font-extrabold">
                  <ShieldAlert className="w-4 h-4 text-indigo-600" />
                  <span>Giám Sát AI (Proctoring)</span>
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  {isProctoringEnabled
                    ? `BẬT giám sát: ${proctoring?.requireCamera ? 'Camera, ' : ''}${proctoring?.recordScreenLog ? 'Chuyển tab' : ''}`
                    : 'Phòng thi mở tự do, không bật giám sát cưỡng chế.'}
                </p>
                <div className="pt-1">
                  <span
                    className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                      isProctoringEnabled ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {isProctoringEnabled ? 'Đang kích hoạt' : 'Tắt giám sát'}
                  </span>
                </div>
              </div>

              {/* Tự động đảo đề AI */}
              <div className="p-3 bg-purple-50/50 rounded-xl border border-purple-100 space-y-1">
                <div className="flex items-center gap-1.5 text-purple-900 font-extrabold">
                  <Shuffle className="w-4 h-4 text-purple-600" />
                  <span>Đảo Đề &amp; Biến Thể AI</span>
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  {examVariants.length > 0
                    ? `Hỗ trợ ${examVariants.length} mã đề hoán vị cố định (${examVariants.map((v) => v.variantCode).join(', ')})`
                    : 'Tự động hoán vị thứ tự câu hỏi và phương án khi bắt đầu thi.'}
                </p>
                <div className="pt-1">
                  <span className="inline-block px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 text-[10px] font-extrabold">
                    {examVariants.length > 0 ? `${examVariants.length} mã đề` : 'Hoán vị tự động'}
                  </span>
                </div>
              </div>

              {/* Chấm tự luận AI */}
              <div className="p-3 bg-teal-50/50 rounded-xl border border-teal-100 space-y-1">
                <div className="flex items-center gap-1.5 text-teal-900 font-extrabold">
                  <Award className="w-4 h-4 text-teal-600" />
                  <span>Chấm Tự Luận Tự Động</span>
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  {typeCounts.essay
                    ? `Có ${typeCounts.essay} câu tự luận hỗ trợ chấm điểm theo Barem Rubric thông minh.`
                    : 'Đề thi trắc nghiệm hoàn toàn, hệ thống tự động chấm điểm tức thì.'}
                </p>
                <div className="pt-1">
                  <span className="inline-block px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 text-[10px] font-extrabold">
                    {typeCounts.essay ? 'Chấm tự luận AI' : 'Chấm tức thì'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 5. CÁC THÔNG TIN KHÁC CỦA ĐỀ THI (Tệp đính kèm, Bài học liên kết, Cài đặt thi) */}
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-2xs space-y-3.5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <span className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <Tag className="w-4 h-4 text-slate-600" />
                <span>Các Thiết Lập &amp; Tài Liệu Mở Rộng Của Đề</span>
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {/* Chế độ hiển thị đề thi */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Chế độ hiển thị đề</span>
                <span className="font-extrabold text-slate-800 block">
                  {examDisplayMode === 'file_only'
                    ? 'Chỉ xem tệp đính kèm'
                    : examDisplayMode === 'both'
                    ? 'Đề tương tác + Tệp đính kèm'
                    : 'Đề tương tác trực tuyến'}
                </span>
                <span className="text-[10px] text-slate-500">
                  {attachedDoc ? `Có tệp đính kèm: ${attachedDoc.fileName}` : 'Không có tệp đính kèm riêng'}
                </span>
              </div>

              {/* Quyền riêng tư & Đối tượng làm đề */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Đối tượng làm bài</span>
                <span className="font-extrabold text-slate-800 flex items-center gap-1">
                  {accessType === 'all' ? (
                    <>
                      <Globe className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Tất cả học sinh (Công khai)</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5 text-amber-600" />
                      <span>Chỉ định danh sách CodeID</span>
                    </>
                  )}
                </span>
                <span className="text-[10px] text-slate-500">
                  {allowReview ? 'Cho phép xem lại bài làm' : 'Ẩn điểm/bài sau khi nộp'}
                </span>
              </div>

              {/* Bài học liên kết */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Lý thuyết liên kết (/learn)</span>
                {linkedLessonId ? (
                  <div className="space-y-1">
                    <span className="font-extrabold text-emerald-800 block truncate" title={linkedLessonTitle || linkedLessonId}>
                      {linkedLessonTitle || linkedLessonId}
                    </span>
                    <a
                      href={`/learn/${encodeURIComponent(linkedLessonId)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] text-emerald-600 hover:text-emerald-700 font-bold inline-flex items-center gap-1"
                    >
                      <GraduationCap className="w-3 h-3" />
                      <span>Xem bài học lý thuyết</span>
                    </a>
                  </div>
                ) : (
                  <span className="text-slate-400 italic">Không liên kết bài học cụ thể</span>
                )}
              </div>
            </div>

            {/* Tệp đề thi đính kèm nếu có */}
            {attachedDoc && attachedDoc.fileUrl && (
              <div className="mt-3 p-3.5 bg-indigo-50/60 rounded-xl border border-indigo-100 space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-indigo-600" />
                    <span className="font-extrabold text-indigo-950 text-xs">
                      Tệp đính kèm: {attachedDoc.fileName || 'Tài liệu đề thi'}
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-bold uppercase">
                      {attachedDoc.fileType || 'FILE'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAttachedDocPreview((prev) => !prev)}
                      className="px-2.5 py-1 text-xs font-bold text-indigo-700 bg-white hover:bg-indigo-100 border border-indigo-200 rounded-lg transition cursor-pointer"
                    >
                      {showAttachedDocPreview ? 'Thu gọn xem tệp' : 'Xem tệp đính kèm'}
                    </button>
                    {attachedDoc.allowDownload && (
                      <a
                        href={attachedDoc.fileUrl}
                        download={attachedDoc.fileName || 'de-thi'}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1 text-xs font-bold text-emerald-700 bg-white hover:bg-emerald-50 border border-emerald-200 rounded-lg transition inline-flex items-center gap-1"
                      >
                        <Download className="w-3 h-3" />
                        <span>Tải về</span>
                      </a>
                    )}
                  </div>
                </div>

                {showAttachedDocPreview && (
                  <div className="h-[460px] w-full border border-slate-200 rounded-xl overflow-hidden bg-slate-50 mt-2">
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
          </div>
        </div>

        {/* FOOTER BAR */}
        <div className="p-3.5 sm:p-4 bg-white border-t border-slate-200 flex items-center justify-between text-xs font-semibold text-slate-500 shrink-0 flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <span>Mã đề: <b className="font-mono text-slate-800">{quiz.id}</b></span>
            <span>•</span>
            <span>Tổng số câu: <b className="text-slate-800">{totalQuestions} câu</b> (Thi: {matrixTotalQuestions} câu)</span>
            <span>•</span>
            <span>Thời gian: <b className="text-slate-800">{matrixDuration} phút</b></span>
          </div>

          <div className="flex items-center gap-2 ml-auto">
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
                disabled={!isVerified && !auditPassed}
                onClick={() => onToggleVerified(quiz)}
                title={!isVerified && !auditPassed ? 'Cần thẩm định đạt chuẩn (≥80 điểm) trước khi duyệt' : ''}
                className={`px-4 py-2 rounded-xl font-black text-white transition ${
                  !isVerified && !auditPassed
                    ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                    : isVerified
                      ? 'bg-rose-600 hover:bg-rose-700 cursor-pointer'
                      : 'bg-emerald-600 hover:bg-emerald-700 shadow-md shadow-emerald-600/20 cursor-pointer'
                }`}
              >
                {isVerified ? 'Hủy duyệt chuẩn' : auditPassed ? 'Xác nhận duyệt đề này' : 'Cần thẩm định đạt chuẩn để duyệt'}
              </button>
            )}

            <a
              href={examUrl}
              target="_blank"
              rel="noreferrer"
              className="px-5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black rounded-xl shadow-md shadow-blue-500/25 transition cursor-pointer inline-flex items-center gap-1.5"
            >
              <span>Vào làm bài thi</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>

      {showAIReviewModal && (
        <AIReviewModal
          isOpen={showAIReviewModal}
          onClose={() => setShowAIReviewModal(false)}
          questions={questions}
          quizId={quiz.id}
          examMeta={{ title, grade, subject }}
          attachedDocument={attachedDoc}
          onAuditApproved={(auditData) => {
            setLocalAudit({
              score: auditData.score,
              remarks: auditData.remarks,
              passed: auditData.passed,
              signature: auditData.signature,
              timestamp: auditData.timestamp,
            });
            setShowAIReviewModal(false);
          }}
          onToast={() => {}}
        />
      )}
    </div>
  );
};
