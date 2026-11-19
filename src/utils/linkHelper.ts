/**
 * LC Edu — Link Helper Utility
 * 
 * Chuẩn hóa nhận diện URL, link nội bộ LC Edu, và auto-link hóa các chuỗi văn bản thuần / HTML.
 * Đảm bảo:
 * 1. Nhận diện link đầy đủ: https://, http://, www., và các đường dẫn tương đối của LC Edu (/learn, /exam, /timetable...).
 * 2. Chuyển đổi tên trang và link thành thẻ <a> có thể bấm trực tiếp để truy cập.
 * 3. Chuẩn hóa link web chính thức: https://lceduvn.web.app.
 */

export const LC_EDU_OFFICIAL_DOMAIN = 'https://lceduvn.web.app';

export interface LCEduPageInfo {
  name: string;
  path: string;
  url: string;
  description: string;
}

export const LC_EDU_PAGES: Record<string, LCEduPageInfo> = {
  home: {
    name: 'Trang chủ LC Edu',
    path: '/',
    url: `${LC_EDU_OFFICIAL_DOMAIN}/`,
    description: 'Trang chủ chính thức của nền tảng giáo dục LC Edu',
  },
  status: {
    name: 'Mạng xã hội Status LC',
    path: '/status',
    url: `${LC_EDU_OFFICIAL_DOMAIN}/status`,
    description: 'Mạng xã hội học tập trao đổi, thảo luận và tag @LCAI trợ giúp',
  },
  learn: {
    name: 'Studio Bài học LC Edu',
    path: '/learn',
    url: `${LC_EDU_OFFICIAL_DOMAIN}/learn`,
    description: 'Soạn thảo, đọc bài giảng tương tác và tài liệu số hóa',
  },
  exam: {
    name: 'Khảo thí & Luyện thi LC Edu',
    path: '/exam',
    url: `${LC_EDU_OFFICIAL_DOMAIN}/exam`,
    description: 'Hệ thống ngân hàng câu hỏi và phòng thi chuẩn GDPT 2018',
  },
  timetable: {
    name: 'Thời khóa biểu AI LC Edu',
    path: '/timetable',
    url: `${LC_EDU_OFFICIAL_DOMAIN}/timetable`,
    description: 'Công cụ xếp lịch học và trích xuất thời khóa biểu thông minh',
  },
  physicsLab: {
    name: 'Phòng thí nghiệm Vật lý Ảo LC Edu',
    path: '/physics-lab',
    url: `${LC_EDU_OFFICIAL_DOMAIN}/physics-lab`,
    description: 'Mô phỏng thí nghiệm cơ học, sóng và điện từ trực quan',
  },
  settings: {
    name: 'Cài đặt Tài khoản LC Edu',
    path: '/settings',
    url: `${LC_EDU_OFFICIAL_DOMAIN}/settings`,
    description: 'Quản lý thông tin hồ sơ, bảo mật LCID và giao diện',
  },
};

/**
 * Tự động tìm và bao bọc các URL / đường dẫn web trong đoạn văn bản thành liên kết có thể nhấp được
 * Bảo toàn các thẻ HTML hiện có (đặc biệt là thẻ <a>) để không bao bọc trùng lặp.
 */
export function autolinkPlainText(text: string): string {
  if (!text) return '';

  // Phân tách văn bản theo các thẻ HTML hiện có để chỉ xử lý trên text thuần
  const parts = text.split(/(<[^>]+>)/g);
  let inAnchorTag = false;

  return parts
    .map((part) => {
      // Nếu là thẻ mở <a> hoặc đóng </a>
      if (/^<a\b/i.test(part)) {
        inAnchorTag = true;
        return part;
      }
      if (/^<\/a>/i.test(part)) {
        inAnchorTag = false;
        return part;
      }
      if (part.startsWith('<') && part.endsWith('>')) {
        return part;
      }

      // Nếu đang nằm trong thẻ <a>, không bọc thêm link
      if (inAnchorTag) {
        return part;
      }

      // 1. Xử lý link https:// và http://
      let processed = part.replace(/(https?:\/\/[^\s<>"'()]+)/gi, (match) => {
        let cleanUrl = match;
        let trailingPunctuation = '';
        while (/[.,;:!?]$/.test(cleanUrl)) {
          trailingPunctuation = cleanUrl.slice(-1) + trailingPunctuation;
          cleanUrl = cleanUrl.slice(0, -1);
        }
        return `<a href="${cleanUrl}" target="_blank" rel="noopener noreferrer" class="text-blue-600 hover:text-blue-700 underline font-semibold break-all inline-flex items-center gap-0.5">${cleanUrl}</a>${trailingPunctuation}`;
      });

      // 2. Xử lý www.example.com
      processed = processed.replace(/(^|[\s(])(www\.[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+[^\s<>"'()]*)/gi, (_match, prefix, url) => {
        let cleanUrl = url;
        let trailingPunctuation = '';
        while (/[.,;:!?]$/.test(cleanUrl)) {
          trailingPunctuation = cleanUrl.slice(-1) + trailingPunctuation;
          cleanUrl = cleanUrl.slice(0, -1);
        }
        return `${prefix}<a href="https://${cleanUrl}" target="_blank" rel="noopener noreferrer" class="text-blue-600 hover:text-blue-700 underline font-semibold break-all inline-flex items-center gap-0.5">${cleanUrl}</a>${trailingPunctuation}`;
      });

      return processed;
    })
    .join('');
}

/**
 * Trả về chuỗi Markdown link chuẩn đầy đủ tên trang và URL chính thức
 * Ví dụ: formatOfficialPageLink('learn') => "[Studio Bài học](https://lceduvn.web.app/learn) (https://lceduvn.web.app/learn)"
 */
export function formatOfficialPageLink(pageKey: keyof typeof LC_EDU_PAGES): string {
  const p = LC_EDU_PAGES[pageKey];
  if (!p) return '';
  return `[${p.name}](${p.url}) (${p.url})`;
}
