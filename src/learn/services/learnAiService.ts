import type { LearnContentBlock, LearnLesson } from '../types';
import { callGeminiApiDirect, cleanJsonString } from '../../admin/edu/services/aiService';

/**
 * Trích xuất văn bản từ tệp Word .docx thông qua Mammoth
 */
export async function extractDocxText(file: File): Promise<string> {
  let mammothLib = (window as any).mammoth;

  if (!mammothLib) {
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js';
      script.onload = () => resolve(true);
      script.onerror = () => reject(new Error('Không thể tải thư viện Mammoth.'));
      document.head.appendChild(script);
    });
    mammothLib = (window as any).mammoth;
  }

  if (!mammothLib || !mammothLib.extractRawText) {
    throw new Error('Thư viện xử lý Word chưa sẵn sàng.');
  }

  const arrayBuffer = await file.arrayBuffer();
  const result = await mammothLib.extractRawText({ arrayBuffer });
  return (result.value || '').trim();
}

/**
 * Đọc văn bản thô từ tệp (.txt, .md, .docx, hoặc FileReader)
 */
export async function extractFileContent(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.docx')) {
    return await extractDocxText(file);
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Không thể đọc nội dung tệp.'));
    reader.readAsText(file);
  });
}

/**
 * Gọi AI Thật (Real Gemini AI) với đa tầng kết nối (Personal Key -> Firebase DB -> window.lcai_API)
 */
import { executeLCAIApiCall } from '../../services/lcaiApiService';

export async function callRealAiLesson(prompt: string): Promise<string> {
  // Thử 1: LCAI Api Call trực tiếp từ TypeScript Service
  try {
    const res = await executeLCAIApiCall({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
    });
    if (res && typeof res === 'string' && res.trim()) {
      return res.trim();
    }
  } catch (err) {
    console.warn('[LearnAI] LCAI call notice, trying direct fallback:', err);
  }

  // Thử 2: callGeminiApiDirect
  try {
    const res = await callGeminiApiDirect({ prompt });
    if (res && res.trim()) {
      return res.trim();
    }
  } catch (err) {
    console.warn('[LearnAI] callGeminiApiDirect notice:', err);
  }

  throw new Error('Không thể kết nối đến máy chủ AI. Vui lòng kiểm tra API key hoặc kết nối mạng.');
}

/**
 * Dùng AI thật để phân tích tài liệu hoặc yêu cầu sư phạm và tạo toàn bộ bài học dưới dạng JSON
 */
export async function generateLessonByAi(promptOrText: string): Promise<{
  title: string;
  description: string;
  subject: string;
  grade: string;
  blocks: LearnContentBlock[];
}> {
  const systemPrompt = `Bạn là Chuyên gia Biên soạn Giáo án & Bài giảng Sư phạm Cao cấp của nền tảng LC Edu.
Nhiệm vụ của bạn: Hãy phân tích yêu cầu hoặc tài liệu dưới đây và biên soạn thành một bài giảng hoàn chỉnh theo cấu trúc chuẩn JSON của LC Edu Courseware Studio.

NỘI DUNG YÊU CẦU / TÀI LIỆU ĐẦU VÀO:
"""
${promptOrText.slice(0, 15000)}
"""

QUY TẮC BẮT BUỘC ĐỂ TRẢ VỀ JSON HỢP LỆ (TUÂN THỦ 100%):
1. ĐẦU RA DUY NHẤT LÀ MỘT OBJECT JSON HỢP LỆ (không có bất kỳ đoạn văn mở đầu hay kết thúc nào ngoài JSON).
2. TUYỆT ĐỐI KHÔNG dùng dấu ngoặc kép "..." bên trong nội dung văn bản (content), tiêu đề hay chú thích vì sẽ làm vỡ cú pháp JSON. Nếu cần trích dẫn, hãy dùng dấu nháy đơn '...' hoặc ngoặc góc «...».
3. Công thức Toán, Lý, Hóa BẮT BUỘC viết dưới dạng chuẩn KaTeX/LaTeX kẹp trong dấu $: ví dụ $y = f(x)$, $\\frac{a}{b}$, $\\int_a^b f(x)dx$.
4. Hãy phân chia bài học thành các khối (blocks) logic:
   - "heading": level 1 (tiêu đề lớn), 2 (tiêu đề mục), 3 (tiêu đề con).
   - "paragraph": đoạn văn lý thuyết, diễn giải dễ hiểu, chuẩn sư phạm.
   - "callout": các lưu ý trọng tâm (calloutType: "note" | "tip" | "important" | "warning").
   - "table": bảng so sánh hoặc tổng kết bằng Markdown table (| Cột 1 | Cột 2 |).
   - "latex-plot": nếu là bài toán đồ thị hàm số (ví dụ: y = 0.5x^2 - 2, y = sin(x), duong_tron_luong_giac).
   - "code": mã code nếu là bài học Tin học / Lập trình.

CẤU TRÚC JSON MẪU:
{
  "title": "Tiêu đề bài học ngắn gọn, chuẩn mực",
  "description": "Tóm tắt bài học trong 1-2 câu",
  "subject": "Toán học" | "Vật lý" | "Hóa học" | "Sinh học" | "Ngữ văn" | "Lịch sử" | "Địa lí" | "Tin học" | "Tiếng Anh",
  "grade": "10" | "11" | "12",
  "blocks": [
    {
      "id": "b-1",
      "type": "heading",
      "level": 1,
      "content": "I. ĐỊNH NGHĨA VÀ TÍNH CHẤT TRỌNG TÂM"
    },
    {
      "id": "b-2",
      "type": "paragraph",
      "content": "Cho hàm số $y = f(x)$ xác định trên khoảng $K$. Ta xét đạo hàm cấp một $f'(x)$..."
    },
    {
      "id": "b-3",
      "type": "callout",
      "calloutType": "important",
      "content": "Lưu ý then chốt: Dấu bằng của đạo hàm chỉ được xảy ra tại hữu hạn điểm trên $K$."
    }
  ]
}`;

  const rawAiResponse = await callRealAiLesson(systemPrompt);
  const cleaned = cleanJsonString(rawAiResponse);

  try {
    const parsed = JSON.parse(cleaned);
    return {
      title: parsed.title || 'Bài giảng chuyển đổi từ AI',
      description: parsed.description || '',
      subject: parsed.subject || 'Toán học',
      grade: parsed.grade || '12',
      blocks: (parsed.blocks || []).map((b: any, idx: number) => ({
        ...b,
        id: b.id || `b-${Date.now()}-${idx}`,
      })),
    };
  } catch (parseErr) {
    console.error('[LearnAI] Lỗi parse JSON từ AI, thử tìm khối JSON:', parseErr);
    const jsonMatch = rawAiResponse.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(cleanJsonString(jsonMatch[0]));
      return {
        title: parsed.title || 'Bài giảng chuyển đổi từ AI',
        description: parsed.description || '',
        subject: parsed.subject || 'Toán học',
        grade: parsed.grade || '12',
        blocks: (parsed.blocks || []).map((b: any, idx: number) => ({
          ...b,
          id: b.id || `b-${Date.now()}-${idx}`,
        })),
      };
    }
    throw new Error('AI phản hồi định dạng không hợp lệ. Vui lòng thử lại.');
  }
}

/**
 * Hàm tương thích ngược
 */
export async function convertRawDocumentToLessonBlocks(rawText: string) {
  return generateLessonByAi(rawText);
}
