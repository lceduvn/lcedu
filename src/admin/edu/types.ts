// Type definitions for LC Edu Central Admin & Exam Authoring

export type CognitiveLevel = 'nhan_biet' | 'thong_hieu' | 'van_dung' | 'van_dung_cao';

export type QuestionType =
  | 'multiple'
  | 'truefalse'
  | 'short'
  | 'essay'
  | 'matching'
  | 'cloze'
  | 'ordering'
  | 'multiselect'
  | 'grouping'
  | 'error_identification';

export interface AudioMedia {
  url: string;
  maxPlays?: number; // 0 hoặc undefined = Không giới hạn
}

export interface PassageContext {
  id: string;
  title?: string;
  content: string; // Hỗ trợ văn bản, bảng, KaTeX, Markdown
  imageUrl?: string;
  audioUrl?: string;
  maxAudioPlays?: number;
  videoUrl?: string;
  shuffleQuestions?: boolean; // Tùy chọn đảo thứ tự câu hỏi con trong ngữ liệu
}

export interface AttachedExamDocument {
  fileUrl: string;
  fileName: string;
  fileType: 'pdf' | 'docx' | 'image' | 'pptx' | 'doc';
  fileSize?: number;
  allowDownload?: boolean;
}

export type ExamDisplayMode = 'interactive_only' | 'file_only' | 'both';

export interface ExamVariantAnswer {
  questionIndex: number;
  type: QuestionType;
  correct: any;
  explanation?: string;
  points?: number;
}

export interface ExamVariant {
  code: string; // Ví dụ: "101", "102", "103", "104"
  title?: string;
  documentUrl?: string;
  fileName?: string;
  fileType?: 'pdf' | 'docx' | 'image' | 'pptx' | 'doc';
  questionOrder?: number[];
  optionOrders?: Record<number, number[]>;
  answers?: ExamVariantAnswer[];
  questions?: Question[];
}

export type VariantShuffleMode = 'fixed_variants' | 'random_shuffle' | 'student_choice';

export interface RubricStep {
  step: number;
  description: string;
  points: number;
}

export interface BaseQuestion {
  id?: string;
  type: QuestionType;
  question: string;
  points?: number;
  explanation?: string;
  cognitiveLevel?: CognitiveLevel; // 4 mức độ nhận thức GDPT 2018
  // Đa phương tiện & Ngữ liệu
  imageUrl?: string;
  audioUrl?: string;
  maxAudioPlays?: number; // Số lần nghe tối đa cho câu hỏi
  videoUrl?: string;
  passageId?: string; // ID của ngữ liệu chung (nếu thuộc ngữ liệu)
  rubric?: RubricStep[]; // Tiêu chí chấm điểm tự luận theo từng bước
  rubrics?: RubricStep[];
  // Metadata cho các phần thi GDPT 2018 khi làm bài
  _sectionId?: number;
  _sectionTitle?: string;
  _sectionDesc?: string;
  _indexInSection?: number;
  _totalInSection?: number;
  _passageIndex?: number;
}

export interface MultipleChoiceQuestion extends BaseQuestion {
  type: 'multiple';
  options: string[];
  correct: number; // 0..3
}

export interface TrueFalseQuestion extends BaseQuestion {
  type: 'truefalse';
  options: string[]; // 4 ý [a, b, c, d]
  correctAnswers: boolean[]; // 4 giá trị đúng/sai
}

export interface ShortAnswerQuestion extends BaseQuestion {
  type: 'short';
  correct: string; // Số thập phân (hỗ trợ dấu . và ,)
}

export interface EssayQuestion extends BaseQuestion {
  type: 'essay';
  correct?: string; // Hướng dẫn chấm / lời giải mẫu
  allowAttachments?: boolean; // Cho phép tải ảnh bài làm viết tay
}

export interface MatchingPair {
  id: string;
  left: string;
  right: string;
}

export interface MatchingQuestion extends BaseQuestion {
  type: 'matching';
  pairs: MatchingPair[];
}

export interface ClozeBlank {
  id: string; // Ví dụ "1", "2" tương ứng [1], [2] trong văn bản câu hỏi
  options?: string[]; // Danh sách lựa chọn thả xuống (nếu có)
  correct: string; // Đáp án đúng
}

