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
  Zap,
  Target,
} from 'lucide-react';
import type { QuizQuestion } from './types';

interface QuizAuditSectionProps {
  auditScore?: number;
  auditRemarks?: string;
  auditPassed?: boolean;
  auditTimestamp?: number;
  auditSignature?: string;
  auditDetails?: any;
  questions: QuizQuestion[];
  onOpenAIReview: () => void;
  onSaveDraft: () => void;
  onPublish: () => void;
  isPublishing: boolean;
  isDraft: boolean;
}

export const QuizAuditSection: React.FC<QuizAuditSectionProps> = ({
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

  // Question type counts
  const singleCount = questions.filter((q) => q.type === 'single').length;
  const multiCount = questions.filter((q) => q.type === 'multiple').length;
  const tfCount = questions.filter((q) => q.type === 'true_false').length;
  const shortCount = questions.filter((q) => q.type === 'short').length;

  // Total time and max points
  const totalSeconds = questions.reduce((sum, q) => sum + (q.timeLimit || 20), 0);
  const totalPoints = questions.reduce((sum, q) => sum + (q.points || 1000), 0);

  const formatDuration = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const remainder = sec % 60;
    if (mins === 0) return `${remainder}s`;
    return remainder > 0 ? `${mins}p ${remainder}s` : `${mins} phút`;
  };

  const isApproved = auditScore !== undefined && auditScore >= 80 && Boolean(auditSignature);

  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-in fade-in pb-12 font-sans">
      {/* 1. HEADER BANNER */}
      <div
        className={`rounded-2xl p-4 border shadow-xs transition-all ${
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
                  ? 'Bộ Quiz đã được kiểm định chất lượng xuất bản'
                  : auditScore !== undefined
                  ? 'Bộ Quiz cần tinh chỉnh thêm trước khi công khai'
                  : 'Bắt buộc thẩm định AI trước khi xuất bản'}
              </h2>
              <p className="text-xs text-slate-600 font-medium mt-1 leading-relaxed max-w-2xl">
                Hệ thống LC Edu phân tích tự động cấu trúc câu hỏi, tính chuẩn xác sư phạm và mức độ tương tác theo chuẩn Chương trình GDPT 2018. Đạt tối thiểu 80/100 điểm để công khai lên Kho Quiz.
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

      {/* 2. MA TRẬN 4 CẤP ĐỘ NHẬN THỨC */}
      <div className="bg-white rounded-2xl p-5 md:p-6 border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900">Ma trận cấp độ nhận thức GDPT 2018</h3>
              <p className="text-[11px] text-slate-500 font-medium">
                Tỷ lệ phân bổ thực tế từ {total} câu hỏi trong bộ Quiz hiện tại.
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
            Khung chuẩn khuyến nghị: 40% Nhận biết, 30% Thông hiểu, 20% Vận dụng, 10% Vận dụng cao nhằm tạo hứng thú và tính phân loại thi đua cao.
          </span>
        </div>
      </div>

      {/* 3. THÔNG SỐ TRẬN ĐẤU & CƠ CẤU CÂU HỎI */}
      <div className="bg-white rounded-2xl p-5 md:p-6 border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
          <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
            <Target className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900">Cơ cấu câu hỏi &amp; Thời lượng thi đấu</h3>
            <p className="text-[11px] text-slate-500 font-medium">
              Chi tiết các hình thức câu hỏi tương tác trong phòng đấu trí.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl border border-slate-100 bg-slate-50/70">
            <div className="text-xs text-slate-500 font-bold mb-1">1 đáp án đúng</div>
            <div className="text-xl font-black text-slate-900 font-mono">{singleCount}</div>
            <div className="text-[10px] text-slate-400 font-medium mt-1">Single Choice</div>
          </div>
          <div className="p-3.5 rounded-xl border border-slate-100 bg-slate-50/70">
            <div className="text-xs text-slate-500 font-bold mb-1">Nhiều đáp án đúng</div>
            <div className="text-xl font-black text-slate-900 font-mono">{multiCount}</div>
            <div className="text-[10px] text-slate-400 font-medium mt-1">Multi-Select</div>
          </div>
          <div className="p-3.5 rounded-xl border border-slate-100 bg-slate-50/70">
            <div className="text-xs text-slate-500 font-bold mb-1">Đúng / Sai (4 ý)</div>
            <div className="text-xl font-black text-slate-900 font-mono">{tfCount}</div>
            <div className="text-[10px] text-slate-400 font-medium mt-1">True / False</div>
          </div>
          <div className="p-3.5 rounded-xl border border-slate-100 bg-slate-50/70">
            <div className="text-xs text-slate-500 font-bold mb-1">Điền khuyết / Ngắn</div>
            <div className="text-xl font-black text-slate-900 font-mono">{shortCount}</div>
            <div className="text-[10px] text-slate-400 font-medium mt-1">Short Answer</div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-100 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Clock className="w-5 h-5 text-blue-600" />
              <div>
                <div className="text-xs font-bold text-slate-700">Tổng thời gian dự kiến</div>
                <div className="text-[11px] text-slate-500">Cộng dồn thời gian từng câu</div>
              </div>
            </div>
            <span className="text-lg font-mono font-black text-blue-700">
              {formatDuration(totalSeconds)}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-100 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Zap className="w-5 h-5 text-amber-600" />
              <div>
                <div className="text-xs font-bold text-slate-700">Tổng điểm trần tối đa</div>
                <div className="text-[11px] text-slate-500">Chưa bao gồm điểm thưởng tốc độ</div>
              </div>
            </div>
            <span className="text-lg font-mono font-black text-amber-700">
              {totalPoints.toLocaleString()} pts
            </span>
          </div>
        </div>
      </div>

      {/* 4. CHI TIẾT ĐÁNH GIÁ & CHỮ KÝ SỐ */}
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
            <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-50/80 to-teal-50/80 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-black text-emerald-900 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  MÃ CHỮ KÝ SỐ KIỂM ĐỊNH AI HỢP LỆ
                </div>
                <div className="text-[11px] font-mono text-emerald-700 mt-1 break-all select-all">
                  {auditSignature}
                </div>
                {auditTimestamp && (
                  <div className="text-[10px] text-slate-400 font-mono mt-1">
                    Thời điểm cấp: {new Date(auditTimestamp).toLocaleString('vi-VN')}
                  </div>
                )}
              </div>
              <div className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-mono font-bold text-xs shrink-0 self-start sm:self-auto shadow-xs">
                VERIFIED GDPT 2018
              </div>
            </div>
          )}
        </div>
      )}

      {/* 5. FOOTER HÀNH ĐỘNG */}
      <div className="bg-white rounded-2xl p-4 md:p-5 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="text-xs text-slate-500">
          {isApproved ? (
            <span className="text-emerald-600 font-bold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" /> Bộ Quiz đã đạt chuẩn thẩm định và sẵn sàng xuất bản.
            </span>
          ) : (
            <span className="text-amber-600 font-bold flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" /> Cần thẩm định đạt từ 80 điểm trở lên để mở khóa Xuất bản.
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 justify-end">
          <button
            type="button"
            onClick={onSaveDraft}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs cursor-pointer active:scale-98 transition-all"
          >
            <Save className="w-4 h-4 text-slate-500" />
            <span>Lưu bản nháp</span>
          </button>

          <button
            type="button"
            onClick={onPublish}
            disabled={!isApproved || isPublishing}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs text-white shadow-md transition-all active:scale-98 ${
              isApproved && !isPublishing
                ? 'bg-[#2563EB] hover:bg-[#1D4ED8] shadow-blue-500/20 cursor-pointer'
                : 'bg-slate-300 text-slate-500 cursor-not-allowed shadow-none'
            }`}
          >
            <Send className="w-4 h-4" />
            <span>{isPublishing ? 'Đang xuất bản...' : isDraft ? 'Xuất bản Quiz' : 'Cập nhật Quiz'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
