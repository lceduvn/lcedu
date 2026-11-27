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
  searchStatusUsers,
} from './services/statusService';
import { subscribeFriends } from './services/friendService';
import { PostDetailModal } from './components/PostDetailModal';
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

  // Bạn bè của user hiện tại (cho bộ lọc quyền xem 'friends')
  const [friendCodeIds, setFriendCodeIds] = useState<Set<string>>(new Set());

  // Tìm kiếm bài viết & người dùng
  const [searchQuery, setSearchQuery] = useState('');
  const [userSearchResults, setUserSearchResults] = useState<StatusUserProfile[]>([]);

  // Modal xem chi tiết bài viết (Threads style)
  const [selectedPost, setSelectedPost] = useState<StatusPost | null>(null);

  // Lắng nghe danh sách bạn bè
  useEffect(() => {
    if (!currentUser?.codeId) return;
    let unsub: (() => void) | null = null;
    subscribeFriends(currentUser.codeId, (friendsList) => {
      setFriendCodeIds(new Set(friendsList.map((f) => f.codeId)));
    }).then((u) => {
      unsub = u;
    });
    return () => {
      if (unsub) unsub();
    };
  }, [currentUser?.codeId]);

  // Tìm kiếm người dùng khi nhập query
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q || q.length < 2) {
      setUserSearchResults([]);
      return;
    }
    const timer = setTimeout(() => {
      searchStatusUsers(q).then((res) => {
        setUserSearchResults(res);
      });
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Bộ lọc quyền xem bài viết (public, friends, private, mentioned)
  const isPostVisibleToUser = (post: StatusPost): boolean => {
    // Admin / Owner luôn xem được để hỗ trợ kiểm duyệt & quản trị hệ thống
    if (currentUser && (currentUser.isAdmin || currentUser.codeId === '0000' || currentUser.lcid === 'lcedu')) {
      return true;
    }
    const isAuthor = currentUser && (
      currentUser.codeId === post.authorCodeId ||
      currentUser.lcid === post.authorLcid ||
      currentUser.ndid === post.authorLcid
    );
    if (isAuthor) return true; // Tác giả luôn thấy bài viết của mình

    const privacy = post.privacy || 'public';
    if (privacy === 'public') return true;
    if (privacy === 'private') return false; // Riêng tư -> người khác không thấy
    if (privacy === 'friends') {
      return friendCodeIds.has(post.authorCodeId);
    }
    if (privacy === 'mentioned') {
      const myLcid = (currentUser?.lcid || currentUser?.ndid || '').toLowerCase();
      return (post.taggedUsers || []).some((t) => t.toLowerCase() === myLcid);
    }
    return true;
  };

  // ─── Lắng nghe sự kiện click hashtag từ RichMediaRenderer ───────────────
  useEffect(() => {
    const handleSelectTag = (e: any) => {
      const tag = e.detail?.tag;
      if (tag) {
        setSearchQuery(`#${tag}`);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    window.addEventListener('status-select-tag', handleSelectTag);
    return () => window.removeEventListener('status-select-tag', handleSelectTag);
  }, []);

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
      // Mở modal bài viết tương tự Threads
      setTimeout(() => {
        const found = posts.find((p) => p.id === postParam);
        if (found) {
          setSelectedPost(found);
        } else {
          const el = document.getElementById(`status-post-${postParam}`);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 500);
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

  // ─── Listen browser back/forward & Multi-Tab Auth Sync ───────────────────
  useEffect(() => {
    const handlePop = () => {
      setCurrentPath(window.location.pathname);
    };

    // Lắng nghe thay đổi auth/session giữa các tab (khi tab khác logout hoặc đổi tài khoản)
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'nd_user' || e.key === 'nd_accounts') {
        window.dispatchEvent(new CustomEvent('nd-auth-state-changed', {
          detail: { state: e.newValue ? 'authenticated' : 'unauthenticated' }
        }));
      }
    };

    window.addEventListener('popstate', handlePop);
    window.addEventListener('storage', handleStorageChange);

    return () => {
      window.removeEventListener('popstate', handlePop);
      window.removeEventListener('storage', handleStorageChange);
    };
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
                posts={profilePosts.filter(isPostVisibleToUser)}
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


          {/* Thanh tìm kiếm Status LC: Tìm bài viết & Tìm người dùng */}
          <div className="relative">
            <div className="relative flex items-center bg-white rounded-2xl border border-slate-200/90 shadow-2xs focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100 transition-all">
              <Search className="w-4 h-4 text-slate-400 ml-3.5 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm kiếm bài viết, hashtag, người dùng (@lcid)..."
                className="w-full py-2.5 px-3 text-xs sm:text-sm bg-transparent outline-hidden text-slate-800 placeholder:text-slate-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="p-1.5 mr-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 cursor-pointer"
                  title="Xóa tìm kiếm"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Dropdown kết quả tìm kiếm người dùng */}
            {searchQuery.trim().length >= 2 && userSearchResults.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1.5 bg-white rounded-2xl border border-slate-200 shadow-xl p-2 z-30 space-y-1 animate-in fade-in">
                <div className="px-2 py-1 text-[10px] font-black uppercase text-slate-400 tracking-wider">
                  Người dùng ({userSearchResults.length})
                </div>
                {userSearchResults.map((u) => (
                  <div
                    key={u.codeId}
                    onClick={() => {
                      setSearchQuery('');
                      handleNavigateLcid(u.lcid);
                    }}
                    className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <img
                      src={getUserAvatarUrl(u.photoURL, u.displayName || u.fullname || u.lcid)}
                      alt="Avatar"
                      className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-slate-800 truncate">
                        {u.displayName || u.fullname || u.lcid}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        {u.lcid}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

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
                .filter(isPostVisibleToUser)
                .filter((post) => {
                  if (!prefs.hideOwnPosts) return true;
                  const myCodeId = currentUser?.codeId;
                  const myLcid = currentUser?.lcid || currentUser?.ndid;
                  return post.authorCodeId !== myCodeId && post.authorLcid !== myLcid;
                })
                .filter((post) => {
                  if (!searchQuery.trim()) return true;
                  const q = searchQuery.trim().toLowerCase();
                  const matchContent = post.content.toLowerCase().includes(q);
                  const matchAuthor = (post.authorName || '').toLowerCase().includes(q) || (post.authorLcid || '').toLowerCase().includes(q);
                  const matchTag = (post.taggedUsers || []).some((t) => t.toLowerCase().includes(q));
                  const cleanTag = q.replace(/^#/, '');
                  const matchHashtag = (post.hashtags || []).some((h) => h.toLowerCase().includes(cleanTag));
                  return matchContent || matchAuthor || matchTag || matchHashtag;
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
                  onOpenPostDetail={(p) => {
                    setSelectedPost(p);
                    if (typeof window !== 'undefined') {
                      window.history.pushState(null, '', `?post=${p.id}`);
                    }
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>

    {/* Khung hiển thị riêng cho bài viết (Threads style modal) */}
    <PostDetailModal
      post={selectedPost}
      currentUser={currentUser}
      isOpen={!!selectedPost}
      onClose={() => {
        setSelectedPost(null);
        if (typeof window !== 'undefined') {
          const clean = window.location.pathname;
          window.history.replaceState(null, '', clean);
        }
      }}
      onNavigateLcid={handleNavigateLcid}
      onDelete={handlePostDeleted}
      showToast={showToast}
    />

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
