import React, { useState, useEffect } from 'react';
import { 
  Languages, 
  Volume2, 
  Plus, 
  Trash2, 
  RotateCw, 
  Sparkles, 
  BookOpen, 
  Check, 
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Layers,
  GraduationCap
} from 'lucide-react';

interface VocabWord {
  id: string;
  word: string;
  phonetic?: string;
  meaning: string;
  example?: string;
}

const DEFAULT_WORDS: VocabWord[] = [
  { id: '1', word: 'Oscillation', phonetic: '/ˌɒsɪˈleɪʃn/', meaning: 'Dao động, sự dao động', example: 'The pendulum continues its oscillation.' },
  { id: '2', word: 'Amplitude', phonetic: '/ˈæmplɪtjuːd/', meaning: 'Biên độ dao động', example: 'The amplitude of the wave decreases over time.' },
  { id: '3', word: 'Frequency', phonetic: '/ˈfriːkwənsi/', meaning: 'Tần số', example: 'High frequency waves carry more energy.' },
  { id: '4', word: 'Resonance', phonetic: '/ˈrezənəns/', meaning: 'Sự cộng hưởng', example: 'The bridge collapsed due to mechanical resonance.' },
  { id: '5', word: 'Wavelength', phonetic: '/ˈweɪvleŋkθ/', meaning: 'Bước sóng', example: 'Light of different wavelengths has different colors.' },
  { id: '6', word: 'Kinetic Energy', phonetic: '/kɪˈnetɪk ˈenədʒi/', meaning: 'Động năng', example: 'Kinetic energy depends on the mass and speed of the object.' },
];

