import React, { useState, useEffect, useRef } from 'react';
import { 
  Keyboard, 
  RotateCcw, 
  Trophy, 
  Zap, 
  Target, 
  Clock, 
  ChevronRight, 
  Sparkles,
  BookOpen,
  ArrowLeft
} from 'lucide-react';

const SAMPLE_TEXTS: { [key: string]: string } = {
  physics: 'Trong dao dong dieu hoa co nang cua vat duoc bao toan. Dong nang va the nang bien thien tuan hoan cung tan so goc nhung nguoc pha nhau.',
  common: 'hoc tap la mot qua trinh lau dai can su kien tri va tap trung cao do. moi ngay luyen tap go phim muoi ngon se giup ban tiet kiem rat nhieu thoi gian.',
  science: 'khoa hoc la chia khoa mo ra nhung bi an cua vu tru. thuc nghiem va ly thuyet luon dong hanh cung nhau tren con duong kham pha tri thuc.',
  numbers: 'vat ly 11 chuong 1 bai 2 chu ky dao dong T bang 2 pi can bac hai cua m chia cho k voi m la khoi luong va k la do cung cua lo xo.',
};

export const TypingEduApp: React.FC = () => {
  const [selectedTopic, setSelectedTopic] = useState('physics');
  const [text, setText] = useState(SAMPLE_TEXTS.physics);
  const [input, setInput] = useState('');
  const [startTime, setStartTime] = useState<number | null>(null);
  const [wpm, setWpm] = useState(0);
  const [accuracy, setAccuracy] = useState(100);
  const [isFinished, setIsFinished] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setText(SAMPLE_TEXTS[selectedTopic]);
    resetTest();
  }, [selectedTopic]);

  const resetTest = () => {
    setInput('');
    setStartTime(null);
    setWpm(0);
    setAccuracy(100);
    setIsFinished(false);
    setTimeout(() => {
      inputRef.current?.focus();
    }, 100);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (isFinished) return;

    if (!startTime && val.length === 1) {
      setStartTime(Date.now());
    }

    setInput(val);

    // Calculate metrics
    const now = Date.now();
    const timeInMinutes = startTime ? (now - startTime) / 60000 : 0.01;
    const wordsTyped = val.length / 5;
    const currentWpm = Math.round(wordsTyped / (timeInMinutes || 0.01));
    setWpm(currentWpm > 0 ? currentWpm : 0);

    // Calculate accuracy
    let correctChars = 0;
    for (let i = 0; i < val.length; i++) {
      if (val[i] === text[i]) {
        correctChars++;
      }
    }
    const currentAcc = val.length > 0 ? Math.round((correctChars / val.length) * 100) : 100;
    setAccuracy(currentAcc);

    // Check finish
    if (val.length >= text.length) {
      setIsFinished(true);
    }
  };

  return (
    <div className="min-h-screen bg-[#f0f7ff] text-[#1e293b] font-['Nunito',sans-serif] pb-16">
      {/* Top Banner */}
      <div className="bg-white border-b border-[rgba(30,41,59,0.08)] py-6 shadow-xs">
        <div className="max-w-5xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <a href="/" className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors">
              <ArrowLeft size={18} />
            </a>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-black text-[#1e293b]">CL Typing Master</h1>
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-[#dbeafe] text-[#1d4ed8]">
                  Kỹ năng 10 ngón
                </span>
              </div>
              <p className="text-xs text-[#64748b] font-medium">Luyện gõ tốc độ cao chuẩn nhận diện phím</p>
            </div>
          </div>

          {/* Topic Select */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-[#64748b]">Chủ đề:</span>
            <div className="flex gap-1.5 bg-[#f1f5f9] p-1 rounded-xl">
              <button
                onClick={() => setSelectedTopic('physics')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  selectedTopic === 'physics' ? 'bg-white text-[#2563eb] shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Vật lý 11
              </button>
              <button
                onClick={() => setSelectedTopic('common')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  selectedTopic === 'common' ? 'bg-white text-[#2563eb] shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Cơ bản
              </button>
              <button
                onClick={() => setSelectedTopic('science')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  selectedTopic === 'science' ? 'bg-white text-[#2563eb] shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Khoa học
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 mt-8">
        
        {/* Realtime Stats Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
          <div className="bg-white border border-[rgba(30,41,59,0.08)] rounded-[16px] p-4 flex items-center gap-3.5 shadow-sm">
            <div className="w-11 h-11 rounded-[12px] bg-[#dbeafe] text-[#1d4ed8] flex items-center justify-center font-bold">
              <Zap size={22} />
            </div>
            <div>
              <div className="text-[11px] font-bold text-[#64748b] uppercase tracking-wider">Tốc độ (WPM)</div>
              <div className="text-2xl font-black text-[#1d4ed8] font-mono">{wpm}</div>
            </div>
          </div>

          <div className="bg-white border border-[rgba(30,41,59,0.08)] rounded-[16px] p-4 flex items-center gap-3.5 shadow-sm">
            <div className="w-11 h-11 rounded-[12px] bg-[#d1fae5] text-[#047857] flex items-center justify-center font-bold">
              <Target size={22} />
            </div>
            <div>
              <div className="text-[11px] font-bold text-[#64748b] uppercase tracking-wider">Chính xác</div>
              <div className="text-2xl font-black text-[#047857] font-mono">{accuracy}%</div>
            </div>
          </div>

          <div className="bg-white border border-[rgba(30,41,59,0.08)] rounded-[16px] p-4 flex items-center gap-3.5 shadow-sm">
            <div className="w-11 h-11 rounded-[12px] bg-[#ffedd5] text-[#b45309] flex items-center justify-center font-bold">
              <Clock size={22} />
            </div>
            <div>
              <div className="text-[11px] font-bold text-[#64748b] uppercase tracking-wider">Tiến độ</div>
              <div className="text-2xl font-black text-[#b45309] font-mono">
                {Math.min(input.length, text.length)}/{text.length}
              </div>
            </div>
          </div>

          <div className="bg-white border border-[rgba(30,41,59,0.08)] rounded-[16px] p-4 flex items-center justify-center shadow-sm">
            <button
              onClick={resetTest}
              className="w-full h-full py-2.5 px-4 rounded-[12px] bg-[#eff6ff] hover:bg-[#dbeafe] text-[#1d4ed8] font-extrabold text-xs flex items-center justify-center gap-2 border border-[#bfdbfe] transition-all cursor-pointer"
            >
              <RotateCcw size={16} />
              <span>Luyện lại từ đầu</span>
            </button>
          </div>
        </div>

        {/* Typing Surface */}
        <div 
          onClick={() => inputRef.current?.focus()}
          className="bg-white border border-[rgba(30,41,59,0.08)] rounded-[20px] p-6 sm:p-8 shadow-sm cursor-text relative mb-6"
        >
          <div className="text-base sm:text-xl font-mono leading-relaxed select-none tracking-wide">
            {text.split('').map((char, index) => {
              let charClass = 'text-slate-400';
              if (index < input.length) {
                charClass = input[index] === char 
                  ? 'text-[#16a34a] font-bold' 
                  : 'text-[#dc2626] bg-[#ffe4e6] rounded px-0.5 font-bold';
              } else if (index === input.length) {
                charClass = 'text-[#2563eb] bg-[#dbeafe] rounded px-0.5 font-black underline animate-pulse';
              }

              return (
                <span key={index} className={charClass}>
                  {char}
                </span>
              );
            })}
          </div>

          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={handleInputChange}
            disabled={isFinished}
            className="opacity-0 absolute inset-0 w-full h-full cursor-default"
            autoFocus
          />
        </div>

        {/* Completion Modal Card */}
        {isFinished && (
          <div className="bg-gradient-to-br from-[#1d4ed8] to-[#3b82f6] rounded-[20px] p-6 sm:p-8 text-white shadow-xl flex flex-col sm:flex-row items-center justify-between gap-6">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 text-xs font-extrabold mb-2">
                <Trophy size={14} /> Hoàn thành xuất sắc bài gõ!
              </div>
              <h2 className="text-2xl font-black">Kết quả: {wpm} WPM · Độ chính xác {accuracy}%</h2>
              <p className="text-xs text-white/80 font-medium mt-1">
                {wpm >= 50 
                  ? 'Tuyệt vời! Tốc độ gõ của bạn đạt chuẩn chuyên nghiệp.'
                  : 'Rất tốt! Tiếp tục duy trì để nâng cao phản xạ gõ phím.'}
              </p>
            </div>

            <button
              onClick={resetTest}
              className="px-6 py-3 rounded-[14px] bg-white text-[#1d4ed8] font-extrabold text-sm shadow-md hover:bg-[#eff6ff] transition-all cursor-pointer shrink-0"
            >
              Thử lại bài khác
            </button>
          </div>
        )}

      </div>
    </div>
  );
};
