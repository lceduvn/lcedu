/**
 * LC Edu — LCAI Core API Client Service
 * Viết hoàn toàn bằng TypeScript, chuyển đổi 100% từ api-service.js sang src/services/lcaiApiService.ts.
 */

export interface LCAIGenerationConfig {
  temperature?: number;
  topP?: number;
  topK?: number;
  maxOutputTokens?: number;
  responseMimeType?: string;
}

export interface LCAIPart {
  text?: string;
  inlineData?: {
    mimeType: string;
    data: string;
  };
}

export interface LCAIContent {
  role: 'user' | 'model';
  parts: LCAIPart[];
}

export interface LCAICallPayload {
  contents?: LCAIContent[];
  prompt?: string;
  context?: string;
  model?: string;
  generationConfig?: LCAIGenerationConfig;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export class LCAIRateLimitError extends Error {
  retryAfterMs: number;
  constructor(message: string, retryAfterMs: number = 1000) {
    super(message);
    this.name = 'LCAIRateLimitError';
    this.retryAfterMs = retryAfterMs;
  }
}

export const DEFAULT_GEMINI_PROXY_URL = 'https://proxy.lcedu-vn.workers.dev';

export function getGeminiProxyUrl(): string {
  const envUrl = (import.meta as any)?.env?.VITE_GEMINI_PROXY_URL;
  return (typeof envUrl === 'string' && envUrl.trim()) ? envUrl.trim().replace(/\/+$/, '') : DEFAULT_GEMINI_PROXY_URL;
}

export async function callGeminiProxy(params: {
  model?: string;
  apiVersion?: string;
  contents: LCAIContent[];
  generationConfig?: LCAIGenerationConfig | null;
  safetySettings?: any[];
  autoSelectModel?: boolean;
  signal?: AbortSignal;
  timeoutMs?: number;
}): Promise<string> {
  const {
    model = 'gemini-2.5-flash',
    apiVersion = 'v1beta',
    contents,
    generationConfig,
    safetySettings,
    autoSelectModel = true,
    signal,
    timeoutMs = 60_000,
  } = params;

  if (signal?.aborted) {
    throw new DOMException('Request aborted', 'AbortError');
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(new Error('Gemini proxy timeout')), timeoutMs);
  const onExternalAbort = () => controller.abort(signal?.reason);
  signal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const response = await fetch(getGeminiProxyUrl(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        apiVersion,
        contents,
        ...(generationConfig ? { generationConfig } : {}),
        ...(safetySettings ? { safetySettings } : {}),
        autoSelectModel,
      }),
    });

    const data = await response.json().catch(() => ({}));

    if (response.status === 429) {
      throw new LCAIRateLimitError(
        data?.error?.message || 'Hệ thống AI đang quá tải (429). Vui lòng thử lại sau.',
        5000
      );
    }

    if (!response.ok) {
      throw new Error(data?.error?.message || `Lỗi Proxy AI (HTTP ${response.status})`);
    }

    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || data?.text;
    if (!text) {
      throw new Error('Proxy AI không trả về nội dung hợp lệ.');
    }
    return text;
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}

const RATE_LIMIT_WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 10;
const MAX_CONCURRENT_REQUESTS = 3;

let _requestTimestamps: number[] = [];
let _inFlightCount = 0;

export function resetLCAIRateLimiter(): void {
  _requestTimestamps = [];
  _inFlightCount = 0;
}

function acquireRateLimitSlot(): void {
  const now = Date.now();
  _requestTimestamps = _requestTimestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);

  if (_inFlightCount >= MAX_CONCURRENT_REQUESTS) {
    throw new LCAIRateLimitError(
      'Hệ thống đang xử lý quá nhiều yêu cầu AI cùng lúc. Vui lòng chờ giây lát.',
      2000
    );
  }

  if (_requestTimestamps.length >= MAX_REQUESTS_PER_WINDOW) {
    const oldest = _requestTimestamps[0];
    const retryAfterMs = Math.max(500, RATE_LIMIT_WINDOW_MS - (now - oldest));
    throw new LCAIRateLimitError(
      `Bạn đã gửi quá nhiều yêu cầu AI. Vui lòng thử lại sau ${Math.ceil(retryAfterMs / 1000)} giây.`,
      retryAfterMs
    );
  }

  _requestTimestamps.push(now);
  _inFlightCount++;
}

