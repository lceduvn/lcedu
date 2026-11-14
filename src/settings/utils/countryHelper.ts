import { CountryInfo } from '../types';

export const COUNTRY_CODE_MAP: Record<string, string> = {
  vn: 'Việt Nam',
  us: 'Hoa Kỳ',
  jp: 'Nhật Bản',
  kr: 'Hàn Quốc',
  gb: 'Vương quốc Anh',
  fr: 'Pháp',
  de: 'Đức',
  au: 'Úc',
  ca: 'Canada',
  sg: 'Singapore',
  th: 'Thái Lan',
  cn: 'Trung Quốc',
  un: 'Quốc tế',
};

export const COUNTRY_OPTIONS = [
  { value: 'Việt Nam 🇻🇳', label: '🇻🇳 Việt Nam', code: 'vn', name: 'Việt Nam' },
  { value: 'Hoa Kỳ 🇺🇸', label: '🇺🇸 Hoa Kỳ', code: 'us', name: 'Hoa Kỳ' },
  { value: 'Nhật Bản 🇯🇵', label: '🇯🇵 Nhật Bản', code: 'jp', name: 'Nhật Bản' },
  { value: 'Hàn Quốc 🇰🇷', label: '🇰🇷 Hàn Quốc', code: 'kr', name: 'Hàn Quốc' },
  { value: 'Vương quốc Anh 🇬🇧', label: '🇬🇧 Vương quốc Anh', code: 'gb', name: 'Vương quốc Anh' },
  { value: 'Pháp 🇫🇷', label: '🇫🇷 Pháp', code: 'fr', name: 'Pháp' },
  { value: 'Đức 🇩🇪', label: '🇩🇪 Đức', code: 'de', name: 'Đức' },
  { value: 'Úc 🇦🇺', label: '🇦🇺 Úc', code: 'au', name: 'Úc' },
  { value: 'Canada 🇨🇦', label: '🇨🇦 Canada', code: 'ca', name: 'Canada' },
  { value: 'Singapore 🇸🇬', label: '🇸🇬 Singapore', code: 'sg', name: 'Singapore' },
  { value: 'Thái Lan 🇹🇭', label: '🇹🇭 Thái Lan', code: 'th', name: 'Thái Lan' },
  { value: 'Trung Quốc 🇨🇳', label: '🇨🇳 Trung Quốc', code: 'cn', name: 'Trung Quốc' },
  { value: 'Khác 🌐', label: '🌐 Quốc gia khác', code: 'un', name: 'Quốc tế' },
];

export function parseCountryInfo(rawNat?: string): CountryInfo {
  if (!rawNat) {
    return { code: 'vn', name: 'Việt Nam', flagUrl: 'https://flagcdn.com/w40/vn.png' };
  }

  if (rawNat.includes('|')) {
    const [c, n] = rawNat.split('|');
    return {
      code: c,
      name: n,
      flagUrl: c === 'un' ? '/assets/images/logo.png' : `https://flagcdn.com/w40/${c}.png`,
    };
  }

  const low = rawNat.toLowerCase();
  for (const [code, name] of Object.entries(COUNTRY_CODE_MAP)) {
    if (low.includes(name.toLowerCase()) || low.includes(code)) {
      return {
        code,
        name,
        flagUrl: code === 'un' ? '/assets/images/logo.png' : `https://flagcdn.com/w40/${code}.png`,
      };
    }
  }

  const cleanName = rawNat.replace(/[\u{1F1E6}-\u{1F1FF}🌐]/gu, '').trim() || 'Việt Nam';
  return { code: 'vn', name: cleanName, flagUrl: 'https://flagcdn.com/w40/vn.png' };
}
