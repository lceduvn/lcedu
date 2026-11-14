import React from 'react';
import {
  Clock,
  Shuffle,
  Volume2,
  VolumeX,
  Users,
  Eye,
  CheckCircle2,
  Sliders,
  Sparkles,
  Zap,
  Save,
  Send,
  Radio,
  BookOpen,
  School,
  Smile,
  ShieldCheck,
} from 'lucide-react';
import type { LCQuiz, RoomSettings } from './types';

interface QuizSettingsSectionProps {
  quizTitle: string;
  setQuizTitle: (val: string) => void;
  quizSubject: string;
  setQuizSubject: (val: string) => void;
  quizGrade: string;
  setQuizGrade: (val: string) => void;
  quizDesc: string;
  setQuizDesc: (val: string) => void;
  examType: string;
  setExamType: (val: string) => void;
  settings: RoomSettings;
  setSettings: React.Dispatch<React.SetStateAction<RoomSettings>>;
  defaultTimeLimit: number;
  setDefaultTimeLimit: (val: number) => void;
  isDraft: boolean;
  onSaveDraft: () => void;
  onPublish: () => void;
  isPublishing: boolean;
}

const DEFAULT_SUBJECTS = [
  'Toán học',
  'Vật lí',
  'Hóa học',
  'Sinh học',
  'Ngữ văn',
  'Lịch sử',
  'Địa lí',
  'Tiếng Anh',
  'Tin học',
  'GDCD',
  'Công nghệ',
  'Khoa học tự nhiên',
  'Lịch sử và Địa lí',
];

const DEFAULT_GRADES = [
  'Lớp 6',
  'Lớp 7',
  'Lớp 8',
  'Lớp 9',
  'Lớp 10',
  'Lớp 11',
  'Lớp 12',
  'Đại học',
  'Mọi lứa tuổi',
];

