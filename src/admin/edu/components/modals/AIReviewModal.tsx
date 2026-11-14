import React, { useState } from 'react';
import {
  ShieldCheck,
  Copy,
  ExternalLink,
  BarChart3,
  X,
  AlertTriangle,
  CheckCircle2,
  Wand2,
  Sparkles,
  Lock,
  CheckCheck,
} from 'lucide-react';
import {
  buildAuditExamPrompt,
  copyTextToClipboard,
  extractJsonFromText,
  openGeminiNotebook,
  generateAuditSignature,
} from '../../services/aiService';
import type { Question, ExamAuditFeedback, ExamAuditCritique } from '../../types';

interface AIReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  questions: Question[];
  quizId?: string;
  examMeta?: { title?: string; grade?: string; subject?: string };
  onApplyFix?: (questionIndex: number, fixedQuestion: Question) => void;
  onApplyAllFixes?: (fixes: { index: number; fixedQuestion: Question }[]) => void;
  onAuditApproved?: (auditData: {
    score: number;
    remarks: string;
    passed: boolean;
    signature: string;
    timestamp: number;
    details?: ExamAuditFeedback;
  }) => void;
  onToast: (msg: string, isError?: boolean) => void;
}

export const AIReviewModal: React.FC<AIReviewModalProps> = ({
  isOpen,
  onClose,
  questions,
  quizId = 'current_quiz',
  examMeta,
  onApplyFix,
  onApplyAllFixes,
  onAuditApproved,
  onToast,
}) => {
  const [jsonInput, setJsonInput] = useState('');
  const [auditReport, setAuditReport] = useState<ExamAuditFeedback | null>(null);
  const [appliedIndices, setAppliedIndices] = useState<Set<number>>(new Set());

  if (!isOpen) return null;

  const handleCopyPrompt = async () => {
    if (questions.length === 0) {
      onToast('Đề thi chưa có câu hỏi nào để thẩm định.', true);
      return;
    }

    const promptText = buildAuditExamPrompt(questions, examMeta);
    const success = await copyTextToClipboard(promptText);
    if (success) {
      onToast('Đã sao chép Prompt thẩm định cho Gemini! Hãy mở Gemini để dán.');
    } else {
      onToast('Không thể sao chép tự động.', true);
    }
  };

  const handleImportReport = () => {
    if (!jsonInput.trim()) {
      onToast('Vui lòng dán kết quả JSON thẩm định từ Gemini.', true);
      return;
    }

    try {
      const data = extractJsonFromText<ExamAuditFeedback>(jsonInput);
      if (!data || typeof data !== 'object') {
        onToast('Định dạng JSON thẩm định không hợp lệ.', true);
        return;
      }
      setAuditReport(data);
      setAppliedIndices(new Set());
      onToast('Đã nạp báo cáo thẩm định đề thi thành công.');
    } catch (err: any) {
      onToast('Lỗi đọc JSON báo cáo: ' + (err?.message || err), true);
    }
  };

  const score = auditReport?.score ?? 0;
  const isPassed = score >= 80;
  const timestamp = Date.now();
  const signature = auditReport
    ? generateAuditSignature(quizId, score, timestamp, auditReport.remarks || '')
    : '';

  const availableFixes = (auditReport?.critiques || []).filter(
    (c) => c.fixedQuestion && !appliedIndices.has(c.index)
  );

  const handleApplySingleFix = (critique: ExamAuditCritique) => {
    if (!critique.fixedQuestion || !onApplyFix) return;
    onApplyFix(critique.index - 1, critique.fixedQuestion);
    setAppliedIndices((prev) => new Set([...prev, critique.index]));
    onToast(`Đã áp dụng gợi ý sửa đổi cho câu số ${critique.index}.`);
  };

  const handleApplyAll = () => {
    if (availableFixes.length === 0 || !onApplyAllFixes) return;
    const batch = availableFixes.map((c) => ({
      index: c.index - 1,
      fixedQuestion: c.fixedQuestion!,
    }));
    onApplyAllFixes(batch);
    setAppliedIndices((prev) => {
      const next = new Set(prev);
      availableFixes.forEach((c) => next.add(c.index));
      return next;
    });
    onToast(`Đã áp dụng tất cả ${batch.length} gợi ý sửa đổi cho đề thi.`);
  };

  const handleConfirmAndSave = () => {
    if (!auditReport || !onAuditApproved) return;
    if (!isPassed) {
      onToast('Đề thi chưa đạt chuẩn tối thiểu 80/100 điểm để cấp chứng nhận đăng tải.', true);
      return;
    }
    onAuditApproved({
      score,
      remarks: auditReport.remarks || '',
      passed: true,
      signature,
      timestamp,
      details: auditReport,
    });
    onToast('Đã lưu kết quả thẩm định và cấp chứng nhận chất lượng cho đề thi!');
    onClose();
  };

  const scoreColor = !auditReport
    ? 'text-slate-700 bg-slate-50 border-slate-200'
    : score < 70
    ? 'text-rose-700 bg-rose-50 border-rose-200'
    : score < 80
    ? 'text-amber-700 bg-amber-50 border-amber-200'
    : 'text-emerald-700 bg-emerald-50 border-emerald-200';

  return (
    <div className="fixed inset-0 z-[10000] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl p-6 md:p-8 max-w-3xl w-full shadow-2xl border border-slate-100 max-h-[92vh] flex flex-col space-y-4 animate-in fade-in zoom-in-95">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5 text-indigo-600">
            <ShieldCheck className="w-6 h-6 shrink-0" />
            <div>
              <h3 className="text-lg font-black text-slate-900">AI Thẩm định &amp; Kiểm duyệt Đề thi</h3>
              <p className="text-xs text-slate-500 font-medium">
                Tiêu chuẩn GDPT 2018 khắt khe • Chấm điểm minh bạch • Chữ ký số chống gian lận
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-slate-600 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto space-y-4 pr-1 text-sm text-slate-700 flex-1">
          {/* Step 1 */}
          <div className="p-4 bg-indigo-50/60 rounded-2xl border border-indigo-100 space-y-3">
            <div className="font-extrabold text-xs text-indigo-800 uppercase tracking-wider flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px]">
                  1
                </span>
                Đề thi hiện tại: <span className="font-black text-indigo-700">{questions.length}</span> câu hỏi
              </span>
              {examMeta?.title && (
                <span className="text-[11px] font-bold text-slate-500 truncate max-w-[200px]">
                  {examMeta.title}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600">
              Nhấn <b>Sao chép Prompt Thẩm định</b> để xuất toàn bộ câu hỏi và barem, dán vào Gemini để tiến hành thẩm định độc lập theo chuẩn GDPT 2018.
            </p>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleCopyPrompt}
                className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Sao chép Prompt Thẩm định</span>
              </button>
              <button
                type="button"
                onClick={openGeminiNotebook}
                className="px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-bold text-xs rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5 text-indigo-600" />
                <span>Mở Gemini Web</span>
              </button>
            </div>
          </div>

          {/* Step 2 */}
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
            <div className="font-extrabold text-xs text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-slate-600 text-white flex items-center justify-center text-[10px]">
                2
              </span>
              Dán kết quả JSON thẩm định từ Gemini
            </div>
            <textarea
              rows={3}
              value={jsonInput}
              onChange={(e) => setJsonInput(e.target.value)}
              placeholder="Dán toàn bộ kết quả JSON thẩm định từ Gemini vào đây (bao gồm score, levels, remarks, critiques)..."
              className="w-full p-3 bg-white border border-slate-200 rounded-xl font-mono text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleImportReport}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-sm transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Nạp Báo cáo Thẩm định</span>
              </button>
            </div>
          </div>

          {/* Report Display */}
          {auditReport && (
            <div className="space-y-4 pt-2">
              {/* Score header */}
              <div className={`p-5 rounded-2xl border flex items-center justify-between gap-4 flex-wrap ${scoreColor}`}>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black uppercase tracking-wider opacity-80">
                      Điểm thẩm định chất lượng
                    </span>
                    {isPassed ? (
                      <span className="px-2 py-0.5 bg-emerald-600 text-white text-[10px] font-extrabold rounded-full">
                        ĐẠT CHUẨN ĐĂNG TẢI (≥ 80)
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 bg-rose-600 text-white text-[10px] font-extrabold rounded-full">
                        CHƯA ĐẠT (Cần sửa để đạt ≥ 80)
                      </span>
                    )}
                  </div>
                  <div className="text-4xl font-black font-mono mt-1">{score}/100</div>
                  <div className="text-[11px] font-mono opacity-70 mt-1 flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    <span>Mã chứng thực số: {signature}</span>
                  </div>
                </div>
                <div className="text-right text-xs font-bold space-y-1">
                  <div>Nhận biết: {auditReport.levels?.['Nhận biết'] || 0} câu</div>
                  <div>Thông hiểu: {auditReport.levels?.['Thông hiểu'] || 0} câu</div>
                  <div>Vận dụng: {auditReport.levels?.['Vận dụng'] || 0} câu</div>
                  <div>Vận dụng cao: {auditReport.levels?.['Vận dụng cao'] || 0} câu</div>
                </div>
              </div>

              {auditReport.remarks && (
                <div className="space-y-1.5">
                  <h4 className="font-extrabold text-slate-900 text-xs uppercase tracking-wider">
                    Nhận xét của Hội đồng Thẩm định:
                  </h4>
                  <p className="text-slate-700 text-xs leading-relaxed bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                    {auditReport.remarks}
                  </p>
                </div>
              )}

              {/* Actionable Critiques & Fixes */}
              {auditReport.critiques && auditReport.critiques.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h4 className="font-extrabold text-slate-900 text-xs uppercase tracking-wider">
                      Chi tiết thẩm định từng câu &amp; Gợi ý sửa đổi:
                    </h4>
                    {availableFixes.length > 0 && onApplyAllFixes && (
                      <button
                        type="button"
                        onClick={handleApplyAll}
                        className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
                      >
                        <Wand2 className="w-3.5 h-3.5" />
                        <span>Áp dụng tất cả gợi ý ({availableFixes.length} câu)</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1 text-xs">
                    {auditReport.critiques.map((item) => {
                      const isApplied = appliedIndices.has(item.index);
                      const isError = item.status === 'error';
                      const isWarning = item.status === 'warning';
                      const isPassedItem = item.status === 'passed' && !item.issue;

                      return (
                        <div
                          key={item.index}
                          className={`p-3 rounded-2xl border space-y-2 transition-all ${
                            isError
                              ? 'bg-rose-50/70 border-rose-200 text-rose-950'
                              : isWarning
                              ? 'bg-amber-50/70 border-amber-200 text-amber-950'
                              : 'bg-emerald-50/50 border-emerald-200 text-emerald-950'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2">
                              {isError ? (
                                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                              ) : isWarning ? (
                                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                              ) : (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                              )}
                              <div>
                                <span className="font-black">Câu {item.index}:</span>{' '}
                                <span>{item.issue || 'Nội dung và đáp án đạt chuẩn GDPT 2018.'}</span>
                              </div>
                            </div>
                            {item.fixedQuestion && (
                              <button
                                type="button"
                                disabled={isApplied}
                                onClick={() => handleApplySingleFix(item)}
                                className={`px-2.5 py-1 text-[11px] font-bold rounded-lg shrink-0 transition-all cursor-pointer ${
                                  isApplied
                                    ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                                    : 'bg-white hover:bg-purple-50 text-purple-700 border border-purple-200 shadow-xs'
                                }`}
                              >
                                {isApplied ? 'Đã áp dụng' : 'Áp dụng sửa câu này'}
                              </button>
                            )}
                          </div>

                          {item.recommendation && (
                            <div className="pl-6 text-[11px] opacity-80 font-medium">
                              💡 <b>Gợi ý điều chỉnh:</b> {item.recommendation}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3 flex-wrap">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all cursor-pointer"
          >
            Đóng
          </button>

          {auditReport && onAuditApproved && (
            <button
              type="button"
              disabled={!isPassed}
              onClick={handleConfirmAndSave}
              className={`px-5 py-2.5 font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer ${
                isPassed
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              <CheckCheck className="w-4 h-4" />
              <span>Xác nhận &amp; Cấp chứng nhận thẩm định</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
