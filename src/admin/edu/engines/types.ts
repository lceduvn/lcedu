import type { QuizRecord, QuizDataPayload, Question, EduCategoriesConfig } from '../types';

/**
 * Giao diện Adapter cho từng phiên bản Engine Trình Đọc / Tạo Đề
 * Tuân theo quy chuẩn mã phiên bản: e:<năm (2025=0, 2026=1)>.<tháng>.<ngày>.<hhmm>
 */
export interface IEngineAdapter {
  readonly version: string;      // VD: 'e:0.0.0.0', 'e:1.10.23.2329'
  readonly name: string;
  readonly description: string;
  readonly releasedAt: string;

  /**
   * Đọc và chuyển đổi chuỗi JSON hoặc đối tượng thô sang cấu trúc QuizRecord chuẩn
   */
  parse(rawJsonOrObj: any, categories?: EduCategoriesConfig): QuizRecord;

  /**
   * Chuyển từ cấu trúc QuizRecord chuẩn sang chuỗi JSON định dạng tương ứng với phiên bản này
   */
  serialize(exam: QuizRecord | QuizDataPayload, categories?: EduCategoriesConfig): string;

  /**
   * Kiểm tra tính hợp lệ về mặt cú pháp và ngữ nghĩa của dữ liệu JSON
   */
  validate(rawJsonOrObj: any): {
    isValid: boolean;
    errors: string[];
    warnings?: string[];
  };
}

/**
 * Kết quả kiểm tra đối xứng tính năng giữa Tạo đề và Đọc đề (Feature Parity)
 */
export interface ParityCheckResult {
  isFullySupported: boolean;
  totalQuestions: number;
  unsupportedFeatures: {
    questionIndex?: number;
    featureName: string;
    description: string;
    severity: 'error' | 'warning';
  }[];
}
