import React, { useState, useEffect } from 'react';
import {
  FileEdit,
  Users,
  BookOpen,
  Zap,
  HelpCircle,
  ArrowRight,
  X,
  CheckCircle2,
  Sparkles,
  ShieldAlert
} from 'lucide-react';
import { listenToAdminAuth } from './services/firebaseService';
import type { AdminUser } from './types';
import { AmbientCaroBackground } from '../../components/AmbientCaroBackground';

interface ToolDetail {
  id: string;
  title: string;
  actionUrl: string;
  icon: any;
  iconBg: string;
  btnBg: string;
  summary: string;
  features: string[];
  useCases: string[];
}

export const TeacherHubApp: React.FC = () => {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [selectedTool, setSelectedTool] = useState<ToolDetail | null>(null);

  useEffect(() => {
    let unsubAuth: (() => void) | null = null;
    listenToAdminAuth((authedUser) => {
      setUser(authedUser);
      setAuthChecking(false);
    }).then((u) => {
      unsubAuth = u;
    });

    return () => {
      if (unsubAuth) unsubAuth();
    };
  }, []);

  // Lắng nghe phím ESC để đóng modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedTool(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const displayLcid = user?.lcid || user?.ndid || user?.displayName || user?.uid || 'Giáo viên';
  const isAdmin =
    user?.adminLevel === 'owner' || user?.role === 'admin' || user?.adminLevel === 'admin';
  const isTeacher =
    isAdmin ||
    user?.eduRole === 'teacher' ||
    user?.role === 'teacher' ||
    user?.role === 'manager';

  const teacherTools: ToolDetail[] = [
    {
      id: 'teacher-exam',
      title: 'Tạo bài kiểm tra',
      actionUrl: '/teacher/exam',
      icon: FileEdit,
      iconBg: 'bg-blue-50 text-blue-600 border border-blue-100',
      btnBg: 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-500/20',
      summary: 'Biên soạn, nhập khẩu và quản lý toàn diện các kỳ thi, bài kiểm tra đánh giá theo cấu trúc chuẩn GDPT 2018.',
      features: [
        'Hỗ trợ 4 định dạng câu hỏi chuẩn: Trắc nghiệm 4 lựa chọn, Đúng/Sai nhiều ý, Trả lời ngắn, và Tự luận.',
        'Nhập đề siêu tốc tự động từ tệp Word (.docx) hoặc mã JSON đề thi.',
        'Trợ lý Gemini AI hỗ trợ tạo đề thi thông minh theo ma trận kiến thức và chủ đề.',
        'Tích hợp công thức Toán học LaTeX, hình vẽ SVG/hình học và bảng biểu khoa học.',
        'Cấu hình chế độ giám sát thi thông minh: toàn màn hình, chống rời tab, ghi nhận vi phạm.',
        'Hỗ trợ trộn đề tự động, phân chia mã đề con (variants) và đính kèm tài liệu tham khảo.'
      ],
      useCases: [
        'Tạo đề thi 15 phút, 1 tiết, giữa kỳ và cuối học kỳ cho học sinh.',
        'Biên soạn ngân hàng đề thi thử tốt nghiệp THPT chuẩn cấu trúc mới.',
        'Tổ chức khảo sát năng lực đầu năm hoặc kiểm tra chuyên đề.'
      ]
    },
    {
      id: 'teacher-quiz',
      title: 'Tạo câu hỏi Quiz',
      actionUrl: '/teacher/quiz',
      icon: Zap,
      iconBg: 'bg-purple-50 text-purple-600 border border-purple-100',
      btnBg: 'bg-purple-600 hover:bg-purple-700 text-white shadow-purple-500/20',
      summary: 'Tạo ngân hàng câu hỏi trắc nghiệm tương tác và tổ chức phòng thi đấu trực tiếp theo thời gian thực (Gamified Learning).',
      features: [
        'Tạo câu hỏi trắc nghiệm sinh động với hình ảnh minh họa, âm thanh và giới hạn thời gian cho từng câu.',
        'Mở phòng thi đấu trực tiếp ngay trên lớp bằng mã PIN 6 số hoặc mã QR để học sinh tham gia bằng điện thoại/máy tính.',
        'Chế độ thi linh hoạt: Cả lớp làm đồng bộ theo nhịp giáo viên chuyển câu hoặc Học sinh tự do làm theo tốc độ riêng.',
        'Bảng xếp hạng (Leaderboard) trực tiếp cập nhật điểm số và thứ hạng ngay sau mỗi câu hỏi.',
        'Báo cáo ma trận trả lời của cả lớp theo thời gian thực giúp giáo viên chữa bài ngay tại chỗ.'
      ],
      useCases: [
        'Khởi động đầu giờ học bằng mini-game trả lời nhanh để tạo hứng thú.',
        'Củng cố kiến thức cuối bài học, kiểm tra độ hiểu bài ngay lập tức.',
        'Tổ chức các cuộc thi đấu trí, rung chuông vàng trong lớp học hoặc sinh hoạt ngoại khóa.'
      ]
    },
    {
      id: 'teacher-learn',
      title: 'Tạo bài học',
      actionUrl: '/teacher/learn',
      icon: BookOpen,
      iconBg: 'bg-emerald-50 text-emerald-600 border border-emerald-100',
      btnBg: 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-500/20',
      summary: 'Studio biên soạn giáo án điện tử, bài giảng số và tài liệu học tập trực quan định dạng trang chuẩn A4.',
      features: [
        'Trình soạn thảo trực quan WYSIWYG theo bố cục trang giấy Word A4 thực tế, dễ in ấn và xuất bản.',
        'AI Studio: Tự động trích xuất và chuyển đổi nhanh từ file Word (.docx), PowerPoint (.pptx) và PDF sang bài học số.',
        'Vẽ đồ thị hàm số và sơ đồ hình học giải tích trực tiếp bằng mã LaTeX / SVG chuyên nghiệp.',
        'Nhúng đa phương tiện phong phú: Video YouTube/MP4, Audio bài giảng, bảng biểu, hộp ghi chú trực quan.',
        'Đồng bộ tài liệu học tập với hệ thống câu hỏi kiểm tra liên kết trực tiếp vào bài.'
      ],
      useCases: [
        'Biên soạn bài giảng lý thuyết chuyên đề để học sinh tự học trước ở nhà (lớp học đảo ngược).',
        'Lưu trữ và chia sẻ đề cương ôn tập, cẩm nang kiến thức từng chương.',
        'Xây dựng kho học liệu số dùng chung cho tổ bộ môn hoặc nhà trường.'
      ]
    },
    {
      id: 'teacher-class',
      title: 'Quản lí lớp học',
      actionUrl: '/teacher/class',
      icon: Users,
      iconBg: 'bg-amber-50 text-amber-600 border border-amber-100',
      btnBg: 'bg-amber-600 hover:bg-amber-700 text-white shadow-amber-500/20',
      summary: 'Không gian tổ chức lớp học ảo, kết nối học sinh theo LCID, phân phối bài thi và theo dõi tiến độ toàn diện.',
      features: [
        'Tạo lớp học theo môn, khối lớp với mã mời tham gia nhanh hoặc thêm học sinh qua LCID.',
        'Giao bài kiểm tra và bài giảng tới từng lớp chỉ với 1 thao tác, đặt lịch mở/đóng bài làm linh hoạt.',
        'Thống kê phổ điểm trực quan, tỷ lệ hoàn thành, thời gian nộp bài và phân tích câu hỏi học sinh hay làm sai.',
        'Lịch sử làm bài và giám sát thí sinh chi tiết: xem lại từng câu trả lời, cảnh báo rời tab thi.',
        'Xuất bảng điểm chi tiết hỗ trợ tổng kết điểm số lớp học.'
      ],
      useCases: [
        'Quản lý danh sách học sinh các lớp giảng dạy chính khóa và bồi dưỡng.',
        'Giao bài tập về nhà và kiểm tra định kỳ cho từng nhóm đối tượng học sinh.',
        'Theo dõi tiến bộ học tập của từng cá nhân qua từng giai đoạn.'
      ]
    },
    {
      id: 'teacher-proctoring',
      title: 'Giám sát phòng thi',
      actionUrl: '/teacher/proctoring',
      icon: ShieldAlert,
      iconBg: 'bg-rose-50 text-rose-600 border border-rose-100',
      btnBg: 'bg-rose-600 hover:bg-rose-700 text-white shadow-rose-500/20',
      summary: 'Trung tâm theo dõi phòng thi trực tuyến, phát hiện bất thường theo thời gian thực, xem lại video máy chủ và gửi cảnh báo hoặc thu bài từ xa.',
      features: [
        'Theo dõi trực tiếp thí sinh đang thi: trạng thái kết nối, tiến độ làm bài, cảnh báo rời tab, DevTools, camera ảo hay màn hình phụ.',
        'Xem lại các đoạn video giám sát được nén VP9/Opus và truyền thẳng lên máy chủ (không lưu tệp nặng trên máy học sinh).',
        'Kiểm tra ảnh bằng chứng vi phạm có thủy vân định danh LCEV và công cụ đối chiếu tính nguyên vẹn.',
        'Thao tác coi thi từ xa: gửi nhắc nhở trực tiếp, yêu cầu thu bài ngay, đình chỉ hoặc mở khóa phiên làm bài.'
      ],
      useCases: [
        'Tổ chức kiểm tra 15 phút, 1 tiết hoặc thi học kỳ trực tuyến nghiêm túc cho nhiều lớp cùng lúc.',
        'Rà soát nhanh các trường hợp có điểm nghi vấn cao và đối chiếu bằng chứng video sau khi kết thúc giờ thi.'
      ]
    },
  ];

  if (authChecking) {
    return (
      <div className="relative min-h-screen flex items-center justify-center">
        <AmbientCaroBackground />
        <div className="relative z-10 flex flex-col items-center gap-2">
          <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-semibold text-slate-500">Đang tải...</p>
        </div>
      </div>
    );
  }

  // Not logged in
  if (!user) {
    return (
      <div className="relative min-h-[70vh] flex items-center justify-center p-4">
        <AmbientCaroBackground />
        <div className="relative z-10 bg-white/90 backdrop-blur-md rounded-2xl p-6 max-w-sm w-full text-center border border-slate-200/80 shadow-sm space-y-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto text-lg font-black">
            🔒
          </div>
          <h2 className="text-base font-bold text-slate-900">Yêu cầu đăng nhập</h2>
          <p className="text-xs text-slate-500">
            Dành cho giáo viên LC Edu. Vui lòng đăng nhập để tiếp tục.
          </p>
          <a
            href={`/auth/login/?redirect=${encodeURIComponent(window.location.pathname)}`}
            className="inline-block w-full py-2 bg-blue-600 hover:bg-blue-700 active:scale-98 text-white rounded-lg text-xs font-bold transition-all shadow-xs"
          >
            Đăng nhập
          </a>
        </div>
      </div>
    );
  }

  // Logged in but not teacher
  if (!isTeacher) {
    return (
      <div className="relative min-h-[70vh] flex items-center justify-center p-4">
        <AmbientCaroBackground />
        <div className="relative z-10 bg-white/90 backdrop-blur-md rounded-2xl p-6 max-w-sm w-full text-center border border-slate-200/80 shadow-sm space-y-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto text-lg font-black">
            ⚠️
          </div>
          <h2 className="text-base font-bold text-slate-900">Chưa cấp quyền Giáo viên</h2>
          <p className="text-xs text-slate-500">
            Tài khoản <span className="font-semibold text-slate-700">{displayLcid}</span> chưa có quyền Giáo viên.
          </p>
          <div className="flex items-center justify-center gap-2 pt-1">
            <a
              href="/"
              className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 active:scale-98 text-slate-700 font-semibold text-xs rounded-lg transition-all"
            >
              Về trang chủ
            </a>
            <a
              href="/class"
              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 active:scale-98 text-white font-semibold text-xs rounded-lg transition-all shadow-xs"
            >
              Lớp học
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full text-slate-800 flex flex-col overflow-hidden min-h-0">
      {/* Nền CaroLC */}
      <AmbientCaroBackground />

      {/* Main Container - Compact Grid */}
      <div className="relative z-10 flex-1 min-h-0 w-full overflow-y-auto px-4 py-8 md:px-6 flex flex-col justify-center">
        <div className="max-w-3xl w-full mx-auto space-y-4">
          <h1 className="text-xl md:text-2xl font-black text-slate-900 tracking-tight text-center">
            Giáo viên
          </h1>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {teacherTools.map((tool) => {
              const Icon = tool.icon;

              return (
                <div
                  key={tool.id}
                  className="group relative bg-white/85 hover:bg-white backdrop-blur-md rounded-2xl border border-slate-200/80 hover:border-blue-400/80 p-3.5 sm:p-4 shadow-xs hover:shadow-md transition-all duration-200 flex items-center justify-between gap-3"
                >
                  {/* Phần Icon và Tiêu đề */}
                  <a
                    href={tool.actionUrl}
                    className="flex items-center gap-3 min-w-0 flex-1 group/title cursor-pointer"
                  >
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${tool.iconBg}`}>
                      <Icon className="w-4.5 h-4.5" />
                    </div>
                    <h2 className="text-sm font-bold text-slate-800 group-hover/title:text-blue-600 transition-colors truncate">
                      {tool.title}
                    </h2>
                  </a>

                  {/* Bộ nút: Nút ? công dụng và Nút Mở trang */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      aria-label={`Xem chi tiết công dụng ${tool.title}`}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setSelectedTool(tool);
                      }}
                      className="w-7 h-7 rounded-lg flex items-center justify-center bg-slate-100 hover:bg-blue-50 text-slate-500 hover:text-blue-600 border border-slate-200/80 hover:border-blue-200 active:scale-95 transition-all duration-150 cursor-pointer"
                      title="Xem tính năng và công dụng chi tiết"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                    </button>

                    <a
                      href={tool.actionUrl}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-all duration-150 active:scale-95 cursor-pointer shadow-xs hover:brightness-105 ${tool.btnBg}`}
                    >
                      <span>Mở</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Modal Khung To Miêu Tả Chi Tiết Tính Năng & Công Dụng */}
      {selectedTool && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setSelectedTool(null)}
        >
          <div
            className="relative bg-white rounded-3xl border border-slate-200 max-w-xl w-full max-h-[85vh] overflow-hidden flex flex-col shadow-2xl animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Modal */}
            <div className="flex items-center justify-between p-5 md:p-6 border-b border-slate-100 bg-slate-50/60">
              <div className="flex items-center gap-3">
                <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${selectedTool.iconBg}`}>
                  {React.createElement(selectedTool.icon, { className: 'w-6 h-6' })}
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900 tracking-tight">
                    {selectedTool.title}
                  </h3>
                  <span className="text-xs font-mono font-semibold text-slate-400">
                    {selectedTool.actionUrl}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedTool(null)}
                className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 active:scale-95 transition-all cursor-pointer"
                title="Đóng (ESC)"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Nội dung chi tiết - Scrollable */}
            <div className="flex-1 overflow-y-auto p-5 md:p-6 space-y-5">
              {/* Tóm tắt công dụng */}
              <div className="bg-blue-50/50 border border-blue-100/80 rounded-2xl p-4 text-xs md:text-sm text-slate-700 font-medium leading-relaxed">
                {selectedTool.summary}
              </div>

              {/* Tính năng nổi bật */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-black text-slate-900 uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                  <span>Tính năng cốt lõi:</span>
                </div>
                <div className="space-y-2">
                  {selectedTool.features.map((feat, idx) => (
                    <div key={idx} className="flex items-start gap-2.5 text-xs text-slate-600 font-medium leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Trường hợp áp dụng */}
              <div className="space-y-2.5 pt-3 border-t border-slate-100">
                <span className="text-xs font-black text-slate-900 uppercase tracking-wider block">
                  Trường hợp sử dụng thực tế:
                </span>
                <ul className="list-disc list-inside space-y-1.5 text-xs text-slate-600 font-medium leading-relaxed pl-1">
                  {selectedTool.useCases.map((useCase, idx) => (
                    <li key={idx}>{useCase}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Footer Modal với nút Mở trang */}
            <div className="p-4 md:p-5 border-t border-slate-100 bg-slate-50/60 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setSelectedTool(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl active:scale-95 transition-all cursor-pointer"
              >
                Đóng
              </button>
              <a
                href={selectedTool.actionUrl}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl active:scale-95 transition-all cursor-pointer shadow-xs ${selectedTool.btnBg}`}
              >
                <span>Mở trang ngay</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
