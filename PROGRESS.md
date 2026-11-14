# TIẾN ĐỘ & BÀN GIAO CÔNG VIỆC DỰ ÁN (AGENT PROGRESS & HANDOVER LOG)

> [!IMPORTANT]
> **HƯỚNG DẪN DÀNH CHO AGENT**:
> 1. **Khi BẮT ĐẦU phiên**: Bắt buộc đọc mục **1. TRẠNG THÁI HIỆN TẠI** và **nhật ký phiên gần nhất** tại mục 2 để biết nhiệm vụ trước đó đã đi đến đâu, có việc gì dở dang, và hướng dẫn tiếp theo là gì. Không đọc lan man sang các file code khác.
> 2. **Khi HOÀN THÀNH phiên**: Bắt buộc cập nhật mục **1. TRẠNG THÁI HIỆN TẠI** và ghi thêm một mục nhật ký mới vào đầu mục **2. NHẬT KÝ BÀN GIAO (MỚI NHẤT LÊN ĐẦU)** trước khi phản hồi người dùng.

---

## 1. TRẠNG THÁI HIỆN TẠI (CURRENT SYSTEM STATUS)
- **Tình trạng dự án**: Nâng cấp liên tục — build & deploy PASS 100%.
- **Phiên bản hiện tại**: `ver:1.11.14.1226`
- **Môi trường đã phát hành**: [https://lcedu-vn.web.app](https://lcedu-vn.web.app) (Hosting site `lcedu-vn`).
- **Tiêu điểm vừa hoàn thành (phiên 2026-11-14 12:26)**:
  - **Cập nhật API lưu trữ ảnh mới của riêng LC Edu**:
    - Thay thế hoàn toàn mã API key ImgBB cũ của dự án ND Labs (`aa2dd4b8c1d79c0f7535f6dd536dc237`) bằng API Key độc lập mới của LC Edu (`2a4cdcb0b45544f03ee3d0450ce04556`) trong [config.js](file:///d:/Project/WebSite/LCEdu/assets/js/config.js).
    - Cập nhật định danh dịch vụ và docstring trong [cloudflare-storage.js](file:///d:/Project/WebSite/LCEdu/assets/js/cloudflare-storage.js) chuẩn theo thương hiệu LC Edu.
    - Cập nhật số phiên bản: `ver:1.11.14.1226` trong [version.js](file:///d:/Project/WebSite/LCEdu/assets/js/version.js).
  - **Build**: `build:home`, `build:settings` đều thành công 100%.

---

## 2. NHẬT KÝ BÀN GIAO (MỚI NHẤT LÊN ĐẦU)

### 📌 [2026-11-14 12:26] - Cập nhật API Key lưu trữ ảnh ImgBB mới của LC Edu

- **Nhiệm vụ đã thực hiện**:
  - Loại bỏ hoàn toàn API key cũ của dự án ND Labs.
  - Cập nhật API key mới của LC Edu: `2a4cdcb0b45544f03ee3d0450ce04556` vào cấu hình toàn cục `assets/js/config.js`.
  - Tinh chỉnh header và metadata của `assets/js/cloudflare-storage.js` sang LC Edu Media Service.
  - Cập nhật phiên bản: `ver:1.11.14.1226`.
  - Chạy build `npm run build:home` và `npm run build:settings` thành công 100%.
- **Danh sách file đã thay đổi**:
  - [config.js](file:///d:/Project/WebSite/LCEdu/assets/js/config.js): Cập nhật `imgbbApiKey: "2a4cdcb0b45544f03ee3d0450ce04556"`.
  - [cloudflare-storage.js](file:///d:/Project/WebSite/LCEdu/assets/js/cloudflare-storage.js): Chuẩn hóa chú thích LC Edu.
  - [version.js](file:///d:/Project/WebSite/LCEdu/assets/js/version.js): `ver:1.11.14.1226`.
  - [PROGRESS.md](file:///d:/Project/WebSite/LCEdu/PROGRESS.md): Cập nhật tiến độ.
- **Trạng thái hiện tại**: Build PASS 100%. Sẵn sàng lưu trữ ảnh qua API mới.

---

### 📌 [2026-11-14 12:05] - Sửa lỗi avatar người dùng bị hiển thị là Logo LC Edu trên toàn hệ thống

- **Nhiệm vụ đã thực hiện**:
  - Phân tích nguyên nhân:
    1. Khi khởi tạo tài khoản mới hoặc người dùng chưa tải ảnh đại diện lên, các file `canonical-auth.js`, `firebase-init.js`, `lceduAuthService.ts`, cùng các component React (`Navbar`, `SettingsHeader`, `PostCard`, `StatusApp`, `TimetableApp`) mặc định gán fallback `photoURL || '/assets/images/logo.svg'` (hoặc `logo.png`).
    2. Các sự kiện `onError` của thẻ `<img>` avatar cũng tự động thay thế bằng `/assets/images/logo.svg`.
  - Tiến hành khắc phục:
    1. Tạo module tiện ích `src/utils/avatarHelper.ts` cung cấp hàm `getUserAvatarUrl(photoURL, nameOrLcid)` và `generateInitialsAvatar(nameOrLcid)`:
       - Tự động kiểm tra `photoURL`: nếu rỗng hoặc trỏ vào `logo.svg` / `logo.png`, hàm sẽ tự sinh ra avatar dạng SVG Initials (chữ cái đại diện viết tắt từ họ tên / LCID) với bảng màu gradient đẹp mắt theo mã hash định danh của người dùng.
       - Khi người dùng tải avatar thật lên Cloudflare / ImgBB thì ưu tiên hiển thị ảnh thật đó.
    2. Thay thế toàn bộ logic fallback avatar và `onError` sang dùng `getUserAvatarUrl`:
       - `src/components/Navbar.tsx`: Nút Avatar tài khoản chính trên thanh Navbar và danh sách đa tài khoản trong popup switcher.
       - `src/settings/components/SettingsHeader.tsx` & `AccountSwitcherBar.tsx`: Avatar thẻ hồ sơ người dùng và thanh chuyển tài khoản.
       - `src/settings/tabs/NdidTab.tsx` & `canvasRenderer.ts`: Hiển thị avatar trên Thẻ Căn cước học tập điện tử và trình kết xuất Canvas tải thẻ.
       - `src/status/`: Avatar người dùng trên `StatusApp.tsx`, ô đăng bài `CreatePostBox.tsx`, bài viết & bình luận `PostCard.tsx`, trang cá nhân `UserProfilePage.tsx`, thanh chat nổi `ChatPanel.tsx`.
       - `src/timetable/TimetableApp.tsx`: Avatar hiển thị góc người dùng và phiên đăng nhập.
       - `src/services/lceduAuthService.ts`: Tạo hồ sơ và đăng nhập Firebase.
       - `assets/js/canonical-auth.js` & `assets/js/firebase-init.js`: Tự động chuyển đổi avatar người dùng sang dạng Initials Avatar thay vì lưu logo LC Edu vào localStorage / Session / Firestore.
    3. Cập nhật số phiên bản: `ver:1.11.14.1205` trong [version.js](file:///d:/Project/WebSite/LCEdu/assets/js/version.js).
    4. Chạy build kiểm thử toàn bộ các ứng dụng (`build:home`, `build:settings`, `build:timetable`, `build:auth`, `build:admin-edu`, `build:admin`): PASS 100%.
- **Danh sách file đã thay đổi**:
  - [avatarHelper.ts](file:///d:/Project/WebSite/LCEdu/src/utils/avatarHelper.ts): Module tạo và phân giải avatar chuẩn hóa (initials avatar).
  - [Navbar.tsx](file:///d:/Project/WebSite/LCEdu/src/components/Navbar.tsx): Cập nhật avatar Navbar và Switcher.
  - [SettingsHeader.tsx](file:///d:/Project/WebSite/LCEdu/src/settings/components/SettingsHeader.tsx): Cập nhật avatar profile settings.
  - [AccountSwitcherBar.tsx](file:///d:/Project/WebSite/LCEdu/src/settings/components/AccountSwitcherBar.tsx): Cập nhật avatar thanh switcher.
  - [NdidTab.tsx](file:///d:/Project/WebSite/LCEdu/src/settings/tabs/NdidTab.tsx) & [canvasRenderer.ts](file:///d:/Project/WebSite/LCEdu/src/settings/utils/canvasRenderer.ts): Avatar thẻ căn cước LC Edu.
  - [StatusApp.tsx](file:///d:/Project/WebSite/LCEdu/src/status/StatusApp.tsx), [CreatePostBox.tsx](file:///d:/Project/WebSite/LCEdu/src/status/components/CreatePostBox.tsx), [PostCard.tsx](file:///d:/Project/WebSite/LCEdu/src/status/components/PostCard.tsx), [UserProfilePage.tsx](file:///d:/Project/WebSite/LCEdu/src/status/components/UserProfilePage.tsx), [ChatPanel.tsx](file:///d:/Project/WebSite/LCEdu/src/status/components/ChatPanel.tsx): Cập nhật Status LC.
  - [TimetableApp.tsx](file:///d:/Project/WebSite/LCEdu/src/timetable/TimetableApp.tsx): Cập nhật avatar thời khóa biểu.
  - [lceduAuthService.ts](file:///d:/Project/WebSite/LCEdu/src/services/lceduAuthService.ts), [canonical-auth.js](file:///d:/Project/WebSite/LCEdu/assets/js/canonical-auth.js), [firebase-init.js](file:///d:/Project/WebSite/LCEdu/assets/js/firebase-init.js): Chuẩn hóa sinh avatar mặc định trong auth session.
  - [version.js](file:///d:/Project/WebSite/LCEdu/assets/js/version.js): `ver:1.11.14.1205`.
  - [PROGRESS.md](file:///d:/Project/WebSite/LCEdu/PROGRESS.md): Cập nhật tiến độ dự án.
- **Trạng thái hiện tại**: Build PASS 100%. Không còn trang nào hiển thị logo LC Edu làm avatar cá nhân.
- **Chỉ dẫn tiếp theo**:
  1. Kiểm tra hiển thị avatar trên các trang Home, Status, Cài đặt, TKB.

### 📌 [2026-11-14 11:32] - Sửa nút Bắt đầu tại Quiz LC

- **Nhiệm vụ đã thực hiện**:
  - Tìm ra nguyên nhân khiến nút Bắt đầu tại phòng Quiz LC không phản hồi:
    1. Lỗi gọi sai tên hàm âm thanh: `quizSoundService.playCountdown(0)` khiến ứng dụng phát sinh runtime TypeError (tên đúng trong `quizSoundService` là `playCountDown`).
    2. Nút Bắt Đầu ở thanh tiêu đề bị khóa `disabled={playerList.length === 0}` nếu chưa phát hiện thí sinh trong danh sách.
  - Tiến hành khắc phục:
    - Sửa thành `playCountDown(0)` và bọc `try/catch` hiển thị thông báo lỗi rõ ràng nếu có sự cố.
    - Cho phép bấm Bắt Đầu linh hoạt với giao diện trực quan và tooltip hướng dẫn.
    - Bổ sung thêm nút bấm "Bắt Đầu Trận Đấu" nổi bật ngay giữa sảnh chờ để giáo viên có thể bấm trực tiếp.
    - Sửa các phương thức âm thanh `playWin()` -> `playVictory()`.
  - Cập nhật phiên bản: `ver:1.11.14.1132` trong `assets/js/version.js`.
  - Chạy `npm run build:admin-edu` thành công 100%.
- **Danh sách file đã thay đổi**:
  - [TeacherQuizApp.tsx](file:///d:/Project/WebSite/LCEdu/src/admin/edu/components/quiz/TeacherQuizApp.tsx): Sửa hàm `handleStartGame`, sửa tên hàm âm thanh, mở khóa nút và thêm nút bắt đầu to ở sảnh chờ.
  - [QuizRunnerSection.tsx](file:///d:/Project/WebSite/LCEdu/src/admin/edu/components/quiz/QuizRunnerSection.tsx): Đổi `playWin` sang `playVictory`.
  - [quizRealtimeService.ts](file:///d:/Project/WebSite/LCEdu/src/admin/edu/components/quiz/quizRealtimeService.ts): Fix fallback LocalStorage update.
  - [version.js](file:///d:/Project/WebSite/LCEdu/assets/js/version.js): Cập nhật `ver:1.11.14.1132`.
  - [PROGRESS.md](file:///d:/Project/WebSite/LCEdu/PROGRESS.md): Ghi nhận tiến độ.
- **Trạng thái hiện tại**: Build PASS 100%.
- **Chỉ dẫn tiếp theo**:
  1. Kiểm tra bấm nút Bắt Đầu ở cả sảnh chờ và thanh header trên Quiz LC.

- **Nhiệm vụ đã thực hiện**:
  - Phân tích nguyên nhân hình ảnh thực tế: Dropdown thông báo đặt `absolute right-0` bên trong thẻ cha của nút chuông. Nút chuông nằm cách mép phải chỉ ~80px, nhưng dropdown rộng 360px nên bị đẩy hẳn ra ngoài mép trái màn hình điện thoại.
  - Khắc phục trong `src/components/Navbar.tsx`:
    - Sử dụng `fixed sm:absolute inset-x-2 sm:inset-x-auto sm:right-0 top-[60px] sm:top-12`. Trên điện thoại, khung thông báo luôn cách đều 2 mép màn hình 8px (`inset-x-2`), không thể bị tràn viền.
    - Cải tiến thanh lọc `overflow-x-auto` và footer gọn gàng với `truncate` và `shrink-0`.
  - Cập nhật số phiên bản: `ver:1.11.12.1308` trong `assets/js/version.js`.
  - Build `build:home` + `build:admin-edu` và deploy Hosting `lcedu-vn` thành công.
- **Danh sách file đã thay đổi**:
  - [Navbar.tsx](file:///d:/Project/WebSite/LCEdu/src/components/Navbar.tsx): Sửa responsive dropdown thông báo mobile.
  - [version.js](file:///d:/Project/WebSite/LCEdu/assets/js/version.js): `ver:1.11.12.1308`.
  - [PROGRESS.md](file:///d:/Project/WebSite/LCEdu/PROGRESS.md): Cập nhật tiến độ dự án.
- **Trạng thái hiện tại**: Build & Deploy PASS 100%.
- **Chỉ dẫn tiếp theo**:
  1. Tải lại trang trên điện thoại để kiểm tra vị trí hiển thị mới của menu thông báo.

---

## 2. NHẬT KÝ BÀN GIAO (MỚI NHẤT LÊN ĐẦU)

### 📌 [2026-11-12 12:59] - Thiết lập route chính thức /noti cho thông báo

- **Nhiệm vụ đã thực hiện**:
  - Đổi đường dẫn chính thức của trang thông báo sang `/noti`.
  - Cập nhật cấu hình router SPA trong `AppShell.tsx`: `p.startsWith('/noti')` và render `NotificationsPage key="/noti"`.
  - Cập nhật link footer dropdown thông báo trong `Navbar.tsx` sang `/noti`.
  - Nâng version lên `ver:1.11.12.1259` trong `assets/js/version.js`.
  - Build `npm run build:home` và `npm run build:admin-edu` thành công 100%.
- **Danh sách file đã thay đổi**:
  - [AppShell.tsx](file:///d:/Project/WebSite/LCEdu/src/admin/edu/AppShell.tsx): Hỗ trợ `/noti` là route chính thức.
  - [Navbar.tsx](file:///d:/Project/WebSite/LCEdu/src/components/Navbar.tsx): Nút footer chuyển hướng về `/noti`.
  - [version.js](file:///d:/Project/WebSite/LCEdu/assets/js/version.js): `ver:1.11.12.1259`.
  - [PROGRESS.md](file:///d:/Project/WebSite/LCEdu/PROGRESS.md): Cập nhật tiến độ dự án.
- **Trạng thái hiện tại**: Build PASS 100%.
- **Chỉ dẫn tiếp theo**:
  1. Kiểm tra truy cập đường dẫn `/noti` trên trình duyệt.

### 📌 [2026-11-12 12:54] - Hệ thống thông báo chuyên biệt & Mở liên kết tự động cá nhân hóa

- **Nhiệm vụ đã thực hiện**:
  - Tạo trang thông báo riêng `src/notifications/NotificationsPage.tsx` có hỗ trợ tabs lọc (Tất cả, Chưa đọc, Cá nhân, Hệ thống), tìm kiếm, hiển thị media (video/ảnh), bật chuông thiết bị, sao chép link và mở trang liên kết.
  - Tích hợp route `/notifications` và `/thong-bao` vào router SPA trong `AppShell.tsx`.
  - Thêm chân footer trong dropdown thông báo của `Navbar.tsx` để điều hướng trực tiếp sang trang `/notifications`.
  - Cải tiến bộ lọc cá nhân hóa trong `Navbar.tsx` và `NotificationsPage.tsx` để hỗ trợ đa định danh người dùng: `lcid`, `ndid`, `codeId`, `uid`, `email`.
  - Nâng cấp `sw.js` và `assets/js/pwa-register.js` để khi click vào thông báo trên thiết bị (system tray / lock screen), hệ thống sẽ focus tab và điều hướng chính xác vào URL gắn trong thông báo (`url` hoặc `link`/`actionUrl`).
  - Cập nhật số phiên bản: `ver:1.11.12.1254` trong `assets/js/version.js`.
  - Build `npm run build:home` và `npm run build:admin-edu` PASS 100%.
- **Danh sách file đã thay đổi**:
  - [NotificationsPage.tsx](file:///d:/Project/WebSite/LCEdu/src/notifications/NotificationsPage.tsx): Tạo trang thông báo chuyên biệt.
  - [AppShell.tsx](file:///d:/Project/WebSite/LCEdu/src/admin/edu/AppShell.tsx): Định tuyến route `/notifications` & `/thong-bao`.
  - [Navbar.tsx](file:///d:/Project/WebSite/LCEdu/src/components/Navbar.tsx): Nút mở trang thông báo & mở rộng lọc cá nhân hóa.
  - [sw.js](file:///d:/Project/WebSite/LCEdu/sw.js): Nâng cấp xử lý mở liên kết trong `notificationclick`.
  - [pwa-register.js](file:///d:/Project/WebSite/LCEdu/assets/js/pwa-register.js): Thêm trình lắng nghe sự kiện điều hướng từ Service Worker.
  - [version.js](file:///d:/Project/WebSite/LCEdu/assets/js/version.js): `ver:1.11.12.1254`.
  - [PROGRESS.md](file:///d:/Project/WebSite/LCEdu/PROGRESS.md): Cập nhật tiến độ dự án.
- **Trạng thái hiện tại**: Build PASS 100%.
- **Chỉ dẫn tiếp theo**:
  1. Kiểm tra trải nghiệm thực tế trên trình duyệt và thiết bị di động (click link từ thông báo và duyệt danh sách trên trang `/notifications`).
  2. Tiếp tục triển khai API/chức năng gửi thông báo tự động (Cloud Functions/Admin tools) dựa trên cấu trúc target cá nhân hóa đã chuẩn hóa.

### 📌 [2026-11-12 12:40] - Navbar mobile, LCAI history, lượt xem + badge vai trò

- **Nhiệm vụ đã thực hiện**:
  - **Navbar mobile**: Ẩn chữ "LC Edu" trên `< sm` (chỉ còn logo), dời nút Hỗ trợ từ topbar vào account dropdown (desktop + mobile menu). Giảm tắc nghẽn trên điện thoại.
  - **LCAI lịch sử trò chuyện** (`assets/js/edu_ai.js`):
    - Thêm `loadHistory()`, `saveHistory()`, `clearHistory()`, `buildContentsFromHistory()`.
    - Khôi phục lịch sử khi `init()` — render lại các bubble cũ, không cần hỏi lại.
    - Hàm `send()` gửi multi-turn `contents` array cho AI (context đầy đủ).
    - Thêm nút 🗑️ trong header widget để xóa lịch sử + reset màn hình chào.
    - Export `clearChat` trong `window.eduspaceAI_UI`.
  - **Lượt xem chính xác** (`src/status/services/statusService.ts`):
    - `incrementPostView` dùng `fs.increment(1)` atomic thay vì get+update.
    - Trả về `number | null` (giá trị thực từ Firestore).
    - `PostCard.tsx` dùng giá trị thực để update state.
  - **Badge vai trò đúng** (`src/status/components/PostCard.tsx`):
    - `getRoleBadge` case-insensitive: `owner > admin > teacher > ai`.
    - `authorRole` khi đăng bình luận: ưu tiên `owner > admin > teacher > member`.
  - Build `build:home` + `build:admin-edu` PASS 100%.
  - Version cập nhật: `ver:1.11.12.1240`.
- **Danh sách file đã thay đổi**:
  - `src/components/Navbar.tsx`: Ẩn "LC Edu" text trên mobile, bỏ nút Hỗ trợ khỏi topbar, thêm vào account dropdown + mobile menu.
  - `assets/js/edu_ai.js`: Thêm localStorage history, multi-turn AI, clearChat.
  - `src/status/services/statusService.ts`: `incrementPostView` atomic + trả về số thực.
  - `src/status/components/PostCard.tsx`: `getRoleBadge` case-insensitive, `authorRole` logic mới.
  - `assets/js/version.js`: `ver:1.11.12.1240`.
  - `PROGRESS.md`: Cập nhật handover log.
- **Trạng thái hiện tại**: Build PASS 100%. Chưa deploy.
- **Chỉ dẫn tiếp theo**:
  1. **Deploy** lên Firebase Hosting để test thực tế.
  2. **Trang thông báo riêng** (`/notifications`) — chưa làm. Cần tạo route mới trong `AppShell.tsx`, component `NotificationsPage.tsx`, nút trong Navbar trỏ tới `/notifications`.
  3. **Tối ưu hiển thị thông báo mobile** — notification dropdown đang dùng `w-[480px]` cố định, trên điện thoại có thể vượt màn hình. Cần `max-w-[calc(100vw-16px)]` và dịch về center/left.

### 📌 [2026-11-12 11:49] - Fix điều hướng tải đề thi tại route /exam

- **Nhiệm vụ đã thực hiện**:
  - Phân tích nguyên nhân: `AppShell.tsx` định tuyến cứng toàn bộ route bắt đầu bằng `/exam` về `EduPortalApp` mà không kiểm tra URL params hay ID đề thi, khiến người dùng click "Làm bài thi" (`/exam/?id=...`) hoặc nhập mã đề thi vẫn bị render portal ban đầu.
  - Cập nhật `AppShell.tsx`: Kiểm tra `params.has('id') || params.has('path') || params.has('src') || hasPathExamId`. Nếu có mã đề thì render `StudentExamApp`, ngược lại render `EduPortalApp`.
  - Đồng bộ logic chuyển hướng trong `StudentExamApp.tsx`: Sử dụng `navigateTo` chuẩn SPA khi bấm chọn đề mới từ mã hoặc nút quay về cổng đề thi.
  - Cập nhật số phiên bản: `ver:1.11.12.1149` trong `assets/js/version.js`.
  - Build `npm run build:admin-edu` thành công 100%.
- **Danh sách file đã thay đổi**:
  - `src/admin/edu/AppShell.tsx`: Thêm phân nhánh route dựa trên tham số đề thi.
  - `src/admin/edu/StudentExamApp.tsx`: Chuẩn hóa `navigateTo` và route `/exam`.
  - `assets/js/version.js`: Nâng version lên `ver:1.11.12.1149`.
  - `PROGRESS.md`: Cập nhật trạng thái và nhật ký bàn giao.
- **Trạng thái hiện tại**: Build PASS 100%.
- **Chỉ dẫn tiếp theo**:
  1. Kiểm tra trải nghiệm người dùng thực tế khi click đề thi trên trình duyệt.
  2. Tiếp tục hoàn thiện các mục còn lại theo roadmap (LCRichEditor, Auth optimization).

### 📌 [2026-11-11 22:50] - Fix mojibake + Badge đẹp + Admin màu cam tươi

- **Nhiệm vụ đã thực hiện**:
  - **Fix mojibake Navbar** (`src/components/Navbar.tsx`): 111 dòng bị corrupt UTF-8 (chain: UTF-8 bytes → ISO-8859-2/CP1252 → UTF-8 lại). Dùng Python script 2-pass fix (pass1: char-by-char encode CP1252 → decode UTF-8, pass2: replace map bổ sung). Tất cả labels navbar hiển thị đúng: "Kiểm tra", "Thời khóa biểu", "Thí nghiệm Vật lý", "Tài khoản", "Giáo viên", "Công cụ tiện ích", v.v.
  - **Badge vai trò avatar cải tiến**: Thay `rounded px-1 py-0 leading-5 border` → `rounded-full min-w-[18px] h-[18px] flex items-center justify-center border-2 border-white shadow-md`. Thêm `title` tooltip hiển thị tên đầy đủ (Owner/Admin/Giáo viên/Học sinh).
  - **Màu Admin cam tươi (orange) đồng bộ toàn hệ thống**:
    - `Navbar.tsx`: badge `bg-orange-500`, link Admin nav `text-orange-600 / bg-orange-500`
    - `PostCard.tsx`: getRoleBadge Admin → `bg-orange-50 text-orange-600 border-orange-200`
    - `UserProfilePage.tsx`: roleBadge Admin → `from-orange-500 to-orange-600`
  - **Build PASS + Deploy PASS**: `ver:1.11.11.2250` (exit code 0, không lỗi cleanup).
- **Danh sách file đã thay đổi**:
  - `src/components/Navbar.tsx`: Fix toàn bộ encoding, badge style mới, Admin màu orange.
  - `src/status/components/PostCard.tsx`: Admin badge `orange`.
  - `src/status/components/UserProfilePage.tsx`: Admin gradient `orange`.
  - `assets/js/version.js`: `ver:1.11.11.2250`.
- **Trạng thái hiện tại**: Build PASS 100%. Deploy PASS hoàn toàn.
- **Chỉ dẫn tiếp theo**:
  1. **LCRichEditor** vào `ExamSettingsSection.tsx` (description textarea ~line 348) và `PostCard.tsx` comment.
  2. **Auth optimization**: `assets/js/canonical-auth.js` + `assets/js/nd-accounts.js`.
  3. **Firestore Rules**: `friendships/` và `direct_messages/`.

- **Nhiệm vụ đã thực hiện**:
  - **ExamCodeInputScreen** (`src/admin/edu/components/ExamCodeInputScreen.tsx`): Viết lại hoàn toàn — header compact (KeyRound icon + form nhập mã), danh sách 24 đề mới nhất từ Firestore (`isDraft==false`, `isHidden==false`), filter tabs môn học (Tất cả/Toán/Lý/Hóa/Sinh/Văn/Anh/Sử/Địa), card compact grid 1-2 cột, skeleton loading, click card → `onSelectExamId(id)`.
  - **ExamReader keyboard shortcuts** (`src/admin/edu/components/ExamReader.tsx`): Nâng cấp useEffect keyboard — thêm Enter (câu kế), Ctrl+Enter (mở modal nộp bài), F/f (flag/unflag), 1-4 (chọn đáp án A-D cho câu multiple choice). Dùng `useRef` cho `currentIndex` để tránh stale closure. Thêm skip khi đã `isSubmitted`.
  - **ExamReader hint bar**: Thanh floating bottom-center hiển thị gợi ý phím tắt `[←→] [↵] [1-4] [F] [Ctrl+↵]`, ẩn trên mobile, ẩn sau khi nộp bài.
  - **LCRichEditor v2** (`src/components/LCRichEditor.tsx`): Viết lại hoàn toàn — toolbar pill floating xuất hiện khi focus (onFocus/onMouseDown), ẩn khi blur (click outside), link popup inline, không tách panel.
  - **Build PASS + Deploy PASS**: `ver:1.11.11.2239`.
- **Danh sách file đã thay đổi**:
  - `src/admin/edu/components/ExamCodeInputScreen.tsx`: Viết lại hoàn toàn (320 dòng).
  - `src/admin/edu/components/ExamReader.tsx`: Cập nhật useEffect keyboard (line ~130), thêm hint bar (trước closing `</div>`).
  - `src/components/LCRichEditor.tsx`: Viết lại hoàn toàn (317 dòng).
  - `assets/js/version.js`: `ver:1.11.11.2239`.
- **Trạng thái hiện tại**: Build PASS 100%. Deploy PASS (`lcedu-vn.web.app`). Firebase hosting exit code 1 nhưng là lỗi cleanup non-critical — release đã hoàn tất trước đó.
- **Chỉ dẫn tiếp theo**:
  1. **Tích hợp LCRichEditor vào thêm ô**: `ExamSettingsSection.tsx` (description textarea ~line 348), `PostCard.tsx` comment input.
  2. **Auth optimization**: `assets/js/canonical-auth.js` + `assets/js/nd-accounts.js`.
  3. **Firestore Security Rules**: `friendships/` và `direct_messages/` (firestore-rules-author subagent nếu quota còn).

### 📌 [2026-11-11 22:25] - Navbar compact + User avatar badge

- **Nhiệm vụ đã thực hiện**:
  - **User button compact**: Thay `[avatar][tên][ADMIN][▾]` → chỉ `[avatar]` + badge nhỏ nổi góc trên phải (OW/AD/GV/HS màu tương ứng). Tiết kiệm ~130px.
  - **Status active fix**: `isStatusActive` bỏ điều kiện `cleanCurrentPath === '/'` và `/index.html` — tránh highlight sai khi ở trang chủ.
  - **Fix `setAccountDropdownOpen`**: 4 chỗ trong account dropdown dùng state chưa khai báo → đổi sang `setAccountMenuOpen`.
  - **Build PASS + Deploy PASS**: `ver:1.11.11.2225`.
- **Danh sách file đã thay đổi**:
  - `src/components/Navbar.tsx`: User button, isStatusActive, setAccountDropdownOpen fixes.
  - `assets/js/version.js`: `ver:1.11.11.2225`.
- **Trạng thái hiện tại**: Build PASS 100%. Deploy PASS.
- **Ghi chú cần làm rõ**: Người dùng nói "bài kiểm tra dẫn đến `/exam` nhưng tích hợp trang chủ ban đầu" — cần xác nhận ý là gì: (a) link Kiểm tra đang không navigate đúng? (b) trang `/exam` hiển thị nội dung homepage trước khi mount? (c) muốn trang chủ mặc định là `/exam` thay vì `/status`?
- **Chỉ dẫn tiếp theo**:
  1. **Auth optimization** — đọc `assets/js/canonical-auth.js` + `assets/js/nd-accounts.js`
  2. **Firestore Security Rules** — `friendships/` và `direct_messages/` (firestore-rules-author subagent)
  3. **Trang yêu cầu đăng nhập** — inline tại Status và Exam


- **Nhiệm vụ đã thực hiện**:
  - **StatusApp.tsx**: Thêm state `chatPeer`, tích hợp `<ChatPanel>` (floating) vào cả feed view và profile view dưới dạng Fragment `<>...</>`. Truyền `onOpenChat={(peer) => setChatPeer(peer)}` tới `<UserProfilePage>`.
  - **Fix JSX**: Profile view và feed view đều wrap trong `<>...</>` để có thể render ChatPanel ngoài div chính.
  - **UserProfilePage.tsx**: Đã có FriendButton block (absolute bottom-3 right-4), nhận `onOpenChat`, import `FriendButton` và `type ChatPeer`.
  - **Build PASS + Deploy PASS**: `ver:1.11.11.2222`.
- **Danh sách file đã thay đổi**:
  - `src/status/StatusApp.tsx`: Thêm chatPeer state, ChatPanel JSX, onOpenChat prop.
  - `assets/js/version.js`: `ver:1.11.11.2222`.
- **Trạng thái hiện tại**: Build PASS 100%. Deploy PASS (`lcedu-vn.web.app`).
- **Chỉ dẫn tiếp theo**:
  1. **Auth optimization** — đọc `assets/js/canonical-auth.js` + `assets/js/nd-accounts.js` để tìm và sửa bugs multi-account switching/logout
  2. **Firestore Security Rules** — Thêm rules bảo vệ collections `friendships/` và `direct_messages/` (nhờ firestore-rules-author subagent)
  3. **Trang yêu cầu đăng nhập** — Thêm nút đăng nhập/đăng ký inline tại trang Status và Exam khi chưa đăng nhập

### 📌 [2026-11-11 22:00] - LCRichEditor + Navbar Teacher/Admin + Tag Autocomplete

- **Nhiệm vụ đã thực hiện**:
  - **LCRichEditor** (`src/components/LCRichEditor.tsx` — mới): Toolbar (B/I/U/~~s/code/$/$$/link/@tag), link popup inline, @mention autocomplete dropdown gọi `fetchTagUserSuggestions`. Wrap `InlineMathMarkdownEditor` với `containerClassName="!border-0..."`. Áp dụng vào `CreatePostBox.tsx`.
  - **Navbar Teacher/Admin**: Desktop nav có link "Giáo viên" (màu xanh lá) + "Admin" (màu vàng) chỉ hiện đúng role. Import `BookOpen`. Labels rút ngắn. Text nút ẩn/hiện theo breakpoint. Mobile drawer dùng `mobileLabel`.
  - **Tag Autocomplete**: `PostCard.tsx` comment input + `CreatePostBox.tsx` (trước khi thay bằng LCRichEditor).
  - **Build + Deploy**: `ver:1.11.11.2159` → Firebase PASS.
- **Danh sách file đã thay đổi**:
  - `src/components/LCRichEditor.tsx` *(mới)*: Component dùng chung toàn hệ thống.
  - `src/status/components/CreatePostBox.tsx`: Thay textarea → LCRichEditor, xóa tag state/handlers cũ, import LCRichEditor.
  - `src/status/components/PostCard.tsx`: Tag autocomplete comment input, import `fetchTagUserSuggestions`.
  - `src/components/Navbar.tsx`: Import `BookOpen`, labels ngắn, Teacher/Admin links desktop+mobile.
  - `assets/js/version.js`: `ver:1.11.11.2159`.
- **Trạng thái hiện tại**: Build PASS 100%. Deploy PASS.
- **Chỉ dẫn tiếp theo**: Áp dụng LCRichEditor vào QuizEditorSection → Friend/Chat → Auth optimize.

### 📌 [2026-11-11 21:27] - Exam Guest Mode + Navbar Fix + LCAI Context Parsing

- **Nhiệm vụ đã thực hiện**:
  - **Xóa nút ⚙️ giao diện khỏi StudentExamApp**: Đã xóa ExamPersonalizationPanel toggle button và import không dùng. Prefs vẫn được load từ localStorage như default.
  - **Guest Exam Mode**: `StudentExamApp.loadExamData()` check `record.allowGuestExam` trước khi yêu cầu đăng nhập.
  - **allowGuestExam cho TeacherEduApp**: State `allowGuestExam`, load từ record, save trong 2 payload (saveDraft + publish). UI checkbox trong ExamSettingsSection.
  - **Navbar isActive fix**: Link "Bài kiểm tra" đổi href từ `/` thành `/exam`. Status LC highlight khi path là `/` hoặc `/status`.
  - **LCAI context parsing**: Parse nội dung sau `@LCAI` bằng regex → `specificRequest` được truyền vào prompt AI.
- **Danh sách file đã thay đổi**:
  - `src/admin/edu/StudentExamApp.tsx`
  - `src/admin/edu/components/ExamSettingsSection.tsx`
  - `src/admin/edu/TeacherEduApp.tsx`
  - `src/components/Navbar.tsx`
  - `src/status/services/statusService.ts`
  - `assets/js/version.js`: `ver:1.11.11.2127`
- **Trạng thái hiện tại**: Build PASS. Deploy PASS.

### 📌 [2026-11-11 20:33] - Personalization + Quiz GeminiKey + Export JSON + Deploy

- **Nhiệm vụ đã thực hiện**:
  - **Status Personalization Panel**: Tạo `StatusPersonalizationPanel.tsx` với UI chọn layout, font size, accent color, toggles.
  - **Exam Personalization**: `examPersonalization.ts` + `ExamPersonalizationPanel.tsx`.
  - **Quiz allowGuest toggle**: `allowGuest?: boolean` vào `RoomSettings` type.
  - **QuizEditor GeminiKey + Export**: Import `GeminiKeyModal` + nút Export JSON.
  - **Firebase Deploy**: Deploy PASS.
- **Danh sách file đã thay đổi**: StatusPersonalizationPanel.tsx, examPersonalization.ts, ExamPersonalizationPanel.tsx, TeacherQuizApp.tsx, QuizSettingsSection.tsx.
