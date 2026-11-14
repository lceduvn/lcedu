/**
 * Hệ thống cá nhân hóa bài kiểm tra (Exam)
 * Lưu trữ preferences trong localStorage — không cần Firestore
 */

export interface ExamPersonalization {
  /** Kích thước chữ nội dung câu hỏi */
  fontSize: 'sm' | 'base' | 'lg';
  /** Giao diện tối / sáng / theo hệ thống */
  theme: 'light' | 'dark' | 'system';
  /** Hiển thị đồng hồ đếm ngược */
  showTimer: boolean;
  /** Cảnh báo khi còn N giây (giây) */
  warnAtSeconds: number;
  /** Chế độ thu gọn — ẩn ảnh lớn, thu nhỏ màn hình */
  compactMode: boolean;
  /** Tô màu xanh câu đúng / đỏ câu sai khi xem kết quả */
  highlightCorrect: boolean;
  /** Tự động cuộn đến câu hỏi kế tiếp */
  autoScrollNext: boolean;
}

const STORAGE_KEY = 'lc_exam_prefs_v1';

export const EXAM_DEFAULTS: ExamPersonalization = {
  fontSize: 'base',
  theme: 'light',
  showTimer: true,
  warnAtSeconds: 60,
  compactMode: false,
  highlightCorrect: true,
  autoScrollNext: false,
};

export function loadExamPrefs(): ExamPersonalization {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...EXAM_DEFAULTS };
    return { ...EXAM_DEFAULTS, ...JSON.parse(raw) };
  } catch {
    return { ...EXAM_DEFAULTS };
  }
}

export function saveExamPrefs(prefs: Partial<ExamPersonalization>): ExamPersonalization {
  const current = loadExamPrefs();
  const updated = { ...current, ...prefs };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {}
  return updated;
}

export function resetExamPrefs(): ExamPersonalization {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {}
  return { ...EXAM_DEFAULTS };
}

/** Lấy class Tailwind theo fontSize preference */
export function examFontSizeClass(prefs: ExamPersonalization): string {
  switch (prefs.fontSize) {
    case 'sm': return 'text-sm';
    case 'lg': return 'text-lg';
    default: return 'text-base';
  }
}

/** Lấy class nền tối/sáng */
export function examThemeBg(prefs: ExamPersonalization): string {
  if (prefs.theme === 'dark') return 'bg-gray-900 text-gray-100';
  return 'bg-[#f0f7ff] text-slate-900';
}
