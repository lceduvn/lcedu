import type { QuizRecord, Question, PassageContext } from '../types';
import type { ParityCheckResult } from './types';

/**
 * Bộ kiểm tra tính đối xứng và toàn vẹn 100% giữa Tạo đề và Đọc đề (Feature Parity Validator)
 * Đảm bảo: "Viết được là phải Đọc được 100% - Không để sót bất kỳ trường hay tính năng nào"
 */
export function validateExamReaderParity(exam: QuizRecord): ParityCheckResult {
  const unsupported: ParityCheckResult['unsupportedFeatures'] = [];
  const questions: Question[] = exam.questions || exam.quizData?.questions || [];
  const passages: PassageContext[] = exam.passages || exam.quizData?.passages || [];

  const passageIdSet = new Set(passages.map((p) => p.id));

  // 1. Kiểm tra tính toàn vẹn của Ngữ liệu (Passages)
  passages.forEach((p, idx) => {
    if (!p.id) {
      unsupported.push({
        featureName: 'Ngữ liệu thiếu mã ID',
        description: `Ngữ liệu thứ ${idx + 1} không có trường "id", trình đọc đề sẽ không thể liên kết câu hỏi.`,
        severity: 'error',
      });
    }
    if (!p.content && !p.imageUrl && !p.audioUrl && !p.videoUrl) {
      unsupported.push({
        featureName: 'Ngữ liệu trống nội dung',
        description: `Ngữ liệu "${p.title || idx + 1}" không có cả văn bản, hình ảnh, âm thanh lẫn video.`,
        severity: 'warning',
      });
    }
  });

  // 2. Kiểm tra tính toàn vẹn của từng Câu hỏi
  questions.forEach((q, idx) => {
    const qNum = idx + 1;

    // Kiểm tra liên kết ngữ liệu
    if (q.passageId && !passageIdSet.has(q.passageId)) {
      unsupported.push({
        questionIndex: idx,
        featureName: 'Liên kết ngữ liệu không tồn tại',
        description: `Câu ${qNum} trỏ tới passageId "${q.passageId}" nhưng ngữ liệu này không có trong danh sách đề.`,
        severity: 'warning',
      });
    }

    // Kiểm tra dạng câu hỏi
    const validTypes = [
      'multiple',
      'truefalse',
      'short',
      'essay',
      'matching',
      'cloze',
      'ordering',
      'multiselect',
      'grouping',
      'error_identification',
    ];
    if (!validTypes.includes(q.type)) {
      unsupported.push({
        questionIndex: idx,
        featureName: 'Dạng câu hỏi chưa được hỗ trợ',
        description: `Câu ${qNum} có type "${q.type}", trình đọc đề hiện tại không thể render dạng câu này.`,
        severity: 'error',
      });
      return;
    }

    // Kiểm tra cấu trúc câu hỏi theo dạng
    if (q.type === 'multiple') {
      const qMult = q as any;
      if (!Array.isArray(qMult.options) || qMult.options.length < 2) {
        unsupported.push({
          questionIndex: idx,
          featureName: 'Thiếu phương án trắc nghiệm',
          description: `Câu ${qNum} trắc nghiệm phải có ít nhất 2 phương án lựa chọn trong mảng "options".`,
          severity: 'error',
        });
      }
      if (typeof qMult.correct !== 'number' || qMult.correct < 0 || (qMult.options && qMult.correct >= qMult.options.length)) {
        unsupported.push({
          questionIndex: idx,
          featureName: 'Chỉ số đáp án đúng không hợp lệ',
          description: `Câu ${qNum} có chỉ số correct (${qMult.correct}) nằm ngoài danh sách lựa chọn.`,
          severity: 'error',
        });
      }
    } else if (q.type === 'truefalse') {
      const qTf = q as any;
      if (!Array.isArray(qTf.options) || qTf.options.length === 0) {
        unsupported.push({
          questionIndex: idx,
          featureName: 'Thiếu các ý Đúng/Sai',
          description: `Câu ${qNum} Đúng/Sai phải có danh sách các ý cần xét trong mảng "options".`,
          severity: 'error',
        });
      }
      if (!Array.isArray(qTf.correctAnswers)) {
        unsupported.push({
          questionIndex: idx,
          featureName: 'Thiếu mảng đáp án Đúng/Sai',
          description: `Câu ${qNum} Đúng/Sai phải có mảng boolean "correctAnswers".`,
          severity: 'error',
        });
      }
    } else if (q.type === 'short') {
      const qShort = q as any;
      if (qShort.correct === undefined || String(qShort.correct).trim() === '') {
        unsupported.push({
          questionIndex: idx,
          featureName: 'Thiếu đáp án số ngắn',
          description: `Câu ${qNum} trả lời ngắn phải có giá trị đáp án trong trường "correct".`,
          severity: 'error',
        });
      }
    } else if (q.type === 'matching') {
      const qMatch = q as any;
      if (!Array.isArray(qMatch.pairs) || qMatch.pairs.length === 0) {
        unsupported.push({
          questionIndex: idx,
          featureName: 'Thiếu cặp nối cột',
          description: `Câu ${qNum} nối cột phải có danh sách các cặp trong mảng "pairs".`,
          severity: 'error',
        });
      }
    } else if (q.type === 'cloze') {
      const qCloze = q as any;
      if (!Array.isArray(qCloze.blanks) || qCloze.blanks.length === 0) {
        unsupported.push({
          questionIndex: idx,
          featureName: 'Thiếu ô điền khuyết',
          description: `Câu ${qNum} điền khuyết phải có danh sách đáp án các ô trống trong mảng "blanks".`,
          severity: 'error',
        });
      }
    } else if (q.type === 'ordering') {
      const qOrder = q as any;
      if (!Array.isArray(qOrder.items) || qOrder.items.length < 2) {
        unsupported.push({
          questionIndex: idx,
          featureName: 'Thiếu các mục sắp xếp thứ tự',
          description: `Câu ${qNum} sắp xếp thứ tự phải có ít nhất 2 mục trong mảng "items".`,
          severity: 'error',
        });
      }
    } else if (q.type === 'multiselect') {
      const qMs = q as any;
      if (!Array.isArray(qMs.options) || qMs.options.length < 2) {
        unsupported.push({
          questionIndex: idx,
          featureName: 'Thiếu phương án nhiều lựa chọn',
          description: `Câu ${qNum} nhiều đáp án phải có ít nhất 2 phương án lựa chọn trong mảng "options".`,
          severity: 'error',
        });
      }
      if (!Array.isArray(qMs.correct) || qMs.correct.length === 0) {
        unsupported.push({
          questionIndex: idx,
          featureName: 'Thiếu danh sách đáp án đúng',
          description: `Câu ${qNum} nhiều đáp án phải có mảng các chỉ số đúng trong trường "correct".`,
          severity: 'error',
        });
      }
    } else if (q.type === 'grouping') {
      const qGroup = q as any;
      if (!Array.isArray(qGroup.categories) || qGroup.categories.length < 2) {
        unsupported.push({
          questionIndex: idx,
          featureName: 'Thiếu nhóm phân loại',
          description: `Câu ${qNum} phân loại nhóm phải có ít nhất 2 nhóm trong "categories".`,
          severity: 'error',
        });
      }
      if (!Array.isArray(qGroup.items) || qGroup.items.length === 0) {
        unsupported.push({
          questionIndex: idx,
          featureName: 'Thiếu các mục phân loại',
          description: `Câu ${qNum} phân loại nhóm phải có các mục trong mảng "items".`,
          severity: 'error',
        });
      }
    } else if (q.type === 'error_identification') {
      const qErr = q as any;
      if (!Array.isArray(qErr.underlines) || qErr.underlines.length === 0) {
        unsupported.push({
          questionIndex: idx,
          featureName: 'Thiếu các phần gạch chân tìm lỗi',
          description: `Câu ${qNum} tìm lỗi sai phải có danh sách các phần gạch chân trong "underlines".`,
          severity: 'error',
        });
      }
    }
  });

  return {
    isFullySupported: unsupported.filter((u) => u.severity === 'error').length === 0,
    totalQuestions: questions.length,
    unsupportedFeatures: unsupported,
  };
}
