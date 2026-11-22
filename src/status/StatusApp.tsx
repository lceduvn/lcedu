import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Rss,
  Users,
  Home,
  Search,
  ArrowLeft,
  RefreshCw,
  Sparkles,
  Bot,
  Loader2,
  Lightbulb,
  X,
  Eye,
  Heart,
  MessageCircle,
  Share2,
  Star,
  Tag,
  Image as ImageIcon,
  Link2,
  Video,
  Music,
  User,
  Settings2,
} from 'lucide-react';
import type { StatusPost, StatusUserProfile } from './types';
import {
  subscribeStatusPosts,
  fetchUserProfileByLcid,
  recordShareClick,
} from './services/statusService';
import { CreatePostBox } from './components/CreatePostBox';
import { PostCard } from './components/PostCard';
import { UserProfilePage } from './components/UserProfilePage';
import { StatusPersonalizationPanel } from './components/StatusPersonalizationPanel';
import { loadStatusPrefs, type StatusPersonalization } from './services/statusPersonalization';
import { ChatPanel, type ChatPeer } from './components/ChatPanel';
import { getUserAvatarUrl } from '../utils/avatarHelper';

interface StatusAppProps {
  currentUser: any;
  initialPath?: string;
  onNavigateLcid?: (lcid: string) => void;
  showToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onRequestLogin?: () => void;
}

function parseStatusPath(pathname: string): { view: 'feed' | 'profile'; lcid?: string } {
  // Loại bỏ query params và hash nếu lỡ có
  const clean = pathname.split('?')[0].split('#')[0];
  const p = clean.replace(/\/+$/, '');
  const match = p.match(/^\/status\/(.+)$/i);
  if (match && match[1]) {
    return { view: 'profile', lcid: decodeURIComponent(match[1]).trim() };
  }
  return { view: 'feed' };
}

