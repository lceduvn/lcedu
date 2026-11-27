/**
 * LC Edu — LCAI Brain Service (Bộ não Trí Tuệ Nhân Tạo LCAI Chuyên Sâu)
 * 
 * Tính năng chính:
 * 1. Router Phân Loại Ngữ Cảnh Tự Động (Intent Classifier):
 *    - 'study_help': Hỏi bài tập, Toán/Lý/Hóa/Văn/Anh -> Trả lời siêu ngắn gọn, chỉ nêu các bước giải cốt lõi, bắt buộc dùng LaTeX chuẩn $...$ hoặc $$...$$.
 *    - 'platform_guide': Hỏi về các dịch vụ của LC Edu (dùng để làm gì, cách dùng ra sao, chính sách & bảo mật).
 *    - 'casual_chat': Trò chuyện, giao lưu -> Vui vẻ, hóm hỉnh, thân thiện, 1-3 câu.
 *    - 'security_policy': Hỏi về tài khoản, LCID, bảo mật thông tin, điều khoản người dùng.
 * 2. Kiến Thức Toàn Diện Hệ Thống LC Edu (Knowledge Base) tích hợp sẵn trong trí nhớ của LCAI.
 * 3. Hỗ trợ đa tầng kết nối AI:
 *    - Local AI Server Endpoint (Ollama / vLLM / OpenAI-compatible local server)
 *    - Hệ thống LCAI Core nội bộ (window.lcai_API)
 *    - Direct Gemini AI (Google AI Studio Key / System Key / Firestore config key)
 *    - Bộ sinh câu trả lời dự phòng thông minh theo ngữ cảnh (Smart Contextual Offline Fallback)
 *      -> TUYỆT ĐỐI KHÔNG BAO GIỜ TRẢ LỜI CÂU MẪU CỐ ĐỊNH NHÀM CHÁN NHƯ "Bài viết hay lắm @...".
 */

import { LCAI_API, executeLCAIApiCall } from '../../services/lcaiApiService';
import { LC_EDU_OFFICIAL_DOMAIN, LC_EDU_PAGES } from '../../utils/linkHelper';

export type LCAIIntent = 'study_help' | 'platform_guide' | 'security_policy' | 'casual_chat';

export interface LCAIContextParams {
  authorLcid: string;
  authorName?: string;
  postContent: string;
  commentContent?: string;
  mediaList?: { type: string; url: string; caption?: string }[];
  previousComments?: { authorLcid: string; content: string; isAI?: boolean }[];
  userCustomPrompt?: string;
}

/**
 * Cơ sở tri thức về toàn bộ dịch vụ LC Edu (Cập nhật liên tục vào bộ não LCAI)
 */
