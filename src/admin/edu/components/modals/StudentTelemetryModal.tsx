import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  X,
  Clock,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Activity,
  Copy,
  ExternalLink,
  Search,
  Filter,
  Eye,
  Sparkles,
  FileText,
  ListOrdered,
  HelpCircle,
  Video,
  Calendar,
  Globe,
  MapPin,
  Download,
} from 'lucide-react';
import { computeCheatSuspicionAnalysis, fetchProgressMediaSegments } from '../../services/firebaseService';
import {
  computeMediaRetentionStatus,
  downloadProctoringVideosAsZip,
  resolveAuthorizedMediaUrl,
} from '../../services/proctoringMediaStore';
import { formatExamDateTimeParts } from '../../services/examAccessTelemetry';
import { normalizeShortDecimalAnswer } from '../../services/aiService';
import { extractEvidenceIdFromFile } from '../../services/proctoringWatermark';
import { LatexRenderer } from '../LatexRenderer';
import type { StudentSubmissionRecord, Question, ProctoringMediaSegment } from '../../types';

interface StudentTelemetryModalProps {
  isOpen: boolean;
  onClose: () => void;
  submission: StudentSubmissionRecord | null;
  totalQuestions?: number;
  questions?: Question[];
}

export const StudentTelemetryModal: React.FC<StudentTelemetryModalProps> = ({
  isOpen,
  onClose,
  submission,
  totalQuestions = 20,
  questions = [],
}) => {
  const [modalTab, setModalTab] = useState<'answers' | 'telemetry' | 'video' | 'ai'>('answers');
  const [filterType, setFilterType] = useState<'all' | 'violations' | 'answers'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [cloudSegments, setCloudSegments] = useState<ProctoringMediaSegment[]>([]);
  const [selectedSegIdx, setSelectedSegIdx] = useState<number>(0);
  const [resolvedVideoUrl, setResolvedVideoUrl] = useState<string>('');
  const [zipStatus, setZipStatus] = useState<string>('');
  const [loadingSegments, setLoadingSegments] = useState<boolean>(false);
  const [extractorResult, setExtractorResult] = useState<{
    evidenceId: string | null;
    source: string;
    detail: string;
  } | null>(null);
  const [extracting, setExtracting] = useState(false);

  useEffect(() => {
    if (!isOpen || !submission) return;
    const base = Array.isArray(submission.proctoringMediaSegments)
      ? submission.proctoringMediaSegments
      : [];
    setCloudSegments(base);
    setSelectedSegIdx(0);

    let cancelled = false;
    if (submission.examId && submission.studentNdid) {
      setLoadingSegments(true);
      fetchProgressMediaSegments(submission.examId, submission.studentNdid)
        .then((remoteSegs) => {
          if (cancelled || !Array.isArray(remoteSegs) || remoteSegs.length === 0) return;
          const byUrl = new Map<string, ProctoringMediaSegment>();
          [...base, ...remoteSegs].forEach((s) => {
            if (s?.url) byUrl.set(s.url, s);
          });
          const merged = Array.from(byUrl.values()).sort((a, b) => a.index - b.index);
          setCloudSegments(merged);
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setLoadingSegments(false);
        });
    }
    return () => {
      cancelled = true;
    };
  }, [isOpen, submission?.id, submission?.examId, submission?.studentNdid]);

  useEffect(() => {
    const rawUrl = cloudSegments[selectedSegIdx]?.url || '';
    if (!rawUrl) {
      setResolvedVideoUrl('');
      return;
    }
    let cancelled = false;
    resolveAuthorizedMediaUrl(rawUrl)
      .then((u) => {
        if (!cancelled) setResolvedVideoUrl(u);
      })
      .catch(() => {
        if (!cancelled) setResolvedVideoUrl(rawUrl);
      });
    return () => {
      cancelled = true;
    };
  }, [cloudSegments, selectedSegIdx]);

  if (!isOpen || !submission) return null;

  const logs = submission.proctoringLogs || [];
  const effectiveTotal = questions.length || submission.totalQuestions || totalQuestions;
  const analysis = computeCheatSuspicionAnalysis(
    logs,
    submission.timeSpentSecs || 0,
    Number(submission.score10) || 0,
    effectiveTotal
  );

  const riskColor =
    analysis.riskLevel === 'critical'
      ? 'text-rose-700 bg-rose-50 border-rose-300'
      : analysis.riskLevel === 'high'
      ? 'text-orange-700 bg-orange-50 border-orange-300'
      : analysis.riskLevel === 'medium'
      ? 'text-amber-700 bg-amber-50 border-amber-300'
      : 'text-emerald-700 bg-emerald-50 border-emerald-300';

  const riskBadge =
    analysis.riskLevel === 'critical'
      ? 'bg-rose-600 text-white'
      : analysis.riskLevel === 'high'
      ? 'bg-orange-600 text-white'
      : analysis.riskLevel === 'medium'
      ? 'bg-amber-600 text-white'
      : 'bg-emerald-600 text-white';

  const riskTitle =
    analysis.riskLevel === 'critical'
      ? 'RỦI RO GIAN LẬN RẤT CAO'
      : analysis.riskLevel === 'high'
      ? 'NGHI VẤN GIAN LẬN ĐÁNG KỂ'
      : analysis.riskLevel === 'medium'
      ? 'RỦI RO MỨC TRUNG BÌNH'
      : 'TRUNG THỰC • RỦI RO THẤP';

  const filteredLogs = logs.filter((l) => {
    const text = `${l.type || ''} ${l.detail || ''}`.toLowerCase();
    if (searchQuery.trim() && !text.includes(searchQuery.toLowerCase())) {
      return false;
    }
    if (filterType === 'violations') {
      return (
        l.severity === 'high' ||
        l.type === 'TAB_SWITCH' ||
        l.type === 'FOCUS_LOST' ||
        l.type === 'SCREEN_FULLSCREEN_EXIT' ||
        l.type === 'CLIPBOARD_PASTE' ||
        l.type === 'DEVTOOLS_SHORTCUT' ||
        l.type === 'MULTIPLE_FACES' ||
        l.type === 'FACE_NOT_FOUND' ||
        l.type === 'LOOKING_AWAY' ||
        l.type === 'SPEAKING_DETECTED' ||
        l.type === 'EXAM_BANNED'
      );
    }
    if (filterType === 'answers') {
      return (
        l.type === 'answer' ||
        l.type === 'ANSWER_CHANGE' ||
        (l.detail && String(l.detail).toLowerCase().includes('câu'))
      );
    }
    return true;
  });

  // RAW STRING NDID rule: strictly display verbatim, no '@' prefix
  const studentNdidRaw = submission.studentNdid || 'Học sinh';
  const userAnswers = submission.userAnswers || [];

  const submittedMs =
    typeof submission.submittedAt?.toMillis === 'function'
      ? submission.submittedAt.toMillis()
      : typeof submission.submittedAt?.seconds === 'number'
      ? submission.submittedAt.seconds * 1000
      : Date.parse(String(submission.submittedAt || ''));
  const fallbackDt = Number.isFinite(submittedMs) && submittedMs > 0 ? formatExamDateTimeParts(submittedMs) : null;
  const displayExamDate = submission.examDate || fallbackDt?.examDate || 'Chưa rõ ngày';
  const displayStartedAt =
    submission.startedAtText ||
    (submission.startedAtMs ? formatExamDateTimeParts(submission.startedAtMs).examDateTime : '');
  const displaySubmittedAt = submission.submittedAtText || fallbackDt?.examDateTime || '';

  const letterMap = ['A', 'B', 'C', 'D', 'E', 'F'];

  return (
    <div className="fixed inset-0 z-[100020] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 animate-in fade-in">
      <div className="bg-white rounded-3xl max-w-4xl w-full shadow-2xl border border-slate-200/90 max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center font-black ${
                analysis.suspicionRate >= 50
                  ? 'bg-rose-100 text-rose-700'
                  : 'bg-blue-100 text-blue-700'
              }`}
            >
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black text-slate-900">{studentNdidRaw}</h3>
                {submission.studentName && submission.studentName !== studentNdidRaw && (
                  <span className="text-xs text-slate-500 font-semibold">({submission.studentName})</span>
                )}
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                    analysis.suspicionRate >= 50
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  Gian lận: {analysis.suspicionRate}%
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium">
                Đề: <strong>{submission.examTitle}</strong> • Điểm:{' '}
                <strong className="text-blue-600">{submission.score10}/10đ</strong> (
                {submission.correctCount || 0}/{effectiveTotal} câu đúng) • Thời gian làm:{' '}
                {Math.floor((submission.timeSpentSecs || 0) / 60)}p {(submission.timeSpentSecs || 0) % 60}s
              </p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-[11px] text-slate-600">
                <span className="inline-flex items-center gap-1 font-semibold">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>Ngày thi: <strong className="text-slate-800">{displayExamDate}</strong></span>
                </span>
                {displayStartedAt && (
                  <span className="font-mono text-[10px]">
                    Bắt đầu: {displayStartedAt}
                  </span>
                )}
                {displaySubmittedAt && (
                  <span className="font-mono text-[10px]">
                    Nộp bài: {displaySubmittedAt}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-slate-700 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                  <Globe className="w-3 h-3 text-blue-500" />
                  <span>IP: {submission.clientIp || 'Chưa xác định'}</span>
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700">
                  <MapPin className="w-3 h-3 text-rose-500" />
                  <span>{submission.ipLocation || 'Chưa xác định vị trí'}</span>
                </span>
              </div>
              {(submission.ipIsp || submission.deviceSummary || (Array.isArray(submission.ipHistory) && submission.ipHistory.length > 1)) && (
                <div className="flex flex-wrap items-center gap-2 mt-1 text-[10px] text-slate-500">
                  {submission.ipIsp && <span>Nhà mạng: <strong>{submission.ipIsp}</strong></span>}
                  {submission.deviceSummary && <span>• Thiết bị: {submission.deviceSummary}</span>}
                  {submission.timezoneMismatch && (
                    <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 font-bold">
                      Lệch múi giờ IP và trình duyệt
                    </span>
                  )}
                  {Array.isArray(submission.ipHistory) && submission.ipHistory.length > 1 && (
                    <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 font-bold">
                      Đổi IP {submission.ipHistory.length} lần trong phiên
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 hover:bg-slate-200/60 rounded-xl text-slate-400 hover:text-slate-600 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab switchers */}
        <div className="flex items-center gap-1 px-5 pt-2 border-b border-slate-100 bg-white overflow-x-auto">
          <button
            type="button"
            onClick={() => setModalTab('answers')}
            className={`flex items-center gap-1.5 px-4 py-2 font-bold text-xs border-b-2 transition-all cursor-pointer shrink-0 ${
              modalTab === 'answers'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Bài Làm Chi Tiết ({questions.length} câu)</span>
          </button>

          <button
            type="button"
            onClick={() => setModalTab('telemetry')}
            className={`flex items-center gap-1.5 px-4 py-2 font-bold text-xs border-b-2 transition-all cursor-pointer shrink-0 ${
              modalTab === 'telemetry'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Activity className="w-4 h-4" />
            <span>Nhật Ký Thao Tác ({logs.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setModalTab('video')}
            className={`flex items-center gap-1.5 px-4 py-2 font-bold text-xs border-b-2 transition-all cursor-pointer shrink-0 ${
              modalTab === 'video'
                ? 'border-rose-600 text-rose-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Video className="w-4 h-4" />
            <span>Video Server ({cloudSegments.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setModalTab('ai')}
            className={`flex items-center gap-1.5 px-4 py-2 font-bold text-xs border-b-2 transition-all cursor-pointer shrink-0 ${
              modalTab === 'ai'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Phân Tích Gian Lận &amp; Trợ Lý AI</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1 text-xs">
          {modalTab === 'answers' ? (
            /* TAB 1: BÀI LÀM CHI TIẾT CỦA HỌC SINH */
            <div className="space-y-4">
              {questions.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-200 text-slate-500">
                  <p className="font-bold">Đang hiển thị dữ liệu câu trả lời lưu trong bài nộp:</p>
                  <pre className="mt-3 p-3 bg-white rounded-xl text-left font-mono text-[11px] overflow-x-auto border border-slate-200">
                    {JSON.stringify(userAnswers, null, 2)}
                  </pre>
                </div>
              ) : (
                questions.map((q, idx) => {
                  const studentAns = userAnswers[idx];
                  let isCorrect = false;

                  if (q.type === 'multiple') {
                    isCorrect = studentAns === q.correct;
                  } else if (q.type === 'short') {
                    isCorrect =
                      normalizeShortDecimalAnswer(studentAns) ===
                      normalizeShortDecimalAnswer(q.correct);
                  } else if (q.type === 'truefalse') {
                    if (Array.isArray(studentAns) && Array.isArray((q as any).statements)) {
                      isCorrect = (q as any).statements.every(
                        (st: any, sIdx: number) => st.isCorrect === studentAns[sIdx]
                      );
                    }
                  } else if (q.type === 'multiselect') {
                    const corr = Array.isArray(q.correct) ? q.correct : [];
                    const stud = Array.isArray(studentAns) ? studentAns : [];
                    isCorrect =
                      corr.length === stud.length &&
                      corr.every((val: any) => stud.includes(val));
                  }

                  return (
                    <div
                      key={q.id || idx}
                      className={`p-4 rounded-2xl border transition-all ${
                        isCorrect
                          ? 'bg-white border-emerald-200/90 shadow-2xs'
                          : studentAns !== null && studentAns !== undefined
                          ? 'bg-white border-rose-200/90 shadow-2xs'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      {/* Question Header */}
                      <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 flex-wrap gap-2">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-lg bg-slate-900 text-white font-black text-xs flex items-center justify-center">
                            {idx + 1}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 font-extrabold text-[10px] uppercase">
                            {q.type}
                          </span>
                          {q.level && (
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold text-[10px]">
                              {q.level === 'nb'
                                ? 'Nhận biết'
                                : q.level === 'th'
                                ? 'Thông hiểu'
                                : q.level === 'vd'
                                ? 'Vận dụng'
                                : 'VDC'}
                            </span>
                          )}
                        </div>

                        <div>
                          {isCorrect ? (
                            <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 font-extrabold text-[11px]">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Đúng</span>
                            </span>
                          ) : studentAns !== null && studentAns !== undefined ? (
                            <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-rose-100 text-rose-800 font-extrabold text-[11px]">
                              <XCircle className="w-3.5 h-3.5 text-rose-600" />
                              <span>Sai</span>
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-lg bg-slate-200 text-slate-700 font-bold text-[11px]">
                              Chưa làm
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Question content */}
                      <div className="font-semibold text-slate-800 text-xs sm:text-sm mb-3">
                        <LatexRenderer text={q.question || ''} />
                      </div>

                      {/* Answer Breakdown according to type */}
                      {q.type === 'multiple' && q.options && (
                        <div className="space-y-1.5 mb-3">
                          {q.options.map((opt, oIdx) => {
                            const isStudentChoice = studentAns === oIdx;
                            const isCorrectChoice = q.correct === oIdx;

                            return (
                              <div
                                key={oIdx}
                                className={`p-2.5 rounded-xl border flex items-center justify-between text-xs ${
                                  isCorrectChoice
                                    ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-bold'
                                    : isStudentChoice
                                    ? 'bg-rose-50 border-rose-300 text-rose-950 font-bold'
                                    : 'bg-slate-50/50 border-slate-200/80 text-slate-700'
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <span className="w-5 font-black text-slate-600">
                                    {letterMap[oIdx]}.
                                  </span>
                                  <LatexRenderer text={opt} />
                                </div>
                                <div className="text-[10px] font-black">
                                  {isStudentChoice && isCorrectChoice && (
                                    <span className="text-emerald-700">✓ Thí sinh chọn (Đúng)</span>
                                  )}
                                  {isStudentChoice && !isCorrectChoice && (
                                    <span className="text-rose-700">✗ Thí sinh chọn (Sai)</span>
                                  )}
                                  {!isStudentChoice && isCorrectChoice && (
                                    <span className="text-emerald-700">Đáp án chuẩn</span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {q.type === 'short' && (
                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 mb-3 space-y-1">
                          <div className="flex items-center justify-between">
                            <span>
                              Thí sinh trả lời:{' '}
                              <strong className={isCorrect ? 'text-emerald-700' : 'text-rose-700'}>
                                {studentAns !== null && studentAns !== undefined
                                  ? String(studentAns)
                                  : '(Bỏ trống)'}
                              </strong>
                            </span>
                            <span>
                              Đáp án chuẩn: <strong className="text-emerald-700">{q.correct}</strong>
                            </span>
                          </div>
                        </div>
                      )}

                      {q.type === 'truefalse' && Array.isArray((q as any).statements) && (
                        <div className="space-y-1.5 mb-3">
                          {(q as any).statements.map((st: any, sIdx: number) => {
                            const stAns = Array.isArray(studentAns) ? studentAns[sIdx] : null;
                            const stCorrect = st.isCorrect;
                            const stMatch = stAns === stCorrect;

                            return (
                              <div
                                key={sIdx}
                                className={`p-2 rounded-xl border flex items-center justify-between text-xs ${
                                  stMatch
                                    ? 'bg-emerald-50/60 border-emerald-200'
                                    : 'bg-rose-50/60 border-rose-200'
                                }`}
                              >
                                <div className="flex items-center gap-2 flex-1">
                                  <span className="font-black text-slate-600">
                                    {letterMap[sIdx]}.
                                  </span>
                                  <LatexRenderer text={st.text || ''} />
                                </div>
                                <div className="flex items-center gap-2 shrink-0 font-bold text-[11px]">
                                  <span>
                                    HS:{' '}
                                    <strong className={stMatch ? 'text-emerald-700' : 'text-rose-700'}>
                                      {stAns === true ? 'Đúng' : stAns === false ? 'Sai' : 'Chưa chọn'}
                                    </strong>
                                  </span>
                                  <span>•</span>
                                  <span className="text-slate-500">
                                    Chuẩn: {stCorrect ? 'Đúng' : 'Sai'}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Explanation */}
                      {q.explanation && (
                        <div className="p-3 bg-blue-50/60 border border-blue-100 rounded-xl space-y-1">
                          <span className="font-extrabold text-blue-900 text-[11px] block">
                            Hướng dẫn giải chi tiết:
                          </span>
                          <div className="text-slate-700 leading-relaxed font-medium">
                            <LatexRenderer text={q.explanation} />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          ) : modalTab === 'telemetry' ? (
            /* TAB 2: NHẬT KÝ THAO TÁC TRÊN MÀN HÌNH */
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h4 className="font-extrabold text-slate-900 text-xs uppercase tracking-wider">
                  Nhật ký thao tác trên màn hình ({filteredLogs.length} sự kiện):
                </h4>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setFilterType('all')}
                      className={`px-2 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                        filterType === 'all'
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-600'
                      }`}
                    >
                      Tất cả
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterType('violations')}
                      className={`px-2 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                        filterType === 'violations'
                          ? 'bg-rose-50 text-rose-700 shadow-2xs'
                          : 'text-slate-600'
                      }`}
                    >
                      Cảnh báo vi phạm
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterType('answers')}
                      className={`px-2 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                        filterType === 'answers'
                          ? 'bg-blue-50 text-blue-700 shadow-2xs'
                          : 'text-slate-600'
                      }`}
                    >
                      Chọn đáp án
                    </button>
                  </div>
                </div>
              </div>

              {filteredLogs.length === 0 ? (
                <div className="p-8 text-center text-slate-400 bg-slate-50 rounded-2xl border border-slate-200">
                  Không có sự kiện thao tác nào khớp với bộ lọc.
                </div>
              ) : (
                <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
                  {filteredLogs.map((log, lIdx) => {
                    const isViolation =
                      log.severity === 'high' ||
                      log.type === 'TAB_SWITCH' ||
                      log.type === 'FOCUS_LOST' ||
                      log.type === 'CLIPBOARD_PASTE' ||
                      log.type === 'SCREEN_FULLSCREEN_EXIT' ||
                      log.type === 'MULTIPLE_FACES' ||
                      log.type === 'EXAM_BANNED';

                    const isMedium =
                      log.severity === 'medium' ||
                      log.type === 'CLIPBOARD_COPY' ||
                      log.type === 'RIGHT_CLICK' ||
                      log.type === 'FACE_NOT_FOUND' ||
                      log.type === 'LOOKING_AWAY' ||
                      log.type === 'SPEAKING_DETECTED';

                    return (
                      <div
                        key={lIdx}
                        className={`p-3 rounded-xl border flex items-start justify-between gap-3 ${
                          isViolation
                            ? 'bg-rose-50/80 border-rose-200 text-rose-950 font-medium'
                            : isMedium
                            ? 'bg-amber-50/70 border-amber-200 text-amber-950'
                            : 'bg-slate-50 border-slate-200 text-slate-800'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          {isViolation ? (
                            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                          ) : isMedium ? (
                            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                          ) : (
                            <CheckCircle2 className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                          )}
                          <div>
                            <span className="font-mono text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600 mr-1.5">
                              {log.type}
                            </span>
                            <span>{log.detail}</span>
                            {((log as any).evidenceImageUrl || (log as any).evidenceImage) && (
                              <div className="mt-2">
                                <a
                                  href={(log as any).evidenceImageUrl || (log as any).evidenceImage}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Mở ảnh bằng chứng kích thước đầy đủ"
                                >
                                  <img
                                    src={(log as any).evidenceImageUrl || (log as any).evidenceImage}
                                    alt="Bằng chứng vi phạm"
                                    className="w-44 h-32 object-cover rounded-lg border border-rose-300 shadow-xs hover:opacity-90 transition-opacity"
                                  />
                                </a>
                              </div>
                            )}
                          </div>
                        </div>
                        <span className="font-mono text-[10px] text-slate-400 shrink-0">
                          {log.timestamp}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : modalTab === 'video' ? (
            /* TAB 3: VIDEO GIÁM SÁT LƯU TRÊN MÁY CHỦ */
            <div className="space-y-4">
              {loadingSegments && cloudSegments.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 font-semibold bg-slate-50 rounded-2xl border border-slate-200">
                  Đang tải danh sách đoạn video giám sát từ máy chủ...
                </div>
              ) : cloudSegments.length === 0 ? (
                <div className="p-8 text-center text-slate-500 bg-slate-50 rounded-2xl border border-slate-200 space-y-1.5">
                  <Video className="w-8 h-8 text-slate-400 mx-auto" />
                  <p className="text-xs font-bold text-slate-700">Chưa có đoạn video giám sát trên máy chủ cho bài làm này.</p>
                  <p className="text-[11px] text-slate-500">
                    Đảm bảo đề thi bật chế độ Camera &amp; Truyền video giám sát thẳng lên server.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {(() => {
                    const ret = computeMediaRetentionStatus(cloudSegments);
                    const retCls =
                      ret.level === 'critical' || ret.level === 'expired'
                        ? 'bg-rose-50 border-rose-300 text-rose-800'
                        : ret.level === 'warning'
                        ? 'bg-amber-50 border-amber-300 text-amber-900'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-800';
                    return (
                      <div className={`p-3 rounded-xl border text-xs flex items-center justify-between flex-wrap gap-2 ${retCls}`}>
                        <span className="font-bold flex items-center gap-1.5">
                          <Clock className="w-4 h-4 shrink-0" />
                          <span>{ret.label}</span>
                        </span>
                        <button
                          type="button"
                          disabled={Boolean(zipStatus)}
                          onClick={async () => {
                            setZipStatus('Đang chuẩn bị...');
                            try {
                              await downloadProctoringVideosAsZip(
                                cloudSegments.map((seg) => ({
                                  examId: submission.examId,
                                  studentNdid: studentNdidRaw,
                                  segment: seg,
                                })),
                                `LCEdu_${submission.examId}_${studentNdidRaw}.zip`,
                                (_done, _total, txt) => setZipStatus(txt)
                              );
                            } finally {
                              setZipStatus('');
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-extrabold text-[11px] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{zipStatus || `Tải toàn bộ (${cloudSegments.length} đoạn .zip)`}</span>
                        </button>
                      </div>
                    );
                  })()}
                  <div className="bg-slate-950 rounded-2xl overflow-hidden border border-slate-800 shadow-md">
                    <video
                      key={resolvedVideoUrl || cloudSegments[selectedSegIdx]?.url}
                      src={resolvedVideoUrl || cloudSegments[selectedSegIdx]?.url}
                      controls
                      playsInline
                      className="w-full max-h-[340px] mx-auto"
                    />
                  </div>
                  <div className="flex items-center justify-between flex-wrap gap-2 text-xs bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <div className="space-x-2">
                      <span className="font-extrabold text-slate-900">
                        Đoạn #{(cloudSegments[selectedSegIdx]?.index ?? selectedSegIdx) + 1}
                      </span>
                      <span className="text-slate-500 font-mono text-[11px]">
                        • {cloudSegments[selectedSegIdx]?.durationSec || 45}s •{' '}
                        {Math.round((cloudSegments[selectedSegIdx]?.sizeBytes || 0) / 1024)} KB (
                        {cloudSegments[selectedSegIdx]?.codec || 'webm'})
                      </span>
                    </div>
                    {(resolvedVideoUrl || cloudSegments[selectedSegIdx]?.url) && (
                      <a
                        href={resolvedVideoUrl || cloudSegments[selectedSegIdx].url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-blue-600 hover:bg-blue-50 font-bold text-[11px]"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Mở / Tải đoạn video</span>
                      </a>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {cloudSegments.map((seg, sIdx) => (
                      <button
                        key={seg.url || sIdx}
                        type="button"
                        onClick={() => setSelectedSegIdx(sIdx)}
                        className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                          selectedSegIdx === sIdx
                            ? 'bg-rose-50 border-rose-400 text-rose-900 shadow-2xs'
                            : seg.hasViolation
                            ? 'bg-amber-50/70 border-amber-300 text-amber-950 hover:bg-amber-50'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px] font-extrabold">
                          <span>Đoạn #{(seg.index ?? sIdx) + 1}</span>
                          {seg.hasViolation && (
                            <span className="px-1.5 py-0.2 bg-rose-600 text-white rounded text-[9px]">
                              Vi phạm
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                          {seg.durationSec}s • {Math.round((seg.sizeBytes || 0) / 1024)} KB
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* TAB 4: PHÂN TÍCH GIAN LẬN & TRỢ LÝ GIÁO VIÊN AI */
            <div className={`p-5 rounded-2xl border space-y-4 ${riskColor}`}>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${riskBadge}`}
                  >
                    {riskTitle}
                  </span>
                  <span className="font-extrabold text-xs opacity-90">
                    Chỉ số nghi vấn: {analysis.suspicionRate}%
                  </span>
                </div>
                <div className="text-xs font-mono font-bold">
                  {logs.length} sự kiện thao tác được ghi nhận
                </div>
              </div>

              {/* Gauge bar */}
              <div className="w-full bg-white/80 h-3.5 rounded-full overflow-hidden p-0.5 border border-slate-200">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    analysis.suspicionRate >= 75
                      ? 'bg-rose-600'
                      : analysis.suspicionRate >= 45
                      ? 'bg-orange-500'
                      : analysis.suspicionRate >= 20
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.max(analysis.suspicionRate, 4)}%` }}
                />
              </div>

              {/* Stat Counters */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-center font-bold">
                <div className="p-3 bg-white/90 rounded-xl border border-slate-200">
                  <span className="text-[10px] text-slate-500 uppercase block">Rời tab / Cửa sổ</span>
                  <span className="text-base font-black text-slate-900">
                    {analysis.tabSwitchCount}
                  </span>
                </div>
                <div className="p-3 bg-white/90 rounded-xl border border-slate-200">
                  <span className="text-[10px] text-slate-500 uppercase block">Thoát Fullscreen</span>
                  <span className="text-base font-black text-slate-900">
                    {analysis.fullscreenExitCount}
                  </span>
                </div>
                <div className="p-3 bg-white/90 rounded-xl border border-slate-200">
                  <span className="text-[10px] text-slate-500 uppercase block">Dán nội dung ngoài</span>
                  <span className="text-base font-black text-slate-900">{analysis.pasteCount}</span>
                </div>
                <div className="p-3 bg-white/90 rounded-xl border border-slate-200">
                  <span className="text-[10px] text-slate-500 uppercase block">Sao chép câu hỏi</span>
                  <span className="text-base font-black text-slate-900">{analysis.copyCount}</span>
                </div>
              </div>

              {/* Specific Flags */}
              <div className="space-y-1.5 pt-1">
                <span className="font-extrabold text-slate-900 block text-xs">
                  Chi tiết dấu hiệu phát hiện:
                </span>
                <ul className="list-disc list-inside space-y-1 text-slate-700 pl-1 font-medium">
                  {analysis.reasons.map((r, rIdx) => (
                    <li key={rIdx}>{r}</li>
                  ))}
                </ul>
              </div>

              {/* AI Teacher Assistant Recommendation */}
              <div className="p-4 bg-white/95 rounded-xl border border-slate-200 space-y-1.5">
                <span className="font-extrabold text-indigo-900 text-xs flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-indigo-600" />
                  <span>Trợ Lý Giáo Viên Đề Xuất Sư Phạm:</span>
                </span>
                <p className="text-slate-700 leading-relaxed font-medium">
                  {analysis.recommendation}
                </p>
              </div>

              {/* Evidence ID Extractor Tool */}
              <div className="p-4 bg-white/95 rounded-xl border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="font-extrabold text-slate-900 text-xs">
                    🔍 Công Cụ Trích Xuất Mã Định Danh Bằng Chứng (Evidence ID Extractor)
                  </span>
                  {(submission as any).proctoringEvidenceId && (
                    <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                      Mã hệ thống: {(submission as any).proctoringEvidenceId}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500">
                  Tải lên tệp Video (.webm/.mp4), Hình ảnh (.png/.webp) hoặc Âm thanh từ máy học sinh để giải mã thủy vân ẩn và đối chiếu.
                </p>
                <input
                  type="file"
                  accept="image/*,video/*,audio/*"
                  disabled={extracting}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setExtracting(true);
                    const res = await extractEvidenceIdFromFile(file);
                    setExtractorResult(res);
                    setExtracting(false);
                  }}
                  className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
                />
                {extracting && (
                  <div className="text-xs font-bold text-blue-600">Đang giải mã thủy vân từ tệp...</div>
                )}
                {extractorResult && !extracting && (
                  <div
                    className={`p-3 rounded-xl border text-xs space-y-1 ${
                      extractorResult.evidenceId
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-rose-50 border-rose-200 text-rose-900'
                    }`}
                  >
                    <div className="font-bold">{extractorResult.detail}</div>
                    {extractorResult.evidenceId && (
                      <div className="font-mono font-black text-xs">
                        Mã trích xuất: {extractorResult.evidenceId}
                        {(submission as any).proctoringEvidenceId && (
                          <span className="ml-2">
                            {extractorResult.evidenceId === (submission as any).proctoringEvidenceId
                              ? '✅ KHỚP VỚI HỆ THỐNG'
                              : '❌ KHÔNG KHỚP'}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 flex justify-end bg-slate-50/50">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
