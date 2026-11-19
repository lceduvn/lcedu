import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Trophy,
  Flame,
  Clock,
  CheckCircle2,
  XCircle,
  Volume2,
  VolumeX,
  ArrowRight,
  RefreshCw,
  Home,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Zap,
  Award,
  Users,
  Send,
} from 'lucide-react';
import type { QuizRoom, RoomPlayer, QuizQuestion } from './types';
import { quizRealtimeService } from './quizRealtimeService';
import { quizSoundService } from './quizSoundService';
import { launchConfetti } from './confettiService';
import { listenToAdminAuth } from '../../services/firebaseService';
import { LatexRenderer } from '../LatexRenderer';

const AVATAR_OPTIONS = ['🚀', '🦁', '⚡', '🦊', '🦄', '🐼', '🎯', '👑', '🦉', '🐯', '🐉', '🌟'];

const QUIZ_LC_COLORS = [
  { bg: 'bg-rose-600 hover:bg-rose-500', border: 'border-rose-400', symbol: '▲', label: 'Tam giác' },
  { bg: 'bg-blue-600 hover:bg-blue-500', border: 'border-blue-400', symbol: '◆', label: 'Hình thoi' },
  { bg: 'bg-amber-500 hover:bg-amber-400', border: 'border-amber-300', symbol: '●', label: 'Hình tròn' },
  { bg: 'bg-emerald-600 hover:bg-emerald-500', border: 'border-emerald-400', symbol: '■', label: 'Hình vuông' },
];

