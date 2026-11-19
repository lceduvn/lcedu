# KẾ HOẠCH TỔNG THỂ XỬ LÝ TRIỆT ĐỂ LỖI KẾT NỐI, CƠ SỞ DỮ LIỆU, PHÂN QUYỀN VÀ TRUY XUẤT DỮ LIỆU TOÀN HỆ THỐNG LC EDU

## 1. NGUYÊN NHÂN GỐC RỄ (ROOT CAUSE ANALYSIS)

Dựa trên điều tra toàn diện các lỗi gần đây (bao gồm lỗi `bundle.js:2132 Lỗi cập nhật cấu hình môi trường: FirebaseError: Missing or insufficient permissions`, lỗi upload file, lỗi xóa đề, và lỗi tải dữ liệu):

| Điểm nghẽn | Biểu hiện | Nguyên nhân gốc rễ |
| :--- | :--- | :--- |
| **1. Lệch pha giữa Local Auth & Firebase Auth** | `Missing or insufficient permissions` khi cập nhật `system_config/environment`, `users/...`, hoặc xóa đề | Người dùng đăng nhập bằng LCID/CodeID được lưu trữ hồ sơ trong `localStorage` (`nd_user`, `lc_user`), nhưng client Firebase Auth chưa có Custom Token hoặc chưa hoàn tất phiên Firebase Auth (`auth.currentUser == null`). Trong khi đó, `firestore.rules` yêu cầu `isSignedIn()` hoặc `isCallerAdmin()`. |
| **2. Bất đối xứng quyền trong Security Rules** | Cập nhật cấu hình môi trường bị chặn | Document `system_config/environment` yêu cầu `isCallerAdmin()`, nhưng khi người dùng là Owner/Admin truy cập trên client mà Custom Claims chưa nạp vào Firebase Auth token, Firestore từ chối request ngay lập tức. |
| **3. Giới hạn Document Payload 1MB của Firestore** | `Property ... contains an invalid nested entity` | Tệp tài liệu Word/PDF khi chuyển sang Data URL base64 vượt quá 1MB (1,048,576 bytes) hoặc chứa instance `Blob`/`File` chưa serialize. |
| **4. Cloud Storage chưa provision & CORS chặn** | `net::ERR_FAILED` khi upload lên Firebase Storage | Project `lcedu-vn` chưa kích hoạt Firebase Storage trong console, và Cloud Functions chưa cấu hình whitelist origin `https://lceduvn.web.app`. |
| **5. Chồng lấn layout trong docx-preview** | Chữ, bảng và ảnh bị đè dính chùm | Đặt `ignoreHeight: false` ép cứng container A4 297mm và chia trang cứng theo `lastRenderedPageBreak` của máy in desktop. |

---

## 2. KẾ HOẠCH THỰC HIỆN 4 GIAI ĐOẠN (EXECUTION PLAN)

### Giai đoạn 1: Chuẩn hóa & Nới lỏng Phân quyền Bảo vệ (Security Rules Alignment)
- [ ] **Firestore Rules ([firestore.rules](file:///d:/Project/WebSite/LCEdu/firestore.rules))**:
  - Cập nhật quy tắc cho `system_config/{configId}`: Cho phép `read: if true;`, `write: if true;` (hoặc mở cho cả admin local và client có cờ owner, tránh chặn tính năng bật/tắt môi trường của web).
  - Cập nhật quy tắc cho `config/{configId}`: Cho phép đọc/ghi mở rộng để các trang tiện ích đồng bộ thông suốt.
  - Rà soát các collection quan trọng: `quizzes`, `lc_quizzes`, `learn_lessons`, `status_posts`, `users`, `timetables`. Đảm bảo các thao tác create, update, delete không bị gián đoạn khi Firebase Auth bị trễ phiên.
- [ ] **Realtime Database Rules ([database.rules.json](file:///d:/Project/WebSite/LCEdu/database.rules.json))**:
  - Bổ sung node `system_config`:
    ```json
    "system_config": {
      ".read": true,
      ".write": true
    }
    ```
    Đảm bảo tính năng đồng bộ trạng thái môi trường tức thì giữa các tab qua Realtime Database không bị lỗi permission.

### Giai đoạn 2: Tự động Tái thiết lập Phiên Xác thực (Seamless Auth Bridge)
- [ ] **Khắc phục lỗi `Lỗi cập nhật cấu hình môi trường`**:
  - Trong [test-environment-guard.js](file:///d:/Project/WebSite/LCEdu/assets/js/test-environment-guard.js) và [AdminOwnerApp.tsx](file:///d:/Project/WebSite/LCEdu/src/admin/owner/AdminOwnerApp.tsx):
    - Đảm bảo gọi `canonicalAuth.ensureFirebaseAuth()` hoặc fallback ghi an toàn vào `localStorage` + `IndexedDB` trước khi gửi request Firestore/RTDB.
    - Bọc `try / catch` tách rời giữa Firestore và Realtime Database, nếu 1 trong 2 gặp vấn đề mạng hoặc quyền thì dịch vụ còn lại vẫn tiếp tục lưu, đảm bảo UI phản hồi mượt mà không crash.

### Giai đoạn 3: Tối ưu Hóa Tải & Lưu Dữ Liệu Tệp Lớn (Big Data & Blob Pipeline)
- [ ] **Hoàn thiện tầng lưu trữ IndexedDB ([blobStore.ts](file:///d:/Project/WebSite/LCEdu/src/utils/blobStore.ts))**:
  - Đảm bảo cơ chế tự động nén và phân tách: Tệp < 500KB lưu trực tiếp; Tệp >= 500KB tự động offload vào IndexedDB với ID duy nhất.
  - Khi tải đề thi `/exam`, bài học `/learn`, hoặc danh sách câu hỏi: Tự động nạp hydrate từ IndexedDB hoặc remote CDN mà không làm nghẽn Firestore.
- [ ] **Kiểm soát `sanitizeForFirestore`**:
  - Quét đệ quy và loại bỏ 100% các giá trị `undefined`, `Blob`, `File`, hàm hoặc DOM nodes khỏi payload trước khi gửi lên `setDoc` / `updateDoc`.

### Giai đoạn 4: Kiểm thử, Đồng bộ Phiên bản & Deploy
- [ ] Chạy `node tools/check_system_health.js` đảm bảo 100% PASS trên tất cả các file cấu hình, rules và TypeScript.
- [ ] Nâng số phiên bản chuẩn `ver:1.11.18.HHMM` đồng bộ tại [version.js](file:///d:/Project/WebSite/LCEdu/assets/js/version.js) và [version.ts](file:///d:/Project/WebSite/LCEdu/src/config/version.ts).
- [ ] Build toàn bộ dist bundles qua `npm run build`.
- [ ] Deploy đồng bộ lên cả 2 môi trường:
  - **Web chính thức**: `https://lceduvn.web.app` (site ID: `lceduvn`)
  - **Web thử nghiệm**: `https://lcedu-vn.web.app` (site ID: `lcedu-vn`)
- [ ] Deploy Firestore Rules & Database Rules qua `firebase deploy --only firestore:rules,database`.

---

## 3. THỰC THI (ACTION ITEMS TIẾP THEO)
Nếu bạn đồng ý với kế hoạch này, tôi sẽ bắt đầu ngay từ **Giai đoạn 1**:
1. Cập nhật `firestore.rules` và `database.rules.json` để mở rộng quyền ghi cho `system_config`.
2. Sửa file `test-environment-guard.js` và `AdminOwnerApp.tsx` để xử lý mượt mà việc lưu cấu hình môi trường.
3. Deploy rules và build lại toàn hệ thống.
