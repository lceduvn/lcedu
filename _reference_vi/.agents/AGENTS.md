# Project Rules

- Khi viết code, sửa code bao gồm tính năng mới, sửa tính năng, ... (nhưng không bao gồm thêm bài kiểm tra mới trong LC Edu), bạn phải luôn tự động cập nhật số phiên bản duy nhất trong [version.ts](file:///d:/Project/WebSite/LCEdu/src/config/version.ts).
- Định dạng phiên bản: `ver:<năm (2025=0, 2026=1)>.<tháng>.<ngày>.<giờ><phút>`
  Ví dụ với ngày 22/07/2026 lúc 23:51 -> `ver:1.7.22.2351`
- **QUY TẮC CỐT LÕI VỀ NGÔN NGỮ NGUỒN (CHUYỂN HẲN SANG TYPESCRIPT)**:
  - **DỪNG HOÀN TOÀN VIỆC VIẾT CODE MỚI BẰNG FILE JAVASCRIPT (.js)**: 100% logic, tính năng mới, components, services, utils ĐỀU BẮT BUỘC viết bằng TypeScript (`.ts`, `.tsx`) trong thư mục `src/`.
  - **CÁC FILE .js CŨ**: Đã được loại bỏ khỏi luồng thực thi chính (bundle trực tiếp vào các module Vite). Không tiếp tục mở rộng hay gọi phụ thuộc runtime vào các file `.js` cũ. Mọi import nghiệp vụ phải qua module TypeScript tương ứng.

# QUY CHUẨN CHỌN ĐỀ / BÀI HỌC / DỮ LIỆU (SEARCHABLE PICKER MODAL)
- **Cấm dùng thẻ `<select>` thuần cho danh sách chọn đề, bài học, quiz, lớp học hoặc dữ liệu dài**: Mọi ô chọn mục từ hệ thống (chọn đề kiểm tra, chọn bài học, chọn Quiz LC, chọn lớp...) BẮT BUỘC phải hiển thị dưới dạng **khung nổi (Modal / Floating Panel)** có ô tìm kiếm realtime, danh sách cuộn hiển thị rõ tiêu đề và metadata (môn học, khối lớp, trạng thái), bấm để chọn và tự đóng khung. Đối với nhóm lựa chọn cố định ít phần tử (như khối lớp), ưu tiên dùng lưới nút bấm (Segmented Control / Button Grid) thay cho `<select>`.

# QUY CHUẨN CÔNG CỤ NHẬP LIỆU CHUẨN TOÀN HỆ THỐNG: NHẬP LIỆU LC (LCRichEditor / LCInputEditor)
- **Quy tắc bắt buộc**: Bất kỳ trang nào trong hệ thống LC Edu có ô nhập văn bản, soạn thảo nội dung (như đăng bài, bình luận, tin nhắn, soạn câu hỏi, ghi chú, trao đổi...) ĐỀU BẮT BUỘC phải dùng chung công cụ nhập liệu chuẩn của LC Edu mang tên **"Nhập liệu LC"** (`LCRichEditor`, alias `NhapLieuLC` / `LCInputEditor` tại `src/components/LCRichEditor.tsx`).
- **Tính năng cốt lõi bắt buộc tích hợp sẵn trong Nhập liệu LC**:
  1. **Markdown & LaTeX**: Hỗ trợ đầy đủ định dạng văn bản (đậm, nghiêng, gạch chân, code, danh sách) và công thức Toán inline `$LaTeX$` lẫn khối `$$LaTeX$$`.
  2. **Tag người dùng**: Hỗ trợ tag `@lcid` với menu gợi ý realtime.
  3. **Nút Upload Ảnh độc lập (ImgBB)**: Nút chọn ảnh riêng, tự động nén tối ưu sang WebP và tải trực tiếp lên lưu trữ đám mây ImgBB thông qua LC Edu API Key, tự động chèn cú pháp ảnh Markdown `![tên](url)`.
  4. **Nút Upload File độc lập (ImgBB)**: Nút chọn file riêng, hỗ trợ tất cả các định dạng tệp (PDF, Word docx, Excel xlsx, PowerPoint pptx, Text, Zip...), tự động kiểm soát dung lượng ở mức vừa phải (mặc định giới hạn tối đa 25MB để tránh file quá nặng) và lưu trữ an toàn trên ImgBB, chèn link file Markdown `📎 [tên_tệp](url)`.
- **Tuyệt đối không dùng thẻ `<textarea>` hay `<input type="text">` thô sơ** cho các vùng soạn thảo nội dung người dùng trên toàn hệ thống.

# QUY CHUẨN KHUNG NỔI CỠ LỚN DÙNG CHUNG (LCFLOATINGMODAL)
- Mọi tính năng cần hiển thị khung tương tác lớn trên màn hình (tương tự khung Trợ lý LCAI trên Navbar, trình chọn/tải ảnh ImgBB, trình duyệt tài nguyên...) BẮT BUỘC sử dụng component dùng chung `LCFloatingModal` tại `src/components/LCFloatingModal.tsx`.
- Không tự viết lại overlay/backdrop/modal thô sơ rời rạc ở từng component con để đảm bảo đồng bộ kích thước, bo góc (`rounded-3xl`), nền mờ (`backdrop-blur-sm`) và phím tắt `Esc` đóng khung.

# QUY ĐỊNH MÔI TRƯỜNG WEB & HOSTING (BẮT BUỘC TUYỆT ĐỐI)
- **Web thử nghiệm (Staging / Test)**: `https://lcedu-vn.web.app` (Firebase Hosting site: `lcedu-vn`). Khi triển khai bản thử nghiệm hoặc khi web thử nghiệm đang ở phiên bản thấp hơn, BẮT BUỘC deploy đồng bộ ngay lên site `lcedu-vn`.
- **Web chính thức (Production)**: `https://lceduvn.web.app` (Firebase Hosting site: `lceduvn`). Chỉ deploy lên site này khi người dùng yêu cầu deploy chính thức / production.
- **Quy tắc đồng bộ phiên bản Web thử nghiệm**: Bất cứ khi nào deploy web chính thức hoặc phát hiện web thử nghiệm (`lcedu-vn`) đang ở phiên bản thấp hơn mã nguồn/bản hiện tại, Agent phải tự động deploy cập nhật ngay lên cả web thử nghiệm `https://lcedu-vn.web.app` để đảm bảo môi trường thử nghiệm không bị tụt lại phía sau.
- **TUYỆT ĐỐI KHÔNG TẠO WEB KHÁC**: Không tự ý tạo thêm bất kỳ site nào, không tạo thêm preview channel hay domain nào khác ngoài 2 web cố định nêu trên.

# QUY CHUẨN ĐỊNH DANH, XÁC THỰC & CẤM THÔNG TIN ẢO (BẮT BUỘC TUYỆT ĐỐI)

### 0. Tài Khoản Kiểm Thử Của Agent (Test Account)
- **LCID**: `lcedu`
- **Email/Google**: `lcedu.vn@gmail.com`
- **Mật khẩu**: `03/06/25_LCEdu.vn`
- *Lưu ý*: Dùng tài khoản này khi Agent cần đăng nhập, xác thực hoặc kiểm thử các tính năng người dùng/hệ thống.

### 1. Cấm Tuyệt Đối Sử Dụng Thông Tin Ảo Trong Tất Cả Các Trường Hợp
- `lcedu.vn` KHÔNG phải là trang web và KHÔNG phải tên miền email của LC Edu. CẤM TUYỆT ĐỐI tự ý gắn đuôi email `@lcedu.vn` vào LCID, CodeID hay bất kỳ dữ liệu nào.
- Tuyệt đối CẤM sử dụng hoặc tạo lập thông tin ảo, email ảo, mock data hay placeholder giả lập trong hệ thống xác thực và cơ sở dữ liệu.
- CẤM TUYỆT ĐỐI TẠO DỮ LIỆU GIẢ / BÀI HỌC MẪU TRONG HỆ THỐNG: Không tự ý nhét bài học mẫu, đề thi mẫu (mock/sample data) vào /learn hay /exam. Khi người dùng tạo bài mới hoặc mở trang trống, phải để trống hoàn toàn (empty state), không được có sẵn dữ liệu giả lập.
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

# QUY TRÌNH KIỂM SOÁT SỨC KHỎE HỆ THỐNG & CÚ PHÁP ĐA NGÔN NGỮ (BẮT BUỘC TRƯỚC KHI BUILD/DEPLOY)
- **Hàm kiểm tra tự động**: Luôn chạy `npm run check` (hoặc `node tools/check_system_health.js`) trước mỗi lần build và deploy. Lệnh này đã được tích hợp tự động vào đầu lệnh `npm run build`.
- **Nội dung kiểm tra tự động bao gồm toàn bộ các loại code thường dùng trong hệ thống**:
  1. **JavaScript (.js, .mjs)**: Kiểm tra cú pháp AST bằng Node.js CLI (`node -c`), phát hiện ngay lập tức các lỗi `await` ngoài `async function`, thiếu/thừa ngoặc nhọn, cú pháp lỗi.
  2. **TypeScript & TSX (.ts, .tsx)**: Phân tích và biên dịch AST qua `esbuild.transformSync` (kiểm tra cú pháp JSX, generic types, import/export, cú pháp React 19).
  3. **HTML (.html)**: Quét toàn bộ file HTML host shell & portal, kiểm tra thẻ mở/đóng `<html>`, cân bằng các cặp thẻ `<script>` và `<style>`.
  4. **JSON cấu hình (.json)**: Kiểm tra cú pháp `JSON.parse` cho `package.json`, `firebase.json`, `tsconfig.json`, `database.rules.json`.
  5. **Tính toàn vẹn cấu hình**: Kiểm tra `EDU_CONFIG` và các trường Firebase trong `assets/js/config.js`.
  6. **Cân bằng cú pháp và phân quyền trong `firestore.rules`**.
  7. **Kiểm tra đồng bộ số phiên bản** giữa `assets/js/version.js` và `src/config/version.ts`.
- Nếu lệnh `npm run check` báo FAIL, Agent KHÔNG ĐƯỢC PHÉP deploy mà phải sửa dứt điểm lỗi cú pháp theo log chỉ báo.

# QUY CHUẨN TRANG TSX (REACT) & TÀI NGUYÊN DÙNG CHUNG
- Các trang ứng dụng chuyển đổi sang React / TSX (như Trang chủ, Khảo thí LC Edu, Cài đặt Setting):
  - **Không dùng script `nd-navbar.js` cũ**: Thay vào đó, sử dụng component React dùng chung `<Navbar />` từ `src/components/Navbar.tsx`.
  - **File HTML đóng vai trò Host Shell**: Nạp `<div id="root"></div>`, nạp các file nền tảng dùng chung từ `/assets/js/` (`config.js`, `firebase-init.js`, `canonical-auth.js`, `version.js`, `nd-accounts.js`, `cloudflare-storage.js`), nạp CSS bundle `/assets/<module>-dist/style.css` và JS bundle `/assets/<module>-dist/bundle.js`.
  - **Quản lý xác thực & phiên**: Tối ưu luồng đăng nhập / đăng xuất thông qua `window.canonicalAuth` (xác thực canonical, custom token), `window.LCAccounts` / `window.NDAccounts` (đa tài khoản Google-style) và Firebase Web SDK.
  - **Realtime**: Đồng bộ dữ liệu người dùng qua listener realtime (`onSnapshot` Firestore hoặc `onValue` Realtime Database).

# QUY CHUẨN AN TOÀN DỮ LIỆU & BẢO VỆ PHÂN QUYỀN DATABASE (BẮT BUỘC TUYỆT ĐỐI)
Để ngăn chặn triệt để lỗi không thể thêm/sửa/xóa dữ liệu, từ chối quyền (PERMISSION_DENIED) hoặc làm tê liệt các trang:
1. **Nguyên tắc "Đồng bộ Danh tính Auth UID và CodeID"**:
   - Khi ghi dữ liệu mới lên bất kỳ collection nào (như `status_posts`, `comments`, `direct_messages`, `quizzes`, `timetables`, `learn_lessons`...), luôn gửi kèm cả `authorUid` (hoặc `creatorUid`) lấy từ `auth.currentUser.uid` bên cạnh `authorCodeId`/`authorLcid`.
   - Trong `firestore.rules`, các hàm kiểm tra quyền tác giả (author/creator) KHÔNG ĐƯỢC chỉ so sánh duy nhất `resource.data.authorCodeId == request.auth.uid`, vì `request.auth.uid` là mã băm của Firebase Auth còn `authorCodeId` là chuỗi tuần tự `0000`, `0001`... Phải kiểm tra linh hoạt qua cả `authorUid`, `fbUid`, `getCodeIdByUid(request.auth.uid)` và tài khoản kiểm thử/quản trị (`0000`, `lcedu`).
2. **Nguyên tắc Sanitize Payload trước khi ghi vào Firestore**:
   - Firestore ném lỗi nghiêm trọng làm gãy hoàn toàn thao tác (`Function setDoc() called with invalid data. Unsupported field value: undefined`) nếu payload chứa bất kỳ trường nào có giá trị `undefined`.
   - Trước khi gọi `setDoc`, `addDoc`, `updateDoc`, mọi service BẮT BUỘC phải làm sạch object bằng hàm sanitize (lọc bỏ các key `undefined`, không serialize đối tượng `Blob`/`File` thuần).
3. **Quy chuẩn Rules cho Collection mới**:
   - Mọi collection hoặc subcollection mới tạo trong client code (ví dụ `direct_messages`, `friendships`, `teacher_verification_requests`...) ĐỀU BẮT BUỘC phải được khai báo tường minh trong [firestore.rules](file:///d:/Project/WebSite/LCEdu/firestore.rules).
   - Tuyệt đối không để collection phụ thuộc vào quy tắc ngầm định nếu thao tác đó đòi hỏi quyền đặc thù của người dùng hoặc admin.
4. **Không chặn quyền cập nhật hồ sơ của chính chủ và quản trị viên**:
   - Trong collection `users/{codeId}`, quyền cập nhật (`allow update`) phải cho phép Admin (`isCallerAdmin()`) thực hiện các thao tác quản trị (khóa, mở khóa, duyệt giáo viên) và cho phép chính chủ cập nhật thông tin cá nhân mà không bị cản trở bởi các điều kiện logic quá hẹp.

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

# QUY TẮC ĐỒNG BỘ ĐỐI XỨNG TÍNH NĂNG GIỮA CÁC TRANG CÓ MỐI LIÊN HỆ (FEATURE PARITY RULE)
- **Quy tắc bắt buộc**: Khi bất kỳ một trang nào được bổ sung, sửa đổi hoặc nâng cấp tính năng mới (ví dụ: đính kèm file tài liệu đề thi, phân chia mã đề variant, chế độ hiển thị file/interactive, liên kết bài học, cấu trúc ma trận, v.v.), Agent **BẮT BUỘC PHẢI NÂNG CẤP ĐỒNG THỜI TOÀN BỘ CÁC TRANG CÓ MỐI LIÊN HỆ VỚI NHAU** (chẳng hạn giữa trang Giáo viên `/teacher/exam`, Quản trị `/admin/exam`, Cổng khảo thí học sinh `/exam`, và Trình làm bài `/exam/?id=...`).
- **Mục tiêu**: Đảm bảo dữ liệu tạo ở một trang phải được đọc, hiển thị đầy đủ 100% tính năng và nhất quán tuyệt đối trên tất cả các trang liên quan, không để xảy ra tình trạng "trang tạo lưu được nhưng trang xem/làm bài bị rơi rụng tính năng hoặc không nạp được file đính kèm".
- **Các tầng dữ liệu cần đồng bộ đối xứng**:
  1. **Schema & Engine Parser**: Cả `parseExamAny`, `e:1.10.23.2329`, `e:0.0.0.0` và Firestore service phải luôn giữ và khôi phục trọn vẹn các trường mở rộng (`attachedDocument`, `examDisplayMode`, `examVariants`, `variantShuffleMode`, `linkedLessonId`, `linkedLessonTitle`, v.v.).
  2. **Trình chạy thử & Trình duyệt đề**: Mọi component Preview/Runner (như `RunnerTab`, `ExamInspectionModal`, `ExamReader`) phải được truyền đầy đủ props dữ liệu để kết xuất đúng file và đúng chế độ làm bài như môi trường thật.
  3. **Giao diện người dùng**: Các thẻ tệp, nút xem trước file, nút chuyển chế độ đề tệp/đề tương tác phải hoạt động đồng bộ trên cả trang quản trị, giáo viên lẫn học sinh.

# QUY CHUẨN VĂN PHONG GIAO DIỆN (UI)
- Tuyệt đối KHÔNG bê nguyên văn câu chữ giải thích, ghi chú trong ngoặc đơn của người dùng vào UI (ví dụ: người dùng giải thích `đồng (thỏi trong game)` thì nhãn UI chỉ hiển thị duy nhất là `Đồng`).
- Tuyệt đối KHÔNG tự ý chèn các đường link, đường dẫn URL (như `/admin/exam`, `/admin/learn`, `/teacher/exam`...) vào tiêu đề, banner hoặc nội dung văn bản hiển thị trên giao diện người dùng vì sẽ làm mất thẩm mỹ. Đường dẫn chỉ dùng cho `href` hoặc thuộc tính kỹ thuật, nhãn hiển thị phải là ngôn ngữ tự nhiên, trang nhã.
- Nhãn trên giao diện phải ngắn gọn, chuẩn thuật ngữ, không dài dòng.
- Không dùng cụm từ kiểu AI như "hệ sinh thái", "thúc đẩy", "đột phá", "tối ưu hóa", "vượt trội", "hỗ trợ đắc lực", v.v. trong văn bản giao diện.

# QUY CHUẨN THIẾT KẾ UI/UX HIỆN ĐẠI & LOẠI BỎ "AI SLOP"
- **Loại bỏ mẫu rập khuôn (Anti-Generic Mandate)**:
  - Cấm bố cục rập khuôn "Hero căn giữa + 3 card icon/emoji giống hệt nhau".
  - Ưu tiên bố cục Bento Grid hiện đại (chia ô bất đối xứng, bo góc lớn 16-24px, phân cấp nội dung trực quan).
  - Sử dụng chiều sâu không gian: Viền mảnh tinh tế (`border: 1px solid rgba(255,255,255,0.08)`), kính mờ `backdrop-filter: blur()`, ánh sáng ambient glow.
  - Dark Mode sang trọng: Không dùng màu đen thuần `#000000`, sử dụng tông than chì sẫm (`#0A0D14`, `#0D1117`, `#0F172A`).
- **Tính trọn vẹn của thành phần (Component Completeness)**:
  - Mọi nút, input, card bắt buộc có đầy đủ trạng thái: `default`, `hover`, `active`, `focus-visible`, `disabled`.
  - Luôn thiết kế trạng thái `Skeleton Shimmer` khi loading và `Empty state` khi không có dữ liệu.
- **Micro-interactions & Độ mượt mà**:
  - Transition mượt mà: `transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1)` (150ms - 250ms).
  - Phản hồi xúc giác thị giác: Nâng 2px khi hover (`translateY(-2px)`), scale nhẹ 0.98 khi click.
- **Accessibility (a11y)**:
  - Đảm bảo độ tương phản màu đạt chuẩn WCAG AA/AAA.
  - Icon button bắt buộc có `aria-label`.
  - Kích thước vùng chạm cảm ứng tối thiểu 44x44px.

# QUY TRÌNH BẮT BUỘC KHI CHỈNH SỬA GIAO DIỆN & TẠO TRANG MỚI (ASTRYX DESIGN SYSTEM PROTOCOL)
Hệ thống thiết kế chuẩn nguồn mở **Astryx** của Meta (`meta/astryx`) đã được tích hợp cục bộ tại `tools/astryx/`. Khi tạo mới trang hoặc chỉnh sửa, tái cấu trúc bất kỳ giao diện nào trong hệ thống LC Edu, Agent BẮT BUỘC phải tuân thủ quy trình sau:

### 1. Nguyên Tắc Thiết Kế Từ Mẫu Cấu Trúc (Templates Over Scratch)
- **Cấm tạo trang hoàn toàn từ hư vô (Never build from scratch)**: Bắt buộc tham khảo bộ khung mẫu và cấu trúc bố cục chuẩn của Astryx (`tools/astryx/packages/core/src/` và các template mẫu):
  - Khung ứng dụng: Luôn giữ kiến trúc AppShell thống nhất (`Navbar` cố định, viewport chính cuộn mượt, Bento / Section grid).
  - Phân vùng bố cục: Phân tách rõ header, side panel/sidebar (nếu có), main feed, action bar và detail view.
  - Phối hợp thành phần: Layout không dùng các thẻ `<div>` lồng nhau vô nghĩa không mục đích; sử dụng cấu trúc container có độ rộng giới hạn (`max-w-* mx-auto`), spacing/gap nhất quán.

### 2. Tiêu Chuẩn Thành Phần & Quy Ước Đặt Tên (Astryx Component Conventions)
- **Tham chiếu Component Library (`tools/astryx/packages/core/src/`)**: Trước khi thiết kế một component tương tác (Modal, Drawer, Dialog, DropdownMenu, Tabs, Toast, Tooltip, EmptyState, CommandPalette, Breadcrumbs, SegmentedControl...), hãy tra cứu component tương ứng trong thư mục `tools/astryx/packages/core/src/` để kế thừa logic, ARIA semantics, state transitions và layout props.
- **Quy ước Props chuẩn mực**:
  - Nút bấm, nhãn, tab, badge nhận chuỗi hiển thị qua prop tường minh (hoặc thẻ nhãn).
  - Thuộc tính boolean kiểm soát trạng thái phải bắt đầu bằng `is` hoặc `has` (ví dụ: `isOpen`, `isDisabled`, `isLoading`, `hasBorder`, `hasBackdrop`).
  - Mọi form control / ô nhập dữ liệu phải nhận `value` và `onChange` đồng bộ 2 chiều (controlled components).
  - Dữ liệu dạng bảng/danh sách dày đặc (dense data): Ưu tiên hiển thị theo dòng (Table, List/Item, Divider) thay vì bọc từng dòng thành các Card rời rạc gây rối mắt. Badge chỉ sử dụng cho số đếm, chỉ số định lượng hoặc tag trạng thái ngắn.

### 3. Tự Kiểm Tra Giao Diện Trước Khi Bàn Giao (Self-Check & Visual Polish)
- **Quy chuẩn Style & Token**:
  - Không hardcode các mã màu hex ngẫu nhiên (`#123456`) rải rác trong style inline. Phải dùng hệ thống màu chuẩn mực của Tailwind CSS (hoặc token CSS) có phân cấp rõ: primary, secondary, slate/zinc, surface, border, accent.
  - Kiểm tra trạng thái rỗng (`EmptyState`) khi không có dữ liệu: bắt buộc có icon minh họa, tiêu đề gợi ý rõ ràng và nút hành động kêu gọi (CTA).
  - Đảm bảo đầy đủ trạng thái Skeleton / Shimmer khi dữ liệu đang được tải, không để giật layout (layout shift / CLS).
  - Mọi nút bấm tương tác dạng icon đều phải có `aria-label` hoặc tooltip hỗ trợ người khiếm thị.

# QUY ĐỊNH LƯU TRỮ TÀI LIỆU & SẢN PHẨM KHÔNG THUỘC WEB (THƯ MỤC DOCUMENTS/)
- **Thư mục quy chuẩn `documents/`**: Chuyên chứa thuần túy các sản phẩm tài liệu, ấn phẩm văn phòng hoàn chỉnh như báo cáo nghiên cứu khoa học kỹ thuật (KHKT), phiếu khảo sát, hướng dẫn sử dụng, file văn bản (`.docx`, `.pdf`, `.txt`, `.xlsx`...).
- **Quy tắc phân định Code & Tài liệu**:
  - Tuyệt đối **KHÔNG** để bất kỳ file mã nguồn, file script (`.py`, `.js`, `.ts`...) nào bên trong thư mục `documents/`. Thư mục này chỉ phục vụ người đọc và lưu trữ ấn phẩm tài liệu thuần túy.
  - Các script Python/Node chuyên dùng để sinh, chuyển đổi hoặc xử lý tài liệu phải được đặt tại `tools/doc_generators/`.
- Tuyệt đối không để các file tài liệu, báo cáo hay file văn phòng nằm rải rác ngoài thư mục gốc (root) của dự án.

# QUY CHUẨN ĐƯỜNG DẪN THẬT ĐẦY ĐỦ (FULL URL RULE)
- Mọi đường link chèn trong tài liệu hướng dẫn, nội dung văn bản, email, thông báo, hoặc các trang hiển thị cho người dùng ĐỀU BẮT BUỘC phải viết dạng đường dẫn thật đầy đủ: `https://lceduvn.web.app/<link>` (ví dụ: `https://lceduvn.web.app/exam`, `https://lceduvn.web.app/learn`, `https://lceduvn.web.app/teacher/class`).
- Tuyệt đối **KHÔNG** dùng link rút gọn kiểu `/<link>` (như `/exam`, `/learn`, `/admin`) trong nội dung tài liệu hay giao diện hướng dẫn người dùng.

# QUY TẮC GHI NHẬN DANH MỤC TÍNH NĂNG & CẬP NHẬT HƯỚNG DẪN SỬ DỤNG
- Mỗi khi phát triển **tính năng mới** hoặc **cập nhật/nâng cấp tính năng hiện có**, Agent BẮT BUỘC phải liệt kê và mô tả cụ thể vào [FEATURE_CATALOG.md](file:///d:/Project/WebSite/LCEdu/FEATURE_CATALOG.md) với đầy đủ 5 trường:
  1. **Link**: Đường dẫn thật đầy đủ dạng `https://lceduvn.web.app/<link>`.
  2. **Tên tính năng**: Tên ngắn gọn, đúng thuật ngữ giao diện.
  3. **Cách sử dụng**: Mô tả rõ các bước thao tác, nút bấm, phím tắt hoặc thông số liên quan.
  4. **Lưu ý (nếu có)**: Điều kiện sử dụng, giới hạn dung lượng/quyền truy cập, hoặc mẹo thao tác.
  5. **Mã phiên bản**: Số phiên bản `ver:...` tương ứng tại thời điểm thêm/cập nhật.
- Khi người dùng yêu cầu bổ sung vào tài liệu hướng dẫn sử dụng ([HUONG_DAN_SU_DUNG_LC_EDU.docx](file:///d:/Project/WebSite/LCEdu/documents/HUONG_DAN_SU_DUNG_LC_EDU.docx)), Agent phải thực hiện tự động theo quy trình chuẩn sau:
  1. **Nguồn dữ liệu**: Đọc [FEATURE_CATALOG.md](file:///d:/Project/WebSite/LCEdu/FEATURE_CATALOG.md), [PROGRESS.md](file:///d:/Project/WebSite/LCEdu/PROGRESS.md) và [version.ts](file:///d:/Project/WebSite/LCEdu/src/config/version.ts) để lấy toàn bộ tính năng mới, tính năng cập nhật và mã phiên bản hiện tại; đối chiếu thông số kỹ thuật, tên nút và phím tắt trực tiếp từ mã nguồn.
  2. **Chụp ảnh & Chú thích trực quan**: Dùng `npm run dev` + `puppeteer` (tài khoản `lcedu`, kích thước `1440x900`) để chụp ảnh giao diện mới/thay đổi; trích xuất tọa độ DOM (`getBoundingClientRect()`) và dùng `Pillow` vẽ khung khoanh vùng, mũi tên chỉ hướng, vòng tròn số thứ tự (`1, 2, 3...`) bám sát từng nút/vùng thao tác, sau đó kiểm tra trực quan để đảm bảo không lệch.
  3. **Biên soạn DOCX (`python-docx`)**: Giữ cấu trúc **Trang bìa & Bảng tổng hợp** → **Công cụ dùng chung & Phím tắt hệ thống** (hướng dẫn 1 lần đầy đủ cho `LCRichEditor` và các thành phần dùng chung) → **Phần I: Học sinh** → **Phần II: Giáo viên** → **Phần III: Quản trị viên (Admin & Owner)**. Mọi đường link phải dùng URL đầy đủ `https://lceduvn.web.app/<link>`.
  4. **Kiểm tra & Bàn giao**: Kiểm tra tự động không còn link rút gọn trong file `.docx` và cập nhật [PROGRESS.md](file:///d:/Project/WebSite/LCEdu/PROGRESS.md).



