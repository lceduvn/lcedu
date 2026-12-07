import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Trophy,
  Flame,
  Clock,
  CheckCircle2,
  XCircle,
  Volume2,
  VolumeX,
  ArrowRight,
  RefreshCw,
  Check,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  Zap,
  Send,
  Pause,
  LogOut,
  Users,
} from 'lucide-react';
import type { QuizRoom, QuizQuestion, QuizOption } from './types';
import { quizRealtimeService } from './quizRealtimeService';
import { quizSoundService } from './quizSoundService';
import { launchConfetti } from './confettiService';
import { listenToAdminAuth } from '../../services/firebaseService';
import { LatexRenderer } from '../LatexRenderer';

const AVATAR_OPTIONS = ['🚀', '🦁', '⚡', '🦊', '🦄', '🐼', '🎯', '👑', '🦉', '🐯', '🐉', '🌟'];
const STUDENT_SESSION_KEY = 'quiz_lc_student_session';

const QUIZ_LC_COLORS = [
  { bg: 'bg-rose-600 hover:bg-rose-500', border: 'border-rose-400', symbol: '▲', label: 'Tam giác' },
  { bg: 'bg-blue-600 hover:bg-blue-500', border: 'border-blue-400', symbol: '◆', label: 'Hình thoi' },
  { bg: 'bg-amber-500 hover:bg-amber-400', border: 'border-amber-300', symbol: '●', label: 'Hình tròn' },
  { bg: 'bg-emerald-600 hover:bg-emerald-500', border: 'border-emerald-400', symbol: '■', label: 'Hình vuông' },
];

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function deterministicShuffle<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  let seed = hashSeed(seedStr);
  for (let i = arr.length - 1; i > 0; i--) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function saveStudentSession(session: { pin: string; playerId: string; name: string; avatar: string } | null) {
  try {
    if (!session) {
      sessionStorage.removeItem(STUDENT_SESSION_KEY);
    } else {
      sessionStorage.setItem(STUDENT_SESSION_KEY, JSON.stringify(session));
    }
  } catch (_) {}
}

function loadStudentSession(): { pin: string; playerId: string; name: string; avatar: string } | null {
  try {
    const raw = sessionStorage.getItem(STUDENT_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.pin && parsed?.playerId) return parsed;
  } catch (_) {}
  return null;
}

