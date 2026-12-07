import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  cleanJsonString,
  robustJsonParse,
  auditExamOnline,
  buildAuditExamPrompt,
} from '../services/aiService';
import type { Question } from '../types';

const sampleQuestions: Question[] = [
  {
    id: 'q1',
    type: 'multiple',
    question: 'Tính đạo hàm của $f(x) = x^2$.',
    options: ['$2x$', '$x$', '$2$', '$x^2$'],
    correct: 0,
    explanation: '$(x^2)\' = 2x$.',
    cognitiveLevel: 'nhan_biet',
    points: 0.25,
  },
  {
    id: 'q2',
    type: 'multiple',
    question: 'Giá trị của $\\int_0^1 x\\,dx$ là:',
    options: ['0.5', '1', '2', '0'],
    correct: 0,
    explanation: 'Tích phân bằng $1/2$.',
    cognitiveLevel: 'thong_hieu',
    points: 0.25,
  },
];

describe('aiService JSON sanitization & parsing', () => {
  it('strips BOM, markdown fences, smart quotes, comments, and trailing commas', () => {
    const raw =
      '\uFEFFHere is the result:\n```json\n{\n  // comment\n  \u201Cscore\u201D: 90,\n  "items": [1, 2,],\n}\n```';
    const cleaned = cleanJsonString(raw);
    const parsed = robustJsonParse<{ score: number; items: number[] }>(cleaned);
    expect(parsed).toEqual({ score: 90, items: [1, 2] });
  });
});

describe('buildAuditExamPrompt', () => {
  it('reads cognitiveLevel when level is not set', () => {
    const prompt = buildAuditExamPrompt(sampleQuestions, {
      title: 'Đề Toán',
      grade: '12',
      subject: 'Toán',
    });
    expect(prompt).toContain('"level": "nhan_biet"');
    expect(prompt).toContain('"level": "thong_hieu"');
  });
});

describe('auditExamOnline', () => {
  beforeEach(() => {
    localStorage.setItem('gemini_api_key', 'test-api-key-123');
  });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('does not auto-pass omitted critiques as 10/10', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      score: 95,
                      remarks: 'OK',
                      critiques: [
                        {
                          questionIndex: 1,
                          status: 'passed',
                          score: 10,
                          comment: 'Đạt chuẩn',
                        },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
      })
    );

    const result = await auditExamOnline({ questions: sampleQuestions });
    expect(result.critiques).toHaveLength(2);
    expect(result.critiques[1].status).toBe('warning');
    expect(result.critiques[1].score).toBe(0);
    expect(result.score).toBe(50);
    expect(result.passed).toBe(false);
  });

  it('caps score at 74 when hasKnowledgeOrAnswerError is triggered', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      score: 90,
                      remarks: 'Có 1 câu sai đáp án',
                      critiques: [
                        { questionIndex: 1, status: 'passed', score: 10, comment: 'OK' },
                        {
                          questionIndex: 2,
                          status: 'error',
                          score: 8,
                          comment: 'Sai đáp án',
                          issues: ['Sai đáp án'],
                        },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
      })
    );

    const result = await auditExamOnline({ questions: sampleQuestions });
    expect(result.score).toBeLessThanOrEqual(74);
    expect(result.passed).toBe(false);
  });

  it('aborts immediately when AbortSignal is triggered', async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(
      auditExamOnline({
        questions: sampleQuestions,
        signal: controller.signal,
      })
    ).rejects.toThrow();
  });
});
