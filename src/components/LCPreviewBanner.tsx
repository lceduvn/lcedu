import React, { useState, useEffect } from 'react';
import { BannerData, generateBannerSvgDataUrl } from '../services/bannerGenerator';
import { Sparkles, QrCode } from 'lucide-react';

interface LCPreviewBannerProps {
  data: BannerData;
  className?: string;
  aspectRatio?: 'og' | 'video' | 'compact'; // 'og' (1.91:1), 'video' (16:9), 'compact' (tự co dãn)
}

export const LCPreviewBanner: React.FC<LCPreviewBannerProps> = ({
  data,
  className = '',
  aspectRatio = 'og',
}) => {
  const [svgUrl, setSvgUrl] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);

    generateBannerSvgDataUrl(data)
      .then((url) => {
        if (isMounted) {
          setSvgUrl(url);
          setLoading(false);
        }
      })
      .catch((err) => {
        console.error('Lỗi nạp ảnh bìa preview:', err);
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [
    data.subsystem,
    data.title,
    data.code,
    data.codeLabel,
    data.subInfo,
    data.targetUrl,
    data.customBadge,
  ]);

  const aspectClass =
    aspectRatio === 'og'
      ? 'aspect-[1200/630]'
      : aspectRatio === 'video'
      ? 'aspect-[16/9]'
      : 'aspect-auto';

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-sky-200/60 shadow-lg bg-[#091b3e] ${aspectClass} ${className}`}
    >
      {loading ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#091b3e] text-sky-200">
          <div className="w-8 h-8 border-3 border-sky-400 border-t-transparent rounded-full animate-spin" />
          <div className="text-xs font-semibold tracking-wide flex items-center gap-1.5 text-sky-300">
            <Sparkles className="w-3.5 h-3.5 text-sky-400 animate-pulse" />
            Đang tạo ảnh bìa LC Edu...
          </div>
        </div>
      ) : svgUrl ? (
        <img
          src={svgUrl}
          alt={`Ảnh bìa LC Edu - ${data.title}`}
          className="w-full h-full object-cover select-none pointer-events-none"
          loading="lazy"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-xs text-sky-400">
          Không thể tạo ảnh xem trước
        </div>
      )}
    </div>
  );
};
