import type { EduCategoriesConfig } from '../types';

/**
 * Bảng ánh xạ mã chuẩn mặc định toàn hệ thống cho Môn học và Loại bài kiểm tra
 */
export const DEFAULT_SUBJECT_CODE_MAP: Record<string, string> = {
  toan: 'Toán học',
  toanhoc: 'Toán học',
  toan_hoc: 'Toán học',
  math: 'Toán học',
  ly: 'Vật lí',
  vatly: 'Vật lí',
  vat_ly: 'Vật lí',
  vatli: 'Vật lí',
  vat_li: 'Vật lí',
  phys: 'Vật lí',
  hoa: 'Hóa học',
  hoahoc: 'Hóa học',
  hoa_hoc: 'Hóa học',
  chem: 'Hóa học',
  sinh: 'Sinh học',
  sinhhoc: 'Sinh học',
  sinh_hoc: 'Sinh học',
  bio: 'Sinh học',
  tin: 'Tin học',
  tinhoc: 'Tin học',
  tin_hoc: 'Tin học',
  it: 'Tin học',
  cs: 'Tin học',
  anh: 'Tiếng Anh',
  tienganh: 'Tiếng Anh',
  tieng_anh: 'Tiếng Anh',
  eng: 'Tiếng Anh',
  english: 'Tiếng Anh',
  van: 'Ngữ văn',
  nguvan: 'Ngữ văn',
  ngu_van: 'Ngữ văn',
  lit: 'Ngữ văn',
  su: 'Lịch sử',
  lichsu: 'Lịch sử',
  lich_su: 'Lịch sử',
  hist: 'Lịch sử',
  dia: 'Địa lí',
  diali: 'Địa lí',
  dia_li: 'Địa lí',
  diali_2: 'Địa lí',
  geo: 'Địa lí',
  gdcd: 'GDCD',
  gdktpl: 'GDCD',
  gdkt_pl: 'GDCD',
  cn: 'Công nghệ',
  congnghe: 'Công nghệ',
  cong_nghe: 'Công nghệ',
  khtn: 'Khoa học tự nhiên',
  khoahoctunhien: 'Khoa học tự nhiên',
  lsdl: 'Lịch sử và Địa lí',
};

export const DEFAULT_EXAM_TYPE_CODE_MAP: Record<string, string> = {
  tx: 'Kiểm tra thường xuyên (15p)',
  '15m': 'Kiểm tra thường xuyên (15p)',
  gk: 'Kiểm tra định kỳ (1 tiết / Giữa kỳ)',
  '45m': 'Kiểm tra định kỳ (1 tiết / Giữa kỳ)',
  ck: 'Kiểm tra cuối kỳ',
  ontap: 'Ôn tập rèn luyện',
  thithu: 'Thi thử tốt nghiệp THPT',
  kscl: 'Khảo sát chất lượng',
  hsa: 'ĐGNL ĐHQGHN (HSA)',
  apt: 'ĐGNL ĐHQG-HCM (APT)',
  tsa: 'ĐGTD ĐHBK Hà Nội (TSA)',
  hsg: 'Học sinh giỏi / Olympic',
  dau_tri: 'Đấu trí trực tiếp (Quiz LC)',
};

/**
 * Phân giải mã môn (ví dụ: 'toan') sang tên đầy đủ (ví dụ: 'Toán học')
 */
export function resolveSubjectName(codeOrName: string, categories?: EduCategoriesConfig): string {
  if (!codeOrName) return 'Toán học';
  const clean = codeOrName.trim();
  const lower = clean.toLowerCase();

  // 1. Tra trong categories do Admin cấu hình (nếu có)
  if (categories && Array.isArray(categories.subjects)) {
    for (const s of categories.subjects) {
      if (typeof s === 'string') {
        if (s.toLowerCase() === lower) return s;
      } else if (typeof s === 'object' && s !== null) {
        const item = s as any;
        if (item.code?.toLowerCase() === lower) return item.name || item.code;
        if (item.name?.toLowerCase() === lower) return item.name;
      }
    }
  }

  // 2. Tra bảng map mặc định
  if (DEFAULT_SUBJECT_CODE_MAP[lower]) {
    return DEFAULT_SUBJECT_CODE_MAP[lower];
  }

  // 3. Tra cứu mềm dẻo theo từ khóa
  if (lower.includes('toan')) return 'Toán học';
  if (lower.includes('ly') || lower.includes('vật')) return 'Vật lí';
  if (lower.includes('hoa') || lower.includes('hóa')) return 'Hóa học';
  if (lower.includes('sinh')) return 'Sinh học';
  if (lower.includes('tin')) return 'Tin học';
  if (lower.includes('anh') || lower.includes('eng')) return 'Tiếng Anh';
  if (lower.includes('van') || lower.includes('văn')) return 'Ngữ văn';
  if (lower.includes('su') || lower.includes('sử')) return 'Lịch sử';
  if (lower.includes('dia') || lower.includes('địa')) return 'Địa lí';
  if (lower.includes('gdcd') || lower.includes('công dân') || lower.includes('kinh tế')) return 'GDCD';
  if (lower.includes('công nghệ') || lower === 'cn') return 'Công nghệ';
  if (lower.includes('khtn') || lower.includes('tự nhiên')) return 'Khoa học tự nhiên';

  return clean;
}

