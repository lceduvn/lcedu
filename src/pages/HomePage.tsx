import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  GraduationCap,
  Zap,
  Rss,
  Compass,
  Calendar,
  Users,
  ShieldCheck,
  ArrowRight,
  ExternalLink,
  Sparkles,
  Globe,
  Share2
} from 'lucide-react';

export interface SocialLinkItem {
  id: string;
  name: string;
  url: string;
  icon?: string;
  color?: string;
}

export interface PortalHomepageConfig {
  introTitle: string;
  introTagline: string;
  introDescription: string;
  socialLinks: SocialLinkItem[];
}

const DEFAULT_HOMEPAGE_CONFIG: PortalHomepageConfig = {
  introTitle: 'LC Edu — Nền tảng Giáo dục & Khảo thí Trực tuyến',
  introTagline: 'Học tập thông minh · Khảo thí chuẩn mực · Tương tác thời gian thực',
  introDescription: '',
  socialLinks: [
    {
      id: 'fb-official',
      name: 'Facebook',
      url: 'https://facebook.com',
      icon: 'facebook',
      color: '#1877F2'
    },
    {
      id: 'yt-channel',
      name: 'YouTube',
      url: 'https://youtube.com',
      icon: 'youtube',
      color: '#FF0000'
    },
    {
      id: 'tt-channel',
      name: 'TikTok',
      url: 'https://tiktok.com',
      icon: 'tiktok',
      color: '#000000'
    }
  ]
};

