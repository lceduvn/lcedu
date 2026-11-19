/**
 * ogBannerService.js - Endpoint tạo ảnh bìa SVG chuẩn hóa 1200x630 cho LC Edu
 * Thống nhất tông xanh dương thương hiệu, logo, mã đề/mã PIN, QR code, watermark
 */

const QRCode = require("qrcode");

function escapeXml(unsafe) {
    if (!unsafe) return "";
    return String(unsafe)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");
}

function truncateText(str, maxLength) {
    if (!str) return "";
    if (str.length <= maxLength) return str;
    return str.slice(0, maxLength - 3) + "...";
}

const SUB_SYSTEM_METAS = {
    exam: {
        badge: "KHẢO THÍ & BÀI THI",
        subColor: "#38bdf8",
        accentBg: "rgba(56, 189, 248, 0.15)",
    },
    status: {
        badge: "STATUS HỌC TẬP",
        subColor: "#60a5fa",
        accentBg: "rgba(96, 165, 250, 0.15)",
    },
    quiz: {
        badge: "ĐẤU TRÍ QUIZ LIVE",
        subColor: "#38bdf8",
        accentBg: "rgba(56, 189, 248, 0.18)",
    },
    timetable: {
        badge: "THỜI KHÓA BIỂU",
        subColor: "#7dd3fc",
        accentBg: "rgba(125, 211, 252, 0.15)",
    },
    "physics-lab": {
        badge: "PHÒNG THÍ NGHIỆM VẬT LÝ",
        subColor: "#93c5fd",
        accentBg: "rgba(147, 197, 253, 0.15)",
    },
    class: {
        badge: "LỚP HỌC TRỰC TUYẾN",
        subColor: "#38bdf8",
        accentBg: "rgba(56, 189, 248, 0.15)",
    },
    teacher: {
        badge: "CỔNG GIÁO VIÊN",
        subColor: "#60a5fa",
        accentBg: "rgba(96, 165, 250, 0.15)",
    },
    admin: {
        badge: "QUẢN TRỊ VIÊN LC EDU",
        subColor: "#93c5fd",
        accentBg: "rgba(147, 197, 253, 0.15)",
    },
    home: {
        badge: "TRANG CHỦ HỌC TẬP",
        subColor: "#38bdf8",
        accentBg: "rgba(56, 189, 248, 0.15)",
    },
};