/**
 * Chuyển tên môn đầy đủ (ví dụ: 'Toán học') sang mã viết tắt chuẩn (ví dụ: 'toan')
 */
export function toSubjectCode(nameOrCode: string, _categories?: EduCategoriesConfig): string {
  if (!nameOrCode) return 'toan';
  const clean = nameOrCode.trim();
  const lower = clean.toLowerCase();

  // Tra cứu theo map
  for (const [code, fullName] of Object.entries(DEFAULT_SUBJECT_CODE_MAP)) {
    if (fullName.toLowerCase() === lower || code === lower) {
      return code.split('_')[0]; // Chuẩn hóa về mã gốc (ví dụ: 'toan_hoc' -> 'toan')
    }
  }

  // Nhận diện theo từ khóa
  if (lower.includes('toán') || lower.includes('toan')) return 'toan';
  if (lower.includes('lý') || lower.includes('lí') || lower.includes('ly')) return 'ly';
  if (lower.includes('hóa') || lower.includes('hoa')) return 'hoa';
  if (lower.includes('sinh')) return 'sinh';
  if (lower.includes('tin')) return 'tin';
  if (lower.includes('anh') || lower.includes('eng')) return 'anh';
  if (lower.includes('văn') || lower.includes('van')) return 'van';
  if (lower.includes('sử') || lower.includes('su')) return 'su';
  if (lower.includes('địa') || lower.includes('dia')) return 'dia';
  if (lower.includes('gdcd') || lower.includes('công dân')) return 'gdcd';
  if (lower.includes('công nghệ') || lower === 'cn') return 'cn';
  if (lower.includes('khtn') || lower.includes('tự nhiên')) return 'khtn';

  return lower
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '') || 'toan';
}

/**
 * Phân giải mã loại bài kiểm tra sang tên đầy đủ
 */
export function resolveExamTypeName(codeOrName: string, categories?: EduCategoriesConfig): string {
  if (!codeOrName) return 'Kiểm tra định kỳ (1 tiết / Giữa kỳ)';
  const clean = codeOrName.trim();
  const lower = clean.toLowerCase();

  if (categories && Array.isArray(categories.examTypes)) {
    for (const t of categories.examTypes) {
      if (typeof t === 'string') {
        if (t.toLowerCase() === lower) return t;
      } else if (typeof t === 'object' && t !== null) {
        const item = t as any;
        if (item.code?.toLowerCase() === lower) return item.name || item.code;
        if (item.name?.toLowerCase() === lower) return item.name;
      }
    }
  }

  if (DEFAULT_EXAM_TYPE_CODE_MAP[lower]) {
    return DEFAULT_EXAM_TYPE_CODE_MAP[lower];
  }

  if (lower.includes('thường xuyên') || lower === 'tx' || lower === '15m') return 'Kiểm tra thường xuyên (15p)';
  if (lower.includes('giữa') || lower === 'gk' || lower === '45m' || lower.includes('định kỳ')) return 'Kiểm tra định kỳ (1 tiết / Giữa kỳ)';
  if (lower.includes('cuối') || lower === 'ck') return 'Kiểm tra cuối kỳ';
  if (lower.includes('thử') || lower.includes('tốt nghiệp') || lower === 'thithu') return 'Thi thử tốt nghiệp THPT';

  return clean;
}

/**
 * Chuyển tên loại đề sang mã viết tắt chuẩn
 */
export function toExamTypeCode(nameOrCode: string, _categories?: EduCategoriesConfig): string {
  if (!nameOrCode) return 'gk';
  const clean = nameOrCode.trim();
  const lower = clean.toLowerCase();

  for (const [code, fullName] of Object.entries(DEFAULT_EXAM_TYPE_CODE_MAP)) {
    if (fullName.toLowerCase() === lower || code === lower) {
      return code;
    }
  }

  if (lower.includes('15') || lower.includes('thường xuyên') || lower === 'tx') return 'tx';
  if (lower.includes('giữa') || lower.includes('định kỳ') || lower === 'gk' || lower === '45m') return 'gk';
  if (lower.includes('cuối') || lower === 'ck') return 'ck';
  if (lower.includes('thử') || lower === 'thithu') return 'thithu';
  if (lower.includes('khảo sát') || lower === 'kscl') return 'kscl';

  return 'gk';
}

/**
 * Phân giải khối lớp (ví dụ: '12' -> 'Lớp 12')
 */
export function resolveGradeName(codeOrName: string): string {
  if (!codeOrName) return 'Lớp 12';
  const clean = codeOrName.trim();
  if (/^\d+$/.test(clean)) {
    return `Lớp ${clean}`;
  }
  return clean;
}

/**
 * Chuyển khối lớp sang mã số ngắn (ví dụ: 'Lớp 12' -> '12')
 */
export function toGradeCode(gradeOrName: string): string {
  if (!gradeOrName) return '12';
  const match = gradeOrName.match(/\d+/);
  return match ? match[0] : gradeOrName.trim();
}