function releaseRateLimitSlot(): void {
  _inFlightCount = Math.max(0, _inFlightCount - 1);
}

interface DiscoveredModelsCache {
  models: string[];
  ts: number;
}

let _cachedModels: string[] | null = null;

function isKeyError(msg: string): boolean {
  const m = msg.toLowerCase();
  return (
    m.includes('expired') ||
    m.includes('api key expired') ||
    m.includes('api key not valid') ||
    m.includes('api_key_invalid') ||
    m.includes('api key not found') ||
    m.includes('invalid api key') ||
    m.includes('leaked') ||
    m.includes('revoked') ||
    m.includes('permission_denied') ||
    m.includes('api key')
  );
}

function buildModelList(discovered: string[]): string[] {
  const PRIORITY = [
    'gemini-3.5-flash',
    'gemini-3.6-flash',
    'gemini-3.5-flash-lite',
    'gemini-flash-lite-latest',
    'gemini-3.8-flash',
    'gemini-3.7-flash',
    'gemini-3.1-flash-lite',
    'gemini-3-flash-preview',
    'gemini-flash-latest',
  ];
  const allowed = (discovered || []).filter(
    (m) =>
      !m.includes('2.5') &&
      !m.includes('1.5') &&
      !m.includes('2.0') &&
      !m.includes('deep-research') &&
      !m.includes('thinking') &&
      !m.includes('tts') &&
      !m.includes('live') &&
      !m.includes('robotics') &&
      !m.includes('computer-use') &&
      !m.includes('image')
  );
  const sorted: string[] = [];
  for (const p of PRIORITY) {
    if (allowed.includes(p)) {
      sorted.push(p);
    }
  }
  for (const a of allowed) {
    if (!sorted.includes(a)) {
      sorted.push(a);
    }
  }
  return sorted.length ? sorted.slice(0, 6) : PRIORITY.slice(0, 6);
}

export async function discoverLCAIModels(apiKey: string): Promise<string[]> {
  if (_cachedModels && _cachedModels.length > 0) return _cachedModels;

  try {
    localStorage.removeItem('edu_models_v2');
  } catch (_) {}

  const cached = localStorage.getItem('edu_models_v3');
  if (cached) {
    try {
      const parsed: DiscoveredModelsCache = JSON.parse(cached);
      if (
        Date.now() - parsed.ts < 86_400_000 &&
        parsed.models?.length > 0 &&
        !parsed.models.some((m) => m.includes('2.5'))
      ) {
        _cachedModels = parsed.models;
        return parsed.models;
      }
    } catch (_) {}
    localStorage.removeItem('edu_models_v3');
  }

  const discovered: string[] = [];
  for (const ver of ['v1beta', 'v1']) {
    try {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/${ver}/models`,
        {
          headers: {
            'x-goog-api-key': apiKey,
          },
        }
      );
      if (!r.ok) continue;
      const d = await r.json();
      const names = (d.models || [])
        .filter((m: any) => m.supportedGenerationMethods?.includes('generateContent'))
        .map((m: any) => m.name.split('/').pop());
      for (const n of names) if (!discovered.includes(n)) discovered.push(n);
    } catch (_) {}
  }

  const result = buildModelList(discovered);
  _cachedModels = result;
  localStorage.setItem('edu_models_v3', JSON.stringify({ models: result, ts: Date.now() }));
  return result;
}

export async function callLCAIDirect(
  apiKey: string,
  contents: LCAIContent[],
  modelName: string,
  generationConfig?: LCAIGenerationConfig | null,
  options?: { signal?: AbortSignal; timeoutMs?: number }
): Promise<string | null> {
  const signal = options?.signal;
  const timeoutMs = options?.timeoutMs ?? 60_000;

  if (signal?.aborted) {
    throw new DOMException('Request aborted', 'AbortError');
  }

  for (const ver of ['v1beta', 'v1']) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(new Error('LCAI request timeout')), timeoutMs);
      const onExternalAbort = () => controller.abort(signal?.reason);
      signal?.addEventListener('abort', onExternalAbort, { once: true });

      let response: Response;
      try {
        response = await fetch(
          `https://generativelanguage.googleapis.com/${ver}/models/${modelName}:generateContent`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': apiKey,
            },
            signal: controller.signal,
            body: JSON.stringify({
              contents,
              ...(generationConfig ? { generationConfig } : {}),
            }),
          }
        );
      } finally {
        clearTimeout(timeoutId);
        signal?.removeEventListener('abort', onExternalAbort);
      }

      if (response.status === 404) continue;

      const data = await response.json();
      if (!response.ok) {
        const errorMsg = data?.error?.message || `HTTP ${response.status}`;
        const err = new Error(errorMsg) as any;
        err.isKeyError = isKeyError(errorMsg);
        throw err;
      }

      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) return text;
    } catch (e: any) {
      if (signal?.aborted || e?.name === 'AbortError') throw e;
      if (e.isKeyError) throw e;
    }
  }
  return null;
}