export interface ClozeQuestion extends BaseQuestion {
  type: 'cloze';
  blanks: ClozeBlank[];
}

export interface OrderingItem {
  id: string;
  text: string;
}

export interface OrderingQuestion extends BaseQuestion {
  type: 'ordering';
  items: OrderingItem[];
}

export interface MultiSelectQuestion extends BaseQuestion {
  type: 'multiselect';
  options: string[];
  correct: number[]; // Các chỉ số phương án đúng [0, 2, ...]
  partialCredit?: boolean;
}

export interface GroupingCategory {
  id: string;
  name: string;
}

export interface GroupingItem {
  id: string;
  text: string;
  categoryId: string;
}

export interface GroupingQuestion extends BaseQuestion {
  type: 'grouping';
  categories: GroupingCategory[];
  items: GroupingItem[];
}

export interface ErrorUnderline {
  id: string; // "A", "B", "C", "D"
  text: string;
  isError: boolean;
}

export interface ErrorIdentificationQuestion extends BaseQuestion {
  type: 'error_identification';
  underlines: ErrorUnderline[];
  correctCorrection: string; // Từ / cụm từ sửa lại cho đúng
}

export type Question =
  | MultipleChoiceQuestion
  | TrueFalseQuestion
  | ShortAnswerQuestion
  | EssayQuestion
  | MatchingQuestion
  | ClozeQuestion
  | OrderingQuestion
  | MultiSelectQuestion
  | GroupingQuestion
  | ErrorIdentificationQuestion;

export interface ExamStructureCounts {
  multiple: number;
  truefalse: number;
  short: number;
  essay: number;
  matching?: number;
  cloze?: number;
  ordering?: number;
  multiselect?: number;
  grouping?: number;
  error_identification?: number;
}

export interface ExamStructure {
  enabled: boolean;
  counts: ExamStructureCounts;
  shuffleWithinType: boolean;
  allowShuffle?: boolean; // Cho phép đảo đề (câu hỏi & phương án)
  allowReview?: boolean; // Cho phép xem lại bài làm sau khi nộp (mặc định: true)
  allowAiSupport?: boolean; // Cho phép hỗ trợ trợ lý LCAI ở chế độ luyện tập (chế độ kiểm tra luôn tắt)
  allowedSampling?: 'matrix' | 'full' | 'both'; // 'matrix' (chỉ ma trận chuẩn), 'full' (chỉ đủ câu ôn tập), 'both' (cả hai)
  allowedModes?: 'practice' | 'exam' | 'both'; // 'practice' (luyện tập), 'exam' (thi kiểm tra), 'both' (cả hai)
  allowClassExam?: boolean; // Cho phép giao làm bài thi trong lớp học (/class)
  matrixDuration?: number; // Thời gian làm bài ở chế độ Ma trận kiểm tra (phút)
  fullDuration?: number;   // Thời gian làm bài ở chế độ Tất cả các câu (phút)
  examDisplayMode?: ExamDisplayMode;
  variantShuffleMode?: VariantShuffleMode;
}

/**
 * Chuẩn hóa và trích xuất cấu trúc ma trận đề thi (ExamStructure) từ mọi định dạng (V1, V2, V3, layout cũ)
 */