export const VocEduApp: React.FC = () => {
  const [words, setWords] = useState<VocabWord[]>(() => {
    try {
      const saved = localStorage.getItem('cledu_vocab_list');
      if (saved) return JSON.parse(saved);
    } catch (_) {}
    return DEFAULT_WORDS;
  });

  const [activeTab, setActiveTab] = useState<'flashcard' | 'list'>('flashcard');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [newWord, setNewWord] = useState('');
  const [newPhonetic, setNewPhonetic] = useState('');
  const [newMeaning, setNewMeaning] = useState('');
  const [newExample, setNewExample] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem('cledu_vocab_list', JSON.stringify(words));
    } catch (_) {}
  }, [words]);

  const speakWord = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'en-US';
      window.speechSynthesis.speak(utter);
    }
  };

  const currentWord = words[currentIndex] || words[0];

  const handleNext = () => {
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev + 1) % words.length);
  };

  const handlePrev = () => {
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev - 1 + words.length) % words.length);
  };

  const handleAddWord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWord.trim() || !newMeaning.trim()) return;

    const added: VocabWord = {
      id: Date.now().toString(),
      word: newWord.trim(),
      phonetic: newPhonetic.trim() || undefined,
      meaning: newMeaning.trim(),
      example: newExample.trim() || undefined,
    };

    setWords((prev) => [added, ...prev]);
    setNewWord('');
    setNewPhonetic('');
    setNewMeaning('');
    setNewExample('');
    setShowAddModal(false);
  };

  const handleDeleteWord = (id: string) => {
    setWords((prev) => prev.filter((w) => w.id !== id));
    if (currentIndex >= words.length - 1 && currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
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
                <h1 className="text-xl font-black text-[#1e293b]">CL Voc Flashcards</h1>
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-[#d1fae5] text-[#047857]">
                  {words.length} Từ vựng
                </span>
              </div>
              <p className="text-xs text-[#64748b] font-medium">Học từ vựng thông minh kết hợp âm thanh phát âm</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex gap-1.5 bg-[#f1f5f9] p-1 rounded-xl">
              <button
                onClick={() => setActiveTab('flashcard')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  activeTab === 'flashcard' ? 'bg-white text-[#2563eb] shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Thẻ Flashcard
              </button>
              <button
                onClick={() => setActiveTab('list')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  activeTab === 'list' ? 'bg-white text-[#2563eb] shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Danh sách từ
              </button>
            </div>

            <button
              onClick={() => setShowAddModal(true)}
              className="px-3.5 py-1.5 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all"
            >
              <Plus size={15} />
              <span>Thêm từ</span>
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 mt-8">
        {activeTab === 'flashcard' && words.length > 0 ? (
          <div>
            {/* Flashcard Component */}
            <div 
              onClick={() => setIsFlipped(!isFlipped)}
              className="w-full min-h-[300px] sm:min-h-[340px] bg-white border border-[rgba(30,41,59,0.08)] rounded-[24px] p-8 shadow-md hover:shadow-xl hover:border-[#93c5fd] transition-all cursor-pointer flex flex-col justify-between relative overflow-hidden select-none"
            >
              <div className="flex items-center justify-between text-xs font-bold text-[#64748b]">
                <span>Thẻ {currentIndex + 1} / {words.length}</span>
                <span className="text-[11px] font-mono bg-[#eff6ff] text-[#2563eb] px-2.5 py-1 rounded-full border border-[#bfdbfe]">
                  {isFlipped ? 'Mặt sau (Nghĩa)' : 'Mặt trước (Từ vựng)'}
                </span>
              </div>

              <div className="text-center my-6">
                {!isFlipped ? (
                  <div>
                    <h2 className="text-3xl sm:text-4xl font-black text-[#1d4ed8] mb-2 tracking-tight">
                      {currentWord.word}
                    </h2>
                    {currentWord.phonetic && (
                      <p className="text-sm font-mono text-[#64748b] mb-4">
                        {currentWord.phonetic}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        speakWord(currentWord.word);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#e0f2fe] hover:bg-[#bae6fd] text-[#0284c7] text-xs font-bold transition-colors"
                    >
                      <Volume2 size={16} />
                      <span>Phát âm</span>
                    </button>
                  </div>
                ) : (
                  <div>
                    <h3 className="text-2xl sm:text-3xl font-extrabold text-[#047857] mb-3">
                      {currentWord.meaning}
                    </h3>
                    {currentWord.example && (
                      <div className="max-w-md mx-auto p-3.5 rounded-[14px] bg-[#f8fafc] border border-slate-100 text-xs font-medium text-[#475569] italic">
                        "{currentWord.example}"
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="text-center text-[11px] font-semibold text-[#94a3b8]">
                Bấm vào thẻ để lật xem {isFlipped ? 'từ' : 'nghĩa'}
              </div>
            </div>

            {/* Navigation Controls */}
            <div className="flex items-center justify-between mt-6">
              <button
                onClick={handlePrev}
                className="px-5 py-2.5 rounded-xl bg-white border border-[rgba(30,41,59,0.08)] hover:bg-[#f8fafc] text-sm font-bold text-[#1e293b] flex items-center gap-1.5 shadow-sm transition-all"
              >
                <ChevronLeft size={18} />
                <span>Từ trước</span>
              </button>

              <button
                onClick={() => setIsFlipped(!isFlipped)}
                className="p-3 rounded-full bg-[#eff6ff] hover:bg-[#dbeafe] text-[#2563eb] transition-colors"
                title="Lật thẻ"
              >
                <RotateCw size={18} />
              </button>

              <button
                onClick={handleNext}
                className="px-5 py-2.5 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-sm font-bold text-white flex items-center gap-1.5 shadow-sm transition-all"
              >
                <span>Từ tiếp theo</span>
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        ) : (
          /* Word List Tab */
          <div className="bg-white border border-[rgba(30,41,59,0.08)] rounded-[20px] p-6 shadow-sm">
            <div className="space-y-3">
              {words.map((w, index) => (
                <div 
                  key={w.id} 
                  className="p-4 rounded-[14px] border border-slate-100 hover:border-[#bfdbfe] bg-[#f8fafc] hover:bg-white flex items-center justify-between gap-4 transition-all"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-6 text-center text-xs font-mono font-bold text-slate-400">
                      {index + 1}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <strong className="text-sm font-black text-[#1e293b]">{w.word}</strong>
                        {w.phonetic && <span className="text-xs font-mono text-[#64748b]">{w.phonetic}</span>}
                        <button
                          onClick={() => speakWord(w.word)}
                          className="p-1 text-[#2563eb] hover:bg-[#dbeafe] rounded-md transition-colors"
                        >
                          <Volume2 size={14} />
                        </button>
                      </div>
                      <p className="text-xs text-[#047857] font-bold mt-0.5">{w.meaning}</p>
                    </div>
                  </div>

                  <button
                    onClick={() => handleDeleteWord(w.id)}
                    className="p-2 text-rose-500 hover:bg-rose-50 rounded-xl transition-colors"
                    title="Xóa từ"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Add Word Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-[20px] p-6 shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-200">
            <h3 className="text-lg font-black text-[#1e293b] mb-4">Thêm từ vựng mới</h3>
            <form onSubmit={handleAddWord} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#64748b] mb-1">Từ vựng *</label>
                <input
                  type="text"
                  value={newWord}
                  onChange={(e) => setNewWord(e.target.value)}
                  placeholder="VD: Gravitation"
                  required
                  className="w-full px-3.5 py-2 rounded-xl border border-[#bfdbfe] bg-[#eff6ff] text-sm font-semibold outline-none focus:bg-white focus:border-[#2563eb]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#64748b] mb-1">Phiên âm</label>
                <input
                  type="text"
                  value={newPhonetic}
                  onChange={(e) => setNewPhonetic(e.target.value)}
                  placeholder="VD: /ˌɡrævɪˈteɪʃn/"
                  className="w-full px-3.5 py-2 rounded-xl border border-[#bfdbfe] bg-[#eff6ff] text-sm font-mono outline-none focus:bg-white focus:border-[#2563eb]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#64748b] mb-1">Giải nghĩa *</label>
                <input
                  type="text"
                  value={newMeaning}
                  onChange={(e) => setNewMeaning(e.target.value)}
                  placeholder="VD: Sự hấp dẫn, lực hút"
                  required
                  className="w-full px-3.5 py-2 rounded-xl border border-[#bfdbfe] bg-[#eff6ff] text-sm font-semibold outline-none focus:bg-white focus:border-[#2563eb]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#64748b] mb-1">Ví dụ minh họa</label>
                <input
                  type="text"
                  value={newExample}
                  onChange={(e) => setNewExample(e.target.value)}
                  placeholder="VD: Newton discovered universal gravitation."
                  className="w-full px-3.5 py-2 rounded-xl border border-[#bfdbfe] bg-[#eff6ff] text-sm outline-none focus:bg-white focus:border-[#2563eb]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#2563eb] text-white text-xs font-extrabold shadow-sm hover:bg-[#1d4ed8]"
                >
                  Lưu từ vựng
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
