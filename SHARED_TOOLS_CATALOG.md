# LC EDU — THƯ VIỆN CÔNG CỤ & COMPONENT DÙNG CHUNG (SHARED TOOLS CATALOG)

> [!IMPORTANT]
> **Quy tắc bắt buộc**: Mọi tính năng, giao diện hoặc trang mới trong LC Edu **phải kiểm tra danh mục này trước khi tạo mới**, tái sử dụng tối đa các công cụ đã có và tuyệt đối không viết lại logic trùng lặp.

---

## 1. Giao Diện Nền Tảng & Khung Ứng Dụng (Core UI & Layout)

| Tên công cụ | Đường dẫn | Chức năng chính | Cách sử dụng chuẩn |
| :--- | :--- | :--- | :--- |
| **`Navbar`** | `src/components/Navbar.tsx` | Thanh điều hướng thống nhất toàn hệ thống SPA, đa tài khoản & LCAI | Gắn cố định trong `AppShell`, không dùng lại `nd-navbar.js`. |
| **`AmbientCaroBackground` (`CaroLC`)** | `src/components/AmbientCaroBackground.tsx` | Nền lưới caro mờ cố định kết hợp mesh orbs đặc trưng của LC Edu | Render `<CaroLC />` ở lớp nền (`z-0`, `pointer-events-none`) trên các trang/studio cần chiều sâu thị giác. |
| **`LCFloatingModal`** | `src/components/LCFloatingModal.tsx` | Khung nổi cỡ lớn thống nhất (`rounded-3xl`, `backdrop-blur-sm`, phím `Esc`) | Dùng cho mọi panel/modal tương tác lớn (`isOpen`, `onClose`, `title`, `subtitle`, `icon`, `headerActions`, `footer`). |
| **`Toast`** | `src/admin/edu/components/Toast.tsx` | Thông báo nổi góc màn hình (`success`, `error`, `info`) | Gọi callback `onToast(msg, isError)` từ app shell. |
| **Astryx Design System** | `tools/astryx/packages/core/src/` | Quy chuẩn ARIA, Modal backdrop, Focus ring, SegmentedControl, EmptyState | Tham khảo cấu trúc & props (`isOpen`, `isDisabled`, `isLoading`) trước khi dựng component mới. |

---

## 2. Trình Soạn Thảo, Toán Học & Tài Liệu (Editors, LaTeX & Print)

| Tên công cụ | Đường dẫn | Chức năng chính | Cách sử dụng chuẩn |
| :--- | :--- | :--- | :--- |
| **`LCRichEditor` (`NhapLieuLC` / `LCInputEditor`)** | `src/components/LCRichEditor.tsx` | Trình soạn thảo TipTap WYSIWYG chuẩn toàn hệ thống: Markdown realtime, KaTeX `$...$` / `$$...$$` realtime, bảng ký tự toán, upload Ảnh/Tệp ImgBB qua `LCFloatingModal`, `@mention`, `#hashtag` | Dùng prop `outputFormat="markdown"` khi dữ liệu lưu dạng Markdown+LaTeX (đề thi, câu hỏi), hoặc mặc định `'html'` cho bài viết/bài giảng. |
| **`LatexRenderer`** | `src/admin/edu/components/LatexRenderer.tsx` | Render KaTeX (`$...$`, `$$...$$`, `\(...\)`, `\[...\]`), Markdown, bảng biểu `\|...\|` và autolink an toàn | Truyền `<LatexRenderer text={content} />` ở mọi nơi hiển thị đề thi, câu hỏi, đáp án, lời giải. |
| **`InlineMathMarkdownEditor`** | `src/admin/edu/components/InlineMathMarkdownEditor.tsx` | Bộ tách token Markdown+LaTeX nhẹ (click-to-edit) | Chỉ dùng cho các ô nhập siêu nhỏ khi không cần TipTap toolbar đầy đủ; ưu tiên `LCRichEditor` cho khung soạn thảo chính. |
| **`richMarkdownBridge`** | `src/utils/richMarkdownBridge.ts` | Chuyển đổi hai chiều không mất dữ liệu giữa Markdown+LaTeX (`$...$`, `$$...$$`, `**...**`) và TipTap HTML/JSON | Dùng tự động bên trong `LCRichEditor` khi đặt `outputFormat="markdown"`. |
| **`printElementInIframe` / `printHtmlInIframe`** | `src/utils/printDocument.ts` | In và xuất PDF sạch qua iframe ẩn, tự sao chép CSS KaTeX & Tailwind mà không dính Navbar/Sidebar | Gắn `ref` vào vùng giấy A4 và gọi `printElementInIframe(ref.current, title)`. |

---

## 3. Lưu Trữ Ảnh/Tệp & Dịch Vụ Hệ Thống (Storage, AI & Utilities)

