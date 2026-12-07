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
  RotateCcw,
  Check,
  ChevronDown,
  ChevronUp,
  Zap,
  Award,
  HelpCircle,
  Edit3,
} from 'lucide-react';
import type { QuizQuestion, LCQuiz } from './types';
import { quizSoundService } from './quizSoundService';
import { launchConfetti } from './confettiService';
import { LatexRenderer } from '../LatexRenderer';

interface QuizRunnerSectionProps {
  quizTitle: string;
  questions: QuizQuestion[];
  onBackToEditor: () => void;
}

const QUIZ_ANSWER_COLORS = [
  { bg: 'bg-rose-600 hover:bg-rose-500', active: 'ring-4 ring-rose-300', symbol: '▲', label: 'A' },
  { bg: 'bg-blue-600 hover:bg-blue-500', active: 'ring-4 ring-blue-300', symbol: '◆', label: 'B' },
  { bg: 'bg-amber-500 hover:bg-amber-400', active: 'ring-4 ring-amber-200', symbol: '●', label: 'C' },
  { bg: 'bg-emerald-600 hover:bg-emerald-500', active: 'ring-4 ring-emerald-300', symbol: '■', label: 'D' },
];

export const QuizRunnerSection: React.FC<QuizRunnerSectionProps> = ({
  quizTitle,
  questions,
  onBackToEditor,
}) => {
  // Game states
  const [currentIdx, setCurrentIdx] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [soundMuted, setSoundMuted] = useState(quizSoundService.isMuted());

  // Current question interaction
  const currentQ = questions[currentIdx];
  const timeLimit = currentQ?.timeLimit || 20;
  const [timeLeft, setTimeLeft] = useState(timeLimit);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [shortText, setShortText] = useState('');
  const [tfAnswers, setTfAnswers] = useState<Record<string, boolean>>({}); // optionId -> true/false
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [lastResult, setLastResult] = useState<{
    isCorrect: boolean;
    points: number;
    explanation?: string;
  } | null>(null);

  // History tracking
  const [history, setHistory] = useState<
    Array<{
      question: QuizQuestion;
      isCorrect: boolean;
      points: number;
      selectedIds: string[];
      shortText?: string;
    }>
  >([]);

  const [expandedSummary, setExpandedSummary] = useState<Record<number, boolean>>({});
  const confettiCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const timerRef = useRef<any>(null);
  const hasSubmittedRef = useRef<boolean>(false);
  hasSubmittedRef.current = hasSubmitted;

  // Reset for a new question
  useEffect(() => {
    if (!currentQ || isFinished) return;
    setTimeLeft(currentQ.timeLimit || 20);
    setSelectedIds([]);
    setShortText('');
    setTfAnswers({});
    setHasSubmitted(false);
    hasSubmittedRef.current = false;
    setLastResult(null);

    if (timerRef.current) clearInterval(timerRef.current);

    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current);
          handleTimeOut();
          return 0;
        }
        if (prev <= 4) {
          quizSoundService.playTick();
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [currentIdx, isFinished]);

  const handleTimeOut = () => {
    if (hasSubmittedRef.current) return;
    submitAnswer(false, 0, 'Hết thời gian làm câu hỏi này!');
  };

  const checkAnswerCorrectness = () => {
    if (!currentQ) return false;

    if (currentQ.type === 'single') {
      return (
        selectedIds.length === 1 &&
        currentQ.correctOptionIds.includes(selectedIds[0])
      );
    }

    if (currentQ.type === 'multiple') {
      if (selectedIds.length !== currentQ.correctOptionIds.length) return false;
      return currentQ.correctOptionIds.every((id) => selectedIds.includes(id));
    }

    if (currentQ.type === 'short') {
      const trimmed = shortText.trim().toLowerCase();
      const acceptable = (currentQ.correctShortAnswers || []).map((a) => a.trim().toLowerCase());
      return acceptable.includes(trimmed);
    }

    if (currentQ.type === 'true_false') {
      // Mỗi optionId trong correctOptionIds được coi là ĐÚNG, còn lại là SAI
      for (const opt of currentQ.options) {
        const expected = currentQ.correctOptionIds.includes(opt.id);
        const actual = tfAnswers[opt.id];
        if (actual !== expected) return false;
      }
      return true;
    }

    return false;
  };

  const submitAnswer = (overrideCorrect?: boolean, overridePoints?: number, reason?: string) => {
    if (hasSubmitted || !currentQ) return;
    if (timerRef.current) clearInterval(timerRef.current);

    setHasSubmitted(true);
    const isCorrect = overrideCorrect !== undefined ? overrideCorrect : checkAnswerCorrectness();

    // Calculate score
    const maxPts = currentQ.points || 1000;
    const timeFraction = Math.max(0, timeLeft / (currentQ.timeLimit || 20));
    // Time-based speed bonus up to 20%
    const speedBonus = isCorrect ? Math.round(maxPts * 0.2 * timeFraction) : 0;
    const streakBonus = isCorrect ? Math.min(500, streak * 50) : 0;
    const earned = overridePoints !== undefined ? overridePoints : (isCorrect ? maxPts + speedBonus + streakBonus : 0);

    const nextStreak = isCorrect ? streak + 1 : 0;
    setStreak(nextStreak);
    if (nextStreak > maxStreak) setMaxStreak(nextStreak);
    setScore((s) => s + earned);

    if (isCorrect) {
      quizSoundService.playCorrect();
    } else {
      quizSoundService.playWrong();
    }

    setLastResult({
      isCorrect,
      points: earned,
      explanation: reason || currentQ.explanation,
    });

    setHistory((prev) => [
      ...prev,
      {
        question: currentQ,
        isCorrect,
        points: earned,
        selectedIds: [...selectedIds],
        shortText,
      },
    ]);
  };

  const handleNextQuestion = () => {
    if (currentIdx + 1 < questions.length) {
      setCurrentIdx((prev) => prev + 1);
    } else {
      setIsFinished(true);
      quizSoundService.playVictory();
      setTimeout(() => {
        if (confettiCanvasRef.current) {
          launchConfetti(confettiCanvasRef.current);
        }
      }, 200);
    }
  };

  const handleRestart = () => {
    setCurrentIdx(0);
    setIsFinished(false);
    setScore(0);
    setStreak(0);
    setMaxStreak(0);
    setHistory([]);
    setExpandedSummary({});
  };

  const toggleSound = () => {
    const muted = quizSoundService.toggleMute();
    setSoundMuted(muted);
  };

  if (!questions || questions.length === 0) {
    return (
      <div className="bg-white rounded-2xl p-10 border border-slate-200 text-center space-y-4 max-w-xl mx-auto my-12">
        <HelpCircle className="w-12 h-12 text-slate-400 mx-auto" />
        <h3 className="text-base font-black text-slate-800">Chưa có câu hỏi nào để chạy thử</h3>
        <p className="text-xs text-slate-500">
          Hãy quay lại tab Soạn câu hỏi và thêm ít nhất một câu hỏi để kích hoạt trình chơi thử.
        </p>
        <button
          type="button"
          onClick={onBackToEditor}
          className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl inline-flex items-center gap-2 cursor-pointer"
        >
          <Edit3 className="w-4 h-4" />
          <span>Quay lại Soạn câu hỏi</span>
        </button>
      </div>
    );
  }

  // MÀN HÌNH TỔNG KẾT KẾT THÚC
  if (isFinished) {
    const correctCount = history.filter((h) => h.isCorrect).length;
    const accuracy = Math.round((correctCount / questions.length) * 100);

    return (
      <div className="relative max-w-3xl mx-auto space-y-6 animate-in fade-in pb-12 font-sans">
        <canvas
          ref={confettiCanvasRef}
          className="pointer-events-none fixed inset-0 z-50 w-full h-full"
        />

        {/* Podium Card */}
        <div className="bg-gradient-to-br from-indigo-900 via-blue-900 to-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-xl text-center relative overflow-hidden">
          <div className="absolute -top-12 -right-12 w-48 h-48 bg-blue-500/20 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-12 -left-12 w-48 h-48 bg-purple-500/20 rounded-full blur-3xl pointer-events-none" />

          <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/10 backdrop-blur-md rounded-full text-xs font-bold text-blue-200 mb-3 border border-white/10">
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span>Mô phỏng trải nghiệm người chơi</span>
          </div>

          <h2 className="text-2xl sm:text-3xl font-black mb-1">{quizTitle}</h2>
          <p className="text-xs text-blue-200/80 mb-6 font-medium">Hoàn thành toàn bộ {questions.length} câu hỏi</p>

          <div className="grid grid-cols-3 gap-3 max-w-lg mx-auto mb-6">
            <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3 border border-white/10">
              <div className="text-[10px] text-blue-200 font-bold uppercase">Tổng điểm</div>
              <div className="text-2xl sm:text-3xl font-black font-mono text-amber-300 mt-0.5">
                {score.toLocaleString()}
              </div>
            </div>

            <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3 border border-white/10">
              <div className="text-[10px] text-blue-200 font-bold uppercase">Chính xác</div>
              <div className="text-2xl sm:text-3xl font-black font-mono text-emerald-300 mt-0.5">
                {accuracy}%
              </div>
            </div>

            <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3 border border-white/10">
              <div className="text-[10px] text-blue-200 font-bold uppercase">Chuỗi đúng</div>
              <div className="text-2xl sm:text-3xl font-black font-mono text-rose-300 mt-0.5 flex items-center justify-center gap-1">
                <Flame className="w-5 h-5 text-rose-400" />
                {maxStreak}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleRestart}
              className="px-5 py-2.5 bg-white/20 hover:bg-white/30 text-white font-bold text-xs rounded-xl backdrop-blur-sm transition-all inline-flex items-center gap-2 cursor-pointer active:scale-98"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Chơi lại</span>
            </button>
            <button
              type="button"
              onClick={onBackToEditor}
              className="px-6 py-2.5 bg-blue-500 hover:bg-blue-400 text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-500/30 transition-all inline-flex items-center gap-2 cursor-pointer active:scale-98"
            >
              <Edit3 className="w-4 h-4" />
              <span>Quay lại Soạn câu hỏi</span>
            </button>
          </div>
        </div>

        {/* Breakdown of each question */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs space-y-3">
          <h3 className="text-sm font-black text-slate-900 mb-2">Chi tiết từng câu hỏi mô phỏng</h3>
          <div className="space-y-2">
            {history.map((item, idx) => {
              const isExp = expandedSummary[idx];
              return (
                <div
                  key={idx}
                  className="border border-slate-100 rounded-xl overflow-hidden text-xs transition-all"
                >
                  <div
                    onClick={() =>
                      setExpandedSummary((prev) => ({ ...prev, [idx]: !prev[idx] }))
                    }
                    className="p-3 bg-slate-50/60 hover:bg-slate-50 flex items-center justify-between cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      {item.isCorrect ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                      )}
                      <div className="font-bold text-slate-800 min-w-0 flex-1 break-words">
                        <span className="mr-1">Câu {idx + 1}:</span>
                        <LatexRenderer text={item.question.text} />
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono font-bold text-slate-600">
                        +{item.points} pts
                      </span>
                      {isExp ? (
                        <ChevronUp className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      )}
                    </div>
                  </div>

                  {isExp && (
                    <div className="p-3 bg-white border-t border-slate-100 space-y-2 text-slate-600">
                      <div className="break-words">
                        <span className="font-bold text-slate-800 block mb-1">Nội dung đầy đủ:</span>
                        <LatexRenderer text={item.question.text} />
                      </div>
                      {item.question.explanation && (
                        <div className="p-2 bg-blue-50/60 border border-blue-100 rounded-lg text-blue-900 text-[11px] break-words">
                          <span className="font-bold block mb-0.5">Giải thích:</span>
                          <LatexRenderer text={item.question.explanation} />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // MÀN HÌNH ĐANG CHƠI TỪNG CÂU
  const pctTime = Math.max(0, (timeLeft / (currentQ?.timeLimit || 20)) * 100);

  return (
    <div className="max-w-4xl mx-auto space-y-4 animate-in fade-in pb-12 font-sans">
      {/* Top Bar: Progress, Timer, Score, Sound */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="px-3 py-1 rounded-lg bg-blue-50 text-blue-700 font-mono font-bold text-xs">
            Câu {currentIdx + 1}/{questions.length}
          </span>
          <span className="text-xs text-slate-500 font-medium hidden sm:inline">
            {quizTitle}
          </span>
        </div>

        <div className="flex items-center gap-4">
          {/* Streak indicator */}
          {streak > 1 && (
            <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-600 text-xs font-black animate-bounce">
              <Flame className="w-4 h-4 fill-rose-500 text-rose-500" />
              <span>x{streak} Combo!</span>
            </div>
          )}

          {/* Current Score */}
          <div className="text-right">
            <div className="text-[10px] text-slate-400 uppercase font-bold">Điểm</div>
            <div className="text-base font-black font-mono text-slate-900">
              {score.toLocaleString()}
            </div>
          </div>

          {/* Sound Mute Button */}
          <button
            type="button"
            onClick={toggleSound}
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
            title={soundMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
          >
            {soundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-blue-600" />}
          </button>
        </div>
      </div>

      {/* Timer Bar */}
      <div className="relative w-full h-3 bg-slate-100 rounded-full overflow-hidden border border-slate-200/60">
        <div
          className={`h-full transition-all duration-1000 ease-linear rounded-full ${
            pctTime > 50 ? 'bg-emerald-500' : pctTime > 20 ? 'bg-amber-500' : 'bg-rose-500'
          }`}
          style={{ width: `${pctTime}%` }}
        />
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className="text-[10px] font-mono font-black text-slate-700 drop-shadow-xs">
            {timeLeft}s
          </span>
        </div>
      </div>

      {/* Question Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-extrabold uppercase">
              {currentQ.type === 'single'
                ? 'Trắc nghiệm 1 đáp án'
                : currentQ.type === 'multiple'
                ? 'Nhiều đáp án đúng'
                : currentQ.type === 'true_false'
                ? 'Đúng / Sai 4 mệnh đề'
                : 'Điền khuyết / Trả lời ngắn'}
            </span>
            <span className="text-[11px] text-slate-400 font-mono">
              +{currentQ.points || 1000} điểm trần
            </span>
          </div>

          <div className="text-lg sm:text-2xl font-black text-slate-900 leading-relaxed break-words">
            <LatexRenderer text={currentQ.text} />
          </div>

          {currentQ.image && (
            <div className="rounded-2xl overflow-hidden border border-slate-200 max-h-72 flex justify-center bg-slate-50">
              <img
                src={currentQ.image}
                alt="Minh họa câu hỏi"
                className="max-h-72 object-contain"
              />
            </div>
          )}
        </div>

        {/* 1. SINGLE CHOICE & 2. MULTIPLE SELECT */}
        {(currentQ.type === 'single' || currentQ.type === 'multiple') && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            {currentQ.options.map((opt, i) => {
              const color = QUIZ_ANSWER_COLORS[i % QUIZ_ANSWER_COLORS.length];
              const isSelected = selectedIds.includes(opt.id);
              const isCorrectOpt = currentQ.correctOptionIds.includes(opt.id);

              let dynamicStyle = color.bg;
              if (hasSubmitted) {
                if (isCorrectOpt) {
                  dynamicStyle = 'bg-emerald-600 ring-4 ring-emerald-300';
                } else if (isSelected && !isCorrectOpt) {
                  dynamicStyle = 'bg-rose-600 ring-4 ring-rose-300 opacity-60';
                } else {
                  dynamicStyle = 'bg-slate-300 opacity-40';
                }
              } else if (isSelected) {
                dynamicStyle += ` ${color.active}`;
              }

              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={hasSubmitted}
                  onClick={() => {
                    if (hasSubmitted) return;
                    if (currentQ.type === 'single') {
                      setSelectedIds([opt.id]);
                      // Single choice submit immediately
                      setTimeout(() => {
                        const isCorrect = currentQ.correctOptionIds.includes(opt.id);
                        submitAnswer(isCorrect);
                      }, 50);
                    } else {
                      // Multi select toggle
                      setSelectedIds((prev) =>
                        prev.includes(opt.id)
                          ? prev.filter((x) => x !== opt.id)
                          : [...prev, opt.id]
                      );
                    }
                  }}
                  className={`p-4 sm:p-5 rounded-2xl text-white font-bold text-sm sm:text-base text-left flex items-center justify-between gap-3 shadow-md transition-all active:scale-98 cursor-pointer ${dynamicStyle}`}
                >
                  <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                    <span className="w-8 h-8 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center font-black font-mono shrink-0">
                      {color.symbol}
                    </span>
                    <span className="leading-relaxed break-words min-w-0 flex-1">
                      <LatexRenderer text={opt.text} />
                    </span>
                  </div>

                  {hasSubmitted && isCorrectOpt && (
                    <CheckCircle2 className="w-6 h-6 text-white shrink-0" />
                  )}
                  {hasSubmitted && isSelected && !isCorrectOpt && (
                    <XCircle className="w-6 h-6 text-white shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* MULTIPLE CHOICE SUBMIT BUTTON */}
        {currentQ.type === 'multiple' && !hasSubmitted && (
          <div className="pt-2 flex justify-end">
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => submitAnswer()}
              className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition-all active:scale-98 cursor-pointer disabled:bg-slate-300 disabled:cursor-not-allowed"
            >
              Xác nhận câu trả lời ({selectedIds.length} lựa chọn)
            </button>
          </div>
        )}

        {/* 3. TRUE / FALSE 4 STATEMENTS */}
        {currentQ.type === 'true_false' && (
          <div className="space-y-2.5 pt-2">
            {currentQ.options.map((opt, i) => {
              const expectedTrue = currentQ.correctOptionIds.includes(opt.id);
              const curChoice = tfAnswers[opt.id];

              return (
                <div
                  key={opt.id}
                  className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5">
                    <span className="w-6 h-6 rounded-md bg-blue-100 text-blue-700 font-mono font-bold text-xs flex items-center justify-center shrink-0">
                      {String.fromCharCode(65 + i)}
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-slate-800 leading-relaxed break-words min-w-0 flex-1">
                      <LatexRenderer text={opt.text} />
                    </span>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                    <button
                      type="button"
                      disabled={hasSubmitted}
                      onClick={() =>
                        setTfAnswers((prev) => ({ ...prev, [opt.id]: true }))
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        curChoice === true
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      Đúng
                    </button>
                    <button
                      type="button"
                      disabled={hasSubmitted}
                      onClick={() =>
                        setTfAnswers((prev) => ({ ...prev, [opt.id]: false }))
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        curChoice === false
                          ? 'bg-rose-600 text-white shadow-xs'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      Sai
                    </button>

                    {hasSubmitted && (
                      <span className="text-[11px] font-mono font-bold ml-1">
                        (Đáp án: {expectedTrue ? 'Đúng' : 'Sai'})
                      </span>
                    )}
                  </div>
                </div>
              );
            })}

            {!hasSubmitted && (
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => submitAnswer()}
                  className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition-all active:scale-98 cursor-pointer"
                >
                  Xác nhận 4 ý Đúng/Sai
                </button>
              </div>
            )}
          </div>
        )}

        {/* 4. SHORT ANSWER */}
        {currentQ.type === 'short' && (
          <div className="space-y-3 pt-2">
            <div className="flex gap-2">
              <input
                type="text"
                disabled={hasSubmitted}
                value={shortText}
                onChange={(e) => setShortText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && shortText.trim() && !hasSubmitted) {
                    submitAnswer();
                  }
                }}
                placeholder="Nhập câu trả lời ngắn của bạn rồi bấm Enter..."
                className="flex-1 px-4 py-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium text-sm"
              />
              {!hasSubmitted && (
                <button
                  type="button"
                  disabled={!shortText.trim()}
                  onClick={() => submitAnswer()}
                  className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md cursor-pointer disabled:bg-slate-300 disabled:cursor-not-allowed"
                >
                  Gửi câu trả lời
                </button>
              )}
            </div>

            {hasSubmitted && currentQ.correctShortAnswers && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700">
                <span className="font-bold text-slate-900">Các đáp án được chấp nhận: </span>
                {currentQ.correctShortAnswers.join(', ')}
              </div>
            )}
          </div>
        )}

        {/* FEEDBACK BANNER AFTER SUBMISSION */}
        {hasSubmitted && lastResult && (
          <div
            className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in ${
              lastResult.isCorrect
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            <div className="flex items-start gap-3">
              {lastResult.isCorrect ? (
                <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-6 h-6 text-rose-600 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="font-black text-sm">
                  {lastResult.isCorrect
                    ? `Chính xác! (+${lastResult.points} điểm)`
                    : 'Chưa chính xác!'}
                </div>
                {lastResult.explanation && (
                  <div className="text-xs mt-1 text-slate-600 leading-relaxed break-words">
                    <LatexRenderer text={lastResult.explanation} />
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleNextQuestion}
              className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl inline-flex items-center gap-2 cursor-pointer active:scale-98 shrink-0 self-end sm:self-auto"
            >
              <span>{currentIdx + 1 < questions.length ? 'Câu tiếp theo' : 'Xem tổng kết'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