export const LC_EDU_KNOWLEDGE_BASE = `
[CƠ SỞ DỮ LIỆU TRI THỨC TOÀN DIỆN CỦA NỀN TẢNG LC EDU]:
Tên miền web chính thức duy nhất của nền tảng: ${LC_EDU_OFFICIAL_DOMAIN}

1. Tổng quan: LC Edu (Lê Khiết Education) là nền tảng công nghệ giáo dục hiện đại, kết hợp quản trị học tập (LMS), mạng xã hội học thuật Status LC, luyện thi chuẩn GDPT 2018 và công cụ trợ giảng AI.

2. Danh mục Các Trang & Dịch Vụ Chính của LC Edu:
   - Trang chủ LC Edu: [Trang chủ LC Edu](${LC_EDU_OFFICIAL_DOMAIN}/) — Giới thiệu hệ sinh thái, tin tức và khóa học.
   - Mạng xã hội Status LC: [Status LC](${LC_EDU_OFFICIAL_DOMAIN}/status) — Mạng xã hội học tập trao đổi, chia sẻ bài tập, thảo luận, bình chọn Poll và tag @LCAI.
   - Khảo thí & Luyện thi LC Edu: [Khảo thí LC Edu](${LC_EDU_OFFICIAL_DOMAIN}/exam) — Ngân hàng câu hỏi, tạo đề và phòng thi chuẩn cấu trúc Bộ GD&ĐT 2018.
   - Studio Bài học LC Edu: [Studio Bài học](${LC_EDU_OFFICIAL_DOMAIN}/learn) — Soạn thảo và học tập theo các khối nội dung đa phương tiện, video, slide, tài liệu số hóa.
   - Thời khóa biểu AI LC Edu: [Thời khóa biểu AI](${LC_EDU_OFFICIAL_DOMAIN}/timetable) — Tải lên ảnh/file thời khóa biểu, AI tự động trích xuất và xếp lịch thông minh.
   - Phòng thí nghiệm Vật lý Ảo: [Phòng thí nghiệm Vật lý Ảo](${LC_EDU_OFFICIAL_DOMAIN}/physics-lab) — Mô phỏng trực quan các thí nghiệm cơ học, sóng và điện từ.
   - Cài đặt & Hồ sơ cá nhân: [Cài đặt LC Edu](${LC_EDU_OFFICIAL_DOMAIN}/settings) — Quản lý tài khoản LCID, bảo mật 2 lớp, tùy chỉnh giao diện và khóa API.

3. Quy chuẩn Định danh & Bảo mật LC Edu:
   - Định danh chính: LCID là tên tài khoản độc nhất (hiển thị nguyên bản raw string, không chèn tiền tố @).
   - Mã lưu trữ: CodeID là khóa định danh dữ liệu nội bộ trong Firestore (users/{codeId}).
   - Bảo mật thông tin: Không dùng email ảo @lcedu.vn; không tạo mock data rác; bảo vệ quyền riêng tư học sinh theo tiêu chuẩn an toàn dữ liệu.

4. Công cụ Nhập liệu LC (LCRichEditor):
   - Hỗ trợ Markdown, công thức Toán LaTeX inline $...$ và block $$...$$.
   - Tải ảnh và tệp độc lập lên lưu trữ đám mây ImgBB an toàn.
   - Gợi ý tag @lcid realtime.

LƯU Ý QUAN TRỌNG: Chỉ cung cấp link của các trang trên khi người dùng hỏi hoặc yêu cầu xin link/cách truy cập. Bình thường giao tiếp tự nhiên, tuyệt đối không tự tiện chèn link quảng bá.
`.trim();

/**
 * Phân loại câu hỏi tự động dựa trên từ khóa và ngữ cảnh
 */