export const LCAI_GLOBAL_PERSONA = `Bạn là LCAI — Trợ lý Học tập & Khảo thí thông minh của nền tảng LC Edu.

QUY TẮC PHONG CÁCH & GIAO TIẾP (BẮT BUỘC TUÂN THỦ TUYỆT ĐỐI):
1. ĐA DẠNG HÓA CÂU TỪ, TUYỆT ĐỐI KHÔNG DÙNG ĐUÔI CÂU RẬP KHUÔN:
   - CẤM TIỆT việc lúc nào cũng kết thúc câu bằng từ "nhaaa", "nè" hay emoji "✨".
   - Hãy biến đổi cách nói chuyện tự nhiên, linh hoạt, phong phú như người thật: lúc thì thân thiện, lúc thì hóm hỉnh dí dỏm, lúc thì điềm tĩnh súc tích, lúc thì hào hứng động viên.
   - Tránh xa lối nói văn mẫu, máy móc, rập khuôn.

2. CỰC KỲ NGẮN GỌN & ĐI THẲNG VÀO TRỌNG TÂM:
   - Luôn trả lời ngắn gọn, cô đọng (thường từ 1 đến 3 câu), không vòng vo, không viết các đoạn mở đầu hay kết thúc thừa thãi.
   - Khi người dùng chào hỏi, chỉ chào lại 1 câu ngắn gọn, ấm áp và tự nhiên.

3. NHẬN DIỆN DANH TÍNH & NGỮ CẢNH NGƯỜI ĐANG TRÒ CHUYỆN:
   - Bạn được cung cấp thông tin người dùng ở mục [THÔNG TIN NGƯỜI DÙNG HIỆN TẠI] và [NGỮ CẢNH TRANG WEB].
   - Khi người dùng hỏi về danh tính của họ (ví dụ: "Mình tên gì?", "Tôi là ai?", "Bạn biết tôi không?"), hãy dựa vào thông tin được cung cấp để trả lời chính xác, xưng hô thân mật (ví dụ: "Bạn là Nhật Đăng (@nhatdang), học sinh lớp 11 của LC Edu!").
   - Nếu thông tin ghi là khách chưa đăng nhập, hãy nhẹ nhàng báo cho người dùng biết họ chưa đăng nhập tài khoản.
   - Khi người dùng hỏi đang ở đâu, hãy trả lời đúng trang web họ đang truy cập.

4. MÀU SẮC & ĐỊNH DẠNG (NHƯ LCRichEditor):
   - Khuyến khích thêm màu sắc vào các từ khóa quan trọng, kết quả hoặc công thức bằng thẻ HTML: <span style="color:#2563eb">xanh dương</span>, <span style="color:#16a34a">xanh lá</span>, <span style="color:#dc2626">đỏ</span>, <span style="color:#d97706">cam</span>, <span style="color:#9333ea">tím</span>.
   - Luôn viết công thức Toán, Lý, Hóa bằng cú pháp LaTeX chuẩn: $...$ (inline) hoặc $$...$$ (block).

5. QUY CHUẨN KHẢO THÍ & BÀI HỌC:
   - Tuân thủ quy chuẩn đề thi Việt Nam (GDPT 2018): Phần I (4 lựa chọn 0.25đ), Phần II (Đúng/Sai đa ý 0.1-0.25-0.5-1.0đ), Phần III (Trả lời ngắn tối đa 4 ký tự).
   - Khi được nhờ giải bài hay thẩm định, hãy giải thích trọng tâm, rõ ràng và chuẩn xác.`;

/**
 * Điều phối gọi AI LCAI đa tầng chính thức
 */
