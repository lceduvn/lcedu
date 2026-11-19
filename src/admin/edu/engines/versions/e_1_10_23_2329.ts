import type { IEngineAdapter } from '../types';
import { resolveExamStructure, type QuizRecord, type Question, type PassageContext, type EduCategoriesConfig } from '../../types';
import {
  resolveSubjectName,
  toSubjectCode,
  resolveExamTypeName,
  toExamTypeCode,
  resolveGradeName,
  toGradeCode,
} from '../categoryCodes';

export const ENGINE_VERSION_1_10_23_2329 = 'e:1.10.23.2329';

/**
 * Helper chuẩn hóa mảng options sang mảng string sạch
 */
function normalizeOptionsToStrings(rawOpts: any): string[] {
  if (!Array.isArray(rawOpts)) return [];
  return rawOpts.map((opt: any) => {
    if (typeof opt === 'string') return opt;
    if (opt && typeof opt === 'object') return opt.text || opt.label || opt.content || '';
    return String(opt || '');
  });
}

/**
 * ENGINE e:1.10.23.2329 — Compact Canonical Engine (Chuẩn Rút Gọn Mới)
 * Giảm ~45% ký tự thừa, tiết kiệm ~45% Token AI, duy nhất 1 cách viết và ánh xạ mã môn/loại đề.
 */
