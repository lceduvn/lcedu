import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  callLCAIDirect,
  discoverLCAIModels,
  executeLCAIApiCall,
  callGeminiProxy,
  DEFAULT_GEMINI_PROXY_URL,
  LCAIRateLimitError,
  resetLCAIRateLimiter,
} from '../lcaiApiService';

describe('lcaiApiService security & rate-limiting', () => {
  beforeEach(() => {
    resetLCAIRateLimiter();
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('never appends ?key= to browser fetch URLs in callLCAIDirect or discoverLCAIModels', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        models: [{ name: 'models/gemini-3.5-flash', supportedGenerationMethods: ['generateContent'] }],
        candidates: [{ content: { parts: [{ text: 'OK' }] } }],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await discoverLCAIModels('secret-test-key');
    await callLCAIDirect('secret-test-key', [{ role: 'user', parts: [{ text: 'hi' }] }], 'gemini-3.5-flash');

    for (const call of fetchMock.mock.calls) {
      const url = String(call[0]);
      const init = call[1] || {};
      expect(url).not.toContain('?key=');
      expect(url).not.toContain('secret-test-key');
      expect(init.headers?.['x-goog-api-key']).toBe('secret-test-key');
    }
  });

  it('blocks burst requests exceeding MAX_REQUESTS_PER_WINDOW with LCAIRateLimitError', async () => {
    localStorage.setItem('nd_user', JSON.stringify({ customGeminiKey: 'secret-test-key' }));
    localStorage.setItem('edu_models_v3', JSON.stringify({ models: ['gemini-3.5-flash'], ts: Date.now() }));

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: 'OK' }] } }],
        }),
      })
    );

    for (let i = 0; i < 10; i++) {
      await executeLCAIApiCall('ping');
    }

    await expect(executeLCAIApiCall('ping-11')).rejects.toBeInstanceOf(LCAIRateLimitError);
  });

  it('aborts immediately when AbortSignal is already aborted', async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(
      executeLCAIApiCall({ prompt: 'hello', signal: controller.signal })
    ).rejects.toThrow();
  });

  it('routes through Cloudflare Worker proxy when no BYOK key is set', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: 'Proxy OK' }] } }],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await executeLCAIApiCall('Xin chào');
    expect(res).toBe('Proxy OK');
    expect(fetchMock.mock.calls[0][0]).toBe(DEFAULT_GEMINI_PROXY_URL);
    const headers = fetchMock.mock.calls[0][1].headers;
    expect(headers['x-goog-api-key']).toBeUndefined();
  });

  it('handles 403, 429, and 502 errors from Cloudflare Worker proxy cleanly', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: false,
        status: 429,
        json: async () => ({ error: { message: 'Rate limited' } }),
      })
    );
    await expect(
      callGeminiProxy({ contents: [{ role: 'user', parts: [{ text: 'hi' }] }] })
    ).rejects.toBeInstanceOf(LCAIRateLimitError);

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: false,
        status: 403,
        json: async () => ({ error: { message: 'Forbidden origin' } }),
      })
    );
    await expect(
      callGeminiProxy({ contents: [{ role: 'user', parts: [{ text: 'hi' }] }] })
    ).rejects.toThrow('Forbidden origin');

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: false,
        status: 502,
        json: async () => ({}),
      })
    );
    await expect(
      callGeminiProxy({ contents: [{ role: 'user', parts: [{ text: 'hi' }] }] })
    ).rejects.toThrow('HTTP 502');
  });
});