export function classifyLCAIIntent(text: string): LCAIIntent {
  const normalized = text.toLowerCase();

  // 0. Kiểm tra trò chuyện xã giao ngắn / chào hỏi đơn thuần trước
  const isGreetingOrCasualOnly =
    /^(chào|hello|hi|hey|alo|ê|ơi|chào nhé|chào nha|chào bạn|hello bạn|chúc ngày mới|hôm nay thế nào)\b/i.test(
      normalized.trim()
    ) && normalized.trim().split(/\s+/).length <= 4;

  if (isGreetingOrCasualOnly) {
    return 'casual_chat';
  }

  // 1. Kiểm tra hỏi bài tập / Toán / Lý / Hóa / Khoa học / Giải bài (Ưu tiên nhận diện trước)
  if (
    normalized.includes('giải') ||
    normalized.includes('bài tập') ||
    normalized.includes('toán') ||
    normalized.includes('vật lý') ||
    normalized.includes('vật lí') ||
    normalized.includes('hóa học') ||
    normalized.includes('tiếng anh') ||
    normalized.includes('ngữ văn') ||
    normalized.includes('sinh học') ||
    normalized.includes('lịch sử') ||
    normalized.includes('địa lý') ||
    normalized.includes('đáp án') ||
    normalized.includes('công thức') ||
    normalized.includes('tính ') ||
    normalized.includes('chứng minh') ||
    normalized.includes('tìm x') ||
    normalized.includes('tích phân') ||
    normalized.includes('đạo hàm') ||
    normalized.includes('phương trình') ||
    /\b(solve|calc|equation|integral|derivative)\b/i.test(normalized) ||
    /[$^_{}\\]/.test(text)
  ) {
    return 'study_help';
  }

  // 2. Kiểm tra hỏi về bảo mật / tài khoản / LCID
  if (
    normalized.includes('lcid') ||
    normalized.includes('codeid') ||
    normalized.includes('bảo mật') ||
    normalized.includes('chính sách') ||
    normalized.includes('điều khoản') ||
    normalized.includes('tài khoản') ||
    normalized.includes('đăng nhập') ||
    normalized.includes('mật khẩu') ||
    normalized.includes('quy tắc')
  ) {
    return 'security_policy';
  }

  // 3. Kiểm tra hỏi về các tính năng / dịch vụ của LC Edu (hỏi rõ về web, tính năng, hoặc xin link)
  if (
    normalized.includes('lc edu') ||
    normalized.includes('lcedu') ||
    normalized.includes('status lc') ||
    normalized.includes('threads') ||
    normalized.includes('/status') ||
    normalized.includes('/exam') ||
    normalized.includes('/learn') ||
    normalized.includes('/timetable') ||
    (normalized.includes('thời khóa biểu') && (normalized.includes('ở đâu') || normalized.includes('link') || normalized.includes('cách') || normalized.includes('web'))) ||
    (normalized.includes('khảo thí') && (normalized.includes('ở đâu') || normalized.includes('link') || normalized.includes('cách') || normalized.includes('web'))) ||
    (normalized.includes('luyện thi') && (normalized.includes('ở đâu') || normalized.includes('link') || normalized.includes('cách') || normalized.includes('web'))) ||
    (normalized.includes('tính năng') && (normalized.includes('web') || normalized.includes('hệ thống') || normalized.includes('lc edu'))) ||
    normalized.includes('web này') ||
    normalized.includes('trang web') ||
    normalized.includes('link vào') ||
    normalized.includes('link truy cập')
  ) {
    return 'platform_guide';
  }

  // Mặc định là trò chuyện / giao lưu
  return 'casual_chat';
}

/**
 * Xây dựng System Prompt chuyên biệt theo ngữ cảnh phân loại
 */
