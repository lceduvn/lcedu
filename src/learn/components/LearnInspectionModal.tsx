import React from 'react';
import {
  X,
  BookOpen,
  Calendar,
  Clock,
  Layers,
  User,
  ExternalLink,
  ShieldCheck,
  Flame,
  CheckCircle2,
  FileText,
} from 'lucide-react';
import type { LearnLesson } from '../../types';
import { LearnBlockRenderer } from './LearnBlockRenderer';
import { DocumentViewer } from './DocumentViewer';

interface LearnInspectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  lesson: LearnLesson | null;
  onToggleVerified?: (lesson: LearnLesson) => void;
  onToggleHot?: (lesson: LearnLesson) => void;
  isAdmin?: boolean;
}

export const LearnInspectionModal: React.FC<LearnInspectionModalProps> = ({
  isOpen,
  onClose,
  lesson,
  onToggleVerified,
  onToggleHot,
  isAdmin = false,
}) => {
  if (!isOpen || !lesson) return null;

  const blocks = lesson.blocks || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-5 animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-5xl w-full h-[92vh] max-h-[95vh] shadow-2xl border border-slate-200 flex flex-col overflow-hidden text-slate-800 font-sans">
        {/* HEADER BAR */}
        <div className="p-4 sm:p-5 bg-slate-900 text-white flex items-center justify-between gap-3 shrink-0 border-b border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-indigo-600/30 border border-indigo-500/40 text-indigo-400 flex items-center justify-center shrink-0">
              <BookOpen className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
                  Hồ Sơ Duyệt Bài Học Toàn Diện
                </span>
                <span className="text-[10px] font-mono font-bold text-slate-400">
                  Mã bài: {lesson.id}
                </span>
                {lesson.isVerified ? (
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
              <h2 className="text-base sm:text-lg font-black text-white truncate max-w-xl sm:max-w-2xl mt-0.5" title={lesson.title}>
                {lesson.title}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onToggleHot && (
              <button
                type="button"
                onClick={() => onToggleHot(lesson)}
                className={`p-2 rounded-xl text-xs font-bold transition cursor-pointer border ${
                  lesson.isHot
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-amber-300'
                }`}
                title={lesson.isHot ? 'Bỏ nổi bật' : 'Gắn nổi bật'}
              >
                <Flame className="w-4 h-4 fill-current" />
              </button>
            )}

            {onToggleVerified && (
              <button
                type="button"
                onClick={() => onToggleVerified(lesson)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition cursor-pointer ${
                  lesson.isVerified
                    ? 'bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 border border-rose-500/40'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/30'
                }`}
              >
                {lesson.isVerified ? (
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
              href={`/learn/${encodeURIComponent(lesson.id)}`}
              target="_blank"
              rel="noreferrer"
              className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 border border-slate-700 transition"
              title="Mở giao diện người học"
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

        {/* BODY */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 bg-slate-50">
          {/* Metadata Card */}
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-2xs space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <span className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-blue-600" />
                <span>Thông Tin Bài Giảng</span>
              </span>
              <span className="text-[11px] font-bold text-slate-400">
                Tổng {blocks.length} khối nội dung
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
              <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Môn học</span>
                <span className="font-black text-slate-800 block mt-0.5">{lesson.subject || 'Chưa phân môn'}</span>
              </div>
              <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Khối lớp</span>
                <span className="font-black text-slate-800 block mt-0.5">Khối {lesson.grade || '—'}</span>
              </div>
              <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Niên khóa</span>
                <span className="font-black text-slate-800 block mt-0.5">{lesson.schoolYear || '—'}</span>
              </div>
              <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Tác giả</span>
                <span className="font-black text-slate-800 block mt-0.5 truncate">{lesson.authorName || 'Giáo viên'}</span>
              </div>
              <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Bài tập kèm theo</span>
                <span className="font-black text-indigo-700 block mt-0.5">
                  {lesson.attachedExams?.length ? `${lesson.attachedExams.length} đề / bài thi` : 'Không có'}
                </span>
              </div>
            </div>

            {lesson.description && (
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs text-slate-600 leading-relaxed">
                <b>Mô tả bài học:</b> {lesson.description}
              </div>
            )}
          </div>

          {/* Tệp tài liệu gốc đính kèm (DOCX / PPTX / PDF) */}
          {lesson.originalDocument && (
            <div className="bg-white rounded-2xl p-4 sm:p-6 border border-slate-200/90 shadow-2xs space-y-4">
              <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider pb-2 border-b border-slate-100 flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-blue-600" />
                  <span>Tài Liệu Gốc Đính Kèm ({lesson.originalDocument.fileType.toUpperCase()})</span>
                </span>
                <span className="text-[11px] font-bold text-slate-400 capitalize">
                  Chế độ: {lesson.originalDocument.displayMode}
                </span>
              </h3>
              <DocumentViewer
                fileUrl={lesson.originalDocument.fileUrl}
                fileName={lesson.originalDocument.fileName}
                fileType={lesson.originalDocument.fileType}
                allowDownload={true}
              />
            </div>
          )}

          {/* Chi tiết từng khối nội dung bài học */}
          <div className="bg-white rounded-2xl p-5 sm:p-8 border border-slate-200/90 shadow-2xs space-y-5">
            <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider pb-3 border-b border-slate-100 flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-600" />
              <span>Nội Dung Toàn Văn Bài Giảng</span>
            </h3>

            {blocks.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-xs font-semibold">
                Bài học này chưa có khối nội dung nào.
              </div>
            ) : (
              <div className="space-y-4">
                {blocks.map((block, idx) => (
                  <div key={block.id || idx} className="p-3.5 bg-slate-50/70 rounded-xl border border-slate-100">
                    <div className="text-[10px] font-bold text-slate-400 uppercase mb-1">
                      Mục {idx + 1} • Loại: {block.type}
                    </div>
                    <LearnBlockRenderer block={block} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* FOOTER BAR */}
        <div className="p-3.5 sm:p-4 bg-white border-t border-slate-200 flex items-center justify-between text-xs font-semibold text-slate-500 shrink-0">
          <div>
            Đang duyệt: <b>{lesson.title}</b>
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
                onClick={() => onToggleVerified(lesson)}
                className={`px-4 py-2 rounded-xl font-black text-white transition cursor-pointer ${
                  lesson.isVerified
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-emerald-600 hover:bg-emerald-700 shadow-md shadow-emerald-600/20'
                }`}
              >
                {lesson.isVerified ? 'Hủy duyệt chuẩn' : 'Xác nhận duyệt bài này'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
