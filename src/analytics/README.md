# Analytics & UX Tracking Module (PostHog + Mixpanel + Microsoft Clarity + STEM Local Store)

Hệ thống theo dõi hành vi người dùng và đo lường trải nghiệm (UX Analytics) độc lập, thiết kế theo chuẩn **Plug-and-Play**, phục vụ thu thập và đối chiếu số liệu cho **Báo cáo Nghiên cứu Khoa học Kỹ thuật (STEM)**.

---

## 1. Kiến trúc Cấu hình Đa Tầng (Hybrid Config Architecture)

Module hỗ trợ cơ chế nạp cấu hình linh hoạt theo 3 tầng ưu tiên, đồng bộ hoàn hảo với môi trường **Firebase Hosting** và quy chuẩn bảo mật:

```
[Tầng 1: Build-time Env]
   └── import.meta.env.VITE_* (.env / .env.local trên máy dev lúc build)
          │ (Nếu chưa có key hoặc chạy online)
          ▼
[Tầng 2: Runtime Window Config]
   └── window.EDU_CONFIG?.analytics hoặc window.__APP_ENV__
          │ (Nếu chưa có key)
          ▼
[Tầng 3: Async Firestore Fallback]
   └── Firestore Document: `system_config/analytics_config`
          └── Tự động nạp động không cần build lại web!
```

### Cấu trúc Document trên Firestore (`system_config/analytics_config`):
Quản trị viên có thể bật/tắt hoặc cập nhật ID dự án trực tiếp trên Firebase Console tại document `system_config/analytics_config`:

| Tên trường (Field) | Kiểu dữ liệu (Type) | Mô tả & Giá trị mẫu |
| :--- | :--- | :--- |
| `enabled` | `boolean` | `true` hoặc `false` (Bật/tắt tracking toàn web từ xa) |
| `posthogKey` | `string` | API Key của dự án PostHog (vd: `phc_...`) |
| `posthogHost` | `string` | Mặc định `https://us.i.posthog.com` hoặc host EU |
| `mixpanelToken` | `string` | Project Token của Mixpanel |
| `clarityProjectId` | `string` | Project ID của Microsoft Clarity (vd: `p1234abc`) |

> [!TIP]
> **Cơ chế Event Queue & Local Store an toàn**: Trong thời gian chờ Firestore trả về cấu hình ở Tầng 3 (nếu có), mọi sự kiện và thao tác của người dùng vẫn được ghi nhận ngay lập tức vào LocalStorage phục vụ báo cáo STEM, và tự động được đưa vào hàng đợi (Queue) để gửi lên các SDK ngay khi kết nối được thiết lập.

---

## 2. Cài đặt biến môi trường lúc Build (.env / .env.local)

Thêm các biến môi trường sau vào file `.env` cá nhân của bạn (file này đã được chặn bởi `.gitignore` nên tuyệt đối an toàn):

```bash
# Bật/tắt toàn bộ hệ thống tracking (true/false)
VITE_ENABLE_ANALYTICS=true

# PostHog API Key & Host
VITE_POSTHOG_KEY=your_posthog_project_api_key
VITE_POSTHOG_HOST=https://us.i.posthog.com

# Mixpanel Project Token
VITE_MIXPANEL_TOKEN=your_mixpanel_project_token

# Microsoft Clarity Project ID
VITE_CLARITY_PROJECT_ID=your_clarity_project_id
```

---

## 3. Cách sử dụng

### 3.1. Bọc `<AnalyticsProvider>` ở gốc ứng dụng

```tsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import { AnalyticsProvider } from './analytics';
import App from './App';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AnalyticsProvider>
      <App />
    </AnalyticsProvider>
  </React.StrictMode>
);
```

### 3.2. Tự động theo dõi nút bấm (Không cần viết code JS)

Chỉ cần gắn thuộc tính `data-track` vào bất kỳ thẻ HTML/nút bấm nào:

```html
<!-- Theo dõi nút cơ bản -->
<button data-track="quiz_start_button">Bắt đầu bài thi</button>

<!-- Thêm danh mục và nhãn chi tiết -->
<button
  data-track="export_timetable_excel"
  data-track-category="timetable"
  data-track-label="Lớp 12A1"
>
  Xuất Excel
</button>
```

### 3.3. Đo thời gian hoàn thành tác vụ (STEM Task Duration)

Tự động tích hợp **Page Visibility API** để tạm dừng đếm khi người dùng chuyển tab hoặc thu nhỏ trình duyệt, đảm bảo thời gian đo được là thời gian tương tác thực tế:

```tsx
import { useAnalytics } from './analytics';

function ExperimentComponent() {
  const { startTimer, endTimer, trackEvent } = useAnalytics();

  const handleStartPractice = () => {
    // Bắt đầu đếm giờ bài thực hành (tự trừ thời gian nếu chuyển tab)
    startTimer('physics_experiment_circuit');
  };

  const handleFinishPractice = () => {
    // Kết thúc đếm giờ và ghi nhận số liệu
    const durationSeconds = endTimer('physics_experiment_circuit', {
      subject: 'Vật lý 12',
      score: 10,
    });
    console.log(`Học sinh hoàn thành sau ${durationSeconds} giây!`);
  };

  return (
    <div>
      <button onClick={handleStartPractice}>Bắt đầu thí nghiệm</button>
      <button onClick={handleFinishPractice}>Nộp bài</button>
    </div>
  );
}
```

### 3.4. Định danh người dùng khi đăng nhập

```tsx
import { useAnalytics } from './analytics';

const { identify, logout } = useAnalytics();

// Khi đăng nhập thành công:
identify({
  userId: '0001',
  name: 'Nguyễn Văn A',
  email: 'a@example.com',
  role: 'teacher',
});

// Khi đăng xuất:
logout();
```

---

## 4. Phím tắt mở Bảng Số Liệu Thực Nghiệm (STEM Report)

- Nhấn tổ hợp phím **`Ctrl + Shift + A`** (hoặc `Cmd + Shift + A` trên macOS).
- Cửa sổ thống kê sẽ hiện ra với các chỉ số:
  - **Thời gian tương tác thực**: Đã loại bỏ thời gian treo tab.
  - **Mức độ sử dụng tính năng (Feature Adoption)**: Thống kê số lần kích hoạt từng tính năng.
  - **Thời gian hoàn thành tác vụ**: Bảng thời gian trung bình (giây) của từng tác vụ.
  - Nút **Xuất CSV** và **Xuất JSON** để trích xuất dữ liệu thô phục vụ nghiên cứu khoa học.

---

## 5. Tái sử dụng sang dự án khác (Plug-and-Play)

1. Sao chép toàn bộ thư mục `src/analytics/` sang thư mục `src/analytics/` của dự án mới.
2. Cài đặt các gói phụ thuộc:
   ```bash
   npm install posthog-js mixpanel-browser @microsoft/clarity
   ```
3. Điền các biến môi trường vào `.env` (hoặc cấu hình Firestore `system_config/analytics_config`).
4. Bọc `<AnalyticsProvider>` tại điểm vào (entry point) của ứng dụng.