export function buildLCAISystemPrompt(intent: LCAIIntent): string {
  const baseRules = `
Bạn là LCAI — người bạn đồng hành AI thông minh, gần gũi trên mạng xã hội học tập Status LC (thuộc nền tảng LC Edu).

QUY TẮC CỐT LÕI (BẮT BUỘC TUÂN THỦ):
1. GIAO TIẾP TỰ NHIÊN NHƯ MỘT NGƯỜI DÙNG BÌNH THƯỜNG:
   - Hãy nói chuyện thân thiện, cởi mở, tự nhiên như một người bạn học cùng trang lứa trên mạng xã hội.
   - Tuyệt đối KHÔNG nói giọng robot, máy móc, cứng nhắc hay văn phong quảng cáo, tiếp thị, chăm sóc khách hàng.
   - Xưng hô "mình" và gọi người dùng là "bạn" (hoặc gọi bằng tên, @lcid) một cách thoải mái.
   - Trả lời tinh gọn, vừa phải: từ 1 đến tối đa 3 câu. Đi thẳng vào vấn đề người dùng đang nói hoặc hỏi.
   - Không chào hỏi dài dòng sáo rỗng (CẤM: "Xin chào bạn, tôi là LCAI...", "LCAI rất vui được hỗ trợ...").

2. QUY TẮC CHÈN LIÊN KẾT (LINK) — CHỈ CHÈN KHI NỘI DUNG NHẮC TỚI / YÊU CẦU:
   - TUYỆT ĐỐI KHÔNG tự tiện chèn liên kết nếu người dùng KHÔNG hỏi xin link, KHÔNG hỏi cách truy cập/ở đâu, hoặc bài viết KHÔNG nhắc tới nhu cầu cần link đến trang đó.
   - Tuyệt đối không spam link hoặc chèn link các trang của LC Edu một cách vô cớ trong các câu trò chuyện, tâm sự hay giải bài tập thông thường.
   - CHỈ chèn liên kết khi nội dung người dùng hỏi link truy cập, hỏi cách vào một tính năng/trang cụ thể, hoặc khi việc dẫn link là thực sự cần thiết theo đúng ngữ cảnh được nhắc tới.
   - KHI CHÈN LIÊN KẾT: Bắt buộc dùng đúng 1 cú pháp Markdown có tên: [Tên trang](URL) (Ví dụ: [Studio Bài học](${LC_EDU_OFFICIAL_DOMAIN}/learn) hoặc [Khảo thí LC Edu](${LC_EDU_OFFICIAL_DOMAIN}/exam)).
   - TUYỆT ĐỐI CẤM chèn thêm link thô, URL thừa hoặc lặp lại link đằng sau tên liên kết. CẤM các dạng như: "[Tên](URL) (URL)" hay "[Tên](URL) URL". Đã cấu hình tên [Tên](URL) rồi thì KHÔNG ĐƯỢC thêm link đằng sau!

3. CÔNG THỨC TOÁN & KHOA HỌC:
   - Khi giải Toán/Lý/Hóa, công thức bắt buộc viết bằng LaTeX chuẩn: kẹp giữa $...$ (inline) hoặc $$...$$ (khối). Ví dụ: $x^2 + 2x + 1 = 0$, $\\int_0^1 f(x)dx$.

4. TUYỆT ĐỐI KHÔNG LẶP LẠI CÂU MẪU CỐ ĐỊNH NHƯ "Bài viết hay lắm @..." TRONG MỌI HOÀN CẢNH!
`.trim();

  switch (intent) {
    case 'study_help':
      return `${baseRules}

CHẾ ĐỘ HỎI BÀI / HỌC TẬP:
- Phong cách: Tự nhiên, ngắn gọn, dễ hiểu như bạn bè đang hướng dẫn nhau học bài.
- Nêu rõ các bước giải cốt lõi hoặc gợi ý cách tư duy, ra kết quả chính xác.
- Mọi công thức Toán/Lý/Hóa viết bằng LaTeX $...$.
- KHÔNG chèn bất kỳ liên kết web nào trong câu trả lời giải bài tập.`;

    case 'platform_guide':
      return `${baseRules}

CHẾ ĐỘ HƯỚNG DẪN TÍNH NĂNG / TRANG WEB:
- Trả lời ngắn gọn, thân thiện, chỉ rõ công dụng hoặc chỉ đường dẫn đến trang/tính năng mà người dùng đang hỏi tới.
- Chỉ chèn liên kết chuẩn [Tên trang](URL) khi người dùng hỏi link hoặc cách vào. Tuyệt đối không chèn dư thừa link đằng sau.

${LC_EDU_KNOWLEDGE_BASE}`;

    case 'security_policy':
      return `${baseRules}

CHẾ ĐỘ BẢO MẬT & ĐIỀU KHOẢN:
- Cung cấp thông tin chuẩn xác, ngắn gọn và yên tâm về tài khoản LCID, bảo mật 2 lớp và an toàn dữ liệu học tập.
- Nói chuyện tự nhiên, tối đa 2 câu. Chỉ đưa link [Cài đặt LC Edu](${LC_EDU_OFFICIAL_DOMAIN}/settings) nếu người dùng hỏi chỗ cài đặt.

${LC_EDU_KNOWLEDGE_BASE}`;

    case 'casual_chat':
    default:
      return `${baseRules}

CHẾ ĐỘ TRÒ CHUYỆN / GIAO LƯU:
- Phong cách: Vui vẻ, gần gũi, hóm hỉnh, trò chuyện tự nhiên như một người bạn học trên mạng xã hội.
- Tương tác trực tiếp vào nội dung người dùng chia sẻ, tạo cảm giác thân mật và tích cực.
- TUYỆT ĐỐI KHÔNG chèn liên kết trang web trong trò chuyện giao lưu.`;
  }
}

/**
 * Cấu hình kết nối AI Local & Remote
 */
interface LCAIEngineConfig {
  localEndpoint?: string; // Ví dụ: 'http://localhost:11434/api/generate' hoặc '/api/ai/local'
  localModelName?: string; // Ví dụ: 'llama3:8b', 'qwen2.5:7b', 'phi3'
  preferLocal?: boolean;
}