export const StudentQuizApp: React.FC = () => {
  // Auth state
  const [user, setUser] = useState<any>(null);

  // Join Form State (TUYỆT ĐỐI KHÔNG CÓ PHẦN CHỌN CHẾ ĐỘ Ở HỌC SINH)
  const [pinInput, setPinInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState('🚀');
  const [joinError, setJoinError] = useState('');
  const [isJoining, setIsJoining] = useState(false);
  const [isValidatingPin, setIsValidatingPin] = useState(false);
  const [pinValidationResult, setPinValidationResult] = useState<{
    valid: boolean; title?: string; status?: string; allowGuest?: boolean; checked?: boolean;
  } | null>(null);

  // Active Session State
  const [activeRoom, setActiveRoom] = useState<QuizRoom | null>(null);
  const [myPlayerId, setMyPlayerId] = useState<string>('');
  const [soundMuted, setSoundMuted] = useState(quizSoundService.isMuted());

  // In-Game State
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [timeRemaining, setTimeRemaining] = useState(20);
  const [selectedOptionIds, setSelectedOptionIds] = useState<string[]>([]);
  const [shortAnswerInput, setShortAnswerInput] = useState('');
  const [hasAnswered, setHasAnswered] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [lastAnswerResult, setLastAnswerResult] = useState<{
    isCorrect: boolean;
    pointsEarned: number;
    streak: number;
    totalScore: number;
  } | null>(null);

  // 3.. 2.. 1.. GO countdown
  const [startCountdown, setStartCountdown] = useState<number | null>(null);

  // Summary Review State
  const [expandedQuestions, setExpandedQuestions] = useState<Record<number, boolean>>({});

  // Confetti Canvas Ref
  const confettiCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const timerRef = useRef<any>(null);

  // 1. Parse URL Parameters on mount (?pin=...) & Listen to Auth
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const pinParam = searchParams.get('pin') || '';
    if (pinParam) {
      setPinInput(pinParam);
    }

    let unsubAuth: (() => void) | null = null;
    listenToAdminAuth((authedUser) => {
      if (authedUser) {
        setUser(authedUser);
        const displayName = authedUser.displayName || authedUser.fullname || authedUser.lcid || '';
        if (displayName && !nameInput) {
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

  // Refs to prevent unnecessary effect reconnects
  const currentQIndexRef = useRef(currentQIndex);
  currentQIndexRef.current = currentQIndex;
  const activeRoomRef = useRef(activeRoom);
  activeRoomRef.current = activeRoom;

  // 2. Subscribe to Room Realtime once PIN and PlayerId are set
  useEffect(() => {
    if (!activeRoom?.pin) return;

    const unsub = quizRealtimeService.subscribeToRoom(activeRoom.pin, (updated) => {
      if (!updated) {
        setJoinError('Phòng thi đấu không còn tồn tại hoặc đã bị hủy.');
        setActiveRoom(null);
        return;
      }

      // Check if host started the game
      if (activeRoomRef.current?.status === 'waiting' && updated.status === 'playing') {
        setStartCountdown(3);
      }

      // Check if instructor-paced mode changed question
      if (
        updated.mode === 'instructor' &&
        updated.status === 'playing' &&
        updated.hostCurrentQuestionIndex !== undefined &&
        updated.hostCurrentQuestionIndex !== currentQIndexRef.current
      ) {
        setCurrentQIndex(updated.hostCurrentQuestionIndex);
        setHasAnswered(false);
        setShowFeedback(false);
        setSelectedOptionIds([]);
        setShortAnswerInput('');
      }

      // Check if host revealed answer while student hasn't answered
      if (updated.hostShowAnswer && !hasAnswered && updated.status === 'playing') {
        // Tự động kết thúc câu hỏi và hiện đáp án
        setShowFeedback(true);
      }

      // Check if room ended
      if (updated.status === 'ended') {
        quizSoundService.playVictory();
        if (confettiCanvasRef.current) {
          launchConfetti(confettiCanvasRef.current, 5000);
        }
      }

      setActiveRoom(updated);
    });

    return () => {
      unsub();
    };
  }, [activeRoom?.pin]);

  // Handle 3.. 2.. 1.. Countdown Timer
  useEffect(() => {
    if (startCountdown === null) return;
    if (startCountdown > 0) {
      quizSoundService.playCountDown(startCountdown);
      const timer = setTimeout(() => {
        setStartCountdown(startCountdown - 1);
      }, 1000);
      return () => clearTimeout(timer);
    } else {
      // 0 = GO!
      quizSoundService.playCountDown(0);
      const timer = setTimeout(() => {
        setStartCountdown(null);
        setCurrentQIndex(0);
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [startCountdown]);

  // Handle Question Countdown Timer
  const currentQuestion = activeRoom?.questions ? activeRoom.questions[currentQIndex] : null;

  useEffect(() => {
    if (!activeRoom || activeRoom.status !== 'playing' || startCountdown !== null || !currentQuestion) {
      return;
    }

    if (hasAnswered || showFeedback) return;

    // Tính thời gian còn lại: nếu ở chế độ instructor có timestamp từ giáo viên
    const getRemainingTime = () => {
      if (activeRoom.mode === 'instructor' && activeRoom.hostQuestionStartedAt) {
        const timeLimit = activeRoom.hostQuestionTimeLimit || currentQuestion.timeLimit || 20;
        const elapsed = Math.floor((Date.now() - activeRoom.hostQuestionStartedAt) / 1000);
        return Math.max(0, timeLimit - elapsed);
      }
      return currentQuestion.timeLimit || 20;
    };

    const initialRem = getRemainingTime();
    setTimeRemaining(initialRem);

    if (initialRem <= 0) {
      handleTimeOut();
      return;
    }

    clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      if (activeRoom.hostIsPaused) return;
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current);
          handleTimeOut();
          return 0;
        }
        if (prev <= 5) {
          quizSoundService.playTick();
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timerRef.current);
  }, [
    currentQIndex,
    activeRoom?.status,
    activeRoom?.hostCurrentQuestionIndex,
    activeRoom?.hostQuestionStartedAt,
    activeRoom?.hostQuestionTimeLimit,
    activeRoom?.hostIsPaused,
    startCountdown,
    hasAnswered,
    showFeedback,
  ]);

  // Time Out Handler
  const handleTimeOut = async () => {
    if (hasAnswered) return;
    setHasAnswered(true);
    quizSoundService.playWrong();

    if (!activeRoom) return;
    const timeSpent = currentQuestion?.timeLimit || 20;
    const result = await quizRealtimeService.submitAnswer(
      activeRoom.pin,
      myPlayerId,
      currentQIndex,
      [],
      shortAnswerInput,
      timeSpent,
      activeRoom
    );

    setLastAnswerResult(result);
    setShowFeedback(true);
  };

  // Join Room Handler với kiểm tra phòng hợp lệ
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
      // Bước 1: Kiểm tra phòng có tồn tại và hợp lệ không
      const roomCheck = await quizRealtimeService.checkRoomExists(cleanPin);
      if (!roomCheck.exists) {
        setJoinError('Mã PIN không hợp lệ hoặc phòng không tồn tại. Hãy kiểm tra lại!');
        setIsJoining(false);
        return;
      }
      if (roomCheck.status === 'ended') {
        setJoinError('Phòng thi đấu này đã kết thúc rồi. Hãy hỏi thầy cô mã phòng mới!');
        setIsJoining(false);
        return;
      }
      // Kiểm tra chế độ guest (nếu giáo viên tắt → yêu cầu đăng nhập)
      if (roomCheck.allowGuest === false && !user) {
        setJoinError('Phòng này yêu cầu đăng nhập. Vui lòng đăng nhập trước khi tham gia!');
        setIsJoining(false);
        return;
      }

      // Bước 2: Tham gia phòng
      const generatedPlayerId = `p_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      setMyPlayerId(generatedPlayerId);

      const playerInfo = {
        id: generatedPlayerId,
        name: cleanName,
        lcid: user?.lcid || user?.ndid,
        codeId: user?.codeId,
        avatar: selectedAvatar,
      };

      const player = await quizRealtimeService.joinRoom(cleanPin, playerInfo);

      setActiveRoom({
        pin: cleanPin,
        quizId: '',
        title: roomCheck.title || 'Đang kết nối...',
        hostLcid: '',
        hostCodeId: '',
        hostName: '',
        status: 'waiting',
        mode: 'classic',
        settings: {
          mode: 'classic',
          shuffleQuestions: false,
          shuffleOptions: true,
          showAnswersAfterQuestion: true,
          soundEnabled: true,
          showMeme: true,
        },
        questions: [],
        players: { [player.id]: player },
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    } catch (err: any) {
      console.error(err);
      setJoinError('Không thể tham gia phòng thi. Hãy kiểm tra lại mã PIN!');
    } finally {
      setIsJoining(false);
    }
  };

  // Select Option & Submit Answer (Trắc nghiệm hoặc Đúng/Sai)
  const handleSelectOption = async (optionId: string) => {
    if (hasAnswered || showFeedback || !currentQuestion || !activeRoom) return;

    setHasAnswered(true);
    clearInterval(timerRef.current);

    const timeSpent = Math.max(1, (currentQuestion.timeLimit || 20) - timeRemaining);
    const chosen = [optionId];
    setSelectedOptionIds(chosen);

    const result = await quizRealtimeService.submitAnswer(
      activeRoom.pin,
      myPlayerId,
      currentQIndex,
      chosen,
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

  // Submit Short Answer
  const handleSelectShortAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (hasAnswered || showFeedback || !currentQuestion || !activeRoom) return;

    setHasAnswered(true);
    clearInterval(timerRef.current);

    const timeSpent = Math.max(1, (currentQuestion.timeLimit || 20) - timeRemaining);
    const result = await quizRealtimeService.submitAnswer(
      activeRoom.pin,
      myPlayerId,
      currentQIndex,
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

  // Move to Next Question
  const handleNextQuestion = () => {
    setShowFeedback(false);
    setHasAnswered(false);
    setSelectedOptionIds([]);
    setShortAnswerInput('');

    // Nếu ở chế độ tự do, học sinh tự chuyển câu
    if (activeRoom?.mode === 'classic') {
      const nextIndex = currentQIndex + 1;
      if (activeRoom && nextIndex < activeRoom.questions.length) {
        setCurrentQIndex(nextIndex);
      } else {
        quizSoundService.playVictory();
        if (confettiCanvasRef.current) {
          launchConfetti(confettiCanvasRef.current, 5000);
        }
      }
    }
  };

  const handleToggleSound = () => {
    const isMuted = quizSoundService.toggleMute();
    setSoundMuted(isMuted);
  };

  const myPlayer = activeRoom?.players ? activeRoom.players[myPlayerId] : null;
  const isFinished =
    myPlayer?.isFinished ||
    (activeRoom?.questions && currentQIndex >= activeRoom.questions.length);

  const allPlayersSorted = Object.values(activeRoom?.players || {}).sort((a, b) => b.score - a.score);
  const myRank = allPlayersSorted.findIndex((p) => p.id === myPlayerId) + 1;

  // -------------------------------------------------------------
  // SCREEN 1: FORM THAM GIA (KHÔNG BỊ LƯỚT / CUỘN TRÀN MÀN HÌNH)
  // -------------------------------------------------------------
  if (!activeRoom) {
    return (
      <div className="h-full min-h-full max-h-full flex-1 overflow-hidden bg-transparent text-slate-800 flex flex-col justify-center items-center p-3 sm:p-4 font-sans select-none">
        <div className="w-full max-w-sm sm:max-w-md bg-white border border-slate-200 rounded-3xl p-5 sm:p-7 shadow-xl relative overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-amber-400 via-rose-500 to-purple-500"></div>

          {/* Header */}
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
            {/* PIN Input */}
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

            {/* Name Input */}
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

            {/* Avatar Selector */}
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
                    className={`h-9 sm:h-10 rounded-xl text-lg flex items-center justify-center transition ${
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

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isJoining}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-amber-500 hover:from-amber-300 hover:to-orange-400 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-amber-500/25 transition-all transform active:scale-95 disabled:opacity-50 flex items-center justify-center gap-1.5 mt-1 cursor-pointer"
            >
              {isJoining ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Đang kiểm tra & kết nối...
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4 fill-current" />
                  Vào Phòng Chờ
                </>
              )}
            </button>
          </form>

          {/* Quick link for teachers */}
          <div className="mt-4 pt-3 border-t border-slate-200 text-center">
            <a
              href="/teacher/quiz"
              className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-amber-600 font-bold transition"
            >
              <span>Bạn là giáo viên?</span>
              <span className="text-amber-500 underline">Tạo & Quản lý phòng tại Cổng Giáo Viên</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // SCREEN 2: PHÒNG CHỜ (WAITING LOBBY - KHÔNG BỊ LƯỚT / CUỘN THỪA)
  // -------------------------------------------------------------
  if (activeRoom.status === 'waiting') {
    const classmates = Object.values(activeRoom.players || {});

    return (
      <div className="h-full min-h-full max-h-full flex-1 overflow-hidden bg-slate-900 text-white flex flex-col font-sans select-none justify-between p-4">
        {/* Top Bar */}
        <div className="px-4 py-2 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-400">PIN:</span>
            <span className="font-mono font-black text-amber-400 text-sm tracking-wider">{activeRoom.pin}</span>
          </div>
          <button
            onClick={handleToggleSound}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
          >
            {soundMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>
        </div>

        {/* Center Content */}
        <div className="flex-1 flex flex-col items-center justify-center text-center p-4">
          <div className="relative mb-3">
            <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-4xl shadow-xl shadow-amber-500/25 animate-bounce">
              {selectedAvatar}
            </div>
            <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-emerald-500 border-2 border-slate-900 flex items-center justify-center text-white">
              <Check className="w-3.5 h-3.5 stroke-[3]" />
            </div>
          </div>

          <h2 className="text-xl font-black text-white">{nameInput}</h2>
          <div className="text-[11px] text-amber-400 font-extrabold uppercase tracking-widest mt-0.5">
            Đã sẵn sàng thi đấu!
          </div>

          <div className="mt-4 p-3 rounded-2xl bg-slate-800/80 border border-slate-700 max-w-xs w-full">
            <div className="text-xs font-semibold text-slate-400 flex items-center justify-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
              Đang đợi thầy cô bắt đầu trận đấu...
            </div>
          </div>
        </div>

        {/* Bottom Classmates Bar (Internal Scroll Only) */}
        <div className="bg-slate-800/60 rounded-2xl p-3 border border-slate-700/80 shrink-0 max-w-md w-full mx-auto">
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 text-center">
            Bạn cùng phòng ({classmates.length})
          </div>
          <div className="flex flex-wrap items-center justify-center gap-1.5 max-h-24 overflow-y-auto [scrollbar-width:none]">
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
  // SCREEN 3: ĐẾM NGƯỢC 3.. 2.. 1.. BẮT ĐẦU
  // -------------------------------------------------------------
  if (startCountdown !== null) {
    return (
      <div className="h-full min-h-full max-h-full flex-1 overflow-hidden bg-slate-950 text-white flex flex-col items-center justify-center font-sans">
        <div className="text-center animate-pulse">
          <div className="text-8xl md:text-9xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-rose-500 to-purple-500 drop-shadow-2xl">
            {startCountdown === 0 ? 'BẮT ĐẦU!' : startCountdown}
          </div>
          <div className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-4">
            Chuẩn bị tinh thần và bứt phá tốc độ!
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // SCREEN 4: MÀN HÌNH TỔNG KẾT CHUNG CUỘC
  // -------------------------------------------------------------
  if (isFinished || activeRoom.status === 'ended') {
    const accuracy =
      activeRoom.questions.length > 0
        ? Math.round(
            (Object.values(myPlayer?.answers || {}).filter((a) => a.isCorrect).length /
              activeRoom.questions.length) *
              100
          )
        : 0;

    return (
      <div className="min-h-full w-full bg-slate-900 text-white flex flex-col font-sans select-none pb-8">
        <canvas
          ref={confettiCanvasRef}
          className="pointer-events-none fixed inset-0 z-50 w-full h-full"
        />

        <div className="max-w-xl w-full mx-auto p-4 flex flex-col items-center">
          <div className="w-full text-center mt-4 mb-2">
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
            <p className="text-xs text-slate-400 mt-0.5">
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
              <div className="text-xl font-black text-white mt-0.5">
                {(myPlayer?.score || 0).toLocaleString()}
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-slate-800 border border-slate-700 text-center">
              <div className="text-[10px] font-bold text-slate-400 uppercase">Chính xác</div>
              <div className="text-xl font-black text-emerald-400 mt-0.5">{accuracy}%</div>
            </div>
          </div>

          {/* Question Review Accordion */}
          <div className="w-full bg-slate-800/90 rounded-3xl border border-slate-700 p-4 mt-2">
            <h3 className="text-xs font-black uppercase text-slate-300 mb-2">Xem Lại Câu Hỏi & Lời Giải</h3>
            <div className="space-y-2">
              {activeRoom.questions.map((q, idx) => {
                const ans = myPlayer?.answers ? myPlayer.answers[idx] : undefined;
                const isCorrect = Boolean(ans?.isCorrect);
                const isExpanded = Boolean(expandedQuestions[idx]);

                return (
                  <div
                    key={q.id || idx}
                    className="p-3 rounded-2xl bg-slate-900/80 border border-slate-700/80"
                  >
                    <div
                      onClick={() =>
                        setExpandedQuestions((prev) => ({ ...prev, [idx]: !prev[idx] }))
                      }
                      className="flex items-center justify-between cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`w-5 h-5 rounded-md text-[10px] font-black flex items-center justify-center ${
                            isCorrect ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white'
                          }`}
                        >
                          {isCorrect ? '✓' : '✕'}
                        </span>
                        <span className="font-bold text-xs text-slate-200 line-clamp-1">
                          Câu {idx + 1}: {q.text}
                        </span>
                      </div>
                      <button className="text-slate-400">
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="mt-2.5 pt-2.5 border-t border-slate-800 text-[11px] space-y-1.5">
                        {q.options && q.options.length > 0 && (
                          <div className="grid grid-cols-1 gap-1">
                            {q.options.map((opt) => {
                              const isSelected = ans?.selectedIds?.includes(opt.id);
                              const isRealCorrect = q.correctOptionIds.includes(opt.id);

                              return (
                                <div
                                  key={opt.id}
                                  className={`p-1.5 px-2.5 rounded-lg border flex items-center justify-between ${
                                    isRealCorrect
                                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 font-bold'
                                      : isSelected
                                      ? 'bg-rose-500/20 text-rose-300 border-rose-500/50 line-through'
                                      : 'bg-slate-800/40 text-slate-400 border-slate-700/50'
                                  }`}
                                >
                                  <span>{opt.text}</span>
                                  {isRealCorrect && <span className="text-emerald-400 font-bold">Đáp án đúng</span>}
                                </div>
                              );
                            })}
                          </div>
                        )}
                        {q.explanation && (
                          <div className="p-2 rounded-lg bg-slate-800 text-slate-300 border border-slate-700">
                            <span className="font-bold text-amber-400">Giải thích: </span>
                            {q.explanation}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="w-full flex items-center gap-2 mt-4">
            <button
              onClick={() => {
                setActiveRoom(null);
                setPinInput('');
              }}
              className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-extrabold text-xs uppercase tracking-wider transition"
            >
              Vào Phòng Khác
            </button>
            <a
              href="/"
              className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs uppercase tracking-wider transition text-center"
            >
              Về Trang Chủ
            </a>
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // SCREEN 5: ĐANG THI ĐẤU (FIT 100% VIEWPORT - TUYỆT ĐỐI KHÔNG BỊ LƯỚT)
  // -------------------------------------------------------------
  if (!currentQuestion) return null;

  const timeLimit = currentQuestion.timeLimit || 20;
  const timeProgressPercent = Math.max(0, Math.min(100, (timeRemaining / timeLimit) * 100));

  return (
    <div className="h-full min-h-full max-h-full flex-1 overflow-hidden bg-slate-950 text-white flex flex-col font-sans select-none justify-between">
      {/* Top Timer Line */}
      <div className="w-full h-1.5 bg-slate-800 relative shrink-0">
        <div
          className={`h-full transition-all duration-1000 ease-linear ${
            timeRemaining > 10
              ? 'bg-emerald-500'
              : timeRemaining > 5
              ? 'bg-amber-400'
              : 'bg-rose-500 animate-pulse'
          }`}
          style={{ width: `${timeProgressPercent}%` }}
        ></div>
      </div>

      {/* Top HUD Bar */}
      <header className="h-12 px-5 flex items-center justify-between border-b border-slate-800/80 bg-slate-900/60 backdrop-blur shrink-0 z-10">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-0.5 rounded-lg bg-slate-800 border border-slate-700 font-extrabold text-xs text-slate-300">
            Câu {currentQIndex + 1} / {activeRoom.questions.length}
          </span>
          {myPlayer && myPlayer.streak >= 2 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-orange-500/20 text-orange-400 border border-orange-500/30 text-xs font-black">
              <Flame className="w-3 h-3 fill-current" />
              x{myPlayer.streak}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <span className="text-[10px] text-slate-400 font-bold uppercase">Điểm: </span>
            <span className="text-base font-black text-amber-400 font-mono">
              {(myPlayer?.score || 0).toLocaleString()}
            </span>
          </div>

          <button
            onClick={handleToggleSound}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
          >
            {soundMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>
        </div>
      </header>

      {/* Center Question View (Constrained Height, No Scrolling) */}
      <div className="flex-1 max-w-4xl w-full mx-auto px-4 py-2 flex flex-col justify-center items-center overflow-hidden">
        <div className="w-full bg-slate-900/90 border border-slate-800 rounded-3xl p-5 md:p-8 text-center shadow-xl max-h-[36vh] flex flex-col items-center justify-center">
          <h2 className="text-lg md:text-2xl font-extrabold text-white leading-snug line-clamp-4">
            <LatexRenderer text={currentQuestion.text} />
          </h2>
          {currentQuestion.image && (
            <img
              src={currentQuestion.image}
              alt="Minh họa"
              className="max-h-24 md:max-h-32 mt-2 rounded-lg object-contain"
            />
          )}
        </div>
      </div>

      {/* Bottom Answers Area (Fit to bottom, no overflow) */}
      <div className="max-w-4xl w-full mx-auto p-4 shrink-0">
        {currentQuestion.type === 'short' ? (
          // Dạng Trả lời ngắn
          <form onSubmit={handleSelectShortAnswer} className="flex items-center gap-2">
            <input
              type="text"
              disabled={hasAnswered}
              value={shortAnswerInput}
              onChange={(e) => setShortAnswerInput(e.target.value)}
              placeholder="Nhập câu trả lời ngắn của bạn tại đây..."
              className="flex-1 px-4 py-3.5 rounded-2xl bg-slate-900 border-2 border-slate-700 focus:border-amber-400 text-white font-bold text-sm focus:outline-none"
            />
            <button
              type="submit"
              disabled={hasAnswered || !shortAnswerInput.trim()}
              className="px-6 py-3.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase tracking-wider disabled:opacity-40 flex items-center gap-2 cursor-pointer"
            >
              <span>Gửi</span>
              <Send className="w-4 h-4" />
            </button>
          </form>
        ) : (
          // 4 Ô đáp án Quiz LC rực rỡ
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
            {currentQuestion.options.map((opt, i) => {
              const color = QUIZ_LC_COLORS[i % QUIZ_LC_COLORS.length];
              const isSelected = selectedOptionIds.includes(opt.id);

              return (
                <button
                  key={opt.id}
                  disabled={hasAnswered}
                  onClick={() => handleSelectOption(opt.id)}
                  className={`h-[72px] sm:h-[84px] p-3.5 rounded-2xl ${color.bg} ${color.border} border-b-4 text-white font-extrabold text-sm sm:text-base flex items-center gap-3 text-left transition-all transform active:scale-95 disabled:cursor-not-allowed shadow-md cursor-pointer ${
                    isSelected ? 'ring-4 ring-white scale-[1.02]' : ''
                  }`}
                >
                  <span className="w-7 h-7 rounded-xl bg-black/25 flex items-center justify-center font-black text-base shrink-0">
                    {color.symbol}
                  </span>
                  <span className="flex-1 leading-snug line-clamp-2"><LatexRenderer text={opt.text} /></span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ------------------------------------------------------------- */}
      {/* INSTANT FEEDBACK OVERLAY (KHÔNG SCROLL) */}
      {/* ------------------------------------------------------------- */}
      {showFeedback && lastAnswerResult && (
        <div
          className={`fixed inset-0 z-40 flex flex-col items-center justify-center p-6 text-center animate-in fade-in zoom-in duration-150 ${
            lastAnswerResult.isCorrect
              ? 'bg-emerald-950/95 text-emerald-200'
              : 'bg-rose-950/95 text-rose-200'
          }`}
        >
          <div className="w-20 h-20 rounded-3xl flex items-center justify-center text-4xl mb-3 shadow-xl">
            {lastAnswerResult.isCorrect ? '🎉' : '😅'}
          </div>

          <h2 className="text-2xl md:text-3xl font-black text-white tracking-tight">
            {lastAnswerResult.isCorrect ? 'CHÍNH XÁC!' : 'CHƯA ĐÚNG RỒI!'}
          </h2>

          {lastAnswerResult.isCorrect ? (
            <div className="mt-2 text-base font-black text-amber-300">
              + {lastAnswerResult.pointsEarned.toLocaleString()} ĐIỂM
              {lastAnswerResult.streak >= 2 && (
                <div className="text-xs text-orange-400 font-extrabold mt-0.5">
                  🔥 Chuỗi đúng x{lastAnswerResult.streak}!
                </div>
              )}
            </div>
          ) : (
            <div className="mt-1 text-xs text-slate-300 max-w-xs">
              Đừng nản nhé, cố gắng ở câu tiếp theo!
            </div>
          )}

          <div className="mt-3 px-3 py-1 rounded-full bg-black/40 border border-white/20 text-xs font-bold text-white">
            Vị trí hiện tại: Hạng #{myRank}
          </div>

          {activeRoom.mode === 'instructor' ? (
            <div className="mt-6 p-3 rounded-2xl bg-black/30 border border-white/10 text-xs text-slate-300 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping"></span>
              Đã ghi nhận! Chờ giáo viên chuyển câu tiếp theo...
            </div>
          ) : (
            <button
              onClick={handleNextQuestion}
              className="mt-6 px-6 py-3 rounded-2xl bg-white text-slate-900 font-black text-xs uppercase tracking-wider shadow-xl hover:bg-slate-100 transition-all transform active:scale-95 flex items-center gap-2"
            >
              <span>
                {currentQIndex + 1 < activeRoom.questions.length ? 'Câu Tiếp Theo' : 'Xem Kết Quả'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};
