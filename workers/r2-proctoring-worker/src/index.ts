/**
 * Cloudflare Worker trung gian bảo mật cho Cloudflare R2 (Private Bucket)
 * - Xác thực Firebase ID Token bằng Web Crypto + Google JWKS (không cần thư viện ngoài)
 * - Học sinh: Chỉ được phép PUT ghi mới vào đúng prefix proctoring-evidence/{examId}/... (cấm ghi đè/xóa/đọc)
 * - Giáo viên / Admin: Được phép GET (stream hỗ trợ HTTP Range) và tải về các đoạn video giám sát
 */

export interface Env {
  PROCTORING_BUCKET: R2Bucket;
  FIREBASE_PROJECT_ID: string;
  RETENTION_DAYS?: string;
}

const ALLOWED_ORIGINS = new Set([
  'https://lceduvn.web.app',
  'https://lcedu-vn.web.app',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
]);

const JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

let cachedJwks: { keys: JsonWebKey[]; expiresAt: number } | null = null;

function buildCorsHeaders(origin: string | null): Record<string, string> {
  const allowOrigin =
    origin && (ALLOWED_ORIGINS.has(origin) || origin.startsWith('http://localhost:'))
      ? origin
      : 'https://lceduvn.web.app';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, PUT, HEAD, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, Range',
    'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges, X-Expires-At',
    'Access-Control-Max-Age': '86400',
  };
}

function base64UrlToUint8Array(b64url: string): Uint8Array {
  const pad = '='.repeat((4 - (b64url.length % 4)) % 4);
  const b64 = (b64url + pad).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}

async function getGooglePublicKey(kid: string): Promise<CryptoKey | null> {
  const now = Date.now();
  if (!cachedJwks || now > cachedJwks.expiresAt) {
    const res = await fetch(JWKS_URL);
    if (!res.ok) return null;
    const data = (await res.json()) as { keys?: (JsonWebKey & { kid?: string })[] };
    const cacheControl = res.headers.get('cache-control') || '';
    const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
    const ttlMs = maxAgeMatch ? parseInt(maxAgeMatch[1], 10) * 1000 : 3600_000;
    cachedJwks = { keys: data.keys || [], expiresAt: now + ttlMs };
  }

  const jwk = cachedJwks.keys.find((k: any) => k.kid === kid);
  if (!jwk) return null;
  return crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify']
  );
}

async function verifyFirebaseToken(
  token: string,
  projectId: string
): Promise<{ uid: string; role?: string; email?: string } | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const header = JSON.parse(new TextDecoder().decode(base64UrlToUint8Array(parts[0])));
    const payload = JSON.parse(new TextDecoder().decode(base64UrlToUint8Array(parts[1])));
    const nowSec = Math.floor(Date.now() / 1000);

    if (
      payload.aud !== projectId ||
      payload.iss !== `https://securetoken.google.com/${projectId}` ||
      !payload.sub ||
      payload.exp <= nowSec
    ) {
      return null;
    }

    const key = await getGooglePublicKey(header.kid);
    if (!key) return null;

    const signedData = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const sig = base64UrlToUint8Array(parts[2]);
    const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, sig, signedData);
    if (!valid) return null;

    return {
      uid: String(payload.sub),
      role: payload.role || payload.eduRole,
      email: payload.email,
    };
  } catch {
    return null;
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin');
    const corsHeaders = buildCorsHeaders(origin);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const url = new URL(request.url);
    const authHeader = request.headers.get('Authorization') || '';
    const bearerToken = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : url.searchParams.get('token') || '';

    if (!bearerToken) {
      return new Response(JSON.stringify({ error: 'Thiếu token xác thực.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const authUser = await verifyFirebaseToken(bearerToken, env.FIREBASE_PROJECT_ID || 'lcedu-vn');
    if (!authUser) {
      return new Response(JSON.stringify({ error: 'Token không hợp lệ hoặc đã hết hạn.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // 1. PUT /upload?key=proctoring-evidence/...
    if (request.method === 'PUT' && url.pathname === '/upload') {
      const key = (url.searchParams.get('key') || '').replace(/^\/+/, '');
      if (!key.startsWith('proctoring-evidence/') || key.includes('..')) {
        return new Response(JSON.stringify({ error: 'Đường dẫn lưu trữ không hợp lệ.' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // Chống ghi đè bằng chứng đã tồn tại
      const existing = await env.PROCTORING_BUCKET.head(key);
      if (existing) {
        return new Response(JSON.stringify({ error: 'Bằng chứng đã tồn tại, không được phép ghi đè.' }), {
          status: 409,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const retentionDays = Math.max(1, parseInt(env.RETENTION_DAYS || '30', 10) || 30);
      const uploadedAt = Date.now();
      const expiresAt = uploadedAt + retentionDays * 24 * 60 * 60 * 1000;
      const contentType = request.headers.get('Content-Type') || 'video/webm';

      await env.PROCTORING_BUCKET.put(key, request.body, {
        httpMetadata: { contentType },
        customMetadata: {
          uid: authUser.uid,
          uploadedAt: String(uploadedAt),
          expiresAt: String(expiresAt),
        },
      });

      return new Response(
        JSON.stringify({
          ok: true,
          key,
          uploadedAt,
          expiresAt,
          retentionDays,
          mediaUrl: `${url.origin}/media/${key}`,
        }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // 2. GET /media/<key> (Hỗ trợ stream Range để tua video mượt)
    if ((request.method === 'GET' || request.method === 'HEAD') && url.pathname.startsWith('/media/')) {
      const key = decodeURIComponent(url.pathname.slice('/media/'.length)).replace(/^\/+/, '');
      if (!key.startsWith('proctoring-evidence/') || key.includes('..')) {
        return new Response('Forbidden', { status: 403, headers: corsHeaders });
      }

      const rangeHeader = request.headers.get('Range');
      const obj = await env.PROCTORING_BUCKET.get(
        key,
        rangeHeader ? { range: request.headers } : undefined
      );
      if (!obj) {
        return new Response('Not Found', { status: 404, headers: corsHeaders });
      }

      const headers = new Headers(corsHeaders);
      obj.writeHttpMetadata(headers);
      headers.set('Accept-Ranges', 'bytes');
      if (obj.customMetadata?.expiresAt) {
        headers.set('X-Expires-At', obj.customMetadata.expiresAt);
      }

      if (rangeHeader && obj.range) {
        const { offset, length } = obj.range as { offset: number; length: number };
        headers.set('Content-Range', `bytes ${offset}-${offset + length - 1}/${obj.size}`);
        headers.set('Content-Length', String(length));
        return new Response(request.method === 'HEAD' ? null : obj.body, {
          status: 206,
          headers,
        });
      }

      headers.set('Content-Length', String(obj.size));
      return new Response(request.method === 'HEAD' ? null : obj.body, {
        status: 200,
        headers,
      });
    }

    return new Response('Not Found', { status: 404, headers: corsHeaders });
  },
};
