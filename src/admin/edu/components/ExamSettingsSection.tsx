import React from 'react';
import {
  Clock,
  Shuffle,
  ShieldAlert,
  Users,
  Eye,
  EyeOff,
  Globe,
  Lock,
  Save,
  Send,
  Camera,
  Mic,
  Maximize2,
  Sliders,
  BookOpen,
  School,
  Calendar,
  Layers,
  Sparkles,
} from 'lucide-react';
import type {
  AdminUser,
  EduCategoriesConfig,
  ExamProctoringConfig,
  ExamStructure,
} from '../types';

interface ExamSettingsSectionProps {
  pubTitle: string;
  setPubTitle: (val: string) => void;
  pubClass: string;
  setPubClass: (val: string) => void;
  pubSubject: string;
  setPubSubject: (val: string) => void;
  examType: string;
  setExamType: (val: string) => void;
  matrixDuration: number;
  setMatrixDuration: (val: number) => void;
  fullDuration: number;
  setFullDuration: (val: number) => void;
  metaSchool: string;
  setMetaSchool: (val: string) => void;
  metaYear: string;
  setMetaYear: (val: string) => void;
  pubDesc: string;
  setPubDesc: (val: string) => void;
  structure: ExamStructure;
  setStructure: React.Dispatch<React.SetStateAction<ExamStructure>>;
  accessType: 'all' | 'restricted';
  setAccessType: (val: 'all' | 'restricted') => void;
  allowedCodeIds: string[];
  setAllowedCodeIds: (val: string[]) => void;
  collaborators: string[];
  setCollaborators: (val: string[]) => void;
  collaboratorCodeIds: string[];
  setCollaboratorCodeIds: (val: string[]) => void;
  proctoring: ExamProctoringConfig;
  setProctoring: React.Dispatch<React.SetStateAction<ExamProctoringConfig>>;
  pubHidden: boolean;
  setPubHidden: (val: boolean) => void;
  pubHideLevel: 'standard' | 'strict';
  setPubHideLevel: (val: 'standard' | 'strict') => void;
  pubAllowTakeWhenHidden: boolean;
  setPubAllowTakeWhenHidden: (val: boolean) => void;
  allowGuestExam: boolean;
  setAllowGuestExam: (val: boolean) => void;
  categories: EduCategoriesConfig;
  onSaveDraft: () => void;
  onPublish: () => void;
  isPublishing: boolean;
  isDraft: boolean;
  hideExamTypeSelector?: boolean;
}

