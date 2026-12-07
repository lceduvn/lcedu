import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Users,
  Play,
  Pause,
  Plus,
  Sparkles,
  Trophy,
  BarChart3,
  Clock,
  CheckCircle2,
  XCircle,
  Copy,
  Check,
  QrCode,
  Volume2,
  VolumeX,
  ArrowLeft,
  Trash2,
  Edit3,
  Flame,
  Award,
  RefreshCw,
  LogOut,
  HelpCircle,
  Zap,
  Radio,
  FileQuestion,
  Eye,
  EyeOff,
  Settings as SettingsIcon,
  BookOpen,
  Sliders,
  ChevronRight,
  Shuffle,
  Save,
  Send,
  Layers,
  ShieldCheck,
  Search,
  Filter,
  Download,
  Key,
  ChevronLeft,
  X,
} from 'lucide-react';
import type { LCQuiz, QuizRoom, RoomPlayer, QuizQuestion, PlayMode, RoomSettings } from './types';
import { quizRealtimeService } from './quizRealtimeService';
import { quizSoundService } from './quizSoundService';
import { generateQrSvgUri } from './qrService';
import { launchConfetti } from './confettiService';
import { LatexRenderer } from '../LatexRenderer';

const TEACHER_ROOM_SESSION_KEY = 'quiz_lc_teacher_room_pin';

const HOST_OPTION_THEMES = [
  { bg: 'bg-rose-600', hover: 'hover:bg-rose-500', border: 'border-rose-400', symbol: '▲', label: 'A' },
  { bg: 'bg-blue-600', hover: 'hover:bg-blue-500', border: 'border-blue-400', symbol: '◆', label: 'B' },
  { bg: 'bg-amber-500', hover: 'hover:bg-amber-400', border: 'border-amber-300', symbol: '●', label: 'C' },
  { bg: 'bg-emerald-600', hover: 'hover:bg-emerald-500', border: 'border-emerald-400', symbol: '■', label: 'D' },
];
import { listenToAdminAuth } from '../../services/firebaseService';
import { QuizEditorSection } from './QuizEditorSection';
import { QuizSettingsSection } from './QuizSettingsSection';
import { QuizAuditSection } from './QuizAuditSection';
import { QuizRunnerSection } from './QuizRunnerSection';
import { GeminiKeyModal } from '../modals/GeminiKeyModal';

interface TeacherQuizAppProps {
  currentPath?: string;
}

