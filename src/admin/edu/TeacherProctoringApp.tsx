import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  Search,
  Video,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ArrowLeft,
  Eye,
  Send,
  Ban,
  Unlock,
  RefreshCw,
  Users,
  FileCheck2,
  SlidersHorizontal,
  ExternalLink,
  Camera,
  MapPin,
  Globe,
  Calendar,
  Download,
} from 'lucide-react';
import { formatExamDateTimeParts } from './services/examAccessTelemetry';
import {
  computeMediaRetentionStatus,
  downloadProctoringVideosAsZip,
  type BatchVideoZipItem,
} from './services/proctoringMediaStore';
import {
  listenToAdminAuth,
  subscribeToQuizzesRealtime,
  canUserSeeQuizInList,
  subscribeLiveExamProgress,
  fetchSubmissionsByExam,
  fetchProgressMediaSegments,
  computeCheatSuspicionAnalysis,
  sendTeacherProctoringCommand,
  subscribeProctoringSystemFlags,
  DEFAULT_PROCTORING_SYSTEM_FLAGS,
  setTeacherWatchingSession,
} from './services/firebaseService';
import type {
  AdminUser,
  QuizRecord,
  StudentSubmissionRecord,
  ToastMessage,
  ProctoringMediaSegment,
  ProctoringSystemFlags,
} from './types';
import { AmbientCaroBackground } from '../../components/AmbientCaroBackground';
import { LCFloatingModal } from '../../components/LCFloatingModal';
import { Toast } from './components/Toast';
import { StudentTelemetryModal } from './components/modals/StudentTelemetryModal';

function getMonitorTimestampMs(val: any): number {
  if (!val) return 0;
  if (typeof val === 'number') return val;
  if (typeof val?.toMillis === 'function') return val.toMillis();
  if (typeof val?.seconds === 'number') return val.seconds * 1000;
  const parsed = Date.parse(String(val));
  return Number.isFinite(parsed) ? parsed : 0;
}

function resolveDisplayDateTime(record: any): {
  examDate: string;
  startedAt: string;
  endedOrUpdatedAt: string;
} {
  const updatedMs = getMonitorTimestampMs(
    record?.submittedAt || record?.lastHeartbeatAt || record?.updatedAt
  );
  const updatedParts = updatedMs > 0 ? formatExamDateTimeParts(updatedMs) : null;
  const examDate = record?.examDate || updatedParts?.examDate || 'Chưa rõ ngày';
  const startedAt =
    record?.startedAtText ||
    (record?.startedAtMs ? formatExamDateTimeParts(record.startedAtMs).examDateTime : '');
  const endedOrUpdatedAt =
    record?.submittedAtText ||
    record?.lastHeartbeatAtText ||
    updatedParts?.examDateTime ||
    '';
  return { examDate, startedAt, endedOrUpdatedAt };
}

