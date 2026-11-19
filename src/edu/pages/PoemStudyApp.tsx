import React, { useState } from 'react';
import { BookOpen, Sparkles, Feather, Bookmark, Heart, Share2 } from 'lucide-react';

interface Stanza {
  stanzaIndex: number;
  lines: string[];
  visualCue?: string;
}

interface PoemItem {
  id: string;
  title: string;
  author: string;
  category: string;
  meaning: string;
  stanzas: Stanza[];
}

const SAMPLE_POEMS: PoemItem[] = [
  {
    id: 'tay-tien',
    title: 'Tây Tiến',
    author: 'Quang Dũng',
    category: 'Ngữ Văn 12',
    meaning: 'Khắc họa bức tranh thiên nhiên Tây Bắc hùng vĩ, hiểm trở nhưng thơ mộng cùng hình tượng người lính Tây Tiến hào hoa, bi tráng.',
    stanzas: [
      {
        stanzaIndex: 1,
        lines: [
          'Sông Mã xa rồi Tây Tiến ơi!',
          'Nhớ về rừng núi, nhớ chơi vơi.',
          'Sài Khao sương lấp đoàn quân mỏi,',
          'Mường Lát hoa về trong đêm hơi.'
        ],
        visualCue: 'Khói sương mờ ảo trên đỉnh Sài Khao và bước chân hành quân người lính.'
      },
      {
        stanzaIndex: 2,
        lines: [
          'Dốc lên khúc khuỷu dốc thăm thẳm,',
          'Heo hút cồn mây, súng ngửi trời.',
          'Ngàn thước lên cao, ngàn thước xuống,',
          'Nhà ai Pha Luông mưa xa khơi.'
        ],
        visualCue: 'Đỉnh đèo cao chót vót chạm mây trời, nhìn xuống thung lũng mưa phủ mờ.'
      }
    ]
  },
  {
    id: 'song',
    title: 'Sóng',
    author: 'Xuân Quỳnh',
    category: 'Ngữ Văn 12',
    meaning: 'Hình tượng sóng thể hiện những cung bậc cảm xúc phong phú, mãnh liệt và khát vọng tình yêu vĩnh cửu của người phụ nữ.',
    stanzas: [
      {
        stanzaIndex: 1,
        lines: [
          'Dữ dội và dịu êm',
          'Ồn ào và lặng lẽ',
          'Sông không hiểu nổi mình',
          'Sóng tìm ra tận bể'
        ],
        visualCue: 'Sóng biển dạt dào với muôn ngàn trạng thái đối cực của tâm hồn.'
      },
      {
        stanzaIndex: 2,
        lines: [
          'Trước muôn trùng sóng bể',
          'Em nghĩ về anh, em',
          'Em nghĩ về biển lớn',
          'Từ nơi nào sóng lên?'
        ],
        visualCue: 'Đứng trước đại dương bao la để tự vấn về cội nguồn tình yêu.'
      }
    ]
  }
];

export const PoemStudyApp: React.FC = () => {
  const [selectedPoem, setSelectedPoem] = useState<PoemItem>(SAMPLE_POEMS[0]);
  const [isSaved, setIsSaved] = useState(false);
  const [likes, setLikes] = useState(128);
  const [hasLiked, setHasLiked] = useState(false);

  const handleLike = () => {
    if (hasLiked) {
      setLikes((l) => l - 1);
      setHasLiked(false);
    } else {
      setLikes((l) => l + 1);
      setHasLiked(true);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-xs font-bold mb-2">
            <Feather className="w-3.5 h-3.5" />
            <span>Không Gian Thơ & Văn Học</span>
          </div>
          <h1 className="text-2xl font-black text-slate-800 tracking-tight">Học Thơ & Cảm Thụ Văn Học</h1>
          <p className="text-xs text-slate-500 font-medium">Khám phá các kiệt tác thi ca trong chương trình Ngữ Văn THPT</p>
        </div>

        {/* Poem Selector tabs */}
        <div className="flex items-center gap-2">
          {SAMPLE_POEMS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setSelectedPoem(p);
                setIsSaved(false);
                setHasLiked(false);
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                selectedPoem.id === p.id
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              {p.title}
            </button>
          ))}
        </div>
      </div>

      {/* Main Poem Display Card */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 sm:p-10 relative overflow-hidden">
        <div className="flex items-center justify-between pb-6 border-b border-slate-100">
          <div>
            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-bold uppercase tracking-wider">
              {selectedPoem.category}
            </span>
            <h2 className="text-3xl font-black text-slate-900 tracking-tight mt-1.5">{selectedPoem.title}</h2>
            <p className="text-xs font-bold text-amber-700 mt-0.5">Tác giả: {selectedPoem.author}</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleLike}
              className={`p-2.5 rounded-xl border transition-all cursor-pointer flex items-center gap-1.5 text-xs font-bold ${
                hasLiked
                  ? 'bg-rose-50 border-rose-200 text-rose-600'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Heart className={`w-4 h-4 ${hasLiked ? 'fill-rose-500 text-rose-500' : ''}`} />
              <span>{likes}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsSaved(!isSaved)}
              className={`p-2.5 rounded-xl border transition-all cursor-pointer ${
                isSaved
                  ? 'bg-amber-50 border-amber-200 text-amber-600'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-amber-500 text-amber-500' : ''}`} />
            </button>
          </div>
        </div>

        {/* Meaning box */}
        <div className="my-6 p-4 rounded-2xl bg-amber-50/50 border border-amber-100/80 text-xs text-amber-900 leading-relaxed flex items-start gap-3">
          <Sparkles className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <strong className="font-bold">Ý nghĩa bài thơ: </strong>
            <span>{selectedPoem.meaning}</span>
          </div>
        </div>

        {/* Stanzas */}
        <div className="space-y-8 my-8 max-w-xl mx-auto">
          {selectedPoem.stanzas.map((st) => (
            <div key={st.stanzaIndex} className="text-center font-serif">
              <div className="space-y-2 text-base sm:text-lg font-medium text-slate-800 leading-relaxed">
                {st.lines.map((line, lIdx) => (
                  <p key={lIdx}>{line}</p>
                ))}
              </div>
              {st.visualCue && (
                <p className="font-sans text-[11px] text-slate-400 italic mt-3">
                  💡 {st.visualCue}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default PoemStudyApp;