async function generateOgSvg({ type = "home", title = "LC Edu - Khảo Thí & Ôn Luyện", code = "", codeLabel = "", subInfo = "", url = "https://lcedu-vn.web.app" }) {
    const meta = SUB_SYSTEM_METAS[type] || SUB_SYSTEM_METAS.home;
    const badgeText = meta.badge;
    const titleText = escapeXml(truncateText(title, 65));
    const subInfoText = escapeXml(truncateText(subInfo, 80));
    const finalCodeLabel = escapeXml(codeLabel || (type === "exam" ? "MÃ ĐỀ THI" : (type === "quiz" ? "MÃ PHÒNG" : "MÃ ĐỊNH DANH")));
    const codeValue = escapeXml(code || "");

    let qrDataUrl = "";
    try {
        qrDataUrl = await QRCode.toDataURL(url || "https://lcedu-vn.web.app", {
            margin: 1,
            width: 200,
            color: {
                dark: "#0369a1",
                light: "#ffffff",
            },
        });
    } catch (e) {
        // bỏ qua nếu lỗi sinh qr
    }

    return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#091b3e"/>
      <stop offset="45%" stop-color="#0c2d6b"/>
      <stop offset="85%" stop-color="#0284c7"/>
      <stop offset="100%" stop-color="#0369a1"/>
    </linearGradient>

    <radialGradient id="meshGlowTop" cx="15%" cy="10%" r="45%">
      <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="#091b3e" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="meshGlowRight" cx="85%" cy="80%" r="50%">
      <stop offset="0%" stop-color="#60a5fa" stop-opacity="0.25"/>
      <stop offset="100%" stop-color="#0369a1" stop-opacity="0"/>
    </radialGradient>

    <linearGradient id="codeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#0284c7" stop-opacity="0.85"/>
      <stop offset="100%" stop-color="#0369a1" stop-opacity="0.95"/>
    </linearGradient>

    <filter id="cardShadow" x="-10%" y="-10%" width="130%" height="130%">
      <feDropShadow dx="0" dy="16" stdDeviation="20" flood-color="#000000" flood-opacity="0.35"/>
    </filter>
    <filter id="glowShadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="0" stdDeviation="15" flood-color="#38bdf8" flood-opacity="0.5"/>
    </filter>
  </defs>

  <style>
    .font-brand { font-family: 'Nunito', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
    .font-mono { font-family: 'IBM Plex Mono', 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, Courier, monospace; }
  </style>

  <rect width="1200" height="630" fill="url(#bgGrad)"/>
  <rect width="1200" height="630" fill="url(#meshGlowTop)"/>
  <rect width="1200" height="630" fill="url(#meshGlowRight)"/>

  <g opacity="0.06">
    <path d="M0,100 Q300,50 600,120 T1200,90 L1200,630 L0,630 Z" fill="#ffffff"/>
    <path d="M0,250 Q400,180 800,280 T1200,200 L1200,630 L0,630 Z" fill="#ffffff"/>
  </g>

  <rect x="30" y="30" width="1140" height="570" rx="24" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="2"/>

  <!-- Logo & Brand Header -->
  <g transform="translate(70, 70)">
    <g filter="url(#glowShadow)">
      <circle cx="36" cy="36" r="36" fill="#0284c7"/>
      <circle cx="36" cy="36" r="34" fill="#0369a1"/>
      <path d="M22,48 L22,24 L29,24 L29,42 L48,42 L48,48 Z" fill="#ffffff"/>
      <path d="M52,24 L42,24 C35,24 33,28 33,36 C33,44 35,48 42,48 L52,48 L52,42 L42,42 C38,42 38,40 38,36 C38,32 38,30 42,30 L52,30 Z" fill="#38bdf8"/>
    </g>

    <text x="88" y="44" class="font-brand" font-size="34" font-weight="900" fill="#ffffff" letter-spacing="1">LC Edu</text>

    <circle cx="230" cy="34" r="4" fill="rgba(255,255,255,0.3)"/>

    <g transform="translate(250, 10)">
      <rect x="0" y="0" width="${badgeText.length * 13 + 40}" height="48" rx="14" fill="${meta.accentBg}" stroke="${meta.subColor}" stroke-width="1.5"/>
      <text x="${(badgeText.length * 13 + 40) / 2}" y="31" class="font-brand" font-size="16" font-weight="800" fill="${meta.subColor}" text-anchor="middle" letter-spacing="1.5">${badgeText}</text>
    </g>
  </g>

  <!-- Content -->
  <g transform="translate(70, 190)">
    <text x="0" y="50" class="font-brand" font-size="44" font-weight="800" fill="#ffffff">
      ${titleText}
    </text>

    ${codeValue ? `
    <g transform="translate(0, 100)" filter="url(#cardShadow)">
      <rect x="0" y="0" width="${Math.max(codeValue.length * 28 + 190, 360)}" height="92" rx="20" fill="url(#codeGrad)" stroke="#38bdf8" stroke-width="2.5"/>
      
      <text x="24" y="36" class="font-brand" font-size="15" font-weight="800" fill="#bae6fd" letter-spacing="1.5">
        ${finalCodeLabel}
      </text>

      <text x="24" y="72" class="font-mono" font-size="36" font-weight="700" fill="#ffffff" letter-spacing="2">
        #${codeValue}
      </text>

      <circle cx="${Math.max(codeValue.length * 28 + 190, 360) - 44}" cy="46" r="22" fill="rgba(255,255,255,0.15)"/>
      <polygon points="${Math.max(codeValue.length * 28 + 190, 360) - 48},38 ${Math.max(codeValue.length * 28 + 190, 360) - 48},54 ${Math.max(codeValue.length * 28 + 190, 360) - 34},46" fill="#ffffff"/>
    </g>
    ` : ""}

    ${subInfoText ? `
    <g transform="translate(0, ${codeValue ? 230 : 130})">
      <circle cx="10" cy="10" r="5" fill="#38bdf8"/>
      <text x="28" y="16" class="font-brand" font-size="22" font-weight="600" fill="#e0f2fe">
        ${subInfoText}
      </text>
    </g>
    ` : ""}
  </g>

  <!-- QR Code Container -->
  <g transform="translate(870, 160)" filter="url(#cardShadow)">
    <rect x="0" y="0" width="250" height="280" rx="24" fill="#ffffff" stroke="rgba(255,255,255,0.8)" stroke-width="3"/>
    
    ${qrDataUrl ? `
    <image x="25" y="20" width="200" height="200" href="${qrDataUrl}"/>
    ` : ""}

    <text x="125" y="246" class="font-brand" font-size="15" font-weight="800" fill="#0369a1" text-anchor="middle" letter-spacing="1">
      QUÉT ĐỂ MỞ NGAY
    </text>
    <text x="125" y="266" class="font-mono" font-size="12" font-weight="500" fill="#64748b" text-anchor="middle">
      lcedu-vn.web.app
    </text>
  </g>

  <!-- Footer Watermark -->
  <g transform="translate(70, 560)">
    <circle cx="8" cy="-5" r="4" fill="#38bdf8"/>
    <text x="24" y="0" class="font-brand" font-size="16" font-weight="600" fill="rgba(255,255,255,0.7)">
      Nền tảng Giáo dục &amp; Khảo thí Trực tuyến LC Edu • lcedu-vn.web.app
    </text>
  </g>
</svg>
`.trim();
}

module.exports = {
    generateOgSvg,
};
