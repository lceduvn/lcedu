import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  parseQuestionsWithRegex,
  buildExtractPrompt,
  normalizeShortDecimalAnswer,
  robustJsonParse,
  callGeminiApiDirect,
} from '../services/aiService';

describe('Multi-Source Import & AI Auto-Populate Pipeline', () => {
  it('extracts multiple-choice and short questions with parseQuestionsWithRegex', () => {
    const raw = [
      'Câu 1: Tính $f\'(x)$ với $f(x) = x^2$.',
      'A. $2x$',
      'B. $x$',
      'C. $2$',
      'D. $x^2$',
      'Câu 2: Nhập giá trị của $\\omega$ khi $T = 2\\pi$ (s).',
    ].join('\n');

    const parsed = parseQuestionsWithRegex(raw);
    expect(parsed).toHaveLength(2);
    expect(parsed[0].type).toBe('multiple');
    expect((parsed[0] as any).options).toEqual(['$2x$', '$x$', '$2$', '$x^2$']);
    expect(parsed[1].type).toBe('short');
  });

  it('preserves KaTeX backslashes in robustJsonParse', () => {
    const rawJson = JSON.stringify({
      questions: [
        {
          type: 'multiple',
          question: 'Công thức $\\frac{\\vec{F}}{m} = \\vec{a}$ và $\\Delta t$',
          options: ['$\\omega$', '$2\\omega$', '$0$', '$1$'],
          correct: 0,
        },
      ],
    });

    const parsed = robustJsonParse<{ questions: any[] }>(rawJson);
    expect(parsed.questions[0].question).toContain('\\frac{\\vec{F}}{m}');
    expect(parsed.questions[0].question).toContain('\\Delta t');
    expect(parsed.questions[0].options[0]).toBe('$\\omega$');
  });

  it('normalizes short decimal answers to dot-separated max 4 chars', () => {
    expect(normalizeShortDecimalAnswer(' -3,50 ')).toBe('-3.5');
    expect(normalizeShortDecimalAnswer('12.345')).toBe('12.3');
  });

  it('builds extract prompt with GDPT 2018 rules', () => {
    const prompt = buildExtractPrompt('Câu 1: ...');
    expect(prompt).toContain('GDPT 2018');
    expect(prompt).toContain('Câu 1: ...');
  });
});

describe('Multimodal callGeminiApiDirect', () => {
  beforeEach(() => {
    localStorage.setItem('gemini_api_key', 'test-api-key-123');
  });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('forwards inlineData (image/pdf) in Gemini API payload', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      status: 200,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: '[{"type":"multiple"}]' }] } }],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await callGeminiApiDirect({
      prompt: 'Trích xuất câu hỏi từ ảnh',
      inlineData: { mimeType: 'image/png', data: 'ZmFrZV9iYXNlNjQ=' },
    });

    expect(res).toBe('[{"type":"multiple"}]');
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.contents[0].parts[1]).toEqual({
      inline_data: { mime_type: 'image/png', data: 'ZmFrZV9iYXNlNjQ=' },
    });
  });

  it('aborts multimodal request when AbortSignal is triggered', async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(
      callGeminiApiDirect({
        prompt: 'Trích xuất',
        inlineData: { mimeType: 'application/pdf', data: 'cGRm' },
        signal: controller.signal,
      })
    ).rejects.toThrow();
  });
});