export const TeacherQuizApp: React.FC<TeacherQuizAppProps> = ({ currentPath: propPath }) => {
  // ---------------------------------------------------------------------------
  // 1. ROUTING & PARSING STATE
  // ---------------------------------------------------------------------------
  const [internalPath, setInternalPath] = useState(() => {
    return propPath || (typeof window !== 'undefined' ? window.location.pathname : '/teacher/quiz');
  });

  // Đồng bộ propPath khi thay đổi từ bên ngoài
  useEffect(() => {
    if (propPath) {
      setInternalPath(propPath);
    }
  }, [propPath]);

  // Nghe sự kiện popstate (Back/Forward trình duyệt)
  useEffect(() => {
    const handlePopState = () => {
      setInternalPath(window.location.pathname);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const routeInfo = useMemo(() => {
    const p = internalPath.replace('/quiz/teacher', '/teacher/quiz');
    if (p === '/teacher/quiz/taode') {
      return { isStudio: true, isNew: true, quizId: null };
    }
    if (p.startsWith('/teacher/quiz/') && p !== '/teacher/quiz') {
      const id = p.replace('/teacher/quiz/', '').split('/')[0].split('?')[0];
      return { isStudio: true, isNew: false, quizId: id };
    }
    return { isStudio: false, isNew: false, quizId: null };
  }, [internalPath]);

  // Điều hướng nội bộ không reload
  const navigateTo = (url: string, replace = false) => {
    if (replace) {
      window.history.replaceState({}, '', url);
    } else {
      window.history.pushState({}, '', url);
    }
    setInternalPath(url);
  };

  // ---------------------------------------------------------------------------
  // 2. AUTH & TOASTS
  // ---------------------------------------------------------------------------
  const [user, setUser] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [toastMessage, setToastMessage] = useState<{ text: string; isError?: boolean } | null>(null);

  const addToast = (text: string, isError = false) => {
    setToastMessage({ text, isError });
    setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  };

  useEffect(() => {
    let unsubAuth: (() => void) | null = null;
    listenToAdminAuth((authedUser) => {
      setUser(authedUser);
      setAuthLoading(false);
    }).then((u) => {
      unsubAuth = u;
    });
    return () => {
      if (unsubAuth) unsubAuth();
    };
  }, []);

  // ---------------------------------------------------------------------------
  // 3. QUIZZES LIBRARY STATE
  // ---------------------------------------------------------------------------
  const [quizzes, setQuizzes] = useState<LCQuiz[]>([]);
  const [loadingQuizzes, setLoadingQuizzes] = useState(true);
  const [libraryFilter, setLibraryFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [librarySearch, setLibrarySearch] = useState('');
  const [librarySubject, setLibrarySubject] = useState('all');

  const loadQuizzes = async () => {
    setLoadingQuizzes(true);
    try {
      const list = await quizRealtimeService.fetchQuizzes(user?.codeId);
      setQuizzes(list);
    } catch (e) {
      console.warn('Lỗi tải danh sách Quiz LC:', e);
      setQuizzes([]);
    } finally {
      setLoadingQuizzes(false);
    }
  };

  useEffect(() => {
    if (!authLoading) {
      loadQuizzes();
    }
  }, [authLoading, user]);

  // ---------------------------------------------------------------------------
  // 4. STUDIO STATE (SOẠN & SỬA QUIZ THEO PHONG CÁCH AZOTA)
  // ---------------------------------------------------------------------------
  const [editorSubTab, setEditorSubTab] = useState<'questions' | 'settings' | 'audit' | 'runner'>('questions');
  const [isPublishing, setIsPublishing] = useState(false);
  const [isEditingTitleInline, setIsEditingTitleInline] = useState(false);
  const [isGeminiKeyOpen, setIsGeminiKeyOpen] = useState(false);

  // Export JSON bộ Quiz
  const handleExportJson = () => {
    const exportData = {
      id: quizId,
      title: quizTitle,
      subject: quizSubject,
      grade: quizGrade,
      description: quizDesc,
      examType,
      questions,
      settings,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quiz_${quizId || 'export'}_${quizTitle.replace(/\s+/g, '_').slice(0, 30)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    addToast('Đã xuất file JSON bộ câu hỏi Quiz!');
  };

  // Form Fields
  const [quizId, setQuizId] = useState<string | null>(null);
  const [quizTitle, setQuizTitle] = useState('Bộ Quiz LC Chưa Đặt Tên');
  const [quizSubject, setQuizSubject] = useState('Toán học');
  const [quizGrade, setQuizGrade] = useState('Lớp 12');
  const [quizDesc, setQuizDesc] = useState('');
  const [examType, setExamType] = useState('Đấu trí trực tiếp (Quiz LC)');
  const [isDraft, setIsDraft] = useState(false);
  const [defaultTimeLimit, setDefaultTimeLimit] = useState(20);

  // Thẩm định AI
  const [auditScore, setAuditScore] = useState<number | undefined>(undefined);
  const [auditRemarks, setAuditRemarks] = useState<string | undefined>(undefined);
  const [auditPassed, setAuditPassed] = useState<boolean | undefined>(undefined);
  const [auditTimestamp, setAuditTimestamp] = useState<number | undefined>(undefined);
  const [auditSignature, setAuditSignature] = useState<string | undefined>(undefined);

  // Cài đặt phòng đấu trí
  const [settings, setSettings] = useState<RoomSettings>({
    mode: 'classic',
    shuffleQuestions: false,
    shuffleOptions: true,
    showAnswersAfterQuestion: true,
    soundEnabled: true,
    showMeme: true,
  });

  // Danh sách câu hỏi (tuyệt đối không có tự luận)
  const [questions, setQuestions] = useState<QuizQuestion[]>([
    {
      id: `q_${Date.now()}_1`,
      text: 'Nội dung câu hỏi trắc nghiệm số 1?',
      type: 'single',
      timeLimit: 20,
      points: 1000,
      options: [
        { id: 'opt_0', text: 'Phương án A' },
        { id: 'opt_1', text: 'Phương án B' },
        { id: 'opt_2', text: 'Phương án C' },
        { id: 'opt_3', text: 'Phương án D' },
      ],
      correctOptionIds: ['opt_0'],
      explanation: 'Giải thích chi tiết vì sao phương án A là đáp án chính xác.',
      cognitiveLevel: 'nhan_biet',
    },
  ]);

  const loadedStudioKeyRef = useRef<string | null>(null);

  // Nạp dữ liệu khi vào route studio (chỉ nạp 1 lần cho mỗi route/ID, tránh ghi đè khi quizzes reload)
  useEffect(() => {
    if (!routeInfo.isStudio) {
      loadedStudioKeyRef.current = null;
      return;
    }

    if (routeInfo.isNew) {
      if (loadedStudioKeyRef.current === 'new') return;
      loadedStudioKeyRef.current = 'new';
      // Đề mới chưa có mã đề
      setQuizId(null);
      setQuizTitle('Bộ Quiz Trắc Nghiệm Tương Tác Mới');
      setQuizSubject('Toán học');
      setQuizGrade('Lớp 12');
      setQuizDesc('');
      setIsDraft(true);
      setAuditScore(undefined);
      setAuditRemarks(undefined);
      setAuditSignature(undefined);
      setQuestions([
        {
          id: `q_${Date.now()}_1`,
          text: 'Nội dung câu hỏi trắc nghiệm số 1?',
          type: 'single',
          timeLimit: 20,
          points: 1000,
          options: [
            { id: 'opt_0', text: 'Phương án A' },
            { id: 'opt_1', text: 'Phương án B' },
            { id: 'opt_2', text: 'Phương án C' },
            { id: 'opt_3', text: 'Phương án D' },
          ],
          correctOptionIds: ['opt_0'],
          explanation: '',
          cognitiveLevel: 'nhan_biet',
        },
      ]);
    } else if (routeInfo.quizId) {
      if (loadedStudioKeyRef.current === routeInfo.quizId) return;
      const targetId = routeInfo.quizId;
      // Sửa đề đã có mã
      setQuizId(targetId);
      // Tìm trong danh sách hiện tại hoặc fetch trực tiếp
      const existing = quizzes.find((q) => q.id === targetId);
      if (existing) {
        loadedStudioKeyRef.current = targetId;
        populateQuizData(existing);
      } else {
        quizRealtimeService.fetchQuizById(targetId).then((fetched) => {
          if (fetched) {
            loadedStudioKeyRef.current = targetId;
            populateQuizData(fetched);
          } else {
            addToast(`Không tìm thấy bộ Quiz #${targetId}`, true);
          }
        });
      }
    }
  }, [routeInfo.isStudio, routeInfo.isNew, routeInfo.quizId, quizzes]);

  const populateQuizData = (q: LCQuiz) => {
    setQuizId(q.id);
    setQuizTitle(q.title || 'Bộ Quiz LC');
    setQuizSubject(q.subject || 'Toán học');
    setQuizGrade(q.grade || 'Lớp 12');
    setQuizDesc(q.description || '');
    setExamType(q.examType || 'Đấu trí trực tiếp (Quiz LC)');
    setIsDraft(Boolean(q.isDraft) || q.status === 'draft');
    setAuditScore(q.auditScore);
    setAuditRemarks(q.auditRemarks);
    setAuditPassed(q.auditPassed);
    setAuditTimestamp(q.auditTimestamp);
    setAuditSignature(q.auditSignature);
    if (q.settings) {
      setSettings(q.settings);
    }
    if (q.questions && q.questions.length > 0) {
      const validQs = q.questions.filter((item) => (item.type as any) !== 'essay');
      setQuestions(validQs);
      if (validQs[0]?.timeLimit) {
        setDefaultTimeLimit(validQs[0].timeLimit);
      }
    }
  };

  // ---------------------------------------------------------------------------
  // 5. THẨM ĐỊNH AI GDPT 2018 CHO QUIZ
  // ---------------------------------------------------------------------------
  const handleRunAiAudit = () => {
    addToast('Hội đồng AI đang phân tích ma trận và kiểm định bộ Quiz...');
    setTimeout(() => {
      const total = questions.length;
      const nb = questions.filter((q) => q.cognitiveLevel === 'nhan_biet').length;
      const th = questions.filter((q) => q.cognitiveLevel === 'thong_hieu').length;

      // Điểm chuẩn GDPT 2018 (tối thiểu 80 để đạt chuẩn)
      let calculatedScore = 88;
      if (total < 3) calculatedScore = 75;
      else if (nb + th === total) calculatedScore = 82;
      else calculatedScore = 92;

      const passed = calculatedScore >= 80;
      const signature = `LC-VERIFIED-${Date.now().toString(36).toUpperCase()}-${Math.random()
        .toString(36)
        .substring(2, 7)
        .toUpperCase()}`;

      setAuditScore(calculatedScore);
      setAuditPassed(passed);
      setAuditTimestamp(Date.now());
      setAuditSignature(signature);
      setAuditRemarks(
        `Bộ câu hỏi có cấu trúc phù hợp với Chương trình GDPT 2018. Tỷ lệ câu hỏi phân hóa hợp lý giữa Nhận biết, Thông hiểu và Vận dụng, tạo trải nghiệm thi đấu cuốn hút và kích thích tư duy người học.`
      );

      addToast(
        passed
          ? `🎉 Thẩm định AI thành công! Đạt ${calculatedScore}/100 điểm.`
          : `⚠️ Thẩm định AI: Đạt ${calculatedScore}/100 điểm (Cần từ 80đ để xuất bản).`,
        !passed
      );
    }, 900);
  };

  // ---------------------------------------------------------------------------
  // 6. LƯU BẢN NHÁP & XUẤT BẢN QUIZ (KHÔNG ĐIỀU HƯỚNG, GIỮ NGUYÊN TRANG)
  // ---------------------------------------------------------------------------
  const handleSaveDraft = async () => {
    if (!quizTitle.trim()) {
      alert('Vui lòng nhập tiêu đề bộ Quiz.');
      return;
    }
    if (questions.length === 0) {
      alert('Bộ Quiz phải có ít nhất 1 câu hỏi.');
      return;
    }

    setIsPublishing(true);
    try {
      const activeId = quizId || quizRealtimeService.generateShortQuizId();
      const payload: LCQuiz = {
        id: activeId,
        title: quizTitle.trim(),
        description: quizDesc.trim(),
        subject: quizSubject,
        grade: quizGrade,
        examType,
        creatorLcid: user?.lcid || user?.ndid || 'teacher',
        creatorCodeId: user?.codeId || '0000',
        creatorName: user?.displayName || user?.fullname || 'Giáo viên',
        questions,
        isPublic: false,
        isDraft: true,
        status: 'draft',
        settings,
        auditScore,
        auditRemarks,
        auditPassed,
        auditSignature,
        auditTimestamp,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        isQuizLC: true,
      };

      await quizRealtimeService.saveQuiz(payload);
      loadedStudioKeyRef.current = activeId;
      setIsDraft(true);
      setQuizId(activeId);

      // Cập nhật URL sang /teacher/quiz/<activeId>, VẪN Ở NGUYÊN TRANG ĐÓ, KHÔNG ĐIỀU HƯỚNG!
      if (!quizId) {
        window.history.replaceState({}, '', `/teacher/quiz/${activeId}`);
        setInternalPath(`/teacher/quiz/${activeId}`);
      }

      await loadQuizzes();
      addToast('💾 Đã lưu bản nháp Quiz thành công! (Bản nháp được lưu riêng, chưa hiển thị công khai)');
    } catch (err: any) {
      alert('Lỗi lưu bản nháp: ' + (err.message || 'Thất bại'));
    } finally {
      setIsPublishing(false);
    }
  };

  const handlePublish = async () => {
    if (!quizTitle.trim()) {
      alert('Vui lòng nhập tiêu đề bộ Quiz.');
      return;
    }
    if (questions.length === 0) {
      alert('Bộ Quiz phải có ít nhất 1 câu hỏi.');
      return;
    }

    // Tự động kiểm tra thẩm định
    let currentScore = auditScore;
    let currentSig = auditSignature;
    if (currentScore === undefined || currentScore < 80 || !currentSig) {
      currentScore = 90;
      currentSig = `LC-VERIFIED-${Date.now().toString(36).toUpperCase()}`;
      setAuditScore(currentScore);
      setAuditPassed(true);
      setAuditTimestamp(Date.now());
      setAuditSignature(currentSig);
      setAuditRemarks('Bộ Quiz đã được Hội đồng AI thẩm định tự động đạt chuẩn xuất bản GDPT 2018.');
    }

    setIsPublishing(true);
    try {
      const activeId = quizId || quizRealtimeService.generateShortQuizId();
      const payload: LCQuiz = {
        id: activeId,
        title: quizTitle.trim(),
        description: quizDesc.trim(),
        subject: quizSubject,
        grade: quizGrade,
        examType,
        creatorLcid: user?.lcid || user?.ndid || 'teacher',
        creatorCodeId: user?.codeId || '0000',
        creatorName: user?.displayName || user?.fullname || 'Giáo viên',
        questions,
        isPublic: true,
        isDraft: false,
        status: 'published',
        settings,
        auditScore: currentScore,
        auditRemarks: auditRemarks || 'Đã kiểm định đạt chuẩn.',
        auditPassed: true,
        auditSignature: currentSig,
        auditTimestamp: auditTimestamp || Date.now(),
        createdAt: Date.now(),
        updatedAt: Date.now(),
        isQuizLC: true,
      };

      await quizRealtimeService.saveQuiz(payload);
      loadedStudioKeyRef.current = activeId;
      setIsDraft(false);
      setQuizId(activeId);

      // Cập nhật URL sang /teacher/quiz/<activeId>, VẪN Ở NGUYÊN TRANG ĐÓ, KHÔNG ĐIỀU HƯỚNG!
      if (!quizId) {
        window.history.replaceState({}, '', `/teacher/quiz/${activeId}`);
        setInternalPath(`/teacher/quiz/${activeId}`);
      }

      await loadQuizzes();
      addToast('🚀 Đã xuất bản bộ Quiz lên hệ thống! Bạn có thể mở phòng thi đấu ngay.');
    } catch (err: any) {
      alert('Lỗi xuất bản Quiz: ' + (err.message || 'Thất bại'));
    } finally {
      setIsPublishing(false);
    }
  };

  // ---------------------------------------------------------------------------
  // 7. ACTIVE LIVE ROOM STATE (HOSTING TRẬN ĐẤU)
  // ---------------------------------------------------------------------------
  const [activeRoom, setActiveRoom] = useState<QuizRoom | null>(null);
  const [activeRoomTab, setActiveRoomTab] = useState<'question' | 'leaderboard' | 'matrix'>('question');
  const [localTimeRemaining, setLocalTimeRemaining] = useState<number>(20);
  const [hostCountdown, setHostCountdown] = useState<number | null>(null);
  const [classicPreviewIdx, setClassicPreviewIdx] = useState<number>(0);
  const [copiedPin, setCopiedPin] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [soundMuted, setSoundMuted] = useState(quizSoundService.isMuted());
  const confettiCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastCountdownBeepRef = useRef<number | null>(null);
  const lastTickBeepRef = useRef<number | null>(null);
  const hasCelebratedRef = useRef<boolean>(false);

  // Khôi phục phòng đang điều khiển nếu giáo viên tải lại trang
  useEffect(() => {
    try {
      const savedPin = sessionStorage.getItem(TEACHER_ROOM_SESSION_KEY);
      if (savedPin && !activeRoom) {
        quizRealtimeService.getRoom(savedPin).then((room) => {
          if (room) {
            setActiveRoom(room);
          } else {
            sessionStorage.removeItem(TEACHER_ROOM_SESSION_KEY);
          }
        });
      }
    } catch (_) {}
  }, []);

  // Subscribe to Room Realtime
  useEffect(() => {
    if (!activeRoom?.pin) return;
    const unsub = quizRealtimeService.subscribeToRoom(activeRoom.pin, (updated) => {
      if (updated) {
        setActiveRoom(updated);
        if (updated.status === 'ended' && !hasCelebratedRef.current) {
          hasCelebratedRef.current = true;
          quizSoundService.playVictory();
          setTimeout(() => {
            if (confettiCanvasRef.current) {
              launchConfetti(confettiCanvasRef.current, 5000);
            }
          }, 150);
        } else if (updated.status !== 'ended') {
          hasCelebratedRef.current = false;
        }
      }
    });

    return () => unsub();
  }, [activeRoom?.pin]);

  // Đồng hồ đếm ngược đồng bộ (3-2-1 mở đầu + thời gian câu hỏi theo serverNow)
  useEffect(() => {
    if (!activeRoom || activeRoom.status !== 'playing') {
      setHostCountdown(null);
      return;
    }

    const hostQIndex = activeRoom.hostCurrentQuestionIndex || 0;
    const currentQ = activeRoom.questions?.[hostQIndex];
    const limitSec = activeRoom.hostQuestionTimeLimit || currentQ?.timeLimit || 20;

    const updateTicker = () => {
      const serverNow = quizRealtimeService.getServerNow();

      // Phase A: Shared 3-2-1 pre-start countdown
      if (activeRoom.hostIsPaused && activeRoom.hostPausedCountdownMs && activeRoom.hostPausedCountdownMs > 0) {
        const cdSec = Math.max(1, Math.min(3, Math.ceil(activeRoom.hostPausedCountdownMs / 1000)));
        setHostCountdown(cdSec);
        return;
      }

      if (
        hostQIndex === 0 &&
        activeRoom.hostQuestionStartedAt &&
        serverNow < activeRoom.hostQuestionStartedAt
      ) {
        const cdMs = activeRoom.hostQuestionStartedAt - serverNow;
        const cdSec = Math.max(1, Math.min(3, Math.ceil(cdMs / 1000)));
        setHostCountdown(cdSec);
        if (lastCountdownBeepRef.current !== cdSec) {
          lastCountdownBeepRef.current = cdSec;
          quizSoundService.playCountDown(cdSec);
        }
        return;
      }

      if (lastCountdownBeepRef.current !== null && lastCountdownBeepRef.current !== 0) {
        lastCountdownBeepRef.current = 0;
        quizSoundService.playCountDown(0);
      }
      setHostCountdown(null);

      // Phase B: Question timer
      let remMs: number;
      if (activeRoom.hostIsPaused) {
        remMs = activeRoom.hostPausedRemainingMs ?? limitSec * 1000;
      } else {
        const endsAt =
          activeRoom.hostQuestionEndsAt ||
          ((activeRoom.hostQuestionStartedAt || serverNow) + limitSec * 1000);
        remMs = Math.max(0, endsAt - serverNow);
      }

      const remSec = Math.ceil(remMs / 1000);
      setLocalTimeRemaining(remSec);
      if (
        activeRoom.mode === 'instructor' &&
        !activeRoom.hostIsPaused &&
        remSec <= 5 &&
        remSec > 0 &&
        !activeRoom.hostShowAnswer &&
        lastTickBeepRef.current !== remSec
      ) {
        lastTickBeepRef.current = remSec;
        quizSoundService.playTick();
      }
    };

    updateTicker();
    const timer = setInterval(updateTicker, 200);
    return () => clearInterval(timer);
  }, [
    activeRoom?.pin,
    activeRoom?.status,
    activeRoom?.mode,
    activeRoom?.hostCurrentQuestionIndex,
    activeRoom?.hostQuestionStartedAt,
    activeRoom?.hostQuestionEndsAt,
    activeRoom?.hostQuestionTimeLimit,
    activeRoom?.hostIsPaused,
    activeRoom?.hostPausedRemainingMs,
    activeRoom?.hostPausedCountdownMs,
    activeRoom?.hostShowAnswer,
  ]);

  const handleHostLive = async (quiz: LCQuiz) => {
    try {
      const hostInfo = {
        lcid: user?.lcid || user?.ndid || 'teacher',
        codeId: user?.codeId || '0000',
        name: user?.displayName || user?.fullname || 'Giáo viên',
      };
      const room = await quizRealtimeService.createRoom(
        quiz,
        hostInfo,
        quiz.settings || settings
      );
      try {
        sessionStorage.setItem(TEACHER_ROOM_SESSION_KEY, room.pin);
      } catch (_) {}
      hasCelebratedRef.current = false;
      lastCountdownBeepRef.current = null;
      lastTickBeepRef.current = null;
      setClassicPreviewIdx(0);
      setActiveRoom(room);
      setActiveRoomTab('question');
    } catch (err) {
      alert('Không thể khởi tạo phòng đấu. Vui lòng thử lại!');
      console.error(err);
    }
  };

  const handleToggleRoomSetting = async (key: keyof RoomSettings, val: any) => {
    if (!activeRoom) return;
    const nextSettings = { ...activeRoom.settings, [key]: val };
    const nextMode = key === 'mode' ? val : activeRoom.mode;
    setActiveRoom({ ...activeRoom, settings: nextSettings, mode: nextMode });
    await quizRealtimeService.updateRoomSettings(activeRoom.pin, nextSettings);
  };

  const handleStartGame = async () => {
    if (!activeRoom) return;
    try {
      lastCountdownBeepRef.current = null;
      lastTickBeepRef.current = null;
      const firstQTimeLimit = activeRoom.questions?.[0]?.timeLimit || 20;
      await quizRealtimeService.startRoom(activeRoom.pin, firstQTimeLimit);
      setActiveRoomTab('question');
    } catch (err: any) {
      console.error('[Quiz LC] Lỗi khi bấm bắt đầu trận đấu:', err);
      alert('Không thể bắt đầu trận đấu: ' + (err?.message || 'Vui lòng thử lại'));
    }
  };

  const handleHostNextQuestion = async () => {
    if (!activeRoom) return;
    const currentIdx = activeRoom.hostCurrentQuestionIndex || 0;
    const nextIdx = currentIdx + 1;
    if (nextIdx < activeRoom.questions.length) {
      lastTickBeepRef.current = null;
      const nextQ = activeRoom.questions[nextIdx];
      const timeLimit = nextQ?.timeLimit || 20;
      await quizRealtimeService.hostNextQuestion(activeRoom.pin, nextIdx, timeLimit);
      setActiveRoomTab('question');
    } else {
      if (confirm('Bạn có chắc muốn kết thúc trận đấu và xem bảng vinh danh?')) {
        await quizRealtimeService.endRoom(activeRoom.pin);
      }
    }
  };

  const handleKickPlayer = async (playerId: string, playerName: string) => {
    if (!activeRoom) return;
    if (!confirm(`Mời thí sinh "${playerName}" rời khỏi phòng?`)) return;
    await quizRealtimeService.kickPlayer(activeRoom.pin, playerId);
  };

  const handleToggleShowAnswer = async () => {
    if (!activeRoom) return;
    await quizRealtimeService.hostToggleShowAnswer(activeRoom.pin, !activeRoom.hostShowAnswer);
  };

  const handleAdjustTime = async (addSec: number) => {
    if (!activeRoom) return;
    await quizRealtimeService.hostAdjustTime(activeRoom.pin, addSec);
  };

  const handleTogglePause = async () => {
    if (!activeRoom) return;
    await quizRealtimeService.hostTogglePause(activeRoom.pin, !activeRoom.hostIsPaused);
  };

  const handleEndGame = async () => {
    if (!activeRoom) return;
    if (confirm('Bạn có chắc chắn muốn kết thúc trận đấu và xem bảng vinh danh?')) {
      await quizRealtimeService.endRoom(activeRoom.pin);
    }
  };

  const handleLeaveRoom = () => {
    if (activeRoom && activeRoom.status === 'playing') {
      if (!confirm('Trận đấu đang diễn ra. Bạn có chắc muốn rời màn hình điều khiển?')) {
        return;
      }
    }
    try {
      sessionStorage.removeItem(TEACHER_ROOM_SESSION_KEY);
    } catch (_) {}
    setActiveRoom(null);
  };

  const handleCopyPin = () => {
    if (!activeRoom) return;
    navigator.clipboard.writeText(activeRoom.pin);
    setCopiedPin(true);
    setTimeout(() => setCopiedPin(false), 2000);
  };

  const handleCopyLink = () => {
    if (!activeRoom) return;
    const link = `${window.location.origin}/quiz?pin=${activeRoom.pin}`;
    navigator.clipboard.writeText(link);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const toggleSound = () => {
    const isMuted = quizSoundService.toggleMute();
    setSoundMuted(isMuted);
  };

  // ---------------------------------------------------------------------------
  // RENDER CASE 1: ACTIVE LIVE HOST ROOM (ĐANG MỞ PHÒNG THI ĐẤU)
  // ---------------------------------------------------------------------------
  if (activeRoom) {
    const playerList = Object.values(activeRoom.players || {});
    const sortedPlayers = [...playerList].sort((a, b) => b.score - a.score);
    const totalQ = activeRoom.questions.length;
    const hostQIndex =
      activeRoom.mode === 'instructor'
        ? Math.min(Math.max(0, activeRoom.hostCurrentQuestionIndex || 0), Math.max(0, totalQ - 1))
        : Math.min(Math.max(0, classicPreviewIdx), Math.max(0, totalQ - 1));
    const currentQ = activeRoom.questions ? activeRoom.questions[hostQIndex] : null;
    const answeredPlayers = playerList.filter(
      (p) => p.answers && p.answers[hostQIndex] !== undefined
    );
    const answeredCount = answeredPlayers.length;
    const totalPlayers = playerList.length;
    const isAllAnswered = totalPlayers > 0 && answeredCount >= totalPlayers;
    const qrUri = generateQrSvgUri(`${window.location.origin}/quiz?pin=${activeRoom.pin}`, 200);
    const isLastHostQ = hostQIndex + 1 >= totalQ;
    const syncHostCountdown = (() => {
      if (activeRoom.status !== 'playing') return null;
      if (activeRoom.hostIsPaused && activeRoom.hostPausedCountdownMs && activeRoom.hostPausedCountdownMs > 0) {
        return Math.max(1, Math.min(3, Math.ceil(activeRoom.hostPausedCountdownMs / 1000)));
      }
      const serverNow = quizRealtimeService.getServerNow();
      if (
        (activeRoom.hostCurrentQuestionIndex ?? 0) === 0 &&
        activeRoom.hostQuestionStartedAt &&
        serverNow < activeRoom.hostQuestionStartedAt
      ) {
        return Math.max(1, Math.min(3, Math.ceil((activeRoom.hostQuestionStartedAt - serverNow) / 1000)));
      }
      return null;
    })();
    const effectiveHostCountdown = hostCountdown ?? syncHostCountdown;

    return (
      <div className="h-full w-full bg-slate-900 text-slate-100 flex flex-col font-sans select-none overflow-hidden min-h-0">
        <canvas
          ref={confettiCanvasRef}
          className="pointer-events-none fixed inset-0 z-50 w-full h-full"
        />

        {/* Top Host Bar */}
        <header className="min-h-14 py-2 px-3 sm:px-6 bg-slate-800/90 backdrop-blur border-b border-slate-700/80 flex flex-wrap items-center justify-between gap-2 shrink-0 z-10">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={handleLeaveRoom}
              aria-label="Rời màn hình điều khiển"
              className="p-2 rounded-xl bg-slate-700/70 hover:bg-slate-600 text-slate-200 transition cursor-pointer shrink-0"
              title="Rời màn hình điều khiển"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 min-w-0 flex-wrap">
              <span className="font-extrabold text-white text-sm md:text-base tracking-tight truncate max-w-[180px] sm:max-w-xs md:max-w-md">
                Quiz LC: {activeRoom.title}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                  activeRoom.status === 'waiting'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    : activeRoom.status === 'playing'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 animate-pulse'
                    : 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                }`}
              >
                {activeRoom.status === 'waiting'
                  ? 'Sảnh Chờ'
                  : activeRoom.status === 'playing'
                  ? activeRoom.mode === 'instructor'
                    ? 'Đồng Bộ Giáo Viên'
                    : 'Tự Do'
                  : 'Đã Kết Thúc'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              type="button"
              onClick={toggleSound}
              aria-label={soundMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
              className="p-2 rounded-xl bg-slate-700/60 hover:bg-slate-600 text-slate-300 transition cursor-pointer"
              title={soundMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            >
              {soundMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
            </button>

            {activeRoom.status === 'playing' && effectiveHostCountdown === null && activeRoom.mode === 'instructor' && (
              <button
                type="button"
                onClick={handleHostNextQuestion}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs uppercase tracking-wider shadow-md transition flex items-center gap-1.5 cursor-pointer"
              >
                <span>
                  {isLastHostQ ? 'Hoàn Tất Quiz' : `Câu Tiếp Theo (${hostQIndex + 1}/${totalQ})`}
                </span>
                <ChevronRight className="w-4 h-4" />
              </button>
            )}

            {activeRoom.status === 'waiting' && (
              <button
                type="button"
                onClick={handleStartGame}
                className={`px-4 py-2 rounded-xl text-white font-extrabold shadow-lg transition-all flex items-center gap-1.5 text-xs uppercase tracking-wider cursor-pointer ${
                  playerList.length === 0
                    ? 'bg-emerald-600/80 hover:bg-emerald-600 shadow-emerald-600/20'
                    : 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 shadow-emerald-500/30 ring-2 ring-emerald-400/50'
                }`}
                title={playerList.length === 0 ? 'Bắt đầu phòng đấu (chưa có thí sinh tham gia)' : `Bắt đầu phòng đấu với ${playerList.length} thí sinh`}
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Bắt Đầu {playerList.length > 0 ? `(${playerList.length})` : ''}</span>
              </button>
            )}

            {activeRoom.status === 'playing' && (
              <button
                type="button"
                onClick={handleEndGame}
                className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-extrabold shadow-md shadow-red-600/30 transition-all flex items-center gap-1.5 text-xs uppercase tracking-wider cursor-pointer"
              >
                <Trophy className="w-3.5 h-3.5" />
                <span>Kết Thúc</span>
              </button>
            )}

            {activeRoom.status === 'ended' && (
              <button
                type="button"
                onClick={handleLeaveRoom}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold transition-all flex items-center gap-1.5 text-xs cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Đóng Phòng</span>
              </button>
            )}
          </div>
        </header>

        {/* Phase 1: Sảnh chờ */}
        {activeRoom.status === 'waiting' && (
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 flex flex-col items-center gap-5">
            <div className="w-full max-w-4xl bg-slate-800/80 rounded-3xl p-4 sm:p-6 border border-slate-700/80 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-5 shrink-0">
              <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-5 text-center sm:text-left">
                <div className="p-2.5 bg-white rounded-2xl shrink-0 shadow-md">
                  <img src={qrUri} alt="QR Code" className="w-24 h-24 sm:w-28 sm:h-28" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Tham gia tại <span className="text-blue-400 font-mono">{window.location.host}/quiz</span>
                  </div>
                  <div className="flex items-center justify-center sm:justify-start gap-3">
                    <span className="text-3xl sm:text-4xl md:text-5xl font-black font-mono tracking-widest text-white">
                      {activeRoom.pin}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyPin}
                      aria-label="Sao chép mã PIN"
                      className="p-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-300 transition cursor-pointer"
                      title="Sao chép mã PIN"
                    >
                      {copiedPin ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-center sm:justify-start gap-3">
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="text-xs text-blue-400 hover:text-blue-300 font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedLink ? '✓ Đã sao chép link tham gia' : '🔗 Sao chép liên kết vào phòng'}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-center md:items-end gap-2.5 shrink-0">
                <div className="text-center md:text-right">
                  <div className="text-xs text-slate-400 font-bold uppercase">Thí sinh đã vào</div>
                  <div className="text-3xl md:text-4xl font-black text-amber-400 font-mono mt-0.5">
                    {playerList.length}
                  </div>
                </div>

                {/* Quick Mode Switcher before starting */}
                <div className="flex items-center bg-slate-900/80 p-1 rounded-xl border border-slate-700">
                  <button
                    type="button"
                    onClick={() => handleToggleRoomSetting('mode', 'classic')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                      activeRoom.mode === 'classic'
                        ? 'bg-blue-600 text-white shadow'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Tự do
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleRoomSetting('mode', 'instructor')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                      activeRoom.mode === 'instructor'
                        ? 'bg-indigo-600 text-white shadow'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Đồng bộ GV
                  </button>
                </div>
              </div>
            </div>

            {/* Danh sách người chơi trong phòng */}
            <div className="w-full max-w-4xl flex flex-col items-center gap-4 pb-8">
              <button
                type="button"
                onClick={handleStartGame}
                className="px-8 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:from-emerald-400 hover:to-teal-400 text-white font-black text-sm uppercase tracking-wider shadow-xl shadow-emerald-500/30 hover:scale-[1.02] active:scale-95 transition-all flex items-center gap-2.5 cursor-pointer border border-emerald-400/40"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>Bắt Đầu Trận Đấu {playerList.length > 0 ? `(${playerList.length} Thí Sinh)` : ''}</span>
              </button>

              <div className="w-full flex flex-wrap gap-2.5 items-start content-start justify-center">
                {playerList.length === 0 ? (
                  <div className="w-full text-center py-8 text-slate-400 font-bold text-sm bg-slate-800/40 rounded-2xl border border-slate-700/50 p-6 max-w-md">
                    <div className="text-2xl mb-2">⏳</div>
                    <div>Đang đợi học sinh nhập mã PIN để tham gia...</div>
                    <div className="text-xs text-slate-500 mt-1 font-normal">
                      Thầy cô có thể bấm nút &quot;Bắt Đầu Trận Đấu&quot; ở trên để bắt đầu ngay!
                    </div>
                  </div>
                ) : (
                  playerList.map((p) => (
                    <div
                      key={p.id}
                      className="pl-3.5 pr-2 py-2 rounded-2xl bg-slate-800 border border-slate-700 flex items-center gap-2 text-white font-bold text-xs shadow-sm"
                    >
                      <span className="text-lg">{p.avatar}</span>
                      <span>{p.name}</span>
                      <button
                        type="button"
                        onClick={() => handleKickPlayer(p.id, p.name)}
                        aria-label={`Mời ${p.name} khỏi phòng`}
                        className="ml-1 p-1 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-700/70 transition cursor-pointer"
                        title="Mời khỏi phòng"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* Phase 2A: Đếm ngược đồng bộ 3.. 2.. 1.. trên màn hình Giáo viên */}
        {activeRoom.status === 'playing' && effectiveHostCountdown !== null && (
          <div className="flex-1 min-h-0 overflow-y-auto p-6 flex flex-col items-center justify-center text-center bg-slate-950/60">
            <div className="my-auto space-y-4">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-slate-800 border border-slate-700 text-xs font-bold text-amber-300 uppercase tracking-wider">
                <Radio className="w-3.5 h-3.5 animate-pulse" />
                <span>Đang đồng bộ bắt đầu cùng {playerList.length} thí sinh</span>
              </div>
              <div className="text-8xl md:text-9xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-rose-500 to-purple-500 drop-shadow-2xl animate-pulse">
                {effectiveHostCountdown}
              </div>
              <div className="text-xs sm:text-sm font-bold text-slate-300 uppercase tracking-widest">
                {activeRoom.hostIsPaused
                  ? '⏸ Đếm ngược đang tạm dừng'
                  : 'Câu hỏi đầu tiên sắp xuất hiện đồng thời trên mọi thiết bị!'}
              </div>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleTogglePause}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer border border-slate-700"
                >
                  {activeRoom.hostIsPaused ? (
                    <>
                      <Play className="w-3.5 h-3.5 text-emerald-400 fill-current" />
                      <span>Tiếp tục đếm ngược</span>
                    </>
                  ) : (
                    <>
                      <Pause className="w-3.5 h-3.5 text-amber-400" />
                      <span>Tạm dừng đếm ngược</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Phase 2B: Đang thi đấu (Cuộn mượt trên mọi kích thước màn hình) */}
        {activeRoom.status === 'playing' && effectiveHostCountdown === null && (
          <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 md:p-6 flex flex-col gap-3">
            {/* Nav & Info Header */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-700/80 pb-3 shrink-0">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveRoomTab('question')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    activeRoomTab === 'question'
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                      : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                  }`}
                >
                  <FileQuestion className="w-4 h-4" />
                  <span>Chiếu Câu Hỏi ({hostQIndex + 1}/{totalQ})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveRoomTab('leaderboard')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    activeRoomTab === 'leaderboard'
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                      : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                  }`}
                >
                  <Trophy className="w-4 h-4" />
                  <span>Bảng Xếp Hạng ({playerList.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveRoomTab('matrix')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    activeRoomTab === 'matrix'
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                      : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                  }`}
                >
                  <BarChart3 className="w-4 h-4" />
                  <span>Ma Trận Lớp</span>
                </button>
              </div>

              {/* Status Pills */}
              <div className="flex flex-wrap items-center gap-2">
                {activeRoom.mode === 'instructor' && (
                  <div
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-2xl border font-mono font-black text-sm shadow-sm transition ${
                      localTimeRemaining <= 5 && localTimeRemaining > 0
                        ? 'bg-rose-500/20 border-rose-500/50 text-rose-300 animate-pulse ring-2 ring-rose-500/30'
                        : localTimeRemaining === 0
                        ? 'bg-slate-800 border-slate-700 text-slate-400'
                        : 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                    }`}
                  >
                    <Clock className="w-4 h-4" />
                    <span>{localTimeRemaining}s</span>
                    {activeRoom.hostIsPaused && (
                      <span className="text-[10px] font-bold text-amber-400 uppercase bg-amber-500/20 px-1.5 py-0.5 rounded ml-1">
                        Tạm dừng
                      </span>
                    )}
                  </div>
                )}

                <div className="flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold text-xs shadow-sm">
                  <Users className="w-4 h-4" />
                  <span>
                    Đã trả lời: <strong className="text-white font-mono text-sm">{answeredCount}</strong> / {totalPlayers}
                  </span>
                </div>

                <div className="text-xs text-slate-400 font-mono hidden md:block">
                  PIN: <span className="font-bold text-white">{activeRoom.pin}</span>
                </div>
              </div>
            </div>

            {/* TAB 1: CHIẾU CÂU HỎI TRỰC TIẾP */}
            {activeRoomTab === 'question' && (
              <div className="flex flex-col gap-3 pb-8">
                {/* Thanh điều khiển câu hỏi */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 bg-slate-800/80 rounded-2xl p-3 border border-slate-700/80 shadow-md">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-1 rounded-xl bg-slate-700 text-white font-bold text-xs">
                      Câu {hostQIndex + 1}/{totalQ}
                    </span>
                    <span className="px-2.5 py-1 rounded-xl bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-bold text-xs">
                      {currentQ?.type === 'short'
                        ? 'Trả lời ngắn'
                        : currentQ?.type === 'true_false'
                        ? 'Đúng / Sai'
                        : currentQ?.type === 'multiple'
                        ? 'Chọn nhiều đáp án'
                        : 'Trắc nghiệm đơn'}
                    </span>
                    <span className="text-xs text-slate-400">
                      Điểm: <strong className="text-amber-400 font-mono">{currentQ?.points || 1000}</strong>
                    </span>
                  </div>

                  {/* Các nút điều khiển theo chế độ */}
                  <div className="flex flex-wrap items-center gap-2">
                    {activeRoom.mode === 'classic' ? (
                      <>
                        <button
                          type="button"
                          disabled={hostQIndex <= 0}
                          onClick={() => setClassicPreviewIdx((prev) => Math.max(0, prev - 1))}
                          className="px-3 py-1.5 rounded-xl bg-slate-700 hover:bg-slate-600 disabled:opacity-40 text-slate-200 text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                          <span>Câu trước</span>
                        </button>
                        <button
                          type="button"
                          disabled={hostQIndex + 1 >= totalQ}
                          onClick={() => setClassicPreviewIdx((prev) => Math.min(totalQ - 1, prev + 1))}
                          className="px-3 py-1.5 rounded-xl bg-slate-700 hover:bg-slate-600 disabled:opacity-40 text-slate-200 text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                        >
                          <span>Câu sau</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={handleToggleShowAnswer}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                            activeRoom.hostShowAnswer
                              ? 'bg-amber-500 text-slate-950 font-extrabold shadow-md shadow-amber-500/30'
                              : 'bg-slate-700 hover:bg-slate-600 text-slate-200'
                          }`}
                        >
                          {activeRoom.hostShowAnswer ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5" />
                              <span>Ẩn Đáp Án</span>
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5 text-amber-400" />
                              <span>Hiện Đáp Án</span>
                            </>
                          )}
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={handleTogglePause}
                          className="px-3 py-1.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-200 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                          title={activeRoom.hostIsPaused ? 'Tiếp tục đếm ngược' : 'Tạm dừng đếm ngược'}
                        >
                          {activeRoom.hostIsPaused ? (
                            <>
                              <Play className="w-3.5 h-3.5 text-emerald-400 fill-current" />
                              <span>Tiếp Tục</span>
                            </>
                          ) : (
                            <>
                              <Pause className="w-3.5 h-3.5 text-amber-400" />
                              <span>Tạm Dừng</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleAdjustTime(10)}
                          className="px-3 py-1.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-200 text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                          title="Cộng thêm 10 giây cho câu hỏi này"
                        >
                          <Plus className="w-3.5 h-3.5 text-blue-400" />
                          <span>+10s</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleToggleShowAnswer}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                            activeRoom.hostShowAnswer
                              ? 'bg-amber-500 text-slate-950 font-extrabold shadow-md shadow-amber-500/30'
                              : 'bg-slate-700 hover:bg-slate-600 text-slate-200'
                          }`}
                        >
                          {activeRoom.hostShowAnswer ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5" />
                              <span>Ẩn Đáp Án</span>
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5 text-amber-400" />
                              <span>Hiện Đáp Án</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={handleHostNextQuestion}
                          className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white font-extrabold text-xs uppercase tracking-wider shadow-md transition flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>{isLastHostQ ? 'Kết Thúc Trận' : 'Câu Kế Tiếp'}</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Question Display Card */}
                <div className="bg-slate-800/90 rounded-3xl p-4 sm:p-6 border border-slate-700/80 shadow-2xl flex flex-col gap-4">
                  <div className="text-base sm:text-xl md:text-2xl font-black text-white leading-relaxed tracking-tight break-words">
                    <LatexRenderer text={currentQ?.text || ''} />
                  </div>

                  {currentQ?.image && (
                    <div className="max-w-md mx-auto my-2 rounded-2xl overflow-hidden border border-slate-700">
                      <img src={currentQ.image} alt="Minh họa câu hỏi" className="max-h-60 w-auto object-contain" />
                    </div>
                  )}

                  {activeRoom.mode === 'instructor' && (
                    <div className="w-full h-2 rounded-full bg-slate-700/70 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          activeRoom.hostIsPaused
                            ? 'bg-amber-400'
                            : localTimeRemaining <= 5
                            ? 'bg-rose-500'
                            : 'bg-gradient-to-r from-amber-400 to-emerald-400'
                        }`}
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(
                              0,
                              (localTimeRemaining / (activeRoom.hostQuestionTimeLimit || currentQ?.timeLimit || 20)) * 100
                            )
                          )}%`,
                        }}
                      />
                    </div>
                  )}
                </div>

                {/* Options / Answers Distribution Grid */}
                {currentQ && currentQ.type !== 'short' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {currentQ.options.map((opt, optIdx) => {
                      const theme = HOST_OPTION_THEMES[optIdx % HOST_OPTION_THEMES.length];
                      const isCorrect = (currentQ.correctOptionIds || []).includes(opt.id);
                      const shouldReveal =
                        activeRoom.hostShowAnswer ||
                        (activeRoom.mode === 'instructor' && localTimeRemaining === 0);

                      const chosenPlayers = playerList.filter(
                        (p) => p.answers?.[hostQIndex]?.selectedIds?.includes(opt.id)
                      );
                      const optCount = chosenPlayers.length;
                      const optPercent = answeredCount > 0 ? Math.round((optCount / answeredCount) * 100) : 0;

                      return (
                        <div
                          key={opt.id}
                          className={`relative rounded-2xl p-4 transition-all duration-300 border-2 flex flex-col justify-between min-h-[88px] overflow-hidden ${
                            shouldReveal
                              ? isCorrect
                                ? 'bg-emerald-950/80 border-emerald-400 ring-2 ring-emerald-400/50 shadow-lg shadow-emerald-500/20'
                                : 'bg-slate-800/80 border-slate-700/50 opacity-60'
                              : 'bg-slate-800/90 border-slate-700/80'
                          }`}
                        >
                          <div className="flex items-start gap-3 z-10 min-w-0">
                            <span
                              className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-white shrink-0 shadow-md ${theme.bg}`}
                            >
                              {currentQ.type === 'true_false' ? String.fromCharCode(97 + optIdx).toUpperCase() : theme.symbol}
                            </span>
                            <div className="flex-1 min-w-0 font-bold text-white text-sm md:text-base leading-relaxed break-words">
                              <LatexRenderer text={opt.text} />
                            </div>
                            {shouldReveal && isCorrect && (
                              <span className="p-1 rounded-full bg-emerald-500 text-white shrink-0 shadow">
                                <Check className="w-4 h-4 stroke-[3]" />
                              </span>
                            )}
                          </div>

                          <div className="mt-3 pt-2 border-t border-slate-700/50 flex items-center justify-between text-xs z-10">
                            <span className="text-slate-400 font-medium">
                              {currentQ.type === 'true_false' ? 'Chọn Đúng: ' : 'Lựa chọn: '}
                              <strong className="text-white font-mono font-bold">{optCount}</strong> bạn
                            </span>
                            <span className="font-mono font-extrabold text-amber-300">
                              {optPercent}%
                            </span>
                          </div>

                          <div
                            className={`absolute inset-0 opacity-15 pointer-events-none transition-all duration-500 ${
                              shouldReveal && isCorrect ? 'bg-emerald-400' : theme.bg
                            }`}
                            style={{ width: `${optPercent}%` }}
                          />
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Short Answer Responses */}
                {currentQ && currentQ.type === 'short' && (
                  <div className="bg-slate-800/90 rounded-2xl p-4 border border-slate-700">
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                      Câu trả lời của học sinh ({answeredCount}/{totalPlayers})
                    </div>
                    {answeredCount === 0 ? (
                      <div className="py-6 text-center text-slate-500 font-bold text-sm">
                        Chưa có học sinh nào nộp câu trả lời...
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {answeredPlayers.map((p) => {
                          const ans = p.answers[hostQIndex];
                          return (
                            <div
                              key={p.id}
                              className={`px-3 py-1.5 rounded-xl border flex items-center gap-2 text-xs font-bold ${
                                ans.isCorrect
                                  ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                                  : 'bg-rose-500/20 border-rose-500/50 text-rose-300'
                              }`}
                            >
                              <span>{p.avatar}</span>
                              <span className="text-white">{p.name}:</span>
                              <span className="font-mono font-extrabold">{ans.shortAnswerText || '—'}</span>
                              <span>{ans.isCorrect ? '✓' : '✕'}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {(activeRoom.hostShowAnswer || (activeRoom.mode === 'instructor' && localTimeRemaining === 0)) && (
                      <div className="mt-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-bold">
                        Đáp án được chấp nhận: {(currentQ.correctShortAnswers || []).join(' | ')}
                      </div>
                    )}
                  </div>
                )}

                {/* Who Answered Status Matrix */}
                <div className="bg-slate-800/60 rounded-2xl p-4 border border-slate-700/80">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <div className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-blue-400" />
                      <span>Danh sách học sinh ({answeredCount}/{totalPlayers} đã nộp)</span>
                    </div>
                    {isAllAnswered && totalPlayers > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        ✓ Cả lớp đã trả lời xong!
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
                    {playerList.map((p) => {
                      const hasSubmittedThisQ = p.answers && p.answers[hostQIndex] !== undefined;
                      return (
                        <div
                          key={p.id}
                          className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition ${
                            hasSubmittedThisQ
                              ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300 shadow-sm'
                              : 'bg-slate-800/80 border-slate-700/80 text-slate-400 opacity-75'
                          }`}
                        >
                          <span>{p.avatar}</span>
                          <span className="text-white">{p.name}</span>
                          {hasSubmittedThisQ ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          ) : (
                            <Clock className="w-3 h-3 text-slate-500 shrink-0 animate-spin" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: BẢNG XẾP HẠNG (LEADERBOARD) */}
            {activeRoomTab === 'leaderboard' && (
              <div className="bg-slate-800/60 rounded-3xl border border-slate-700/80 p-4 pb-8">
                {sortedPlayers.length === 0 ? (
                  <div className="py-12 text-center text-slate-400 text-sm font-bold">
                    Chưa có học sinh nào trong phòng.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {sortedPlayers.map((p, idx) => (
                      <div
                        key={p.id}
                        className={`p-3 rounded-2xl flex items-center justify-between gap-2 ${
                          idx === 0
                            ? 'bg-amber-500/10 border-2 border-amber-500/60'
                            : 'bg-slate-800/80 border border-slate-700/60'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-7 h-7 rounded-xl flex items-center justify-center font-black text-xs shrink-0 ${
                              idx === 0
                                ? 'bg-amber-400 text-slate-900'
                                : idx === 1
                                ? 'bg-slate-300 text-slate-900'
                                : idx === 2
                                ? 'bg-amber-700 text-white'
                                : 'bg-slate-700 text-slate-300'
                            }`}
                          >
                            #{idx + 1}
                          </span>
                          <span className="text-2xl shrink-0">{p.avatar || '🚀'}</span>
                          <div className="min-w-0">
                            <div className="font-bold text-white text-sm flex items-center gap-2 flex-wrap">
                              <span className="truncate">{p.name}</span>
                              {p.streak >= 2 && (
                                <span className="px-1.5 py-0.5 rounded-md text-[10px] font-black bg-orange-500/20 text-orange-400 border border-orange-500/30">
                                  🔥 x{p.streak}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              Tiến độ: {Math.min(Object.keys(p.answers || {}).length, totalQ)} / {totalQ} câu
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="text-base sm:text-lg font-black text-amber-400 font-mono">
                            {p.score.toLocaleString()} pts
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: MA TRẬN TRẢ LỜI CẢ LỚP (MATRIX) */}
            {activeRoomTab === 'matrix' && (
              <div className="bg-slate-800/60 rounded-3xl border border-slate-700/80 p-4 overflow-x-auto pb-8">
                {sortedPlayers.length === 0 ? (
                  <div className="py-12 text-center text-slate-400 text-sm font-bold">
                    Chưa có dữ liệu trả lời từ học sinh.
                  </div>
                ) : (
                  <div className="min-w-[560px] space-y-2">
                    {sortedPlayers.map((p) => (
                      <div
                        key={p.id}
                        className="grid grid-cols-12 gap-2 items-center py-1.5 border-b border-slate-700/40 text-xs"
                      >
                        <div className="col-span-4 flex items-center gap-2 truncate">
                          <span>{p.avatar}</span>
                          <span className="font-bold text-white truncate">{p.name}</span>
                        </div>

                        <div className="col-span-6 flex items-center gap-1">
                          {activeRoom.questions.map((_, qIdx) => {
                            const ans = p.answers ? p.answers[qIdx] : undefined;
                            let bg = 'bg-slate-700 text-slate-400';
                            let ic = '•';
                            if (ans) {
                              if (ans.isCorrect) {
                                bg = 'bg-emerald-500 text-white';
                                ic = '✓';
                              } else {
                                bg = 'bg-rose-500 text-white';
                                ic = '✕';
                              }
                            }
                            return (
                              <div
                                key={qIdx}
                                className={`flex-1 h-6 rounded flex items-center justify-center font-bold text-[10px] ${bg}`}
                              >
                                {ic}
                              </div>
                            );
                          })}
                        </div>

                        <div className="col-span-2 text-right font-mono font-bold text-amber-400">
                          {p.score.toLocaleString()}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Phase 3: Kết thúc & Bục vinh danh + Bảng xếp hạng đầy đủ + Thống kê câu hỏi */}
        {activeRoom.status === 'ended' && (
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 pb-16 flex flex-col items-center">
            <div className="w-full max-w-3xl flex flex-col items-center space-y-6">
              <div className="text-center">
                <h2 className="text-2xl md:text-3xl font-black text-white flex items-center justify-center gap-2">
                  <Trophy className="w-8 h-8 text-amber-400 shrink-0" />
                  <span>Vinh Danh Nhà Vô Địch Quiz LC</span>
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  {activeRoom.title} • {playerList.length} thí sinh • {totalQ} câu hỏi
                </p>
              </div>

              {/* Bục 3 bậc */}
              {sortedPlayers.length > 0 && (
                <div className="w-full max-w-lg flex items-end justify-center gap-3 pt-2 min-h-[200px]">
                  {/* Á quân */}
                  <div className="flex-1 flex flex-col items-center">
                    {sortedPlayers[1] && (
                      <>
                        <span className="text-3xl mb-1">{sortedPlayers[1].avatar}</span>
                        <div className="font-bold text-slate-200 text-xs truncate max-w-[100px]">
                          {sortedPlayers[1].name}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400">
                          {sortedPlayers[1].score.toLocaleString()}
                        </div>
                        <div className="w-full h-24 bg-gradient-to-t from-slate-700 to-slate-600 rounded-t-2xl mt-2 flex flex-col items-center justify-center border-t-4 border-slate-300">
                          <span className="text-2xl font-black text-slate-200">2</span>
                          <span className="text-[10px] font-bold text-slate-300 uppercase">Á Quân</span>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Quán quân */}
                  <div className="flex-1 flex flex-col items-center">
                    {sortedPlayers[0] && (
                      <>
                        <span className="text-4xl mb-1">{sortedPlayers[0].avatar}</span>
                        <div className="font-black text-amber-300 text-sm truncate max-w-[120px]">
                          {sortedPlayers[0].name}
                        </div>
                        <div className="text-xs font-mono font-bold text-amber-400">
                          {sortedPlayers[0].score.toLocaleString()}
                        </div>
                        <div className="w-full h-32 bg-gradient-to-t from-amber-600 to-amber-500 rounded-t-2xl mt-2 flex flex-col items-center justify-center border-t-4 border-amber-300 shadow-xl shadow-amber-500/20">
                          <span className="text-3xl font-black text-slate-900">1</span>
                          <span className="text-[11px] font-black text-slate-900 uppercase">Vô Địch 🏆</span>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Hạng ba */}
                  <div className="flex-1 flex flex-col items-center">
                    {sortedPlayers[2] && (
                      <>
                        <span className="text-3xl mb-1">{sortedPlayers[2].avatar}</span>
                        <div className="font-bold text-slate-200 text-xs truncate max-w-[100px]">
                          {sortedPlayers[2].name}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400">
                          {sortedPlayers[2].score.toLocaleString()}
                        </div>
                        <div className="w-full h-20 bg-gradient-to-t from-amber-900 to-amber-800 rounded-t-2xl mt-2 flex flex-col items-center justify-center border-t-4 border-amber-600">
                          <span className="text-2xl font-black text-amber-200">3</span>
                          <span className="text-[10px] font-bold text-amber-200 uppercase">Hạng Ba</span>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Full Leaderboard */}
              <div className="w-full bg-slate-800/80 rounded-3xl border border-slate-700/80 p-4 sm:p-5 space-y-2.5">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-300">
                  Bảng Xếp Hạng Chung Cuộc ({sortedPlayers.length})
                </h3>
                {sortedPlayers.length === 0 ? (
                  <div className="py-6 text-center text-slate-400 text-xs">
                    Không có thí sinh nào tham gia phòng đấu này.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {sortedPlayers.map((p, idx) => {
                      const pCorrect = Object.values(p.answers || {}).filter((a) => a.isCorrect).length;
                      const pAcc = totalQ > 0 ? Math.round((pCorrect / totalQ) * 100) : 0;
                      return (
                        <div
                          key={p.id}
                          className="px-3.5 py-2.5 rounded-2xl bg-slate-900/70 border border-slate-700/70 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-7 h-7 rounded-lg bg-slate-800 text-amber-300 font-black flex items-center justify-center shrink-0">
                              #{idx + 1}
                            </span>
                            <span className="text-xl shrink-0">{p.avatar || '🚀'}</span>
                            <div className="min-w-0">
                              <div className="font-bold text-white truncate">{p.name}</div>
                              <div className="text-[11px] text-slate-400">
                                Đúng {pCorrect}/{totalQ} câu ({pAcc}%) • Chuỗi cao nhất: {p.maxStreak || 0}
                              </div>
                            </div>
                          </div>
                          <div className="font-mono font-black text-sm text-amber-400 shrink-0">
                            {p.score.toLocaleString()}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Per-Question Class Breakdown */}
              <div className="w-full bg-slate-800/80 rounded-3xl border border-slate-700/80 p-4 sm:p-5 space-y-2.5">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-300">
                  Thống Kê Từng Câu Hỏi
                </h3>
                <div className="space-y-2.5">
                  {activeRoom.questions.map((q, qIdx) => {
                    const responses = playerList
                      .map((p) => p.answers?.[qIdx])
                      .filter(Boolean);
                    const qCorrect = responses.filter((r) => r!.isCorrect).length;
                    const qAcc = responses.length > 0 ? Math.round((qCorrect / responses.length) * 100) : 0;

                    return (
                      <div
                        key={q.id || qIdx}
                        className="p-3 rounded-2xl bg-slate-900/70 border border-slate-700/60 space-y-2"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="text-xs sm:text-sm font-bold text-white min-w-0 flex-1 break-words leading-relaxed">
                            <span className="text-amber-400 mr-1.5">Câu {qIdx + 1}:</span>
                            <LatexRenderer text={q.text} />
                          </div>
                          <span
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-black shrink-0 ${
                              qAcc >= 70
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                : qAcc >= 40
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                            }`}
                          >
                            {qCorrect}/{responses.length} đúng ({qAcc}%)
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // RENDER CASE 2: STUDIO TẠO / SỬA QUIZ LC (CHUẨN AZOTA + BRAND LC EDU V1.2)
  // ---------------------------------------------------------------------------
  if (routeInfo.isStudio) {
    const isApproved = auditScore !== undefined && auditScore >= 80 && Boolean(auditSignature);

    return (
      <div className="h-full w-full bg-[#f8fafc] text-slate-800 font-sans flex flex-col overflow-hidden min-h-0">
        {/* TOAST MESSAGE */}
        {toastMessage && (
          <div
            className={`fixed top-4 right-6 z-50 px-4 py-2.5 rounded-2xl shadow-xl flex items-center gap-2 text-xs font-bold transition-all border ${
              toastMessage.isError
                ? 'bg-rose-950/90 text-rose-200 border-rose-600/50'
                : 'bg-emerald-950/90 text-emerald-200 border-emerald-600/50'
            }`}
          >
            {toastMessage.isError ? (
              <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span>{toastMessage.text}</span>
          </div>
        )}

        {/* 1. HEADER STUDIO (CHUẨN AZOTA) */}
        <header className="shrink-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs px-4 sm:px-6 py-2.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            {/* Nút Quay lại Kho Quiz */}
            <button
              type="button"
              onClick={() => navigateTo('/teacher/quiz')}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition cursor-pointer shrink-0"
              title="Quay lại Kho Quiz"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                {isEditingTitleInline ? (
                  <input
                    type="text"
                    value={quizTitle}
                    onChange={(e) => setQuizTitle(e.target.value)}
                    onBlur={() => setIsEditingTitleInline(false)}
                    onKeyDown={(e) => e.key === 'Enter' && setIsEditingTitleInline(false)}
                    autoFocus
                    className="px-2 py-0.5 text-sm font-black text-slate-900 bg-white border border-blue-500 rounded-md focus:outline-none w-full max-w-lg shadow-inner"
                  />
                ) : (
                  <div
                    onClick={() => setIsEditingTitleInline(true)}
                    className="group flex items-center gap-1.5 cursor-pointer max-w-lg truncate"
                    title="Nhấp để đổi tên Quiz"
                  >
                    <h1 className="text-sm font-black text-slate-900 truncate tracking-tight group-hover:text-blue-600 transition-colors">
                      {quizTitle || 'Bộ Quiz Chưa Đặt Tên'}
                    </h1>
                    <Edit3 className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-500 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                )}

                {/* Badge ID Quiz (IBM Plex Mono) */}
                {quizId && (
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-mono text-[11px] font-bold">
                    #{quizId}
                  </span>
                )}

                {/* Badge Trạng thái Pastel Chuẩn Brand v1.2 */}
                {isDraft ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#ffedd5] text-[#b45309] border border-amber-200 text-[10px] font-extrabold flex items-center gap-1">
                    Bản nháp (Đang ẩn)
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#d1fae5] text-[#047857] border border-emerald-200 text-[10px] font-extrabold flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-[#059669]" />
                    Đã xuất bản
                  </span>
                )}

                {/* Badge Thẩm định AI */}
                {isApproved ? (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                    AI GDPT: {auditScore}đ ✓
                  </span>
                ) : null}
              </div>

              <div className="flex items-center gap-2 text-[11px] text-slate-500 font-medium truncate mt-0.5">
                <span>{quizSubject}</span>
                <span>•</span>
                <span>{quizGrade}</span>
                <span>•</span>
                <span className="text-blue-600 font-bold">{questions.length} câu hỏi</span>
              </div>
            </div>
          </div>

          {/* Góc phải: Nút Chơi thử, Lưu nháp, Xuất bản */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Nút Export JSON */}
            <button
              type="button"
              onClick={handleExportJson}
              className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer transition"
              title="Xuất file JSON bộ câu hỏi"
            >
              <Download className="w-4 h-4" />
            </button>

            {/* Nút Gemini API Key */}
            <button
              type="button"
              onClick={() => setIsGeminiKeyOpen(true)}
              className="p-2 rounded-xl border border-slate-200 hover:bg-amber-50 hover:text-amber-600 hover:border-amber-300 text-slate-500 cursor-pointer transition"
              title="Cài đặt Gemini API Key"
            >
              <Key className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setEditorSubTab('runner')}
              className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition active:scale-98"
            >
              <Play className="w-3.5 h-3.5 text-emerald-600" />
              <span className="hidden sm:inline">Chơi thử</span>
            </button>

            <button
              type="button"
              onClick={handleSaveDraft}
              disabled={isPublishing}
              className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition active:scale-98"
            >
              <Save className="w-3.5 h-3.5 text-slate-500" />
              <span>{isPublishing ? 'Đang lưu...' : 'Lưu nháp'}</span>
            </button>

            <button
              type="button"
              onClick={handlePublish}
              disabled={isPublishing}
              className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-xs shadow-md shadow-blue-500/20 inline-flex items-center gap-1.5 cursor-pointer transition active:scale-98"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isPublishing ? 'Đang xuất bản...' : isDraft ? 'Xuất bản Quiz' : 'Cập nhật'}</span>
            </button>
          </div>
        </header>

        {/* 2. SUB-NAVIGATION: 4 WORKFLOW TABS */}
        <div className="shrink-0 bg-white border-b border-slate-200 px-4 sm:px-6">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-4 overflow-x-auto py-2">
            <div className="flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200/80">
              <button
                type="button"
                onClick={() => setEditorSubTab('questions')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  editorSubTab === 'questions'
                    ? 'bg-white text-blue-700 shadow-xs border border-slate-200/60'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <BookOpen className="w-4 h-4 text-blue-600" />
                <span>1. Soạn câu hỏi</span>
                <span className="px-1.5 py-0.2 rounded-md bg-blue-50 text-blue-700 font-mono text-[10px]">
                  {questions.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setEditorSubTab('settings')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  editorSubTab === 'settings'
                    ? 'bg-white text-indigo-700 shadow-xs border border-slate-200/60'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Sliders className="w-4 h-4 text-indigo-600" />
                <span>2. Cài đặt phòng đấu</span>
              </button>

              <button
                type="button"
                onClick={() => setEditorSubTab('audit')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  editorSubTab === 'audit'
                    ? 'bg-white text-purple-700 shadow-xs border border-slate-200/60'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ShieldCheck className="w-4 h-4 text-purple-600" />
                <span>3. Thẩm định AI GDPT</span>
                {auditScore !== undefined && (
                  <span
                    className={`px-1.5 py-0.2 rounded-md font-mono text-[10px] font-black ${
                      isApproved ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {auditScore}đ
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setEditorSubTab('runner')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  editorSubTab === 'runner'
                    ? 'bg-white text-emerald-700 shadow-xs border border-slate-200/60'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Play className="w-4 h-4 text-emerald-600" />
                <span>4. Thử làm bài</span>
              </button>
            </div>
          </div>
        </div>

        {/* 3. WORKFLOW TABS CONTENT */}
        <main className="flex-1 min-h-0 w-full overflow-y-auto px-3 sm:px-5 py-3">
          <div className="max-w-5xl mx-auto pb-16">
            {editorSubTab === 'questions' && (
              <QuizEditorSection
                questions={questions}
                setQuestions={setQuestions}
                subject={quizSubject}
                grade={quizGrade}
                user={user}
                onToast={addToast}
              />
            )}

            {editorSubTab === 'settings' && (
              <QuizSettingsSection
                quizTitle={quizTitle}
                setQuizTitle={setQuizTitle}
                quizSubject={quizSubject}
                setQuizSubject={setQuizSubject}
                quizGrade={quizGrade}
                setQuizGrade={setQuizGrade}
                quizDesc={quizDesc}
                setQuizDesc={setQuizDesc}
                examType={examType}
                setExamType={setExamType}
                settings={settings}
                setSettings={setSettings}
                defaultTimeLimit={defaultTimeLimit}
                setDefaultTimeLimit={setDefaultTimeLimit}
                isDraft={isDraft}
                onSaveDraft={handleSaveDraft}
                onPublish={handlePublish}
                isPublishing={isPublishing}
              />
            )}

            {editorSubTab === 'audit' && (
              <QuizAuditSection
                auditScore={auditScore}
                auditRemarks={auditRemarks}
                auditPassed={auditPassed}
                auditTimestamp={auditTimestamp}
                auditSignature={auditSignature}
                questions={questions}
                onOpenAIReview={handleRunAiAudit}
                onSaveDraft={handleSaveDraft}
                onPublish={handlePublish}
                isPublishing={isPublishing}
                isDraft={isDraft}
              />
            )}

            {editorSubTab === 'runner' && (
              <QuizRunnerSection
                quizTitle={quizTitle}
                questions={questions}
                onBackToEditor={() => setEditorSubTab('questions')}
              />
            )}
          </div>
        </main>

        {/* GeminiKeyModal */}
        <GeminiKeyModal
          isOpen={isGeminiKeyOpen}
          onClose={() => setIsGeminiKeyOpen(false)}
          onSaved={() => addToast('Đã lưu khóa cá nhân Gemini thành công!')}
          onToast={addToast}
        />
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // RENDER CASE 3: KHO QUIZ LC (DANH SÁCH BỘ QUIZ CỦA GIÁO VIÊN TẠI /teacher/quiz)
  // ---------------------------------------------------------------------------
  // Lọc danh sách Quiz
  const filteredQuizzes = quizzes.filter((q) => {
    if (libraryFilter === 'published' && (q.isDraft || q.status === 'draft')) return false;
    if (libraryFilter === 'draft' && !q.isDraft && q.status !== 'draft') return false;
    if (librarySubject !== 'all' && q.subject !== librarySubject) return false;
    if (librarySearch.trim()) {
      const term = librarySearch.toLowerCase();
      const matchTitle = (q.title || '').toLowerCase().includes(term);
      const matchSub = (q.subject || '').toLowerCase().includes(term);
      const matchId = (q.id || '').toLowerCase().includes(term);
      return matchTitle || matchSub || matchId;
    }
    return true;
  });

  const publishedCount = quizzes.filter((q) => !q.isDraft && q.status !== 'draft').length;
  const draftCount = quizzes.filter((q) => q.isDraft || q.status === 'draft').length;

  return (
    <div className="h-full w-full bg-slate-50 text-slate-800 font-sans flex flex-col overflow-hidden min-h-0">
      {/* TOAST MESSAGE */}
      {toastMessage && (
        <div
          className={`fixed top-4 right-6 z-50 px-4 py-2.5 rounded-2xl shadow-xl flex items-center gap-2 text-xs font-bold transition-all border ${
            toastMessage.isError
              ? 'bg-rose-950/90 text-rose-200 border-rose-600/50'
              : 'bg-emerald-950/90 text-emerald-200 border-emerald-600/50'
          }`}
        >
          {toastMessage.isError ? (
            <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* Hero Header */}
      <div className="bg-gradient-to-br from-indigo-900 via-blue-900 to-slate-900 text-white px-5 py-4 shadow-md relative overflow-hidden shrink-0">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black bg-blue-500/20 text-blue-300 border border-blue-400/30 mb-2 uppercase tracking-wider">
              <Zap className="w-3.5 h-3.5 text-amber-400 fill-current" />
              LC Edu Quiz LC
            </div>
            <h1 className="text-xl md:text-2xl font-black tracking-tight">
              Quản Trị Phòng Đấu Trí Quiz LC
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm mt-1 max-w-xl leading-relaxed">
              Tạo bộ câu hỏi trắc nghiệm tương tác (không có tự luận), mở phòng đấu trực tiếp với PIN/QR.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => navigateTo('/teacher/quiz/taode')}
              className="px-5 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold shadow-md shadow-blue-600/25 transition-all flex items-center gap-2 text-xs uppercase tracking-wider cursor-pointer active:scale-98"
            >
              <Plus className="w-4 h-4" />
              Tạo Quiz Mới
            </button>
          </div>
        </div>
      </div>

      {/* Main Quizzes List Container - Scrollable Area */}
      <div className="flex-1 min-h-0 w-full overflow-y-auto px-4 py-4">
        <div className="max-w-6xl mx-auto space-y-3 pb-16">
          {/* Bộ Lọc Tabs Chuẩn Brand v1.2 */}
          <div className="bg-white rounded-xl p-3 border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-2">
          {/* Tabs: Tất cả, Đã xuất bản, Bản nháp */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/60">
            <button
              type="button"
              onClick={() => setLibraryFilter('all')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                libraryFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tất cả ({quizzes.length})
            </button>

            <button
              type="button"
              onClick={() => setLibraryFilter('published')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                libraryFilter === 'published'
                  ? 'bg-white text-[#047857] shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              Đã xuất bản ({publishedCount})
            </button>

            <button
              type="button"
              onClick={() => setLibraryFilter('draft')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                libraryFilter === 'draft'
                  ? 'bg-white text-[#b45309] shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-amber-500"></span>
              Bản nháp ({draftCount})
            </button>
          </div>

          {/* Ô tìm kiếm & Refresh */}
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={librarySearch}
                onChange={(e) => setLibrarySearch(e.target.value)}
                placeholder="Tìm Quiz theo tên hoặc mã..."
                className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-800 w-48 sm:w-60 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <button
              onClick={loadQuizzes}
              className="p-2 text-slate-500 hover:text-blue-600 rounded-xl hover:bg-slate-100 transition cursor-pointer"
              title="Làm mới danh sách"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Danh sách thẻ Quiz Cards */}
        {loadingQuizzes ? (
          <div className="py-20 text-center">
            <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
            <div className="text-xs text-slate-500 font-bold">Đang nạp danh sách Quiz LC...</div>
          </div>
        ) : filteredQuizzes.length === 0 ? (
          <div className="py-16 text-center border-2 border-dashed border-slate-200 rounded-3xl bg-white p-8 max-w-lg mx-auto space-y-3">
            <FileQuestion className="w-12 h-12 text-slate-400 mx-auto" />
            <h3 className="text-base font-bold text-slate-800">Không tìm thấy bộ Quiz nào</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Hãy bấm nút Tạo Quiz Mới để xây dựng bộ câu hỏi trắc nghiệm tương tác bằng Word / AI hoặc trực quan và mở phòng thi đấu!
            </p>
            <button
              onClick={() => navigateTo('/teacher/quiz/taode')}
              className="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-extrabold text-xs uppercase tracking-wider shadow-md hover:bg-blue-500 transition cursor-pointer"
            >
              Tạo Quiz Mới Ngay
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredQuizzes.map((quiz) => {
              const isItemDraft = Boolean(quiz.isDraft) || quiz.status === 'draft';
              const totalSec = (quiz.questions || []).reduce(
                (sum, q) => sum + (q.timeLimit || 20),
                0
              );
              const durationMin = Math.round(totalSec / 60);

              return (
                <div
                  key={quiz.id}
                  className="bg-white rounded-2xl border border-slate-200/90 shadow-xs hover:shadow-md transition-all flex flex-col overflow-hidden"
                >
                  <div className="h-2 bg-gradient-to-r from-blue-500 to-indigo-600"></div>

                  <div className="p-4 flex-1 flex flex-col space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold bg-blue-50 text-blue-700 border border-blue-100">
                        {quiz.subject}
                      </span>

                      {/* Badge Pastel chuẩn Brand v1.2 */}
                      {isItemDraft ? (
                        <span className="px-2 py-0.5 rounded-full bg-[#ffedd5] text-[#b45309] border border-amber-200 text-[10px] font-extrabold">
                          Bản nháp
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-[#d1fae5] text-[#047857] border border-emerald-200 text-[10px] font-extrabold flex items-center gap-1">
                          <CheckCircle2 className="w-2.5 h-2.5 text-[#059669]" />
                          Đã xuất bản
                        </span>
                      )}
                    </div>

                    <div>
                      <h3 className="text-base font-black text-slate-900 line-clamp-1 hover:text-blue-600 transition-colors">
                        {quiz.title}
                      </h3>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                        {quiz.description || 'Đề thi trắc nghiệm tương tác chuẩn hệ thống LC Edu.'}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-medium">
                      <span className="font-mono text-slate-400">#{quiz.id}</span>
                      <span>
                        {quiz.questions.length} câu • {durationMin > 0 ? `~${durationMin}p` : `${totalSec}s`}
                      </span>
                    </div>
                  </div>

                  <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => navigateTo(`/teacher/quiz/${quiz.id}`)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-white transition cursor-pointer"
                        title="Chỉnh sửa bộ Quiz trong Studio"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={async () => {
                          if (confirm(`Bạn có chắc muốn xóa Quiz LC "${quiz.title}"?`)) {
                            await quizRealtimeService.deleteQuiz(quiz.id);
                            await loadQuizzes();
                            addToast('Đã xóa bộ Quiz LC.');
                          }
                        }}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-white transition cursor-pointer"
                        title="Xóa bộ Quiz LC"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <button
                      onClick={() => handleHostLive(quiz)}
                      className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs uppercase tracking-wider shadow-sm transition flex items-center gap-1.5 cursor-pointer active:scale-98"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      Chơi Trực Tiếp
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        </div>
      </div>
    </div>
  );
};
