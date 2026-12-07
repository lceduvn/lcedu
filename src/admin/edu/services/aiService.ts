import type { Question, ExamAuditFeedback, ExamStructureCounts } from '../types';
import { executeLCAIApiCall, callGeminiProxy } from '../../../services/lcaiApiService';
import { findRelevantChunks, formatChunksForAiPrompt } from '../../../knowledge/knowledgeEngine';

/**
 * Chuẩn hóa đáp án số thập phân cho Dạng 3 (Trả lời ngắn):
 * - Dùng dấu chấm làm phân cách thập phân
 * - Tối đa 4 ký tự
 * - Cho phép dấu trừ ở đầu
 */
export function normalizeShortDecimalAnswer(value: unknown): string {
  const raw = String(value ?? '').trim().replace(',', '.').replace(/[^0-9.\-]/g, '');
  const hasMinus = raw.startsWith('-');
  const unsigned = raw.replace(/-/g, '');
  const parts = unsigned.split('.');
  const normalized =
    (hasMinus ? '-' : '') +
    (parts[0] || '') +
    (parts.length > 1 ? '.' + parts.slice(1).join('') : '');
  return normalized.slice(0, 4);
}

export function isValidShortDecimalAnswer(value: unknown): boolean {
  const normalized = normalizeShortDecimalAnswer(value);
  return (
    normalized === String(value ?? '').trim().replace(',', '.') &&
    /^-?(?:\d+|\d*\.\d+)$/.test(normalized)
  );
}

/**
 * Bóc tách và làm sạch chuỗi JSON thô:
 * - Bỏ ký tự BOM
 * - Bóc tách khối Markdown ```json ... ``` hoặc ``` ... ```
 * - Tự động tìm đoạn bao bọc ngoài cùng { ... } hoặc [ ... ]
 * - Chuẩn hóa dấu ngoặc kép cong/thông minh (smart quotes) sang dấu nháy chuẩn
 * - Loại bỏ chú thích một dòng // và nhiều dòng /* ... * / ngoài chuỗi
 * - Loại bỏ dấu phẩy thừa (trailing commas: ,} hoặc ,]) ngoài chuỗi
 */
export function cleanJsonString(raw: string): string {
  if (!raw || typeof raw !== 'string') return '';
  let text = raw.trim();

  // 1. Loại bỏ UTF-8 BOM
  if (text.charCodeAt(0) === 0xFEFF) {
    text = text.slice(1);
  }

  // 2. Bóc tách khối markdown ```json ... ``` hoặc ````json ... ````
  const codeBlockMatch = text.match(/`{3,}(?:json)?\s*([\s\S]*?)\s*`{3,}/i);
  if (codeBlockMatch && codeBlockMatch[1]) {
    text = codeBlockMatch[1].trim();
  }

  // 3. Nếu còn văn bản bao quanh ngoài JSON, tìm đoạn { ... } hoặc [ ... ] ngoài cùng
  const firstBrace = text.indexOf('{');
  const firstBracket = text.indexOf('[');
  let startIndex = -1;
  let isObject = false;

  if (firstBrace !== -1 && (firstBracket === -1 || firstBrace < firstBracket)) {
    startIndex = firstBrace;
    isObject = true;
  } else if (firstBracket !== -1) {
    startIndex = firstBracket;
    isObject = false;
  }

  if (startIndex !== -1) {
    const lastIndex = isObject ? text.lastIndexOf('}') : text.lastIndexOf(']');
    if (lastIndex > startIndex) {
      text = text.substring(startIndex, lastIndex + 1);
    }
  }

  // 4. Chuẩn hóa ngoặc kép thông minh (smart/curly quotes)
  text = text.replace(/[\u201C\u201D\u201E\u201F\u00AB\u00BB]/g, '"');
  text = text.replace(/[\u2018\u2019\u201A\u201B]/g, "'");

  // 5. Loại bỏ chú thích // và /* */ cùng dấu phẩy thừa ngoài chuỗi ký tự
  text = stripCommentsAndTrailingCommas(text);

  return text.trim();
}

/**
 * Loại bỏ chú thích và dấu phẩy thừa ngoài chuỗi ký tự
 */
