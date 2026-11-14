import { parseCountryInfo } from './countryHelper';
import { getUserAvatarUrl } from '../../utils/avatarHelper';

export interface CardRenderData {
  fullname: string;
  codeId: string;
  ndid: string;
  dob: string;
  gender: string;
  nationality: string;
  email: string;
  roleTitle: string; // 'Chủ sở hữu (Owner)' | 'Quản trị viên (Admin)' | 'Giáo viên' | 'Học sinh'
  isVerifiedTeacher?: boolean;
  workplaceLabel: string; // 'Nơi công tác' | 'Nơi học tập'
  workplaceValue: string;
  issuedDate: string; // Ngày cấp thẻ (ngày tạo tài khoản)
  password?: string;
  avatarUrl?: string;
}

export function downloadSettingsCardImage(cardData: CardRenderData) {
  const W = 840;
  const H = 490;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // 1. Clip toàn bộ Canvas theo đường cong bo tròn để hình xuất ra trong suốt 4 góc chuẩn xác
  ctx.clearRect(0, 0, W, H);
  ctx.beginPath();
  ctx.roundRect(0, 0, W, H, 32);
  ctx.clip();

  // 2. Nền Gradient sáng sang trọng
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, '#ffffff');
  bgGrad.addColorStop(0.4, '#f0f9ff');
  bgGrad.addColorStop(1, '#e0f2fe');

  ctx.fillStyle = bgGrad;
  ctx.beginPath();
  ctx.roundRect(0, 0, W, H, 32);
  ctx.fill();

  // Khung viền tinh tế
  ctx.strokeStyle = '#bae6fd';
  ctx.lineWidth = 5;
  ctx.stroke();

  // 3. Tiêu đề chuẩn xác: "THẺ ĐỊNH DANH ĐIỆN TỬ LCID" (đồng nhất 100% với hiển thị Web)
  ctx.fillStyle = '#0284c7';
  ctx.font = 'bold 21px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('LC EDU CITIZEN CARD', 80, 52);

  ctx.fillStyle = '#475569';
  ctx.font = 'bold 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('THẺ ĐỊNH DANH ĐIỆN TỬ LCID', 80, 77);

  // Đường phân cách
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(40, 95);
  ctx.lineTo(W - 40, 95);
  ctx.stroke();

  // Chip vàng điện tử
  ctx.fillStyle = '#ca8a04';
  ctx.beginPath();
  ctx.roundRect(W - 115, 38, 55, 38, 8);
  ctx.fill();
  ctx.strokeStyle = '#854d0e';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Tải trước avatar và quốc kỳ
  const avatarImg = new Image();
  avatarImg.crossOrigin = 'anonymous';
  avatarImg.src = getUserAvatarUrl(cardData.avatarUrl, cardData.fullname || cardData.ndid);

  const flagImg = new Image();
  flagImg.crossOrigin = 'anonymous';
  const countryInfo = parseCountryInfo(cardData.nationality);
  flagImg.src = countryInfo.flagUrl;

  let loadedCount = 0;
  const checkReady = () => {
    loadedCount++;
    if (loadedCount >= 2) drawFullCanvas();
  };

  avatarImg.onload = checkReady;
  avatarImg.onerror = checkReady;
  flagImg.onload = checkReady;
  flagImg.onerror = checkReady;

  function drawFullCanvas() {
    if (!ctx) return;

    // 4. Khung ảnh Avatar cá nhân
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(45, 115, 140, 140, 20);
    ctx.clip();
    try {
      ctx.drawImage(avatarImg, 45, 115, 140, 140);
    } catch (_) {}
    ctx.restore();

    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(45, 115, 140, 140, 20);
    ctx.stroke();

    // 5. Cột thông tin chi tiết
    const startX = 215;
    let currentY = 130;
    const lineHeight = 29;

    interface FieldItem {
      label: string;
      value: string;
      isCountry?: boolean;
      isRole?: boolean;
      isCodeId?: boolean;
    }

    const fields: FieldItem[] = [
      { label: 'Tên: ', value: cardData.fullname },
      { label: 'CodeID: ', value: cardData.codeId, isCodeId: true },
      { label: 'LCID: ', value: cardData.ndid },
      { label: 'Vai trò: ', value: cardData.roleTitle, isRole: true },
      { label: `${cardData.workplaceLabel}: `, value: cardData.workplaceValue },
      { label: 'Ngày sinh: ', value: cardData.dob },
      { label: 'Giới tính: ', value: `${cardData.gender || 'Nam'}  •  Quốc tịch: ${countryInfo.name}`, isCountry: true },
      { label: 'Email: ', value: cardData.email },
      { label: 'Ngày cấp: ', value: cardData.issuedDate },
    ];

    fields.forEach((f) => {
      ctx.fillStyle = '#64748b';
      ctx.font = 'bold 15px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(f.label, startX, currentY);

      const labelWidth = ctx.measureText(f.label).width;
      const valX = startX + labelWidth;

      if (f.isRole) {
        // Vẽ vai trò
        let roleColor = '#0f172a';
        if (cardData.roleTitle.includes('Owner')) roleColor = '#e11d48';
        else if (cardData.roleTitle.includes('Admin')) roleColor = '#d97706';
        else if (cardData.roleTitle.includes('Giáo viên')) roleColor = '#0284c7';

        ctx.fillStyle = roleColor;
        ctx.font = 'bold 15px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(f.value, valX, currentY);

        // Nếu là giáo viên đã xác thực -> vẽ TÍCH XANH (Blue Check Badge)
        if (cardData.isVerifiedTeacher) {
          const roleWidth = ctx.measureText(f.value).width;
          const badgeX = valX + roleWidth + 12;
          const badgeY = currentY - 5;

          // Hình tròn xanh
          ctx.fillStyle = '#0284c7';
          ctx.beginPath();
          ctx.arc(badgeX, badgeY, 7.5, 0, Math.PI * 2);
          ctx.fill();

          // Dấu kiểm trắng
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(badgeX - 3.5, badgeY);
          ctx.lineTo(badgeX - 0.5, badgeY + 3);
          ctx.lineTo(badgeX + 3.5, badgeY - 2.5);
          ctx.stroke();
        }
      } else if (f.isCountry) {
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 15px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(`${cardData.gender || 'Nam'}  •  Quốc tịch: `, valX, currentY);

        const subWidth = ctx.measureText(`${cardData.gender || 'Nam'}  •  Quốc tịch: `).width;
        try {
          ctx.drawImage(flagImg, valX + subWidth, currentY - 14, 22, 16);
          ctx.fillText(countryInfo.name, valX + subWidth + 28, currentY);
        } catch (_) {
          ctx.fillText(countryInfo.name, valX + subWidth, currentY);
        }
      } else {
        ctx.fillStyle = f.isCodeId ? '#0284c7' : '#0f172a';
        ctx.font = f.isCodeId
          ? 'bold 15px "JetBrains Mono", monospace'
          : 'bold 15px "Plus Jakarta Sans", sans-serif';

        // Cắt gọn nếu chuỗi quá dài
        let displayVal = f.value;
        const maxValWidth = W - valX - 45;
        if (ctx.measureText(displayVal).width > maxValWidth) {
          while (displayVal.length > 3 && ctx.measureText(displayVal + '...').width > maxValWidth) {
            displayVal = displayVal.slice(0, -1);
          }
          displayVal += '...';
        }
        ctx.fillText(displayVal, valX, currentY);
      }

      currentY += lineHeight;
    });

    // 6. Hộp mật khẩu bên dưới (vừa khít thẻ, không để trống phía dưới)
    const passBoxY = 398;
    const passBoxH = 54;

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(45, passBoxY, W - 90, passBoxH, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('MẬT KHẨU:', 65, passBoxY + 33);

    ctx.fillStyle = '#0284c7';
    ctx.font = 'bold 17px "JetBrains Mono", monospace';
    ctx.fillText(cardData.password || '••••••••', 165, passBoxY + 33);

    // Kích hoạt tải ảnh về máy
    const link = document.createElement('a');
    link.download = `The_Dinh_Danh_Dien_Tu_${cardData.ndid}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }
}
