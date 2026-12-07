# LCEDU - TỔNG QUAN HỆ THỐNG & BẢN ĐỒ DỰ ÁN (PROJECT OVERVIEW)

> [!IMPORTANT]
> **Dành cho Agent**: Hãy đọc tài liệu này trước tiên để nắm cấu trúc dự án. **Tuyệt đối không đọc quét toàn bộ codebase** hoặc mở đọc các file mã nguồn dài khi chưa xác định đúng phạm vi task, nhằm tiết kiệm quota token và tăng tốc độ xử lý.

---

## 1. Công Nghệ & Kiến Trúc Cốt Lõi (Tech Stack)
- **Frontend Core**: React 19 + TypeScript + Vite.
- **Styling**: Tailwind CSS v4 + Motion.
- **Backend / BaaS**: Firebase (Authentication, Firestore, Realtime Database, Cloud Functions / Express API).
- **Quy định Môi trường Web (Hosting Sites)**:
  - **Web thử nghiệm**: `https://lcedu-vn.web.app` (Site ID: `lcedu-vn`).
  - **Web chính thức**: `https://lceduvn.web.app` (Site ID: `lceduvn`).
  - **Tuyệt đối không tạo bất kỳ trang web / site nào khác**.
- **Mô hình kiến trúc Unified SPA & Persistent AppShell**:
  - Toàn bộ ứng dụng hoạt động dưới dạng **Single Page Application (SPA)** chuẩn hiện đại (tương tự Google, YouTube, Facebook).
  - Thanh điều hướng `<Navbar />` từ `src/components/Navbar.tsx` được gắn cố định vững chắc ở trên cùng (`shrink-0 h-[54px] bg-white border-b relative z-50`).
  - Khung nội dung `<main id="lc-app-main-viewport">` được gắn trực tiếp ngay dưới Navbar (`flex-1 w-full overflow-y-auto`), bọc trong component `AppViewErrorBoundary` nhằm cô lập mọi lỗi phát sinh từ component con, đảm bảo nội dung hiển thị trọn vẹn và thanh điều hướng `<Navbar />` không bao giờ bị unmount hay làm trắng trang.
  - Khi người dùng bấm vào các mục điều hướng (Trang chủ, Thời khóa biểu, Quiz LC, Thí nghiệm Vật lý, Cài đặt, Cổng Giáo viên, Chủ sở hữu Owner, v.v.), URL thay đổi qua HTML5 History API (`pushState`) và component chuyển đổi mượt mà tức thì trên cùng 1 trang, hoàn toàn không tải lại trang truyền thống như HTML cổ điển.
- **Host Shell Pattern**:
  - Các trang HTML đóng vai trò là Shell tải các script nền tảng dùng chung tại `/assets/js/`:
    `config.js`, `firebase-init.js`, `canonical-auth.js`, `version.js`, `nd-accounts.js`, `cloudflare-storage.js`.
  - Bundle SPA thống nhất: `/assets/admin-edu-dist/bundle.js` và `/assets/admin-edu-dist/style.css`.

---

## 2. Bản Đồ Thư Mục & Module (Key Modules Map)

| Module / Thư mục | Chức năng chính | File điểm vào / File then chốt |
| :--- | :--- | :--- |
| `src/home/` | Giao diện trang chủ chính | `HomeApp.tsx`, `main.tsx` |
| `src/auth/` | Đăng nhập, đăng ký, khôi phục | `LoginApp.tsx`, `RegisterApp.tsx`, `RecoveryApp.tsx` |
| `src/timetable/` | Hệ thống Thời khóa biểu & Xếp lịch AI | `TimetableApp.tsx`, `aiTimetableService.ts`, `presetsService.ts` |
| `src/settings/` | Trang cài đặt hồ sơ, tài khoản | `SettingsApp.tsx`, `tabs/*` |
| `src/status/` | Status LC — Mạng xã hội học tập (đăng bài, like, bình luận, @LCAI) | `StatusApp.tsx`, `services/statusService.ts`, `components/*` |
| `crates/` | Rust Core Engines — Xử lý dữ liệu cốt lõi, state transitions & domain logic an toàn bộ nhớ | `crates/lcedu-status-engine/src/lib.rs` |
| `src/learn/` | Kho Tài liệu & Bài giảng số (Docx layout, đa phương tiện, vẽ hình LaTeX, AI Studio) | `LearnApp.tsx`, `LearnLessonDetailApp.tsx`, `TeacherLearnApp.tsx`, `TeacherLearnEditorApp.tsx` |
| `src/admin/` | Quản trị viên (Dash, Hub, Owner, Khảo thí & Giám sát thi LC Edu) | `src/admin/{dash, edu, hub, owner}/`, `TeacherProctoringApp.tsx`, `userUtils.ts` |
| `src/admin/edu/components/quiz/` | Hệ thống Quiz LC (Đấu trí trực tiếp & Trình tạo đề độc lập) | `TeacherQuizApp.tsx`, `StudentQuizApp.tsx`, `QuizLCEditor.tsx`, `quizRealtimeService.ts` |
| `src/analytics/` | Hệ thống Analytics & UX Tracking độc lập (PostHog + Mixpanel + Microsoft Clarity + STEM Local Store) | `AnalyticsProvider.tsx`, `tracker.ts`, `providers.ts`, `StemReportPanel.tsx` |
| `src/components/` | Các component dùng chung | `Navbar.tsx`, `LCRichEditor.tsx` (Nhập liệu LC), `AuthModal.tsx`, `Hero.tsx`, `PhysicsLab/` |
| `src/services/` | Tầng tương tác dịch vụ / API | `lceduAuthService.ts` |
| `api/`, `functions/` | API backend / Express / Cloud Functions | `api/dist/eduspace.mjs`, `functions/` |
| `assets/js/` | Thư viện & Script nền tảng gốc | `canonical-auth.js`, `firebase-init.js`, `nd-accounts.js`, `version.js` |
| `documents/` | Sản phẩm tài liệu dự án, báo cáo KHKT, phiếu khảo sát, hướng dẫn sử dụng (Word, PDF, TXT) | `KHKT_LC_Edu_Hoan_Chinh.docx`, `Phieu_Khao_Sat_LC_Edu_11A4.docx` |
| `tools/doc_generators/` | Script Python sinh và biên soạn tài liệu Word/Báo cáo tự động | `build_full_report.py`, `generate_survey_docx.py` |

