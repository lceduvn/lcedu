import React, { useState } from 'react';
import {
  BookOpen,
  X,
  Code,
  Sparkles,
  Layers,
  HelpCircle,
  Copy,
  Check,
  FileText,
  ShieldCheck,
  Calculator,
  Terminal,
} from 'lucide-react';
import { copyTextToClipboard } from '../../services/aiService';

interface EduGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  onToast?: (msg: string, isError?: boolean) => void;
}

export const EduGuideModal: React.FC<EduGuideModalProps> = ({
  isOpen,
  onClose,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'markdown' | 'types' | 'matrix' | 'ai'>(
    'overview'
  );
  const [copiedCodeKey, setCopiedCodeKey] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleCopy = async (key: string, code: string) => {
    const ok = await copyTextToClipboard(code);
    if (ok) {
      setCopiedCodeKey(key);
      setTimeout(() => setCopiedCodeKey(null), 2000);
      onToast?.('Đã sao chép đoạn mã mẫu vào bộ nhớ tạm.');
    }
  };

  const sampleJsonMultiple = `{
  "type": "multiple",
  "question": "Cho hàm số $f(x) = x^3 - 3x + 2$. Giá trị cực tiểu của hàm số là:",
  "options": [
    "$-2$",
    "$0$",
    "$2$",
    "$4$"
  ],
  "correct": 1,
  "points": 0.25,
  "level": "nb",
  "explanation": "Ta có $f'(x) = 3x^2 - 3 = 0 \\\\Leftrightarrow x = \\\\pm 1$. Tại $x = 1$, $f(1) = 0$ là điểm cực tiểu."
}`;

  const sampleJsonTrueFalse = `{
  "type": "truefalse",
  "question": "Cho hình chóp $S.ABCD$ có đáy $ABCD$ là hình vuông cạnh $a$, $SA \\\\perp (ABCD)$.",
  "options": [
    "Đường thẳng $BC$ vuông góc với mặt phẳng $(SAB)$.",
    "Góc giữa đường thẳng $SC$ và $(ABCD)$ là $\\\\widehat{SCA}$.",
    "Tam giác $SCD$ là tam giác vuông tại $D$.",
    "Khoảng cách từ $A$ đến $(SCD)$ bằng $a\\\\sqrt{2}$."
  ],
  "correctAnswers": [true, true, true, false],
  "points": 1.0,
  "level": "th",
  "explanation": "Mệnh đề a, b, c đúng theo tính chất hình học không gian. Mệnh đề d sai vì khoảng cách là $a/\\\\sqrt{2}$."
}`;

  const sampleJsonShort = `{
  "type": "short",
  "question": "Tính diện tích hình phẳng giới hạn bởi đồ thị $y = x^2$ và đường thẳng $y = 2x$. (Làm tròn đến 2 chữ số thập phân)",
  "correct": "1.33",
  "points": 0.5,
  "level": "vd",
  "explanation": "Phương trình hoành độ giao điểm $x^2 - 2x = 0 \\\\Leftrightarrow x = 0$ hoặc $x = 2$. $S = \\\\int_0^2 |x^2 - 2x| dx = 4/3 \\\\approx 1.33$."
}`;

  const sampleJsonEssay = `{
  "type": "essay",
  "question": "Trình bày các giải pháp nhằm thích ứng với biến đổi khí hậu ở vùng Đồng bằng sông Cửu Long.",
  "correct": "Học sinh nêu được 3 nhóm giải pháp: Công trình, phi công trình và chuyển đổi cơ cấu cây trồng.",
  "points": 2.0,
  "level": "vdc",
  "rubric": [
    { "step": 1, "description": "Nêu được giải pháp công trình (kè chống sạt lở, cống ngăn mặn)", "points": 0.75 },
    { "step": 2, "description": "Nêu giải pháp sinh học & cơ cấu mùa vụ (lúa-tôm, cây chịu mặn)", "points": 0.75 },
    { "step": 3, "description": "Ý thức cộng đồng và công nghệ cảnh báo sớm", "points": 0.5 }
  ]
}`;

  return (
    <div className="fixed inset-0 z-[10000] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-4xl w-full shadow-2xl border border-slate-100 max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95">
        {/* Header */}
        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900">
                Sổ tay Hướng dẫn Khảo thí LC Edu
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                Cú pháp Markdown, KaTeX, cấu trúc JSON 10 dạng câu hỏi và quy chuẩn ma trận GDPT 2018
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-slate-200/60 rounded-xl text-slate-400 hover:text-slate-600 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab navigation */}
        <div className="flex items-center gap-1 px-6 border-b border-slate-100 overflow-x-auto bg-white text-xs font-bold text-slate-600">
          {[
            { id: 'overview', label: '1. Quy trình khảo thí', icon: Sparkles },
            { id: 'markdown', label: '2. Markdown & KaTeX', icon: FileText },
            { id: 'types', label: '3. 10 Dạng câu hỏi JSON', icon: Code },
            { id: 'matrix', label: '4. Ma trận & Thuộc tính', icon: Layers },
            { id: 'ai', label: '5. AI Prompt & Thẩm định', icon: ShieldCheck },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`py-3 px-3.5 flex items-center gap-1.5 border-b-2 transition-all cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 text-slate-700 text-xs leading-relaxed">
          {activeTab === 'overview' && (
            <div className="space-y-4">
              <div className="p-4 bg-blue-50/70 border border-blue-200 rounded-2xl">
                <h4 className="font-extrabold text-blue-900 text-sm mb-1">
                  Luồng Làm Đề Chuẩn Khảo Thí LC Edu
                </h4>
                <p className="text-slate-600">
                  Hệ thống LC Edu vận hành theo tiêu chuẩn khảo thí hiện đại, bảo đảm tính công khai,
                  minh bạch và khách quan tuyệt đối cho từng bài thi.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
                  <div className="w-7 h-7 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center font-black">
                    1
                  </div>
                  <h5 className="font-extrabold text-slate-900">Soạn thảo đa dạng</h5>
                  <p className="text-slate-600">
                    Hỗ trợ giao diện Trực quan (Form) hoặc Trình viết mã JSON siêu tốc. Có thể tự tạo,
                    nạp từ ngân hàng câu hỏi, bóc tách Word hoặc nhờ AI Gemini tạo đề bám sát tài liệu.
                  </p>
                </div>

                <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
                  <div className="w-7 h-7 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-black">
                    2
                  </div>
                  <h5 className="font-extrabold text-slate-900">Bắt buộc thẩm định AI</h5>
                  <p className="text-slate-600">
                    Trước khi đăng tải công khai lên Firestore, đề thi bắt buộc phải qua Hội đồng Thẩm định
                    AI để kiểm tra tính đúng đắn khoa học, chuẩn công thức và barem điểm (đạt ≥ 80/100).
                  </p>
                </div>

                <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
                  <div className="w-7 h-7 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-black">
                    3
                  </div>
                  <h5 className="font-extrabold text-slate-900">Minh bạch & Chống gian lận</h5>
                  <p className="text-slate-600">
                    Kết quả thẩm định được ký số băm xác thực, công khai với học sinh ở trang bắt đầu thi.
                    Tích hợp giám sát chống tab-switch và khóa làm bài nghiêm ngặt.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'markdown' && (
            <div className="space-y-4">
              <div className="p-4 bg-purple-50/70 border border-purple-200 rounded-2xl">
                <h4 className="font-extrabold text-purple-900 text-sm mb-1">
                  Quy chuẩn Định Dạng Văn Bản Markdown &amp; KaTeX (Soạn Thảo Trực Tiếp Click-to-Edit)
                </h4>
                <p className="text-slate-600">
                  Hệ thống LC Edu tải và hiển thị trực tiếp công thức toán học và kiểu chữ Markdown trên giao diện. Bấm vào bất kỳ đâu để chuyển thành ký tự thô chỉnh sửa tức thì, khi viết xong cú pháp chỉ cần bấm ra ngoài để tự động khóa và render.
                </p>
              </div>

              {/* Hướng dẫn tính năng Click-to-edit mới */}
              <div className="p-3.5 bg-blue-50/80 border border-blue-200 rounded-2xl space-y-1.5">
                <h5 className="font-extrabold text-blue-900 text-xs flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
                  <span>Cơ chế Soạn thảo Trực tiếp (Click-to-Edit &amp; Live Render):</span>
                </h5>
                <p className="text-slate-700 leading-relaxed text-[11px]">
                  • <b>Tải trực tiếp:</b> Khi trang mở ra, toàn bộ đề bài, phương án trắc nghiệm A-B-C-D, khẳng định đúng/sai và lời giải chi tiết đều được load trực tiếp ở dạng công thức LaTeX và Markdown sắc nét.<br />
                  • <b>Sửa ký tự 1-chạm:</b> Bấm chuột trực tiếp vào đúng vị trí công thức hay câu hỏi để chuyển sang ô nhập ký tự thô.<br />
                  • <b>Xem trước tức thì (Live Preview):</b> Trong quá trình gõ, hộp preview thời gian thực sẽ hiển thị ngay công thức chuẩn xác.<br />
                  • <b>Tự động render khi xong:</b> Bấm ra ngoài (Blur) hoặc bấm nút "Xong" (hoặc phím Enter đối với phương án ngắn), hệ thống sẽ lập tức biên dịch lại thành LaTeX &amp; Markdown.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-3">
                  <h5 className="font-black text-slate-900 uppercase tracking-wider text-[11px]">
                    1. Cú pháp Markdown hỗ trợ
                  </h5>
                  <table className="w-full text-left border border-slate-200 rounded-xl overflow-hidden">
                    <thead className="bg-slate-100 text-slate-700 font-bold">
                      <tr>
                        <th className="p-2 border-b border-slate-200">Cú pháp gõ</th>
                        <th className="p-2 border-b border-slate-200">Hiển thị</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-[11px]">
                      <tr>
                        <td className="p-2 font-mono">**chữ in đậm**</td>
                        <td className="p-2 font-bold">chữ in đậm</td>
                      </tr>
                      <tr>
                        <td className="p-2 font-mono">*chữ in nghiêng*</td>
                        <td className="p-2 italic">chữ in nghiêng</td>
                      </tr>
                      <tr>
                        <td className="p-2 font-mono">__chữ gạch chân__</td>
                        <td className="p-2 underline">chữ gạch chân</td>
                      </tr>
                      <tr>
                        <td className="p-2 font-mono">~~gạch ngang~~</td>
                        <td className="p-2 line-through">gạch ngang</td>
                      </tr>
                      <tr>
                        <td className="p-2 font-mono">`code inline`</td>
                        <td className="p-2"><code className="bg-slate-100 px-1 py-0.5 rounded font-mono">code inline</code></td>
                      </tr>
                      <tr>
                        <td className="p-2 font-mono">- Mục 1\n- Mục 2</td>
                        <td className="p-2">• Mục 1, • Mục 2</td>
                      </tr>
                      <tr>
                        <td className="p-2 font-mono">&gt; Trích dẫn nội dung</td>
                        <td className="p-2 border-l-2 border-blue-500 pl-1.5 italic text-slate-600">Trích dẫn nội dung</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="space-y-3">
                  <h5 className="font-black text-slate-900 uppercase tracking-wider text-[11px]">
                    2. Cú pháp Toán học &amp; Khoa học (KaTeX)
                  </h5>
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-[11px]">
                    <div>
                      <span className="font-bold text-slate-800">Toán trong dòng (Inline Math):</span>
                      <p className="text-slate-500 mt-0.5">Bao bọc bởi dấu đô la đơn: <code>$ công thức $</code></p>
                      <p className="font-mono bg-white p-1.5 rounded border border-slate-200 text-blue-700 mt-1">
                        $f(x) = \\frac&#123;-b \\pm \\sqrt&#123;b^2 - 4ac&#125;&#125;&#123;2a&#125;$
                      </p>
                    </div>
                    <div>
                      <span className="font-bold text-slate-800">Toán dòng riêng (Block Math):</span>
                      <p className="text-slate-500 mt-0.5">Bao bọc bởi hai dấu đô la: <code>$$ công thức $$</code></p>
                      <p className="font-mono bg-white p-1.5 rounded border border-slate-200 text-blue-700 mt-1">
                        $$\\lim_&#123;x \\to 0&#125; \\frac&#123;\\sin x&#125;&#123;x&#125; = 1$$
                      </p>
                    </div>
                    <div className="p-2.5 bg-amber-50 text-amber-900 border border-amber-200 rounded-lg">
                      <b>Lưu ý cực quan trọng:</b> TUYỆT ĐỐI không dùng dấu ngoặc kép <code>"</code> bên trong nội dung câu hỏi hoặc lời giải khi soạn mã JSON. Hãy dùng nháy đơn <code>'...'</code> hoặc ngoặc góc <code>«...»</code> để tránh làm vỡ chuỗi JSON.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'types' && (
            <div className="space-y-4">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-between">
                <div>
                  <h4 className="font-extrabold text-slate-900">
                    Cấu trúc 10 Dạng Câu Hỏi Khảo Thí (JSON Schema)
                  </h4>
                  <p className="text-slate-500 text-[11px]">
                    Được tối ưu cho Engine LC Edu, tương thích 100% với cả 2 chế độ Form và Mã JSON.
                  </p>
                </div>
              </div>

              {/* Sample Cards */}
              <div className="space-y-3">
                {/* Type 1: multiple */}
                <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-slate-900">
                      1. multiple (Trắc nghiệm 4 lựa chọn)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy('multiple', sampleJsonMultiple)}
                      className="flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:text-blue-800 cursor-pointer"
                    >
                      {copiedCodeKey === 'multiple' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedCodeKey === 'multiple' ? 'Đã chép' : 'Sao chép JSON'}</span>
                    </button>
                  </div>
                  <pre className="p-3 bg-slate-900 text-slate-200 rounded-xl font-mono text-[11px] overflow-x-auto">
                    {sampleJsonMultiple}
                  </pre>
                </div>

                {/* Type 2: truefalse */}
                <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-slate-900">
                      2. truefalse (Đúng/Sai 4 ý a, b, c, d)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy('truefalse', sampleJsonTrueFalse)}
                      className="flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:text-blue-800 cursor-pointer"
                    >
                      {copiedCodeKey === 'truefalse' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedCodeKey === 'truefalse' ? 'Đã chép' : 'Sao chép JSON'}</span>
                    </button>
                  </div>
                  <pre className="p-3 bg-slate-900 text-slate-200 rounded-xl font-mono text-[11px] overflow-x-auto">
                    {sampleJsonTrueFalse}
                  </pre>
                </div>

                {/* Type 3: short */}
                <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-slate-900">
                      3. short (Điền số thập phân / nguyên ngắn)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy('short', sampleJsonShort)}
                      className="flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:text-blue-800 cursor-pointer"
                    >
                      {copiedCodeKey === 'short' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedCodeKey === 'short' ? 'Đã chép' : 'Sao chép JSON'}</span>
                    </button>
                  </div>
                  <pre className="p-3 bg-slate-900 text-slate-200 rounded-xl font-mono text-[11px] overflow-x-auto">
                    {sampleJsonShort}
                  </pre>
                </div>

                {/* Type 4: essay */}
                <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-slate-900">
                      4. essay (Tự luận kèm Barem Rubric)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy('essay', sampleJsonEssay)}
                      className="flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:text-blue-800 cursor-pointer"
                    >
                      {copiedCodeKey === 'essay' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedCodeKey === 'essay' ? 'Đã chép' : 'Sao chép JSON'}</span>
                    </button>
                  </div>
                  <pre className="p-3 bg-slate-900 text-slate-200 rounded-xl font-mono text-[11px] overflow-x-auto">
                    {sampleJsonEssay}
                  </pre>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'matrix' && (
            <div className="space-y-4">
              <div className="p-4 bg-blue-50/70 border border-blue-200 rounded-2xl">
                <h4 className="font-extrabold text-blue-900 text-sm mb-1">
                  Quy Tắc Ma Trận Đề Thi vs Chế Độ Đầy Đủ Câu
                </h4>
                <p className="text-slate-600">
                  Phân biệt rõ ràng giữa làm đề thi thử chuẩn kỳ thi và làm đề ôn tập đề cương.
                </p>
              </div>

              <div className="space-y-3">
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
                  <h5 className="font-extrabold text-slate-900 text-xs flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-blue-600" />
                    <span>Loại đề Ma Trận (Chế độ Kiểm tra thi thử):</span>
                  </h5>
                  <p className="text-slate-600 pl-3.5">
                    Hệ thống sẽ bốc ngẫu nhiên đúng số câu được cấu hình trong <code>structure.counts</code> (ví dụ: 12 trắc nghiệm + 4 đúng sai + 6 điền số trong tổng kho 50 câu). Thuật toán ưu tiên cân đối đủ 4 mức độ nhận thức (Nhận biết, Thông hiểu, Vận dụng, Vận dụng cao).
                  </p>
                </div>

                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
                  <h5 className="font-extrabold text-slate-900 text-xs flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-600" />
                    <span>Loại đề Đầy Đủ Câu (Chế độ Ôn tập đề cương):</span>
                  </h5>
                  <p className="text-slate-600 pl-3.5">
                    Hệ thống cung cấp toàn bộ 100% câu hỏi có trong đề thi để học sinh luyện tập bao quát mọi dạng bài, không bị giới hạn bởi ma trận rút gọn.
                  </p>
                </div>

                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
                  <h5 className="font-extrabold text-slate-900 text-xs">
                    4 Thuộc tính điều khiển bài thi mới:
                  </h5>
                  <ul className="list-disc list-inside space-y-1 text-slate-600 pl-1">
                    <li><b>allowShuffle:</b> Cho phép đảo đề (xáo trộn thứ tự câu hỏi và phương án) để chống nhìn bài.</li>
                    <li><b>allowedSampling:</b> Giới hạn loại đề được phép làm ('matrix' chỉ cho làm ma trận, 'full' chỉ làm đủ câu, 'both' cho học sinh tự chọn).</li>
                    <li><b>allowedModes:</b> Giới hạn chế độ ('exam' chỉ cho làm kiểm tra có chấm điểm tính thời gian, 'practice' chỉ cho luyện tập, 'both' cho cả hai).</li>
                    <li><b>allowClassExam:</b> Cho phép giáo viên phân công đề thi này vào các lớp học (/class).</li>
                  </ul>
                </div>

                <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl space-y-2">
                  <h5 className="font-extrabold text-emerald-900 text-xs flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-600" />
                    <span>Bảo toàn 100% thuộc tính đề thi khi chuyển đổi phiên bản Engine:</span>
                  </h5>
                  <p className="text-slate-700 leading-relaxed text-[11px] pl-3.5">
                    Khi chuyển đổi phiên bản (từ Engine chuẩn cũ <code>e:0.0.0.0</code> sang Engine rút gọn mới <code>e:1.10.23.2329</code>) hoặc khi nạp JSON từ bên ngoài vào đề, hệ thống tự động bảo toàn nguyên vẹn tất cả thuộc tính của đề thi (kể cả những thuộc tính không xuất hiện trong mã JSON như: <b>Tên trường học</b>, <b>Người soạn đề</b>, <b>Năm học</b>, <b>Học kỳ</b>, <b>Ngữ liệu đọc hiểu</b>, <b>Ma trận điểm</b> và <b>Cấu hình giám sát chống gian lận</b>). Đề thi luôn giữ được tính nhất quán và đầy đủ thông tin hành chính.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'ai' && (
            <div className="space-y-4">
              <div className="p-4 bg-indigo-50/70 border border-indigo-200 rounded-2xl">
                <h4 className="font-extrabold text-indigo-900 text-sm mb-1">
                  Cơ Chế AI Bridge &amp; Bắt Buộc Thẩm Định Đề Thi
                </h4>
                <p className="text-slate-600">
                  Tận dụng sức mạnh của Google Gemini và NotebookLM để ra đề, thẩm định barem và khắc phục lỗi chỉ với 1 chạm.
                </p>
              </div>

              <div className="space-y-3">
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-1.5">
                  <h5 className="font-extrabold text-slate-900">1. Các chế độ sinh đề AI:</h5>
                  <p className="text-slate-600">
                    - <b>Tạo mới 100%:</b> AI tự sinh đề bám sát chuẩn GDPT 2018 theo môn và khối lớp. (Phần chi tiết chủ đề là tùy chọn, không bắt buộc).<br />
                    - <b>Dựa trên tài liệu:</b> Tải lên file giáo án, đề cương tóm tắt để AI đặt câu hỏi chính xác theo ngữ liệu.<br />
                    - <b>Số hóa đề thi có sẵn:</b> Chuyển đổi văn bản đề thi thô dạng Word sang chuẩn JSON LC Edu trong tích tắc.
                  </p>
                </div>

                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-1.5">
                  <h5 className="font-extrabold text-slate-900">2. Quy định thẩm định &amp; Trừng phạt lỗi kiến thức:</h5>
                  <p className="text-slate-600">
                    Mọi đề thi đều phải được thẩm định qua Hội đồng Thẩm định AI và đạt từ <b>80/100 điểm</b> trở lên mới đủ điều kiện xuất bản lên đám mây.
                    <br />
                    <b>Quy tắc trừng phạt nặng lỗi kiến thức:</b> Cơ cấu điểm gồm <b>70 điểm</b> về tính đúng đắn khoa học &amp; đáp án, chỉ <b>30 điểm</b> dành cho trình bày, chính tả và ký tự. Nếu câu hỏi sai kiến thức, khóa sai đáp án hoặc thiếu dữ kiện, hệ thống sẽ <b>trừng phạt rất nặng (trừ 40–60 điểm)</b> khiến đề tụt dưới 80 điểm và không thể vượt qua thẩm định.
                  </p>
                </div>

                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-1.5">
                  <h5 className="font-extrabold text-slate-900">3. Áp dụng gợi ý chỉnh sửa 1 chạm:</h5>
                  <p className="text-slate-600">
                    Khi AI phát hiện lỗi (ví dụ sai dấu đạo hàm, thiếu công thức KaTeX), giáo viên có thể nhấn nút <b>"Áp dụng sửa câu này"</b> hoặc <b>"Áp dụng tất cả gợi ý"</b> để hệ thống tự động cập nhật câu hỏi sửa đổi vào đề thi ngay lập tức.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 flex items-center justify-between bg-slate-50/50">
          <span className="text-[11px] text-slate-400 font-medium">
            Hệ thống Khảo thí LC Edu • Phiên bản e:1.10.23.2329
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition-all cursor-pointer"
          >
            Đã hiểu &amp; Đóng
          </button>
        </div>
      </div>
    </div>
  );
};