export const QuizSettingsSection: React.FC<QuizSettingsSectionProps> = ({
  quizTitle,
  setQuizTitle,
  quizSubject,
  setQuizSubject,
  quizGrade,
  setQuizGrade,
  quizDesc,
  setQuizDesc,
  examType,
  setExamType,
  settings,
  setSettings,
  defaultTimeLimit,
  setDefaultTimeLimit,
  isDraft,
  onSaveDraft,
  onPublish,
  isPublishing,
}) => {
  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-in fade-in pb-12 font-sans">
      {/* 1. THÔNG TIN CƠ BẢN CỦA QUIZ */}
      <div className="bg-white rounded-2xl p-5 md:p-6 border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
          <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
            <BookOpen className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900">1. Thông tin bộ Quiz LC</h3>
            <p className="text-[11px] text-slate-500 font-medium">
              Tiêu đề, phân loại môn học và khối lớp phục vụ thi đấu trắc nghiệm tương tác.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Môn học *
            </label>
            <select
              value={quizSubject}
              onChange={(e) => setQuizSubject(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white cursor-pointer"
            >
              {DEFAULT_SUBJECTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Khối lớp *
            </label>
            <select
              value={quizGrade}
              onChange={(e) => setQuizGrade(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white cursor-pointer"
            >
              {DEFAULT_GRADES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Thể loại bài Quiz
            </label>
            <input
              type="text"
              value={examType}
              onChange={(e) => setExamType(e.target.value)}
              placeholder="Ví dụ: Đấu trí 15p, Khởi động đầu giờ..."
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white"
            />
          </div>

          <div className="sm:col-span-2 md:col-span-3">
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Mô tả ngắn về bộ Quiz
            </label>
            <textarea
              rows={2}
              value={quizDesc}
              onChange={(e) => setQuizDesc(e.target.value)}
              placeholder="Nhập mô tả hoặc hướng dẫn trước khi vào phòng đấu trí..."
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white"
            />
          </div>
        </div>
      </div>

      {/* 2. CẤU HÌNH PHÒNG THI ĐẤU REALTIME */}
      <div className="bg-white rounded-2xl p-5 md:p-6 border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
          <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
            <Zap className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900">2. Cấu hình phòng đấu trí (Live Rooms)</h3>
            <p className="text-[11px] text-slate-500 font-medium">
              Chế độ điều khiển trận đấu, thời gian từng câu và luật tính điểm thi đua.
            </p>
          </div>
        </div>

        {/* Chế độ đấu trí */}
        <div className="space-y-3">
          <label className="block text-xs font-bold text-slate-700">Chế độ điều khiển trận đấu</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label
              className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                settings.mode === 'classic'
                  ? 'border-blue-500 bg-blue-50/40 text-blue-900'
                  : 'border-slate-200 bg-slate-50/60 hover:bg-slate-50'
              }`}
            >
              <input
                type="radio"
                name="quizMode"
                checked={settings.mode === 'classic'}
                onChange={() => setSettings((s) => ({ ...s, mode: 'classic' }))}
                className="text-blue-600 focus:ring-blue-500 w-4 h-4 mt-0.5"
              />
              <div>
                <span className="text-xs font-black block">Tự do theo nhịp học sinh (Classic)</span>
                <span className="text-[11px] text-slate-500 mt-0.5 block">
                  Học sinh tự trả lời và chuyển câu theo tốc độ riêng. Bảng xếp hạng cập nhật thời gian thực.
                </span>
              </div>
            </label>

            <label
              className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                settings.mode === 'instructor'
                  ? 'border-blue-500 bg-blue-50/40 text-blue-900'
                  : 'border-slate-200 bg-slate-50/60 hover:bg-slate-50'
              }`}
            >
              <input
                type="radio"
                name="quizMode"
                checked={settings.mode === 'instructor'}
                onChange={() => setSettings((s) => ({ ...s, mode: 'instructor' }))}
                className="text-blue-600 focus:ring-blue-500 w-4 h-4 mt-0.5"
              />
              <div>
                <span className="text-xs font-black block">Cả lớp đồng bộ theo Giáo viên (Instructor)</span>
                <span className="text-[11px] text-slate-500 mt-0.5 block">
                  Giáo viên bấm chuyển câu trên màn hình lớn. Tất cả học sinh cùng làm chung 1 câu một lúc.
                </span>
              </div>
            </label>
          </div>
        </div>

        {/* Cấu hình câu hỏi & đảo đề */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-2">
          {/* Thời gian câu hỏi mặc định */}
          <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-1">
            <span className="text-xs font-extrabold text-slate-800 block">Thời gian làm bài mỗi câu</span>
            <select
              value={defaultTimeLimit}
              onChange={(e) => setDefaultTimeLimit(Number(e.target.value))}
              className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
            >
              <option value={10}>10 giây / câu (Siêu tốc)</option>
              <option value={15}>15 giây / câu</option>
              <option value={20}>20 giây / câu (Tiêu chuẩn)</option>
              <option value={30}>30 giây / câu</option>
              <option value={45}>45 giây / câu</option>
              <option value={60}>60 giây / câu</option>
              <option value={90}>90 giây / câu</option>
            </select>
          </div>

          {/* Đảo câu hỏi */}
          <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-slate-50 cursor-pointer transition-all">
            <input
              type="checkbox"
              checked={Boolean(settings.shuffleQuestions)}
              onChange={(e) => setSettings((s) => ({ ...s, shuffleQuestions: e.target.checked }))}
              className="mt-0.5 rounded text-blue-600 focus:ring-blue-500 w-4 h-4"
            />
            <div>
              <span className="text-xs font-extrabold text-slate-800 block">Đảo thứ tự câu hỏi</span>
              <span className="text-[11px] text-slate-500 block mt-0.5">Xáo trộn câu hỏi ngẫu nhiên cho từng em.</span>
            </div>
          </label>

          {/* Đảo đáp án */}
          <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-slate-50 cursor-pointer transition-all">
            <input
              type="checkbox"
              checked={Boolean(settings.shuffleOptions)}
              onChange={(e) => setSettings((s) => ({ ...s, shuffleOptions: e.target.checked }))}
              className="mt-0.5 rounded text-blue-600 focus:ring-blue-500 w-4 h-4"
            />
            <div>
              <span className="text-xs font-extrabold text-slate-800 block">Đảo thứ tự đáp án A/B/C/D</span>
              <span className="text-[11px] text-slate-500 block mt-0.5">Xáo trộn vị trí các phương án lựa chọn.</span>
            </div>
          </label>

          {/* Hiện đáp án ngay sau câu */}
          <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-slate-50 cursor-pointer transition-all">
            <input
              type="checkbox"
              checked={Boolean(settings.showAnswersAfterQuestion)}
              onChange={(e) => setSettings((s) => ({ ...s, showAnswersAfterQuestion: e.target.checked }))}
              className="mt-0.5 rounded text-blue-600 focus:ring-blue-500 w-4 h-4"
            />
            <div>
              <span className="text-xs font-extrabold text-slate-800 block">Hiện kết quả đúng/sai ngay</span>
              <span className="text-[11px] text-slate-500 block mt-0.5">Báo kết quả ngay sau khi học sinh bấm chọn.</span>
            </div>
          </label>

          {/* Âm thanh nền */}
          <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-slate-50 cursor-pointer transition-all">
            <input
              type="checkbox"
              checked={Boolean(settings.soundEnabled)}
              onChange={(e) => setSettings((s) => ({ ...s, soundEnabled: e.target.checked }))}
              className="mt-0.5 rounded text-blue-600 focus:ring-blue-500 w-4 h-4"
            />
            <div>
              <span className="text-xs font-extrabold text-slate-800 block">Âm thanh &amp; Nhạc nền</span>
              <span className="text-[11px] text-slate-500 block mt-0.5">Phát hiệu ứng âm thanh kịch tính khi thi đấu.</span>
            </div>
          </label>

          {/* Biểu cảm & Memes */}
          <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-slate-50 cursor-pointer transition-all">
            <input
              type="checkbox"
              checked={Boolean(settings.showMeme)}
              onChange={(e) => setSettings((s) => ({ ...s, showMeme: e.target.checked }))}
              className="mt-0.5 rounded text-blue-600 focus:ring-blue-500 w-4 h-4"
            />
            <div>
              <span className="text-xs font-extrabold text-slate-800 block">Biểu cảm &amp; Huy hiệu Streak</span>
              <span className="text-[11px] text-slate-500 block mt-0.5">Hiển thị thông điệp khích lệ khi đạt chuỗi đúng.</span>
            </div>
          </label>

          {/* Cho phép học sinh chưa đăng nhập */}
          <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-slate-50 cursor-pointer transition-all">
            <input
              type="checkbox"
              checked={Boolean(settings.allowGuest)}
              onChange={(e) => setSettings((s) => ({ ...s, allowGuest: e.target.checked }))}
              className="mt-0.5 rounded text-blue-600 focus:ring-blue-500 w-4 h-4"
            />
            <div>
              <span className="text-xs font-extrabold text-slate-800 block">Cho phép tham gia khi chưa đăng nhập</span>
              <span className="text-[11px] text-slate-500 block mt-0.5">Học sinh không có tài khoản LC Edu vẫn có thể vào phòng đấu trí.</span>
            </div>
          </label>
        </div>
      </div>

      {/* FOOTER ACTIONS */}
      <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200/80">
        <button
          type="button"
          onClick={onSaveDraft}
          disabled={isPublishing}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-extrabold text-xs transition-all cursor-pointer shadow-xs disabled:opacity-50"
        >
          <Save className="w-4 h-4 text-amber-600" />
          <span>{isDraft ? 'Lưu bản nháp Quiz' : 'Lưu thay đổi'}</span>
        </button>

        <button
          type="button"
          onClick={onPublish}
          disabled={isPublishing}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs transition-all cursor-pointer shadow-md shadow-blue-500/20 active:scale-98 disabled:opacity-50"
        >
          <Send className="w-4 h-4" />
          <span>{isPublishing ? 'Đang xử lý...' : isDraft ? 'Xuất bản Quiz ngay' : 'Cập nhật Quiz LC'}</span>
        </button>
      </div>
    </div>
  );
};