export function resolveExamStructure(raw: any): ExamStructure | undefined {
  if (!raw || typeof raw !== 'object') return undefined;

  // Tìm đối tượng structure hoặc layout tiềm năng ở mọi vị trí
  const candidate =
    raw.counts || raw.multiple !== undefined || raw.truefalse !== undefined || raw.short !== undefined || raw.essay !== undefined
      ? raw
      : raw.examStructure ||
        raw.quizData?.examStructure ||
        raw.structure ||
        raw.quizData?.structure ||
        raw.matrix ||
        raw.quizData?.matrix ||
        raw.examLayout ||
        raw.quizData?.examLayout ||
        raw.config?.examLayout ||
        raw.quizData?.config?.examLayout;

  if (!candidate || typeof candidate !== 'object') return undefined;

  // Nếu người dùng cố tình tắt ma trận
  if (candidate.enabled === false) return undefined;

  const rawCounts = candidate.counts || candidate;

  const extractNumber = (val: any): number | undefined => {
    if (val === undefined || val === null) return undefined;
    if (typeof val === 'number') return Math.max(0, val);
    if (typeof val === 'object' && val.count !== undefined) return Math.max(0, Number(val.count) || 0);
    const n = Number(val);
    return !isNaN(n) ? Math.max(0, n) : undefined;
  };

  const counts: ExamStructureCounts = {
    multiple: extractNumber(rawCounts.multiple) ?? 0,
    truefalse: extractNumber(rawCounts.truefalse) ?? 0,
    short: extractNumber(rawCounts.short) ?? 0,
    essay: extractNumber(rawCounts.essay) ?? 0,
    matching: extractNumber(rawCounts.matching),
    cloze: extractNumber(rawCounts.cloze),
    ordering: extractNumber(rawCounts.ordering),
    multiselect: extractNumber(rawCounts.multiselect),
    grouping: extractNumber(rawCounts.grouping),
    error_identification: extractNumber(rawCounts.error_identification),
  };

  const hasAnyPositive = Object.values(counts).some((v) => typeof v === 'number' && v > 0);
  if (!hasAnyPositive && candidate.enabled !== true) {
    return undefined;
  }

  const matrixDuration =
    candidate.matrixDuration ||
    raw.matrixDuration ||
    raw.quizData?.matrixDuration ||
    raw.duration ||
    raw.quizData?.duration;

  const fullDuration =
    candidate.fullDuration ||
    raw.fullDuration ||
    raw.quizData?.fullDuration;

  const allowShuffle =
    candidate.allowShuffle !== undefined
      ? candidate.allowShuffle
      : raw.allowShuffle !== undefined
      ? raw.allowShuffle
      : raw.quizData?.allowShuffle;

  const allowedSampling =
    candidate.allowedSampling ||
    raw.allowedSampling ||
    raw.quizData?.allowedSampling ||
    'both';

  const allowedModes =
    candidate.allowedModes ||
    raw.allowedModes ||
    raw.quizData?.allowedModes ||
    'both';

  const allowClassExam =
    candidate.allowClassExam !== undefined
      ? candidate.allowClassExam
      : raw.allowClassExam !== undefined
      ? raw.allowClassExam
      : raw.quizData?.allowClassExam;

  const allowReview =
    candidate.allowReview !== undefined
      ? candidate.allowReview
      : raw.allowReview !== undefined
      ? raw.allowReview
      : raw.quizData?.allowReview;

  const rawAllowAiSupport =
    candidate.allowAiSupport !== undefined
      ? candidate.allowAiSupport
      : raw.allowAiSupport !== undefined
      ? raw.allowAiSupport
      : raw.quizData?.allowAiSupport;

  const resolvedAllowAiSupport =
    allowedModes === 'exam' ? false : rawAllowAiSupport !== false;

  return {
    enabled: candidate.enabled !== false,
    shuffleWithinType: candidate.shuffleWithinType !== false,
    allowShuffle: allowShuffle !== false,
    allowReview: allowReview !== false,
    allowAiSupport: resolvedAllowAiSupport,
    allowedSampling: allowedSampling as 'matrix' | 'full' | 'both',
    allowedModes: allowedModes as 'practice' | 'exam' | 'both',
    allowClassExam: allowClassExam !== false,
    counts,
    matrixDuration: matrixDuration ? Number(matrixDuration) : undefined,
    fullDuration: fullDuration ? Number(fullDuration) : undefined,
  };
}

export interface ProctoringSystemFlags {
  enableVideoUpload: boolean;
  enableLiveCameraFeed: boolean;
  enableLiveAnswersSync: boolean;
  enableEyeGazeAnalysis: boolean;
  enableAudioAnalysis: boolean;
  enableRealtimeLogs: boolean;
  updatedAt?: any;
  updatedBy?: string;
}

export interface ProctoringMediaSegment {
  index: number;
  url: string;
  path: string;
  sizeBytes: number;
  durationSec: number;
  codec: string;
  uploadedAt: number;
  expiresAtMs?: number;
  storageProvider?: 'r2' | 'firebase';
  hasViolation?: boolean;
}

export interface TeacherProctoringCommand {
  id: string;
  action: 'warn' | 'force_submit' | 'ban' | 'unban';
  message?: string;
  banDurationMin?: number;
  issuedBy?: string;
  issuedAt: number;
}