interface HomePageProps {
  currentUser?: any;
  onRequestLogin?: () => void;
  showToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export default function HomePage({ currentUser }: HomePageProps) {
  const [config, setConfig] = useState<PortalHomepageConfig>(DEFAULT_HOMEPAGE_CONFIG);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubFirestore: (() => void) | null = null;
    let unsubRtdb: (() => void) | null = null;
    let isCancelled = false;

    const applyData = (data: any) => {
      if (!data) return;
      setConfig({
        introTitle: data.introTitle?.trim() || DEFAULT_HOMEPAGE_CONFIG.introTitle,
        introTagline: data.introTagline?.trim() || DEFAULT_HOMEPAGE_CONFIG.introTagline,
        introDescription: data.introDescription?.trim() || DEFAULT_HOMEPAGE_CONFIG.introDescription,
        socialLinks: Array.isArray(data.socialLinks) ? data.socialLinks : DEFAULT_HOMEPAGE_CONFIG.socialLinks
      });
      setLoading(false);
    };

    const loadConfig = async () => {
      try {
        // Chờ firebase khởi tạo nếu chưa có
        let db = (window as any).firebaseFirestore || (window as any).firestoreDb || (window as any).db;
        let rtdb = (window as any).firebaseDb || (window as any).rtdb;

        if (!db && !rtdb) {
          await new Promise((res) => {
            if ((window as any).firebaseFirestore || (window as any).firebaseDb) return res(true);
            window.addEventListener('firebase-ready', () => res(true), { once: true });
            setTimeout(res, 2000);
          });
          db = (window as any).firebaseFirestore || (window as any).firestoreDb || (window as any).db;
          rtdb = (window as any).firebaseDb || (window as any).rtdb;
        }

        // 1. Lắng nghe Firestore Realtime
        if (db) {
          try {
            const { doc, onSnapshot } = await import(
              'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
            );
            unsubFirestore = onSnapshot(
              doc(db, 'system_config', 'portal_homepage'),
              (snap: any) => {
                if (isCancelled) return;
                if (snap && snap.exists && snap.exists()) {
                  applyData(snap.data());
                } else {
                  setLoading(false);
                }
              },
              (err: any) => {
                console.warn('[HomePage] Firestore snapshot warning:', err);
                if (!isCancelled) setLoading(false);
              }
            );
          } catch (fsErr) {
            console.warn('[HomePage] Firestore listen error:', fsErr);
          }
        }

        // 2. Lắng nghe Realtime Database song song
        if (rtdb) {
          try {
            const { ref, onValue } = await import(
              'https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js' as any
            );
            unsubRtdb = onValue(
              ref(rtdb, 'system_config/portal_homepage'),
              (snap: any) => {
                if (isCancelled) return;
                const val = snap.val();
                if (val) {
                  applyData(val);
                }
              },
              (rtdbErr: any) => {
                console.warn('[HomePage] RTDB listener error:', rtdbErr);
              }
            );
          } catch (rtdbImportErr) {
            console.warn('[HomePage] RTDB import error:', rtdbImportErr);
          }
        }

        if (!db && !rtdb) {
          setLoading(false);
        }
      } catch (err) {
        console.warn('[HomePage] Config load error:', err);
        if (!isCancelled) setLoading(false);
      }
    };

    loadConfig();

    return () => {
      isCancelled = true;
      if (unsubFirestore) unsubFirestore();
      if (unsubRtdb) unsubRtdb();
    };
  }, []);

  const handleNavigate = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) {
      return;
    }
    e.preventDefault();
    if (typeof (window as any).navigateTo === 'function') {
      (window as any).navigateTo(href);
    } else {
      window.history.pushState({}, '', href);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  const renderSocialIcon = (item: SocialLinkItem) => {
    const iconKey = (item.icon || item.name || '').toLowerCase().trim();

    // Custom image URL
    if (item.icon && (item.icon.startsWith('http://') || item.icon.startsWith('https://') || item.icon.startsWith('/'))) {
      return (
        <img
          src={item.icon}
          alt={item.name}
          className="w-4 h-4 object-contain rounded shrink-0"
          onError={(e) => {
            (e.target as HTMLElement).style.display = 'none';
          }}
        />
      );
    }

    if (iconKey.includes('facebook') || iconKey === 'fb') {
      return (
        <svg className="w-4 h-4 fill-[#1877F2] shrink-0" viewBox="0 0 24 24">
          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
        </svg>
      );
    }

    if (iconKey.includes('youtube') || iconKey === 'yt') {
      return (
        <svg className="w-4 h-4 fill-[#FF0000] shrink-0" viewBox="0 0 24 24">
          <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
        </svg>
      );
    }

    if (iconKey.includes('tiktok') || iconKey === 'tt') {
      return (
        <svg className="w-4 h-4 fill-slate-900 shrink-0" viewBox="0 0 24 24">
          <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.24 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" />
        </svg>
      );
    }

    if (iconKey.includes('zalo')) {
      return (
        <span className="w-4 h-4 rounded bg-[#0068FF] text-white text-[9px] font-black flex items-center justify-center shrink-0">
          Z
        </span>
      );
    }

    if (iconKey.includes('telegram') || iconKey === 'tg') {
      return (
        <svg className="w-4 h-4 fill-[#26A5E4] shrink-0" viewBox="0 0 24 24">
          <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
        </svg>
      );
    }

    if (iconKey.includes('discord')) {
      return (
        <svg className="w-4 h-4 fill-[#5865F2] shrink-0" viewBox="0 0 24 24">
          <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.929 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.894.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
        </svg>
      );
    }

    if (iconKey.includes('github') || iconKey === 'gh') {
      return (
        <svg className="w-4 h-4 fill-slate-900 shrink-0" viewBox="0 0 24 24">
          <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
        </svg>
      );
    }

    return <Globe size={16} className="text-blue-500 shrink-0" />;
  };

  const navCards = [
    {
      href: '/status',
      title: 'Bảng tin Status LC',
      badge: 'Cộng đồng học tập',
      description: 'Bảng tin chia sẻ bài viết, bài học, trao đổi công thức Toán LaTeX, hình ảnh và đính kèm tài liệu với cộng đồng.',
      icon: Rss,
      gradient: 'from-rose-500 to-amber-500',
      badgeBg: 'bg-rose-50 text-rose-700 border-rose-200',
      actionText: 'Xem Bảng tin'
    },
    {
      href: '/learn',
      title: 'Tài liệu học tập',
      badge: 'Bố cục A4 & AI',
      description: 'Soạn thảo tài liệu và bài giảng trực quan dạng Word A4, hỗ trợ hình ảnh, video, đồ thị và AI bóc tách bài học.',
      icon: BookOpen,
      gradient: 'from-emerald-500 to-teal-600',
      badgeBg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      actionText: 'Mở Tài liệu'
    },
    {
      href: '/exam',
      title: 'Khảo thí & Đề thi',
      badge: 'Chuẩn GDPT 2018',
      description: 'Hệ thống thi trắc nghiệm chuẩn 3 phần ma trận: 4 lựa chọn, Đúng/Sai đa ý và Trả lời ngắn, hỗ trợ giám sát phòng thi.',
      icon: GraduationCap,
      gradient: 'from-blue-600 to-indigo-600',
      badgeBg: 'bg-blue-50 text-blue-700 border-blue-200',
      actionText: 'Vào Khảo thí'
    },
    {
      href: '/quiz',
      title: 'Đấu trí Quiz LC',
      badge: 'Tương tác trực tiếp',
      description: 'Phòng thi đấu trắc nghiệm trực tiếp với mã PIN 6 số, mã QR, bảng xếp hạng và ma trận câu hỏi thời gian thực.',
      icon: Zap,
      gradient: 'from-purple-600 to-pink-600',
      badgeBg: 'bg-purple-50 text-purple-700 border-purple-200',
      actionText: 'Mở Quiz LC'
    },
    {
      href: '/physics-lab',
      title: 'Thí nghiệm Vật lý',
      badge: 'Mô phỏng trực quan',
      description: 'Khám phá các phòng thí nghiệm vật lý ảo tương tác trực tiếp trên trình duyệt, trực quan hóa hiện tượng tự nhiên.',
      icon: Compass,
      gradient: 'from-sky-500 to-cyan-600',
      badgeBg: 'bg-sky-50 text-sky-700 border-sky-200',
      actionText: 'Vào Thí nghiệm'
    },
    {
      href: '/class',
      title: 'Không gian Lớp học',
      badge: 'Quản lý lớp',
      description: 'Tổ chức lớp học trực tuyến riêng tư hoặc công khai, giao đề thi trực tiếp và theo dõi lịch sử làm bài chi tiết.',
      icon: Users,
      gradient: 'from-teal-600 to-cyan-700',
      badgeBg: 'bg-teal-50 text-teal-700 border-teal-200',
      actionText: 'Vào Lớp học'
    },
    {
      href: '/teacher',
      title: 'Cổng Giáo viên',
      badge: 'Sư phạm & Biên soạn',
      description: 'Bộ công cụ tạo đề thi, biên soạn tài liệu, mở phòng quiz trực tiếp và quản lý lớp học dành riêng cho thầy cô.',
      icon: GraduationCap,
      gradient: 'from-emerald-600 to-green-700',
      badgeBg: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      actionText: 'Vào Cổng GV'
    },
    {
      href: '/admin',
      title: 'Trung tâm Quản trị',
      badge: 'Hệ thống & Owner',
      description: 'Bảng điều khiển quản lý tài khoản người dùng, phê duyệt giáo viên, cấu hình AI và thiết lập hệ thống toàn diện.',
      icon: ShieldCheck,
      gradient: 'from-orange-600 to-red-600',
      badgeBg: 'bg-orange-50 text-orange-800 border-orange-200',
      actionText: 'Mở Quản trị'
    }
  ];

  return (
    <div className="flex-1 w-full overflow-y-auto overscroll-y-contain px-4 sm:px-6 py-6 sm:py-8 max-w-6xl mx-auto space-y-8 select-none">
      {/* Hero Introduction Card */}
      <section
        className="relative overflow-hidden rounded-[24px] sm:rounded-3xl p-6 sm:p-10 text-white shadow-lg shadow-blue-600/15 transition-all"
        style={{ background: 'linear-gradient(135deg, #1d4ed8 0%, #3b82f6 55%, #93c5fd 130%)' }}
      >
        {/* Background Glass Highlights per /exam hero */}
        <div className="absolute right-[-50px] top-[-50px] w-[240px] h-[240px] rounded-full bg-white/10 pointer-events-none" />
        <div className="absolute right-[60px] bottom-[-70px] w-[180px] h-[180px] rounded-full bg-[#e0f2fe]/30 pointer-events-none" />
        <div className="absolute -left-12 -bottom-12 w-48 h-48 rounded-full bg-white/5 pointer-events-none" />

        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            {/* Brand Logo Box */}
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/20 border-2 border-white/60 flex items-center justify-center shrink-0 shadow-inner p-2 backdrop-blur-xs">
              <img src="/assets/images/logo.svg" alt="LC Edu" className="w-full h-full object-contain drop-shadow" />
            </div>

            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-white text-xs font-black tracking-wide shadow-xs">
              <Sparkles size={13} className="text-amber-300" />
              <span>LC Edu Portal</span>
            </div>
          </div>

          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight leading-tight drop-shadow-xs">
            {config.introTitle}
          </h1>

          {config.introTagline && (
            <p className="text-sm sm:text-base font-extrabold text-[#bae6fd]">
              {config.introTagline}
            </p>
          )}

          {/* Social Links Bar */}
          {config.socialLinks && config.socialLinks.length > 0 && (
            <div className="pt-3 sm:pt-4 border-t border-white/20 flex flex-wrap items-center gap-2 sm:gap-3">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-white/80 flex items-center gap-1.5 mr-1">
                <Share2 size={13} />
                <span>Kênh kết nối:</span>
              </span>

              {config.socialLinks.map((item) => (
                <a
                  key={item.id || item.url}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white text-xs font-bold text-white hover:text-blue-700 border border-white/30 hover:border-white shadow-xs hover:shadow-md hover:-translate-y-0.5 active:scale-95 transition-all backdrop-blur-md"
                  title={item.name}
                >
                  {renderSocialIcon(item)}
                  <span>{item.name}</span>
                  <ExternalLink size={11} className="opacity-70 shrink-0" />
                </a>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Bento Grid Sub-Pages Navigation */}
      <div>
        <div className="flex items-center justify-between mb-4 px-1">
          <div>
            <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
              Khám phá các phân hệ học tập & công cụ
            </h2>
            <p className="text-xs text-slate-500 font-medium">
              Chọn công cụ bên dưới để bắt đầu sử dụng ngay
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {navCards.map((card) => {
            const Icon = card.icon;
            return (
              <a
                key={card.href}
                href={card.href}
                onClick={(e) => handleNavigate(e, card.href)}
                className="group relative flex flex-col justify-between p-5 rounded-2xl bg-white/85 backdrop-blur-md border border-slate-200/80 shadow-2xs hover:shadow-md hover:border-blue-200 hover:-translate-y-1 active:scale-[0.98] transition-all duration-200 overflow-hidden"
              >
                {/* Subtle Gradient Hover Pill */}
                <div className="absolute top-0 right-0 w-28 h-28 bg-gradient-to-br from-blue-500/5 to-transparent rounded-bl-full pointer-events-none group-hover:scale-125 transition-transform duration-300" />

                <div className="space-y-3 relative z-10">
                  <div className="flex items-center justify-between gap-2">
                    <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${card.gradient} text-white flex items-center justify-center shadow-xs shrink-0 group-hover:rotate-3 transition-transform duration-200`}>
                      <Icon size={20} className="stroke-[2.2]" />
                    </div>

                    <span className={`px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider border ${card.badgeBg}`}>
                      {card.badge}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm font-black text-slate-900 group-hover:text-blue-600 transition-colors">
                      {card.title}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed line-clamp-3">
                      {card.description}
                    </p>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-blue-600 group-hover:text-blue-700 relative z-10">
                  <span>{card.actionText}</span>
                  <div className="w-6 h-6 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 group-hover:translate-x-1 transition-transform">
                    <ArrowRight size={13} />
                  </div>
                </div>
              </a>
            );
          })}
        </div>
      </div>
    </div>
  );
}
