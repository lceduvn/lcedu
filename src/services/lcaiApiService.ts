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
  contents: LCAIContent[];
  model?: string;
  generationConfig?: LCAIGenerationConfig;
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
    'gemini-3-flash',
    'gemini-3.1-flash-lite',
    'gemini-3.1-pro',
    'gemini-2.5-flash',
    'gemini-2.5-pro',
  ];
  const allowed = (discovered || []).filter(
    (m) =>
      (m.includes('3.1') || m.includes('3.') || m.includes('2.5')) &&
      !m.includes('deep-research') &&
      !m.includes('thinking') &&
      !m.includes('tts') &&
      !m.includes('live')
  );
  const sorted = [
    ...PRIORITY.filter((p) => allowed.some((m) => m === p || m.startsWith(p))),
    ...allowed.filter((m) => !PRIORITY.some((p) => m === p || m.startsWith(p))),
  ];
  return (sorted.length ? sorted : PRIORITY).slice(0, 3);
}

export async function discoverLCAIModels(apiKey: string): Promise<string[]> {
  if (_cachedModels) return _cachedModels;

  const cached = localStorage.getItem('edu_models_v2');
  if (cached) {
    try {
      const parsed: DiscoveredModelsCache = JSON.parse(cached);
      if (Date.now() - parsed.ts < 86_400_000 && parsed.models?.[0]?.includes('3.')) {
        _cachedModels = parsed.models;
        return parsed.models;
      }
    } catch (_) {}
    localStorage.removeItem('edu_models_v2');
  }

  const discovered: string[] = [];
  for (const ver of ['v1beta', 'v1']) {
    try {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/${ver}/models?key=${apiKey}`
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
  localStorage.setItem('edu_models_v2', JSON.stringify({ models: result, ts: Date.now() }));
  return result;
}

export async function callLCAIDirect(
  apiKey: string,
  contents: LCAIContent[],
  modelName: string,
  generationConfig?: LCAIGenerationConfig | null
): Promise<string | null> {
  for (const ver of ['v1beta', 'v1']) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/${ver}/models/${modelName}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents,
            ...(generationConfig ? { generationConfig } : {}),
          }),
        }
      );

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
      if (e.isKeyError) throw e;
    }
  }
  return null;
}

/**
 * Điều phối gọi AI LCAI đa tầng chính thức
 */
export async function executeLCAIApiCall(
  payload: LCAICallPayload | string
): Promise<string> {
  const contents: LCAIContent[] =
    typeof payload === 'string'
      ? [{ role: 'user', parts: [{ text: payload }] }]
      : payload.contents || [];

  const preferredModel =
    typeof payload === 'object' && payload.model
      ? payload.model
      : (window as any).getStableModel?.() || 'gemini-3.1-flash-lite';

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
      for (const mdl of customModels) {
        try {
          const text = await callLCAIDirect(
            customApiKey.trim(),
            contents,
            mdl,
            generationConfig
          );
          if (text !== null) return text;
        } catch (e: any) {
          if (e.isKeyError) {
            _cachedModels = null;
            localStorage.removeItem('edu_models_v2');
            throw new Error('API Key của bạn không hợp lệ hoặc đã hết hạn: ' + e.message);
          }
        }
      }
    } catch (err: any) {
      console.warn('[LCAI] Lỗi khi sử dụng API key cá nhân, chuyển sang API mặc định:', err?.message);
    }
  }

  // TẦNG 1: Khóa tĩnh hoặc Database
  let apiKey: string | null = await (window as any).getGeminiApiKey?.();
  if (!apiKey || apiKey.includes('PLACEHOLDER')) {
    try {
      const keys = await (window as any).getEduKeys?.();
      if (keys?.fbDatabaseURL && (window as any).firebaseAuth?.currentUser) {
        const token = await (window as any).firebaseAuth.currentUser.getIdToken();
        const r = await fetch(`${keys.fbDatabaseURL}/config/geminiKey.json?auth=${token}`);
        if (r.ok) {
          apiKey = (await r.json()) || null;
        }
      }
    } catch (_) {}
  }

  if (!apiKey) {
    throw new Error('Thiếu API Key cho LCAI. Vui lòng liên hệ quản trị viên.');
  }

  const models = await discoverLCAIModels(apiKey);
  let lastErr: any = null;

  for (const mdl of models) {
    try {
      const text = await callLCAIDirect(apiKey, contents, mdl, generationConfig);
      if (text !== null) return text;
    } catch (e: any) {
      if (e.isKeyError) {
        _cachedModels = null;
        localStorage.removeItem('edu_models_v2');
        throw new Error('API Key lỗi: ' + e.message);
      }
      lastErr = e;
    }
  }

  throw lastErr || new Error('Không thể kết nối LCAI. Vui lòng thử lại sau.');
}

// Khởi tạo và gắn trực tiếp vào window object cho TypeScript app
export const LCAI_API = {
  call: executeLCAIApiCall,
};

if (typeof window !== 'undefined') {
  (window as any).lcai_API = LCAI_API;
  (window as any).LCAI_API = LCAI_API;
}
