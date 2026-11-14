import React from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  Sparkles,
  CheckCircle2,
  Clock,
  Layers,
  FileCheck2,
  ChevronRight,
  Info,
  Save,
  Send,
} from 'lucide-react';
import type { Question } from '../types';

interface ExamAuditSectionProps {
  auditScore?: number;
  auditRemarks?: string;
  auditPassed?: boolean;
  auditTimestamp?: any;
  auditSignature?: string;
  auditDetails?: any;
  questions: Question[];
  onOpenAIReview: () => void;
  onSaveDraft: () => void;
  onPublish: () => void;
  isPublishing: boolean;
  isDraft: boolean;
}

export const ExamAuditSection: React.FC<ExamAuditSectionProps> = ({
  auditScore,
  auditRemarks,
  auditPassed,
  auditTimestamp,
  auditSignature,
  auditDetails,
  questions,
  onOpenAIReview,
  onSaveDraft,
  onPublish,
  isPublishing,
  isDraft,
}) => {
  // Cognitive level counts
  const total = questions.length;
  const nhanBiet = questions.filter((q) => q.cognitiveLevel === 'nhan_biet').length;
  const thongHieu = questions.filter((q) => q.cognitiveLevel === 'thong_hieu').length;
  const vanDung = questions.filter((q) => q.cognitiveLevel === 'van_dung').length;
  const vanDungCao = questions.filter((q) => q.cognitiveLevel === 'van_dung_cao').length;

  const pct = (cnt: number) => (total > 0 ? Math.round((cnt / total) * 100) : 0);

  const isApproved = auditScore !== undefined && auditScore >= 80 && Boolean(auditSignature);

  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-in fade-in pb-12 font-sans">
      {/* HEADER BANNER */}
      <div
        className={`rounded-2xl p-6 border shadow-xs transition-all ${
          isApproved
            ? 'bg-gradient-to-br from-emerald-50 via-teal-50 to-white border-emerald-200'
            : auditScore !== undefined
            ? 'bg-gradient-to-br from-amber-50 via-orange-50 to-white border-amber-200'
            : 'bg-gradient-to-br from-blue-50 via-indigo-50 to-white border-blue-200'
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div
              className={`w-14 h-14 rounded-2xl flex items-center justify-center text-2xl font-black shrink-0 ${
                isApproved
                  ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/20'
                  : auditScore !== undefined
                  ? 'bg-amber-500 text-white shadow-md shadow-amber-500/20'
                  : 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
              }`}
            >
              {isApproved ? (
                <ShieldCheck className="w-8 h-8" />
              ) : (
                <Sparkles className="w-8 h-8" />
              )}
            </div>

            <div>
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className="text-xs font-black uppercase tracking-wider text-slate-500">
                  Hội Đồng Thẩm Định AI • Chuẩn GDPT 2018
                </span>
                {isApproved ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#d1fae5] text-[#047857] border border-emerald-200 text-[10px] font-extrabold flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-[#059669]" />
                    ĐÃ ĐẠT CHUẨN XUẤT BẢN ({auditScore}/100)
                  </span>
                ) : auditScore !== undefined ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#ffedd5] text-[#b45309] border border-amber-200 text-[10px] font-extrabold flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3 text-[#d97706]" />
                    CHƯA ĐẠT CHUẨN ({auditScore}/100) - CẦN TỐI THIỂU 80Đ
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#e0e7ff] text-[#4338ca] border border-indigo-200 text-[10px] font-extrabold">
                    CHƯA THẨM ĐỊNH
                  </span>
                )}
              </div>

              <h2 className="text-xl md:text-2xl font-black text-slate-900">
                {isApproved
                  ? 'Đề thi đã được kiểm định chất lượng xuất bản'
                  : auditScore !== undefined
                  ? 'Đề thi cần tinh chỉnh thêm trước khi công khai'
                  : 'Bắt buộc thẩm định AI trước khi xuất bản'}
              </h2>
              <p className="text-xs text-slate-600 font-medium mt-1 leading-relaxed max-w-2xl">
                Quy định LC Edu yêu cầu 100% đề thi xuất bản phải được AI phân tích cấu trúc ma trận, phát hiện câu hỏi lỗi, kiểm định tính khoa học và đạt tối thiểu 80/100 điểm.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenAIReview}
              className="inline-flex items-center gap-2 px-5 py-3 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-extrabold text-xs rounded-xl shadow-md shadow-purple-500/20 active:scale-98 transition-all cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>{auditScore !== undefined ? 'Thẩm định lại bằng AI' : 'Bắt đầu Thẩm định AI'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* MA TRẬN 4 CẤP ĐỘ NHẬN THỨC */}
      <div className="bg-white rounded-2xl p-5 md:p-6 border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900">Ma trận cấp độ nhận thức GDPT 2018</h3>
              <p className="text-[11px] text-slate-500 font-medium">
                Tỷ lệ phân bổ thực tế từ {total} câu hỏi trong đề thi hiện tại.
              </p>
            </div>
          </div>
          <span className="text-xs font-mono font-bold text-slate-700 bg-slate-100 px-3 py-1 rounded-lg">
            Tổng: {total} câu hỏi
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {/* Nhận biết */}
          <div className="p-4 rounded-xl bg-[#d1fae5]/40 border border-emerald-200 space-y-1">
            <div className="flex items-center justify-between text-xs font-bold text-[#047857]">
              <span>1. Nhận biết</span>
              <span className="font-mono text-sm font-black">{pct(nhanBiet)}%</span>
            </div>
            <div className="text-xl font-black font-mono text-emerald-900">
              {nhanBiet} <span className="text-xs font-semibold text-emerald-700">câu</span>
            </div>
            <div className="w-full bg-emerald-100 h-1.5 rounded-full overflow-hidden mt-2">
              <div
                className="bg-emerald-500 h-full rounded-full transition-all"
                style={{ width: `${pct(nhanBiet)}%` }}
              />
            </div>
          </div>

          {/* Thông hiểu */}
          <div className="p-4 rounded-xl bg-[#e0f2fe]/50 border border-sky-200 space-y-1">
            <div className="flex items-center justify-between text-xs font-bold text-[#0369a1]">
              <span>2. Thông hiểu</span>
              <span className="font-mono text-sm font-black">{pct(thongHieu)}%</span>
            </div>
            <div className="text-xl font-black font-mono text-sky-900">
              {thongHieu} <span className="text-xs font-semibold text-sky-700">câu</span>
            </div>
            <div className="w-full bg-sky-100 h-1.5 rounded-full overflow-hidden mt-2">
              <div
                className="bg-sky-500 h-full rounded-full transition-all"
                style={{ width: `${pct(thongHieu)}%` }}
              />
            </div>
          </div>

          {/* Vận dụng */}
          <div className="p-4 rounded-xl bg-[#ffedd5]/50 border border-amber-200 space-y-1">
            <div className="flex items-center justify-between text-xs font-bold text-[#b45309]">
              <span>3. Vận dụng</span>
              <span className="font-mono text-sm font-black">{pct(vanDung)}%</span>
            </div>
            <div className="text-xl font-black font-mono text-amber-900">
              {vanDung} <span className="text-xs font-semibold text-amber-700">câu</span>
            </div>
            <div className="w-full bg-amber-100 h-1.5 rounded-full overflow-hidden mt-2">
              <div
                className="bg-amber-500 h-full rounded-full transition-all"
                style={{ width: `${pct(vanDung)}%` }}
              />
            </div>
          </div>

          {/* Vận dụng cao */}
          <div className="p-4 rounded-xl bg-[#ffe4e6]/50 border border-rose-200 space-y-1">
            <div className="flex items-center justify-between text-xs font-bold text-[#be123c]">
              <span>4. Vận dụng cao</span>
              <span className="font-mono text-sm font-black">{pct(vanDungCao)}%</span>
            </div>
            <div className="text-xl font-black font-mono text-rose-900">
              {vanDungCao} <span className="text-xs font-semibold text-rose-700">câu</span>
            </div>
            <div className="w-full bg-rose-100 h-1.5 rounded-full overflow-hidden mt-2">
              <div
                className="bg-rose-500 h-full rounded-full transition-all"
                style={{ width: `${pct(vanDungCao)}%` }}
              />
            </div>
          </div>
        </div>

        <div className="p-3 bg-slate-50 border border-slate-200/60 rounded-xl text-xs text-slate-600 flex items-center gap-2">
          <Info className="w-4 h-4 text-blue-600 shrink-0" />
          <span>
            Chuẩn khuyến nghị Bộ GD&amp;ĐT: 40% Nhận biết, 30% Thông hiểu, 20% Vận dụng, 10% Vận dụng cao.
          </span>
        </div>
      </div>

      {/* CHI TIẾT ĐÁNH GIÁ & CHỮ KÝ SỐ */}
      {auditScore !== undefined && (
        <div className="bg-white rounded-2xl p-5 md:p-6 border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
              <FileCheck2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900">Kết quả thẩm định chi tiết &amp; Chữ ký số</h3>
              <p className="text-[11px] text-slate-500 font-medium">
                Chứng nhận cấp bởi hệ thống Thẩm định AI tự động của LC Edu.
              </p>
            </div>
          </div>

          {auditRemarks && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-700 leading-relaxed space-y-1">
              <span className="font-extrabold text-slate-900 block">Nhận xét của Hội đồng AI:</span>
              <p className="whitespace-pre-wrap">{auditRemarks}</p>
            </div>
          )}

          {auditSignature && (
            <div className="flex items-center justify-between p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-200 text-xs text-emerald-900 flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-extrabold">Chữ ký số xác thực:</span>
                <span className="font-mono text-[11px] bg-white px-2 py-0.5 rounded border border-emerald-300">
                  {auditSignature}
                </span>
              </div>
              {auditTimestamp && (
                <span className="text-[11px] text-emerald-700 font-medium">
                  {new Date(auditTimestamp).toLocaleString('vi-VN')}
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* FOOTER ACTIONS */}
      <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200/80">
        <button
          type="button"
          onClick={onSaveDraft}
          disabled={isPublishing}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-extrabold text-xs transition-all cursor-pointer shadow-xs disabled:opacity-50"
        >
          <Save className="w-4 h-4 text-amber-600" />
          <span>{isDraft ? 'Lưu bản nháp' : 'Lưu thay đổi'}</span>
        </button>

        <button
          type="button"
          onClick={onPublish}
          disabled={isPublishing}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs transition-all cursor-pointer shadow-md shadow-blue-500/20 active:scale-98 disabled:opacity-50"
        >
          <Send className="w-4 h-4" />
          <span>{isPublishing ? 'Đang xử lý...' : isDraft ? 'Đăng đề ngay' : 'Cập nhật đề thi'}</span>
        </button>
      </div>
    </div>
  );
};
