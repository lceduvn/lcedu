/**
 * OpenSourceCreditsApp.tsx — Trang Thông Tin Mã Nguồn Mở & Giấy Phép (Open Source Attributions)
 * Ghi nhận đầy đủ các thư viện, công cụ mã nguồn mở được sử dụng trực tiếp trong LC Edu
 * kèm liên kết nguồn và giấy phép tương ứng.
 */
import React, { useState } from 'react';
import { ExternalLink, Scale, Code2, Search } from 'lucide-react';

interface AttributionItem {
  name: string;
  feature: string;
  sourceUrl: string;
  license: string;
  licenseUrl: string;
}

const ATTRIBUTIONS: AttributionItem[] = [
  {
    name: 'React & React DOM',
    feature: 'Kiến trúc giao diện SPA và thành phần tương tác',
    sourceUrl: 'https://github.com/facebook/react',
    license: 'MIT',
    licenseUrl: 'https://opensource.org/licenses/MIT',
  },
  {
    name: 'TipTap (ProseMirror)',
    feature: 'Công cụ Nhập liệu LC (LCRichEditor) — soạn thảo văn bản, định dạng, liên kết, ảnh',
    sourceUrl: 'https://github.com/ueberdosis/tiptap',
    license: 'MIT',
    licenseUrl: 'https://opensource.org/licenses/MIT',
  },
  {
    name: 'KaTeX',
    feature: 'Hiển thị công thức Toán học LaTeX realtime trong Nhập liệu LC, Bài học và Khảo thí',
    sourceUrl: 'https://github.com/KaTeX/KaTeX',
    license: 'MIT',
    licenseUrl: 'https://opensource.org/licenses/MIT',
  },
  {
    name: 'Three.js',
    feature: 'Phòng Thí nghiệm Vật lý 3D (Con lắc lò xo, Con lắc đơn, Sóng cơ)',
    sourceUrl: 'https://github.com/mrdoob/three.js',
    license: 'MIT',
    licenseUrl: 'https://opensource.org/licenses/MIT',
  },
  {
    name: 'PDF.js (pdfjs-dist)',
    feature: 'Trình đọc và hiển thị tài liệu PDF trực tiếp trên trình duyệt',
    sourceUrl: 'https://github.com/mozilla/pdf.js',
    license: 'Apache-2.0',
    licenseUrl: 'https://www.apache.org/licenses/LICENSE-2.0',
  },
  {
    name: 'docx-preview & Mammoth',
    feature: 'Xem trước và chuyển đổi tài liệu Word (.docx) trong Bài học & Khảo thí',
    sourceUrl: 'https://github.com/VolodymyrBaydalka/docxjs',
    license: 'Apache-2.0',
    licenseUrl: 'https://www.apache.org/licenses/LICENSE-2.0',
  },
  {
    name: 'pptx-browser',
    feature: 'Trình chiếu tệp PowerPoint (.pptx) trực tiếp trên trình duyệt',
    sourceUrl: 'https://github.com/nicolo-ribaudo/pptx-browser',
    license: 'MIT',
    licenseUrl: 'https://opensource.org/licenses/MIT',
  },
  {
    name: 'SheetJS (xlsx)',
    feature: 'Đọc và xuất dữ liệu bảng tính Excel (.xlsx)',
    sourceUrl: 'https://github.com/SheetJS/sheetjs',
    license: 'Apache-2.0',
    licenseUrl: 'https://www.apache.org/licenses/LICENSE-2.0',
  },
  {
    name: 'Tailwind CSS',
    feature: 'Hệ thống tiện ích tạo kiểu giao diện',
    sourceUrl: 'https://github.com/tailwindlabs/tailwindcss',
    license: 'MIT',
    licenseUrl: 'https://opensource.org/licenses/MIT',
  },
  {
    name: 'Motion (Framer Motion)',
    feature: 'Hiệu ứng chuyển động và tương tác mượt mà trên giao diện',
    sourceUrl: 'https://github.com/motiondivision/motion',
    license: 'MIT',
    licenseUrl: 'https://opensource.org/licenses/MIT',
  },
  {
    name: 'Lucide React / Heroicons / Radix Icons',
    feature: 'Bộ biểu tượng giao diện hệ thống',
    sourceUrl: 'https://github.com/lucide-icons/lucide',
    license: 'ISC / MIT',
    licenseUrl: 'https://opensource.org/licenses/ISC',
  },
  {
    name: 'Headless UI',
    feature: 'Thành phần điều khiển giao diện có khả năng tiếp cận (a11y)',
    sourceUrl: 'https://github.com/tailwindlabs/headlessui',
    license: 'MIT',
    licenseUrl: 'https://opensource.org/licenses/MIT',
  },
  {
    name: 'qrcode',
    feature: 'Tạo mã QR cho đề thi, bài học và chia sẻ nhanh',
    sourceUrl: 'https://github.com/soldair/node-qrcode',
    license: 'MIT',
    licenseUrl: 'https://opensource.org/licenses/MIT',
  },
  {
    name: 'bcryptjs',
    feature: 'Mã hóa mật khẩu an toàn',
    sourceUrl: 'https://github.com/dcodeIO/bcrypt.js',
    license: 'MIT',
    licenseUrl: 'https://opensource.org/licenses/MIT',
  },
];

export const OpenSourceCreditsApp: React.FC = () => {
  const [query, setQuery] = useState('');

  const filtered = ATTRIBUTIONS.filter(
    (item) =>
      item.name.toLowerCase().includes(query.toLowerCase()) ||
      item.feature.toLowerCase().includes(query.toLowerCase()) ||
      item.license.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="min-h-full bg-slate-50/70 py-8 px-4 sm:px-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center shrink-0">
                <Code2 className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                  Thông Tin Mã Nguồn Mở & Giấy Phép
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                  Danh sách các thư viện và công cụ mã nguồn mở được sử dụng trong hệ thống LC Edu.
                </p>
              </div>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm thư viện, tính năng..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-400 focus:bg-white transition-all"
              />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200/90 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5">Thư viện / Công cụ</th>
                  <th className="py-3.5 px-5">Tính năng áp dụng</th>
                  <th className="py-3.5 px-5">Giấy phép</th>
                  <th className="py-3.5 px-5 text-right">Mã nguồn</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((item) => (
                  <tr key={item.name} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-5 font-bold text-slate-900 whitespace-nowrap">
                      {item.name}
                    </td>
                    <td className="py-3.5 px-5 text-slate-600 text-xs sm:text-sm">
                      {item.feature}
                    </td>
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <a
                        href={item.licenseUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors"
                      >
                        <Scale className="w-3 h-3" />
                        <span>{item.license}</span>
                      </a>
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <a
                        href={item.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800 hover:underline"
                      >
                        <span>Xem nguồn</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OpenSourceCreditsApp;
