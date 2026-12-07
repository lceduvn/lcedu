import React from 'react';
import { Sparkles, ArrowRight, Calendar, Tag, FileEdit } from 'lucide-react';
import { buildBetaUrl } from './betaRouting';

export interface BetaDirectoryEntry {
  id: string;
  name: string;
  description: string;
  originalPath: string;
  version: string;
  addedDate: string;
  badge?: string;
}

export const BETA_PAGES_REGISTRY: BetaDirectoryEntry[] = [
  {
    id: 'teacher-exam-builder',
    name: 'Trình soạn đề thi (Giáo viên)',
    description:
      'Giao diện studio 3 vùng mới: thanh điều hướng câu hỏi bên trái, khung soạn thảo tập trung và xem trước trực tiếp.',
    originalPath: '/teacher/exam',
    version: 'ver:1.12.4.1912',
    addedDate: '04/12/2026',
    badge: 'Mới',
  },
  {
    id: 'admin-exam-builder',
    name: 'Trình soạn đề thi (Quản trị)',
    description:
      'Phiên bản Beta cho cổng quản trị khảo thí, giữ nguyên toàn bộ dữ liệu và công cụ AI.',
    originalPath: '/admin/exam',
    version: 'ver:1.12.4.1912',
    addedDate: '04/12/2026',
  },
];

export const BetaHubPage: React.FC = () => {
  return (
    <div className="min-h-[calc(100vh-54px)] bg-slate-50 py-10 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-xs">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold uppercase tracking-wide mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            <span>LC Edu Beta Hub</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900">
            Danh mục trang thử nghiệm (/beta)
          </h1>
          <p className="text-sm text-slate-600 mt-1.5">
            Trải nghiệm sớm các giao diện mới song song với phiên bản hiện tại mà không ảnh hưởng dữ liệu.
          </p>
        </div>

        {/* Directory Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {BETA_PAGES_REGISTRY.map((entry) => {
            const href = buildBetaUrl(entry.originalPath);
            return (
              <a
                key={entry.id}
                href={href}
                className="group bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:border-indigo-300 hover:shadow-md transition-all flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2">
                      <span className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
                        <FileEdit className="w-4 h-4" />
                      </span>
                      <h2 className="text-base font-bold text-slate-900 group-hover:text-indigo-700 transition-colors">
                        {entry.name}
                      </h2>
                    </div>
                    {entry.badge && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-600 text-white">
                        {entry.badge}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    {entry.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                      <Tag className="w-3.5 h-3.5 text-slate-400" />
                      {entry.version}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      {entry.addedDate}
                    </span>
                  </div>

                  <span className="inline-flex items-center gap-1 font-semibold text-indigo-600 group-hover:translate-x-0.5 transition-transform">
                    <span>Mở trang</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </a>
            );
          })}
        </div>
      </div>
    </div>
  );
};
