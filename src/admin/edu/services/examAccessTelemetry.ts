/**
 * Dịch vụ thu thập thời gian thi chuẩn (Ngày/Tháng/Năm + Giờ:Phút:Giây),
 * địa chỉ IP truy cập, vị trí địa lý theo IP và thông tin thiết bị trình duyệt.
 * Có cache & timeout ngắn để hoàn toàn nhẹ máy học sinh và không làm gián đoạn phòng thi.
 */

export interface ExamDateTimeParts {
  epochMs: number;
  examDate: string; // dd/MM/yyyy
  examTime: string; // HH:mm:ss
  examDateTime: string; // dd/MM/yyyy HH:mm:ss
}

export interface ClientIpAccessEntry {
  ip: string;
  location: string;
  isp?: string;
  timezone?: string;
  seenAtText: string;
  seenAtMs: number;
}

export interface ClientAccessTelemetry {
  clientIp: string;
  ipLocation: string;
  ipIsp: string;
  ipTimezone: string;
  browserTimezone: string;
  timezoneMismatch: boolean;
  deviceSummary: string;
  userAgent: string;
  resolvedAtMs: number;
}

const ACCESS_CACHE_KEY = 'lc_exam_access_telemetry_v1';
const CACHE_TTL_MS = 5 * 60 * 1000;
let inflightPromise: Promise<ClientAccessTelemetry> | null = null;

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/**
 * Định dạng chuẩn ngày tháng năm & giờ thi (dd/MM/yyyy HH:mm:ss).
 */
export function formatExamDateTimeParts(epochMs = Date.now()): ExamDateTimeParts {
  const safeMs = Number.isFinite(epochMs) && epochMs > 0 ? epochMs : Date.now();
  const d = new Date(safeMs);
  const examDate = `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
  const examTime = `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
  return {
    epochMs: safeMs,
    examDate,
    examTime,
    examDateTime: `${examDate} ${examTime}`,
  };
}

/**
 * Chuẩn hóa chuỗi địa điểm từ city / region / country tránh trùng lặp (vd: "Hà Nội, Hà Nội, Việt Nam").
 */
export function formatIpLocationLabel(city?: string, region?: string, country?: string): string {
  const parts: string[] = [];
  const pushUnique = (raw?: string) => {
    const clean = String(raw || '').trim();
    if (!clean) return;
    const normalized = clean.toLowerCase();
    if (!parts.some((p) => p.toLowerCase() === normalized)) {
      parts.push(clean);
    }
  };
  pushUnique(city);
  pushUnique(region);
  pushUnique(country);
  return parts.length > 0 ? parts.join(', ') : 'Không xác định vị trí';
}