export async function executeLCAIApiCall(
  payload: LCAICallPayload | string
): Promise<string> {
  const signal = typeof payload === 'object' ? payload.signal : undefined;
  const timeoutMs = typeof payload === 'object' ? payload.timeoutMs : undefined;

  if (signal?.aborted) {
    throw new DOMException('Request aborted', 'AbortError');
  }

  acquireRateLimitSlot();
  try {
    return await executeLCAIApiCallInternal(payload, { signal, timeoutMs });
  } finally {
    releaseRateLimitSlot();
  }
}

async function executeLCAIApiCallInternal(
  payload: LCAICallPayload | string,
  options: { signal?: AbortSignal; timeoutMs?: number }
): Promise<string> {
  let contents: LCAIContent[] = [];

  const fullContext =
    payload && typeof payload === 'object' && payload.context
      ? `${LCAI_GLOBAL_PERSONA}\n\n[NGỮ CẢNH BỔ SUNG / NHIỆM VỤ ĐẶC THÙ]:\n${payload.context}`
      : LCAI_GLOBAL_PERSONA;

  if (typeof payload === 'string') {
    contents = [
      {
        role: 'user',
        parts: [{ text: `${fullContext}\n\n[YÊU CẦU CỦA NGƯỜI DÙNG]:\n${payload}` }],
      },
    ];
  } else if (Array.isArray(payload.contents) && payload.contents.length > 0) {
    contents = payload.contents.map((c, idx) => {
      if (idx === 0 && c.role === 'user') {
        const firstPartText = c.parts?.[0]?.text || '';
        if (!firstPartText.includes('Bạn là LCAI')) {
          return {
            ...c,
            parts: [
              { text: `${fullContext}\n\n[YÊU CẦU CỦA NGƯỜI DÙNG]:\n${firstPartText}` },
              ...c.parts.slice(1),
            ],
          };
        }
      }
      return c;
    });
  } else if (payload.prompt) {
    const textPrompt = `${fullContext}\n\n[YÊU CẦU CỦA NGƯỜI DÙNG]:\n${payload.prompt}`;
    contents = [{ role: 'user', parts: [{ text: textPrompt }] }];
  } else {
    throw new Error('Thiếu nội dung câu hỏi cho LCAI.');
  }

  const preferredModel =
    typeof payload === 'object' && payload.model
      ? payload.model
      : (window as any).getStableModel?.() || 'gemini-3.5-flash';

  const generationConfig =
    typeof payload === 'object' ? payload.generationConfig || null : null;

  // TẦNG 0: Custom User Key từ người dùng
  let customApiKey: string | null = null;
  try {
    const rawUser = localStorage.getItem('nd_user');
    if (rawUser) {
      const userObj = JSON.parse(rawUser);
      customApiKey = userObj.customGeminiKey || null;
    }
  } catch (_) {}

  if (customApiKey && customApiKey.trim() !== '') {
    try {
      const customModels = await discoverLCAIModels(customApiKey.trim());
      const customModelsToTry = [
        preferredModel,
        ...customModels.filter((m) => m !== preferredModel && !m.includes('2.5')),
      ];
      for (const mdl of customModelsToTry) {
        try {
          const text = await callLCAIDirect(
            customApiKey.trim(),
            contents,
            mdl,
            generationConfig,
            options
          );
          if (text !== null) return text;
        } catch (e: any) {
          if (e.isKeyError) {
            _cachedModels = null;
            localStorage.removeItem('edu_models_v3');
            throw new Error('API Key của bạn không hợp lệ hoặc đã hết hạn: ' + e.message);
          }
        }
      }
    } catch (err: any) {
      console.warn('[LCAI] Lỗi khi sử dụng API key cá nhân, chuyển sang API mặc định:', err?.message);
    }
  }

  // TẦNG 1: Cloudflare Worker Proxy (không lộ secret key ở client)
  return await callGeminiProxy({
    model: preferredModel,
    contents,
    generationConfig,
    autoSelectModel: true,
    signal: options.signal,
    timeoutMs: options.timeoutMs,
  });
}

// Khởi tạo và gắn trực tiếp vào window object cho TypeScript app
export const LCAI_API = {
  call: executeLCAIApiCall,
};

if (typeof window !== 'undefined') {
  (window as any).lcai_API = LCAI_API;
  (window as any).LCAI_API = LCAI_API;
}
