import React, { useState } from 'react';
import { BookOpen, Sparkles, Volume2, CheckCircle2, ArrowRight } from 'lucide-react';

interface VocabItem {
  id: string;
  word: string;
  type: string;
  meaning: string;
  example: string;
  phonetic?: string;
}

const DEFAULT_VOCAB: VocabItem[] = [
  {
    id: '1',
    word: 'Ecosystem',
    type: 'noun',
    meaning: 'Hệ sinh thái',
    example: 'Forests are crucial for maintaining the global ecosystem.',
    phonetic: '/ˈiːkəʊˌsɪstəm/'
  },
  {
    id: '2',
    word: 'Biodiversity',
    type: 'noun',
    meaning: 'Đa dạng sinh học',
    example: 'Human activities often threaten natural biodiversity.',
    phonetic: '/ˌbaɪəʊdaɪˈvɜːsəti/'
  },
  {
    id: '3',
    word: 'Sustainable',
    type: 'adjective',
    meaning: 'Bền vững, thân thiện môi trường',
    example: 'We must promote sustainable agricultural practices.',
    phonetic: '/səˈsteɪnəbl/'
  },
  {
    id: '4',
    word: 'Conservation',
    type: 'noun',
    meaning: 'Sự bảo tồn',
    example: 'Wildlife conservation is essential for protecting endangered species.',
    phonetic: '/ˌkɒnsəˈveɪʃn/'
  }
];

export const VocabApp: React.FC = () => {
  const [items] = useState<VocabItem[]>(DEFAULT_VOCAB);
  const [activeIdx, setActiveIdx] = useState(0);
  const [showMeaning, setShowMeaning] = useState(false);

  const current = items[activeIdx];

  const handleSpeak = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleNext = () => {
    setShowMeaning(false);
    setActiveIdx((prev) => (prev + 1) % items.length);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold mb-2">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Ôn Luyện Từ Vựng Tiếng Anh</span>
          </div>
          <h1 className="text-2xl font-black text-slate-800 tracking-tight">Vocabulary Flashcards</h1>
          <p className="text-xs text-slate-500 font-medium">Luyện tập từ vựng học thuật theo phương pháp Spaced Repetition</p>
        </div>
        <div className="text-xs font-bold font-mono text-slate-400 bg-slate-100 px-3 py-1.5 rounded-xl">
          {activeIdx + 1} / {items.length}
        </div>
      </div>

      {/* Flashcard Card */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 sm:p-10 flex flex-col items-center text-center relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-blue-500 via-indigo-500 to-sky-400" />

        <div className="mb-2">
          <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-600 text-xs font-bold uppercase tracking-wider">
            {current.type}
          </span>
        </div>

        <h2 className="text-4xl sm:text-5xl font-black text-slate-900 tracking-tight my-3">
          {current.word}
        </h2>

        {current.phonetic && (
          <div className="flex items-center gap-2 text-slate-400 font-mono text-sm mb-6">
            <span>{current.phonetic}</span>
            <button
              type="button"
              onClick={() => handleSpeak(current.word)}
              className="p-1.5 rounded-full hover:bg-slate-100 text-slate-600 hover:text-blue-600 transition-colors"
              title="Phát âm"
            >
              <Volume2 className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Meaning Area */}
        <div className="w-full max-w-md my-4 min-h-[100px] flex items-center justify-center">
          {showMeaning ? (
            <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-100 w-full animate-in fade-in zoom-in-95">
              <div className="text-base font-bold text-blue-900 mb-1">{current.meaning}</div>
              <div className="text-xs text-slate-600 italic">"{current.example}"</div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowMeaning(true)}
              className="px-5 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-all cursor-pointer flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>Xem nghĩa & ví dụ</span>
            </button>
          )}
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-3 mt-6">
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-sm transition-all cursor-pointer active:scale-98"
          >
            <span>Tiếp theo</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default VocabApp;
