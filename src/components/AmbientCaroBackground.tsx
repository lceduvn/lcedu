import React from 'react';

/**
 * AmbientCaroBackground (Nền CaroLC) — Component nền caro mờ cố định toàn hệ thống LC Edu
 * - Cố định tuyệt đối đằng sau toàn bộ ứng dụng (không di chuyển theo cuộn trang)
 * - Lưới caro (Grid Pattern) tự động co giãn tùy chỉnh theo tỉ lệ màn hình qua CSS clamp()
 * - Hiệu ứng mờ ảo cao cấp: Mesh Orbs phát sáng chuyển động nhẹ nhàng kết hợp kính mờ
 */
export const AmbientCaroBackground: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      id="lc-caro-background"
      className="caro-lc fixed inset-0 pointer-events-none z-0 overflow-hidden select-none"
      style={{
        backgroundColor: '#f8fafc',
      }}
    >
      {/* Lớp 1: Các quả cầu ánh sáng Ambient Gradient mờ ảo chuyển động lững lờ cực chậm ở tầng nền */}
      <div className="absolute inset-0 overflow-hidden">
        {/* Quả cầu 1: Sắc xanh Indigo/Blue nhẹ ở góc trên bên trái */}
        <div
          className="absolute -top-32 -left-32 w-[clamp(320px,45vw,650px)] h-[clamp(320px,45vw,650px)] rounded-full bg-gradient-to-br from-blue-400/20 via-indigo-400/12 to-transparent blur-3xl animate-pulse"
          style={{
            animationDuration: '14s',
            willChange: 'transform, opacity',
          }}
        />

        {/* Quả cầu 2: Sắc tím Violet/Rose thanh nhã ở góc trên bên phải */}
        <div
          className="absolute top-1/4 -right-28 w-[clamp(300px,40vw,600px)] h-[clamp(300px,40vw,600px)] rounded-full bg-gradient-to-bl from-purple-400/16 via-pink-400/10 to-transparent blur-3xl"
          style={{
            animation: 'floatOrb 18s ease-in-out infinite alternate',
            willChange: 'transform',
          }}
        />

        {/* Quả cầu 3: Sắc ngọc lam Cyan/Teal mát dịu ở góc dưới bên trái */}
        <div
          className="absolute -bottom-28 left-1/3 w-[clamp(350px,50vw,700px)] h-[clamp(350px,50vw,700px)] rounded-full bg-gradient-to-tr from-cyan-400/16 via-blue-400/12 to-transparent blur-3xl"
          style={{
            animation: 'floatOrb2 22s ease-in-out infinite alternate',
            willChange: 'transform',
          }}
        />
      </div>

      {/* Lớp 2: Lớp phủ Vignette mờ nhẹ ở 4 góc để tạo độ sâu thị giác */}
      <div
        className="absolute inset-0 w-full h-full"
        style={{
          background: 'radial-gradient(ellipse at center, transparent 45%, rgba(241, 245, 249, 0.4) 100%)',
        }}
      />

      {/* Lớp 3: Lưới kẻ dọc & kẻ ngang nhạt (Caro Grid Pattern) thuần khiết, thanh thoát, không có dấu chấm */}
      <div
        className="absolute inset-0 w-full h-full"
        style={{
          backgroundImage: `
            linear-gradient(to right, rgba(99, 102, 241, 0.16) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(99, 102, 241, 0.16) 1px, transparent 1px)
          `,
          backgroundSize: 'clamp(24px, 2.5vw, 38px) clamp(24px, 2.5vw, 38px)',
        }}
      />

      {/* CSS Keyframe Animation cục bộ cho hiệu ứng lững lờ */}
      <style>{`
        @keyframes floatOrb {
          0% { transform: translate3d(0, 0, 0) scale(1); }
          50% { transform: translate3d(-30px, 40px, 0) scale(1.08); }
          100% { transform: translate3d(25px, -35px, 0) scale(0.95); }
        }
        @keyframes floatOrb2 {
          0% { transform: translate3d(0, 0, 0) scale(1); }
          50% { transform: translate3d(40px, -30px, 0) scale(1.05); }
          100% { transform: translate3d(-20px, 20px, 0) scale(0.98); }
        }
      `}</style>
    </div>
  );
};
export const CaroLC = AmbientCaroBackground;
export default AmbientCaroBackground;
