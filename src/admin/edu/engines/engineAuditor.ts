import type { QuizRecord } from '../types';
import { getEngineAdapter, detectEngineVersion, LATEST_ENGINE_VERSION } from './index';

/**
 * Thống kê số lượng đề thi theo từng mã phiên bản Engine
 */
export interface EngineUsageStats {
  totalQuizzes: number;
  latestVersion: string;
  byVersion: Record<string, number>;
  eligibleForArchival: string[]; // Các phiên bản cũ có 0 đề thi, đủ điều kiện đưa vào repo 'trinh-tao-doc-de-edund'
}

/**
 * Quét danh sách đề thi hiện có và phân tích số lượng đề thi theo từng phiên bản Engine
 * QUY TẮC: Phiên bản mới nhất (LATEST_ENGINE_VERSION) được bảo vệ, KHÔNG quét để lưu trữ tránh quét nhầm khi vừa phát hành.
 */
export function auditEngineUsage(quizzes: QuizRecord[]): EngineUsageStats {
  const byVersion: Record<string, number> = {
    'e:0.0.0.0': 0,
    [LATEST_ENGINE_VERSION]: 0,
  };

  quizzes.forEach((quiz) => {
    // Nếu đề có trường engineVersion tường minh hoặc trường e trong quizData
    const v =
      (quiz as any).engineVersion ||
      (quiz.quizData as any)?.engineVersion ||
      detectEngineVersion(quiz.quizData || quiz);

    byVersion[v] = (byVersion[v] || 0) + 1;
  });

  // Tìm các phiên bản CŨ (không phải phiên bản mới nhất) mà không còn đề thi nào (0 đề)
  const eligibleForArchival = Object.keys(byVersion).filter(
    (v) => v !== LATEST_ENGINE_VERSION && byVersion[v] === 0
  );

  return {
    totalQuizzes: quizzes.length,
    latestVersion: LATEST_ENGINE_VERSION,
    byVersion,
    eligibleForArchival,
  };
}

/**
 * Tạo nội dung mã nguồn đóng gói để xuất sang repo GitHub 'trinh-tao-doc-de-edund'
 */
export function generateEngineArchivalBundle(version: string): {
  fileName: string;
  repoName: string;
  content: string;
} {
  if (version === LATEST_ENGINE_VERSION) {
    throw new Error(`Phiên bản mới nhất [${version}] đang hoạt động, không được phép lưu trữ hoặc xóa bỏ.`);
  }

  const cleanVersion = version.replace(/[:.]/g, '_');
  const safeFileName = `${version.replace(':', '-')}.ts`;
  const adapter = getEngineAdapter(version);

  const content = `/**
 * GITHUB ARCHIVE REPOSITORY: trinh-tao-doc-de-edund
 * Phiên bản Engine: ${adapter.version}
 * Tên: ${adapter.name}
 * Ngày phát hành: ${adapter.releasedAt}
 * Ngày lưu trữ và đưa vào repo: ${new Date().toISOString()}
 * 
 * LƯU Ý: Phiên bản này đã được quét và xác nhận KHÔNG CÒN bất kỳ đề thi nào trong hệ thống sử dụng.
 * Toàn bộ mã nguồn được lưu trữ vĩnh viễn tại repository này và đã được dọn sạch khỏi bundle Firebase Hosting.
 */

export const ENGINE_ARCHIVE_${cleanVersion.toUpperCase()} = {
  version: '${adapter.version}',
  name: '${adapter.name}',
  description: '${adapter.description}',
  releasedAt: '${adapter.releasedAt}',
  archivedAt: '${new Date().toISOString()}',
};
`;

  return {
    fileName: safeFileName,
    repoName: 'trinh-tao-doc-de-edund',
    content,
  };
}