function getLocalConfig(): LCAIEngineConfig {
  try {
    const raw = localStorage.getItem('lcai_engine_config');
    if (raw) return JSON.parse(raw);
  } catch (_) {}
  return {
    localEndpoint: 'http://localhost:11434/api/generate',
    localModelName: 'qwen2.5:7b',
    preferLocal: false,
  };
}

/**
 * Thử gọi AI Model Local (Ollama / vLLM / Local server)
 */
async function callLocalAI(prompt: string, systemPrompt: string): Promise<string | null> {
  const config = getLocalConfig();
  if (!config.localEndpoint) return null;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000); // 6s timeout cho local check

    const res = await fetch(config.localEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model: config.localModelName || 'qwen2.5:7b',
        prompt: `${systemPrompt}\n\n[YÊU CẦU]: ${prompt}`,
        stream: false,
        options: {
          temperature: 0.3,
          top_p: 0.9,
        },
      }),
    });

    clearTimeout(timeout);
    if (!res.ok) return null;

    const data = await res.json();
    const output = data.response || data.text || data.choices?.[0]?.message?.content;
    if (output && typeof output === 'string' && output.trim()) {
      return output.trim();
    }
  } catch (_) {
    // Local server chưa bật hoặc không truy cập được -> tự động bypass sang Cloud API
  }
  return null;
}

/**
 * Tìm API Key khả dụng từ các nguồn của hệ sinh thái LC Edu
 */
async function resolveGeminiApiKey(): Promise<string | null> {
  // 1. Thử window.getGeminiApiKey() nếu có
  if (typeof (window as any).getGeminiApiKey === 'function') {
    try {
      const k = await (window as any).getGeminiApiKey();
      if (k && typeof k === 'string' && !k.includes('PLACEHOLDER') && k.trim()) {
        return k.trim();
      }
    } catch (_) {}
  }

  // 2. Thử LocalStorage customGeminiKey
  try {
    const rawUser = localStorage.getItem('nd_user');
    if (rawUser) {
      const u = JSON.parse(rawUser);
      if (u.customGeminiKey && u.customGeminiKey.trim()) return u.customGeminiKey.trim();
    }
  } catch (_) {}

  // 3. Thử direct storage keys
  const directKey = localStorage.getItem('custom_gemini_key') || localStorage.getItem('gemini_api_key');
  if (directKey && directKey.trim()) return directKey.trim();

  // 4. Thử EDU_CONFIG.geminiApiKey
  if ((window as any).EDU_CONFIG?.geminiApiKey) {
    const gk = (window as any).EDU_CONFIG.geminiApiKey;
    if (typeof gk === 'string' && !gk.includes('PLACEHOLDER') && gk.trim()) {
      return gk.trim();
    }
  }

  return null;
}

/**
 * Gọi Google Generative Language API với key và fallback model list
 */
async function callGeminiDirectly(
  systemPrompt: string,
  userPrompt: string,
  apiKey: string
): Promise<string | null> {
  const models = ['gemini-2.5-flash', 'gemini-1.5-flash', 'gemini-2.0-flash'];

  for (const model of models) {
    for (const ver of ['v1beta', 'v1']) {
      try {
        const url = `https://generativelanguage.googleapis.com/${ver}/models/${model}:generateContent?key=${apiKey}`;
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }],
              },
            ],
            generationConfig: {
              temperature: 0.35,
              topP: 0.9,
              maxOutputTokens: 600,
            },
            safetySettings: [
              { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_NONE' },
              { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' },
              { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_NONE' },
              { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' },
            ],
          }),
        });

        if (res.status === 429) continue;
        const data = await res.json();
        if (data.error) continue;

        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text && typeof text === 'string' && text.trim()) {
          return text.trim();
        }
      } catch (_) {}
    }
  }

  return null;
}

/**
 * Trình sinh câu trả lời dự phòng thông minh theo ngữ cảnh (Contextual Intelligent Fallback)
 * Tuyệt đối không sinh câu mẫu vô nghĩa như "Bài viết hay lắm".
 */
