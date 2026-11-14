export interface SlotItem {
  subject: string; // Tên môn (luôn lưu chuỗi thuần để phiên bản cũ đọc được)
  teacher: string; // Tên giáo viên (luôn lưu chuỗi thuần để phiên bản cũ đọc được)
  room?: string;   // Phòng học (nếu có)
  linkId?: string; // Mã liên kết môn với giáo viên (khi được chọn/liên kết từ thư viện)
}

export interface BreakTime {
  id: string;
  name: string; // Tên giờ ra chơi
  period: 'morning' | 'afternoon';
  afterSlot: number;
  startTime?: string;
  endTime?: string;
}

export interface ExtraClassItem {
  id: string;
  text?: string;        // Fallback backward compatibility
  startTime?: string;   // Giờ vào học (vd: 17:30)
  endTime?: string;     // Giờ về (vd: 19:00)
  subject?: string;     // Môn học (vd: Toán)
  teacher?: string;     // Giáo viên (vd: Thầy Nam)
  details?: string;     // Chi tiết (phòng học, bài tập...)
}

export interface DayNoteItem {
  id: string;
  content: string;
}

export interface DayColumnData {
  note: string; // Raw / legacy joined string
  notes?: DayNoteItem[]; // Danh sách các dòng ghi chú phân cách bằng gạch kẻ nét đứt
  extraClasses: ExtraClassItem[]; // Lịch học thêm
  date?: string; // Thuộc tính ngày cụ thể (vd: 2026-10-26)
}

export type TimetableRole = 'owner' | 'edit' | 'comment' | 'view' | 'none';

export interface Collaborator {
  ndid: string;
  uid?: string;
  name?: string;
  photoURL?: string;
  role: 'view' | 'comment' | 'edit';
  addedAt?: string;
}

export interface TimetableComment {
  id: string;
  uid: string;
  ndid: string;
  authorName: string;
  authorPhoto: string;
  content: string;
  createdAt: any;
}

export interface PresenceUser {
  sessionId: string;
  uid: string;
  ndid: string;
  name: string;
  photoURL: string;
  role: string;
  lastActive: number;
}

export interface TimetableWeekData {
  grid: Record<string, SlotItem>; // Key: `${dayIndex}-${period}-${slotNum}`
  dayData: Record<number, DayColumnData>; // Day index 0..6
  startDate?: string; // Ngày bắt đầu tuần (YYYY-MM-DD)
  endDate?: string;   // Ngày kết thúc tuần (YYYY-MM-DD)
  title?: string;     // Tên riêng của tuần
  sourceTimetableId?: string;    // Mã TKB nguồn nếu được gộp từ TKB khác
  sourceTimetableTitle?: string; // Tên TKB nguồn nếu gộp
  morningSlotsCount?: number;    // Thuộc tính riêng của tuần nếu khác cấu hình chung
  afternoonSlotsCount?: number;
  slotTimes?: Record<string, { startTime: string; endTime: string }>;
  breakTimes?: BreakTime[];
}

export interface TimetableData {
  id: string; // ID cố định máy chủ cấp (tối thiểu 6 ký tự ngẫu nhiên [a-zA-Z0-9] phân biệt hoa thường)
  customId?: string; // Mã thời khóa biểu tùy chỉnh (dùng cho link biến động theo người dùng /edu/timetable/:ndid/:customId)
  title: string; // Tên TKB
  school: string; // Trường
  gradeClass: string; // Lớp
  schoolYear: string; // Năm học
  startWeek: number | string; // Tuần bắt đầu
  endWeek: number | string; // Tuần kết thúc
  startDate: string; // Ngày bắt đầu
  endDate: string; // Ngày kết thúc
  morningSlotsCount: number; // Số tiết sáng
  afternoonSlotsCount: number; // Số tiết chiều
  slotTimes: Record<string, { startTime: string; endTime: string }>;
  breakTimes: BreakTime[];
  grid: Record<string, SlotItem>; // Default / Legacy grid
  dayData: Record<number, DayColumnData>; // Default / Legacy dayData
  
  // Multi-week data structure
  weeks?: Record<number, TimetableWeekData>; // Tuần 1, Tuần 2, Tuần 3...
  activeWeek?: number; // Tuần đang hiển thị

  // Column widths (synced to Firestore for cross-device consistency)
  colWidths?: {
    slot: number;        // Độ rộng cột Tiết (px)
    days: number[];      // Độ rộng 7 cột Thứ (px)
  };
  
  // User ownership and sharing
  ownerUid?: string;
  ownerNdid?: string;
  ownerName?: string;
  ownerPhotoURL?: string;
  isPublic?: boolean;
  collaborators?: Collaborator[];
  sharedNdids?: string[];
  
  updatedAt?: any;
  createdAt?: any;
}

export interface CurrentUser {
  uid: string;
  ndid: string;
  displayName: string;
  photoURL: string;
  role?: string;
  eduRole?: string;
}

// Preset library: Subjects, Teachers, and Linked pairs
export interface PresetSubject {
  id: string;
  name: string;
  color?: string; // Theme color (blue, emerald, purple, amber, rose, sky, indigo)
}

export interface PresetTeacher {
  id: string;
  name: string;
  phone?: string;
}

export interface SubjectTeacherLink {
  id: string;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  color?: string;
}

export interface UserTimetablePresets {
  subjects: PresetSubject[];
  teachers: PresetTeacher[];
  links: SubjectTeacherLink[];
}