export function getClientDeviceSummary(): string {
  if (typeof navigator === 'undefined') return 'Không xác định';
  const ua = navigator.userAgent || '';
  let os = 'Khác';
  if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad|iOS/i.test(ua)) os = 'iOS';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'Trình duyệt';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';

  const res =
    typeof window !== 'undefined' && window.screen
      ? `${window.screen.width}×${window.screen.height}`
      : '';
  return res ? `${os} • ${browser} (${res})` : `${os} • ${browser}`;
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 3500): Promise<any> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = setTimeout(() => controller?.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      signal: controller?.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Truy xuất IP & địa điểm theo IP với cache phiên và cơ chế fallback nhiều nguồn.
 * Không bao giờ ném lỗi làm gián đoạn phiên thi.
 */
export async function resolveClientAccessTelemetry(
  forceRefresh = false
): Promise<ClientAccessTelemetry> {
  const browserTimezone = (() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    } catch {
      return '';
    }
  })();

  if (!forceRefresh && typeof sessionStorage !== 'undefined') {
    try {
      const cachedRaw = sessionStorage.getItem(ACCESS_CACHE_KEY);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw) as ClientAccessTelemetry;
        if (cached?.clientIp && Date.now() - (cached.resolvedAtMs || 0) < CACHE_TTL_MS) {
          return cached;
        }
      }
    } catch {}
  }

  if (!forceRefresh && inflightPromise) return inflightPromise;

  inflightPromise = (async (): Promise<ClientAccessTelemetry> => {
    let clientIp = '';
    let ipLocation = '';
    let ipIsp = '';
    let ipTimezone = '';

    // 1. Nguồn chính: ipwho.is (hỗ trợ HTTPS, đầy đủ city/region/country/ISP/timezone)
    try {
      const data = await fetchJsonWithTimeout('https://ipwho.is/', 3500);
      if (data && data.success !== false && data.ip) {
        clientIp = String(data.ip).trim();
        ipLocation = formatIpLocationLabel(data.city, data.region, data.country);
        ipIsp = String(data.connection?.isp || data.connection?.org || '').trim();
        ipTimezone = String(data.timezone?.id || '').trim();
      }
    } catch {}

    // 2. Fallback: ipapi.co
    if (!clientIp) {
      try {
        const data = await fetchJsonWithTimeout('https://ipapi.co/json/', 3500);
        if (data && data.ip && !data.error) {
          clientIp = String(data.ip).trim();
          ipLocation = formatIpLocationLabel(data.city, data.region, data.country_name);
          ipIsp = String(data.org || '').trim();
          ipTimezone = String(data.timezone || '').trim();
        }
      } catch {}
    }

    // 3. Fallback tối giản lấy IP qua ipify
    if (!clientIp) {
      try {
        const data = await fetchJsonWithTimeout('https://api64.ipify.org?format=json', 3000);
        if (data?.ip) {
          clientIp = String(data.ip).trim();
          ipLocation = 'Chưa xác định vị trí địa lý';
        }
      } catch {}
    }

    const result: ClientAccessTelemetry = {
      clientIp: clientIp || 'Chưa xác định',
      ipLocation: ipLocation || 'Chưa xác định vị trí',
      ipIsp: ipIsp || 'Không rõ nhà mạng',
      ipTimezone,
      browserTimezone,
      timezoneMismatch: Boolean(ipTimezone && browserTimezone && ipTimezone !== browserTimezone),
      deviceSummary: getClientDeviceSummary(),
      userAgent: typeof navigator !== 'undefined' ? (navigator.userAgent || '').slice(0, 180) : '',
      resolvedAtMs: Date.now(),
    };

    if (typeof sessionStorage !== 'undefined' && clientIp) {
      try {
        sessionStorage.setItem(ACCESS_CACHE_KEY, JSON.stringify(result));
      } catch {}
    }
    return result;
  })().finally(() => {
    inflightPromise = null;
  });

  return inflightPromise;
}

/**
 * Cập nhật danh sách lịch sử IP truy cập trong phiên thi & phát hiện đổi IP giữa chừng.
 */
export function mergeClientIpHistory(
  existing: ClientIpAccessEntry[] | undefined,
  current: ClientAccessTelemetry,
  nowMs = Date.now()
): { history: ClientIpAccessEntry[]; ipChanged: boolean; previousIp?: string } {
  const list = Array.isArray(existing) ? [...existing] : [];
  if (!current.clientIp || current.clientIp === 'Chưa xác định') {
    return { history: list, ipChanged: false };
  }

  const dt = formatExamDateTimeParts(nowMs);
  const existingIdx = list.findIndex((item) => item.ip === current.clientIp);
  if (existingIdx >= 0) {
    return { history: list, ipChanged: false };
  }

  const previousIp = list.length > 0 ? list[list.length - 1].ip : undefined;
  list.push({
    ip: current.clientIp,
    location: current.ipLocation,
    isp: current.ipIsp,
    timezone: current.ipTimezone || undefined,
    seenAtText: dt.examDateTime,
    seenAtMs: nowMs,
  });

  return {
    history: list.slice(-10),
    ipChanged: Boolean(previousIp && previousIp !== current.clientIp),
    previousIp,
  };
}