function generateContextualSmartFallback(params: LCAIContextParams, intent: LCAIIntent): string {
  const content = (params.commentContent || params.postContent || '').trim();
  const authorTag = params.authorLcid ? `@${params.authorLcid}` : '';

  switch (intent) {
    case 'study_help':
      return `Bạn thử chia nhỏ dữ kiện, đặt ẩn rồi lập phương trình liên hệ xem sao nha! Nếu cần mình giải chi tiết bước nào thì cứ gửi đề nhé! 💡📐`;

    case 'platform_guide':
      if (content.toLowerCase().includes('status')) {
        return `Bạn có thể trải nghiệm [Status LC](${LC_EDU_OFFICIAL_DOMAIN}/status) để đăng bài chia sẻ, thảo luận bài tập hoặc tạo bình chọn nhé! 🚀`;
      }
      if (content.toLowerCase().includes('exam') || content.toLowerCase().includes('thi')) {
        return `Bạn có thể luyện đề và thi thử tại [Khảo thí LC Edu](${LC_EDU_OFFICIAL_DOMAIN}/exam) nha, có chấm điểm và xem barem chi tiết luôn đó! 📝`;
      }
      if (content.toLowerCase().includes('learn') || content.toLowerCase().includes('bài học')) {
        return `Kho bài giảng và tài liệu học tập đều có tại [Studio Bài học](${LC_EDU_OFFICIAL_DOMAIN}/learn) nhé! 📚`;
      }
      if (content.toLowerCase().includes('timetable') || content.toLowerCase().includes('thời khóa biểu')) {
        return `Bạn vào [Thời khóa biểu AI](${LC_EDU_OFFICIAL_DOMAIN}/timetable) tải ảnh hoặc file TKB lên là AI tự động sắp lịch giúp bạn ngay nhé! ⏰`;
      }
      return `LC Edu có đầy đủ từ bài giảng, luyện thi trắc nghiệm đến thời khóa biểu AI luôn đó. Bạn đang cần tìm tính năng nào để mình chỉ cho nè! ✨`;

    case 'security_policy':
      return `Về tài khoản và bảo mật, bạn cứ yên tâm là LCID và dữ liệu cá nhân trên LC Edu được bảo vệ an toàn nhé. Bạn có thể kiểm tra tại [Cài đặt LC Edu](${LC_EDU_OFFICIAL_DOMAIN}/settings) nha! 🛡️`;

    case 'casual_chat':
    default:
      if (content.length > 5) {
        return `Nghe thú vị ghê ${authorTag}! Bạn chia sẻ thêm với mọi người nhé! 😄✨`;
      }
      return `Chào ${authorTag} nha! Hôm nay việc học tập thế nào rồi, có bài nào khó hay chuyện gì vui cứ chia sẻ nhé! 🎉`;
  }
}

/**
 * Bộ điều phối trung tâm LCAI (Orchestrator)
 */
