export interface LearnLessonComment {
  id: string;
  authorCodeId: string;
  authorName: string;
  authorLcid: string;
  authorPhotoURL?: string;
  content: string;
  createdAt: number;
}

export type LearnContentType = 
  | 'paragraph'
  | 'heading'
  | 'latex'
  | 'latex-plot'
  | 'image'
  | 'video'
  | 'audio'
  | 'table'
  | 'callout'
  | 'code';

export interface LearnContentBlock {
  id: string;
  type: LearnContentType;
  // Nội dung chính: markdown, latex formula, code, URL, etc.
  content: string;
  // Dành riêng cho tiêu đề: 1 | 2 | 3 | 4
  level?: 1 | 2 | 3 | 4;
  // Dành cho ảnh / video / audio
  caption?: string;
  altText?: string;
  aspectRatio?: string;
  // Dành cho callout: note, tip, important, warning
  calloutType?: 'note' | 'tip' | 'important' | 'warning';
  // Dành cho latex vẽ hình (TikZ / Function Plot code)
  latexDiagramType?: 'function-plot' | 'tikz' | 'geometry';
  // Căn lề: 'left' | 'center' | 'right' | 'justify'
  align?: 'left' | 'center' | 'right' | 'justify';
}

export interface AttachedExamConfig {
  examId: string;                // Mã đề thi trên hệ thống khảo thí (/exam)
  title?: string;                // Tên hiển thị bài tập / đề kiểm tra
  description?: string;          // Dặn dò học sinh (ví dụ: "Làm bài 15 phút sau khi học xong")
  mode?: 'practice' | 'exam';    // Chế độ: 'practice' (Luyện tập) hoặc 'exam' (Kiểm tra)
  passScore?: number;            // Điểm đạt tối thiểu (ví dụ: 7.0 hoặc 8.0)
  requiredToComplete?: boolean;  // Bắt buộc hoàn thành đề để tính xong bài học
}

export interface LearnLesson {
  id: string;
  title: string;
  description: string;
  subject: string; // Toán, Vật lý, Hóa học, Sinh học, Ngữ văn, Lịch sử, Địa lí, Tin học, Tiếng Anh...
  grade: string;   // 10, 11, 12, ĐH, Tự do
  schoolYear?: string; // Niên khóa (ví dụ: 2024 - 2025, có thể để trống hoặc điền)
  authorCodeId: string;
  authorName: string;
  authorLcid: string;
  authorPhotoURL?: string;
  isPublic: boolean;
  coverImage?: string;
  tags?: string[];
  blocks: LearnContentBlock[];
  // Tùy chọn hiển thị nguyên file đính kèm (DOCX / PPTX / PDF)
  originalDocument?: {
    fileUrl: string; // URL hoặc data-URL (Base64)
    fileName: string;
    fileType: 'pdf' | 'docx' | 'pptx' | 'doc' | 'ppt';
    fileSize?: number;
    displayMode: 'embed' | 'blocks' | 'both'; // embed: chỉ đọc file gốc, blocks: chỉ đọc khối biên soạn, both: hiển thị cả hai với tab chuyển đổi
    allowDownload?: boolean; // Cho phép học sinh tải tệp gốc về máy hay không (mặc định: false)
  };
  allowDownload?: boolean; // Cho phép học sinh In / Xuất PDF nội dung bài học canvas hay không (mặc định: false)
  // Danh sách đề thi / bài tập củng cố liên kết từ /exam
  attachedExams?: AttachedExamConfig[];
  viewsCount?: number;
  likesCount?: number;
  commentsCount?: number;
  isVerified?: boolean;
  verifiedAt?: any;
  verifiedBy?: string;
  isHot?: boolean;
  isHidden?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface TeacherAiAssistantMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  suggestedBlocks?: LearnContentBlock[];
  createdAt: number;
}