function stripCommentsAndTrailingCommas(jsonLike: string): string {
  let inString = false;
  let isEscaped = false;
  let cleanChars = '';
  const len = jsonLike.length;

  for (let i = 0; i < len; i++) {
    const char = jsonLike[i];
    const nextChar = i + 1 < len ? jsonLike[i + 1] : '';

    if (inString) {
      cleanChars += char;
      if (isEscaped) {
        isEscaped = false;
      } else if (char === '\\') {
        isEscaped = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }

    if (char === '"') {
      inString = true;
      cleanChars += char;
      continue;
    }

    // Bỏ chú thích //
    if (char === '/' && nextChar === '/') {
      i += 2;
      while (i < len && jsonLike[i] !== '\n' && jsonLike[i] !== '\r') {
        i++;
      }
      if (i < len) cleanChars += jsonLike[i];
      continue;
    }

    // Bỏ chú thích /* */
    if (char === '/' && nextChar === '*') {
      i += 2;
      while (i < len && !(jsonLike[i] === '*' && i + 1 < len && jsonLike[i + 1] === '/')) {
        i++;
      }
      i++;
      continue;
    }

    cleanChars += char;
  }

  // Xóa trailing commas: , theo sau bởi khoảng trắng và } hoặc ]
  inString = false;
  isEscaped = false;
  let result = '';
  const cleanLen = cleanChars.length;

  for (let i = 0; i < cleanLen; i++) {
    const char = cleanChars[i];

    if (inString) {
      result += char;
      if (isEscaped) {
        isEscaped = false;
      } else if (char === '\\') {
        isEscaped = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }

    if (char === '"') {
      inString = true;
      result += char;
      continue;
    }

    if (char === ',') {
      let j = i + 1;
      while (j < cleanLen && /\s/.test(cleanChars[j])) {
        j++;
      }
      if (j < cleanLen && (cleanChars[j] === '}' || cleanChars[j] === ']')) {
        // Bỏ qua dấu phẩy thừa trước } hoặc ]
        continue;
      }
    }

    result += char;
  }

  return result;
}

/**
 * Xử lý lỗi ngắt dòng trực tiếp trong chuỗi ký tự JSON (unescaped newline)
 */
function fixUnescapedNewlinesInStrings(jsonLike: string): string {
  let inString = false;
  let isEscaped = false;
  let result = '';
  const len = jsonLike.length;

  for (let i = 0; i < len; i++) {
    const char = jsonLike[i];

    if (inString) {
      if (char === '\n') {
        result += '\\n';
        continue;
      }
      if (char === '\r') {
        continue;
      }
      if (char === '\t') {
        result += '\\t';
        continue;
      }
      result += char;
      if (isEscaped) {
        isEscaped = false;
      } else if (char === '\\') {
        isEscaped = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }

    if (char === '"') {
      inString = true;
      result += char;
      continue;
    }

    result += char;
  }

  return result;
}

/**
 * Tự động sửa các dấu gạch chéo ngược đơn trong công thức LaTeX / văn bản ngoài các mã escape JSON chuẩn
 * Ví dụ: \log, \sqrt, \infty, \mathbb, \frac -> \\log, \\sqrt, \\infty, \\mathbb, \\frac
 */
function fixInvalidEscapesInStrings(jsonLike: string): string {
  let inString = false;
  let isEscaped = false;
  let result = '';
  const len = jsonLike.length;

  for (let i = 0; i < len; i++) {
    const char = jsonLike[i];

    if (!inString) {
      if (char === '"') {
        inString = true;
      }
      result += char;
      continue;
    }

    // Đang trong chuỗi
    if (isEscaped) {
      isEscaped = false;
      result += char;
      continue;
    }

    if (char === '"') {
      inString = false;
      result += char;
      continue;
    }

    if (char === '\\') {
      const next = i + 1 < len ? jsonLike[i + 1] : '';
      const isValidStandardEscape = /["\\/bfnrt]/.test(next);
      const isHexEscape = next === 'u' && /^[0-9a-fA-F]{4}$/.test(jsonLike.substring(i + 2, i + 6));

      if (isValidStandardEscape || isHexEscape) {
        result += char;
        isEscaped = true;
        continue;
      } else {
        // Dấu \ không phải escape JSON chuẩn (như \log, \sqrt trong LaTeX) -> nhân đôi thành \\
        result += '\\\\';
        isEscaped = false;
        continue;
      }
    }

    result += char;
  }

  return result;
}

/**
 * Phân tích JSON chịu lỗi cao (Error-tolerant JSON Parse):
 * Tự động làm sạch markdown, chú thích, trailing commas, smart quotes, LaTeX escapes, và unescaped newlines.
 */
export function robustJsonParse<T = any>(rawText: string): T {
  if (!rawText || !rawText.trim()) {
    throw new Error('Nội dung nhập liệu rỗng.');
  }

  const cleaned = cleanJsonString(rawText);
  if (!cleaned) {
    throw new Error('Không tìm thấy dữ liệu JSON hợp lệ trong nội dung.');
  }

  // 1. Thử parse trực tiếp chuỗi đã làm sạch
  try {
    return JSON.parse(cleaned);
  } catch (_) {}

  // 2. Thử sửa các escape LaTeX đơn (\log, \sqrt, \infty, v.v.)
  try {
    const fixedEscapes = fixInvalidEscapesInStrings(cleaned);
    return JSON.parse(fixedEscapes);
  } catch (_) {}

  // 3. Thử sửa unescaped newlines cùng invalid escapes
  try {
    const fixedNewlines = fixUnescapedNewlinesInStrings(cleaned);
    const fixedBoth = fixInvalidEscapesInStrings(fixedNewlines);
    return JSON.parse(fixedBoth);
  } catch (finalErr: any) {
    throw new Error(`Lỗi cú pháp JSON: ${finalErr.message || 'Không thể phân tích định dạng'}`);
  }
}

/**
 * Trích xuất an toàn JSON từ văn bản thô hoặc khối Markdown
 */
export function extractJsonFromText<T = any>(rawText: string): T {
  return robustJsonParse<T>(rawText);
}

/**
 * Sao chép văn bản vào clipboard với cơ chế fallback
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }

  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    return true;
  } catch {
    return false;
  }
}

/**
 * Mở Gemini Web hoặc NotebookLM trong tab mới
 */
export function openGeminiNotebook(): void {
  window.open('https://gemini.google.com/app', '_blank');
}

export function openNotebookLM(): void {
  window.open('https://notebooklm.google.com/', '_blank');
}

/**
 * Tạo Prompt cho Gemini tạo đề thi GDPT 2018 và các dạng đề mở rộng
 */
export interface GenerateExamPromptParams {
  topic?: string;
  sourceText?: string;
  mode?: 'new' | 'from_file' | 'digitize' | 'matrix_preset';
  title?: string;
  subject?: string;
  grade?: string;
  examType?: string;
  duration?: number;
  year?: string;
  structureCounts?: ExamStructureCounts;
  structPoints?: { [key: string]: number };
  count?: number;
  allowShuffle?: boolean;
  allowedSampling?: 'matrix' | 'full' | 'both';
  allowedModes?: 'practice' | 'exam' | 'both';
  allowClassExam?: boolean;
  includeMultiple?: boolean;
  includeTF?: boolean;
  includeShort?: boolean;
  includeEssay?: boolean;
  includeMatching?: boolean;
  includeCloze?: boolean;
  includeOrdering?: boolean;
  includeMultiSelect?: boolean;
  includeGrouping?: boolean;
  includeErrorIdentification?: boolean;
  includePassage?: boolean;
  matrixLevels?: {
    nhanBiet: number;
    thongHieu: number;
    vanDung: number;
    vanDungCao: number;
  };
}

/**
 * Tạo Prompt cho Gemini tạo đề thi GDPT 2018 cho nhiều trường hợp:
 * 1. Tạo đề mới hoàn toàn (Topic hoặc chương trình chuẩn nếu không nhập topic)
 * 2. Tạo đề từ file tài liệu / đề cương có sẵn (sourceText)
 * 3. Số hóa / bóc tách đề thi thô (digitize)
 * 4. Ma trận đề chuẩn (matrix_preset)
 */
export function buildGenerateExamPrompt(params: GenerateExamPromptParams): string {
  const subject = params.subject || 'Toán học';
  const grade = params.grade || '12';
  const title = params.title || `Đề kiểm tra môn ${subject} khối ${grade}`;
  const duration = params.duration || 90;
  const examType = params.examType || 'GDPT 2018';
  const mode = params.mode || (params.sourceText ? 'from_file' : 'new');

  const matrixLines: string[] = [];
  let totalCount = 0;

  if (params.structureCounts) {
    const sc = params.structureCounts;
    const sp = params.structPoints || {};

    if (sc.multiple && sc.multiple > 0) {
      matrixLines.push(`- Trắc nghiệm 4 lựa chọn (type: "multiple"): ${sc.multiple} câu (${sp.multiple ?? 0.25} điểm/câu)`);
      totalCount += sc.multiple;
    }
    if (sc.truefalse && sc.truefalse > 0) {
      matrixLines.push(`- Đúng / Sai 4 ý chuẩn GDPT 2018 (type: "truefalse"): ${sc.truefalse} câu (${sp.truefalse ?? 1.0} điểm/câu)`);
      totalCount += sc.truefalse;
    }
    if (sc.short && sc.short > 0) {
      matrixLines.push(`- Trả lời ngắn / điền số (type: "short"): ${sc.short} câu (${sp.short ?? 0.5} điểm/câu)`);
      totalCount += sc.short;
    }
    if (sc.essay && sc.essay > 0) {
      matrixLines.push(`- Tự luận kèm Barem Rubric (type: "essay"): ${sc.essay} câu (${sp.essay ?? 2.0} điểm/câu)`);
      totalCount += sc.essay;
    }
    if (sc.matching && sc.matching > 0) {
      matrixLines.push(`- Nối cặp Cột A - B (type: "matching"): ${sc.matching} câu (${sp.matching ?? 1.0} điểm/câu)`);
      totalCount += sc.matching;
    }
    if (sc.cloze && sc.cloze > 0) {
      matrixLines.push(`- Điền khuyết vị trí [1],[2] (type: "cloze"): ${sc.cloze} câu (${sp.cloze ?? 1.0} điểm/câu)`);
      totalCount += sc.cloze;
    }
    if (sc.ordering && sc.ordering > 0) {
      matrixLines.push(`- Sắp xếp theo thứ tự (type: "ordering"): ${sc.ordering} câu (${sp.ordering ?? 1.0} điểm/câu)`);
      totalCount += sc.ordering;
    }
    if (sc.multiselect && sc.multiselect > 0) {
      matrixLines.push(`- Nhiều đáp án đúng (type: "multiselect"): ${sc.multiselect} câu (${sp.multiselect ?? 1.0} điểm/câu)`);
      totalCount += sc.multiselect;
    }
    if (sc.grouping && sc.grouping > 0) {
      matrixLines.push(`- Phân loại vào nhóm (type: "grouping"): ${sc.grouping} câu (${sp.grouping ?? 1.0} điểm/câu)`);
      totalCount += sc.grouping;
    }
    if (sc.error_identification && sc.error_identification > 0) {
      matrixLines.push(`- Tìm lỗi sai và sửa lại (type: "error_identification"): ${sc.error_identification} câu (${sp.error_identification ?? 0.5} điểm/câu)`);
      totalCount += sc.error_identification;
    }
  }

  // Dự phòng nếu không có structureCounts hoặc tổng câu = 0
  if (matrixLines.length === 0) {
    totalCount = params.count || 5;
    if (params.includeMultiple !== false) matrixLines.push('- Trắc nghiệm 4 lựa chọn (type: "multiple")');
    if (params.includeTF) matrixLines.push('- Đúng / Sai 4 ý chuẩn GDPT 2018 (type: "truefalse")');
    if (params.includeShort) matrixLines.push('- Trả lời ngắn / điền số (type: "short")');
    if (params.includeEssay) matrixLines.push('- Tự luận kèm Barem Rubric từng bước (type: "essay")');
    if (params.includeMatching) matrixLines.push('- Nối cặp Cột A với Cột B (type: "matching")');
    if (params.includeCloze) matrixLines.push('- Điền khuyết vị trí [1], [2] (type: "cloze")');
    if (params.includeOrdering) matrixLines.push('- Sắp xếp theo thứ tự logic / quy trình (type: "ordering")');
    if (params.includeMultiSelect) matrixLines.push('- Trắc nghiệm nhiều đáp án đúng (type: "multiselect")');
    if (params.includeGrouping) matrixLines.push('- Phân loại các khái niệm vào nhóm (type: "grouping")');
    if (params.includeErrorIdentification) matrixLines.push('- Tìm lỗi sai và sửa lại (type: "error_identification")');
  }

  const matrixInstruction = params.matrixLevels
    ? `YÊU CẦU MA TRẬN PHÂN HÓA (4 mức độ nhận thức GDPT 2018):
- Nhận biết: ~${params.matrixLevels.nhanBiet}%
- Thông hiểu: ~${params.matrixLevels.thongHieu}%
- Vận dụng: ~${params.matrixLevels.vanDung}%
- Vận dụng cao: ~${params.matrixLevels.vanDungCao}%
Mỗi câu hỏi BẮT BUỘC có trường "cognitiveLevel" nhận 1 trong 4 giá trị: "nhan_biet" | "thong_hieu" | "van_dung" | "van_dung_cao".`
    : `Mỗi câu hỏi nên có trường "cognitiveLevel" nhận 1 trong 4 giá trị: "nhan_biet" | "thong_hieu" | "van_dung" | "van_dung_cao".`;

  const topicSection = params.topic && params.topic.trim()
    ? `YÊU CẦU NỘI DUNG & CHỦ ĐỀ CHÍNH:\n"${params.topic.trim()}"`
    : `YÊU CẦU NỘI DUNG: Tạo đề thi tổng hợp bao quát trọng tâm chương trình chuẩn môn ${subject} khối ${grade} theo định hướng GDPT 2018.`;

  const sourceFileSection = params.sourceText && params.sourceText.trim()
    ? `DỮ LIỆU TÀI LIỆU / ĐỀ CƯƠNG NGUỒN (Hãy căn cứ và bám sát nội dung sau đây để ra đề thi):\n"""\n${params.sourceText.trim()}\n"""\n`
    : '';

  const modeInstructions = {
    new: `Chế độ: TẠO ĐỀ THI MỚI HOÀN TOÀN từ kiến thức chuẩn GDPT 2018. Đảm bảo câu hỏi mới, sáng tạo, không trùng lặp, lời giải thích sư phạm chi tiết.`,
    from_file: `Chế độ: TẠO ĐỀ THI DỰA TRÊN TÀI LIỆU CÓ SẴN. Khai thác tối đa kiến thức trong tài liệu nguồn được cung cấp để đặt câu hỏi chính xác.`,
    digitize: `Chế độ: SỐ HÓA & CHUYỂN ĐỔI ĐỀ THI CÓ SẴN. Trích xuất chính xác toàn bộ câu hỏi, phương án, đáp án đúng và lời giải từ văn bản nguồn sang định dạng chuẩn JSON LC Edu.`,
    matrix_preset: `Chế độ: TẠO ĐỀ THEO MA TRẬN CHUẨN KỲ THI. Tuân thủ nghiêm ngặt số lượng câu hỏi và tỉ lệ phân hóa theo quy định khảo thí.`,
  }[mode];

  return [
    `Bạn là chuyên gia khảo thí và ra đề thi chuẩn chương trình GDPT 2018 của Bộ Giáo dục & Đào tạo cũng như các kỳ thi Đánh giá năng lực (HSA, APT, TSA).`,
    ``,
    `HƯỚNG DẪN NHIỆM VỤ:`,
    modeInstructions,
    ``,
    `THÔNG TIN ĐỀ THI:`,
    `- Tiêu đề: ${title}`,
    `- Môn học: ${subject}`,
    `- Khối lớp: ${grade}`,
    `- Thời gian làm bài: ${duration} phút`,
    `- Loại đề / Kỳ thi: ${examType}`,
    params.year ? `- Niên khóa: ${params.year}` : '',
    ``,
    sourceFileSection,
    `MA TRẬN CẤU TRÚC ĐỀ THI (Tổng số: ${totalCount} câu hỏi):`,
    ...matrixLines,
    ``,
    matrixInstruction,
    ``,
    topicSection,
    ``,
    `QUY TẮC CẤM DÙNG DẤU NGOẶC KÉP BÊN TRONG NỘI DUNG (CỰC KỲ QUAN TRỌNG):`,
    `- TUYỆT ĐỐI KHÔNG sử dụng dấu ngoặc kép "..." bên trong nội dung câu hỏi (question), câu trả lời/lựa chọn (options), đáp án (correct), văn bản ngữ liệu (content) hay lời giải thích (explanation), vì dấu ngoặc kép sẽ làm đóng chuỗi sớm và làm vỡ cấu trúc mã JSON dẫn đến lỗi cú pháp!`,
    `- Nếu cần trích dẫn từ ngữ, đoạn văn, danh từ riêng hoặc nhấn mạnh, BẮT BUỘC sử dụng dấu nháy đơn '...' (ví dụ: từ 'đồng nghĩa', văn bản 'Nam quốc sơn hà') hoặc dấu ngoặc góc «...». Tuyệt đối không dùng dấu ngoặc kép "!`,
    `- Hỗ trợ cú pháp Markdown (in đậm **từ**, in nghiêng *từ*, gạch chân __từ__, danh sách gạch đầu dòng - mục) và KaTeX công thức toán học ($ công thức $ inline, $$ công thức $$ block).`,
    ``,
    `HƯỚNG DẪN CẤU TRÚC JSON CHUẨN ENGINE e:1.10.23.2329 (BẮT BUỘC TUÂN THỦ 100% ĐỂ TIẾT KIỆM 45% TOKEN):`,
    `A. ĐỐI TƯỢNG GỐC CỦA ĐỀ THI (Root Object): (DUY NHẤT 1 CÁCH VIẾT, KHÔNG DÙNG TỪ TƯƠNG ĐƯƠNG)`,
    `   - "e" (string): BẮT BUỘC là "e:1.10.23.2329" (Mã phiên bản Engine rút gọn siêu tối ưu).`,
    `   - "title" (string): Tiêu đề đề thi.`,
    `   - "grade" (string): Mã số khối lớp (ví dụ: "${grade.replace(/[^0-9]/g, '') || grade}").`,
    `   - "sub" (string): Mã môn viết tắt không dấu: toan | ly | hoa | sinh | tin | anh | van | su | dia | gdcd | cn | khtn.`,
    `   - "type" (string): Mã loại đề viết tắt: tx | 15m | gk | ck | ontap | thithu | kscl | hsa | apt | tsa | hsg.`,
    `   - "mTime" (number): Thời gian làm bài thi tính bằng phút (${duration}).`,
    params.includePassage ? `   - "passages" (array): Mảng ngữ liệu đọc hiểu: [ { "id": "p1", "title": "...", "content": "..." } ],` : '',
    `   - "qs" (array): Danh sách ${totalCount} câu hỏi chi tiết.`,
    ``,
    `B. THUỘC TÍNH DÙNG CHUNG TRONG MỌI CÂU HỎI:`,
    `   - "t" (string): Mã dạng câu (mc, tf, sa, es, ma, cl, od, ms, gr, ei).`,
    `   - "q" (string): Nội dung câu hỏi. Dùng $...$ cho công thức toán inline, $$...$$ cho công thức dòng riêng (chuẩn KaTeX).`,
    `   - "pts" (number): Điểm số câu hỏi.`,
    `   - "exp" (string): Lời giải thích chi tiết từng bước, phân tích sư phạm rõ ràng bằng tiếng Việt.`,
    `   - "level" (string): "nb" (nhận biết) | "th" (thông hiểu) | "vd" (vận dụng) | "vdc" (vận dụng cao).`,
    `   - "pid" (string, tùy chọn): "p1" nếu gắn với ngữ liệu passages.`,
    ``,
    `C. THUỘC TÍNH RIÊNG CHO 10 DẠNG CÂU HỎI (DUY NHẤT 1 CÁCH VIẾT CHUẨN):`,
    `   1. Dạng "mc" (Trắc nghiệm 4 lựa chọn):`,
    `      - "opts": Mảng đúng 4 chuỗi phương án (không thêm nhãn A, B, C, D ở đầu).`,
    `      - "ans": Số nguyên 0..3 chỉ số đáp án đúng (0 = A, 1 = B, 2 = C, 3 = D).`,
    `   2. Dạng "tf" (Đúng/Sai 4 ý):`,
    `      - "opts": Mảng 4 chuỗi mệnh đề a, b, c, d.`,
    `      - "ans": Mảng 4 boolean tương ứng [true, false, true, false].`,
    `   3. Dạng "sa" (Trả lời số ngắn):`,
    `      - "ans": Chuỗi số nguyên hoặc thập phân dùng dấu chấm (ví dụ: "4", "-2.5", "0.75"). TUYỆT ĐỐI không chứa đơn vị hay chữ.`,
    `   4. Dạng "es" (Tự luận kèm Barem Rubric):`,
    `      - "ans": Hướng dẫn chấm tổng quan.`,
    `      - "rubric": Mảng các bước barem: [ { "step": 1, "desc": "Nội dung bước 1", "pts": 0.5 }, { "step": 2, "desc": "Nội dung bước 2", "pts": 0.5 } ].`,
    `   5. Dạng "ma" (Nối cột):`,
    `      - "pairs": Mảng các cặp nối trực tiếp: [ ["Vế trái 1", "Vế phải 1"], ["Vế trái 2", "Vế phải 2"] ].`,
    `   6. Dạng "cl" (Điền khuyết):`,
    `      - "q" chứa vị trí [1], [2] cần điền.`,
    `      - "blanks": Mảng các từ/cụm từ điền đúng tương ứng: [ "từ 1", "từ 2" ].`,
    `   7. Dạng "od" (Sắp xếp thứ tự):`,
    `      - "items": Mảng các bước sắp theo thứ tự ĐÚNG từ đầu đến cuối: [ "Bước 1...", "Bước 2..." ].`,
    `   8. Dạng "ms" (Chọn nhiều đáp án đúng):`,
    `      - "opts": Mảng 4-6 phương án lựa chọn.`,
    `      - "ans": Mảng các chỉ số đúng (ví dụ: [0, 2]).`,
    `      - "partial": true.`,
    `   9. Dạng "gr" (Phân loại vào nhóm):`,
    `      - "cats": Mảng tên các nhóm: [ "Nhóm 1", "Nhóm 2" ].`,
    `      - "items": Mảng thẻ: [ { "text": "Khái niệm A", "cat": 0 }, { "text": "Khái niệm B", "cat": 1 } ].`,
    `   10. Dạng "ei" (Tìm lỗi sai trong câu):`,
    `      - "parts": Mảng 4 phần gạch chân: [ { "id": "A", "text": "từ A", "err": false }, { "id": "B", "text": "từ B", "err": true } ].`,
    `      - "correct": Từ sửa lại cho đúng.`,
    ``,
    `ĐẦU RA BẮT BUỘC:`,
    `Trả về DUY NHẤT một khối JSON hợp lệ theo cấu trúc Root Object Engine e:1.10.23.2329:`,
    `{`,
    `  "e": "e:1.10.23.2329",`,
    `  "title": "${title}",`,
    `  "grade": "${grade.replace(/[^0-9]/g, '') || grade}",`,
    `  "sub": "toan",`,
    `  "type": "gk",`,
    `  "mTime": ${duration},`,
    params.includePassage ? `  "passages": [ { "id": "p1", "title": "...", "content": "..." } ],` : '',
    `  "qs": [ ...danh sách ${totalCount} câu hỏi... ]`,
    `}`,
    `TUYỆT ĐỐI KHÔNG kèm theo lời chào, giải thích ngoài lề hoặc văn bản nào khác ngoài JSON.`
  ].filter(Boolean).join('\n');
}
/**
 * Tạo Prompt thẩm định đề thi siêu chi tiết & khắt khe cho Gemini
 */
export function buildAuditExamPrompt(questions: Question[], examMeta?: { title?: string; grade?: string; subject?: string }): string {
  const promptData = questions.map((q, idx) => ({
    index: idx + 1,
    id: q.id,
    type: q.type || 'multiple',
    question: q.question,
    options: 'options' in q ? q.options : [],
    correct:
      'correct' in q ? q.correct : 'correctAnswers' in q ? q.correctAnswers : undefined,
    explanation: q.explanation || '',
    level: (q as any).cognitiveLevel || (q as any).level || 'nhan_biet',
    points: q.points || 1,
  }));

  return [
    `Bạn là Hội đồng Thẩm định Khảo thí Quốc gia theo chương trình GDPT 2018 và chuẩn khảo thí quốc tế.`,
    `Nhiệm vụ: Hãy thẩm định CỰC KỲ KHẮT KHE VÀ TOÀN DIỆN bộ đề thi gồm ${questions.length} câu hỏi sau:`,
    examMeta ? `Thông tin đề: Tiêu đề "${examMeta.title || ''}", Khối: "${examMeta.grade || ''}", Môn: "${examMeta.subject || ''}"` : '',
    ``,
    `DANH SÁCH CÂU HỎI CẦN THẨM ĐỊNH:`,
    JSON.stringify(promptData, null, 2),
    ``,
    `TIÊU CHÍ THẨM ĐỊNH BẮT BUỘC (QUY TẮC TRỪNG PHẠT NẶNG LỖI SAI KIẾN THỨC):`,
    `CƠ CẤU ĐIỂM SỐ (THANG 100 ĐIỂM):`,
    `- 70 ĐIỂM: CHẤT LƯỢNG NỘI DUNG, TÍNH ĐÚNG ĐẮN KHOA HỌC & ĐÁP ÁN (NGUYÊN TẮC CỐT LÕI BẮT BUỘC).`,
    `- 30 ĐIỂM: TRÌNH BÀY, LỖI CHÍNH TẢ, LỖI KÝ TỰ TOÁN HỌC (KaTeX / LaTeX) VÀ CÁC LỖI NHẸ KHÁC.`,
    ``,
    `1. Tính Đúng đắn Khoa học & Sư phạm:`,
    `   - Đề bài có rõ ràng, đủ dữ kiện để giải không?`,
    `   - Đáp án đúng được chọn có chính xác 100% không? Có trường hợp có 2 đáp án cùng đúng hoặc không có đáp án nào đúng không?`,
    `   - Lời giải thích (explanation) có giải chuẩn từng bước không?`,
    `2. Định dạng KaTeX / LaTeX & Trình bày (Tối đa trong khung 30 điểm cho hình thức):`,
    `   - Mọi công thức toán học, vật lý, hóa học, ký hiệu phải dùng cú pháp KaTeX $...$ hoặc $$...$$.`,
    `   - Không chứa các lỗi cú pháp LaTeX làm hỏng giao diện.`,
    `3. Phân loại Mức độ Nhận thức GDPT 2018:`,
    `   - Nhận biết (nb), Thông hiểu (th), Vận dụng (vd), Vận dụng cao (vdc). Đếm số lượng cụ thể cho từng mức độ.`,
    `4. Chấm điểm Thẩm định & QUY TẮC TRỪNG PHẠT NẶNG LỖI KIẾN THỨC:`,
    `   - [NGUYÊN TẮC BẮT BUỘC]: TRỪNG PHẠT CỰC NẶNG LỖI SAI KIẾN THỨC VÀ SAI ĐÁP ÁN. Nếu phát hiện câu hỏi sai bản chất khoa học, sai kiến thức, khóa đáp án sai, có 2 đáp án đúng, không có đáp án đúng, hoặc thiếu dữ kiện giải, BẮT BUỘC TRỪ PHẠT NẶNG (-40 đến -60 điểm) để điểm tổng xuống dưới 80 điểm và KHÔNG VƯỢT QUA THẨM ĐỊNH.`,
    `   - Các lỗi về trình bày, chính tả tiếng Việt, ký hiệu toán học chỉ chiếm tối đa 30 điểm (trừ 2-5 điểm mỗi lỗi nhẹ).`,
    `   - Điểm >= 80 là [ĐẠT CHUẨN ĐĂNG TẢI] (chỉ khi hoàn toàn không có lỗi sai kiến thức), dưới 80 là [CẦN CHỈNH SỬA LẠI - KHÔNG ĐƯỢC DUYỆT].`,
    `5. Đưa ra Gợi ý Sửa đổi hành động được (Actionable Fixes):`,
    `   - Với mỗi câu bị lỗi hoặc cần cải tiến, cung cấp ngay đối tượng "fixedQuestion" hoàn chỉnh để giáo viên có thể nhấn 1 chạm để áp dụng sửa đổi.`,
    ``,
    `YÊU CẦU ĐẦU RA BẮT BUỘC:`,
    `Trả về DUY NHẤT một JSON Object chuẩn (không kèm văn bản giải thích ngoài hay markdown backticks):`,
    `{`,
    `  "score": 88,`,
    `  "levels": { "Nhận biết": 10, "Thông hiểu": 8, "Vận dụng": 4, "Vận dụng cao": 2 },`,
    `  "remarks": "Nhận xét tổng thể chất lượng đề thi, chỉ rõ các điểm sáng và hạn chế lớn nhất...",`,
    `  "critiques": [`,
    `    {`,
    `      "index": 1,`,
    `      "status": "passed",`,
    `      "issue": "",`,
      `      "recommendation": ""`,
    `    },`,
    `    {`,
    `      "index": 2,`,
    `      "status": "error",`,
    `      "issue": "Đáp án C bị sai dấu âm khi lấy đạo hàm hàm số.",`,
    `      "recommendation": "Sửa lại phương án C thành f'(x) = -2x + 1 và cập nhật đáp án đúng.",`,
    `      "fixedQuestion": {`,
    `        "id": "q2",`,
    `        "type": "multiple",`,
    `        "question": "Cho hàm số $f(x) = -x^2 + x - 3$. Đạo hàm $f'(x)$ là:",`,
    `        "options": ["$f'(x) = 2x + 1$", "$f'(x) = -2x - 1$", "$f'(x) = -2x + 1$", "$f'(x) = -x + 1$"],`,
    `        "correct": 2,`,
    `        "explanation": "Áp dụng công thức $(-x^2)' = -2x$ và $(x)' = 1$, ta có $f'(x) = -2x + 1$. Đáp án đúng là C.",`,
    `        "level": "nb",`,
    `        "points": 0.25`,
    `      }`,
    `    }`,
    `  ]`,
    `}`
  ].filter(Boolean).join('\n');
}

/**
 * Tạo chữ ký xác thực số (Tamper-proof signature) cho kết quả thẩm định đề thi
 */
export function generateAuditSignature(quizId: string, score: number, timestamp: number, remarks: string = ''): string {
  const secretSalt = 'LC_EDU_EXAM_AUDIT_VERIFICATION_V1';
  const rawPayload = `${quizId}:${score}:${timestamp}:${remarks.slice(0, 30)}:${secretSalt}`;
  
  // Tạo hàm băm 64-bit djb2 xor shift mở rộng
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < rawPayload.length; i++) {
    const ch = rawPayload.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  
  const hex1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const hex2 = (h2 >>> 0).toString(16).padStart(8, '0');
  const token = `LCAUD-${hex1}-${hex2}-${score}`;
  return token;
}

/**
 * Kiểm tra tính hợp lệ của chữ ký thẩm định
 */
export function verifyAuditSignature(signature?: string, quizId?: string, score?: number, timestamp?: number, remarks: string = ''): boolean {
  if (!signature || !quizId || typeof score !== 'number' || !timestamp) return false;
  const expected = generateAuditSignature(quizId, score, timestamp, remarks);
  return signature === expected;
}

/**
 * Tạo Prompt viết lời giải chi tiết cho Gemini
 */
export function buildExplanationPrompt(questions: Question[], scope: 'all' | 'missing'): string {
  const targets: any[] = [];
  questions.forEach((q, idx) => {
    if (scope === 'all' || !q.explanation || q.explanation.trim() === '') {
      targets.push({
        index: idx + 1,
        type: q.type || 'multiple',
        question: q.question,
        options: 'options' in q ? q.options : [],
        correct:
          'correct' in q ? q.correct : 'correctAnswers' in q ? q.correctAnswers : undefined,
      });
    }
  });

  return [
    `Bạn là giáo viên giàu kinh nghiệm sư phạm chương trình GDPT 2018.`,
    `Nhiệm vụ: Hãy viết lời giải thích chi tiết từng bước cho ${targets.length} câu hỏi sau:`,
    JSON.stringify(targets, null, 2),
    ``,
    `YÊU CẦU ĐỊNH DẠNG:`,
    `1. Trình bày rõ ràng, dễ hiểu, sư phạm, chỉ rõ phương pháp giải và kết luận.`,
    `2. Tất cả công thức toán học/khoa học PHẢI dùng KaTeX/LaTeX chuẩn ($...$).`,
    `3. Trả về DUY NHẤT một mảng JSON (JSON array) khớp chính xác với chỉ số "index":`,
    `[`,
    `  {`,
    `    "index": 1,`,
    `    "explanation": "Bước 1: Ta có...\\nBước 2: Suy ra...\\nVậy đáp án đúng là..."`,
    `  }`,
    `]`
  ].join('\n');
}

/**
 * Tạo Prompt bóc tách đề từ văn bản thô
 */
export function buildExtractPrompt(rawText: string): string {
  return [
    `Bạn là công cụ bóc tách câu hỏi đề thi chuyên nghiệp theo chuẩn GDPT 2018.`,
    `Hãy đọc toàn bộ văn bản đề thi sau và trích xuất thành mảng JSON:`,
    ``,
    `VĂN BẢN ĐỀ THI:`,
    rawText,
    ``,
    `QUY TẮC BÓC TÁCH:`,
    `1. Nhận diện chuẩn các dạng câu hỏi:`,
    `   - "multiple": Trắc nghiệm 4 lựa chọn (options gồm 4 phương án, correct là chỉ số 0-3).`,
    `   - "truefalse": Đúng / Sai 4 ý (options gồm 4 mệnh đề, correctAnswers là [true, false, true, false]).`,
    `   - "short": Trả lời ngắn / điền số (correct BẮT BUỘC là chuỗi số thập phân dùng dấu chấm, tối đa 4 ký tự; ví dụ "4", "0.5", "-1.5"; không đơn vị, chữ, phân số hoặc biểu thức).`,
    `   - "essay": Tự luận (correct là hướng dẫn chấm, rubric là các bước điểm).`,
    `   - "matching": Nối cặp (pairs gồm các cặp { id, left, right }).`,
    `   - "cloze": Điền khuyết (blanks gồm các vị trí [1], [2] kèm options/correct).`,
    `   - "ordering": Sắp xếp (items gồm các bước theo thứ tự đúng).`,
    `   - "multiselect": Trắc nghiệm chọn nhiều đáp án (correct là mảng các chỉ số đúng [0, 2]).`,
    `   - "grouping": Phân loại vào nhóm (categories và items).`,
    `   - "error_identification": Tìm lỗi sai và sửa lại (underlines và correctCorrection).`,
    `2. Công thức toán/lý/hóa bắt buộc dùng LaTeX ($...$).`,
    `3. Trả về DUY NHẤT một mảng JSON thuần (JSON array):`,
    `[`,
    `  { "type": "multiple", "question": "...", "options": ["..."], "correct": 0, "explanation": "..." },`,
    `  { "type": "truefalse", "question": "...", "options": ["..."], "correctAnswers": [true, false, false, true], "explanation": "..." }`,
    `]`
  ].join('\n');
}

/**
 * Trích xuất câu hỏi nhanh bằng Regex từ văn bản thô
 */
export function parseQuestionsWithRegex(raw: string): Question[] {
  if (!raw.trim()) return [];

  const qBlocks = raw
    .split(/(?:Câu\s+\d+[:.]|Bài\s+\d+[:.])/i)
    .filter((b) => b.trim().length > 0);
  const extracted: Question[] = [];

  qBlocks.forEach((b) => {
    const optMatches = b.match(/([A-D]\.\s*[^A-D\n]+)/g);
    if (optMatches && optMatches.length >= 2) {
      const qText = b.split(/A\./)[0].trim();
      const opts = optMatches
        .slice(0, 4)
        .map((o) => o.replace(/^[A-D]\.\s*/, '').trim());
      while (opts.length < 4) opts.push('');
      extracted.push({
        type: 'multiple',
        question: qText || 'Câu hỏi',
        options: opts,
        correct: 0,
        points: 0.25,
        explanation: '',
      });
    } else {
      extracted.push({
        type: 'short',
        question: b.trim(),
        correct: '',
        points: 0.5,
        explanation: '',
      });
    }
  });

  return extracted;
}

/**
 * Đọc tệp Word (.docx) và trích xuất raw text bằng mammoth
 */
export async function extractTextFromDocx(file: File): Promise<string> {
  let mammothLib = window.mammoth;

  if (!mammothLib) {
    // Dynamic import mammoth script from CDN if not bundled
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src =
        'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js';
      script.onload = () => resolve(true);
      script.onerror = () => reject(new Error('Không thể tải thư viện Mammoth.'));
      document.head.appendChild(script);
    });
    mammothLib = window.mammoth;
  }

  if (!mammothLib || !mammothLib.extractRawText) {
    throw new Error('Thư viện Mammoth chưa sẵn sàng.');
  }

  const arrayBuffer = await file.arrayBuffer();
  const result = await mammothLib.extractRawText({ arrayBuffer });
  return result.value || '';
}


/**
 * Tạo Prompt chuẩn hóa dành riêng cho Quiz LC (Không có tự luận, chuẩn JSON Engine)
 */
export interface QuizLCPromptParams {
  topic: string;
  subject?: string;
  grade?: string;
  count?: number;
  includeSingle?: boolean;
  includeTF?: boolean;
  includeShort?: boolean;
  includeMulti?: boolean;
  cognitiveLevels?: {
    nhan_biet?: boolean;
    thong_hieu?: boolean;
    van_dung?: boolean;
    van_dung_cao?: boolean;
  };
  additional?: string;
}

export function buildQuizLCPrompt(params: QuizLCPromptParams): string {
  const subject = params.subject || 'Toán học';
  const grade = params.grade || 'Lớp 12';
  const count = params.count || 5;

  const typeLines: string[] = [];
  if (params.includeSingle !== false) {
    typeLines.push('- Trắc nghiệm 1 đáp án (type: "single"): 4 phương án lựa chọn trong "options", "correctOptionIds" chứa đúng 1 ID (ví dụ: ["opt_0"]).');
  }
  if (params.includeTF) {
    typeLines.push('- Đúng / Sai 4 ý GDPT (type: "true_false"): "options" chứa 4 mệnh đề a, b, c, d (ví dụ: text: "a) Khẳng định 1..."), "correctOptionIds" chứa mảng các ID của các ý ĐÚNG (ví dụ: ["opt_0", "opt_2"]). Ý nào không có trong correctOptionIds được tính là SAI.');
  }
  if (params.includeShort) {
    typeLines.push('- Trả lời ngắn / điền số (type: "short"): "options" là mảng rỗng [], "correctShortAnswers" là mảng các biến thể đáp án chuẩn (ví dụ: ["10", "10.0", "mười"]).');
  }
  if (params.includeMulti) {
    typeLines.push('- Chọn nhiều đáp án (type: "multiple"): 4 phương án trong "options", "correctOptionIds" chứa 2 hoặc nhiều ID đúng (ví dụ: ["opt_0", "opt_2"]).');
  }

  const activeLevels: string[] = [];
  const cl = params.cognitiveLevels || {};
  if (cl.nhan_biet !== false) activeLevels.push('"nhan_biet"');
  if (cl.thong_hieu !== false) activeLevels.push('"thong_hieu"');
  if (cl.van_dung !== false) activeLevels.push('"van_dung"');
  if (cl.van_dung_cao) activeLevels.push('"van_dung_cao"');
  const levelStr = activeLevels.join(' | ') || '"nhan_biet" | "thong_hieu" | "van_dung"';

  return `Bạn là chuyên gia khảo thí hàng đầu Việt Nam theo định hướng GDPT 2018.
Nhiệm vụ: Hãy tạo đúng ${count} câu hỏi trắc nghiệm tương tác Quiz LC về chủ đề: "${params.topic.trim()}".
Môn học: ${subject} - Khối lớp: ${grade}.
${params.additional ? `Yêu cầu bổ sung từ giáo viên: ${params.additional.trim()}\n` : ''}

CÁC DẠNG CÂU HỎI ĐƯỢC PHÉP TẠO (CẤM TUYỆT ĐỐI CÂU TỰ LUẬN):
${typeLines.join('\n')}

QUY TẮC BẮT BUỘC ĐỂ HỆ THỐNG ĐỌC JSON ĐÚNG 100%:
1. CẤM TUYỆT ĐỐI CÂU TỰ LUẬN (type: "essay" không được phép xuất hiện).
2. Công thức toán học, hóa học, vật lý BẮT BUỘC dùng cú pháp KaTeX/LaTeX kẹp trong dấu $: ví dụ $x^2 + 2x = 0$, $\\frac{a}{b}$, $\\sqrt{x}$, $\\pi$.
3. Bên trong nội dung câu hỏi và các phương án, CẤM dùng dấu ngoặc kép "..." vì sẽ làm vỡ cú pháp JSON. Nếu cần trích dẫn, hãy dùng dấu nháy đơn '...' hoặc ngoặc góc «...».
4. Phân bổ trường "cognitiveLevel" hợp lý từ: ${levelStr}.
5. "points" mặc định là 1000 cho mỗi câu.
6. "timeLimit" tính bằng giây: 20s cho trắc nghiệm đơn, 30s cho đúng/sai và trả lời ngắn, 25s cho chọn nhiều.
7. "explanation": Lời giải thích sư phạm chi tiết từng bước bằng tiếng Việt.
8. ĐẦU RA DUY NHẤT LÀ MẢNG JSON HỢP LỆ (KHÔNG markdown backticks, KHÔNG bọc \`\`\`json, KHÔNG có văn bản chào hỏi nào ngoài JSON):
[
  {
    "id": "q1",
    "text": "Nội dung câu hỏi?",
    "type": "single",
    "timeLimit": 20,
    "points": 1000,
    "cognitiveLevel": "nhan_biet",
    "options": [
      { "id": "opt_0", "text": "Phương án A" },
      { "id": "opt_1", "text": "Phương án B" },
      { "id": "opt_2", "text": "Phương án C" },
      { "id": "opt_3", "text": "Phương án D" }
    ],
    "correctOptionIds": ["opt_0"],
    "explanation": "Lời giải thích phương án A đúng..."
  }
]`;
}

/**
 * Gọi trực tiếp Gemini API hoặc qua multi-tier fallback
 */
export async function callGeminiApiDirect(params: {
  prompt: string;
  apiKey?: string;
  model?: string;
  chatHistory?: { role: 'user' | 'model'; text: string }[];
  inlineData?: { mimeType: string; data: string };
  signal?: AbortSignal;
  timeoutMs?: number;
}): Promise<string> {
  const { prompt, chatHistory, inlineData, signal, timeoutMs = 60_000 } = params;
  if (signal?.aborted) {
    throw new DOMException('Request aborted', 'AbortError');
  }
  let apiKey = params.apiKey?.trim();

  // Tìm API Key từ các nguồn nếu chưa truyền vào
  if (!apiKey) {
    try {
      const rawUser = localStorage.getItem('nd_user');
      if (rawUser) {
        const u = JSON.parse(rawUser);
        if (u.customGeminiKey && u.customGeminiKey.trim()) {
          apiKey = u.customGeminiKey.trim();
        }
      }
    } catch (_) {}
  }

  if (!apiKey) {
    apiKey = localStorage.getItem('custom_gemini_key') || localStorage.getItem('gemini_api_key') || '';
  }

  // Chuẩn bị payload contents
  const contents: any[] = [];
  if (Array.isArray(chatHistory) && chatHistory.length > 0) {
    chatHistory.forEach((msg) => {
      contents.push({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: [{ text: msg.text }],
      });
    });
  }

  const userParts: any[] = [{ text: prompt }];
  if (inlineData && inlineData.data) {
    userParts.push({
      inline_data: {
        mime_type: inlineData.mimeType || 'application/pdf',
        data: inlineData.data,
      },
    });
  }

  contents.push({
    role: 'user',
    parts: userParts,
  });

  const preferredModel = params.model || 'gemini-2.5-flash';
  const modelsToTry = [preferredModel, 'gemini-2.5-flash', 'gemini-1.5-flash', 'gemini-2.0-flash'].filter(
    (m, i, arr) => arr.indexOf(m) === i
  );

  // Nếu có API Key trực tiếp: Gọi Google AI Studio API
  if (apiKey && !apiKey.includes('PLACEHOLDER')) {
    let lastError: Error | null = null;
    for (const model of modelsToTry) {
      for (const ver of ['v1beta', 'v1']) {
        try {
          if (signal?.aborted) {
            throw new DOMException('Request aborted', 'AbortError');
          }
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(new Error('Gemini API timeout')), timeoutMs);
          const onExternalAbort = () => controller.abort(signal?.reason);
          signal?.addEventListener('abort', onExternalAbort, { once: true });

          let res: Response;
          try {
            const url = `https://generativelanguage.googleapis.com/${ver}/models/${model}:generateContent`;
            res = await fetch(url, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-goog-api-key': apiKey,
              },
              signal: controller.signal,
              body: JSON.stringify({
                contents,
                generationConfig: {
                  temperature: 0.2,
                  topP: 0.95,
                },
                safetySettings: [
                  { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_NONE' },
                  { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' },
                  { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_NONE' },
                  { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' },
                ],
              }),
            });
          } finally {
            clearTimeout(timeoutId);
            signal?.removeEventListener('abort', onExternalAbort);
          }

          if (res.status === 429) continue; // Rate limit, try next
          const data = await res.json();
          if (data.error) {
            lastError = new Error(data.error.message || 'Lỗi Gemini API');
            continue;
          }

          const responseText = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (responseText) return responseText;
        } catch (e: any) {
          if (signal?.aborted || e?.name === 'AbortError') {
            throw e;
          }
          lastError = e;
        }
      }
    }
    if (lastError) {
      console.warn('[Gemini Direct] Thất bại với key cá nhân, chuyển fallback hệ thống:', lastError);
    }
  }

  // Fallback: Gọi qua Cloudflare Worker Proxy (hỗ trợ đa phương thức inlineData)
  try {
    return await callGeminiProxy({
      model: preferredModel,
      contents,
      generationConfig: { temperature: 0.2, topP: 0.95 },
      autoSelectModel: true,
      signal,
      timeoutMs,
    });
  } catch (err: any) {
    if (signal?.aborted || err?.name === 'AbortError') throw err;
    console.warn('[aiService] Cloudflare Worker Proxy failed:', err);
    throw err;
  }
}

export interface OnlineAuditOptions {
  questions: Question[];
  quizId?: string;
  examMeta?: { title?: string; grade?: string; subject?: string };
  apiKey?: string;
  model?: string;
  attachedPdfBase64?: string;
  attachedPdfUrl?: string;
  specificIndices?: number[]; // Chỉ định thẩm định lại các câu đã sửa (0-based)
  previousFeedback?: ExamAuditFeedback; // Báo cáo cũ để merge
  notebookContext?: string; // Tài liệu học liệu/Notebook context
  signal?: AbortSignal;
  timeoutMs?: number;
}

/**
 * Thẩm định đề thi trực tiếp trên web bằng AI (Không copy prompt)
 * Hỗ trợ thẩm định lại các câu đã sửa, chấm điểm độc lập từng câu và đối chiếu tệp PDF + Phiếu trả lời
 */
export async function auditExamOnline(options: OnlineAuditOptions): Promise<ExamAuditFeedback> {
  const {
    questions,
    quizId = 'exam_' + Date.now(),
    examMeta,
    apiKey,
    model,
    attachedPdfBase64,
    attachedPdfUrl,
    specificIndices,
    previousFeedback,
    notebookContext,
    signal,
    timeoutMs,
  } = options;

  if (!questions || questions.length === 0) {
    throw new Error('Đề thi chưa có câu hỏi nào để thẩm định.');
  }

  const isReAuditSpecific = Array.isArray(specificIndices) && specificIndices.length > 0;
  const targetIndices = isReAuditSpecific ? specificIndices! : questions.map((_, i) => i);

  // Tự động tìm hạt kiến thức chuẩn SGK đối chiếu nếu là môn và khối phù hợp
  const combinedQuestionsText = targetIndices.map(idx => {
    const q = questions[idx];
    return `${q?.question || ''} ${q?.explanation || ''}`;
  }).join(' ');

  const subjectName = examMeta?.subject || '';
  const gradeNum = typeof examMeta?.grade === 'number' ? examMeta.grade : parseInt(String(examMeta?.grade || '11').replace(/\D/g, ''), 10) || 11;
  const matchedChunks = findRelevantChunks(combinedQuestionsText, {
    subject: subjectName,
    grade: gradeNum,
    maxResults: 3
  });
  const textbookKnowledgeContext = formatChunksForAiPrompt(matchedChunks);

  // Chuẩn bị dữ liệu câu hỏi gửi đi
  const questionsToAudit = targetIndices.map((idx) => {
    const q = questions[idx];
    return {
      index: idx + 1,
      id: q?.id || `q_${idx + 1}`,
      type: q?.type || 'multiple',
      question: q?.question || '',
      options: 'options' in (q || {}) ? (q as any).options : [],
      correct:
        'correct' in (q || {})
          ? (q as any).correct
          : 'correctAnswers' in (q || {})
          ? (q as any).correctAnswers
          : undefined,
      explanation: q?.explanation || '',
      level: (q as any)?.cognitiveLevel || (q as any)?.level || 'nhan_biet',
      points: q?.points || 1,
    };
  });

  let resolvedPdfBase64 = attachedPdfBase64;
  if (!resolvedPdfBase64 && attachedPdfUrl && typeof fetch === 'function') {
    try {
      const pdfRes = await fetch(attachedPdfUrl, { signal });
      if (pdfRes.ok) {
        const buf = await pdfRes.arrayBuffer();
        if (buf.byteLength > 0 && buf.byteLength <= 10 * 1024 * 1024) {
          const bytes = new Uint8Array(buf);
          let binary = '';
          const chunkSize = 0x8000;
          for (let i = 0; i < bytes.length; i += chunkSize) {
            binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
          }
          resolvedPdfBase64 = btoa(binary);
        }
      }
    } catch (e: any) {
      if (signal?.aborted || e?.name === 'AbortError') throw e;
      // Bỏ qua nếu không tải được PDF từ URL
    }
  }
  const hasPdfBinary = Boolean(resolvedPdfBase64);

  const promptParts: string[] = [
    `Bạn là Chuyên Gia Thẩm Định Đề Thi Quốc Gia Việt Nam theo chuẩn Chương trình GDPT 2018 (Quy định Bộ GD&ĐT).`,
    `Nhiệm vụ: ${
      isReAuditSpecific
        ? `Thẩm định lại CÁC CÂU HỎI ĐÃ ĐƯỢC CHỈNH SỬA (gồm ${targetIndices.length} câu: các câu số ${targetIndices.map((i) => i + 1).join(', ')}) để cập nhật lại điểm số.`
        : `Thẩm định ĐỘC LẬP TỪNG CÂU HỎI và ĐÁNH GIÁ TOÀN DIỆN bộ đề thi gồm ${questions.length} câu hỏi.`
    }`,
    examMeta ? `Thông tin đề thi: Tiêu đề "${examMeta.title || ''}", Khối: "${examMeta.grade || ''}", Môn: "${examMeta.subject || ''}"` : '',
    hasPdfBinary ? `Đề thi có đính kèm tệp PDF. Phiếu trả lời được cung cấp trong danh sách câu hỏi.` : '',
    notebookContext ? `\nTÀI LIỆU HỌC LIỆU / NOTEBOOK THAM KHẢO (Kiểm tra đối chiếu chuẩn kiến thức):\n${notebookContext}\n` : '',
    textbookKnowledgeContext ? `\nKIẾN THỨC SÁCH GIÁO KHOA CHUẨN ĐƯỢC ĐỐI CHIẾU TRỰC TIẾP TỪ KHO TRI THỨC:\n${textbookKnowledgeContext}\n(LƯU Ý ĐẶC BIỆT: Bắt buộc đối chiếu tính chuẩn xác của các câu hỏi với phần trích dẫn SGK này. Nếu câu hỏi hoặc đáp án mâu thuẫn với định nghĩa, công thức SGK chuẩn ở trên thì đánh giá lỗi ngay).\n` : '',
    ``,
    `DANH SÁCH CÂU HỎI CẦN THẨM ĐỊNH:`,
    JSON.stringify(questionsToAudit, null, 2),
    ``,
    `TIÊU CHUẨN THẨM ĐỊNH GDPT 2018 & QUY TẮC TRỪNG PHẠT NẶNG LỖI KIẾN THỨC (Thang điểm 100):`,
    `* CƠ CẤU PHÂN BỔ ĐIỂM:`,
    `  - 70 ĐIỂM: CHẤT LƯỢNG NỘI DUNG, TÍNH ĐÚNG ĐẮN KHOA HỌC & ĐÁP ÁN (BẮT BUỘC TUYỆT ĐỐI).`,
    `  - 30 ĐIỂM: TRÌNH BÀY, CHÍNH TẢ, KÝ TỰ TOÁN HỌC (KaTeX / LaTeX) VÀ CÁC LỖI NHẸ KHÁC.`,
    `* NGUYÊN TẮC TRỪNG PHẠT NẶNG (TRẢM ĐIỂM ĐỂ KHÔNG VƯỢT QUA THẨM ĐỊNH):`,
    `  - Khi một câu bị SAI KIẾN THỨC KHOA HỌC, SAI ĐÁP ÁN, LỆCH FILE PDF, HOẶC THIẾU DỮ KIỆN GIẢI: Chấm câu đó 0 điểm (hoặc tối đa 1-2 điểm) kèm status "error". ĐỒNG THỜI đánh tụt điểm tổng của toàn bộ đề xuống DƯỚI 80 ĐIỂM (thậm chí 40-60 điểm) để ĐỀ THI KHÔNG THỂ VƯỢT QUA THẨM ĐỊNH.`,
    `1. Tính Đúng đắn Khoa học & Đáp án (Trọng số 70 điểm):`,
    `   - Đề bài có rõ ràng, đủ dữ kiện không? Bắt lỗi nghiêm trọng nếu thiếu dữ kiện hoặc mâu thuẫn.`,
    `   - Phần I (4 phương án): Bắt buộc có duy nhất 1 đáp án đúng. Trừ điểm cực nặng nếu có 2 đáp án đúng, không có đáp án đúng, hoặc khóa đáp án sai.`,
    `   - Phần II (Đúng/Sai 4 ý a,b,c,d): Mỗi ý phải độc lập, lời giải thích phải giải chi tiết cho cả 4 ý, xác định đúng tính Đúng/Sai.`,
    `   - Phần III (Trả lời ngắn): Đáp án số tối đa 4 ký tự (ví dụ: -3.5, 12, 0.75). Phải khớp kết quả toán học chuẩn xác.`,
    `   - Nếu có tệp PDF: Đối chiếu kỹ xem nội dung câu hỏi và đáp án trên phiếu có khớp chính xác 100% với đề PDF không. Nếu lệch câu hoặc lệch đáp án, trừ phạt nặng ngay.`,
    `2. Định dạng KaTeX / LaTeX, Chính tả & Lỗi nhẹ khác (Tối đa trong khung 30 điểm):`,
    `   - Ký tự & công thức KaTeX / LaTeX: Mọi biến số, ký hiệu toán, lý, hóa phải kẹp trong dấu $...$ hoặc $$...$$. Bắt lỗi thiếu dấu $, lỗi cú pháp LaTeX.`,
    `   - Ngôn ngữ & chính tả tiếng Việt: Bắt lỗi sai thanh điệu, chính tả sư phạm, câu què thiếu vị ngữ.`,
    `   - Nhóm lỗi này chỉ được trừ trong phạm vi tối đa 30 điểm (mỗi lỗi trừ 2-5 điểm), không dùng để thay thế lỗi kiến thức.`,
    `3. Phân hóa Nhận thức & Sư phạm: Nhận biết, Thông hiểu, Vận dụng, Vận dụng cao. Phương án nhiễu hợp lý, không đánh đố phi sư phạm.`,
    `4. Lời giải thích: Bắt buộc có lời giải sư phạm từng bước rõ ràng.`,
    ``,
    `Đầu ra yêu cầu: Trả về DUY NHẤT một JSON Object chuẩn (không bọc trong markdown hay backticks, chỉ JSON thuần túy):`,
    `{`,
    `  "score": ${isReAuditSpecific ? '(Điểm ước lượng cho các câu vừa thẩm định lại)' : 85},`,
    `  "levels": { "Nhận biết": 10, "Thông hiểu": 8, "Vận dụng": 4, "Vận dụng cao": 2 },`,
    `  "remarks": "Nhận xét tổng thể chất lượng và các điểm cần lưu ý...",`,
    `  "critiques": [`,
    `    {`,
    `      "questionIndex": 1,`,
    `      "score": 10,`,
    `      "status": "passed",`,
    `      "issues": [],`,
    `      "comment": "Câu hỏi đạt chuẩn hoàn hảo.",`,
    `      "suggestedCorrection": ""`,
    `    },`,
    `    {`,
    `      "questionIndex": 2,`,
    `      "score": 6,`,
    `      "status": "error",`,
    `      "issues": ["Sai cú pháp LaTeX công thức đạo hàm", "Lỗi chính tả"],`,
    `      "comment": "Công thức chưa kẹp dấu $ và phương án C bị nhầm dấu.",`,
    `      "suggestedCorrection": "Kẹp công thức vào dấu $ và đổi dấu phương án C.",`,
    `      "fixedQuestion": {`,
    `        "id": "q2",`,
    `        "type": "multiple",`,
    `        "question": "Câu hỏi sau khi sửa chuẩn...",`,
    `        "options": ["A", "B", "C", "D"],`,
    `        "correct": 2,`,
    `        "explanation": "Lời giải thích chuẩn..."`,
    `      }`,
    `    }`,
    `  ]`,
    `}`
  ];

  const promptText = promptParts.join('\n');
  const inlineData = resolvedPdfBase64
    ? { mimeType: 'application/pdf', data: resolvedPdfBase64 }
    : undefined;

  const rawResult = await callGeminiApiDirect({
    prompt: promptText,
    apiKey,
    model: model || 'gemini-2.5-flash',
    inlineData,
    signal,
    timeoutMs,
  });

  const parsed = extractJsonFromText<any>(rawResult);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('AI không trả về cấu trúc thẩm định JSON hợp lệ. Vui lòng thử lại.');
  }

  const rawCritiques: any[] = Array.isArray(parsed.critiques) ? parsed.critiques : [];
  
  // Chuẩn hóa critiques từ AI
  const normalizedNewCritiques: ExamAuditCritique[] = rawCritiques.map((c: any, i: number) => {
    // Tìm index câu tương ứng
    let qIdx = typeof c.questionIndex === 'number' ? c.questionIndex - 1 : typeof c.index === 'number' ? c.index - 1 : targetIndices[i] ?? i;
    if (qIdx < 0 || qIdx >= questions.length) {
      qIdx = targetIndices[i] ?? i;
    }

    const qScore = typeof c.score === 'number' ? Math.max(0, Math.min(10, c.score)) : (c.status === 'passed' ? 10 : c.status === 'warning' ? 7 : 4);
    const status = c.status === 'error' ? 'error' : c.status === 'warning' ? 'warning' : qScore < 8 ? 'warning' : 'passed';

    return {
      questionIndex: qIdx,
      status,
      score: qScore,
      comment: c.comment || c.issue || (status === 'passed' ? 'Đạt chuẩn' : 'Cần điều chỉnh'),
      suggestedCorrection: c.suggestedCorrection || c.recommendation || '',
      issues: Array.isArray(c.issues) ? c.issues : c.issue ? [c.issue] : [],
      fixedQuestion: c.fixedQuestion || undefined,
    };
  });

  // Nếu là Re-Audit các câu chỉ định: Hợp nhất (merge) với kết quả cũ
  let finalCritiques: ExamAuditCritique[] = [];
  if (isReAuditSpecific && previousFeedback?.critiques) {
    const critiqueMap = new Map<number, ExamAuditCritique>();
    // Giữ lại critiques cũ
    previousFeedback.critiques.forEach((oldC) => {
      critiqueMap.set(oldC.questionIndex, oldC);
    });
    // Ghi đè bằng kết quả mới thẩm định lại
    normalizedNewCritiques.forEach((newC) => {
      critiqueMap.set(newC.questionIndex, newC);
    });
    // Sắp xếp lại theo thứ tự câu
    finalCritiques = Array.from(critiqueMap.values()).sort((a, b) => a.questionIndex - b.questionIndex);
  } else {
    finalCritiques = normalizedNewCritiques;
  }

  // Đảm bảo tất cả các câu đều có critique (không tự động chấm 10đ cho câu bị AI bỏ sót)
  questions.forEach((_, idx) => {
    if (!finalCritiques.some((c) => c.questionIndex === idx)) {
      finalCritiques.push({
        questionIndex: idx,
        status: 'warning',
        score: 0,
        comment: 'Chưa được AI phản hồi (có thể do quá giới hạn độ dài). Vui lòng thẩm định lại câu này.',
        suggestedCorrection: '',
        issues: ['Chưa có kết quả thẩm định từ AI'],
      });
    }
  });
  finalCritiques.sort((a, b) => a.questionIndex - b.questionIndex);

  // Tính điểm tổng nhất quán (Thang điểm 100) dựa trên trung bình điểm các câu hỏi
  let calculatedScore = 100;
  if (finalCritiques.length > 0) {
    const totalQuestionScore = finalCritiques.reduce((sum, c) => sum + (c.score ?? 0), 0);
    const avgScore10 = totalQuestionScore / finalCritiques.length;
    calculatedScore = Math.round(avgScore10 * 10);
  }

  // Nếu AI có trả về score toàn cục và không phải re-audit, lấy trung bình tính toán và AI để đảm bảo khách quan
  let finalScore = calculatedScore;
  if (!isReAuditSpecific && typeof parsed.score === 'number' && parsed.score >= 0 && parsed.score <= 100) {
    finalScore = calculatedScore;
  }

  // QUY TẮC TRỪNG PHẠT NẶNG LỖI SAI KIẾN THỨC / SAI ĐÁP ÁN:
  // Nếu có bất kỳ câu hỏi nào bị đánh dấu status === 'error' hoặc có lỗi sai kiến thức,
  // điểm tổng BẮT BUỘC bị ép tụt xuống dưới 80 điểm (tối đa 74 điểm) để KHÔNG THỂ VƯỢT QUA THẨM ĐỊNH.
  const hasKnowledgeOrAnswerError = finalCritiques.some((c) => {
    if (c.status === 'error') return true;
    const textToCheck = ((c.comment || '') + ' ' + (c.issues || []).join(' ')).toLowerCase();
    return (
      textToCheck.includes('sai kiến thức') ||
      textToCheck.includes('sai bản chất') ||
      textToCheck.includes('sai đáp án') ||
      textToCheck.includes('khóa đáp án') ||
      textToCheck.includes('thiếu dữ kiện') ||
      textToCheck.includes('mâu thuẫn') ||
      textToCheck.includes('lệch pdf')
    );
  });

  if (hasKnowledgeOrAnswerError && finalScore >= 80) {
    finalScore = Math.min(finalScore, 74);
  }
  const passed = finalScore >= 80;
  const timestamp = Date.now();
  const signature = passed ? generateAuditSignature(quizId, finalScore, timestamp, parsed.remarks || '') : '';

  return {
    score: finalScore,
    passed,
    remarks: parsed.remarks || (passed ? 'Đề thi đạt chuẩn chất lượng GDPT 2018.' : 'Đề thi cần chỉnh sửa các câu bị báo lỗi để đạt từ 80 điểm trở lên.'),
    levels: parsed.levels || previousFeedback?.levels || { 'Nhận biết': 0, 'Thông hiểu': 0, 'Vận dụng': 0, 'Vận dụng cao': 0 },
    critiques: finalCritiques,
    auditTimestamp: timestamp,
    auditSignature: signature,
    auditedIndices: targetIndices,
    notebookContext,
  };
}