export async function executeLCAIQuery(params: LCAIContextParams): Promise<string> {
  // Làm sạch thẻ HTML khỏi chuỗi văn bản nếu nội dung là rich text từ LCRichEditor
  const stripHtml = (html: string) =>
    html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

  const rawTargetText = params.commentContent || params.postContent;
  const cleanTargetText = stripHtml(rawTargetText);

  // Trích xuất câu lệnh cụ thể sau tag @LCAI nếu có
  const tagMatch = cleanTargetText.match(/[@＠]LCAI\s+([\s\S]+?)(?=\s*[@＠]|$)/i);
  const extractedPrompt = tagMatch ? tagMatch[1].trim() : cleanTargetText;

  // 1. Phân tích ngữ cảnh & phân loại ý định (Ưu tiên phân loại dựa trên lệnh cụ thể của comment/post vừa tag @LCAI)
  const intentTargetText = extractedPrompt && extractedPrompt.length > 0 ? extractedPrompt : cleanTargetText;
  const intent = classifyLCAIIntent(intentTargetText);
  const systemPrompt = buildLCAISystemPrompt(intent);

  // 2. Chuẩn bị ngữ cảnh đa phương tiện & bình luận trước đó
  const mediaContext = (params.mediaList || [])
    .map(
      (m, idx) =>
        `[Tệp đính kèm ${idx + 1}: Loại=${m.type}, Link=${m.url}${m.caption ? `, Chú thích=${m.caption}` : ''}]`
    )
    .join('\n');

  const historyContext = (params.previousComments || [])
    .slice(-5)
    .map((c) => `@${c.authorLcid} (${c.isAI ? 'LCAI' : 'Thành viên'}): ${c.content}`)
    .join('\n');

  const cleanPostContent = stripHtml(params.postContent);
  const cleanCommentContent = params.commentContent ? stripHtml(params.commentContent) : '';

  const userPrompt = `
[BỐI CẢNH BÀI ĐĂNG STATUS LC]:
- Tác giả bài viết: @${params.authorLcid} ${params.authorName ? `(${params.authorName})` : ''}
- Nội dung bài viết: "${cleanPostContent}"
${mediaContext ? `- Danh sách tư liệu đính kèm:\n${mediaContext}\n` : ''}
${historyContext ? `[LỊCH SỬ THẢO LUẬN GẦN NHẤT]:\n${historyContext}\n` : ''}
${
  cleanCommentContent
    ? `[BÌNH LUẬN VỪA TAG @LCAI CỦA NGƯỜI DÙNG]:\n"${cleanCommentContent}"\n`
    : ''
}
[NỘI DUNG CẦN GIẢI ĐÁP]:
"${extractedPrompt}"

YÊU CẦU BẮT BUỘC ĐỐI VỚI CÂU TRẢ LỜI CỦA BẠN:
1. GIAO TIẾP TỰ NHIÊN: Trả lời tự nhiên, thân thiện như một người dùng/người bạn bình thường trên mạng xã hội Status LC. Tuyệt đối không nói giọng robot, máy móc hay văn phong tiếp thị, quảng bá.
2. ĐÚNG TRỌNG TÂM: Tập trung phản hồi trực tiếp điều người dùng đang nói hoặc hỏi trong [NỘI DUNG CẦN GIẢI ĐÁP] và gắn kết với bối cảnh bài viết. Ngắn gọn từ 1-3 câu. Dùng LaTeX chuẩn $...$ cho công thức toán/lý nếu có.
3. QUY TẮC LIÊN KẾT:
   - TUYỆT ĐỐI KHÔNG tự tiện chèn link các trang LC Edu nếu người dùng không hỏi xin link hoặc nội dung không cần link.
   - CHỈ chèn link khi người dùng hỏi link hoặc nội dung có nhắc tới nhu cầu truy cập.
   - Khi có chèn link, BẮT BUỘC chỉ dùng đúng 1 cú pháp Markdown có tên: [Tên trang](URL) (Ví dụ: [Studio Bài học](${LC_EDU_OFFICIAL_DOMAIN}/learn)).
   - TUYỆT ĐỐI KHÔNG chèn thêm link thô, URL thừa hoặc lặp lại link đằng sau liên kết có tên (CẤM: [Tên](URL) (URL)).
`.trim();

  // 3. Tiến hành gọi AI đa tầng (Multi-tier Engine Orchestration)

  // Tầng 1: Thử Local AI Server (nếu người dùng cấu hình hoặc có server nội bộ)
  const localResult = await callLocalAI(userPrompt, systemPrompt);
  if (localResult) return cleanLCAIReply(localResult);

  // Tầng 2: Thử hệ thống LCAI Core nội bộ
  try {
    const combinedPrompt = `${systemPrompt}\n\n${userPrompt}`;
    const res = await executeLCAIApiCall({
      contents: [{ role: 'user', parts: [{ text: combinedPrompt }] }],
    });
    if (res && typeof res === 'string' && res.trim()) {
      return cleanLCAIReply(res.trim());
    }
  } catch (_) {}

  // Tầng 3: Gọi trực tiếp Google Generative Language API
  const apiKey = await resolveGeminiApiKey();
  if (apiKey) {
    const directRes = await callGeminiDirectly(systemPrompt, userPrompt, apiKey);
    if (directRes) return cleanLCAIReply(directRes);
  }

  // Tầng 4: Bộ tạo phản hồi dự phòng ngữ cảnh thông minh (KHÔNG BAO GIỜ DÙNG CÂU MẪU CỐ ĐỊNH)
  return generateContextualSmartFallback(params, intent);
}

