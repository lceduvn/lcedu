/**
 * LC Edu – Global Version Indicator (Bộ Chỉ báo & Kiểm soát Phiên bản Toàn hệ thống)
 * Generated at: 2026-11-03 00:10
 * 
 * Tác dụng:
 *   • Khai báo số hiệu phiên bản hiện tại của ứng dụng.
 *   • Tự động tạo và hiển thị huy hiệu phiên bản (Version Badge) cao cấp ở góc dưới cùng giữa trang.
 *   • Giúp nhà phát triển và học viên dễ dàng nhận diện và đồng bộ phiên bản mới nhất của hệ thống.
 * 
 * Định dạng: ver:<năm (2025=0, 2026=1)>.<tháng>.<ngày>.<giờ><phút>
 */
(function () {

    const VERSION = "ver:1.11.14.1226";
    window.SYSTEM_VERSION = VERSION;

    function injectVersionBadge() {
        if (document.getElementById('lc-version-badge') || document.getElementById('nd-version-badge')) return;

        // Create style tag for beautiful premium styling
        const style = document.createElement('style');
        style.id = 'lc-version-badge-css';
        style.textContent = `
            #lc-version-badge, #nd-version-badge {
                position: fixed !important;
                bottom: 8px !important;
                right: 12px !important;
                left: auto !important;
                transform: none !important;
                z-index: 50 !important;
                padding: 3px 10px !important;
                font-family: 'IBM Plex Mono', 'Nunito', system-ui, sans-serif !important;
                font-size: 9.5px !important;
                font-weight: 700 !important;
                color: #3b82f6 !important;
                background: rgba(255, 255, 255, 0.85) !important;
                backdrop-filter: blur(8px) !important;
                -webkit-backdrop-filter: blur(8px) !important;
                border: 1px solid rgba(191, 219, 254, 0.7) !important;
                border-radius: 99px !important; /* Rounded pill style */
                box-shadow: 0 2px 8px rgba(37, 99, 235, 0.06) !important;
                pointer-events: none !important; /* Clicks pass through */
                user-select: none !important;
                letter-spacing: 0.4px !important;
                opacity: 0.65 !important;
                transition: opacity 0.3s ease !important;
            }
        `;
        document.head.appendChild(style);

        // Create the badge element
        const badge = document.createElement('div');
        badge.id = 'lc-version-badge';
        badge.textContent = VERSION;

        document.body.appendChild(badge);
    }

    if (document.body) {
        injectVersionBadge();
    } else {
        document.addEventListener('DOMContentLoaded', injectVersionBadge);
    }
})();
