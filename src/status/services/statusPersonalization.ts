/**
 * Hệ thống cá nhân hóa Status LC
 * Lưu trữ preferences trong localStorage — không cần Firestore
 */

export interface StatusPersonalization {
  /** Layout bảng tin: single (1 cột) | compact (nhỏ gọn hơn) */
  feedLayout: 'single' | 'compact';
  /** Kích thước chữ nội dung bài viết */
  fontSize: 'sm' | 'base' | 'lg';
  /** Hiển thị lượt xem trên card */
  showViewCount: boolean;
  /** Hiển thị banner @LCAI gợi ý */
  showLCAIBanner: boolean;
  /** Tự động mở comments khi vào bài từ link */
  autoExpandComments: boolean;
  /** Màu accent cá nhân (hex hoặc preset key) */
  accentColor: 'blue' | 'purple' | 'emerald' | 'rose' | 'amber';
  /** Hiển thị ảnh bìa trang cá nhân */
  showCoverPhoto: boolean;
  /** Ẩn bài của chính mình khỏi feed chung */
  hideOwnPosts: boolean;
}

const STORAGE_KEY = 'lc_status_prefs_v1';

export const STATUS_DEFAULTS: StatusPersonalization = {
  feedLayout: 'single',
  fontSize: 'base',
  showViewCount: true,
  showLCAIBanner: true,
  autoExpandComments: false,
  accentColor: 'blue',
  showCoverPhoto: true,
  hideOwnPosts: false,
};

export function loadStatusPrefs(): StatusPersonalization {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...STATUS_DEFAULTS };
    return { ...STATUS_DEFAULTS, ...JSON.parse(raw) };
  } catch {
    return { ...STATUS_DEFAULTS };
  }
}

export function saveStatusPrefs(prefs: Partial<StatusPersonalization>): StatusPersonalization {
  const current = loadStatusPrefs();
  const updated = { ...current, ...prefs };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {}
  return updated;
}

export function resetStatusPrefs(): StatusPersonalization {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {}
  return { ...STATUS_DEFAULTS };
}

export const ACCENT_COLORS: Record<StatusPersonalization['accentColor'], {
  bg: string; text: string; border: string; ring: string; label: string;
}> = {
  blue:    { bg: 'bg-blue-600',    text: 'text-blue-600',    border: 'border-blue-400',    ring: 'ring-blue-500',    label: 'Xanh dương' },
  purple:  { bg: 'bg-purple-600',  text: 'text-purple-600',  border: 'border-purple-400',  ring: 'ring-purple-500',  label: 'Tím' },
  emerald: { bg: 'bg-emerald-600', text: 'text-emerald-600', border: 'border-emerald-400', ring: 'ring-emerald-500', label: 'Xanh lá' },
  rose:    { bg: 'bg-rose-600',    text: 'text-rose-600',    border: 'border-rose-400',    ring: 'ring-rose-500',    label: 'Hồng' },
  amber:   { bg: 'bg-amber-500',   text: 'text-amber-600',   border: 'border-amber-400',   ring: 'ring-amber-500',   label: 'Vàng' },
};