export const StudentQuizApp: React.FC = () => {
  // Auth state
  const [user, setUser] = useState<any>(null);

  // Join Form State (Học sinh không có phần chọn chế độ)
  const [pinInput, setPinInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState('🚀');
  const [joinError, setJoinError] = useState('');
  const [isJoining, setIsJoining] = useState(false);

  // Active Session State
  const [activeRoom, setActiveRoom] = useState<QuizRoom | null>(null);
  const [myPlayerId, setMyPlayerId] = useState<string>('');
  const [soundMuted, setSoundMuted] = useState(quizSoundService.isMuted());

  // In-Game State (stepIndex = index trong thứ tự chơi của học sinh)
  const [stepIndex, setStepIndex] = useState(0);
  const [timeRemaining, setTimeRemaining] = useState(20);
  const [selectedOptionIds, setSelectedOptionIds] = useState<string[]>([]);
  const [tfChoices, setTfChoices] = useState<Record<string, boolean>>({});
  const [shortAnswerInput, setShortAnswerInput] = useState('');
  const [hasAnswered, setHasAnswered] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [lastAnswerResult, setLastAnswerResult] = useState<{
    isCorrect: boolean;
    pointsEarned: number;
    streak: number;
    totalScore: number;
    timedOut?: boolean;
    hostRevealed?: boolean;
  } | null>(null);

  // Shared 3..2..1 countdown derived from hostQuestionStartedAt
  const [startCountdown, setStartCountdown] = useState<number | null>(null);

  // Summary Review State
  const [expandedQuestions, setExpandedQuestions] = useState<Record<number, boolean>>({});

  // Refs
  const confettiCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const classicEndsAtRef = useRef<number>(0);
  const classicStepRef = useRef<number>(-1);
  const activeRoomRef = useRef<QuizRoom | null>(null);
  activeRoomRef.current = activeRoom;
  const myPlayerIdRef = useRef<string>('');
  myPlayerIdRef.current = myPlayerId;
  const hasAnsweredRef = useRef<boolean>(false);
  hasAnsweredRef.current = hasAnswered;
  const lastCountdownBeepRef = useRef<number | null>(null);
  const lastTickBeepRef = useRef<number | null>(null);
  const hasCelebratedRef = useRef<boolean>(false);
  const hasJoinedSeenPlayerRef = useRef<boolean>(false);
  const nameInputRef = useRef<string>('');
  nameInputRef.current = nameInput;

  // Derived Question Order (Classic supports shuffleQuestions; Instructor follows hostCurrentQuestionIndex)
  const questionOrder = useMemo<number[]>(() => {
    const total = activeRoom?.questions?.length || 0;
    if (!total) return [];
    const indices = Array.from({ length: total }, (_, i) => i);
    if (
      activeRoom?.mode === 'classic' &&
      activeRoom?.settings?.shuffleQuestions &&
      myPlayerId
    ) {
      return deterministicShuffle(indices, `${myPlayerId}_${activeRoom.pin}_q`);
    }
    return indices;
  }, [activeRoom?.pin, activeRoom?.mode, activeRoom?.settings?.shuffleQuestions, activeRoom?.questions?.length, myPlayerId]);

  const actualQuestionIndex =
    activeRoom?.mode === 'instructor'
      ? Math.min(
          Math.max(0, activeRoom.hostCurrentQuestionIndex ?? 0),
          Math.max(0, (activeRoom.questions?.length || 1) - 1)
        )
      : questionOrder[stepIndex] ?? stepIndex;

  const currentQuestion: QuizQuestion | null =
    activeRoom?.questions && actualQuestionIndex < activeRoom.questions.length
      ? activeRoom.questions[actualQuestionIndex]
      : null;

  const displayedOptions: QuizOption[] = useMemo(() => {
    if (!currentQuestion?.options) return [];
    if (
      activeRoom?.settings?.shuffleOptions &&
      currentQuestion.type !== 'true_false' &&
      myPlayerId
    ) {
      return deterministicShuffle(
        currentQuestion.options,
        `${myPlayerId}_${currentQuestion.id || actualQuestionIndex}_opts`
      );
    }
    return currentQuestion.options;
  }, [
    currentQuestion,
    activeRoom?.settings?.shuffleOptions,
    myPlayerId,
    actualQuestionIndex,
  ]);

  const currentQIndexRef = useRef(actualQuestionIndex);
  currentQIndexRef.current = actualQuestionIndex;

  // 1. Parse URL Parameters on mount (?pin=...), restore session if reloading, & Listen to Auth
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const pinParam = (searchParams.get('pin') || '').trim();
    if (pinParam) {
      setPinInput(pinParam);
    }

    const saved = loadStudentSession();
    if (saved && (!pinParam || pinParam === saved.pin)) {
      quizRealtimeService.getRoom(saved.pin).then((room) => {
        if (room && room.players && room.players[saved.playerId]) {
          hasJoinedSeenPlayerRef.current = true;
          setMyPlayerId(saved.playerId);
          setPinInput(saved.pin);
          setNameInput(saved.name);
          setSelectedAvatar(saved.avatar || '🚀');
          setActiveRoom(room);

          if (room.mode === 'classic') {
            const answeredSet = new Set(Object.keys(room.players[saved.playerId].answers || {}).map(Number));
            setStepIndex(Math.min(answeredSet.size, Math.max(0, room.questions.length)));
          } else if (room.mode === 'instructor') {
            const hostIdx = room.hostCurrentQuestionIndex ?? 0;
            const existingAns = room.players[saved.playerId].answers?.[hostIdx];
            if (existingAns) {
              setHasAnswered(true);
              setSelectedOptionIds(existingAns.selectedIds || []);
              setShortAnswerInput(existingAns.shortAnswerText || '');
              setLastAnswerResult({
                isCorrect: existingAns.isCorrect,
                pointsEarned: existingAns.pointsEarned,
                streak: room.players[saved.playerId].streak || 0,
                totalScore: room.players[saved.playerId].score || 0,
              });
              setShowFeedback(true);
            }
          }
        } else if (room && room.status === 'ended') {
          saveStudentSession(null);
        }
      });
    }

    let unsubAuth: (() => void) | null = null;
    listenToAdminAuth((authedUser) => {
      if (authedUser) {
        setUser(authedUser);
        const displayName = authedUser.displayName || authedUser.fullname || authedUser.lcid || '';
        if (displayName && !nameInputRef.current) {
          setNameInput(displayName);
        }
      }
    }).then((u) => {
      unsubAuth = u;
    });

    return () => {
      if (unsubAuth) unsubAuth();
    };
  }, []);

  // Sync sound setting from room if host disabled sound
  useEffect(() => {
    if (activeRoom?.settings && activeRoom.settings.soundEnabled === false) {
      quizSoundService.setMuted(true);
      setSoundMuted(true);
    }
  }, [activeRoom?.settings?.soundEnabled]);

  // 2. Subscribe to Room Realtime once PIN is active
  useEffect(() => {
    if (!activeRoom?.pin) return;

    const unsub = quizRealtimeService.subscribeToRoom(activeRoom.pin, (updated) => {
      if (!updated) {
        saveStudentSession(null);
        setJoinError('Phòng thi đấu không còn tồn tại hoặc đã bị hủy.');
        setActiveRoom(null);
        return;
      }

      const pid = myPlayerIdRef.current;
      if (pid && updated.players) {
        if (updated.players[pid]) {
          hasJoinedSeenPlayerRef.current = true;
        } else if (hasJoinedSeenPlayerRef.current) {
          // Bị giáo viên mời khỏi phòng
          saveStudentSession(null);
          setJoinError('Bạn đã được mời rời khỏi phòng thi đấu.');
          setActiveRoom(null);
          return;
        }
      }

      const prevRoom = activeRoomRef.current;

      // Instructor mode: chuyển sang câu hỏi mới
      if (
        updated.mode === 'instructor' &&
        updated.status === 'playing' &&
        updated.hostCurrentQuestionIndex !== undefined &&
        prevRoom?.hostCurrentQuestionIndex !== updated.hostCurrentQuestionIndex
      ) {
        const nextIdx = updated.hostCurrentQuestionIndex;
        const existingAns = pid ? updated.players?.[pid]?.answers?.[nextIdx] : undefined;
        if (existingAns) {
          setHasAnswered(true);
          setSelectedOptionIds(existingAns.selectedIds || []);
          setShortAnswerInput(existingAns.shortAnswerText || '');
          setShowFeedback(true);
        } else {
          setHasAnswered(false);
          setShowFeedback(false);
          setSelectedOptionIds([]);
          setTfChoices({});
          setShortAnswerInput('');
          setLastAnswerResult(null);
        }
        lastTickBeepRef.current = null;
      }

      setActiveRoom(updated);
    });

    return () => {
      unsub();
    };
  }, [activeRoom?.pin]);

  // 2.5. Handle hostShowAnswer in instructor mode cleanly (avoids stale closures)
  useEffect(() => {
    if (
      activeRoom?.mode === 'instructor' &&
      activeRoom.status === 'playing' &&
      activeRoom.hostShowAnswer
    ) {
      if (!hasAnsweredRef.current) {
        setHasAnswered(true);
        setLastAnswerResult({
          isCorrect: false,
          pointsEarned: 0,
          streak: activeRoom.players?.[myPlayerId]?.streak || 0,
          totalScore: activeRoom.players?.[myPlayerId]?.score || 0,
          hostRevealed: true,
        });
      }
      setShowFeedback(true);
    }
  }, [
    activeRoom?.mode,
    activeRoom?.status,
    activeRoom?.hostShowAnswer,
    activeRoom?.hostCurrentQuestionIndex,
    myPlayerId,
  ]);

  const myPlayer = activeRoom?.players ? activeRoom.players[myPlayerId] : null;
  const isFinished = Boolean(
    activeRoom &&
      activeRoom.mode === 'classic' &&
      !showFeedback &&
      (myPlayer?.isFinished ||
        (activeRoom.questions.length > 0 && stepIndex >= activeRoom.questions.length))
  );

  // Tính trực tiếp khi render để tránh lóe 1 frame câu 1 trước khi useEffect chạy đếm ngược 3-2-1
  const syncPreStartCountdown = (() => {
    if (!activeRoom || activeRoom.status !== 'playing' || isFinished) return null;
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
  const effectiveCountdown = startCountdown ?? syncPreStartCountdown;

  useEffect(() => {
    if ((isFinished || activeRoom?.status === 'ended') && !hasCelebratedRef.current) {
      hasCelebratedRef.current = true;
      quizSoundService.playVictory();
      setTimeout(() => {
        if (confettiCanvasRef.current) {
          launchConfetti(confettiCanvasRef.current, 5000);
        }
      }, 150);
    } else if (activeRoom?.status === 'waiting') {
      hasCelebratedRef.current = false;
    }
  }, [isFinished, activeRoom?.status]);

  // Time Out Handler
  const handleTimeOut = useCallback(async () => {
    const room = activeRoomRef.current;
    const pid = myPlayerIdRef.current;
    const qIdx = currentQIndexRef.current;
    if (hasAnsweredRef.current || !room || !pid) return;
    const q = room.questions?.[qIdx];
    if (!q) return;

    setHasAnswered(true);
    quizSoundService.playWrong();

    const timeSpent =
      (room.mode === 'instructor' ? room.hostQuestionTimeLimit : undefined) ||
      q.timeLimit ||
      20;

    const result = await quizRealtimeService.submitAnswer(
      room.pin,
      pid,
      qIdx,
      [],
      undefined,
      timeSpent,
      room
    );

    setLastAnswerResult({ ...result, timedOut: true });
    setShowFeedback(true);
  }, []);

  // 3. Synchronized 3-2-1 Countdown + Question Timer (200ms server-aligned ticker)
  useEffect(() => {
    if (!activeRoom || activeRoom.status !== 'playing' || isFinished) {
      setStartCountdown(null);
      return;
    }

    const syncTick = () => {
      const serverNow = quizRealtimeService.getServerNow();

      // Phase A: Shared 3-2-1 pre-start countdown (when serverNow < hostQuestionStartedAt on Q0)
      if (activeRoom.hostIsPaused && activeRoom.hostPausedCountdownMs && activeRoom.hostPausedCountdownMs > 0) {
        const cdSec = Math.max(1, Math.min(3, Math.ceil(activeRoom.hostPausedCountdownMs / 1000)));
        setStartCountdown(cdSec);
        return;
      }

      if (
        (activeRoom.hostCurrentQuestionIndex ?? 0) === 0 &&
        activeRoom.hostQuestionStartedAt &&
        serverNow < activeRoom.hostQuestionStartedAt
      ) {
        const cdMs = activeRoom.hostQuestionStartedAt - serverNow;
        const cdSec = Math.max(1, Math.min(3, Math.ceil(cdMs / 1000)));
        setStartCountdown(cdSec);
        if (lastCountdownBeepRef.current !== cdSec) {
          lastCountdownBeepRef.current = cdSec;
          quizSoundService.playCountDown(cdSec);
        }
        return;
      }

      // Transition from countdown -> Q1
      if (lastCountdownBeepRef.current !== null && lastCountdownBeepRef.current !== 0) {
        lastCountdownBeepRef.current = 0;
        quizSoundService.playCountDown(0);
      }
      setStartCountdown(null);

      if (!currentQuestion || hasAnsweredRef.current || showFeedback) return;

      // Phase B: Question countdown timer
      if (activeRoom.mode === 'instructor') {
        const limitSec = activeRoom.hostQuestionTimeLimit || currentQuestion.timeLimit || 20;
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
        setTimeRemaining(remSec);

        if (!activeRoom.hostIsPaused && remSec <= 5 && remSec > 0 && lastTickBeepRef.current !== remSec) {
          lastTickBeepRef.current = remSec;
          quizSoundService.playTick();
        }
        if (!activeRoom.hostIsPaused && remMs <= 0) {
          handleTimeOut();
        }
      } else {
        // Classic self-paced mode
        const limitSec = currentQuestion.timeLimit || 20;
        if (classicStepRef.current !== stepIndex) {
          classicStepRef.current = stepIndex;
          classicEndsAtRef.current = Date.now() + limitSec * 1000;
          lastTickBeepRef.current = null;
        }
        const remMs = Math.max(0, classicEndsAtRef.current - Date.now());
        const remSec = Math.ceil(remMs / 1000);
        setTimeRemaining(remSec);

        if (remSec <= 5 && remSec > 0 && lastTickBeepRef.current !== remSec) {
          lastTickBeepRef.current = remSec;
          quizSoundService.playTick();
        }
        if (remMs <= 0) {
          handleTimeOut();
        }
      }
    };

    syncTick();
    const interval = setInterval(syncTick, 200);
    return () => clearInterval(interval);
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
    stepIndex,
    currentQuestion?.id,
    isFinished,
    showFeedback,
    handleTimeOut,
  ]);

  // Join Room Handler
  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPin = pinInput.trim().replace(/\s+/g, '');
    const cleanName = nameInput.trim();

    if (!cleanPin || cleanPin.length < 5) {
      setJoinError('Vui lòng nhập đúng mã PIN phòng (6 chữ số).');
      return;
    }
    if (!cleanName) {
      setJoinError('Vui lòng nhập tên hoặc biệt danh của bạn.');
      return;
    }

    setIsJoining(true);
    setJoinError('');

    try {
      const roomCheck = await quizRealtimeService.checkRoomExists(cleanPin);
      if (!roomCheck.exists || !roomCheck.room) {
        setJoinError('Mã PIN không hợp lệ hoặc phòng không tồn tại. Hãy kiểm tra lại!');
        setIsJoining(false);
        return;
      }
      if (roomCheck.status === 'ended') {
        setJoinError('Phòng thi đấu này đã kết thúc rồi. Hãy hỏi thầy cô mã phòng mới!');
        setIsJoining(false);
        return;
      }
      if (roomCheck.allowGuest === false && !user) {
        setJoinError('Phòng này yêu cầu đăng nhập. Vui lòng đăng nhập trước khi tham gia!');
        setIsJoining(false);
        return;
      }

      const generatedPlayerId = `p_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      hasJoinedSeenPlayerRef.current = false;
      hasCelebratedRef.current = false;
      lastCountdownBeepRef.current = null;
      lastTickBeepRef.current = null;
      classicStepRef.current = -1;

      setMyPlayerId(generatedPlayerId);
      setStepIndex(0);
      setHasAnswered(false);
      setShowFeedback(false);
      setSelectedOptionIds([]);
      setTfChoices({});
      setShortAnswerInput('');
      setLastAnswerResult(null);

      const playerInfo = {
        id: generatedPlayerId,
        name: cleanName,
        lcid: user?.lcid || user?.ndid,
        codeId: user?.codeId,
        avatar: selectedAvatar,
      };

      const player = await quizRealtimeService.joinRoom(cleanPin, playerInfo);
      hasJoinedSeenPlayerRef.current = true;
      saveStudentSession({
        pin: cleanPin,
        playerId: generatedPlayerId,
        name: cleanName,
        avatar: selectedAvatar,
      });

      const realRoom = (await quizRealtimeService.getRoom(cleanPin)) || roomCheck.room;
      setActiveRoom({
        ...realRoom,
        players: { ...(realRoom.players || {}), [player.id]: player },
      });
    } catch (err: any) {
      console.error(err);
      setJoinError('Không thể tham gia phòng thi. Hãy kiểm tra lại mã PIN!');
    } finally {
      setIsJoining(false);
    }
  };

  // Submit selected options (works for single, multiple, true_false)
  const submitOptionAnswer = async (chosenIds: string[]) => {
    if (hasAnswered || showFeedback || !currentQuestion || !activeRoom) return;
    if (activeRoom.mode === 'instructor' && activeRoom.hostIsPaused) return;

    setHasAnswered(true);
    setSelectedOptionIds(chosenIds);

    const limitSec =
      (activeRoom.mode === 'instructor' ? activeRoom.hostQuestionTimeLimit : undefined) ||
      currentQuestion.timeLimit ||
      20;
    const timeSpent = Math.max(1, limitSec - timeRemaining);

    const result = await quizRealtimeService.submitAnswer(
      activeRoom.pin,
      myPlayerId,
      actualQuestionIndex,
      chosenIds,
      undefined,
      timeSpent,
      activeRoom
    );

    setLastAnswerResult(result);
    if (result.isCorrect) {
      if (result.streak >= 2) {
        quizSoundService.playStreak();
      } else {
        quizSoundService.playCorrect();
      }
    } else {
      quizSoundService.playWrong();
    }

    setShowFeedback(true);
  };

  // Handle Option Click
  const handleSelectOption = async (optionId: string) => {
    if (hasAnswered || showFeedback || !currentQuestion || !activeRoom) return;
    if (activeRoom.mode === 'instructor' && activeRoom.hostIsPaused) return;

    if (currentQuestion.type === 'multiple') {
      setSelectedOptionIds((prev) =>
        prev.includes(optionId) ? prev.filter((id) => id !== optionId) : [...prev, optionId]
      );
      return;
    }

    await submitOptionAnswer([optionId]);
  };

  // Handle True/False 4-statement submission
  const handleSubmitTrueFalse = async () => {
    if (!currentQuestion || hasAnswered || showFeedback || !activeRoom) return;
    if (activeRoom.mode === 'instructor' && activeRoom.hostIsPaused) return;
    const chosenTrueIds = currentQuestion.options
      .filter((opt) => tfChoices[opt.id] === true)
      .map((opt) => opt.id);
    await submitOptionAnswer(chosenTrueIds);
  };

  // Submit Short Answer
  const handleSelectShortAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (hasAnswered || showFeedback || !currentQuestion || !activeRoom) return;
    if (activeRoom.mode === 'instructor' && activeRoom.hostIsPaused) return;

    setHasAnswered(true);
    const limitSec =
      (activeRoom.mode === 'instructor' ? activeRoom.hostQuestionTimeLimit : undefined) ||
      currentQuestion.timeLimit ||
      20;
    const timeSpent = Math.max(1, limitSec - timeRemaining);

    const result = await quizRealtimeService.submitAnswer(
      activeRoom.pin,
      myPlayerId,
      actualQuestionIndex,
      [],
      shortAnswerInput,
      timeSpent,
      activeRoom
    );

    setLastAnswerResult(result);
    if (result.isCorrect) {
      if (result.streak >= 2) {
        quizSoundService.playStreak();
      } else {
        quizSoundService.playCorrect();
      }
    } else {
      quizSoundService.playWrong();
    }

    setShowFeedback(true);
  };

  // Move to Next Question (Classic mode)
  const handleNextQuestion = () => {
    setShowFeedback(false);
    setHasAnswered(false);
    setSelectedOptionIds([]);
    setTfChoices({});
    setShortAnswerInput('');
    setLastAnswerResult(null);
    lastTickBeepRef.current = null;

    if (activeRoom?.mode === 'classic') {
      setStepIndex((prev) => prev + 1);
    }
  };

  const handleToggleSound = () => {
    const isMuted = quizSoundService.toggleMute();
    setSoundMuted(isMuted);
  };

  const handleLeaveRoom = () => {
    saveStudentSession(null);
    hasJoinedSeenPlayerRef.current = false;
    setActiveRoom(null);
    setMyPlayerId('');
    setStepIndex(0);
    setHasAnswered(false);
    setShowFeedback(false);
  };

  const allPlayersSorted = Object.values(activeRoom?.players || {}).sort((a, b) => b.score - a.score);
  const myRank = Math.max(1, allPlayersSorted.findIndex((p) => p.id === myPlayerId) + 1);

  // -------------------------------------------------------------
  // SCREEN 1: FORM THAM GIA
  // -------------------------------------------------------------
  if (!activeRoom) {
    return (
      <div className="h-full min-h-0 flex-1 overflow-y-auto bg-transparent text-slate-800 flex flex-col items-center p-3 sm:p-4 font-sans select-none">
        <div className="w-full max-w-sm sm:max-w-md bg-white border border-slate-200 rounded-3xl p-5 sm:p-7 shadow-xl relative overflow-hidden my-auto shrink-0">
          <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-amber-400 via-rose-500 to-purple-500"></div>

          <div className="text-center mb-4 sm:mb-5">
            <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-700 border border-amber-300 uppercase tracking-wider mb-1.5">
              <Zap className="w-3 h-3 text-amber-500 fill-current" />
              Quiz LC Player
            </div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900">
              Tham Gia Đấu Trí Quiz LC
            </h1>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Nhập mã PIN do thầy cô cung cấp để vào phòng thi đấu
            </p>
          </div>

          {joinError && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-700 text-xs font-bold mb-3 flex items-center gap-2">
              <XCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{joinError}</span>
            </div>
          )}

          <form onSubmit={handleJoinRoom} className="space-y-3.5">
            <div>
              <label className="block text-[11px] font-extrabold text-slate-600 uppercase tracking-wider mb-1">
                Mã PIN Trò Chơi
              </label>
              <input
                type="text"
                maxLength={8}
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value.toUpperCase())}
                placeholder="Ví dụ: 849201"
                className="w-full text-center text-2xl sm:text-3xl font-black tracking-widest px-4 py-2.5 sm:py-3 rounded-2xl bg-slate-50 border-2 border-slate-200 focus:border-amber-400 focus:ring-4 focus:ring-amber-400/20 text-amber-600 placeholder:text-slate-300 focus:outline-none uppercase transition"
              />
            </div>

            <div>
              <label className="block text-[11px] font-extrabold text-slate-600 uppercase tracking-wider mb-1">
                Tên Của Bạn / Biệt Danh
              </label>
              <input
                type="text"
                maxLength={30}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Nhập tên của bạn..."
                className="w-full text-xs sm:text-sm font-bold px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:border-blue-400 text-slate-800 placeholder:text-slate-300 focus:outline-none transition"
              />
              {user?.lcid && (
                <div className="text-[10px] text-blue-600 mt-1 font-semibold">
                  Tài khoản: {user.lcid}
                </div>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-extrabold text-slate-600 uppercase tracking-wider mb-1.5">
                Chọn Biểu Tượng May Mắn
              </label>
              <div className="grid grid-cols-6 gap-1.5">
                {AVATAR_OPTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => setSelectedAvatar(emoji)}
                    className={`h-10 rounded-xl text-lg flex items-center justify-center transition cursor-pointer ${
                      selectedAvatar === emoji
                        ? 'bg-amber-100 border-2 border-amber-400 scale-105 shadow-sm'
                        : 'bg-slate-50 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={isJoining}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-amber-500 hover:from-amber-300 hover:to-orange-400 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-amber-500/25 transition-all transform active:scale-95 disabled:opacity-50 flex items-center justify-center gap-1.5 mt-1 cursor-pointer"
            >
              {isJoining ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Đang kiểm tra &amp; kết nối...
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4 fill-current" />
                  Vào Phòng Chờ
                </>
              )}
            </button>
          </form>

          <div className="mt-4 pt-3 border-t border-slate-200 text-center">
            <a
              href="/teacher/quiz"
              className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-amber-600 font-bold transition"
            >
              <span>Bạn là giáo viên?</span>
              <span className="text-amber-500 underline">Tạo &amp; Quản lý phòng tại Cổng Giáo Viên</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // SCREEN 2: PHÒNG CHỜ
  // -------------------------------------------------------------
  if (activeRoom.status === 'waiting') {
    const classmates = Object.values(activeRoom.players || {});

    return (
      <div className="h-full min-h-0 flex-1 overflow-y-auto bg-slate-900 text-white flex flex-col font-sans select-none justify-between p-3 sm:p-4 gap-4">
        <div className="px-3 sm:px-4 py-2 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-bold text-slate-400">PIN:</span>
            <span className="font-mono font-black text-amber-400 text-sm tracking-wider">{activeRoom.pin}</span>
            <span className="hidden sm:inline text-xs text-slate-400 truncate max-w-xs">
              • {activeRoom.title}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleSound}
              aria-label={soundMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            >
              {soundMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
            </button>
            <button
              type="button"
              onClick={handleLeaveRoom}
              aria-label="Rời phòng chờ"
              className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Thoát</span>
            </button>
          </div>
        </div>

        <div className="flex-1 flex flex-col items-center justify-center text-center p-2 sm:p-4 my-auto">
          <div className="relative mb-3">
            <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-4xl shadow-xl shadow-amber-500/25 animate-bounce">
              {selectedAvatar}
            </div>
            <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-emerald-500 border-2 border-slate-900 flex items-center justify-center text-white">
              <Check className="w-3.5 h-3.5 stroke-[3]" />
            </div>
          </div>

          <h2 className="text-xl font-black text-white">{myPlayer?.name || nameInput}</h2>
          <div className="text-[11px] text-amber-400 font-extrabold uppercase tracking-widest mt-0.5">
            Đã sẵn sàng thi đấu!
          </div>

          <div className="mt-4 p-3 rounded-2xl bg-slate-800/80 border border-slate-700 max-w-xs w-full">
            <div className="text-xs font-semibold text-slate-300 flex items-center justify-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping shrink-0"></span>
              <span>Đang đợi thầy cô bắt đầu trận đấu...</span>
            </div>
          </div>
        </div>

        <div className="bg-slate-800/60 rounded-2xl p-3 border border-slate-700/80 shrink-0 max-w-md w-full mx-auto">
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 text-center">
            Bạn cùng phòng ({classmates.length})
          </div>
          <div className="flex flex-wrap items-center justify-center gap-1.5 max-h-28 overflow-y-auto">
            {classmates.map((p) => (
              <div
                key={p.id}
                className="px-2.5 py-1 rounded-full bg-slate-800 border border-slate-700 text-[11px] font-bold text-slate-200 flex items-center gap-1"
              >
                <span>{p.avatar}</span>
                <span>{p.name}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // SCREEN 3: ĐẾM NGƯỢC ĐỒNG BỘ 3.. 2.. 1..
  // -------------------------------------------------------------
  if (effectiveCountdown !== null && activeRoom.status === 'playing') {
    return (
      <div className="h-full min-h-0 flex-1 overflow-y-auto bg-slate-950 text-white flex flex-col items-center justify-center p-4 font-sans">
        <div className="text-center my-auto">
          <div className="text-8xl md:text-9xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-rose-500 to-purple-500 drop-shadow-2xl animate-pulse">
            {effectiveCountdown}
          </div>
          <div className="text-xs sm:text-sm font-bold text-slate-300 uppercase tracking-widest mt-4">
            {activeRoom.hostIsPaused
              ? '⏸ Giáo viên đang tạm dừng...'
              : 'Chuẩn bị tinh thần và bứt phá tốc độ!'}
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // SCREEN 4: MÀN HÌNH TỔNG KẾT CHUNG CUỘC (CUỘN MƯỢT MỌI MÀN HÌNH)
  // -------------------------------------------------------------
  if (isFinished || activeRoom.status === 'ended') {
    const correctCount = Object.values(myPlayer?.answers || {}).filter((a) => a.isCorrect).length;
    const accuracy =
      activeRoom.questions.length > 0
        ? Math.round((correctCount / activeRoom.questions.length) * 100)
        : 0;
    const showDetailedAnswers =
      activeRoom.status === 'ended' || activeRoom.settings?.showAnswersAfterQuestion !== false;

    return (
      <div className="h-full min-h-0 flex-1 w-full overflow-y-auto bg-slate-900 text-white flex flex-col font-sans select-none pb-12">
        <canvas
          ref={confettiCanvasRef}
          className="pointer-events-none fixed inset-0 z-50 w-full h-full"
        />

        <div className="max-w-2xl w-full mx-auto p-3 sm:p-5 flex flex-col items-center">
          <div className="w-full text-center mt-2 mb-3">
            <div className="w-16 h-16 rounded-3xl bg-amber-400/20 border-2 border-amber-400/60 flex items-center justify-center text-3xl mx-auto mb-2 shadow-lg">
              {myRank === 1 ? '👑' : myRank <= 3 ? '🏆' : '⭐'}
            </div>
            <h1 className="text-xl md:text-2xl font-black text-white">
              {myRank === 1
                ? 'Tuyệt Đỉnh! Bạn Đạt Hạng 1!'
                : myRank <= 3
                ? `Xuất Sắc! Bạn Về Đích Hạng #${myRank}!`
                : `Chúc Mừng Bạn Hoàn Thành Hạng #${myRank}!`}
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Phòng thi đấu Quiz LC: {activeRoom.title}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 w-full my-3">
            <div className="p-3 rounded-2xl bg-slate-800 border border-slate-700 text-center">
              <div className="text-[10px] font-bold text-slate-400 uppercase">Thứ hạng</div>
              <div className="text-xl font-black text-amber-400 mt-0.5">#{myRank}</div>
            </div>
            <div className="p-3 rounded-2xl bg-slate-800 border border-slate-700 text-center">
              <div className="text-[10px] font-bold text-slate-400 uppercase">Tổng điểm</div>
              <div className="text-xl font-black text-white mt-0.5 font-mono">
                {(myPlayer?.score || 0).toLocaleString()}
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-slate-800 border border-slate-700 text-center">
              <div className="text-[10px] font-bold text-slate-400 uppercase">Chính xác</div>
              <div className="text-xl font-black text-emerald-400 mt-0.5 font-mono">{accuracy}%</div>
            </div>
          </div>

          {/* Class Leaderboard */}
          {allPlayersSorted.length > 0 && (
            <div className="w-full bg-slate-800/80 rounded-3xl border border-slate-700 p-4 mt-2">
              <h3 className="text-xs font-black uppercase text-slate-300 mb-2.5 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-amber-400" />
                <span>Bảng Xếp Hạng ({allPlayersSorted.length} thí sinh)</span>
              </h3>
              <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                {allPlayersSorted.map((p, idx) => (
                  <div
                    key={p.id}
                    className={`px-3 py-2 rounded-xl flex items-center justify-between text-xs ${
                      p.id === myPlayerId
                        ? 'bg-amber-500/20 border border-amber-400/50 text-white'
                        : 'bg-slate-900/70 border border-slate-700/60 text-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-lg flex items-center justify-center font-black text-[11px] shrink-0 ${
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
                      <span className="text-base shrink-0">{p.avatar || '🚀'}</span>
                      <span className="font-bold truncate">
                        {p.name} {p.id === myPlayerId ? '(Bạn)' : ''}
                      </span>
                    </div>
                    <span className="font-mono font-black text-amber-400 shrink-0 ml-2">
                      {p.score.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Question Review Accordion (Markdown + LaTeX + Full Text) */}
          <div className="w-full bg-slate-800/90 rounded-3xl border border-slate-700 p-4 mt-3">
            <h3 className="text-xs font-black uppercase text-slate-300 mb-2.5">
              Xem Lại Câu Hỏi &amp; Lời Giải ({correctCount}/{activeRoom.questions.length} đúng)
            </h3>
            <div className="space-y-2.5">
              {activeRoom.questions.map((q, idx) => {
                const ans = myPlayer?.answers ? myPlayer.answers[idx] : undefined;
                const isCorrect = Boolean(ans?.isCorrect);
                const isExpanded = Boolean(expandedQuestions[idx]);

                return (
                  <div
                    key={q.id || idx}
                    className="p-3 rounded-2xl bg-slate-900/80 border border-slate-700/80"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedQuestions((prev) => ({ ...prev, [idx]: !prev[idx] }))
                      }
                      className="w-full flex items-start justify-between gap-2 text-left cursor-pointer"
                    >
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <span
                          className={`w-5 h-5 rounded-md text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5 ${
                            isCorrect ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white'
                          }`}
                        >
                          {isCorrect ? '✓' : '✕'}
                        </span>
                        <div className="font-bold text-xs text-slate-200 min-w-0 flex-1 break-words leading-relaxed">
                          <span className="text-amber-400 mr-1">Câu {idx + 1}:</span>
                          {isExpanded ? (
                            <LatexRenderer text={q.text} />
                          ) : (
                            <span className="line-clamp-2">
                              <LatexRenderer text={q.text} />
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="text-slate-400 shrink-0 mt-0.5">
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="mt-3 pt-3 border-t border-slate-800 text-xs space-y-2.5">
                        {q.image && (
                          <img
                            src={q.image}
                            alt={`Minh họa câu ${idx + 1}`}
                            className="max-h-44 rounded-xl object-contain border border-slate-700 mx-auto"
                          />
                        )}

                        {q.type === 'short' ? (
                          <div className="space-y-1.5">
                            <div className="p-2 rounded-lg bg-slate-800/80 border border-slate-700 text-slate-200">
                              <span className="font-bold text-slate-400">Câu trả lời của bạn: </span>
                              <span className={isCorrect ? 'text-emerald-300 font-bold' : 'text-rose-300 font-bold'}>
                                {ans?.shortAnswerText || 'Chưa trả lời'}
                              </span>
                            </div>
                            {showDetailedAnswers && q.correctShortAnswers && q.correctShortAnswers.length > 0 && (
                              <div className="p-2 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300">
                                <span className="font-bold">Đáp án đúng: </span>
                                {q.correctShortAnswers.join(' | ')}
                              </div>
                            )}
                          </div>
                        ) : (
                          q.options &&
                          q.options.length > 0 && (
                            <div className="grid grid-cols-1 gap-1.5">
                              {q.options.map((opt) => {
                                const isSelected = ans?.selectedIds?.includes(opt.id);
                                const isRealCorrect = (q.correctOptionIds || []).includes(opt.id);

                                let rowClass = 'bg-slate-800/40 text-slate-300 border-slate-700/50';
                                if (showDetailedAnswers) {
                                  if (isRealCorrect) {
                                    rowClass = 'bg-emerald-500/20 text-emerald-200 border-emerald-500/50 font-bold';
                                  } else if (isSelected) {
                                    rowClass = 'bg-rose-500/20 text-rose-200 border-rose-500/50';
                                  }
                                } else if (isSelected) {
                                  rowClass = 'bg-blue-500/20 text-blue-200 border-blue-500/50';
                                }

                                return (
                                  <div
                                    key={opt.id}
                                    className={`p-2 px-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${rowClass}`}
                                  >
                                    <div className="min-w-0 flex-1 break-words leading-relaxed">
                                      <LatexRenderer text={opt.text} />
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0 text-[10px] font-extrabold">
                                      {isSelected && (
                                        <span className="px-1.5 py-0.5 rounded bg-black/30 text-white">
                                          Bạn chọn
                                        </span>
                                      )}
                                      {showDetailedAnswers && isRealCorrect && (
                                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/30 text-emerald-200">
                                          Đáp án đúng
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )
                        )}

                        {showDetailedAnswers && q.explanation && (
                          <div className="p-2.5 rounded-xl bg-slate-800 text-slate-200 border border-slate-700 leading-relaxed break-words">
                            <span className="font-bold text-amber-400 block mb-1">Giải thích:</span>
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

          <div className="w-full flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 mt-4">
            <button
              type="button"
              onClick={() => {
                handleLeaveRoom();
                setPinInput('');
              }}
              className="flex-1 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-extrabold text-xs uppercase tracking-wider transition cursor-pointer"
            >
              Vào Phòng Khác
            </button>
            <a
              href="/"
              onClick={() => saveStudentSession(null)}
              className="flex-1 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs uppercase tracking-wider transition text-center"
            >
              Về Trang Chủ
            </a>
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // SCREEN 5: ĐANG THI ĐẤU (KHÔNG BỊ KHÓA CUỘN, HIỂN THỊ 100% ĐÁP ÁN DÀI TRÊN MOBILE)
  // -------------------------------------------------------------
  if (!currentQuestion) return null;

  const effectiveTimeLimit =
    (activeRoom.mode === 'instructor' ? activeRoom.hostQuestionTimeLimit : undefined) ||
    currentQuestion.timeLimit ||
    20;
  const timeProgressPercent = Math.max(0, Math.min(100, (timeRemaining / effectiveTimeLimit) * 100));
  const isHostPaused = activeRoom.mode === 'instructor' && Boolean(activeRoom.hostIsPaused);
  const displayQuestionNum =
    activeRoom.mode === 'instructor' ? actualQuestionIndex + 1 : stepIndex + 1;
  const allTfAnswered =
    currentQuestion.type === 'true_false' &&
    currentQuestion.options.every((opt) => tfChoices[opt.id] !== undefined);
  const shouldRevealAnswersInFeedback =
    activeRoom.hostShowAnswer || activeRoom.settings?.showAnswersAfterQuestion !== false;

  return (
    <div className="h-full min-h-0 flex-1 overflow-hidden bg-slate-950 text-white flex flex-col font-sans select-none">
      {/* Top Timer Line */}
      <div className="w-full h-1.5 bg-slate-800 relative shrink-0">
        <div
          className={`h-full transition-all duration-300 ease-linear ${
            isHostPaused
              ? 'bg-amber-400'
              : timeRemaining > 10
              ? 'bg-emerald-500'
              : timeRemaining > 5
              ? 'bg-amber-400'
              : 'bg-rose-500 animate-pulse'
          }`}
          style={{ width: `${timeProgressPercent}%` }}
        ></div>
      </div>

      {/* Top HUD Bar */}
      <header className="min-h-12 py-1.5 px-3 sm:px-5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-slate-900/80 backdrop-blur shrink-0 z-10">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="px-2.5 py-0.5 rounded-lg bg-slate-800 border border-slate-700 font-extrabold text-xs text-slate-200">
            Câu {displayQuestionNum} / {activeRoom.questions.length}
          </span>
          <span
            className={`px-2 py-0.5 rounded-lg font-mono font-black text-xs flex items-center gap-1 border ${
              isHostPaused
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                : timeRemaining <= 5
                ? 'bg-rose-500/20 text-rose-300 border-rose-500/40 animate-pulse'
                : 'bg-slate-800 text-emerald-300 border-slate-700'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>{timeRemaining}s</span>
          </span>
          {activeRoom.settings?.showMeme !== false && myPlayer && myPlayer.streak >= 2 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-orange-500/20 text-orange-400 border border-orange-500/30 text-xs font-black">
              <Flame className="w-3 h-3 fill-current" />
              x{myPlayer.streak}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="text-right">
            <span className="text-[10px] text-slate-400 font-bold uppercase">Điểm: </span>
            <span className="text-sm sm:text-base font-black text-amber-400 font-mono">
              {(myPlayer?.score || 0).toLocaleString()}
            </span>
          </div>

          <button
            type="button"
            onClick={handleToggleSound}
            aria-label={soundMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
          >
            {soundMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>
        </div>
      </header>

      {/* Paused Banner */}
      {isHostPaused && (
        <div className="bg-amber-500/20 border-b border-amber-500/40 px-4 py-2 text-center text-xs font-extrabold text-amber-200 flex items-center justify-center gap-2 shrink-0">
          <Pause className="w-3.5 h-3.5 text-amber-300" />
          <span>Giáo viên đang tạm dừng đồng hồ. Hãy chờ tiếp tục!</span>
        </div>
      )}

      {/* Scrollable Main Quiz Body (Question + Options together, zero truncation on mobile) */}
      <div className="flex-1 min-h-0 overflow-y-auto w-full">
        <div className="max-w-4xl w-full min-h-full mx-auto px-3 sm:px-5 py-3 sm:py-5 flex flex-col justify-between gap-4">
          {/* Question Card */}
          <div className="w-full bg-slate-900/90 border border-slate-800 rounded-3xl p-4 sm:p-6 md:p-8 text-center shadow-xl flex flex-col items-center justify-center gap-3 my-auto">
            <span className="px-2.5 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-[10px] font-bold uppercase tracking-wider text-slate-300">
              {currentQuestion.type === 'multiple'
                ? 'Chọn nhiều đáp án đúng'
                : currentQuestion.type === 'true_false'
                ? 'Đúng / Sai 4 mệnh đề'
                : currentQuestion.type === 'short'
                ? 'Trả lời ngắn'
                : 'Chọn 1 đáp án đúng'}
            </span>
            <div className="w-full text-base sm:text-xl md:text-2xl font-extrabold text-white leading-relaxed break-words">
              <LatexRenderer text={currentQuestion.text} />
            </div>
            {currentQuestion.image && (
              <img
                src={currentQuestion.image}
                alt="Minh họa"
                className="max-h-48 sm:max-h-60 w-auto rounded-xl object-contain border border-slate-700"
              />
            )}
          </div>

          {/* Answers Area */}
          <div className="w-full shrink-0 pb-3">
            {currentQuestion.type === 'short' ? (
              <form onSubmit={handleSelectShortAnswer} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <input
                  type="text"
                  disabled={hasAnswered || isHostPaused}
                  value={shortAnswerInput}
                  onChange={(e) => setShortAnswerInput(e.target.value)}
                  placeholder="Nhập câu trả lời ngắn của bạn tại đây..."
                  className="flex-1 px-4 py-3.5 rounded-2xl bg-slate-900 border-2 border-slate-700 focus:border-amber-400 text-white font-bold text-sm focus:outline-none disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={hasAnswered || isHostPaused || !shortAnswerInput.trim()}
                  className="px-6 py-3.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase tracking-wider disabled:opacity-40 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Gửi</span>
                  <Send className="w-4 h-4" />
                </button>
              </form>
            ) : currentQuestion.type === 'true_false' ? (
              <div className="space-y-2.5">
                {currentQuestion.options.map((opt, i) => {
                  const choice = tfChoices[opt.id];
                  return (
                    <div
                      key={opt.id}
                      className="p-3 sm:p-4 rounded-2xl bg-slate-900 border border-slate-700/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <span className="w-7 h-7 rounded-lg bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 font-mono font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                          {String.fromCharCode(97 + i)})
                        </span>
                        <div className="text-sm sm:text-base font-bold text-white leading-relaxed break-words min-w-0 flex-1">
                          <LatexRenderer text={opt.text} />
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        <button
                          type="button"
                          disabled={hasAnswered || isHostPaused}
                          onClick={() => setTfChoices((prev) => ({ ...prev, [opt.id]: true }))}
                          className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer disabled:opacity-50 ${
                            choice === true
                              ? 'bg-emerald-500 text-white ring-2 ring-emerald-300'
                              : 'bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700'
                          }`}
                        >
                          Đúng
                        </button>
                        <button
                          type="button"
                          disabled={hasAnswered || isHostPaused}
                          onClick={() => setTfChoices((prev) => ({ ...prev, [opt.id]: false }))}
                          className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer disabled:opacity-50 ${
                            choice === false
                              ? 'bg-rose-500 text-white ring-2 ring-rose-300'
                              : 'bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700'
                          }`}
                        >
                          Sai
                        </button>
                      </div>
                    </div>
                  );
                })}
                <button
                  type="button"
                  disabled={hasAnswered || isHostPaused || !allTfAnswered}
                  onClick={handleSubmitTrueFalse}
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg disabled:opacity-40 cursor-pointer flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Xác Nhận 4 Ý Đúng / Sai</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                  {displayedOptions.map((opt, i) => {
                    const color = QUIZ_LC_COLORS[i % QUIZ_LC_COLORS.length];
                    const isSelected = selectedOptionIds.includes(opt.id);

                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={hasAnswered || isHostPaused}
                        onClick={() => handleSelectOption(opt.id)}
                        className={`min-h-[58px] sm:min-h-[72px] h-auto py-3 px-3.5 rounded-2xl ${color.bg} ${color.border} border-b-4 text-white font-extrabold text-sm sm:text-base flex items-start sm:items-center gap-3 text-left transition-all transform active:scale-98 disabled:opacity-60 disabled:cursor-not-allowed shadow-md cursor-pointer ${
                          isSelected ? 'ring-4 ring-white scale-[1.01]' : ''
                        }`}
                      >
                        <span className="w-7 h-7 rounded-xl bg-black/25 flex items-center justify-center font-black text-base shrink-0 mt-0.5 sm:mt-0">
                          {color.symbol}
                        </span>
                        <span className="flex-1 min-w-0 leading-relaxed break-words whitespace-normal">
                          <LatexRenderer text={opt.text} />
                        </span>
                        {currentQuestion.type === 'multiple' && (
                          <span
                            className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0 ${
                              isSelected ? 'bg-white text-slate-900 border-white' : 'border-white/60 bg-black/20'
                            }`}
                          >
                            {isSelected && <Check className="w-4 h-4 stroke-[3]" />}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {currentQuestion.type === 'multiple' && !hasAnswered && (
                  <button
                    type="button"
                    disabled={isHostPaused || selectedOptionIds.length === 0}
                    onClick={() => submitOptionAnswer(selectedOptionIds)}
                    className="w-full py-3.5 rounded-2xl bg-white text-slate-950 hover:bg-slate-100 font-black text-xs uppercase tracking-wider shadow-lg disabled:opacity-40 cursor-pointer flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Xác Nhận Đáp Án ({selectedOptionIds.length} đã chọn)</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* INSTANT FEEDBACK OVERLAY (CUỘN ĐƯỢC KHI GIẢI THÍCH DÀI) */}
      {/* ------------------------------------------------------------- */}
      {showFeedback && (
        <div
          className={`fixed inset-0 z-40 overflow-y-auto p-4 sm:p-6 flex flex-col items-center animate-in fade-in duration-150 ${
            !shouldRevealAnswersInFeedback && !lastAnswerResult?.hostRevealed
              ? 'bg-slate-900/95 text-slate-100'
              : lastAnswerResult?.isCorrect
              ? 'bg-emerald-950/95 text-emerald-100'
              : 'bg-rose-950/95 text-rose-100'
          }`}
        >
          <div className="max-w-lg w-full my-auto flex flex-col items-center text-center space-y-3 py-4">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-3xl bg-black/25 flex items-center justify-center text-4xl shadow-xl">
              {!shouldRevealAnswersInFeedback && !lastAnswerResult?.hostRevealed
                ? '📨'
                : lastAnswerResult?.isCorrect
                ? '🎉'
                : lastAnswerResult?.timedOut
                ? '⏰'
                : '😅'}
            </div>

            <h2 className="text-2xl md:text-3xl font-black text-white tracking-tight">
              {!shouldRevealAnswersInFeedback && !lastAnswerResult?.hostRevealed
                ? 'ĐÃ GHI NHẬN ĐÁP ÁN!'
                : lastAnswerResult?.hostRevealed && !lastAnswerResult.pointsEarned
                ? 'GIÁO VIÊN ĐÃ MỞ ĐÁP ÁN'
                : lastAnswerResult?.isCorrect
                ? 'CHÍNH XÁC!'
                : lastAnswerResult?.timedOut
                ? 'HẾT THỜI GIAN!'
                : 'CHƯA ĐÚNG RỒI!'}
            </h2>

            {shouldRevealAnswersInFeedback && lastAnswerResult?.isCorrect && (
              <div className="text-base font-black text-amber-300">
                + {lastAnswerResult.pointsEarned.toLocaleString()} ĐIỂM
                {activeRoom.settings?.showMeme !== false && lastAnswerResult.streak >= 2 && (
                  <div className="text-xs text-orange-300 font-extrabold mt-0.5">
                    🔥 Chuỗi đúng x{lastAnswerResult.streak}!
                  </div>
                )}
              </div>
            )}

            {shouldRevealAnswersInFeedback && !lastAnswerResult?.isCorrect && (
              <div className="w-full p-3 rounded-2xl bg-black/30 border border-white/15 text-xs text-left space-y-1.5">
                <div className="font-extrabold text-emerald-300 uppercase tracking-wider text-[10px]">
                  Đáp án đúng:
                </div>
                {currentQuestion.type === 'short' ? (
                  <div className="font-bold text-white">
                    {(currentQuestion.correctShortAnswers || []).join(' | ') || '—'}
                  </div>
                ) : (
                  <div className="space-y-1">
                    {currentQuestion.options
                      .filter((o) => (currentQuestion.correctOptionIds || []).includes(o.id))
                      .map((o) => (
                        <div key={o.id} className="font-bold text-white break-words">
                          • <LatexRenderer text={o.text} />
                        </div>
                      ))}
                  </div>
                )}
              </div>
            )}

            {shouldRevealAnswersInFeedback && currentQuestion.explanation && (
              <div className="w-full p-3 rounded-2xl bg-black/30 border border-white/15 text-xs text-slate-200 text-left leading-relaxed break-words">
                <span className="font-extrabold text-amber-300 block mb-1">Giải thích:</span>
                <LatexRenderer text={currentQuestion.explanation} />
              </div>
            )}

            <div className="px-3 py-1 rounded-full bg-black/40 border border-white/20 text-xs font-bold text-white">
              Vị trí hiện tại: Hạng #{myRank} • {(myPlayer?.score || 0).toLocaleString()} điểm
            </div>

            {activeRoom.mode === 'instructor' ? (
              <div className="p-3 rounded-2xl bg-black/30 border border-white/10 text-xs text-slate-200 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping shrink-0"></span>
                <span>
                  {actualQuestionIndex + 1 >= activeRoom.questions.length
                    ? 'Đã hoàn thành câu cuối! Chờ giáo viên công bố bảng vàng...'
                    : 'Đã ghi nhận! Chờ giáo viên chuyển câu tiếp theo...'}
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleNextQuestion}
                className="px-6 py-3 rounded-2xl bg-white text-slate-900 font-black text-xs uppercase tracking-wider shadow-xl hover:bg-slate-100 transition-all transform active:scale-95 flex items-center gap-2 cursor-pointer"
              >
                <span>
                  {stepIndex + 1 < activeRoom.questions.length ? 'Câu Tiếp Theo' : 'Xem Kết Quả'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