export interface ExamProctoringConfig {
  enabled: boolean;
  appliedModes: 'exam_only' | 'practice_only' | 'both'; // Áp dụng trong chế độ nào
  requireLogin: boolean; // Yêu cầu đăng nhập trước khi làm
  requireCamera: boolean; // Bắt buộc camera (không có cam không cho phép làm bài)
  recordAudio: boolean; // Ghi âm trong quá trình làm bài
  recordScreenLog: boolean; // Ghi lại nhật ký chuyển tab, thoát toàn màn hình
  randomSnapshots: boolean; // Chụp ngẫu nhiên màn hình và camera trước/sau
  streamVideoToServer?: boolean; // Đưa trực tiếp video giám sát dung lượng tối ưu lên server (mặc định bật khi có camera)
  videoQualityPreset?: 'ultra_light' | 'balanced' | 'sharp'; // Cấu hình nén video tối ưu băng thông
  blockDevtoolsAndCopy?: boolean; // Khóa sao chép, dán, chuột phải & phát hiện DevTools/màn hình phụ
  maxAttempts?: number; // Giới hạn số lần kiểm tra (0 hoặc undefined = không giới hạn)
  maxFullscreenExits?: number; // Số lần cảnh báo thoát toàn màn hình trước khi cấm thi (mặc định ví dụ 3)
  fullscreenBanDuration?: number; // Thời hạn cấm thi tính theo phút: 0 = cấm vĩnh viễn, >0 = cấm n phút (ví dụ 30, 60, 1440...)
  customAiEndpoint?: string; // Link API AI riêng của giáo viên
  customApiKey?: string; // API Key riêng của giáo viên (không dùng API dự án)
  customAiModel?: string; // Model AI (gemini-2.5-flash, gpt-4o, v.v.)
  customAiPrompt?: string; // Prompt phân tích giám sát
}

export interface ExamConfig {
  testDuration?: number; // In seconds
  matrixDuration?: number; // In minutes
  fullDuration?: number;   // In minutes
  proctoring?: ExamProctoringConfig;
  examLayout?: {
    multiple?: { count: number; pointsPerQ: number };
    truefalse?: { count: number; pointsPerQ: number };
    short?: { count: number; pointsPerQ: number };
    essay?: { count: number; pointsPerQ: number };
  };
}

export interface ExamComment {
  id: string;
  authorNdid: string;
  createdAt: any;
  content: string;
  questionIndex?: number; // Nhận xét cho câu hỏi cụ thể, hoặc toàn bộ đề nếu không có
}

export interface QuizDataPayload {
  title: string;
  class?: string;
  grade?: string;
  subject?: string;
  examType?: string;
  duration?: number; // In minutes (mặc định lấy theo ma trận)
  matrixDuration?: number;
  fullDuration?: number;
  author?: string;
  collaborators?: string[];
  viewers?: string[];
  commenters?: string[];
  comments?: ExamComment[];
  year?: string;
  school?: string;
  creatorCodeId?: string;
  collaboratorCodeIds?: string[];
  accessType?: 'all' | 'restricted';
  allowedCodeIds?: string[];
  isHidden?: boolean;
  hideLevel?: 'standard' | 'strict';
  allowTakeWhenHidden?: boolean;
  description?: string;
  allowShuffle?: boolean;
  allowReview?: boolean;
  allowAiSupport?: boolean;
  allowedSampling?: 'matrix' | 'full' | 'both';
  allowedModes?: 'practice' | 'exam' | 'both';
  allowClassExam?: boolean;
  auditScore?: number;
  auditRemarks?: string;
  auditPassed?: boolean;
  auditTimestamp?: any;
  auditSignature?: string;
  auditDetails?: ExamAuditFeedback;
  totalPoints?: number;
  examStructure?: ExamStructure;
  config?: ExamConfig;
  proctoring?: ExamProctoringConfig;
  linkedLessonId?: string; // Mã bài học liên kết (/learn)
  linkedLessonTitle?: string; // Tên bài học liên kết
  attachedDocument?: AttachedExamDocument; // Tệp đề thi (Word, PDF, Ảnh, PPTX)
  examDisplayMode?: ExamDisplayMode; // 'file_only' | 'interactive_only' | 'both'
  examVariants?: ExamVariant[]; // Danh sách các mã đề (101, 102...)
  variantShuffleMode?: VariantShuffleMode; // 'fixed_variants' | 'random_shuffle' | 'student_choice'
  passages?: PassageContext[];
  questions: Question[];
}