export function StatusApp({
  currentUser,
  initialPath = '/status',
  onNavigateLcid: parentNavigate,
  showToast,
  onRequestLogin,
}: StatusAppProps) {
  const [currentPath, setCurrentPath] = useState(initialPath);
  const { view, lcid: pathLcid } = parseStatusPath(currentPath);

  const [posts, setPosts] = useState<StatusPost[]>([]);
  const [feedLoading, setFeedLoading] = useState(true);
  const [showFeatureTips, setShowFeatureTips] = useState(false);
  const [showPersonalization, setShowPersonalization] = useState(false);
  const [prefs, setPrefs] = useState<StatusPersonalization>(loadStatusPrefs);

  // Profile view state
  const [profileUser, setProfileUser] = useState<StatusUserProfile | null>(null);
  const [profilePosts, setProfilePosts] = useState<StatusPost[]>([]);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Chat state
  const [chatPeer, setChatPeer] = useState<ChatPeer | null>(null);

  // Unsubscribe refs
  const unsubFeedRef = useRef<(() => void) | null>(null);
  const unsubProfileRef = useRef<(() => void) | null>(null);

  // Toast helper
  const toast = showToast || ((msg: string) => console.log(msg));

  // ─── Xử lý ?post= param khi mở link share ────────────────────────────────
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const postParam = params.get('post');
    const refParam = params.get('ref');
    if (postParam && refParam) {
      // Ghi tracking nhấp link share
      import('./services/statusService').then(({ recordShareClick }) => {
        recordShareClick(postParam, refParam).catch(() => {});
      });
      // Scroll đến bài viết sau 500ms
      setTimeout(() => {
        const el = document.getElementById(`status-post-${postParam}`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 800);
    }
  }, []);

  // ─── Navigate inside Status ───────────────────────────────────────────────
  const navigateStatus = useCallback((lcid?: string) => {
    const url = lcid ? `/status/${encodeURIComponent(lcid)}` : '/status';
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', url);
      window.dispatchEvent(new CustomEvent('cl-route-changed', { detail: { path: url } }));
    }
    setCurrentPath(url);
  }, []);

  const handleNavigateLcid = useCallback((lcid: string) => {
    navigateStatus(lcid);
    if (parentNavigate) parentNavigate(lcid);
  }, [navigateStatus, parentNavigate]);

  // ─── Đồng bộ với prop initialPath từ AppShell khi parent chuyển route ──────
  useEffect(() => {
    if (initialPath) {
      const clean = initialPath.split('?')[0].split('#')[0];
      setCurrentPath((prev) => (prev !== clean ? clean : prev));
    }
  }, [initialPath]);

  // ─── Listen browser back/forward ─────────────────────────────────────────
  useEffect(() => {
    const handlePop = () => {
      setCurrentPath(window.location.pathname);
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  // ─── Feed subscription ────────────────────────────────────────────────────
  useEffect(() => {
    if (view !== 'feed') return;

    setFeedLoading(true);
    subscribeStatusPosts((newPosts) => {
      setPosts(newPosts);
      setFeedLoading(false);
    }).then((unsub) => {
      unsubFeedRef.current = unsub;
    });

    return () => {
      if (unsubFeedRef.current) {
        unsubFeedRef.current();
        unsubFeedRef.current = null;
      }
    };
  }, [view]);

  // ─── Profile view: load user + their posts ────────────────────────────────
  useEffect(() => {
    if (view !== 'profile' || !pathLcid) return;

    setProfileLoading(true);
    setProfileError(null);
    setProfileUser(null);
    setProfilePosts([]);

    if (unsubProfileRef.current) {
      unsubProfileRef.current();
      unsubProfileRef.current = null;
    }

    fetchUserProfileByLcid(pathLcid)
      .then((userProfile) => {
        if (!userProfile) {
          setProfileError('Không tìm thấy người dùng này.');
          setProfileLoading(false);
          return;
        }
        setProfileUser(userProfile);

        subscribeStatusPosts((pPosts) => {
          setProfilePosts(pPosts);
          setProfileLoading(false);
        }, userProfile.lcid).then((unsub) => {
          unsubProfileRef.current = unsub;
        });
      })
      .catch((err: any) => {
        setProfileError(err?.message || 'Đã có lỗi khi tải hồ sơ người dùng.');
        setProfileLoading(false);
      });

    return () => {
      if (unsubProfileRef.current) {
        unsubProfileRef.current();
        unsubProfileRef.current = null;
      }
    };
  }, [view, pathLcid]);

  const handlePostDeleted = (postId: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    setProfilePosts((prev) => prev.filter((p) => p.id !== postId));
  };

  // ─── FEATURE TIPS (gợi ý tính năng) ─────────────────────────────────────
  const featureTips = [
    { icon: <Bot size={16} className="text-indigo-600" />, text: 'Tag @LCAI trong bài viết hoặc bình luận để nhận trả lời AI tức thì', color: 'bg-indigo-50 border-indigo-200' },
    { icon: <ImageIcon size={16} className="text-blue-600" />, text: 'Đính kèm link hình ảnh, YouTube, video MP4, âm thanh MP3 vào bài viết', color: 'bg-blue-50 border-blue-200' },
    { icon: <Star size={16} className="text-amber-600" />, text: 'Viết LaTeX: $x^2 + y^2 = r^2$ hoặc $$\\frac{a}{b}$$ để hiển thị công thức đẹp', color: 'bg-amber-50 border-amber-200' },
    { icon: <Tag size={16} className="text-emerald-600" />, text: 'Tag @lcid bạn bè trong bài viết để liên kết tới trang cá nhân của họ', color: 'bg-emerald-50 border-emerald-200' },
    { icon: <Share2 size={16} className="text-rose-600" />, text: 'Nút Share tạo link riêng có thể theo dõi từ ai chia sẻ và số lượt xem', color: 'bg-rose-50 border-rose-200' },
    { icon: <User size={16} className="text-purple-600" />, text: 'Trang cá nhân /status/:lcid — tùy chỉnh ảnh bìa, tiểu sử, thông tin công khai', color: 'bg-purple-50 border-purple-200' },
  ];

  // ─── PROFILE VIEW ─────────────────────────────────────────────────────────
  if (view === 'profile') {
    const isOwnProfile = currentUser && profileUser &&
      (currentUser.lcid === profileUser.lcid ||
        currentUser.ndid === profileUser.lcid ||
        currentUser.codeId === profileUser.codeId);

    return (
      <>
      <div className="h-full flex flex-col overflow-hidden bg-transparent">
        {/* Fixed Header */}
        <div className="shrink-0 px-4 pt-3 pb-2 border-b border-slate-200/60 bg-white/80 backdrop-blur-sm">
          <button
            type="button"
            onClick={() => navigateStatus()}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:text-blue-800 hover:bg-blue-50 px-3 py-1.5 rounded-xl transition-colors cursor-pointer"
          >
            <ArrowLeft size={14} />
            <span>Bảng tin</span>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-2xl mx-auto px-4 py-4">
            {profileLoading ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 size={32} className="animate-spin text-blue-600" />
              </div>
            ) : profileError ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center">
                <div className="text-4xl mb-3">🔍</div>
                <div className="text-sm font-bold text-slate-700">{profileError}</div>
                <button
                  type="button"
                  onClick={() => navigateStatus()}
                  className="mt-4 text-xs font-bold text-blue-600 hover:text-blue-800"
                >
                  Quay lại bảng tin
                </button>
              </div>
            ) : profileUser ? (
              <UserProfilePage
                profile={profileUser}
                posts={profilePosts}
                currentUser={currentUser}
                isOwnProfile={!!isOwnProfile}
                onNavigateLcid={handleNavigateLcid}
                showToast={showToast}
                onOpenChat={(peer) => setChatPeer(peer)}
              />
            ) : null}
          </div>
        </div>
      </div>

      {/* Floating Chat Panel (profile view) */}
      {currentUser && (
        <ChatPanel
          myCodeId={currentUser.codeId || currentUser.uid || ''}
          myLcid={currentUser.lcid || currentUser.ndid || ''}
          myName={currentUser.displayName || currentUser.fullname || ''}
          initialPeer={chatPeer}
          onClearInitialPeer={() => setChatPeer(null)}
        />
      )}
      </>
    );
  }

  // ─── FEED VIEW ────────────────────────────────────────────────────────────
  return (
    <>
    <div className="h-full flex flex-col overflow-hidden bg-transparent">
      {/* Feature Tips Panel */}
      {showFeatureTips && (
        <div className="shrink-0 bg-white border-b border-slate-200 shadow-sm">
          <div className="max-w-2xl mx-auto px-4 py-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-black text-slate-700 flex items-center gap-1.5">
                <Sparkles size={13} className="text-amber-500" />
                Tính năng nổi bật
              </span>
              <button onClick={() => setShowFeatureTips(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X size={14} />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {featureTips.map((tip, i) => (
                <div key={i} className={`flex items-start gap-2 p-2 rounded-xl border text-[11px] font-medium text-slate-700 ${tip.color}`}>
                  <div className="shrink-0 mt-0.5">{tip.icon}</div>
                  <span>{tip.text}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Personalization Panel */}
      {showPersonalization && (
        <StatusPersonalizationPanel
          onClose={() => setShowPersonalization(false)}
          onPrefsChange={setPrefs}
        />
      )}

      {/* Scrollable Feed */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-2xl mx-auto px-4 py-4 space-y-4 pb-20">


          {/* Create Post Box */}
          <CreatePostBox
            currentUser={currentUser}
            showToast={showToast}
            onRequestLogin={onRequestLogin}
          />

          {/* Feed */}
          {feedLoading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 size={32} className="animate-spin text-blue-600" />
            </div>
          ) : posts.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center">
              <div className="text-5xl mb-4">🌱</div>
              <div className="text-base font-black text-slate-700 mb-2">Bảng tin đang trống</div>
              <div className="text-sm text-slate-500 font-medium">
                Hãy là người đầu tiên đăng bài viết trên Status LC!
              </div>
            </div>
          ) : (
            <div className={`space-y-${prefs.feedLayout === 'compact' ? '2' : '4'}`}>
              {posts
                .filter((post) => {
                  if (!prefs.hideOwnPosts) return true;
                  const myCodeId = currentUser?.codeId;
                  const myLcid = currentUser?.lcid || currentUser?.ndid;
                  return post.authorCodeId !== myCodeId && post.authorLcid !== myLcid;
                })
                .map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  currentUser={currentUser}
                  onNavigateLcid={handleNavigateLcid}
                  onDelete={handlePostDeleted}
                  showToast={showToast}
                  fontSizeClass={prefs.fontSize === 'sm' ? 'text-sm' : prefs.fontSize === 'lg' ? 'text-lg' : 'text-base'}
                  compact={prefs.feedLayout === 'compact'}
                  showViewCount={prefs.showViewCount}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>

    {/* Floating Chat Panel */}
    {currentUser && (
      <ChatPanel
        myCodeId={currentUser.codeId || currentUser.uid || ''}
        myLcid={currentUser.lcid || currentUser.ndid || ''}
        myName={currentUser.displayName || currentUser.fullname || ''}
        initialPeer={chatPeer}
        onClearInitialPeer={() => setChatPeer(null)}
      />
    )}
    </>
  );
}

export default StatusApp;
