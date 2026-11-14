# Project Rules

- Khi viết code, sửa code bao gồm tính năng mới, sửa tính năng, ... (nhưng không bao gồm thêm bài kiểm tra mới trong LC Edu), bạn phải luôn tự động cập nhật số phiên bản trong [version.js](file:///d:/Project/WebSite/LCEdu/assets/js/version.js).
- Định dạng phiên bản: `ver:<năm (2025=0, 2026=1)>.<tháng>.<ngày>.<giờ><phút>`
  Ví dụ với ngày 22/07/2026 lúc 23:51 -> `ver:1.7.22.2351`

# QUY CHUẨN ĐỊNH DANH, XÁC THỰC & CẤM THÔNG TIN ẢO (BẮT BUỘC TUYỆT ĐỐI)

### 1. Cấm Tuyệt Đối Sử Dụng Thông Tin Ảo Trong Tất Cả Các Trường Hợp
- `lcedu.vn` KHÔNG phải là trang web và KHÔNG phải tên miền email của LC Edu. CẤM TUYỆT ĐỐI tự ý gắn đuôi email `@lcedu.vn` vào LCID, CodeID hay bất kỳ dữ liệu nào.
- Tuyệt đối CẤM sử dụng hoặc tạo lập thông tin ảo, email ảo, mock data hay placeholder giả lập trong hệ thống xác thực và cơ sở dữ liệu.
- Mọi email gửi sang Firebase Auth phải là email thật của người dùng được lưu trữ trong Firestore hoặc do người dùng trực tiếp cung cấp.

### 2. LCID Là Hình Thức Chính Thức Để Đăng Nhập
- **LCID là phương thức đăng nhập và định danh chính thức của người dùng**.
- Email chỉ đóng vai trò phụ (để khôi phục hoặc làm credential nền tảng trong Firebase Auth).
- Google Login cũng chỉ là phương thức phụ.

### 3. Dữ Liệu Lưu Và Tải Bằng CodeID, Hiển Thị Bằng LCID
- **Khóa lưu trữ dữ liệu chính thức**: Mọi dữ liệu người dùng trong Firestore PHẢI được lưu theo CodeID (`users/{codeId}`).
- **Khi tải (load) dữ liệu**: Bắt buộc tải bằng CodeID (`users/{codeId}`).
- **Khi ghi (save/update) dữ liệu**: Bắt buộc ghi lại theo CodeID (`users/{codeId}`).
- **Khi hiển thị ra màn hình UI**: Bắt buộc hiển thị LCID (giữ nguyên RAW STRING, không bao giờ tự chèn prefix `@`).

# QUY TRÌNH TIẾP QUẢN & BÀN GIAO CỦA AGENT (BẮT BUỘC - TIẾT KIỆM QUOTA & TRÁNH ĐỌC CODE LAN MAN)
Mục đích: Loại bỏ triệt để việc Agent đọc quét hàng loạt file gây cạn kiệt token/quota và xử lý chậm chạp. Đảm bảo tính liên tục thông suốt 100% giữa các phiên làm việc của các Agent.

### 1. BƯỚC KHỞI ĐẦU PHIÊN (ONBOARDING - BẮT BUỘC TRƯỚC TIÊN)
- 🛑 **CẤM**: Tuyệt đối KHÔNG đọc quét toàn bộ thư mục, không đọc hàng loạt file code lớn khi chưa xác định phạm vi.
- ✅ **BẮT BUỘC ĐỌC 2 FILE SAU ĐẦU TIÊN**:
  1. [PROJECT_OVERVIEW.md](file:///d:/Project/WebSite/LCEdu/PROJECT_OVERVIEW.md): Nắm bức tranh tổng thể kiến trúc hệ thống, cấu trúc thư mục và bản đồ các file trọng yếu (Key Files Map).
  2. [PROGRESS.md](file:///d:/Project/WebSite/LCEdu/PROGRESS.md): Đọc mục **"Trạng thái hiện tại"** và **"Nhật ký phiên gần nhất"** để biết:
     - Agent trước đã hoàn thành những gì?
     - Công việc đang dở dang ở đâu?
     - Chỉ dẫn hoặc bước tiếp theo (Next Steps) mà Agent trước để lại.
- Dựa trên 2 file trên, Agent **CHỈ ĐƯỢC PHÉP mở đọc đúng các file liên quan trực tiếp** đến nhiệm vụ được giao. Khi đọc file dài, ưu tiên chỉ định `StartLine`/`EndLine` để tiết kiệm context.

### 2. BƯỚC KẾT THÚC PHIÊN (HANDOVER / CHECK-OUT - BẮT BUỘC TRƯỚC KHI BÁO XONG)
- Mỗi khi hoàn thành một nhiệm vụ hoặc trước khi kết thúc ca làm việc, Agent **BẮT BUỘC PHẢI CẬP NHẬT [PROGRESS.md](file:///d:/Project/WebSite/LCEdu/PROGRESS.md)** theo đúng cấu trúc chuẩn:
  - **Thời gian**: `YYYY-MM-DD HH:mm`
  - **Nhiệm vụ đã thực hiện**: Tóm tắt ngắn gọn các thay đổi, tính năng vừa làm hoặc bug đã fix.
  - **Danh sách file đã thay đổi**: Ghi rõ đường dẫn file và vai trò thay đổi.
  - **Trạng thái hiện tại**: Đã build/kiểm thử chưa? Có lỗi hay khúc mắc gì còn tồn đọng?
  - **Chỉ dẫn cho Agent tiếp theo (Next Steps)**: Đề xuất rõ ràng 1-3 việc cần làm tiếp theo, lưu ý kỹ thuật hoặc file cần đọc tiếp.
- Nếu phiên làm việc có **thay đổi kiến trúc, thêm module mới, thêm route hoặc file cấu hình quan trọng**, Agent phải cập nhật bổ sung vào [PROJECT_OVERVIEW.md](file:///d:/Project/WebSite/LCEdu/PROJECT_OVERVIEW.md).

# QUY CHUẨN TRANG TSX (REACT) & TÀI NGUYÊN DÙNG CHUNG
- Các trang ứng dụng chuyển đổi sang React / TSX (như Trang chủ, Khảo thí LC Edu, Cài đặt Setting):
  - **Không dùng script `nd-navbar.js` cũ**: Thay vào đó, sử dụng component React dùng chung `<Navbar />` từ `src/components/Navbar.tsx`.
  - **File HTML đóng vai trò Host Shell**: Nạp `<div id="root"></div>`, nạp các file nền tảng dùng chung từ `/assets/js/` (`config.js`, `firebase-init.js`, `canonical-auth.js`, `version.js`, `nd-accounts.js`, `cloudflare-storage.js`), nạp CSS bundle `/assets/<module>-dist/style.css` và JS bundle `/assets/<module>-dist/bundle.js`.
  - **Quản lý xác thực & phiên**: Tối ưu luồng đăng nhập / đăng xuất thông qua `window.canonicalAuth` (xác thực canonical, custom token), `window.LCAccounts` / `window.NDAccounts` (đa tài khoản Google-style) và Firebase Web SDK.
  - **Realtime**: Đồng bộ dữ liệu người dùng qua listener realtime (`onSnapshot` Firestore hoặc `onValue` Realtime Database).

# QUY CHUẨN XỬ LÝ & HIỂN THỊ LCID (3 NGUYÊN TẮC CỐT LÕI)

### 1. Form Nhập Liệu (Người dùng tự đăng ký / tự sửa)
- Chỉ áp dụng Regex validation `/^[a-zA-Z0-9_.]+$/` TRÊN CÁC FORM mà người dùng tự nhập.
- Tuyệt đối KHÔNG chạy hàm lọc / xóa ký tự (sanitize/strip) đối với biến LCID đã có sẵn trong hệ thống.

### 2. Dữ Liệu Từ Database / Admin (Bảo toàn RAW STRING)
- LCID được lưu trong Database hoặc do Admin sửa CÓ THỂ chứa bất kỳ ký tự đặc biệt nào (bao gồm cả @, #, $, dấu cách...).
- Khi hiển thị LCID từ Database / API ra màn hình: Phải giữ nguyên 100% chuỗi gốc (RAW STRING, ví dụ: `{user.lcid}` hoặc `<span>${lcid}</span>`).
- KHÔNG ĐƯỢC dùng bất kỳ hàm replace, filter, hay regex nào để cắt xén bớt ký tự của LCID khi render UI hoặc đọc dữ liệu.

### 3. Tuyệt Đối Không Tự Chèn Tiền Tố (Prefix "@")
- "Không chèn @" nghĩa là: Không được tự ý nối / cộng thêm ký tự `@` vào ĐẦU chuỗi nếu chuỗi gốc không có.
  - ❌ SAI: Tự cộng `@` vào code: `@${lcid}`, `@${user.name}`, `LCID: @{lcid}`, `chat?@username` (khi LCID là "username")
  - ✅ ĐÚNG: In nguyên bản: `${lcid}`, `${user.name}`, `LCID: {lcid}`, `chat?username`
  - Nếu bản thân chuỗi LCID lưu trong DB đã là "admin@lc" -> hiển thị đúng "admin@lc" (vì đây là ký tự gốc trong DB, không phải tiền tố tự chèn trong code).

# QUY CHUẨN VĂN PHONG GIAO DIỆN (UI)
- Tuyệt đối KHÔNG bê nguyên văn câu chữ giải thích, ghi chú trong ngoặc đơn của người dùng vào UI (ví dụ: người dùng giải thích `đồng (thỏi trong game)` thì nhãn UI chỉ hiển thị duy nhất là `Đồng`).
- Nhãn trên giao diện phải ngắn gọn, chuẩn thuật ngữ game, không dài dòng.
- Không dùng cụm từ kiểu AI như "hệ sinh thái", "thúc đẩy", "đột phá", "tối ưu hóa", "vượt trội", "hỗ trợ đắc lực", v.v. trong văn bản giao diện.