export interface QuizRecord {
  id: string; // Uppercase ID
  creatorUid?: string;
  creatorNdid?: string;
  creatorCodeId?: string; // Mã CodeID của người tạo đề
  author?: string; // Tên hiển thị người ra đề
  school?: string; // Trường / cơ sở (nơi tạo đề)
  year?: string; // Niên khóa (ví dụ: 2026 - 2027, có thể để trống hoặc điền)
  collaborators?: string[]; // Danh sách NDID người cùng sửa (hiển thị UI)
  collaboratorCodeIds?: string[]; // Danh sách CodeID người cùng sửa (lưu DB)
  accessType?: 'all' | 'restricted'; // 'all' (tất cả) hoặc 'restricted' (chỉ định)
  allowedCodeIds?: string[]; // Danh sách CodeID những người được phép làm đề
  viewers?: string[]; // Danh sách NDID được xem khi đề riêng tư
  commenters?: string[]; // Danh sách NDID được nhận xét/góp ý
  comments?: ExamComment[]; // Danh sách nhận xét góp ý đề thi
  proctoring?: ExamProctoringConfig;
  title: string;
  description?: string;
  grade?: string;
  class?: string;
  subject?: string;
  examType?: string;
  duration?: number; // Lấy theo matrixDuration
  matrixDuration?: number;
  fullDuration?: number;
  tag?: string;
  isDraft?: boolean; // Bản nháp (chưa đăng lên kho đề thi công khai)
  status?: 'draft' | 'published'; // Trạng thái xuất bản
  isHot?: boolean;
  isComingSoon?: boolean;
  isHidden?: boolean; // Tạm thời ẩn đề thi
  hideLevel?: 'standard' | 'strict'; // Cấp độ ẩn: 'standard' (tiêu chuẩn) hoặc 'strict' (triệt để, không hiện trên Cổng khảo thí)
  allowTakeWhenHidden?: boolean; // Cho phép làm bài qua link trực tiếp/mã đề khi đang ẩn
  allowShuffle?: boolean;
  allowReview?: boolean;
  allowAiSupport?: boolean;
  allowedSampling?: 'matrix' | 'full' | 'both';
  allowedModes?: 'practice' | 'exam' | 'both';
  allowClassExam?: boolean;
  auditScore?: number;
  auditRemarks?: string;
  auditPassed?: boolean;
  auditTimestamp?: any;
  auditSignature?: string;
  auditDetails?: ExamAuditFeedback;
  isVerified?: boolean; // Đã kiểm duyệt / Đạt chuẩn
  isVerifiedTeacher?: boolean; // Tác giả là Giáo viên đã xác thực
  authorVerified?: boolean;
  verifiedAt?: any;
  verifiedBy?: string;
  linkedLessonId?: string; // Mã bài học liên kết (/learn)
  linkedLessonTitle?: string; // Tên bài học liên kết
  attachedDocument?: AttachedExamDocument;
  examDisplayMode?: ExamDisplayMode;
  examVariants?: ExamVariant[];
  variantShuffleMode?: VariantShuffleMode;
  visibility?: 'public' | 'private' | 'unlisted';
  passages?: PassageContext[];
  quizData?: QuizDataPayload;
  questions?: Question[];
  eduspaceV3?: boolean;
  createdAt?: any;
  updatedAt?: any;
  _docId?: string;
}

export interface EduCategoriesConfig {
  grades: string[];
  subjects: string[];
  examTypes: string[];
  updatedAt?: any;
  updatedBy?: string;
}

export interface QuestionBankItem {
  id: string;
  creatorNdid: string;
  ownerUid?: string;
  ownerCodeId?: string;
  subject: string;
  grade: string;
  topic?: string;
  question: Question;
  createdAt?: any;
}