---

## 3. Cảnh Báo File Siêu Lớn (Heavy Files Alert - Tiết Kiệm Quota)
> [!WARNING]
> Các file sau đây có kích thước lớn (> 50KB - 200KB). **Tuyệt đối không đọc toàn bộ file** bằng một lần gọi tool nếu không thực sự bắt buộc. Hãy sử dụng `StartLine` và `EndLine` hoặc dùng `read_file` theo block nhỏ sau khi đã định vị từ khóa:
> - `src/timetable/TimetableApp.tsx` (~200KB, >4000 dòng): Logic hiển thị và tương tác lịch học.
> - `src/components/Navbar.tsx` (~80KB): Toàn bộ logic thanh điều hướng đa tài khoản và menu.
> - `src/timetable/AIFormatModal.tsx`, `AITimetableModal.tsx`, `PresetManagerModal.tsx` (~30-36KB).
> - `src/components/AuthModal.tsx` (~21KB).

---

## 4. Các Quy Chuẩn Dự Án Cần Nhớ Nhanh
1. **Cập nhật phiên bản**: Mỗi lần sửa hoặc thêm code tính năng, tự động cập nhật số phiên bản theo định dạng quy định trong `version.js`.
2. **Quy chuẩn LCID**:
   - Chỉ regex `/^[a-zA-Z0-9_.]+$/` trên form người dùng tự nhập.
   - Giữ nguyên 100% RAW STRING khi hiển thị từ DB, không sanitize, không tự chèn prefix `@`.
3. **Cấm Tuyệt Đối Thông Tin Ảo**:
   - `lcedu.vn` KHÔNG phải trang web và KHÔNG phải tên miền email của LC Edu. Cấm tuyệt đối gắn đuôi email ảo `@lcedu.vn` hay bất kỳ thông tin ảo/giả lập nào.
4. **Định danh & Lưu trữ Dữ liệu**:
   - LCID là hình thức chính thức để đăng nhập; Email và Google chỉ là phụ.
   - Dữ liệu người dùng trong database phải lưu theo CodeID (`users/{codeId}`).
   - Khi load thông tin: load bằng CodeID (`users/{codeId}`). Khi ghi: ghi lại bằng CodeID (`users/{codeId}`).
   - Khi hiển thị ra giao diện: hiển thị bằng LCID.
5. **Văn phong UI**: Ngắn gọn, không dùng từ ngữ giải thích trong ngoặc đơn, không dùng văn phong AI sáo rỗng.
6. **Quy tắc ưu tiên xử lý dữ liệu bằng Rust (Rust Engine First)**:
   - Mọi logic xử lý dữ liệu, chuẩn hóa/validate payload, chuyển đổi trạng thái nghiệp vụ (state transitions), tính toán số học/ma trận, kiểm tra điều kiện/quyền và các tác vụ nghiệp vụ cốt lõi đều phải được viết trong **Rust** (`crates/...` / `.rs`) trước tiên.
   - Tầng TypeScript/React chỉ giữ vai trò giao diện (UI/UX) và tương tác với Rust Engine thông qua bridge hoặc service tương ứng, tuyệt đối không viết lặp lại logic nghiệp vụ dữ liệu thuần ở React component.

---

## 5. Các Lệnh Thường Dùng (Scripts)
- `npm run dev`: Chạy dev server cục bộ (cổng 3000).
- `npm run build`: Build toàn bộ các phân hệ module.
- `npm run build:home`: Build phân hệ Trang chủ.
- `npm run build:auth`: Build phân hệ Auth.
- `npm run build:timetable`: Build phân hệ Thời khóa biểu.
- `npm run build:settings`: Build phân hệ Cài đặt.
- `npm run build:admin`: Build các phân hệ Admin.