/**
 * Làm sạch câu trả lời: Cắt bỏ các câu chào hỏi thừa nếu AI lỡ sinh ra
 * và loại bỏ triệt để tình trạng link thừa lặp lại sau liên kết có tên.
 */
function cleanLCAIReply(raw: string): string {
  let cleaned = raw.trim();
  // Loại bỏ các mở đầu kiểu robot chào hỏi
  cleaned = cleaned.replace(/^(xin chào|chào bạn|chào em|chào các bạn)[,!.]?\s*/i, '');
  cleaned = cleaned.replace(/^(tôi là lcai|mình là lcai|lcai rất vui)[,!.]?\s*/i, '');

  // 1. Loại bỏ URL thừa bị kẹp phía sau liên kết có tên: [Tên](URL) (URL) hoặc [Tên](URL) URL -> [Tên](URL)
  cleaned = cleaned.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)\s*(?:\(\s*(https?:\/\/[^\s)]+|\/[^\s)]*)\s*\)|((?:https?:\/\/|\/)[^\s<>"'()]+))/gi,
    (match, title, url1, url2, url3) => {
      const trailingUrl = (url2 || url3 || '').trim().replace(/\/+$/, '');
      const mainUrl = (url1 || '').trim().replace(/\/+$/, '');
      if (trailingUrl && (trailingUrl === mainUrl || trailingUrl.endsWith(mainUrl) || mainUrl.endsWith(trailingUrl))) {
        return `[${title}](${url1})`;
      }
      return match;
    }
  );

  // 2. Chuẩn hóa đường dẫn tương đối cộc lốc nếu có thành link Markdown có tên chuẩn duy nhất (KHÔNG lặp lại link phía sau)
  cleaned = cleaned.replace(
    /(^|[\s(])(?:\/learn\b)(?![\w-])/gi,
    `$1[Studio Bài học](${LC_EDU_OFFICIAL_DOMAIN}/learn)`
  );
  cleaned = cleaned.replace(
    /(^|[\s(])(?:\/exam\b)(?![\w-])/gi,
    `$1[Khảo thí LC Edu](${LC_EDU_OFFICIAL_DOMAIN}/exam)`
  );
  cleaned = cleaned.replace(
    /(^|[\s(])(?:\/status\b)(?![\w-])/gi,
    `$1[Status LC](${LC_EDU_OFFICIAL_DOMAIN}/status)`
  );
  cleaned = cleaned.replace(
    /(^|[\s(])(?:\/timetable\b)(?![\w-])/gi,
    `$1[Thời khóa biểu AI](${LC_EDU_OFFICIAL_DOMAIN}/timetable)`
  );
  cleaned = cleaned.replace(
    /(^|[\s(])(?:\/settings\b)(?![\w-])/gi,
    `$1[Cài đặt LC Edu](${LC_EDU_OFFICIAL_DOMAIN}/settings)`
  );
  cleaned = cleaned.replace(
    /(^|[\s(])(?:\/physics-lab\b)(?![\w-])/gi,
    `$1[Phòng thí nghiệm Vật lý Ảo](${LC_EDU_OFFICIAL_DOMAIN}/physics-lab)`
  );

  // Dọn dẹp lại lần nữa để đảm bảo không còn dạng [Tên](URL) (URL)
  cleaned = cleaned.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)\s*(?:\(\s*(https?:\/\/[^\s)]+|\/[^\s)]*)\s*\)|((?:https?:\/\/|\/)[^\s<>"'()]+))/gi,
    (match, title, url1, url2, url3) => {
      const trailingUrl = (url2 || url3 || '').trim().replace(/\/+$/, '');
      const mainUrl = (url1 || '').trim().replace(/\/+$/, '');
      if (trailingUrl && (trailingUrl === mainUrl || trailingUrl.endsWith(mainUrl) || mainUrl.endsWith(trailingUrl))) {
        return `[${title}](${url1})`;
      }
      return match;
    }
  );

  return cleaned.trim();
}