export const ExamSettingsSection: React.FC<ExamSettingsSectionProps> = ({
  pubTitle,
  setPubTitle,
  pubClass,
  setPubClass,
  pubSubject,
  setPubSubject,
  examType,
  setExamType,
  matrixDuration,
  setMatrixDuration,
  fullDuration,
  setFullDuration,
  metaSchool,
  setMetaSchool,
  metaYear,
  setMetaYear,
  pubDesc,
  setPubDesc,
  structure,
  setStructure,
  accessType,
  setAccessType,
  allowedCodeIds,
  setAllowedCodeIds,
  collaborators,
  setCollaborators,
  collaboratorCodeIds,
  setCollaboratorCodeIds,
  proctoring,
  setProctoring,
  pubHidden,
  setPubHidden,
  pubHideLevel,
  setPubHideLevel,
  pubAllowTakeWhenHidden,
  setPubAllowTakeWhenHidden,
  allowGuestExam,
  setAllowGuestExam,
  categories,
  onSaveDraft,
  onPublish,
  isPublishing,
  isDraft,
  hideExamTypeSelector = false,
}) => {
  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-in fade-in pb-12 font-sans">
      {/* 1. THỜI GIAN & LỊCH THI */}
      <div className="bg-white rounded-2xl p-5 md:p-6 border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
          <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900">1. Thời gian &amp; Lịch thi</h3>
            <p className="text-[11px] text-slate-500 font-medium">
              Quy định số phút làm bài theo ma trận và thời gian tối đa phòng thi mở.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Thời gian làm bài chuẩn (phút) *
            </label>
            <input
              type="number"
              min="5"
              max="240"
              value={matrixDuration}
              onChange={(e) => setMatrixDuration(Number(e.target.value) || 45)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white"
            />
            <p className="text-[10px] text-slate-400 mt-1 font-medium">Thường là 15, 45, 50, 90 phút.</p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Thời gian tối đa cả đề (phút)
            </label>
            <input
              type="number"
              min="5"
              max="360"
              value={fullDuration}
              onChange={(e) => setFullDuration(Number(e.target.value) || 90)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white"
            />
            <p className="text-[10px] text-slate-400 mt-1 font-medium">Khi làm toàn bộ câu hỏi không qua ma trận.</p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Khối lớp *
            </label>
            <select
              value={pubClass}
              onChange={(e) => setPubClass(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white cursor-pointer"
            >
              <option value="">-- Chọn khối lớp --</option>
              {categories.grades.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Môn học *
            </label>
            <select
              value={pubSubject}
              onChange={(e) => setPubSubject(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white cursor-pointer"
            >
              <option value="">-- Chọn môn học --</option>
              {categories.subjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 2. CẤU HÌNH LÀM BÀI & ĐẢO ĐỀ */}
      <div className="bg-white rounded-2xl p-5 md:p-6 border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
          <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
            <Shuffle className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900">2. Cấu hình làm bài &amp; Trộn đề thi</h3>
            <p className="text-[11px] text-slate-500 font-medium">
              Chống gian lận bằng cách đảo ngẫu nhiên câu hỏi, đảo phương án và quyền xem lại kết quả.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/60 hover:bg-slate-50 cursor-pointer transition-all">
            <input
              type="checkbox"
              checked={Boolean(structure.shuffleWithinType)}
              onChange={(e) =>
                setStructure((prev) => ({
                  ...prev,
                  shuffleWithinType: e.target.checked,
                }))
              }
              className="mt-0.5 rounded text-blue-600 focus:ring-blue-500 w-4 h-4"
            />
            <div>
              <span className="text-xs font-extrabold text-slate-800 block">Đảo câu hỏi trong từng phần</span>
              <span className="text-[11px] text-slate-500 leading-relaxed block mt-0.5">
                Mỗi học sinh sẽ nhận thứ tự câu hỏi khác nhau trong cùng một nhóm dạng câu.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/60 hover:bg-slate-50 cursor-pointer transition-all">
            <input
              type="checkbox"
              checked={Boolean(structure.allowReview ?? true)}
              onChange={(e) =>
                setStructure((prev) => ({
                  ...prev,
                  allowReview: e.target.checked,
                }))
              }
              className="mt-0.5 rounded text-blue-600 focus:ring-blue-500 w-4 h-4"
            />
            <div>
              <span className="text-xs font-extrabold text-slate-800 block">Cho phép xem lại bài làm</span>
              <span className="text-[11px] text-slate-500 leading-relaxed block mt-0.5">
                Học sinh được xem lại các câu đã chọn và đối chiếu kết quả sau khi nộp bài.
              </span>
            </div>
          </label>

          {!hideExamTypeSelector && (
            <div className="p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/60 space-y-1">
              <span className="text-xs font-extrabold text-slate-800 block">Hình thức kiểm tra</span>
              <select
                value={examType}
                onChange={(e) => setExamType(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
              >
                <option value="">Tự do / Thường xuyên</option>
                <option value="15p">Kiểm tra 15 phút</option>
                <option value="1tiet">Kiểm tra 1 tiết (Định kỳ)</option>
                <option value="giuaky">Kiểm tra Giữa học kỳ</option>
                <option value="cuoiky">Kiểm tra Cuối học kỳ</option>
                <option value="ontap">Luyện tập / Ôn tập chuyên đề</option>
              </select>
            </div>
          )}

          <label
            className={`flex items-start gap-3 p-3.5 rounded-xl border transition-all sm:col-span-2 md:col-span-3 ${
              structure.allowedModes === 'exam'
                ? 'border-slate-200 bg-slate-100/80 text-slate-400 cursor-not-allowed'
                : 'border-blue-200/80 bg-blue-50/40 hover:bg-blue-50/70 cursor-pointer'
            }`}
          >
            <input
              type="checkbox"
              disabled={structure.allowedModes === 'exam'}
              checked={structure.allowedModes === 'exam' ? false : (structure.allowAiSupport ?? true)}
              onChange={(e) =>
                setStructure((prev) => ({
                  ...prev,
                  allowAiSupport: e.target.checked,
                }))
              }
              className="mt-0.5 rounded text-blue-600 focus:ring-blue-500 w-4 h-4 disabled:opacity-50"
            />
            <div className="flex-1">
              <div className="flex items-center gap-1.5">
                <Sparkles className={`w-3.5 h-3.5 ${structure.allowedModes === 'exam' ? 'text-slate-400' : 'text-blue-600'}`} />
                <span className={`text-xs font-extrabold ${structure.allowedModes === 'exam' ? 'text-slate-500' : 'text-slate-800'}`}>
                  Hỗ trợ trợ lý LCAI cho học sinh
                </span>
              </div>
              <span className="text-[11px] text-slate-500 leading-relaxed block mt-0.5">
                {structure.allowedModes === 'exam'
                  ? 'Đề thi đang đặt ở chế độ Kiểm tra. Trợ lý LCAI luôn bị tắt trong chế độ kiểm tra.'
                  : 'Cho phép học sinh sử dụng trợ lý LCAI để hỏi đáp và giải thích câu hỏi khi làm bài ở chế độ Luyện tập. Chế độ Kiểm tra luôn tắt LCAI.'}
              </span>
            </div>
          </label>
        </div>
      </div>

      {/* 3. PHÂN QUYỀN & ĐỐI TƯỢNG DỰ THI */}
      <div className="bg-white rounded-2xl p-5 md:p-6 border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
          <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900">3. Phân quyền &amp; Đối tượng dự thi</h3>
            <p className="text-[11px] text-slate-500 font-medium">
              Chỉ định ai được phép làm bài thi và phân quyền cộng tác viên cùng chỉnh sửa đề.
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label
              className={`flex items-center gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                accessType === 'all'
                  ? 'border-blue-500 bg-blue-50/40 text-blue-900'
                  : 'border-slate-200 bg-slate-50/60 hover:bg-slate-50'
              }`}
            >
              <input
                type="radio"
                name="accessType"
                checked={accessType === 'all'}
                onChange={() => setAccessType('all')}
                className="text-blue-600 focus:ring-blue-500 w-4 h-4"
              />
              <div>
                <span className="text-xs font-black block">Tất cả học sinh (Tự do)</span>
                <span className="text-[11px] text-slate-500 mt-0.5 block">
                  Bất kỳ học sinh nào đăng nhập tài khoản LCID đều có thể làm bài.
                </span>
              </div>
            </label>

            <label
              className={`flex items-center gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                accessType === 'restricted'
                  ? 'border-blue-500 bg-blue-50/40 text-blue-900'
                  : 'border-slate-200 bg-slate-50/60 hover:bg-slate-50'
              }`}
            >
              <input
                type="radio"
                name="accessType"
                checked={accessType === 'restricted'}
                onChange={() => setAccessType('restricted')}
                className="text-blue-600 focus:ring-blue-500 w-4 h-4"
              />
              <div>
                <span className="text-xs font-black block">Chỉ định theo mã CodeID</span>
                <span className="text-[11px] text-slate-500 mt-0.5 block">
                  Chỉ những học sinh có mã CodeID nằm trong danh sách cho phép mới được thi.
                </span>
              </div>
            </label>
          </div>

          {accessType === 'restricted' && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/90 space-y-2">
              <label className="block text-xs font-bold text-slate-700">
                Danh sách mã CodeID học sinh được phép thi (ngăn cách bằng dấu phẩy)
              </label>
              <textarea
                rows={2}
                value={allowedCodeIds.join(', ')}
                onChange={(e) =>
                  setAllowedCodeIds(
                    e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean)
                  )
                }
                placeholder="Ví dụ: 0001, 0002, 0005, 0012..."
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <p className="text-[10px] text-slate-400">
                Chỉ những tài khoản có CodeID khớp với danh sách trên mới được vào phòng thi.
              </p>
            </div>
          )}

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/90 space-y-2">
            <label className="block text-xs font-bold text-slate-700">
              Danh sách CodeID giáo viên cộng tác (cùng sửa đề thi)
            </label>
            <input
              type="text"
              value={collaboratorCodeIds.join(', ')}
              onChange={(e) =>
                setCollaboratorCodeIds(
                  e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean)
                )
              }
              placeholder="Ví dụ: 0002, 0004..."
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <p className="text-[10px] text-slate-400">
              Các tài khoản này sẽ thấy đề thi trong mục "Kho Đề" và được quyền chỉnh sửa trực tiếp.
            </p>
          </div>
        </div>
      </div>

      {/* 4. CHỐNG GIAN LẬN PROCTORING */}
      <div className="bg-white rounded-2xl p-5 md:p-6 border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900">4. Giám sát chống gian lận (Proctoring)</h3>
              <p className="text-[11px] text-slate-500 font-medium">
                Cấu hình kiểm soát Camera, Micro và phát hiện chuyển tab trong suốt quá trình làm bài.
              </p>
            </div>
          </div>

          <label className="flex items-center gap-2 cursor-pointer">
            <span className="text-xs font-extrabold text-slate-700">Bật giám sát:</span>
            <input
              type="checkbox"
              checked={Boolean(proctoring.enabled)}
              onChange={(e) =>
                setProctoring((prev) => ({
                  ...prev,
                  enabled: e.target.checked,
                }))
              }
              className="w-5 h-5 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
            />
          </label>
        </div>

        {proctoring.enabled ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-slate-50 cursor-pointer transition-all">
              <Camera className="w-4 h-4 text-blue-600 shrink-0" />
              <input
                type="checkbox"
                checked={Boolean(proctoring.requireCamera)}
                onChange={(e) =>
                  setProctoring((prev) => ({
                    ...prev,
                    requireCamera: e.target.checked,
                  }))
                }
                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
              />
              <span className="text-xs font-bold text-slate-800">Yêu cầu bật Camera</span>
            </label>

            <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-slate-50 cursor-pointer transition-all">
              <Mic className="w-4 h-4 text-purple-600 shrink-0" />
              <input
                type="checkbox"
                checked={Boolean(proctoring.recordAudio)}
                onChange={(e) =>
                  setProctoring((prev) => ({
                    ...prev,
                    recordAudio: e.target.checked,
                  }))
                }
                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
              />
              <span className="text-xs font-bold text-slate-800">Yêu cầu bật Micro</span>
            </label>

            <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-slate-50 cursor-pointer transition-all">
              <Maximize2 className="w-4 h-4 text-amber-600 shrink-0" />
              <input
                type="checkbox"
                checked={Boolean(proctoring.recordScreenLog)}
                onChange={(e) =>
                  setProctoring((prev) => ({
                    ...prev,
                    recordScreenLog: e.target.checked,
                  }))
                }
                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
              />
              <span className="text-xs font-bold text-slate-800">Cảnh báo chuyển tab</span>
            </label>
          </div>
        ) : (
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/60 text-xs text-slate-500 text-center font-medium">
            Chế độ giám sát chống gian lận đang TẮT. Đề thi mở tự do không yêu cầu camera hay ghi log.
          </div>
        )}
      </div>

      {/* 5. HIỂN THỊ & TẠM ẨN */}
      <div className="bg-white rounded-2xl p-5 md:p-6 border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
          <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
            <Eye className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900">5. Trạng thái hiển thị &amp; Tạm ẩn</h3>
            <p className="text-[11px] text-slate-500 font-medium">
              Kiểm soát việc hiển thị đề thi trên Cổng khảo thí công khai.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label
            className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
              !pubHidden
                ? 'border-emerald-500 bg-emerald-50/40 text-emerald-900'
                : 'border-slate-200 bg-slate-50/60 hover:bg-slate-50'
            }`}
          >
            <input
              type="radio"
              name="pubHidden"
              checked={!pubHidden}
              onChange={() => setPubHidden(false)}
              className="text-emerald-600 focus:ring-emerald-500 w-4 h-4 mt-0.5"
            />
            <div>
              <span className="text-xs font-black block">Công khai</span>
              <span className="text-[11px] text-slate-500 mt-0.5 block">
                Hiển thị trên Cổng khảo thí để học sinh tìm và làm bài.
              </span>
            </div>
          </label>

          <label
            className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
              pubHidden && pubHideLevel === 'standard'
                ? 'border-amber-500 bg-amber-50/40 text-amber-900'
                : 'border-slate-200 bg-slate-50/60 hover:bg-slate-50'
            }`}
          >
            <input
              type="radio"
              name="pubHidden"
              checked={pubHidden && pubHideLevel === 'standard'}
              onChange={() => {
                setPubHidden(true);
                setPubHideLevel('standard');
              }}
              className="text-amber-600 focus:ring-amber-500 w-4 h-4 mt-0.5"
            />
            <div>
              <span className="text-xs font-black block">1. Tạm ẩn tiêu chuẩn</span>
              <span className="text-[11px] text-slate-500 mt-0.5 block">
                Ẩn khỏi danh sách công khai, chỉ vào được qua liên kết trực tiếp.
              </span>
            </div>
          </label>

          <label
            className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
              pubHidden && pubHideLevel === 'strict'
                ? 'border-rose-500 bg-rose-50/40 text-rose-900'
                : 'border-slate-200 bg-slate-50/60 hover:bg-slate-50'
            }`}
          >
            <input
              type="radio"
              name="pubHidden"
              checked={pubHidden && pubHideLevel === 'strict'}
              onChange={() => {
                setPubHidden(true);
                setPubHideLevel('strict');
              }}
              className="text-rose-600 focus:ring-rose-500 w-4 h-4 mt-0.5"
            />
            <div>
              <span className="text-xs font-black block">2. Tạm ẩn triệt để</span>
              <span className="text-[11px] text-slate-500 mt-0.5 block">
                Ẩn hoàn toàn khỏi mọi danh sách, không ai thấy trên cổng thi.
              </span>
            </div>
          </label>
        </div>

        {pubHidden && (
          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-amber-50/80 border border-amber-200 text-xs font-bold text-amber-900 cursor-pointer">
            <input
              type="checkbox"
              checked={pubAllowTakeWhenHidden}
              onChange={(e) => setPubAllowTakeWhenHidden(e.target.checked)}
              className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500"
            />
            <span>Cho phép học sinh làm bài khi biết mã đề hoặc liên kết trực tiếp</span>
          </label>
        )}
      </div>

      {/* GUEST EXAM MODE */}
      <div className="space-y-2">
        <h3 className="text-xs font-black text-slate-700 uppercase tracking-wide">Chế độ khách</h3>
        <label className="flex items-center gap-2.5 p-3 rounded-xl bg-sky-50/80 border border-sky-200 text-xs font-bold text-sky-900 cursor-pointer">
          <input
            type="checkbox"
            checked={allowGuestExam}
            onChange={(e) => setAllowGuestExam(e.target.checked)}
            className="w-4 h-4 rounded text-sky-600 focus:ring-sky-500"
          />
          <div>
            <span className="block">Cho phép làm bài khi chưa đăng nhập</span>
            <span className="text-[11px] text-sky-700/80 font-normal mt-0.5 block">
              Học sinh có thể làm bài mà không cần tài khoản LCID (kết quả không được lưu).
            </span>
          </div>
        </label>
      </div>

      {/* FOOTER ACTIONS */}
      <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200/80">
        <button
          type="button"
          onClick={onSaveDraft}
          disabled={isPublishing}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-extrabold text-xs transition-all cursor-pointer shadow-xs disabled:opacity-50"
        >
          <Save className="w-4 h-4 text-amber-600" />
          <span>{isDraft ? 'Lưu bản nháp' : 'Lưu thay đổi'}</span>
        </button>

        <button
          type="button"
          onClick={onPublish}
          disabled={isPublishing}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs transition-all cursor-pointer shadow-md shadow-blue-500/20 active:scale-98 disabled:opacity-50"
        >
          <Send className="w-4 h-4" />
          <span>{isPublishing ? 'Đang xử lý...' : isDraft ? 'Đăng đề ngay' : 'Cập nhật đề thi'}</span>
        </button>
      </div>
    </div>
  );
};
