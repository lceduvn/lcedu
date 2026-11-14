import staticRegistry from './staticExamRegistry.json';
import { parseExamAny } from '../engines';
import type { QuizRecord } from '../types';

export interface StaticExamEntry {
  id: string;
  title: string;
  dataPath: string;
  hasFirestoreId: boolean;
}

/**
 * Tra cứu thông tin đề thi tĩnh theo đường dẫn (pathname) hoặc mã định danh (id/slug).
 */
export function findStaticExamByPathOrId(pathOrId: string): StaticExamEntry | null {
  if (!pathOrId) return null;
  const clean = pathOrId.trim();

  // 1. Khớp chính xác pathname
  const dict = staticRegistry as Record<string, StaticExamEntry>;
  if (dict[clean]) {
    return dict[clean];
  }

  // 2. Thử khớp khi thêm hoặc bỏ dấu gạch chéo cuối
  const withSlash = clean.endsWith('/') ? clean : clean + '/';
  if (dict[withSlash]) {
    return dict[withSlash];
  }
  const withoutSlash = clean.endsWith('/') ? clean.slice(0, -1) : clean;
  if (dict[withoutSlash]) {
    return dict[withoutSlash];
  }

  // 3. Khớp theo ID hoặc slug
  const upper = clean.toUpperCase();
  for (const entry of Object.values(dict)) {
    if (entry.id?.toUpperCase() === upper) {
      return entry;
    }
  }

  return null;
}

/**
 * Tải trực tiếp file data.js của một đề thi tĩnh và chuyển đổi sang chuẩn QuizRecord của React Exam.
 */
export async function fetchStaticQuizData(dataPath: string, fallbackId: string): Promise<QuizRecord | null> {
  try {
    const res = await fetch(dataPath);
    if (!res.ok) return null;
    const text = await res.text();
    const sandbox: any = {};
    const norm = text.replace(/^\s*(?:const|let|var)\s+quizData\s*=/m, 'window.quizData =');
    const runner = new Function('window', norm + '; return window.quizData;');
    const qd = runner(sandbox);
    if (!qd || typeof qd !== 'object') return null;

    const { record } = parseExamAny(qd);
    record.id = fallbackId.toUpperCase();
    if (!record.visibility) record.visibility = 'public';
    return record;
  } catch (err) {
    console.warn('[StaticExam] Lỗi tải dữ liệu đề thi tĩnh từ dataPath:', dataPath, err);
    return null;
  }
}