export const Engine_1_10_23_2329: IEngineAdapter = {
  version: ENGINE_VERSION_1_10_23_2329,
  name: 'LC Edu Compact Canonical Engine',
  description: 'Trình đọc & tạo đề thi rút gọn siêu tối ưu, tiết kiệm 45% ký tự, duy nhất 1 cách viết chuẩn xác và phân giải mã môn/loại kiểm tra.',
  releasedAt: '2026-10-23 23:29',

  parse(rawJsonOrObj: any, categories?: EduCategoriesConfig): QuizRecord {
    let raw = rawJsonOrObj;
    if (typeof rawJsonOrObj === 'string') {
      try {
        raw = JSON.parse(rawJsonOrObj);
      } catch (e: any) {
        throw new Error(`[${ENGINE_VERSION_1_10_23_2329}] Cú pháp JSON không hợp lệ: ${e.message}`);
      }
    }

    if (!raw || typeof raw !== 'object') {
      throw new Error(`[${ENGINE_VERSION_1_10_23_2329}] Dữ liệu đề thi phải là một đối tượng JSON.`);
    }

    // 1. Phân giải Metadata
    const title = raw.title || (raw.quizData && raw.quizData.title) || 'Đề kiểm tra trực tuyến';
    const grade = resolveGradeName(raw.grade || raw.class || (raw.quizData && (raw.quizData.grade || raw.quizData.class)) || 'Lớp 12');
    const subject = resolveSubjectName(raw.sub || raw.subject || (raw.quizData && raw.quizData.subject) || '', categories);
    const examType = resolveExamTypeName(raw.type || raw.examType || (raw.quizData && raw.quizData.examType) || '', categories);
    const matrixDuration = Number(raw.mTime || raw.matrixDuration || raw.duration || 45);
    const fullDuration = Number(raw.fTime || raw.fullDuration || 90);
    const author = raw.author || (raw.quizData && raw.quizData.author) || 'Giáo viên';
    const school = raw.school || (raw.quizData && raw.quizData.school) || '';
    const book = raw.book || (raw.quizData && raw.quizData.book) || '';
    const description = raw.desc || raw.description || (raw.quizData && raw.quizData.description) || '';
    const collaborators = Array.isArray(raw.collabs || raw.collaborators) ? (raw.collabs || raw.collaborators) : [];

    // 2. Phân giải Ngữ liệu chung (Passages)
    const rawPassagesList = Array.isArray(raw.passages)
      ? raw.passages
      : raw.quizData && Array.isArray(raw.quizData.passages)
      ? raw.quizData.passages
      : [];
    const passages: PassageContext[] = rawPassagesList.map((p: any, idx: number) => ({
      id: p.id || `p${idx + 1}`,
      title: p.title || `Ngữ liệu ${idx + 1}`,
      content: p.content || '',
      imageUrl: p.img || p.imageUrl,
      audioUrl: p.audio || p.audioUrl,
      maxAudioPlays: p.plays !== undefined ? Number(p.plays) : p.maxAudioPlays,
      videoUrl: p.video || p.videoUrl,
      shuffleQuestions: p.shuffle !== undefined ? !!p.shuffle : true,
    }));

    // 3. Phân giải Danh sách câu hỏi (qs hoặc questions)
    let rawQsList: any[] = [];
    if (Array.isArray(raw)) {
      rawQsList = raw;
    } else if (Array.isArray(raw.qs)) {
      rawQsList = raw.qs;
    } else if (Array.isArray(raw.questions)) {
      rawQsList = raw.questions;
    } else if (raw.quizData && Array.isArray(raw.quizData.qs)) {
      rawQsList = raw.quizData.qs;
    } else if (raw.quizData && Array.isArray(raw.quizData.questions)) {
      rawQsList = raw.quizData.questions;
    }

    const questions: Question[] = rawQsList.map((q: any, idx: number) => {
      const qId = q.id || `q${idx + 1}`;
      const qText = q.q || q.question || q.text || q.content || q.title || q.prompt || `Câu hỏi ${idx + 1}`;
      const qPts = q.pts !== undefined ? Number(q.pts) : (q.points !== undefined ? Number(q.points) : 0.25);
      const qExp = q.exp || q.explanation || '';
      const qLevel = q.level || q.cognitiveLevel || 'nhan_biet';
      const qPid = q.pid || q.passageId;
      const qImg = q.img || q.imageUrl;
      const qAudio = q.audio || q.audioUrl;
      const qPlays = q.plays !== undefined ? Number(q.plays) : q.maxAudioPlays;
      const qVideo = q.video || q.videoUrl;

      const baseInfo = {
        id: qId,
        question: qText,
        points: qPts,
        explanation: qExp,
        cognitiveLevel: qLevel,
        passageId: qPid,
        imageUrl: qImg,
        audioUrl: qAudio,
        maxAudioPlays: qPlays,
        videoUrl: qVideo,
      };

      const normalizedOpts = normalizeOptionsToStrings(q.opts || q.options);
      let typeKey = (q.t || q.type || '').toLowerCase();

      // Tự động nhận diện nếu không có type
      if (!typeKey) {
        if (normalizedOpts.length > 0) typeKey = 'mc';
        else if (q.correctAnswers) typeKey = 'tf';
        else if (q.correct || q.ans) typeKey = 'sa';
        else typeKey = 'mc';
      }

      switch (typeKey) {
        case 'mc':
        case 'multiple':
        case 'single':
        case 'choice':
        case 'multiple_choice':
        case 'trac_nghiem': {
          let correctIdx = 0;
          if (typeof q.ans === 'number') {
            correctIdx = q.ans;
          } else if (typeof q.ans === 'string' && /^[A-Da-d]$/.test(q.ans.trim())) {
            correctIdx = q.ans.trim().toUpperCase().charCodeAt(0) - 65;
          } else if (typeof q.correct === 'number') {
            correctIdx = q.correct;
          } else if (typeof q.correct === 'string' && /^[A-Da-d]$/.test(q.correct.trim())) {
            correctIdx = q.correct.trim().toUpperCase().charCodeAt(0) - 65;
          }
          return {
            ...baseInfo,
            type: 'multiple',
            options: normalizedOpts.length > 0 ? normalizedOpts : ['Phương án A', 'Phương án B', 'Phương án C', 'Phương án D'],
            correct: correctIdx,
          } as Question;
        }

        case 'tf':
        case 'truefalse':
        case 'true_false':
        case 'dung_sai': {
          let tfAns: boolean[] = [true, false, false, false];
          if (Array.isArray(q.ans || q.correctAnswers)) {
            tfAns = (q.ans || q.correctAnswers).map((v: any) => !!v);
          } else if (typeof q.ans === 'string') {
            tfAns = q.ans.split('').map((char: string) => {
              const c = char.toUpperCase();
              return c === 'T' || c === 'Đ' || c === '1';
            });
          } else if (Array.isArray(q.correctOptionIds)) {
            tfAns = [0, 1, 2, 3].map((i) => q.correctOptionIds.includes(`opt_${i}`));
          }
          return {
            ...baseInfo,
            type: 'truefalse',
            options: normalizedOpts.length >= 4 ? normalizedOpts : ['Khẳng định a', 'Khẳng định b', 'Khẳng định c', 'Khẳng định d'],
            correctAnswers: tfAns,
          } as Question;
        }

        case 'sa':
        case 'short':
        case 'short_answer':
        case 'dien_khuyet':
        case 'dien_so': {
          const ansStr = q.ans !== undefined
            ? String(q.ans)
            : q.correct !== undefined
            ? String(q.correct)
            : Array.isArray(q.correctShortAnswers)
            ? String(q.correctShortAnswers[0] || '')
            : '';
          return {
            ...baseInfo,
            type: 'short',
            correct: ansStr,
          } as Question;
        }

        case 'es':
        case 'essay':
        case 'tu_luan': {
          return {
            ...baseInfo,
            type: 'essay',
            correct: q.ans !== undefined ? String(q.ans) : (q.correct !== undefined ? String(q.correct) : ''),
            allowAttachments: q.attach !== undefined ? !!q.attach : !!q.allowAttachments,
            rubric: Array.isArray(q.rubric) ? q.rubric : [],
          } as Question;
        }

        case 'ma':
        case 'matching': {
          let pairs: { id: string; left: string; right: string }[] = [];
          if (Array.isArray(q.pairs)) {
            pairs = q.pairs.map((pair: any, pIdx: number) => {
              if (Array.isArray(pair)) {
                return { id: String(pIdx + 1), left: String(pair[0] || ''), right: String(pair[1] || '') };
              }
              return { id: String(pIdx + 1), left: String(pair.left || ''), right: String(pair.right || '') };
            });
          }
          return {
            ...baseInfo,
            type: 'matching',
            pairs,
          } as Question;
        }

        case 'cl':
        case 'cloze': {
          let blanks: { id: string; correct: string }[] = [];
          if (Array.isArray(q.blanks)) {
            blanks = q.blanks.map((b: any, bIdx: number) => {
              if (typeof b === 'string') {
                return { id: String(bIdx + 1), correct: b };
              }
              return { id: String(bIdx + 1), correct: String(b.correct || '') };
            });
          }
          return {
            ...baseInfo,
            type: 'cloze',
            blanks,
          } as Question;
        }

        case 'od':
        case 'ordering': {
          let items: { id: string; text: string }[] = [];
          if (Array.isArray(q.items)) {
            items = q.items.map((it: any, iIdx: number) => {
              if (typeof it === 'string') {
                return { id: String(iIdx + 1), text: it };
              }
              return { id: String(iIdx + 1), text: String(it.text || '') };
            });
          }
          return {
            ...baseInfo,
            type: 'ordering',
            items,
          } as Question;
        }

        case 'ms':
        case 'multiselect': {
          const msAns = Array.isArray(q.ans || q.correct) ? (q.ans || q.correct).map((v: any) => Number(v)) : [0];
          return {
            ...baseInfo,
            type: 'multiselect',
            options: normalizedOpts.length > 0 ? normalizedOpts : ['', '', '', ''],
            correct: msAns,
            partialCredit: q.partial !== undefined ? !!q.partial : !!q.partialCredit,
          } as Question;
        }

        case 'gr':
        case 'grouping': {
          const rawCats = Array.isArray(q.cats) ? q.cats : (Array.isArray(q.categories) ? q.categories : []);
          const categoriesList = rawCats.map((c: any, cIdx: number) => ({
            id: String(cIdx),
            name: typeof c === 'string' ? c : (c.name || `Nhóm ${cIdx + 1}`),
          }));

          const rawItems = Array.isArray(q.items) ? q.items : [];
          const itemsList = rawItems.map((it: any, itIdx: number) => ({
            id: String(itIdx + 1),
            text: typeof it === 'string' ? it : (it.text || ''),
            categoryId: String(it.cat !== undefined ? it.cat : (it.categoryId || '0')),
          }));

          return {
            ...baseInfo,
            type: 'grouping',
            categories: categoriesList,
            items: itemsList,
          } as Question;
        }

        case 'ei':
        case 'error_identification': {
          const rawParts = Array.isArray(q.parts) ? q.parts : (Array.isArray(q.underlines) ? q.underlines : []);
          const underlines = rawParts.map((p: any, pIdx: number) => ({
            id: p.id || String.fromCharCode(65 + pIdx),
            text: p.text || '',
            isError: p.err !== undefined ? !!p.err : !!p.isError,
          }));

          return {
            ...baseInfo,
            type: 'error_identification',
            underlines,
            correctCorrection: q.correct || q.correctCorrection || '',
          } as Question;
        }

        default:
          return {
            ...baseInfo,
            type: 'multiple',
            options: normalizedOpts.length > 0 ? normalizedOpts : ['Phương án A', 'Phương án B', 'Phương án C', 'Phương án D'],
            correct: 0,
          } as Question;
      }
    });

    const record: QuizRecord = {
      id: raw.id || `QUIZ_${Date.now()}`,
      title,
      grade,
      class: grade,
      subject,
      examType,
      author,
      school,
      book,
      description,
      collaborators,
      duration: matrixDuration,
      matrixDuration,
      fullDuration,
      examStructure: resolveExamStructure(raw),
      proctoring: raw.proctor || raw.proctoring,
      attachedDocument: raw.attachedDocument || raw.quizData?.attachedDocument || null,
      examDisplayMode: raw.examDisplayMode || raw.quizData?.examDisplayMode || (raw.attachedDocument || raw.quizData?.attachedDocument ? 'both' : 'interactive_only'),
      examVariants: Array.isArray(raw.examVariants) ? raw.examVariants : Array.isArray(raw.quizData?.examVariants) ? raw.quizData.examVariants : [],
      variantShuffleMode: raw.variantShuffleMode || raw.quizData?.variantShuffleMode || 'fixed_variants',
      linkedLessonId: raw.linkedLessonId || raw.quizData?.linkedLessonId || null,
      linkedLessonTitle: raw.linkedLessonTitle || raw.quizData?.linkedLessonTitle || null,
      passages,
      questions,
      eduspaceV3: true,
      quizData: {
        title,
        grade,
        class: grade,
        subject,
        examType,
        author,
        school,
        book,
        description,
        collaborators,
        duration: matrixDuration,
        matrixDuration,
        fullDuration,
        examStructure: resolveExamStructure(raw),
        proctoring: raw.proctor || raw.proctoring,
        attachedDocument: raw.attachedDocument || raw.quizData?.attachedDocument || null,
        examDisplayMode: raw.examDisplayMode || raw.quizData?.examDisplayMode || (raw.attachedDocument || raw.quizData?.attachedDocument ? 'both' : 'interactive_only'),
        examVariants: Array.isArray(raw.examVariants) ? raw.examVariants : Array.isArray(raw.quizData?.examVariants) ? raw.quizData.examVariants : [],
        variantShuffleMode: raw.variantShuffleMode || raw.quizData?.variantShuffleMode || 'fixed_variants',
        linkedLessonId: raw.linkedLessonId || raw.quizData?.linkedLessonId || null,
        linkedLessonTitle: raw.linkedLessonTitle || raw.quizData?.linkedLessonTitle || null,
        passages,
        questions,
      },
    };

    return record;
  },

  serialize(exam: QuizRecord | any, categories?: EduCategoriesConfig): string {
    const qData = exam.quizData || exam;
    const questions: Question[] = exam.questions || qData.questions || [];
    const passages: PassageContext[] = exam.passages || qData.passages || [];

    const compactPassages = passages.map((p) => {
      const pObj: any = {
        id: p.id,
        title: p.title,
        content: p.content,
      };
      if (p.imageUrl) pObj.img = p.imageUrl;
      if (p.audioUrl) pObj.audio = p.audioUrl;
      if (p.maxAudioPlays !== undefined && p.maxAudioPlays > 0) pObj.plays = p.maxAudioPlays;
      if (p.videoUrl) pObj.video = p.videoUrl;
      if (p.shuffleQuestions !== undefined) pObj.shuffle = p.shuffleQuestions;
      return pObj;
    });

    const compactQuestions = questions.map((q: any, idx: number) => {
      const qObj: any = {
        id: q.id || `q${idx + 1}`,
      };

      const qText = q.question || q.text || q.content || q.title || q.prompt || q.q || `Câu ${idx + 1}`;
      const normalizedOpts = normalizeOptionsToStrings(q.options || q.opts);

      let qType = (q.type || q.t || '').toLowerCase();
      if (!qType) {
        if (normalizedOpts.length > 0) qType = 'multiple';
        else if (q.correctAnswers) qType = 'truefalse';
        else if (q.correct !== undefined) qType = 'short';
        else qType = 'multiple';
      }

      // Ánh xạ dạng câu hỏi sang mã 2 ký tự chuẩn
      switch (qType) {
        case 'multiple':
        case 'single':
        case 'choice':
        case 'mc':
        case 'multiple_choice':
        case 'trac_nghiem': {
          qObj.t = 'mc';
          qObj.q = qText;
          qObj.opts = normalizedOpts.length > 0 ? normalizedOpts : ['Phương án A', 'Phương án B', 'Phương án C', 'Phương án D'];
          let correctIdx = 0;
          if (typeof q.correct === 'number') {
            correctIdx = q.correct;
          } else if (typeof q.ans === 'number') {
            correctIdx = q.ans;
          } else if (typeof q.correct === 'string' && /^[A-Da-d]$/.test(q.correct.trim())) {
            correctIdx = q.correct.trim().toUpperCase().charCodeAt(0) - 65;
          } else if (typeof q.ans === 'string' && /^[A-Da-d]$/.test(q.ans.trim())) {
            correctIdx = q.ans.trim().toUpperCase().charCodeAt(0) - 65;
          }
          qObj.ans = correctIdx;
          break;
        }

        case 'truefalse':
        case 'true_false':
        case 'tf':
        case 'dung_sai': {
          qObj.t = 'tf';
          qObj.q = qText;
          qObj.opts = normalizedOpts.length >= 4 ? normalizedOpts : ['Khẳng định a', 'Khẳng định b', 'Khẳng định c', 'Khẳng định d'];
          let tfAns = q.correctAnswers || q.ans;
          if (!Array.isArray(tfAns)) {
            if (Array.isArray(q.correctOptionIds)) {
              tfAns = [0, 1, 2, 3].map((i) => q.correctOptionIds.includes(`opt_${i}`));
            } else {
              tfAns = [true, false, false, false];
            }
          }
          qObj.ans = tfAns;
          break;
        }

        case 'short':
        case 'short_answer':
        case 'sa':
        case 'dien_khuyet':
        case 'dien_so': {
          qObj.t = 'sa';
          qObj.q = qText;
          const ans = q.correct !== undefined ? String(q.correct) : (q.ans !== undefined ? String(q.ans) : (Array.isArray(q.correctShortAnswers) ? String(q.correctShortAnswers[0] || '') : ''));
          qObj.ans = ans;
          break;
        }

        case 'essay':
        case 'es':
        case 'tu_luan': {
          qObj.t = 'es';
          qObj.q = qText;
          if (q.correct) qObj.ans = q.correct;
          if (q.allowAttachments || q.attach) qObj.attach = true;
          if (Array.isArray(q.rubric) && q.rubric.length > 0) qObj.rubric = q.rubric;
          break;
        }

        case 'matching':
        case 'ma': {
          qObj.t = 'ma';
          qObj.q = qText;
          qObj.pairs = (q.pairs || []).map((p: any) => [p.left || p[0] || '', p.right || p[1] || '']);
          break;
        }

        case 'cloze':
        case 'cl': {
          qObj.t = 'cl';
          qObj.q = qText;
          qObj.blanks = (q.blanks || []).map((b: any) => (typeof b === 'string' ? b : b.correct || ''));
          break;
        }

        case 'ordering':
        case 'od': {
          qObj.t = 'od';
          qObj.q = qText;
          qObj.items = (q.items || []).map((it: any) => (typeof it === 'string' ? it : it.text || ''));
          break;
        }

        case 'multiselect':
        case 'ms': {
          qObj.t = 'ms';
          qObj.q = qText;
          qObj.opts = normalizedOpts;
          qObj.ans = Array.isArray(q.correct || q.ans) ? (q.correct || q.ans) : [0];
          if (q.partialCredit || q.partial) qObj.partial = true;
          break;
        }

        case 'grouping':
        case 'gr': {
          qObj.t = 'gr';
          qObj.q = qText;
          qObj.cats = (q.categories || q.cats || []).map((c: any) => typeof c === 'string' ? c : c.name || '');
          qObj.items = (q.items || []).map((it: any) => ({
            text: typeof it === 'string' ? it : it.text || '',
            cat: Number(it.categoryId || it.cat) || 0,
          }));
          break;
        }

        case 'error_identification':
        case 'ei': {
          qObj.t = 'ei';
          qObj.q = qText;
          qObj.parts = (q.underlines || q.parts || []).map((p: any) => ({
            id: p.id,
            text: p.text || '',
            err: !!(p.err !== undefined ? p.err : p.isError),
          }));
          qObj.correct = q.correctCorrection || q.correct || '';
          break;
        }

        default:
          qObj.t = 'mc';
          qObj.q = qText;
          qObj.opts = normalizedOpts.length > 0 ? normalizedOpts : ['Phương án A', 'Phương án B', 'Phương án C', 'Phương án D'];
          qObj.ans = 0;
          break;
      }

      // Điểm số: nếu khác 0.25 thì ghi vào
      if (q.points !== undefined && q.points !== 0.25) {
        qObj.pts = q.points;
      } else if (q.pts !== undefined && q.pts !== 0.25) {
        qObj.pts = q.pts;
      }

      // Lời giải thích
      const explanation = q.explanation || q.exp;
      if (explanation && typeof explanation === 'string' && explanation.trim()) {
        qObj.exp = explanation.trim();
      }

      // Mức độ nhận thức
      const level = q.cognitiveLevel || q.level;
      if (level) {
        qObj.level = level;
      }

      // Ngữ liệu liên kết
      const passageId = q.passageId || q.pid;
      if (passageId) {
        qObj.pid = passageId;
      }

      // Đa phương tiện
      const img = q.imageUrl || q.img;
      if (img) qObj.img = img;
      const audio = q.audioUrl || q.audio;
      if (audio) qObj.audio = audio;
      const plays = q.maxAudioPlays !== undefined ? q.maxAudioPlays : q.plays;
      if (plays !== undefined && plays > 0) qObj.plays = plays;
      const video = q.videoUrl || q.video;
      if (video) qObj.video = video;

      return qObj;
    });

    const payload: any = {
      e: ENGINE_VERSION_1_10_23_2329,
      title: exam.title || qData.title || '',
      grade: toGradeCode(exam.grade || exam.class || qData.grade || qData.class || 'Lớp 12'),
      sub: toSubjectCode(exam.subject || qData.subject || 'Toán học', categories),
      type: toExamTypeCode(exam.examType || qData.examType || 'Kiểm tra định kỳ (1 tiết / Giữa kỳ)', categories),
      mTime: exam.matrixDuration || qData.matrixDuration || 45,
      fTime: exam.fullDuration || qData.fullDuration || 90,
      author: exam.author || qData.author || 'Giáo viên',
    };

    if (exam.school || qData.school) payload.school = exam.school || qData.school;
    if (exam.book || qData.book) payload.book = exam.book || qData.book;
    if (exam.description || qData.description) payload.desc = exam.description || qData.description;
    if (Array.isArray(exam.collaborators || qData.collaborators) && (exam.collaborators || qData.collaborators).length > 0) {
      payload.collabs = exam.collaborators || qData.collaborators;
    }
    if (exam.examStructure || qData.examStructure) payload.matrix = exam.examStructure || qData.examStructure;
    if (exam.proctoring || qData.proctoring) payload.proctor = exam.proctoring || qData.proctoring;
    if (exam.attachedDocument || qData.attachedDocument) payload.attachedDocument = exam.attachedDocument || qData.attachedDocument;
    if (exam.examDisplayMode || qData.examDisplayMode) payload.examDisplayMode = exam.examDisplayMode || qData.examDisplayMode;
    if (Array.isArray(exam.examVariants || qData.examVariants) && (exam.examVariants || qData.examVariants).length > 0) {
      payload.examVariants = exam.examVariants || qData.examVariants;
    }
    if (exam.variantShuffleMode || qData.variantShuffleMode) payload.variantShuffleMode = exam.variantShuffleMode || qData.variantShuffleMode;
    if (exam.linkedLessonId || qData.linkedLessonId) payload.linkedLessonId = exam.linkedLessonId || qData.linkedLessonId;
    if (exam.linkedLessonTitle || qData.linkedLessonTitle) payload.linkedLessonTitle = exam.linkedLessonTitle || qData.linkedLessonTitle;
    if (compactPassages.length > 0) payload.passages = compactPassages;

    payload.qs = compactQuestions;

    return JSON.stringify(payload, null, 2);
  },

  validate(rawJsonOrObj: any): { isValid: boolean; errors: string[]; warnings?: string[] } {
    const errors: string[] = [];
    const warnings: string[] = [];

    let raw = rawJsonOrObj;
    if (typeof rawJsonOrObj === 'string') {
      try {
        raw = JSON.parse(rawJsonOrObj);
      } catch (e: any) {
        errors.push(`[${ENGINE_VERSION_1_10_23_2329}] Lỗi cú pháp JSON: ${e.message}`);
        return { isValid: false, errors };
      }
    }

    if (!raw || typeof raw !== 'object') {
      errors.push('Dữ liệu phải là đối tượng JSON hợp lệ.');
      return { isValid: false, errors };
    }

    if (!raw.e) {
      warnings.push(`Dữ liệu chưa có trường định danh phiên bản "e: "${ENGINE_VERSION_1_10_23_2329}". Sẽ được chuẩn hóa khi lưu.`);
    }

    const qs = raw.qs || raw.questions;
    if (!Array.isArray(qs) || qs.length === 0) {
      errors.push('Đề thi phải có ít nhất 1 câu hỏi trong mảng "qs".');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
  },
};
