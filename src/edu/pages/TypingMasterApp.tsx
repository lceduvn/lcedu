import React, { useState, useEffect, useRef } from 'react';
import { Keyboard, RotateCcw, Award, Zap } from 'lucide-react';

const PRACTICE_SENTENCES = [
  "hoc thong minh ro rang moi buoc cung lc edu",
  "kien thuc la chia khoa mo ra canh cua tuong lai",
  "ren luyen ky nang go phim nhanh va chinh xac moi ngay",
  "cong nghe giup viec hoc tap tro nen thu vi va hieu qua hon",
];

export const TypingMasterApp: React.FC = () => {
  const [targetText, setTargetText] = useState(PRACTICE_SENTENCES[0]);
  const [userInput, setUserInput] = useState('');
  const [startTime, setStartTime] = useState<number | null>(null);
  const [wpm, setWpm] = useState(0);
  const [accuracy, setAccuracy] = useState(100);
  const [isCompleted, setIsCompleted] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (!startTime && val.length > 0) {
      setStartTime(Date.now());
    }

    setUserInput(val);

    // Tính độ chính xác
    let correctChars = 0;
    for (let i = 0; i < val.length; i++) {
      if (val[i] === targetText[i]) correctChars++;
    }
    const acc = val.length > 0 ? Math.round((correctChars / val.length) * 100) : 100;
    setAccuracy(acc);

    // Tính WPM
    if (startTime) {
      const elapsedMinutes = (Date.now() - startTime) / 60000;
      if (elapsedMinutes > 0) {
        const words = correctChars / 5;
        setWpm(Math.round(words / elapsedMinutes));
      }
    }

    if (val === targetText) {
      setIsCompleted(true);
    }
  };

  const handleReset = () => {
    setUserInput('');
    setStartTime(null);
    setWpm(0);
    setAccuracy(100);
    setIsCompleted(false);
    const nextIdx = (PRACTICE_SENTENCES.indexOf(targetText) + 1) % PRACTICE_SENTENCES.length;
    setTargetText(PRACTICE_SENTENCES[nextIdx]);
    inputRef.current?.focus();
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-50 border border-violet-200 text-violet-700 text-xs font-bold mb-2">
            <Keyboard className="w-3.5 h-3.5" />
            <span>Kỹ Năng Tin Học</span>
          </div>
          <h1 className="text-2xl font-black text-slate-800 tracking-tight">Typing Master LC Edu</h1>
          <p className="text-xs text-slate-500 font-medium">Luyện gõ 10 ngón tốc độ cao và đo lường độ chính xác thời gian thực</p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Bài tập khác</span>
        </button>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600">
            <Zap className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-400">Tốc độ (WPM)</div>
            <div className="text-2xl font-black text-slate-800 font-mono">{wpm}</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-400">Độ chính xác</div>
            <div className="text-2xl font-black text-slate-800 font-mono">{accuracy}%</div>
          </div>
        </div>
      </div>

      {/* Typing box */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-xs">
        <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100 font-mono text-lg tracking-wide leading-relaxed mb-6 select-none">
          {targetText.split('').map((char, idx) => {
            let color = 'text-slate-400';
            if (idx < userInput.length) {
              color = userInput[idx] === char ? 'text-emerald-600 font-bold' : 'text-rose-500 bg-rose-50 font-bold';
            } else if (idx === userInput.length) {
              color = 'text-blue-600 underline font-bold';
            }
            return (
              <span key={idx} className={color}>
                {char}
              </span>
            );
          })}
        </div>

        <input
          ref={inputRef}
          type="text"
          value={userInput}
          disabled={isCompleted}
          onChange={handleChange}
          placeholder="Bắt đầu gõ văn bản ở đây..."
          className="w-full px-5 py-3.5 rounded-2xl border border-slate-200 text-sm font-mono font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
        />

        {isCompleted && (
          <div className="mt-4 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-between">
            <span className="text-xs font-bold">🎉 Xuất sắc! Bạn đã hoàn thành câu này với tốc độ {wpm} WPM.</span>
            <button
              type="button"
              onClick={handleReset}
              className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer shadow-xs"
            >
              Tiếp tục
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default TypingMasterApp;
