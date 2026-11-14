/**
 * LC Edu - Avatar Helper Utility
 * 
 * Tạo avatar mặc định đẹp, chuyên nghiệp dựa trên tên người dùng (initials / UI Avatar)
 * hoặc SVG inline mang màu sắc đồng bộ, loại bỏ triệt để việc nhầm lẫn với Logo của LC Edu.
 */

const AVATAR_BG_COLORS = [
  '#0284c7', // Sky Blue
  '#2563eb', // Royal Blue
  '#4f46e5', // Indigo
  '#7c3aed', // Purple
  '#059669', // Emerald
  '#0d9488', // Teal
  '#d97706', // Amber
  '#e11d48', // Rose
];

/**
 * Lấy ký tự đại diện (chữ cái đầu) từ tên hoặc LCID
 */
export function getInitials(nameOrLcid?: string | null): string {
  if (!nameOrLcid) return 'LC';
  const clean = String(nameOrLcid).trim();
  if (!clean) return 'LC';

  // Tách theo khoảng trắng lấy chữ cái đầu
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    const first = parts[0].charAt(0).toUpperCase();
    const last = parts[parts.length - 1].charAt(0).toUpperCase();
    return `${first}${last}`;
  }
  return clean.slice(0, 2).toUpperCase();
}

/**
 * Chọn màu nền đồng bộ theo hash của chuỗi đầu vào
 */
export function getAvatarColor(seed?: string | null): string {
  if (!seed) return AVATAR_BG_COLORS[0];
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash |= 0;
  }
  const index = Math.abs(hash) % AVATAR_BG_COLORS.length;
  return AVATAR_BG_COLORS[index];
}

/**
 * Sinh data URI SVG avatar dạng initials nếu người dùng chưa có ảnh đại diện
 */
export function generateInitialsAvatar(nameOrLcid?: string | null): string {
  const text = getInitials(nameOrLcid);
  const bgColor = getAvatarColor(nameOrLcid || 'LC');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
    <rect width="100" height="100" rx="50" fill="${bgColor}"/>
    <text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle" fill="#ffffff" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="38" font-weight="700" letter-spacing="1">${text}</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/**
 * Trả về ảnh đại diện chuẩn:
 * - Nếu user có photoURL hợp lệ (và không phải logo của trang): dùng photoURL.
 * - Nếu không có hoặc đang trỏ vào logo.svg / logo.png: tự động fallback sang avatar cá nhân hóa (initials).
 */
export function getUserAvatarUrl(photoURL?: string | null, nameOrLcid?: string | null): string {
  if (photoURL && typeof photoURL === 'string') {
    const trimmed = photoURL.trim();
    if (
      trimmed &&
      !trimmed.includes('/assets/images/logo.') &&
      !trimmed.endsWith('logo.svg') &&
      !trimmed.endsWith('logo.png')
    ) {
      return trimmed;
    }
  }

  return generateInitialsAvatar(nameOrLcid);
}
