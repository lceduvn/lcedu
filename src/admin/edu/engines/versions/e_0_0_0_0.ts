import type { IEngineAdapter } from '../types';
import { resolveExamStructure, type QuizRecord, type Question, type PassageContext, type EduCategoriesConfig } from '../../types';

/**
 * ENGINE e:0.0.0.0 — Baseline Engine (Phiên bản Gốc)
 * Áp dụng nguyên bản cho mọi đề thi cũ được tạo trước đây khi chưa có trường mã phiên bản.
 * Đảm bảo 100% tương thích ngược, tự động chuẩn hóa mọi biến thể dữ liệu (text/content/options object).
 */
export const Engine_0_0_0_0: IEngineAdapter = {
  version: 'e:0.0.0.0',
  name: 'LC Edu Baseline Engine (Legacy)',
  description: 'Trình đọc & tạo đề thi cơ bản ban đầu, áp dụng cho mọi đề thi cũ không có mã phiên bản.',
  releasedAt: '2025-01-01 00:00',

  parse(rawJsonOrObj: any, _categories?: EduCategoriesConfig): QuizRecord {
    let parsed = rawJsonOrObj;
    if (typeof rawJsonOrObj === 'string') {
      try {
        parsed = JSON.parse(rawJsonOrObj);
      } catch (e: any) {
        throw new Error(`[e:0.0.0.0] Cú pháp JSON không hợp lệ: ${e.message}`);
      }
    }

    if (!parsed || typeof parsed !== 'object') {
      throw new Error('[e:0.0.0.0] Dữ liệu đề thi phải là một đối tượng JSON.');
    }

    // 1. Trích xuất danh sách câu hỏi một cách thông minh từ mọi cấu trúc có thể có
    let rawQs: any[] = [];
    if (Array.isArray(parsed)) {
      rawQs = parsed;
    } else if (Array.isArray(parsed.questions)) {
      rawQs = parsed.questions;
    } else if (Array.isArray(parsed.qs)) {
      rawQs = parsed.qs;
    } else if (parsed.quizData && Array.isArray(parsed.quizData.questions)) {
      rawQs = parsed.quizData.questions;
    } else if (parsed.quizData && Array.isArray(parsed.quizData.qs)) {
      rawQs = parsed.quizData.qs;
    } else if (parsed.exam && Array.isArray(parsed.exam.questions)) {
      rawQs = parsed.exam.questions;
    } else if (parsed.data && Array.isArray(parsed.data.questions)) {
      rawQs = parsed.data.questions;
    }

    // 2. Chuẩn hóa từng câu hỏi để đảm bảo không bao giờ bị rỗng
    const qs: Question[] = rawQs.map((q: any, idx: number) => {
      const qText = q.question || q.text || q.content || q.title || q.prompt || q.q || `Câu hỏi ${idx + 1}`;
      const qPts = q.points !== undefined ? Number(q.points) : (q.pts !== undefined ? Number(q.pts) : 0.25);
      const qExp = q.explanation || q.exp || '';
      const qLevel = q.cognitiveLevel || q.level || 'nhan_biet';
      const qId = q.id || `q_${Date.now()}_${idx + 1}`;

      // Chuẩn hóa options: nếu là mảng object [{ text: ... }] -> chuyển thành mảng string
      let rawOptions: any[] = Array.isArray(q.options) ? q.options : (Array.isArray(q.opts) ? q.opts : []);
      const normalizedOptions: string[] = rawOptions.map((opt: any) => {
        if (typeof opt === 'string') return opt;
        if (opt && typeof opt === 'object') return opt.text || opt.label || opt.content || '';
        return String(opt || '');
      });

      // Xác định loại câu hỏi
      let qType = (q.type || q.t || '').toLowerCase();
      if (!qType) {
        if (normalizedOptions.length > 0) qType = 'multiple';
        else if (q.correctAnswers) qType = 'truefalse';
        else if (q.correct) qType = 'short';
        else qType = 'multiple';
      }

      // Chuẩn hóa alias types
      if (qType === 'single' || qType === 'mc' || qType === 'choice' || qType === 'trac_nghiem') {
        qType = 'multiple';
      } else if (qType === 'true_false' || qType === 'tf' || qType === 'dung_sai') {
        qType = 'truefalse';
      } else if (qType === 'short_answer' || qType === 'sa' || qType === 'dien_khuyet' || qType === 'dien_so') {
        qType = 'short';
      } else if (qType === 'tu_luan' || qType === 'es') {
        qType = 'essay';
      }

      // Xử lý đáp án đúng
      let correct = q.correct !== undefined ? q.correct : q.ans;
      if (typeof correct === 'string' && /^[A-Da-d]$/.test(correct.trim())) {
        correct = correct.trim().toUpperCase().charCodeAt(0) - 65;
      }

      // Đảm bảo options của multiple có tối thiểu 4 phương án nếu đang rỗng
      let finalOptions = normalizedOptions;
      if (qType === 'multiple' && finalOptions.length === 0) {
        finalOptions = ['Phương án A', 'Phương án B', 'Phương án C', 'Phương án D'];
      }

      if (qType === 'truefalse') {
        let tfAns = q.correctAnswers || q.ans;
        if (!Array.isArray(tfAns)) {
          if (Array.isArray(q.correctOptionIds)) {
            // Chuẩn Quiz LC: opt_0 và opt_2 đúng
            tfAns = [0, 1, 2, 3].map((i) => q.correctOptionIds.includes(`opt_${i}`));
          } else {
            tfAns = [true, false, false, false];
          }
        }
        return {
          id: qId,
          type: 'truefalse',
          question: qText,
          points: qPts,
          explanation: qExp,
          cognitiveLevel: qLevel,
          options: finalOptions.length >= 4 ? finalOptions : ['Khẳng định a', 'Khẳng định b', 'Khẳng định c', 'Khẳng định d'],
          correctAnswers: tfAns,
        } as Question;
      }

      if (qType === 'short') {
        let ansVal = String(correct || (Array.isArray(q.correctShortAnswers) ? q.correctShortAnswers[0] : ''));
        return {
          id: qId,
          type: 'short',
          question: qText,
          points: qPts,
          explanation: qExp,
          cognitiveLevel: qLevel,
          correct: ansVal,
        } as Question;
      }

      return {
        id: qId,
        type: qType as any,
        question: qText,
        points: qPts,
        explanation: qExp,
        cognitiveLevel: qLevel,
        options: finalOptions,
        correct: typeof correct === 'number' ? correct : 0,
        ...q,
      } as Question;
    });

    // 3. Trích xuất danh sách ngữ liệu
    let rawPassages: PassageContext[] = [];
    if (Array.isArray(parsed.passages)) {
      rawPassages = parsed.passages;
    } else if (parsed.quizData && Array.isArray(parsed.quizData.passages)) {
      rawPassages = parsed.quizData.passages;
    } else if (parsed.passage && typeof parsed.passage === 'object') {
      rawPassages = [
        {
          id: parsed.passage.id || `p_${Date.now().toString(36)}`,
          title: parsed.passage.title || 'Ngữ liệu đọc hiểu',
          content: parsed.passage.content || '',
          imageUrl: parsed.passage.imageUrl,
          audioUrl: parsed.passage.audioUrl,
          videoUrl: parsed.passage.videoUrl,
          shuffleQuestions: true,
        },
      ];
    }

    const title = parsed.title || parsed.quizTitle || parsed.name || (parsed.quizData && parsed.quizData.title) || 'Đề kiểm tra trực tuyến';
    const grade = parsed.grade || parsed.class || (parsed.quizData && (parsed.quizData.grade || parsed.quizData.class)) || 'Lớp 12';
    const subject = parsed.subject || (parsed.quizData && parsed.quizData.subject) || 'Toán học';
    const examType = parsed.examType || (parsed.quizData && parsed.quizData.examType) || 'Kiểm tra định kỳ (1 tiết / Giữa kỳ)';
    const matrixDuration = Number(parsed.matrixDuration || parsed.duration || 45);
    const fullDuration = Number(parsed.fullDuration || 90);

    const examStructure = resolveExamStructure(parsed);

    const record: QuizRecord = {
      id: parsed.id || `QUIZ_${Date.now()}`,
      title,
      grade,
      class: grade,
      subject,
      examType,
      author: parsed.author || 'Giáo viên',
      school: parsed.school || '',
      book: parsed.book || '',
      description: parsed.description || parsed.desc || '',
      collaborators: Array.isArray(parsed.collaborators) ? parsed.collaborators : [],
      duration: matrixDuration,
      matrixDuration,
      fullDuration,
      examStructure,
      proctoring: parsed.proctoring,
      attachedDocument: parsed.attachedDocument || parsed.quizData?.attachedDocument || null,
      examDisplayMode: parsed.examDisplayMode || parsed.quizData?.examDisplayMode || (parsed.attachedDocument || parsed.quizData?.attachedDocument ? 'both' : 'interactive_only'),
      examVariants: Array.isArray(parsed.examVariants) ? parsed.examVariants : Array.isArray(parsed.quizData?.examVariants) ? parsed.quizData.examVariants : [],
      variantShuffleMode: parsed.variantShuffleMode || parsed.quizData?.variantShuffleMode || 'fixed_variants',
      linkedLessonId: parsed.linkedLessonId || parsed.quizData?.linkedLessonId || null,
      linkedLessonTitle: parsed.linkedLessonTitle || parsed.quizData?.linkedLessonTitle || null,
      passages: rawPassages,
      questions: qs,
      eduspaceV3: true,
      quizData: {
        title,
        grade,
        class: grade,
        subject,
        examType,
        author: parsed.author || 'Giáo viên',
        school: parsed.school || '',
        book: parsed.book || '',
        description: parsed.description || parsed.desc || '',
        collaborators: Array.isArray(parsed.collaborators) ? parsed.collaborators : [],
        duration: matrixDuration,
        matrixDuration,
        fullDuration,
        examStructure,
        proctoring: parsed.proctoring,
        attachedDocument: parsed.attachedDocument || parsed.quizData?.attachedDocument || null,
        examDisplayMode: parsed.examDisplayMode || parsed.quizData?.examDisplayMode || (parsed.attachedDocument || parsed.quizData?.attachedDocument ? 'both' : 'interactive_only'),
        examVariants: Array.isArray(parsed.examVariants) ? parsed.examVariants : Array.isArray(parsed.quizData?.examVariants) ? parsed.quizData.examVariants : [],
        variantShuffleMode: parsed.variantShuffleMode || parsed.quizData?.variantShuffleMode || 'fixed_variants',
        linkedLessonId: parsed.linkedLessonId || parsed.quizData?.linkedLessonId || null,
        linkedLessonTitle: parsed.linkedLessonTitle || parsed.quizData?.linkedLessonTitle || null,
        passages: rawPassages,
        questions: qs,
      },
    };

    return record;
  },

  serialize(exam: QuizRecord | any, _categories?: EduCategoriesConfig): string {
    const qData = exam.quizData || exam;
    const qs = exam.questions || qData.questions || [];
    const passages = exam.passages || qData.passages || [];

    const payload: any = {
      title: exam.title || qData.title || '',
      grade: exam.grade || exam.class || qData.grade || 'Lớp 12',
      subject: exam.subject || qData.subject || 'Toán học',
      examType: exam.examType || qData.examType || 'Kiểm tra định kỳ (1 tiết / Giữa kỳ)',
      matrixDuration: exam.matrixDuration || qData.matrixDuration || 45,
      fullDuration: exam.fullDuration || qData.fullDuration || 90,
      author: exam.author || qData.author || 'Giáo viên',
      school: exam.school || qData.school || '',
      book: exam.book || qData.book || '',
      description: exam.description || qData.description || '',
      collaborators: exam.collaborators || qData.collaborators || [],
    };

    if (exam.examStructure || qData.examStructure) {
      payload.examStructure = exam.examStructure || qData.examStructure;
    }
    if (exam.proctoring || qData.proctoring) {
      payload.proctoring = exam.proctoring || qData.proctoring;
    }
    if (exam.attachedDocument || qData.attachedDocument) {
      payload.attachedDocument = exam.attachedDocument || qData.attachedDocument;
    }
    if (exam.examDisplayMode || qData.examDisplayMode) {
      payload.examDisplayMode = exam.examDisplayMode || qData.examDisplayMode;
    }
    if (Array.isArray(exam.examVariants || qData.examVariants) && (exam.examVariants || qData.examVariants).length > 0) {
      payload.examVariants = exam.examVariants || qData.examVariants;
    }
    if (exam.variantShuffleMode || qData.variantShuffleMode) {
      payload.variantShuffleMode = exam.variantShuffleMode || qData.variantShuffleMode;
    }
    if (exam.linkedLessonId || qData.linkedLessonId) {
      payload.linkedLessonId = exam.linkedLessonId || qData.linkedLessonId;
    }
    if (exam.linkedLessonTitle || qData.linkedLessonTitle) {
      payload.linkedLessonTitle = exam.linkedLessonTitle || qData.linkedLessonTitle;
    }
    if (Array.isArray(passages) && passages.length > 0) {
      payload.passages = passages;
    }

    payload.questions = qs;

    return JSON.stringify(payload, null, 2);
  },

  validate(rawJsonOrObj: any): { isValid: boolean; errors: string[]; warnings?: string[] } {
    const errors: string[] = [];
    let parsed = rawJsonOrObj;
    if (typeof rawJsonOrObj === 'string') {
      try {
        parsed = JSON.parse(rawJsonOrObj);
      } catch (e: any) {
        return { isValid: false, errors: [`Lỗi cú pháp JSON: ${e.message}`] };
      }
    }
    if (!parsed || typeof parsed !== 'object') {
      return { isValid: false, errors: ['Dữ liệu phải là JSON hợp lệ.'] };
    }
    return { isValid: true, errors: [] };
  },
};
