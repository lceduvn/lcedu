import React, { useState, useEffect, useRef } from 'react';
import {
  ShieldCheck,
  BarChart3,
  X,
  AlertTriangle,
  CheckCircle2,
  Wand2,
  Sparkles,
  Lock,
  CheckCheck,
  RefreshCw,
  FileText,
  Key,
  BookOpen,
  Edit3,
  Loader2,
  ExternalLink,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { auditExamOnline } from '../../services/aiService';
import type { Question, ExamAuditFeedback, ExamAuditCritique, AttachedExamDocument } from '../../types';

interface AIReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  questions: Question[];
  quizId?: string;
  examMeta?: { title?: string; grade?: string; subject?: string };
  attachedDocument?: AttachedExamDocument | null;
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
  onOpenKeyModal?: () => void;
}

export const AIReviewModal: React.FC<AIReviewModalProps> = ({
  isOpen,
  onClose,
  questions,
  quizId = 'current_quiz',
  examMeta,
  attachedDocument,
  onApplyFix,
  onApplyAllFixes,
  onAuditApproved,
  onToast,
  onOpenKeyModal,
}) => {
  const [isAuditing, setIsAuditing] = useState(false);
  const [auditProgressText, setAuditProgressText] = useState('');
  const [auditReport, setAuditReport] = useState<ExamAuditFeedback | null>(null);
  const [appliedIndices, setAppliedIndices] = useState<Set<number>>(new Set());
  const [modifiedIndices, setModifiedIndices] = useState<Set<number>>(new Set());
  const [showNotebookBox, setShowNotebookBox] = useState(false);
  const [notebookContext, setNotebookContext] = useState('');
  const [editingQuestionIdx, setEditingQuestionIdx] = useState<number | null>(null);
  const [manualEditText, setManualEditText] = useState('');
  const [hasApiKey, setHasApiKey] = useState(true);
  const auditRequestIdRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Kiểm tra sự tồn tại của API Key
  const checkApiKeyStatus = () => {
    try {
      const rawUser = localStorage.getItem('nd_user');
      let key = '';
      if (rawUser) {
        const u = JSON.parse(rawUser);
        key = u.customGeminiKey || '';
      }
      if (!key) {
        key = localStorage.getItem('custom_gemini_key') || localStorage.getItem('gemini_api_key') || '';
      }
      setHasApiKey(Boolean(key && key.trim() && !key.includes('PLACEHOLDER')));
    } catch (_) {
      setHasApiKey(false);
    }
  };

  useEffect(() => {
    checkApiKeyStatus();

    // Lắng nghe thay đổi storage từ tab/modal khác
    const handleStorageChange = () => {
      checkApiKeyStatus();
    };
    window.addEventListener('storage', handleStorageChange);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      if (!isOpen) {
        abortControllerRef.current?.abort();
        abortControllerRef.current = null;
      }
    };
  }, [isOpen]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
    };
  }, []);

  if (!isOpen) return null;

  // Xử lý Thẩm định AI toàn bộ
  const handleStartFullAudit = async () => {
    if (!questions || questions.length === 0) {
      onToast('Đề thi chưa có câu hỏi nào để thẩm định.', true);
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const reqId = ++auditRequestIdRef.current;

    setIsAuditing(true);
    setAuditProgressText(
      attachedDocument?.fileUrl
        ? 'Đang đối chiếu file PDF đề thi với phiếu trả lời và thẩm định GDPT 2018...'
        : 'Đang thẩm định độc lập từng câu hỏi theo chuẩn quốc gia GDPT 2018...'
    );

    try {
      const report = await auditExamOnline({
        questions,
        quizId,
        examMeta,
        attachedPdfUrl: attachedDocument?.fileUrl,
        notebookContext: notebookContext.trim() || undefined,
        signal: controller.signal,
      });

      if (reqId !== auditRequestIdRef.current || controller.signal.aborted) return;

      setAuditReport(report);
      setAppliedIndices(new Set());
      setModifiedIndices(new Set());
      setEditingQuestionIdx(null);

      if (report.score >= 80) {
        onToast(`Thẩm định hoàn tất! Đề thi ĐẠT CHUẨN (${report.score}/100 điểm).`);
      } else {
        onToast(`Thẩm định hoàn tất: Đề thi đạt ${report.score}/100 điểm. Cần sửa các câu bị báo lỗi.`, true);
      }
    } catch (err: any) {
      if (reqId !== auditRequestIdRef.current || controller.signal.aborted || err?.name === 'AbortError') return;
      onToast('Lỗi thẩm định AI: ' + (err?.message || err), true);
    } finally {
      if (reqId === auditRequestIdRef.current) {
        setIsAuditing(false);
        setAuditProgressText('');
      }
    }
  };

  // Xử lý Thẩm định lại các câu đã sửa (Re-Audit Modified Questions)
  const handleReAuditModified = async () => {
    const indicesToAudit = Array.from(modifiedIndices);
    if (indicesToAudit.length === 0) {
      onToast('Chưa có câu hỏi nào được sửa đổi để thẩm định lại.', true);
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const reqId = ++auditRequestIdRef.current;

    setIsAuditing(true);
    setAuditProgressText(`Đang thẩm định lại ${indicesToAudit.length} câu hỏi đã được chỉnh sửa...`);

    try {
      const report = await auditExamOnline({
        questions,
        quizId,
        examMeta,
        specificIndices: indicesToAudit,
        previousFeedback: auditReport || undefined,
        attachedPdfUrl: attachedDocument?.fileUrl,
        notebookContext: notebookContext.trim() || undefined,
        signal: controller.signal,
      });

      if (reqId !== auditRequestIdRef.current || controller.signal.aborted) return;

      setAuditReport(report);
      setModifiedIndices(new Set());
      setEditingQuestionIdx(null);

      if (report.score >= 80) {
        onToast(`Đã cập nhật điểm số mới: ${report.score}/100 điểm! Đề thi đã ĐẠT CHUẨN.`);
      } else {
        onToast(`Đã cập nhật lại điểm số: ${report.score}/100 điểm.`);
      }
    } catch (err: any) {
      if (reqId !== auditRequestIdRef.current || controller.signal.aborted || err?.name === 'AbortError') return;
      onToast('Lỗi thẩm định lại: ' + (err?.message || err), true);
    } finally {
      if (reqId === auditRequestIdRef.current) {
        setIsAuditing(false);
        setAuditProgressText('');
      }
    }
  };

  // Áp dụng sửa 1 câu bằng bản sửa của AI
  const handleApplySingleFix = (critique: ExamAuditCritique) => {
    if (!onApplyFix) return;
    const qIdx = critique.questionIndex;
    const currentQ = questions[qIdx];
    if (!currentQ) return;

    let targetFixedQ: Question | null = critique.fixedQuestion || null;

    // Nếu AI không trả về fixedQuestion đầy đủ nhưng có gợi ý text hoặc câu hỏi cần sửa
    if (!targetFixedQ) {
      if (critique.suggestedCorrection) {
        targetFixedQ = {
          ...currentQ,
          explanation: currentQ.explanation
            ? `${currentQ.explanation}\n\n[Gợi ý sửa từ Hội đồng AI]: ${critique.suggestedCorrection}`
            : `[Gợi ý sửa từ Hội đồng AI]: ${critique.suggestedCorrection}`,
        };
      }
    }

    if (!targetFixedQ) return;

    onApplyFix(qIdx, targetFixedQ);
    setAppliedIndices((prev) => new Set([...prev, qIdx]));
    setModifiedIndices((prev) => new Set([...prev, qIdx]));
    onToast(`Đã áp dụng bản sửa AI cho câu ${qIdx + 1}. Bạn có thể bấm "Thẩm định lại câu đã sửa" để nâng điểm.`);
  };

  // Các câu có đề xuất sửa từ AI (hoặc có fixedQuestion, hoặc có suggestedCorrection)
  const availableFixes = (auditReport?.critiques || []).filter((c) => {
    if (appliedIndices.has(c.questionIndex)) return false;
    return Boolean(c.fixedQuestion || (c.suggestedCorrection && c.suggestedCorrection.trim().length > 0));
  });

  const handleApplyAll = () => {
    if (availableFixes.length === 0 || !onApplyAllFixes) return;
    const batch = availableFixes.map((c) => {
      const qIdx = c.questionIndex;
      const currentQ = questions[qIdx];
      let fixedQ: Question = c.fixedQuestion || {
        ...currentQ,
        explanation: currentQ?.explanation
          ? `${currentQ.explanation}\n\n[Gợi ý sửa từ Hội đồng AI]: ${c.suggestedCorrection}`
          : `[Gợi ý sửa từ Hội đồng AI]: ${c.suggestedCorrection || ''}`,
      };
      return {
        index: qIdx,
        fixedQuestion: fixedQ,
      };
    });
    onApplyAllFixes(batch);
    setAppliedIndices((prev) => {
      const next = new Set(prev);
      availableFixes.forEach((c) => next.add(c.questionIndex));
      return next;
    });
    setModifiedIndices((prev) => {
      const next = new Set(prev);
      availableFixes.forEach((c) => next.add(c.questionIndex));
      return next;
    });
    onToast(`Đã áp dụng tất cả ${batch.length} câu hỏi gợi ý sửa đổi. Hãy bấm "Thẩm định lại câu đã sửa" để chấm lại.`);
  };

  // Mở trình sửa tay cho câu hỏi
  const handleStartManualEdit = (critique: ExamAuditCritique) => {
    const qIdx = critique.questionIndex;
    const q = questions[qIdx];
    setEditingQuestionIdx(qIdx);
    setManualEditText(q?.question || '');
  };

  // Lưu sửa tay cho câu hỏi
  const handleSaveManualEdit = (qIdx: number) => {
    if (!onApplyFix) return;
    const currentQ = questions[qIdx];
    if (currentQ) {
      const updatedQ = { ...currentQ, question: manualEditText };
      onApplyFix(qIdx, updatedQ);
      setModifiedIndices((prev) => new Set([...prev, qIdx]));
      setEditingQuestionIdx(null);
      onToast(`Đã lưu câu hỏi số ${qIdx + 1}. Bấm "Thẩm định lại câu đã sửa" để chấm lại câu này.`);
    }
  };

  // Xác nhận và lưu kết quả thẩm định
  const score = auditReport?.score ?? 0;
  const isPassed = score >= 80;

  const handleConfirmAndSave = () => {
    if (!auditReport || !onAuditApproved) return;
    if (!isPassed) {
      onToast('Đề thi chưa đạt chuẩn tối thiểu 80/100 điểm để cấp chứng nhận xuất bản.', true);
      return;
    }
    onAuditApproved({
      score,
      remarks: auditReport.remarks || '',
      passed: true,
      signature: auditReport.auditSignature || '',
      timestamp: auditReport.auditTimestamp || Date.now(),
      details: auditReport,
    });
    onToast(`Đã lưu chứng nhận thẩm định (${score}/100 điểm) cho đề thi!`);
    onClose();
  };

  const scoreBadgeColor = !auditReport
    ? 'bg-slate-100 text-slate-700 border-slate-200'
    : score < 70
    ? 'bg-rose-50 text-rose-800 border-rose-200'
    : score < 80
    ? 'bg-amber-50 text-amber-800 border-amber-200'
    : 'bg-emerald-50 text-emerald-800 border-emerald-200';

  return (
    <div className="fixed inset-0 z-[10000] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-3xl p-5 sm:p-7 max-w-3xl w-full shadow-2xl border border-slate-100 max-h-[92vh] flex flex-col space-y-4 animate-in fade-in zoom-in-95">
        
        {/* MODAL HEADER */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-black shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-black text-slate-900">AI Thẩm Định Đề Thi GDPT 2018</h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-indigo-100 text-indigo-700">
                  Chuẩn Quốc Gia
                </span>
              </div>
              <p className="text-[11px] text-slate-500 font-medium">
                Cơ cấu 70đ kiến thức &amp; đáp án • 30đ trình bày, KaTeX &amp; chính tả • Trừng phạt nặng lỗi sai kiến thức
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-slate-600 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* API KEY NOTIFICATION BANNER IF MISSING */}
        {!hasApiKey && (
          <div className="p-3 bg-amber-50/90 border border-amber-200 rounded-2xl flex items-center justify-between gap-3 text-xs text-amber-900">
            <div className="flex items-center gap-2">
              <Key className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Bạn chưa cấu hình <b>Google Gemini API Key</b>. Khuyến nghị nhập API Key cá nhân miễn phí từ{' '}
                <a
                  href="https://aistudio.google.com/app/apikey"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold underline text-amber-800"
                >
                  aistudio.google.com
                </a>{' '}
                để tăng tốc độ thẩm định.
              </span>
            </div>
            {onOpenKeyModal && (
              <button
                type="button"
                onClick={() => {
                  onOpenKeyModal();
                  // Kiểm tra lại key sau khi modal đóng
                  setTimeout(checkApiKeyStatus, 1000);
                  setTimeout(checkApiKeyStatus, 2500);
                }}
                className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl text-[11px] shrink-0 transition"
              >
                Nhập Key
              </button>
            )}
          </div>
        )}

        {/* MODAL BODY */}
        <div className="overflow-y-auto space-y-4 pr-1 text-sm text-slate-700 flex-1">
          
          {/* ACTION BAR: BẮT ĐẦU THẨM ĐỊNH & THẨM ĐỊNH LẠI CÂU ĐÃ SỬA */}
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-black text-slate-800 flex items-center gap-2">
                <span>Số câu hỏi: <strong className="text-blue-600">{questions.length}</strong></span>
                {attachedDocument?.fileUrl && (
                  <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 text-[10px] font-bold flex items-center gap-1">
                    <FileText className="w-3 h-3" /> Đính kèm PDF
                  </span>
                )}
                {examMeta?.title && (
                  <span className="text-slate-500 font-normal truncate max-w-[200px] text-[11px]">
                    {examMeta.title}
                  </span>
                )}
              </div>

              {/* Nút mở rộng Gemini Notebook Context */}
              <button
                type="button"
                onClick={() => setShowNotebookBox(!showNotebookBox)}
                className="text-[11px] text-indigo-600 hover:text-indigo-800 font-bold flex items-center gap-1 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>{showNotebookBox ? 'Ẩn tài liệu tham khảo' : 'Tài liệu Gemini Notebook / SGK'}</span>
                {showNotebookBox ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
            </div>

            {/* Khung nhập tài liệu tham khảo / Gemini Notebook context */}
            {showNotebookBox && (
              <div className="p-3 bg-white rounded-xl border border-indigo-100 space-y-1.5 animate-in fade-in duration-150">
                <label className="text-[11px] font-bold text-slate-700 block">
                  Ngữ cảnh tài liệu / Chuyên đề học liệu (Gemini Notebook / Sách giáo khoa):
                </label>
                <textarea
                  rows={2}
                  value={notebookContext}
                  onChange={(e) => setNotebookContext(e.target.value)}
                  placeholder="Dán nội dung sách giáo khoa, ma trận chuyên đề hoặc ghi chú tài liệu để AI đối chiếu chuẩn kiến thức..."
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-sans text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            )}

            {/* Các nút bấm Thẩm định */}
            <div className="flex items-center gap-2 flex-wrap pt-1">
              <button
                type="button"
                disabled={isAuditing}
                onClick={handleStartFullAudit}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs rounded-xl shadow-xs transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer disabled:opacity-50"
              >
                {isAuditing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>{auditReport ? 'Thẩm định lại toàn bộ đề' : 'Bắt đầu Thẩm định AI'}</span>
              </button>

              {/* Nút Thẩm định lại các câu đã sửa */}
              {modifiedIndices.size > 0 && (
                <button
                  type="button"
                  disabled={isAuditing}
                  onClick={handleReAuditModified}
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white font-black text-xs rounded-xl shadow-xs transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer disabled:opacity-50"
                >
                  {isAuditing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  <span>Thẩm định lại câu đã sửa ({modifiedIndices.size} câu)</span>
                </button>
              )}

              {/* Nút Áp dụng tất cả trên thanh công cụ chính nếu có câu đề xuất sửa */}
              {availableFixes.length > 0 && onApplyAllFixes && (
                <button
                  type="button"
                  disabled={isAuditing}
                  onClick={handleApplyAll}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl shadow-xs transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer disabled:opacity-50 animate-in fade-in"
                  title="Tự động áp dụng tất cả các câu hỏi có gợi ý sửa đổi từ AI"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>Áp dụng tất cả đề xuất sửa ({availableFixes.length} câu)</span>
                </button>
              )}
            </div>

            {/* Dòng trạng thái tiến trình AI */}
            {isAuditing && (
              <div className="flex items-center gap-2 text-xs font-bold text-indigo-700 pt-1 animate-pulse">
                <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                <span>{auditProgressText || 'Đang thẩm định đề thi qua AI...'}</span>
              </div>
            )}
          </div>

          {/* KẾT QUẢ THẨM ĐỊNH (BÁO CÁO CHI TIẾT) */}
          {auditReport && (
            <div className="space-y-4 pt-1 animate-in fade-in">
              {/* Header Điểm Thẩm Định */}
              <div className={`p-4 sm:p-5 rounded-2xl border flex items-center justify-between gap-4 flex-wrap ${scoreBadgeColor}`}>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-black uppercase tracking-wider opacity-80">
                      Điểm Thẩm Định Đề Thi
                    </span>
                    {isPassed ? (
                      <span className="px-2.5 py-0.5 bg-emerald-600 text-white text-[10px] font-black rounded-full flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> ĐẠT CHUẨN XUẤT BẢN ($\ge 80$)
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 bg-rose-600 text-white text-[10px] font-black rounded-full flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" /> CHƯA ĐẠT CHUẨN (Cần $\ge 80$ để được duyệt)
                      </span>
                    )}
                  </div>
                  <div className="text-3xl sm:text-4xl font-black font-mono mt-1">{score}/100</div>
                  {auditReport.auditSignature && (
                    <div className="text-[10px] font-mono opacity-80 mt-1 flex items-center gap-1">
                      <Lock className="w-3 h-3 text-emerald-600" />
                      <span>Chữ ký số: {auditReport.auditSignature}</span>
                    </div>
                  )}
                </div>

                <div className="text-right text-xs font-bold space-y-1">
                  <div>Nhận biết: {auditReport.levels?.['Nhận biết'] ?? 0} câu</div>
                  <div>Thông hiểu: {auditReport.levels?.['Thông hiểu'] ?? 0} câu</div>
                  <div>Vận dụng: {auditReport.levels?.['Vận dụng'] ?? 0} câu</div>
                  <div>Vận dụng cao: {auditReport.levels?.['Vận dụng cao'] ?? 0} câu</div>
                </div>
              </div>

              {/* Nhận xét chuyên gia */}
              {auditReport.remarks && (
                <div className="space-y-1">
                  <h4 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider">
                    Nhận xét của Chuyên gia Thẩm định:
                  </h4>
                  <p className="text-slate-700 text-xs leading-relaxed bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                    {auditReport.remarks}
                  </p>
                </div>
              )}

              {/* Danh sách từng câu hỏi & Chấm điểm độc lập */}
              {auditReport.critiques && auditReport.critiques.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h4 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider">
                      Đánh Giá &amp; Chấm Điểm Độc Lập Từng Câu:
                    </h4>
                    {availableFixes.length > 0 && onApplyAllFixes && (
                      <button
                        type="button"
                        onClick={handleApplyAll}
                        className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
                      >
                        <Wand2 className="w-3.5 h-3.5" />
                        <span>Áp dụng tất cả sửa đổi ({availableFixes.length} câu)</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-2 max-h-80 overflow-y-auto pr-1 text-xs">
                    {auditReport.critiques.map((item) => {
                      const qIdx = item.questionIndex;
                      const isApplied = appliedIndices.has(qIdx);
                      const isModified = modifiedIndices.has(qIdx);
                      const isError = item.status === 'error';
                      const isWarning = item.status === 'warning';
                      const qScore = item.score ?? (isError ? 4 : isWarning ? 7 : 10);
                      const isEditingThis = editingQuestionIdx === qIdx;

                      return (
                        <div
                          key={qIdx}
                          className={`p-3 rounded-2xl border space-y-2 transition-all ${
                            isError
                              ? 'bg-rose-50/70 border-rose-200 text-rose-950'
                              : isWarning
                              ? 'bg-amber-50/70 border-amber-200 text-amber-950'
                              : 'bg-emerald-50/50 border-emerald-200 text-emerald-950'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2 min-w-0">
                              {isError ? (
                                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                              ) : isWarning ? (
                                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                              ) : (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                              )}
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-black text-slate-900">Câu {qIdx + 1}:</span>
                                  <span className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-black ${
                                    qScore >= 8 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                                  }`}>
                                    {qScore}/10 điểm
                                  </span>
                                  {isModified && (
                                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-purple-100 text-purple-700">
                                      Đã sửa (Chờ thẩm định lại)
                                    </span>
                                  )}
                                </div>
                                <p className="mt-1 text-slate-800">
                                  {item.comment || (isError ? 'Phát hiện lỗi cần khắc phục' : 'Đạt yêu cầu')}
                                </p>
                              </div>
                            </div>

                            {/* Nút thao tác câu hỏi: Áp dụng AI fix hoặc Sửa tay */}
                            <div className="flex items-center gap-1.5 shrink-0">
                              {(item.fixedQuestion || (item.suggestedCorrection && item.suggestedCorrection.trim())) && (
                                <button
                                  type="button"
                                  disabled={isApplied}
                                  onClick={() => handleApplySingleFix(item)}
                                  className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                                    isApplied
                                      ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                                      : 'bg-white hover:bg-purple-50 text-purple-700 border border-purple-200 shadow-xs'
                                  }`}
                                >
                                  {isApplied ? 'Đã áp dụng' : 'Áp dụng sửa'}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleStartManualEdit(item)}
                                className="px-2 py-1 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg text-[11px] font-bold shadow-xs cursor-pointer"
                                title="Sửa nội dung câu hỏi"
                              >
                                <Edit3 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>

                          {/* Chi tiết danh sách lỗi phát hiện */}
                          {item.issues && item.issues.length > 0 && (
                            <div className="pl-6 space-y-0.5">
                              {item.issues.map((iss, iIdx) => (
                                <div key={iIdx} className="text-[11px] text-rose-700 font-medium">
                                  • {iss}
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Gợi ý sửa */}
                          {item.suggestedCorrection && (
                            <div className="pl-6 text-[11px] text-slate-600 font-medium">
                              💡 <b>Gợi ý:</b> {item.suggestedCorrection}
                            </div>
                          )}

                          {/* Khung sửa tay câu hỏi ngay tại chỗ */}
                          {isEditingThis && (
                            <div className="mt-2 p-3 bg-white rounded-xl border border-blue-200 space-y-2">
                              <label className="text-[11px] font-bold text-blue-900 block">
                                Chỉnh sửa nội dung Câu {qIdx + 1}:
                              </label>
                              <textarea
                                rows={2}
                                value={manualEditText}
                                onChange={(e) => setManualEditText(e.target.value)}
                                className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-sans text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                              />
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingQuestionIdx(null)}
                                  className="px-2.5 py-1 text-slate-600 hover:bg-slate-100 rounded-md text-[11px] font-bold"
                                >
                                  Hủy
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSaveManualEdit(qIdx)}
                                  className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-[11px] font-bold shadow-xs"
                                >
                                  Lưu câu hỏi
                                </button>
                              </div>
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

        {/* MODAL FOOTER */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3 flex-wrap">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all cursor-pointer"
          >
            Đóng
          </button>

          {auditReport && onAuditApproved && (
            <button
              type="button"
              disabled={!isPassed}
              onClick={handleConfirmAndSave}
              className={`px-5 py-2 font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer ${
                isPassed
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              <CheckCheck className="w-4 h-4" />
              <span>Xác nhận &amp; Cấp chứng nhận thẩm định ({score}/100đ)</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