export interface AdminUser {
  uid: string;
  ndid?: string;
  codeId?: string;
  role?: string;
  adminLevel?: string;
  eduRole?: string;
  status?: string;
  fullname?: string;
  isVerifiedTeacher?: boolean;
  teacherTier?: 'standard' | 'verified';
  verifiedTeacherAt?: any;
  teacherVerificationRequested?: boolean;
  teacherVerificationRequestedAt?: any;
  school?: string;
  displayName?: string;
  customGeminiKey?: string;
}

export interface ToastMessage {
  id: string;
  text: string;
  type: 'success' | 'error' | 'info';
}

export interface ExamAuditCritique {
  questionIndex: number;
  status: 'passed' | 'warning' | 'error';
  comment: string;
  suggestedCorrection?: string;
  fixedQuestion?: Question;
  score?: number; // Điểm độc lập của câu hỏi (thang 10 hoặc thang điểm câu)
  issues?: string[]; // Danh sách lỗi chi tiết (chính tả, LaTeX, đáp án, phân hóa...)
}

export interface ExamAuditFeedback {
  score: number;
  passed?: boolean;
  levels?: {
    'Nhận biết'?: number;
    'Thông hiểu'?: number;
    'Vận dụng'?: number;
    'Vận dụng cao'?: number;
  };
  remarks?: string;
  feedback?: string[];
  critiques?: ExamAuditCritique[];
  auditTimestamp?: number;
  auditSignature?: string;
  auditedIndices?: number[];
  notebookContext?: string;
}

export interface StudentSubmissionRecord {
  id: string; // docId
  examId: string;
  examTitle: string;
  studentNdid: string;
  studentName?: string;
  studentCodeId?: string;
  score10: number;
  achievedPoints: number;
  totalPoints: number;
  correctCount: number;
  totalQuestions: number;
  mode: 'exam' | 'practice';
  samplingMode: 'matrix' | 'full';
  timeSpentSecs: number;
  submittedAt: any;
  userAnswers: any[];
  proctoringLogs: {
    timestamp: string;
    occurredAtMs?: number;
    type: string;
    detail: string;
    severity: 'low' | 'medium' | 'high';
    evidenceImage?: string;
    evidenceImageUrl?: string;
    evidenceId?: string;
    aiAnalysis?: any;
  }[];
  examSessionId?: string;
  proctoringEvidenceId?: string;
  proctoringMediaSegments?: ProctoringMediaSegment[];
  examDate?: string; // dd/MM/yyyy
  startedAtMs?: number;
  startedAtText?: string; // dd/MM/yyyy HH:mm:ss
  submittedAtText?: string; // dd/MM/yyyy HH:mm:ss
  clientIp?: string;
  ipLocation?: string;
  ipIsp?: string;
  ipTimezone?: string;
  browserTimezone?: string;
  timezoneMismatch?: boolean;
  deviceSummary?: string;
  ipHistory?: {
    ip: string;
    location: string;
    isp?: string;
    timezone?: string;
    seenAtText: string;
    seenAtMs: number;
  }[];
  attemptNumber: number;
  classId?: string;
  cheatSuspicionScore?: number; // 0 - 100
  weakSkillSummary?: string[];
}

export interface ClassGroupRecord {
  id: string;
  name: string;
  grade: string;
  description?: string;
  teacherUid: string;
  teacherNdid: string;
  teacherName?: string;
  studentNdids: string[]; // Danh sách NDID học sinh trong lớp
  assignedExamIds: string[]; // Danh sách mã đề thi đã giao
  assignedLessonIds?: string[];
  assignedQuizIds?: string[];
  visibility?: 'public' | 'private'; // Công khai (học sinh tự tìm và xin vào) hoặc riêng tư (chỉ giáo viên thêm)
  joinCode?: string; // Mã tham gia lớp học nhanh
  school?: string;
  pinnedFocus?: {
    type: 'exam' | 'quiz' | 'lesson';
    itemId: string;
    title: string;
    note?: string;
    pinnedAt: number;
  } | null;
  announcements?: {
    id: string;
    content: string;
    authorNdid: string;
    createdAt: number;
    isPinned?: boolean;
  }[];
  seenBy?: Record<string, string[]>; // Map ndid -> danh sách itemId đã xem
  createdAt: any;
  updatedAt?: any;
}
