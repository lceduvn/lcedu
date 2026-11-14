import type { IEngineAdapter } from './types';
import type { QuizRecord, EduCategoriesConfig } from '../types';
import { Engine_0_0_0_0 } from './versions/e_0_0_0_0';
import { Engine_1_10_23_2329, ENGINE_VERSION_1_10_23_2329 } from './versions/e_1_10_23_2329';
import { validateExamReaderParity } from './parityValidator';

export * from './types';
export * from './parityValidator';
export * from './categoryCodes';
export { ENGINE_VERSION_1_10_23_2329 };

/**
 * Bản đồ lưu trữ danh sách các Engine Trình Đọc & Tạo Đề đang hoạt động
 */
const ENGINE_REGISTRY: Record<string, IEngineAdapter> = {
  'e:0.0.0.0': Engine_0_0_0_0,
  [ENGINE_VERSION_1_10_23_2329]: Engine_1_10_23_2329,
};

/**
 * Phiên bản Engine mặc định mới nhất dành cho việc soạn thảo đề thi mới
 */
export const LATEST_ENGINE_VERSION = ENGINE_VERSION_1_10_23_2329;

/**
 * Lấy danh sách toàn bộ các Engine đang được nạp trong hệ thống
 */
export function getAllEngineAdapters(): IEngineAdapter[] {
  return Object.values(ENGINE_REGISTRY);
}

/**
 * Lấy Adapter tương ứng theo mã phiên bản.
 * Nếu không truyền mã phiên bản hoặc mã là 'e:0.0.0.0' -> Mặc định trả về Engine_0_0_0_0 (Legacy).
 */
export function getEngineAdapter(version?: string): IEngineAdapter {
  if (!version) return Engine_0_0_0_0;
  const clean = version.trim();
  if (ENGINE_REGISTRY[clean]) {
    return ENGINE_REGISTRY[clean];
  }
  // Nếu phiên bản không tìm thấy, fallback an toàn về e:0.0.0.0
  return Engine_0_0_0_0;
}

/**
 * Tự động nhận diện phiên bản engine dựa trên cấu trúc dữ liệu JSON
 */
export function detectEngineVersion(rawJsonOrObj: any): string {
  let parsed = rawJsonOrObj;
  if (typeof rawJsonOrObj === 'string') {
    try {
      parsed = JSON.parse(rawJsonOrObj);
    } catch {
      return 'e:0.0.0.0';
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    return 'e:0.0.0.0';
  }

  // 1. Nếu có trường định danh tường minh
  if (parsed.e && typeof parsed.e === 'string') {
    return parsed.e.trim();
  }

  // 2. Nhận diện cấu trúc rút gọn mới (qs, sub, type)
  if (Array.isArray(parsed.qs) || (parsed.sub !== undefined && parsed.type !== undefined)) {
    return ENGINE_VERSION_1_10_23_2329;
  }

  // 3. Mặc định là phiên bản cũ e:0.0.0.0
  return 'e:0.0.0.0';
}

/**
 * Hàm phân tích đề thi thông minh (Smart Parser):
 * Tự động chọn đúng Engine để đọc dữ liệu và kiểm tra tính toàn vẹn 100% với Trình đọc đề.
 */
export function parseExamAny(
  rawJsonOrObj: any,
  categories?: EduCategoriesConfig
): { record: QuizRecord; engineVersion: string; parity: ReturnType<typeof validateExamReaderParity> } {
  const version = detectEngineVersion(rawJsonOrObj);
  const adapter = getEngineAdapter(version);
  const record = adapter.parse(rawJsonOrObj, categories);

  // Đảm bảo mã phiên bản được gán vào bản ghi
  (record as any).engineVersion = adapter.version;
  if (record.quizData) {
    (record.quizData as any).engineVersion = adapter.version;
  }

  // Kiểm tra đối xứng tính năng: đảm bảo đọc được 100% mọi trường
  const parity = validateExamReaderParity(record);

  return {
    record,
    engineVersion: adapter.version,
    parity,
  };
}
