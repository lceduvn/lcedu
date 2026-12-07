export type QuestionType = 'single' | 'multiple' | 'true_false' | 'short';

export interface QuizOption {
  id: string;
  text: string;
}

export interface QuizQuestion {
  id: string;
  text: string;
  image?: string;
  type: QuestionType;
  options: QuizOption[];
  correctOptionIds: string[]; // Danh sách ID đáp án đúng
  correctShortAnswers?: string[]; // Đáp án trả lời ngắn (chấp nhận nhiều biến thể hoa/thường/số)
  timeLimit: number; // Thời gian tính bằng giây (10, 15, 20, 30, 45, 60...)
  points: number; // Điểm tối đa (mặc định 1000)
  explanation?: string; // Lời giải thích khi xem lại
  cognitiveLevel?: 'nhan_biet' | 'thong_hieu' | 'van_dung' | 'van_dung_cao';
}

export interface LCQuiz {
  id: string;
  title: string;
  description: string;
  subject: string;
  grade: string;
  examType?: string;
  creatorLcid: string;
  creatorCodeId: string;
  creatorName: string;
  coverImage?: string;
  questions: QuizQuestion[];
  isPublic: boolean;
  isDraft?: boolean;
  status?: 'draft' | 'published';
  auditScore?: number;
  auditRemarks?: string;
  auditPassed?: boolean;
  auditSignature?: string;
  auditTimestamp?: number;
  settings?: RoomSettings;
  createdAt: number;
  updatedAt: number;
  tags?: string[];
  isQuizLC?: boolean;
}

// Giữ alias tương thích
export type WaygroundQuiz = LCQuiz;

export interface PlayerAnswerRecord {
  selectedIds: string[];
  shortAnswerText?: string;
  isCorrect: boolean;
  pointsEarned: number;
  timeSpent: number; // Thời gian đã dùng để trả lời (giây)
  answeredAt: number;
}

export interface RoomPlayer {
  id: string; // ID duy nhất trong phòng (socket/client id)
  name: string; // Tên hiển thị của học sinh
  lcid?: string; // LCID nếu đã đăng nhập LC Edu
  codeId?: string; // CodeID nếu có
  avatar: string; // Emoji biểu tượng (🦁, 🚀, 🦊, ⚡, 🦄, 🐼...)
  score: number; // Tổng điểm hiện tại
  streak: number; // Chuỗi trả lời đúng hiện tại
  maxStreak: number; // Chuỗi trả lời đúng dài nhất
  currentQuestionIndex: number; // Vị trí câu hỏi học sinh đang làm (0-based)
  isFinished: boolean; // Đã làm xong toàn bộ câu chưa
  finishedAt?: number;
  answers: Record<number, PlayerAnswerRecord>; // Map theo chỉ số câu hỏi
  joinedAt: number;
  lastPing: number;
}

export type PlayMode = 'classic' | 'instructor';

export interface RoomSettings {
  mode: PlayMode; // 'classic' = Tự do theo nhịp học sinh | 'instructor' = Cả lớp đồng bộ theo giáo viên
  shuffleQuestions: boolean; // Xáo trộn thứ tự câu hỏi cho từng học sinh
  shuffleOptions: boolean; // Xáo trộn thứ tự đáp án
  showAnswersAfterQuestion: boolean; // Hiện đáp án đúng ngay sau khi trả lời
  soundEnabled: boolean; // Âm thanh nền / hiệu ứng
  showMeme: boolean; // Hiện biểu cảm / thông điệp động viên
  allowGuest?: boolean; // Cho phép học sinh chưa đăng nhập tham gia
}

export type RoomStatus = 'waiting' | 'playing' | 'ended';

export interface QuizRoom {
  pin: string; // Mã PIN 6 chữ số (ví dụ: "839201")
  quizId: string;
  title: string;
  hostLcid: string;
  hostCodeId: string;
  hostName: string;
  status: RoomStatus;
  mode: PlayMode;
  hostCurrentQuestionIndex?: number; // Vị trí câu hỏi hiện tại mà giáo viên đang chiếu (ở chế độ instructor)
  hostQuestionStartedAt?: number; // Thời điểm bắt đầu câu hỏi hiện tại (epoch ms, server-aligned)
  hostQuestionEndsAt?: number; // Thời điểm kết thúc câu hỏi hiện tại (epoch ms, server-aligned)
  hostQuestionTimeLimit?: number; // Thời gian quy định câu hỏi hiện tại (giây)
  hostShowAnswer?: boolean; // Giáo viên có đang hiển thị đáp án đúng không
  hostIsPaused?: boolean; // Trạng thái tạm dừng đếm ngược của giáo viên
  hostPausedRemainingMs?: number | null; // Thời gian câu hỏi còn lại (ms) khi tạm dừng
  hostPausedCountdownMs?: number | null; // Thời gian đếm ngược 3-2-1 còn lại (ms) khi tạm dừng
  countdownStartedAt?: number; // Thời điểm bắt đầu đếm ngược 3-2-1 (epoch ms, server-aligned)
  countdownDurationMs?: number; // Thời lượng đếm ngược 3-2-1 (mặc định 3000ms)
  settings: RoomSettings;
  questions: QuizQuestion[];
  players: Record<string, RoomPlayer>;
  startedAt?: number;
  endedAt?: number;
  createdAt: number;
  updatedAt: number;
}