| Tên công cụ | Đường dẫn | Chức năng chính | Cách sử dụng chuẩn |
| :--- | :--- | :--- | :--- |
| **`storageService`** | `src/services/storageService.ts` | Nén WebP và tải ảnh/tệp lên ImgBB (`uploadImageToImgBB`, `uploadFileToImgBB`) | Dùng trực tiếp hoặc thông qua `LCRichEditor`. |
| **`imageTrashService`** | `src/utils/imageTrashService.ts` | Quản lý lịch sử ảnh/tệp đã tải và thùng rác 30 ngày | Dùng chung với thư viện ảnh trong `LCRichEditor` hoặc trình chọn ảnh. |
| **`aiService`** | `src/admin/edu/services/aiService.ts` | Tạo đề AI, thẩm định AI GDPT 2018, trích xuất `.docx` (`extractTextFromDocx`), bóc tách câu hỏi Regex (`parseQuestionsWithRegex`), chuẩn hóa đáp án ngắn | Gọi hàm chuẩn từ service thay vì viết lại prompt hoặc regex parser ở component. |
| **`firebaseService`** | `src/admin/edu/services/firebaseService.ts` | Lưu/tải đề thi Firestore, ngân hàng câu hỏi, thống kê bài nộp, tra cứu LCID | Không gọi Firestore trực tiếp rải rác trong UI component. |

---

## 4. Công Cụ & Modal Chuyên Dụng Khảo Thí (`src/admin/edu/components/`)

| Tên component / modal | Đường dẫn | Chức năng chính |
| :--- | :--- | :--- |
| **`ExamLivePreview`** | `src/admin/edu/components/ExamLivePreview.tsx` | Xem trước đề thi trực quan theo đúng giao diện học sinh (hỗ trợ cả 10 dạng câu hỏi & ngữ liệu). |
| **`JsonCodeEditor`** | `src/admin/edu/components/JsonCodeEditor.tsx` | Trình sửa JSON đề thi 2 chiều kèm hướng dẫn cú pháp và snippet mẫu. |
| **`QuickAnswerSheetBuilder`** | `src/admin/edu/components/QuickAnswerSheetBuilder.tsx` | Tạo phiếu trả lời nhanh cho đề thi dạng tệp PDF/Word/Ảnh (`file_only`, `both`). |
| **`ExamSettingsSection`** | `src/admin/edu/components/ExamSettingsSection.tsx` | Cấu hình đầy đủ thời gian, quyền truy cập, cộng tác viên, chống gian lận. |
| **`ExamAuditSection`** | `src/admin/edu/components/ExamAuditSection.tsx` | Bảng tổng hợp thẩm định AI & phân bố mức độ nhận thức GDPT 2018. |
| **`RunnerTab`** | `src/admin/edu/components/RunnerTab.tsx` | Phòng thi mô phỏng cho giáo viên làm thử trước khi xuất bản. |
| **`AIGenModal`** | `src/admin/edu/components/modals/AIGenModal.tsx` | Sinh câu hỏi & ngữ liệu bằng AI (hỗ trợ đính kèm PDF/ảnh). |
| **`AIReviewModal`** | `src/admin/edu/components/modals/AIReviewModal.tsx` | Thẩm định đề thi AI GDPT 2018 & sửa lỗi tự động từng câu/hàng loạt. |
| **`AIExplanationModal`** | `src/admin/edu/components/modals/AIExplanationModal.tsx` | Tạo lời giải chi tiết bằng AI cho các câu hỏi trong đề. |
| **`TableModal`** | `src/admin/edu/components/modals/TableModal.tsx` | Trình tạo bảng Markdown trực quan chèn vào câu hỏi. |
| **`PassageManagerModal`** | `src/admin/edu/components/modals/PassageManagerModal.tsx` | Quản lý danh sách ngữ liệu đọc hiểu dùng chung cho nhiều câu hỏi. |
| **`QuestionBankModal`** | `src/admin/edu/components/modals/QuestionBankModal.tsx` | Kho ngân hàng câu hỏi (tìm kiếm, lọc, chèn vào đề). |
| **`LoadExamModal`** | `src/admin/edu/components/modals/LoadExamModal.tsx` | Nạp đề thi có sẵn từ đám mây hoặc tệp JSON. |
| **`LessonPickerModal`** | `src/admin/edu/components/modals/LessonPickerModal.tsx` | Tìm kiếm & liên kết bài học từ phân hệ `/learn`. |
| **`ExamVariantModal`** | `src/admin/edu/components/modals/ExamVariantModal.tsx` | Quản lý nhiều mã đề (`101`, `102`...) và chế độ trộn đề. |
| **`ProctoringConfigModal`** | `src/admin/edu/components/modals/ProctoringConfigModal.tsx` | Cấu hình giám sát thi (Camera, Audio, Toàn màn hình). |
| **`RubricModal`** | `src/admin/edu/components/modals/RubricModal.tsx` | Thiết lập barem chấm điểm từng bước cho câu tự luận. |
| **`ExamAnalyticsModal`** | `src/admin/edu/components/modals/ExamAnalyticsModal.tsx` | Thống kê phổ điểm & xem chi tiết bài nộp của học sinh. |
| **`EduGuideModal`** | `src/admin/edu/components/modals/EduGuideModal.tsx` | Hướng dẫn soạn thảo đề thi chuẩn LC Edu. |