export const TeacherProctoringApp: React.FC = () => {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [quizzes, setQuizzes] = useState<QuizRecord[]>([]);
  const [loadingQuizzes, setLoadingQuizzes] = useState(true);
  const [selectedExamId, setSelectedExamId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const p = new URLSearchParams(window.location.search);
      return (p.get('examId') || '').trim().toUpperCase();
    }
    return '';
  });

  const [activeTab, setActiveTab] = useState<'live' | 'submitted'>('live');
  const [liveSessions, setLiveSessions] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<StudentSubmissionRecord[]>([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [monitorNow, setMonitorNow] = useState<number>(() => Date.now());

  const [searchCandidate, setSearchCandidate] = useState('');
  const [riskFilter, setRiskFilter] = useState<'all' | 'high'>('all');

  // Exam picker modal (Searchable Picker Modal Standard - no <select>)
  const [isExamPickerOpen, setIsExamPickerOpen] = useState(false);
  const [examSearchQuery, setExamSearchQuery] = useState('');
  const [onlyProctoredExams, setOnlyProctoredExams] = useState(false);

  // Live session detail inspector modal
  const [inspectingLiveSession, setInspectingLiveSession] = useState<any | null>(null);
  const [selectedLiveSegIdx, setSelectedLiveSegIdx] = useState(0);
  const [systemFlags, setSystemFlags] = useState<ProctoringSystemFlags>(DEFAULT_PROCTORING_SYSTEM_FLAGS);

  // Submitted telemetry modal
  const [selectedSubmission, setSelectedSubmission] = useState<StudentSubmissionRecord | null>(null);
  const [selectedSubIds, setSelectedSubIds] = useState<string[]>([]);
  const [batchZipStatus, setBatchZipStatus] = useState<string>('');

  // Warning message prompt modal
  const [warnTarget, setWarnTarget] = useState<{ examId: string; studentNdid: string } | null>(null);
  const [warnMessageText, setWarnMessageText] = useState(
    'Vui lòng giữ khuôn mặt trong khung hình camera và không rời khỏi màn hình làm bài.'
  );
  const [sendingCommand, setSendingCommand] = useState(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const addToast = (message: string, isError = false) => {
    setToasts((prev) => [
      ...prev.slice(-3),
      { id: `${Date.now()}_${Math.random()}`, message, isError },
    ]);
  };
  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Auth listener
  useEffect(() => {
    let unsubAuth: (() => void) | null = null;
    listenToAdminAuth((authedUser) => {
      setUser(authedUser);
      setAuthChecking(false);
    }).then((u) => {
      unsubAuth = u;
    });
    return () => {
      if (unsubAuth) unsubAuth();
    };
  }, []);

  const isAdmin =
    user?.adminLevel === 'owner' || user?.role === 'admin' || user?.adminLevel === 'admin';
  const isTeacher =
    isAdmin ||
    user?.eduRole === 'teacher' ||
    user?.role === 'teacher' ||
    user?.role === 'manager';

  // Heartbeat tick every 5s to keep live/disconnected status accurate
  useEffect(() => {
    const t = setInterval(() => setMonitorNow(Date.now()), 5000);
    return () => clearInterval(t);
  }, []);

  // Load quizzes owned or accessible by teacher
  useEffect(() => {
    if (!user || !isTeacher) return;
    let unsub: (() => void) | null = null;
    let active = true;

    subscribeToQuizzesRealtime((allQuizzes) => {
      if (!active) return;
      const owned = isAdmin
        ? allQuizzes
        : allQuizzes.filter((q) => canUserSeeQuizInList(user, q, false));
      setQuizzes(owned);
      setLoadingQuizzes(false);

      if (!selectedExamId && owned.length > 0) {
        const firstProctored = owned.find((q) => q.proctoring?.enabled) || owned[0];
        if (firstProctored) {
          setSelectedExamId(firstProctored.id);
        }
      }
    }).then((u) => {
      if (active) unsub = u;
      else u();
    });

    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, [user?.uid, isTeacher, isAdmin]);

  const selectedExam = useMemo(
    () => quizzes.find((q) => q.id.toUpperCase() === selectedExamId.toUpperCase()) || null,
    [quizzes, selectedExamId]
  );

  // Realtime live exam sessions subscription + submissions load for chosen exam
  useEffect(() => {
    if (!selectedExamId) {
      setLiveSessions([]);
      setSubmissions([]);
      return;
    }

    let cancelled = false;
    let unsubLive: (() => void) | null = null;

    subscribeLiveExamProgress(selectedExamId, (list) => {
      if (cancelled) return;
      setLiveSessions(list);
      // Cập nhật luôn modal đang mở nếu có sự kiện/video mới
      setInspectingLiveSession((prev: any) => {
        if (!prev) return null;
        return list.find((s) => s.id === prev.id || s.studentNdid === prev.studentNdid) || prev;
      });
    }).then((u) => {
      if (cancelled) u();
      else unsubLive = u;
    });

    setLoadingSubmissions(true);
    fetchSubmissionsByExam(selectedExamId)
      .then((subs) => {
        if (!cancelled) setSubmissions(subs);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingSubmissions(false);
      });

    return () => {
      cancelled = true;
      if (unsubLive) unsubLive();
    };
  }, [selectedExamId]);

  // Lắng nghe cấu hình hạn mức từ Owner
  useEffect(() => {
    let unsub: (() => void) | null = null;
    let active = true;
    subscribeProctoringSystemFlags((flags) => {
      if (active) setSystemFlags(flags);
    }).then((u) => {
      if (active) unsub = u;
      else u();
    });
    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, []);

  // Nhịp tim báo cho thí sinh biết giáo viên đang mở xem trực tiếp (để chỉ truyền live camera frame khi có người xem)
  useEffect(() => {
    if (!inspectingLiveSession || !selectedExamId || inspectingLiveSession.isSubmitted) return;
    if (!systemFlags.enableLiveCameraFeed) return;
    const targetNdid = inspectingLiveSession.studentNdid;
    if (!targetNdid) return;

    setTeacherWatchingSession(selectedExamId, targetNdid).catch(() => {});
    const t = setInterval(() => {
      setTeacherWatchingSession(selectedExamId, targetNdid).catch(() => {});
    }, 10_000);

    return () => clearInterval(t);
  }, [inspectingLiveSession?.studentNdid, inspectingLiveSession?.isSubmitted, selectedExamId, systemFlags.enableLiveCameraFeed]);

  const handleRefreshSubmissions = async () => {
    if (!selectedExamId) return;
    setLoadingSubmissions(true);
    try {
      const subs = await fetchSubmissionsByExam(selectedExamId);
      setSubmissions(subs);
      addToast('Đã làm mới danh sách hồ sơ bài nộp.');
    } catch {
      addToast('Không thể làm mới dữ liệu lúc này.', true);
    } finally {
      setLoadingSubmissions(false);
    }
  };

  const handleIssueCommand = async (
    studentNdid: string,
    action: 'warn' | 'force_submit' | 'ban' | 'unban',
    message?: string
  ) => {
    if (!selectedExamId || !studentNdid) return;
    setSendingCommand(true);
    try {
      await sendTeacherProctoringCommand(selectedExamId, studentNdid, {
        action,
        message,
        banDurationMin: action === 'ban' ? (selectedExam?.proctoring?.fullscreenBanDuration ?? 60) : undefined,
        issuedBy: user?.ndid || user?.lcid || 'Giáo viên',
      });
      const label =
        action === 'warn'
          ? 'Đã gửi nhắc nhở tới thí sinh.'
          : action === 'force_submit'
          ? 'Đã phát lệnh thu bài trực tiếp.'
          : action === 'ban'
          ? 'Đã đình chỉ phiên làm bài.'
          : 'Đã gỡ trạng thái đình chỉ cho thí sinh.';
      addToast(`${studentNdid}: ${label}`);
      setWarnTarget(null);
    } catch (err: any) {
      addToast(err?.message || 'Không thể gửi lệnh điều khiển.', true);
    } finally {
      setSendingCommand(false);
    }
  };

  // Filtered exams in picker
  const filteredPickerExams = useMemo(() => {
    const q = examSearchQuery.trim().toLowerCase();
    return quizzes.filter((item) => {
      if (onlyProctoredExams && !item.proctoring?.enabled) return false;
      if (!q) return true;
      return (
        (item.title || '').toLowerCase().includes(q) ||
        (item.id || '').toLowerCase().includes(q) ||
        (item.subject || '').toLowerCase().includes(q) ||
        (item.grade || '').toLowerCase().includes(q)
      );
    });
  }, [quizzes, examSearchQuery, onlyProctoredExams]);

  // Derived metrics
  const kpiStats = useMemo(() => {
    let activeNow = 0;
    let disconnectedOrBanned = 0;
    let highRiskCount = 0;
    let videoSegmentCount = 0;

    liveSessions.forEach((sess) => {
      const hb = getMonitorTimestampMs(sess.lastHeartbeatAt || sess.updatedAt);
      const isLive = !sess.isSubmitted && !sess.isBanned && hb > 0 && monitorNow - hb <= 25_000;
      if (isLive) activeNow += 1;
      else if (!sess.isSubmitted) disconnectedOrBanned += 1;

      const analysis = computeCheatSuspicionAnalysis(
        sess.logs || [],
        sess.timeSpentSecs || 0,
        sess.score10 || 0,
        sess.activeQuestions?.length || 20
      );
      if (analysis.riskLevel === 'high' || analysis.riskLevel === 'critical' || sess.isBanned) {
        highRiskCount += 1;
      }
      if (Array.isArray(sess.mediaSegments)) {
        videoSegmentCount += sess.mediaSegments.length;
      }
    });

    return { activeNow, disconnectedOrBanned, highRiskCount, videoSegmentCount };
  }, [liveSessions, monitorNow]);

  const filteredLiveSessions = useMemo(() => {
    const q = searchCandidate.trim().toLowerCase();
    return liveSessions
      .filter((sess) => {
        if (q) {
          const hay = [
            sess.studentNdid,
            sess.clientIp,
            sess.ipLocation,
            sess.examDate,
            sess.startedAtText,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (riskFilter === 'high') {
          const analysis = computeCheatSuspicionAnalysis(
            sess.logs || [],
            sess.timeSpentSecs || 0,
            sess.score10 || 0,
            sess.activeQuestions?.length || 20
          );
          return analysis.riskLevel === 'high' || analysis.riskLevel === 'critical' || sess.isBanned;
        }
        return true;
      })
      .sort((a, b) => {
        const aScore = (a.isBanned ? 1000 : 0) + (a.logs?.length || 0);
        const bScore = (b.isBanned ? 1000 : 0) + (b.logs?.length || 0);
        return bScore - aScore;
      });
  }, [liveSessions, searchCandidate, riskFilter]);

  const filteredSubmissions = useMemo(() => {
    const q = searchCandidate.trim().toLowerCase();
    const totalQ = selectedExam?.questions?.length || 20;
    return submissions.filter((sub) => {
      if (q) {
        const hay = [
          sub.studentNdid,
          sub.studentName,
          sub.clientIp,
          sub.ipLocation,
          sub.examDate,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (riskFilter === 'high') {
        const analysis = computeCheatSuspicionAnalysis(
          sub.proctoringLogs || [],
          sub.timeSpentSecs || 0,
          sub.score10 || 0,
          totalQ
        );
        return analysis.riskLevel === 'high' || analysis.riskLevel === 'critical';
      }
      return true;
    });
  }, [submissions, searchCandidate, riskFilter, selectedExam]);

  if (authChecking) {
    return (
      <div className="relative min-h-screen flex items-center justify-center">
        <AmbientCaroBackground />
        <div className="relative z-10 flex flex-col items-center gap-2">
          <div className="w-8 h-8 border-3 border-rose-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-semibold text-slate-500">Đang tải trung tâm giám sát...</p>
        </div>
      </div>
    );
  }

  if (!user || !isTeacher) {
    return (
      <div className="relative min-h-[75vh] flex items-center justify-center p-4">
        <AmbientCaroBackground />
        <div className="relative z-10 bg-white/95 backdrop-blur-md rounded-3xl p-6 max-w-sm w-full text-center border border-slate-200 shadow-sm space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="text-base font-black text-slate-900">Yêu cầu quyền Giáo viên</h2>
          <p className="text-xs text-slate-500">
            Tính năng Giám sát phòng thi chỉ dành cho tài khoản Giáo viên hoặc Quản trị viên.
          </p>
          <a
            href="/teacher"
            className="inline-block w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all"
          >
            Quay về Cổng Giáo viên
          </a>
        </div>
      </div>
    );
  }

  const liveVideoSegments: ProctoringMediaSegment[] = Array.isArray(inspectingLiveSession?.mediaSegments)
    ? [...inspectingLiveSession.mediaSegments].sort((a, b) => a.index - b.index)
    : [];

  return (
    <div className="relative h-full w-full text-slate-800 flex flex-col overflow-hidden min-h-0">
      <AmbientCaroBackground />
      <Toast toasts={toasts} onDismiss={dismissToast} />

      <div className="relative z-10 flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-5">
        <div className="max-w-6xl mx-auto space-y-5 pb-14">
          {/* Header Bar */}
          <div className="bg-white/90 backdrop-blur-md rounded-3xl border border-slate-200/80 p-4 sm:p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <a
                href="/teacher"
                aria-label="Quay về cổng giáo viên"
                className="p-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </a>
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-black uppercase tracking-wide">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Trung tâm giám sát
                  </span>
                  {selectedExam?.proctoring?.enabled && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                      Đang bật bảo vệ AI + Video Cloud
                    </span>
                  )}
                </div>
                <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                  Giám Sát Phòng Thi &amp; Bằng Chứng
                </h1>
                <p className="text-xs text-slate-500">
                  Theo dõi thí sinh theo thời gian thực, phát lại video máy chủ và gửi cảnh báo / thu bài từ xa.
                </p>
              </div>
            </div>

            {/* Searchable Exam Picker Trigger */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setIsExamPickerOpen(true)}
                className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-slate-50 hover:bg-white border border-slate-300 hover:border-blue-400 text-left transition-all cursor-pointer min-w-[240px] max-w-sm shadow-2xs"
              >
                <div className="min-w-0">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">
                    Đề thi đang theo dõi
                  </span>
                  <span className="text-xs font-extrabold text-slate-900 truncate block">
                    {loadingQuizzes
                      ? 'Đang tải danh sách đề...'
                      : selectedExam
                      ? `[${selectedExam.id}] ${selectedExam.title}`
                      : 'Chọn đề thi để giám sát'}
                  </span>
                </div>
                <SlidersHorizontal className="w-4 h-4 text-blue-600 shrink-0" />
              </button>

              {selectedExamId && (
                <a
                  href={`/exam/?id=${encodeURIComponent(selectedExamId)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs inline-flex items-center gap-1.5 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Mở đề</span>
                </a>
              )}
            </div>
          </div>

          {/* Bento KPI Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-slate-200/80 p-4 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                <span>Đang thi trực tiếp</span>
                <Users className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-2xl font-black text-emerald-600 mt-1.5">{kpiStats.activeNow}</div>
              <p className="text-[11px] text-slate-500 mt-0.5">Nhận tín hiệu ổn định</p>
            </div>

            <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-slate-200/80 p-4 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                <span>Mất kết nối / Đình chỉ</span>
                <Clock className="w-4 h-4 text-amber-600" />
              </div>
              <div className="text-2xl font-black text-amber-600 mt-1.5">
                {kpiStats.disconnectedOrBanned}
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">Cần kiểm tra trạng thái</p>
            </div>

            <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-slate-200/80 p-4 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                <span>Cảnh báo nghi vấn cao</span>
                <AlertTriangle className="w-4 h-4 text-rose-600" />
              </div>
              <div className="text-2xl font-black text-rose-600 mt-1.5">{kpiStats.highRiskCount}</div>
              <p className="text-[11px] text-slate-500 mt-0.5">Mức độ rủi ro cao / rất cao</p>
            </div>

            <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-slate-200/80 p-4 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                <span>Đoạn video máy chủ</span>
                <Video className="w-4 h-4 text-blue-600" />
              </div>
              <div className="text-2xl font-black text-blue-600 mt-1.5">{kpiStats.videoSegmentCount}</div>
              <p className="text-[11px] text-slate-500 mt-0.5">Lưu trực tiếp trên server</p>
            </div>
          </div>

          {/* Controls & Tabs */}
          <div className="bg-white/90 backdrop-blur-md rounded-3xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              {/* Segmented Control */}
              <div className="inline-flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200/80 w-fit">
                <button
                  type="button"
                  onClick={() => setActiveTab('live')}
                  className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer flex items-center gap-1.5 ${
                    activeTab === 'live'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                  <span>Phòng thi trực tiếp ({liveSessions.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('submitted')}
                  className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer flex items-center gap-1.5 ${
                    activeTab === 'submitted'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileCheck2 className="w-3.5 h-3.5" />
                  <span>Hồ sơ &amp; Bằng chứng ({submissions.length})</span>
                </button>
              </div>

              {/* Filters */}
              <div className="flex items-center gap-2 flex-wrap">
                <div className="relative flex-1 sm:flex-none sm:w-56">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchCandidate}
                    onChange={(e) => setSearchCandidate(e.target.value)}
                    placeholder="Tìm LCID, IP, địa điểm, ngày thi..."
                    aria-label="Tìm LCID, IP, địa điểm hoặc ngày thi"
                    className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="inline-flex bg-slate-100 p-0.5 rounded-xl border border-slate-200 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setRiskFilter('all')}
                    className={`px-3 py-1.5 rounded-lg cursor-pointer transition-all ${
                      riskFilter === 'all' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                    }`}
                  >
                    Tất cả
                  </button>
                  <button
                    type="button"
                    onClick={() => setRiskFilter('high')}
                    className={`px-3 py-1.5 rounded-lg cursor-pointer transition-all ${
                      riskFilter === 'high' ? 'bg-rose-600 text-white shadow-2xs' : 'text-slate-600'
                    }`}
                  >
                    Nghi vấn cao
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleRefreshSubmissions}
                  aria-label="Làm mới danh sách"
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingSubmissions ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {/* Tab 1: Live Monitoring Table */}
            {activeTab === 'live' ? (
              filteredLiveSessions.length === 0 ? (
                <div className="py-12 px-4 text-center bg-slate-50/80 rounded-2xl border border-dashed border-slate-300 space-y-2">
                  <Camera className="w-9 h-9 text-slate-400 mx-auto" />
                  <h3 className="text-sm font-black text-slate-800">
                    Chưa có thí sinh nào trong phiên giám sát
                  </h3>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    {selectedExam
                      ? 'Khi học sinh bắt đầu làm đề thi này, trạng thái thiết bị, cảnh báo và video máy chủ sẽ cập nhật trực tiếp tại đây.'
                      : 'Hãy chọn một đề thi ở góc trên để theo dõi phòng thi.'}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase font-extrabold text-[10px]">
                      <tr>
                        <th className="px-4 py-3">Trạng thái</th>
                        <th className="px-4 py-3">Thí sinh (LCID)</th>
                        <th className="px-4 py-3">Ngày &amp; Thời gian thi</th>
                        <th className="px-4 py-3">IP &amp; Địa điểm truy cập</th>
                        <th className="px-4 py-3">Tiến độ &amp; Giờ còn lại</th>
                        <th className="px-4 py-3">Video Server</th>
                        <th className="px-4 py-3">Cảnh báo gần nhất</th>
                        <th className="px-4 py-3">Nghi vấn AI</th>
                        <th className="px-4 py-3 text-right">Điều khiển &amp; Chi tiết</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {filteredLiveSessions.map((sess, idx) => {
                        const hb = getMonitorTimestampMs(sess.lastHeartbeatAt || sess.updatedAt);
                        const isLive = !sess.isSubmitted && !sess.isBanned && hb > 0 && monitorNow - hb <= 25_000;
                        const analysis = computeCheatSuspicionAnalysis(
                          sess.logs || [],
                          sess.timeSpentSecs || 0,
                          sess.score10 || 0,
                          sess.activeQuestions?.length || 20
                        );
                        const mediaCount = Array.isArray(sess.mediaSegments) ? sess.mediaSegments.length : 0;
                        const dtInfo = resolveDisplayDateTime(sess);
                        const ipSwitchCount = Array.isArray(sess.ipHistory) ? sess.ipHistory.length : 0;

                        return (
                          <tr
                            key={sess.id || idx}
                            className={`hover:bg-slate-50/80 ${
                              sess.isBanned || analysis.riskLevel === 'critical' ? 'bg-rose-50/40' : ''
                            }`}
                          >
                            <td className="px-4 py-3 whitespace-nowrap">
                              {sess.isBanned ? (
                                <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 text-[10px] font-black">
                                  Bị đình chỉ
                                </span>
                              ) : sess.isSubmitted ? (
                                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold">
                                  Đã nộp bài
                                </span>
                              ) : isLive ? (
                                <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-700 text-[10px] font-black inline-flex items-center gap-1">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                  Đang thi
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-bold">
                                  Mất kết nối
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 font-black text-slate-900">
                              {sess.studentNdid}
                            </td>
                            <td className="px-4 py-3 text-[11px] text-slate-600 whitespace-nowrap space-y-0.5">
                              <div className="font-bold text-slate-800 flex items-center gap-1">
                                <Calendar className="w-3 h-3 text-slate-400" />
                                <span>{dtInfo.examDate}</span>
                              </div>
                              {dtInfo.startedAt && (
                                <div className="font-mono text-[10px] text-slate-500">
                                  Vào: {dtInfo.startedAt.split(' ')[1] || dtInfo.startedAt}
                                </div>
                              )}
                              {dtInfo.endedOrUpdatedAt && (
                                <div className="font-mono text-[10px] text-slate-400">
                                  Cập nhật: {dtInfo.endedOrUpdatedAt.split(' ')[1] || dtInfo.endedOrUpdatedAt}
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3 text-[11px] text-slate-700 max-w-[200px] space-y-0.5">
                              <div className="font-mono font-bold text-slate-900 flex items-center gap-1 flex-wrap">
                                <Globe className="w-3 h-3 text-blue-500 shrink-0" />
                                <span>{sess.clientIp || 'Chưa rõ IP'}</span>
                                {ipSwitchCount > 1 && (
                                  <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 font-sans text-[9px] font-black">
                                    Đổi IP ({ipSwitchCount})
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-slate-500 flex items-center gap-1 truncate" title={sess.ipIsp || ''}>
                                <MapPin className="w-3 h-3 text-rose-500 shrink-0" />
                                <span className="truncate">{sess.ipLocation || 'Chưa xác định vị trí'}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                              {Array.isArray(sess.answers)
                                ? sess.answers.filter((a: any) => a !== null && a !== '' && (Array.isArray(a) ? a.length > 0 : true)).length
                                : 0}
                              /{sess.activeQuestions?.length || 20} câu •{' '}
                              {Math.floor((sess.secondsRemaining || 0) / 60)}p{' '}
                              {(sess.secondsRemaining || 0) % 60}s
                            </td>
                            <td className="px-4 py-3">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 font-bold text-[11px] border border-blue-200/70">
                                <Video className="w-3 h-3" />
                                {mediaCount} đoạn
                              </span>
                            </td>
                            <td className="px-4 py-3 max-w-[230px]">
                              {sess.lastViolationDetail ? (
                                <span className="text-[11px] font-bold text-rose-700 line-clamp-1">
                                  {sess.lastViolationDetail}
                                </span>
                              ) : (
                                <span className="text-[11px] text-slate-400">Bình thường</span>
                              )}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span
                                className={`px-2 py-0.5 rounded-lg text-[10px] font-black ${
                                  analysis.suspicionRate >= 50
                                    ? 'bg-rose-100 text-rose-800'
                                    : analysis.suspicionRate >= 20
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                {analysis.suspicionRate}%
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setInspectingLiveSession(sess);
                                    setSelectedLiveSegIdx(0);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-extrabold text-[11px] border border-blue-200 cursor-pointer inline-flex items-center gap-1"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Xem</span>
                                </button>
                                {!sess.isSubmitted && !sess.isBanned && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setWarnTarget({ examId: selectedExamId, studentNdid: sess.studentNdid })
                                      }
                                      className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 cursor-pointer"
                                      title="Gửi nhắc nhở trực tiếp"
                                      aria-label="Gửi nhắc nhở thí sinh"
                                    >
                                      <Send className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleIssueCommand(sess.studentNdid, 'force_submit')}
                                      disabled={sendingCommand}
                                      className="p-1.5 rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 cursor-pointer"
                                      title="Thu bài ngay"
                                      aria-label="Thu bài ngay"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleIssueCommand(
                                          sess.studentNdid,
                                          'ban',
                                          'Giáo viên đã đình chỉ thi do vi phạm quy chế phòng thi.'
                                        )
                                      }
                                      disabled={sendingCommand}
                                      className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 cursor-pointer"
                                      title="Đình chỉ thi"
                                      aria-label="Đình chỉ thi"
                                    >
                                      <Ban className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                )}
                                {sess.isBanned && (
                                  <button
                                    type="button"
                                    onClick={() => handleIssueCommand(sess.studentNdid, 'unban')}
                                    disabled={sendingCommand}
                                    className="px-2 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold text-[11px] cursor-pointer inline-flex items-center gap-1"
                                  >
                                    <Unlock className="w-3 h-3" />
                                    <span>Mở khóa</span>
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )
            ) : filteredSubmissions.length === 0 ? (
              <div className="py-12 px-4 text-center bg-slate-50/80 rounded-2xl border border-dashed border-slate-300 space-y-2">
                <FileCheck2 className="w-9 h-9 text-slate-400 mx-auto" />
                <h3 className="text-sm font-black text-slate-800">Chưa có bài nộp khớp bộ lọc</h3>
                <p className="text-xs text-slate-500">
                  Khi thí sinh hoàn thành bài thi, điểm số, nhật ký vi phạm và video máy chủ sẽ xuất hiện ở đây.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Thanh tải nhiều video cùng lúc (.zip) */}
                <div className="flex items-center justify-between flex-wrap gap-2 p-3 rounded-2xl bg-slate-50 border border-slate-200">
                  <div className="flex items-center gap-2 text-xs">
                    <label className="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={
                          filteredSubmissions.length > 0 &&
                          selectedSubIds.length === filteredSubmissions.length
                        }
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedSubIds(filteredSubmissions.map((s) => s.id));
                          } else {
                            setSelectedSubIds([]);
                          }
                        }}
                        className="rounded text-blue-600"
                      />
                      <span>Chọn tất cả ({selectedSubIds.length}/{filteredSubmissions.length})</span>
                    </label>
                  </div>
                  <button
                    type="button"
                    disabled={selectedSubIds.length === 0 || Boolean(batchZipStatus)}
                    onClick={async () => {
                      const chosen = filteredSubmissions.filter((s) => selectedSubIds.includes(s.id));
                      if (chosen.length === 0) return;
                      setBatchZipStatus('Đang gom danh sách video...');
                      try {
                        const allItems: BatchVideoZipItem[] = [];
                        for (const sub of chosen) {
                          let segs = Array.isArray(sub.proctoringMediaSegments)
                            ? sub.proctoringMediaSegments
                            : [];
                          if (segs.length === 0 && sub.examId && sub.studentNdid) {
                            segs = await fetchProgressMediaSegments(sub.examId, sub.studentNdid).catch(() => []);
                          }
                          segs.forEach((seg) => {
                            allItems.push({
                              examId: sub.examId || selectedExamId,
                              studentNdid: sub.studentNdid,
                              segment: seg,
                            });
                          });
                        }
                        if (allItems.length === 0) {
                          addToast('Các bài nộp đã chọn chưa có đoạn video nào trên máy chủ.', true);
                          return;
                        }
                        const res = await downloadProctoringVideosAsZip(
                          allItems,
                          `LCEdu_${selectedExamId}_${chosen.length}_hocsinh.zip`,
                          (_done, _total, txt) => setBatchZipStatus(txt)
                        );
                        addToast(
                          `Đã tải ${res.downloadedCount} đoạn video thành tệp .zip${
                            res.failedCount > 0 ? ` (${res.failedCount} đoạn lỗi)` : ''
                          }.`,
                          res.downloadedCount === 0
                        );
                      } finally {
                        setBatchZipStatus('');
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{batchZipStatus || 'Tải video đã chọn (.zip)'}</span>
                  </button>
                </div>

                <div className="overflow-x-auto rounded-2xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase font-extrabold text-[10px]">
                    <tr>
                      <th className="px-3 py-3 w-8"></th>
                      <th className="px-4 py-3">Thí sinh (LCID)</th>
                      <th className="px-4 py-3">Ngày &amp; Thời gian thi</th>
                      <th className="px-4 py-3">IP &amp; Địa điểm truy cập</th>
                      <th className="px-4 py-3">Điểm</th>
                      <th className="px-4 py-3">Thời lượng</th>
                      <th className="px-4 py-3">Hạn xóa Video</th>
                      <th className="px-4 py-3">Nghi vấn AI</th>
                      <th className="px-4 py-3 text-right">Hồ sơ &amp; Video</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {filteredSubmissions.map((sub, idx) => {
                      const analysis = computeCheatSuspicionAnalysis(
                        sub.proctoringLogs || [],
                        sub.timeSpentSecs || 0,
                        sub.score10 || 0,
                        selectedExam?.questions?.length || sub.totalQuestions || 20
                      );
                      const dtInfo = resolveDisplayDateTime(sub);
                      const ret = computeMediaRetentionStatus(sub.proctoringMediaSegments);
                      const isChecked = selectedSubIds.includes(sub.id);
                      return (
                        <tr key={sub.id || idx} className="hover:bg-slate-50/80">
                          <td className="px-3 py-3">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedSubIds((prev) => [...prev, sub.id]);
                                } else {
                                  setSelectedSubIds((prev) => prev.filter((id) => id !== sub.id));
                                }
                              }}
                              aria-label={`Chọn ${sub.studentNdid}`}
                              className="rounded text-blue-600"
                            />
                          </td>
                          <td className="px-4 py-3 font-black text-slate-900">{sub.studentNdid}</td>
                          <td className="px-4 py-3 text-[11px] text-slate-600 whitespace-nowrap space-y-0.5">
                            <div className="font-bold text-slate-800">{dtInfo.examDate}</div>
                            {(dtInfo.startedAt || dtInfo.endedOrUpdatedAt) && (
                              <div className="font-mono text-[10px] text-slate-500">
                                {dtInfo.startedAt ? `${dtInfo.startedAt.split(' ')[1] || dtInfo.startedAt} → ` : ''}
                                {dtInfo.endedOrUpdatedAt ? dtInfo.endedOrUpdatedAt.split(' ')[1] || dtInfo.endedOrUpdatedAt : ''}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-[11px] max-w-[210px] space-y-0.5">
                            <div className="font-mono font-bold text-slate-900">
                              {sub.clientIp || 'Chưa rõ IP'}
                            </div>
                            <div className="text-[10px] text-slate-500 truncate" title={sub.ipIsp || ''}>
                              {sub.ipLocation || 'Chưa xác định vị trí'}
                            </div>
                          </td>
                          <td className="px-4 py-3 font-black text-blue-600">{sub.score10}/10</td>
                          <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                            {Math.floor((sub.timeSpentSecs || 0) / 60)}p {(sub.timeSpentSecs || 0) % 60}s
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            {ret.level === 'none' ? (
                              <span className="text-[11px] text-slate-400">Không có video</span>
                            ) : (
                              <span
                                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                                  ret.level === 'critical' || ret.level === 'expired'
                                    ? 'bg-rose-100 text-rose-800'
                                    : ret.level === 'warning'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                {ret.label}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`px-2 py-0.5 rounded-lg text-[10px] font-black ${
                                analysis.suspicionRate >= 50
                                  ? 'bg-rose-100 text-rose-800'
                                  : analysis.suspicionRate >= 20
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {analysis.suspicionRate}%
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => setSelectedSubmission(sub)}
                              className="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-extrabold text-[11px] border border-blue-200 cursor-pointer"
                            >
                              Xem bài làm &amp; Video Server
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal 1: Searchable Exam Picker (Tuân thủ chuẩn không dùng <select>) */}
      <LCFloatingModal
        isOpen={isExamPickerOpen}
        onClose={() => setIsExamPickerOpen(false)}
        title="Chọn Đề Thi Cần Giám Sát"
        subtitle="Tìm kiếm theo mã đề, tiêu đề, môn học hoặc khối lớp"
        icon={<Search className="w-5 h-5 text-blue-600" />}
        maxWidthClass="max-w-2xl"
      >
        <div className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={examSearchQuery}
                onChange={(e) => setExamSearchQuery(e.target.value)}
                placeholder="Nhập tên đề thi hoặc mã đề..."
                className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <label className="inline-flex items-center gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={onlyProctoredExams}
                onChange={(e) => setOnlyProctoredExams(e.target.checked)}
                className="rounded text-rose-600"
              />
              <span>Chỉ đề đang bật giám sát</span>
            </label>
          </div>

          <div className="max-h-[55vh] overflow-y-auto space-y-2 pr-1">
            {filteredPickerExams.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 bg-slate-50 rounded-2xl border border-slate-200">
                Không tìm thấy đề thi phù hợp.
              </div>
            ) : (
              filteredPickerExams.map((item) => {
                const isSelected = item.id.toUpperCase() === selectedExamId.toUpperCase();
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedExamId(item.id);
                      setIsExamPickerOpen(false);
                    }}
                    className={`w-full p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'bg-blue-50 border-blue-400 shadow-2xs'
                        : 'bg-white border-slate-200 hover:border-blue-300 hover:bg-slate-50/70'
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono text-[10px] font-black px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                          {item.id}
                        </span>
                        {item.proctoring?.enabled && (
                          <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-extrabold">
                            Có giám sát
                          </span>
                        )}
                        {item.subject && (
                          <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                            {item.subject}
                          </span>
                        )}
                        {item.grade && (
                          <span className="text-[10px] font-semibold text-slate-500">{item.grade}</span>
                        )}
                      </div>
                      <div className="text-xs font-extrabold text-slate-900 truncate">
                        {item.title || 'Đề thi không tên'}
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-slate-500 shrink-0">
                      {(item.questions || []).length} câu
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </LCFloatingModal>

      {/* Modal 2: Live Candidate Inspector & Server Video Player */}
      <LCFloatingModal
        isOpen={Boolean(inspectingLiveSession)}
        onClose={() => setInspectingLiveSession(null)}
        title={`Giám Sát Thí Sinh: ${inspectingLiveSession?.studentNdid || ''}`}
        subtitle={`Mã phiên: ${inspectingLiveSession?.examSessionId || 'Đang khởi tạo'}`}
        icon={<Eye className="w-5 h-5 text-rose-600" />}
        maxWidthClass="max-w-4xl"
      >
        {inspectingLiveSession && (
          <div className="p-4 sm:p-5 space-y-5">
            {/* Remote Control Bar */}
            {!inspectingLiveSession.isSubmitted && (
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs font-extrabold text-slate-700">
                  Điều khiển phiên làm bài từ xa:
                </span>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() =>
                      setWarnTarget({
                        examId: selectedExamId,
                        studentNdid: inspectingLiveSession.studentNdid,
                      })
                    }
                    className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold text-xs cursor-pointer inline-flex items-center gap-1"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Gửi nhắc nhở</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleIssueCommand(inspectingLiveSession.studentNdid, 'force_submit')}
                    disabled={sendingCommand}
                    className="px-3 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs cursor-pointer inline-flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Thu bài ngay</span>
                  </button>
                  {inspectingLiveSession.isBanned ? (
                    <button
                      type="button"
                      onClick={() => handleIssueCommand(inspectingLiveSession.studentNdid, 'unban')}
                      disabled={sendingCommand}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer inline-flex items-center gap-1"
                    >
                      <Unlock className="w-3.5 h-3.5" />
                      <span>Mở khóa đình chỉ</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        handleIssueCommand(
                          inspectingLiveSession.studentNdid,
                          'ban',
                          'Giáo viên đã đình chỉ phiên thi.'
                        )
                      }
                      disabled={sendingCommand}
                      className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs cursor-pointer inline-flex items-center gap-1"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>Đình chỉ thi</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Thông tin Ngày thi, Thời gian & Địa điểm IP */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-0.5">
                <span className="text-[10px] font-bold text-slate-500 uppercase block">Ngày tháng năm thi</span>
                <span className="font-black text-slate-900 block">
                  {resolveDisplayDateTime(inspectingLiveSession).examDate}
                </span>
                <span className="text-[10px] font-mono text-slate-500 block">
                  Vào: {resolveDisplayDateTime(inspectingLiveSession).startedAt || '—'}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-0.5">
                <span className="text-[10px] font-bold text-slate-500 uppercase block">Thời gian cập nhật</span>
                <span className="font-mono font-bold text-slate-900 block">
                  {resolveDisplayDateTime(inspectingLiveSession).endedOrUpdatedAt || '—'}
                </span>
                <span className="text-[10px] text-slate-500 block">
                  Đã làm: {Math.floor((inspectingLiveSession.timeSpentSecs || 0) / 60)}p{' '}
                  {(inspectingLiveSession.timeSpentSecs || 0) % 60}s
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-0.5">
                <span className="text-[10px] font-bold text-slate-500 uppercase block">Địa chỉ IP truy cập</span>
                <span className="font-mono font-black text-slate-900 block">
                  {inspectingLiveSession.clientIp || 'Chưa xác định'}
                </span>
                <span className="text-[10px] text-slate-500 truncate block">
                  {inspectingLiveSession.ipIsp || inspectingLiveSession.deviceSummary || '—'}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-0.5">
                <span className="text-[10px] font-bold text-slate-500 uppercase block">Địa điểm theo IP</span>
                <span className="font-bold text-slate-900 block">
                  {inspectingLiveSession.ipLocation || 'Chưa xác định vị trí'}
                </span>
                {inspectingLiveSession.timezoneMismatch && (
                  <span className="text-[10px] font-extrabold text-rose-600 block">
                    Lệch múi giờ IP và trình duyệt
                  </span>
                )}
              </div>
            </div>

            {Array.isArray(inspectingLiveSession.ipHistory) && inspectingLiveSession.ipHistory.length > 1 && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs space-y-1">
                <span className="font-black text-rose-800 block">
                  Lịch sử thay đổi IP trong phiên ({inspectingLiveSession.ipHistory.length} IP):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {inspectingLiveSession.ipHistory.map((h: any, hIdx: number) => (
                    <span key={hIdx} className="px-2 py-0.5 rounded-lg bg-white border border-rose-200 font-mono text-[10px] text-rose-900">
                      {h.ip} ({h.location}) • {h.seenAtText}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Camera Trực Tiếp & Bài Làm Trực Tiếp Thời Gian Thực */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Khung Camera Trực Tiếp */}
              <div className="p-3.5 rounded-2xl bg-slate-950 text-white border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-extrabold flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                    Camera Thí Sinh Trực Tiếp
                  </span>
                  {inspectingLiveSession.livePreviewUpdatedAt && (
                    <span className="text-[10px] font-mono text-slate-400">
                      Cập nhật: {formatExamDateTimeParts(inspectingLiveSession.livePreviewUpdatedAt).examTime}
                    </span>
                  )}
                </div>
                {!systemFlags.enableLiveCameraFeed ? (
                  <div className="h-44 rounded-xl bg-slate-900 flex items-center justify-center text-xs text-slate-400 px-4 text-center">
                    Tính năng xem camera trực tiếp đang được Owner tắt để tiết kiệm hạn mức.
                  </div>
                ) : inspectingLiveSession.livePreviewFrame ? (
                  <img
                    src={inspectingLiveSession.livePreviewFrame}
                    alt="Camera thí sinh trực tiếp"
                    className="w-full h-44 object-contain rounded-xl bg-black"
                  />
                ) : (
                  <div className="h-44 rounded-xl bg-slate-900 flex flex-col items-center justify-center text-xs text-slate-400 gap-1.5 px-4 text-center">
                    <Camera className="w-6 h-6 text-slate-500" />
                    <span>Đang chờ khung hình trực tiếp từ máy thí sinh...</span>
                  </div>
                )}
              </div>

              {/* Khung Bài Làm Trực Tiếp */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5 flex flex-col">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-extrabold text-slate-900">
                    Bài Làm Trực Tiếp (Đang ở câu{' '}
                    {typeof inspectingLiveSession.currentIndex === 'number'
                      ? inspectingLiveSession.currentIndex + 1
                      : 1}
                    )
                  </span>
                  <span className="text-[10px] font-bold text-blue-600">
                    {Array.isArray(inspectingLiveSession.answers)
                      ? inspectingLiveSession.answers.filter(
                          (a: any) => a !== null && a !== '' && (Array.isArray(a) ? a.length > 0 : true)
                        ).length
                      : 0}
                    /{inspectingLiveSession.activeQuestions?.length || selectedExam?.questions?.length || 20} đã chọn
                  </span>
                </div>

                {!systemFlags.enableLiveAnswersSync ? (
                  <div className="flex-1 min-h-[160px] flex items-center justify-center text-xs text-slate-500 text-center">
                    Đồng bộ bài làm trực tiếp đang được Owner tắt để tiết kiệm hạn mức.
                  </div>
                ) : (
                  <div className="grid grid-cols-4 sm:grid-cols-5 gap-1.5 max-h-44 overflow-y-auto pr-1">
                    {(inspectingLiveSession.activeQuestions || selectedExam?.questions || []).map(
                      (_q: any, qIdx: number) => {
                        const ans = Array.isArray(inspectingLiveSession.answers)
                          ? inspectingLiveSession.answers[qIdx]
                          : undefined;
                        const isCurrent = inspectingLiveSession.currentIndex === qIdx;
                        const letterMap = ['A', 'B', 'C', 'D', 'E', 'F'];
                        let ansDisplay = '—';
                        if (typeof ans === 'number') {
                          ansDisplay = letterMap[ans] || String(ans);
                        } else if (Array.isArray(ans) && ans.length > 0) {
                          ansDisplay = ans.map((v: any) => (typeof v === 'number' ? letterMap[v] || v : v)).join(',');
                        } else if (ans && typeof ans === 'object') {
                          ansDisplay = 'Đã điền';
                        } else if (typeof ans === 'string' && ans.trim()) {
                          ansDisplay = ans.trim().slice(0, 8);
                        }
                        const hasAns = ansDisplay !== '—';
                        return (
                          <div
                            key={qIdx}
                            className={`p-1.5 rounded-xl border text-center ${
                              isCurrent
                                ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                                : hasAns
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                                : 'bg-white border-slate-200 text-slate-400'
                            }`}
                          >
                            <div className="text-[10px] font-bold">Câu {qIdx + 1}</div>
                            <div className="text-[11px] font-black truncate">{ansDisplay}</div>
                          </div>
                        );
                      }
                    )}
                  </div>
                )}
              </div>
            </div>

            {inspectingLiveSession.lastMediaError && (
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-extrabold block">Cảnh báo tải video lên máy chủ:</span>
                  <span>{inspectingLiveSession.lastMediaError}</span>
                </div>
              </div>
            )}

            {/* Live Server Video Segments */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-black text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
                <Video className="w-4 h-4 text-blue-600" />
                <span>Video Giám Sát Truyền Trực Tiếp Lên Server ({liveVideoSegments.length} đoạn)</span>
              </h4>
              {liveVideoSegments.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
                  Chưa có đoạn video nào tải xong lên máy chủ (các đoạn được tải tự động mỗi 45 giây hoặc khi thí sinh nộp bài).
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="bg-slate-950 rounded-2xl overflow-hidden border border-slate-800">
                    <video
                      key={liveVideoSegments[selectedLiveSegIdx]?.url}
                      src={liveVideoSegments[selectedLiveSegIdx]?.url}
                      controls
                      playsInline
                      className="w-full max-h-[300px] mx-auto"
                    />
                  </div>
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {liveVideoSegments.map((seg, sIdx) => (
                      <button
                        key={seg.url || sIdx}
                        type="button"
                        onClick={() => setSelectedLiveSegIdx(sIdx)}
                        className={`px-3 py-2 rounded-xl border text-left shrink-0 cursor-pointer ${
                          selectedLiveSegIdx === sIdx
                            ? 'bg-rose-50 border-rose-400 text-rose-900'
                            : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        <div className="text-[11px] font-extrabold">
                          Đoạn #{(seg.index ?? sIdx) + 1} {seg.hasViolation ? '• ⚠️ Vi phạm' : ''}
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          {seg.durationSec}s • {Math.round((seg.sizeBytes || 0) / 1024)} KB ({seg.codec})
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Live Violation & Telemetry Logs */}
            <div className="space-y-2">
              <h4 className="text-xs font-black text-slate-900 uppercase tracking-wide">
                Nhật Ký Giám Sát ({(inspectingLiveSession.logs || []).length} sự kiện)
              </h4>
              <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                {[...(inspectingLiveSession.logs || [])].reverse().map((log: any, lIdx: number) => (
                  <div
                    key={lIdx}
                    className={`p-3 rounded-xl border flex items-start justify-between gap-3 text-xs ${
                      log.severity === 'high'
                        ? 'bg-rose-50 border-rose-200 text-rose-950'
                        : log.severity === 'medium'
                        ? 'bg-amber-50 border-amber-200 text-amber-950'
                        : 'bg-slate-50 border-slate-200 text-slate-800'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div>
                        <span className="font-mono text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-white border border-slate-200 mr-1.5">
                          {log.type}
                        </span>
                        <span className="font-medium">{log.detail}</span>
                      </div>
                      {(log.evidenceImageUrl || log.evidenceImage) && (
                        <a
                          href={log.evidenceImageUrl || log.evidenceImage}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-block"
                        >
                          <img
                            src={log.evidenceImageUrl || log.evidenceImage}
                            alt="Ảnh bằng chứng"
                            className="w-40 h-28 object-cover rounded-lg border border-rose-300"
                          />
                        </a>
                      )}
                    </div>
                    <span className="font-mono text-[10px] text-slate-500 shrink-0">{log.timestamp}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </LCFloatingModal>

      {/* Modal 3: Send Remote Warning Message */}
      <LCFloatingModal
        isOpen={Boolean(warnTarget)}
        onClose={() => setWarnTarget(null)}
        title={`Gửi Nhắc Nhở Tới ${warnTarget?.studentNdid || ''}`}
        subtitle="Thông báo sẽ hiển thị ngay trên màn hình làm bài của thí sinh"
        icon={<Send className="w-5 h-5 text-amber-600" />}
        maxWidthClass="max-w-md"
      >
        <div className="p-4 sm:p-5 space-y-4">
          <input
            type="text"
            value={warnMessageText}
            onChange={(e) => setWarnMessageText(e.target.value)}
            placeholder="Nhập nội dung nhắc nhở..."
            className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setWarnTarget(null)}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={sendingCommand || !warnMessageText.trim()}
              onClick={() =>
                warnTarget &&
                handleIssueCommand(warnTarget.studentNdid, 'warn', warnMessageText.trim())
              }
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-extrabold text-xs cursor-pointer"
            >
              Gửi ngay
            </button>
          </div>
        </div>
      </LCFloatingModal>

      {/* Modal 4: Submitted Student Telemetry & Video Replay */}
      <StudentTelemetryModal
        isOpen={Boolean(selectedSubmission)}
        onClose={() => setSelectedSubmission(null)}
        submission={selectedSubmission}
        totalQuestions={selectedExam?.questions?.length || 20}
        questions={selectedExam?.questions || []}
      />
    </div>
  );
};
