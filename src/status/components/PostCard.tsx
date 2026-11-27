import React, { useState, useEffect, useRef } from 'react';
import {
  Heart,
  MessageCircle,
  Repeat2,
  Share2,
  Bookmark,
  MoreHorizontal,
  Send,
  Loader2,
  Pin,
  Eye,
  Bot,
  Sparkles,
  BarChart2,
  ShieldCheck,
  GraduationCap,
  Globe,
  Users,
  AtSign,
  Lock,
} from 'lucide-react';
import type { StatusPost, StatusComment } from '../types';
import {
  subscribePostComments,
  addPostComment,
  toggleLikeStatusPost,
  toggleLikePostComment,
  deleteStatusPost,
  deletePostComment,
  incrementShareStatusPost,
  incrementPostView,
  voteStatusPoll,
  updateStatusPostSettings,
} from '../services/statusService';
import { triggerReAuthNotice, isFirebasePermissionError } from '../../utils/reauthHelper';
import { RichMediaRenderer } from './RichMediaRenderer';
import { PollRenderer } from './PollRenderer';
import { ThreadsPostMenu } from './ThreadsPostMenu';
import { getUserAvatarUrl } from '../../utils/avatarHelper';
import { getUserRoleInfo } from '../../utils/userRoleHelper';
import { LCRichEditor } from '../../components/LCRichEditor';

import { StatusEngineBridge } from '../services/statusEngineBridge';

interface ThreadsPostCardProps {
  post: StatusPost;
  currentUser: any | null;
  onNavigateLcid?: (lcid: string) => void;
  onDelete?: (postId: string) => void;
  showToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
  fontSizeClass?: string;
  compact?: boolean;
  showViewCount?: boolean;
  defaultCommentsExpanded?: boolean;
  onOpenPostDetail?: (post: StatusPost) => void;
}

const authorRoleCache = new Map<string, string>();

function formatThreadsTime(ts: number): string {
  if (!ts) return '';
  const diff = Date.now() - ts;
  if (diff < 60000) return 'Vừa xong';
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}p`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d`;
  const d = new Date(ts);
  return `${d.getDate()} thg ${d.getMonth() + 1}`;
}

export const PostCard: React.FC<ThreadsPostCardProps> = ({
  post,
  currentUser,
  onNavigateLcid,
  onDelete,
  showToast,
  fontSizeClass = 'text-[15px]',
  compact,
  showViewCount,
  defaultCommentsExpanded = false,
  onOpenPostDetail,
}) => {
  const [liked, setLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(post.likesCount || 0);
  const [sharesCount, setSharesCount] = useState(post.sharesCount || 0);
  const [viewsCount, setViewsCount] = useState(post.viewsCount || 0);
  const [commentsExpanded, setCommentsExpanded] = useState(defaultCommentsExpanded);
  const [comments, setComments] = useState<StatusComment[]>([]);
  const [commentsCount, setCommentsCount] = useState(post.commentsCount || 0);
  const [commentText, setCommentText] = useState('');
  const [replyTo, setReplyTo] = useState<{ id: string; authorLcid: string; authorName: string } | null>(null);
  const [submittingComment, setSubmittingComment] = useState(false);
  const [lcaiResponding, setLcaiResponding] = useState(false);
  const [likeProcessing, setLikeProcessing] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const [pollData, setPollData] = useState(post.poll);
  const [postSettings, setPostSettings] = useState({
    isPinned: post.isPinned,
    isArchived: post.isArchived,
    hideLikeCount: post.hideLikeCount,
    replyPrivacy: post.replyPrivacy || 'anyone',
    privacy: post.privacy || 'public',
  });
  const [showInsights, setShowInsights] = useState(false);

  const likeLockRef = useRef(false);
  const unsubscribeRef = useRef<(() => void) | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const viewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [resolvedAuthorRole, setResolvedAuthorRole] = useState<string | undefined>(post.authorRole);

  useEffect(() => {
    if (post.authorRole && post.authorRole !== 'Thành viên' && post.authorRole !== 'member') {
      setResolvedAuthorRole(post.authorRole);
      return;
    }
    const targetCodeId = post.authorCodeId;
    if (!targetCodeId) return;

    if (authorRoleCache.has(targetCodeId)) {
      setResolvedAuthorRole(authorRoleCache.get(targetCodeId));
      return;
    }

    let isCancelled = false;
    async function lookupAuthorRole() {
      try {
        const { getFirestoreModules } = await import('../services/statusService');
        const { db, fs } = await getFirestoreModules();
        if (!db || isCancelled) return;
        const snap = await fs.getDoc(fs.doc(db, 'users', targetCodeId));
        if (snap.exists() && !isCancelled) {
          const d = snap.data();
          const info = getUserRoleInfo(d);
          authorRoleCache.set(targetCodeId, info.label);
          setResolvedAuthorRole(info.label);
        }
      } catch (_) {}
    }
    lookupAuthorRole();
    return () => { isCancelled = true; };
  }, [post.authorCodeId, post.authorRole]);

  const authorRoleInfo = getUserRoleInfo({
    authorCodeId: post.authorCodeId,
    authorLcid: post.authorLcid,
    authorRole: resolvedAuthorRole || post.authorRole,
  });

  const codeId = currentUser?.codeId || currentUser?.uid || '';
  const userLcid = currentUser?.lcid || currentUser?.ndid || '';
  const isOwner = Boolean(
    currentUser &&
    (codeId === post.authorCodeId ||
      userLcid === post.authorLcid ||
      currentUser.role === 'admin' ||
      currentUser.adminLevel === 'owner')
  );

  useEffect(() => {
    if (post.likes && codeId) {
      setLiked(Boolean(post.likes[codeId]));
    }
    setLikesCount(post.likesCount || 0);
    setSharesCount(post.sharesCount || 0);
    setViewsCount(post.viewsCount || 0);
    setCommentsCount(post.commentsCount || 0);
    setPollData(post.poll);
    setPostSettings({
      isPinned: post.isPinned,
      isArchived: post.isArchived,
      hideLikeCount: post.hideLikeCount,
      replyPrivacy: post.replyPrivacy || 'anyone',
      privacy: post.privacy || 'public',
    });
  }, [post, codeId]);

  // View tracking (sau 3s quan sát)
  useEffect(() => {
    if (!cardRef.current || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
          viewTimerRef.current = setTimeout(() => {
            incrementPostView(post.id, codeId || undefined).then((realCount) => {
              if (realCount !== null) setViewsCount(realCount);
              else setViewsCount((prev) => prev + 1);
            });
          }, 3000);
        } else {
          if (viewTimerRef.current) {
            clearTimeout(viewTimerRef.current);
            viewTimerRef.current = null;
          }
        }
      },
      { threshold: 0.5 }
    );
    observer.observe(cardRef.current);
    return () => {
      observer.disconnect();
      if (viewTimerRef.current) clearTimeout(viewTimerRef.current);
    };
  }, [post.id, codeId]);

  // Comments subscription
  useEffect(() => {
    if (!commentsExpanded) {
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
        unsubscribeRef.current = null;
      }
      return;
    }
    subscribePostComments(post.id, (cmts) => {
      setComments(cmts);
      setCommentsCount(cmts.length);
    }).then((unsub) => {
      unsubscribeRef.current = unsub;
    });
    return () => {
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
        unsubscribeRef.current = null;
      }
    };
  }, [commentsExpanded, post.id]);

  const handleLike = async () => {
    if (!currentUser) {
      showToast?.('Đăng nhập để thích bài viết', 'info');
      return;
    }
    // Chống double-click/spam tức thì ở cấp độ synchronous reference (chống race condition trước khi React state re-render)
    if (likeLockRef.current || likeProcessing) return;
    likeLockRef.current = true;
    setLikeProcessing(true);

    const wasLiked = liked;
    setLiked(!wasLiked);
    setLikesCount((prev) => (wasLiked ? prev - 1 : prev + 1));
    try {
      const isNowLiked = await toggleLikeStatusPost(post.id, {
        codeId,
        lcid: userLcid,
        name: currentUser.displayName || currentUser.fullname || userLcid,
      });
      setLiked(isNowLiked);
    } catch (err: any) {
      setLiked(wasLiked);
      setLikesCount((prev) => (wasLiked ? prev + 1 : prev - 1));
      showToast?.('Không thể tương tác, vui lòng thử lại', 'error');
      if (isFirebasePermissionError(err)) {
        triggerReAuthNotice({
          errorMessage: 'Lỗi 403 Forbidden / Permission Denied khi tương tác với bài viết.',
          sourceContext: 'Thích bài viết (Status LC)',
        });
      }
    } finally {
      likeLockRef.current = false;
      setLikeProcessing(false);
    }
  };

  const handleCopyLink = async () => {
    const refParam = codeId || 'guest';
    const shareUrl = `${window.location.origin}/status?post=${post.id}&ref=${refParam}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast?.('Đã sao chép liên kết bài viết!', 'success');
      const newCount = await incrementShareStatusPost(post.id, codeId || undefined);
      setSharesCount(newCount);
    } catch {
      showToast?.('Không thể sao chép liên kết', 'error');
    }
  };

  const handleVotePoll = async (optionId: string) => {
    if (!currentUser) {
      showToast?.('Đăng nhập để tham gia bình chọn', 'info');
      return;
    }
    try {
      await voteStatusPoll(post.id, optionId, codeId);
      // Optimistic update
      setPollData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          options: prev.options.map((opt) => {
            const votes = { ...(opt.votes || {}) };
            if (opt.id === optionId) votes[codeId] = Date.now();
            else delete votes[codeId];
            return { ...opt, votes, votesCount: Object.keys(votes).length };
          }),
        };
      });
      showToast?.('Đã ghi nhận bình chọn của bạn!', 'success');
    } catch (err: any) {
      showToast?.(err?.message || 'Không thể bình chọn', 'error');
      if (isFirebasePermissionError(err)) {
        triggerReAuthNotice({
          errorMessage: 'Lỗi 403 Forbidden / Permission Denied khi bình chọn.',
          sourceContext: 'Bình chọn thăm dò ý kiến (Status LC)',
        });
      }
    }
  };

  const handleTogglePin = async () => {
    const nextVal = !postSettings.isPinned;
    setPostSettings((prev) => ({ ...prev, isPinned: nextVal }));
    try {
      await updateStatusPostSettings(post.id, { isPinned: nextVal });
      showToast?.(nextVal ? 'Đã ghim bài viết lên đầu trang' : 'Đã bỏ ghim bài viết', 'success');
    } catch {
      setPostSettings((prev) => ({ ...prev, isPinned: !nextVal }));
    }
  };

  const handleToggleArchive = async () => {
    const nextVal = !postSettings.isArchived;
    setPostSettings((prev) => ({ ...prev, isArchived: nextVal }));
    try {
      await updateStatusPostSettings(post.id, { isArchived: nextVal });
      showToast?.(nextVal ? 'Đã lưu trữ bài viết' : 'Đã đưa bài viết trở lại bảng tin', 'success');
    } catch {
      setPostSettings((prev) => ({ ...prev, isArchived: !nextVal }));
    }
  };

  const handleToggleHideLike = async () => {
    const nextVal = !postSettings.hideLikeCount;
    setPostSettings((prev) => ({ ...prev, hideLikeCount: nextVal }));
    try {
      await updateStatusPostSettings(post.id, { hideLikeCount: nextVal });
      showToast?.(nextVal ? 'Đã ẩn số lượt thích trên bài viết' : 'Đã hiển thị lại số lượt thích', 'success');
    } catch {
      setPostSettings((prev) => ({ ...prev, hideLikeCount: !nextVal }));
    }
  };

  const handleChangePrivacy = async (privacy: 'public' | 'friends' | 'private' | 'mentioned') => {
    setPostSettings((prev) => ({ ...prev, privacy }));
    try {
      await updateStatusPostSettings(post.id, { privacy });
      const label = privacy === 'public' ? 'Công khai' : privacy === 'friends' ? 'Bạn bè' : privacy === 'mentioned' ? 'Được tag' : 'Chỉ mình tôi';
      showToast?.(`Đã cập nhật ai có thể xem bài viết: ${label}`, 'success');
    } catch {
      setPostSettings((prev) => ({ ...prev, privacy: post.privacy || 'public' }));
    }
  };

  const handleChangeReplyPrivacy = async (privacy: 'anyone' | 'following' | 'mentioned') => {
    setPostSettings((prev) => ({ ...prev, replyPrivacy: privacy }));
    try {
      await updateStatusPostSettings(post.id, { replyPrivacy: privacy });
      showToast?.('Đã cập nhật đối tượng có thể trả lời', 'success');
    } catch {}
  };

  const handleDelete = async () => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa bài viết này không?')) return;
    try {
      await deleteStatusPost(post.id);
      onDelete?.(post.id);
      showToast?.('Đã xóa bài viết', 'info');
    } catch (err: any) {
      console.error('[PostCard] Lỗi khi xóa bài viết:', err);
      showToast?.(err?.message || 'Không thể xóa bài viết', 'error');
      if (isFirebasePermissionError(err)) {
        triggerReAuthNotice({
          errorMessage: 'Lỗi 403 Forbidden / Permission Denied khi xóa bài viết.',
          sourceContext: 'Xóa bài viết (Status LC)',
        });
      }
    }
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    if (!currentUser) {
      showToast?.('Đăng nhập để trả lời', 'info');
      return;
    }

    // Kiểm tra quyền trả lời dựa trên replyPrivacy thông qua StatusEngineBridge
    const replyValidation = StatusEngineBridge.validateReplyPrivacy(
      {
        authorCodeId: post.authorCodeId,
        replyPrivacy: postSettings.replyPrivacy,
        taggedUsers: post.taggedUsers,
        content: post.content,
      },
      {
        uid: currentUser.uid || '',
        codeId,
        lcid: userLcid,
        displayName: currentUser.displayName || currentUser.fullname || userLcid,
        role: currentUser.role || 'member',
        adminLevel: currentUser.adminLevel,
      }
    );

    if (!replyValidation.isAllowed) {
      showToast?.(replyValidation.reason || 'Bạn không có quyền trả lời bài viết này.', 'error');
      return;
    }

    setSubmittingComment(true);
    try {
      await addPostComment(
        post.id,
        post,
        {
          postId: post.id,
          authorCodeId: codeId,
          authorLcid: userLcid,
          authorName: currentUser.displayName || currentUser.fullname || userLcid,
          authorPhoto: getUserAvatarUrl(currentUser.photoURL, currentUser.displayName || currentUser.fullname || userLcid),
          authorRole: getUserRoleInfo(currentUser).label,
          isAI: false,
          content: commentText.trim(),
          replyToCommentId: replyTo?.id,
          replyToAuthorLcid: replyTo?.authorLcid,
          replyToAuthorName: replyTo?.authorName,
        },
        comments,
        (isResponding) => setLcaiResponding(isResponding)
      );
      setCommentText('');
      setReplyTo(null);
    } catch (err: any) {
      showToast?.(err?.message || 'Không thể gửi trả lời', 'error');
      if (isFirebasePermissionError(err)) {
        triggerReAuthNotice({
          errorMessage: 'Lỗi 403 Forbidden / Permission Denied khi gửi bình luận.',
          sourceContext: 'Gửi bình luận (Status LC)',
        });
      }
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleLikeComment = async (commentId: string) => {
    if (!currentUser || !codeId) {
      showToast?.('Đăng nhập để thích bình luận', 'info');
      return;
    }
    try {
      await toggleLikePostComment(post.id, commentId, codeId);
    } catch {}
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!window.confirm('Xóa bình luận này?')) return;
    try {
      await deletePostComment(post.id, commentId);
      showToast?.('Đã xóa bình luận', 'info');
    } catch (err: any) {
      console.error('[PostCard] Lỗi khi xóa bình luận:', err);
      showToast?.(err?.message || 'Không thể xóa bình luận', 'error');
      if (isFirebasePermissionError(err)) {
        triggerReAuthNotice({
          errorMessage: 'Lỗi 403 Forbidden / Permission Denied khi xóa bình luận.',
          sourceContext: 'Xóa bình luận (Status LC)',
        });
      }
    }
  };

  return (
    <article
      id={`status-post-${post.id}`}
      ref={cardRef}
      className="group relative bg-white/95 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-sm hover:border-slate-300 hover:shadow-md transition-all p-4 sm:p-5"
    >
      {/* Ghim bài viết thông báo */}
      {postSettings.isPinned && (
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-blue-600 mb-2.5 ml-1">
          <Pin size={12} className="fill-blue-600" />
          <span>Bài viết đã ghim</span>
        </div>
      )}

      {/* ── CẤU TRÚC 2 CỘT THREADS NỀN SÁNG ── */}
      <div className="flex items-start gap-3 sm:gap-3.5">
        {/* CỘT TRÁI: Avatar + Threadline Connector */}
        <div className="flex flex-col items-center shrink-0 self-stretch">
          <button
            type="button"
            onClick={() => onNavigateLcid?.(post.authorLcid)}
            className="relative cursor-pointer transition-transform hover:scale-105"
            title={`Xem trang ${post.authorLcid}`}
          >
            <img
              src={getUserAvatarUrl(post.authorPhoto, post.authorName || post.authorLcid)}
              alt="avatar"
              className="w-10 h-10 rounded-full object-cover border border-slate-200 shadow-xs"
              onError={(e) => {
                (e.target as HTMLImageElement).src = getUserAvatarUrl('', post.authorName || post.authorLcid);
              }}
            />
          </button>

          {/* Đường kẻ threadline nếu có mở comment */}
          {commentsExpanded && (
            <div className="w-[2px] flex-1 bg-slate-200 my-2 rounded-full transition-all" />
          )}
        </div>

        {/* CỘT PHẢI: Header, Content, Media, Poll, Actions */}
        <div className="flex-1 min-w-0">
          {/* Header */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
              <button
                type="button"
                onClick={() => onNavigateLcid?.(post.authorLcid)}
                className="text-[14px] sm:text-[15px] font-extrabold text-slate-900 hover:text-blue-700 hover:underline cursor-pointer truncate"
              >
                {post.authorName}
              </button>
              {/* Hiển thị vai trò cạnh tên người đăng */}
              <span
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-black border tracking-wide select-none ${authorRoleInfo.badgeClasses}`}
                title={`Vai trò: ${authorRoleInfo.label}`}
              >
                {authorRoleInfo.roleType === 'owner' && <ShieldCheck size={11} className="text-rose-600 shrink-0" />}
                {authorRoleInfo.roleType === 'admin' && <ShieldCheck size={11} className="text-amber-600 shrink-0" />}
                {authorRoleInfo.roleType === 'teacher' && <GraduationCap size={11} className="text-emerald-600 shrink-0" />}
                {authorRoleInfo.roleType === 'ai' && <Bot size={11} className="text-purple-600 shrink-0" />}
                {authorRoleInfo.roleType === 'student' && <Sparkles size={11} className="text-blue-600 shrink-0" />}
                <span>{authorRoleInfo.label}</span>
              </span>
              {/* RAW STRING LCID */}
              <span className="text-xs text-slate-400 font-mono select-none">
                {post.authorLcid}
              </span>
              <span className="text-slate-300 text-xs">·</span>
              <span
                onClick={() => onOpenPostDetail?.(post)}
                className={`text-xs text-slate-400 font-medium whitespace-nowrap inline-flex items-center gap-1 ${onOpenPostDetail ? 'hover:underline hover:text-slate-700 cursor-pointer' : ''}`}
                title={`Đăng lúc ${formatThreadsTime(post.createdAt)}`}
              >
                <span>{formatThreadsTime(post.createdAt)}</span>
                {postSettings.privacy === 'friends' && <span title="Ai có thể xem: Bạn bè"><Users size={11} className="text-slate-400 inline" /></span>}
                {postSettings.privacy === 'mentioned' && <span title="Ai có thể xem: Được tag"><AtSign size={11} className="text-slate-400 inline" /></span>}
                {postSettings.privacy === 'private' && <span title="Ai có thể xem: Chỉ mình tôi"><Lock size={11} className="text-slate-400 inline" /></span>}
                {(postSettings.privacy === 'public' || !postSettings.privacy) && <span title="Ai có thể xem: Công khai"><Globe size={11} className="text-slate-400 inline" /></span>}
              </span>
            </div>

            {/* Menu 3 chấm (Threads Context Menu) */}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                title="Tùy chọn bài viết"
              >
                <MoreHorizontal size={18} />
              </button>

              <ThreadsPostMenu
                isOpen={menuOpen}
                onClose={() => setMenuOpen(false)}
                isOwner={isOwner}
                isPinned={postSettings.isPinned}
                isArchived={postSettings.isArchived}
                hideLikeCount={postSettings.hideLikeCount}
                privacy={postSettings.privacy as any}
                onChangePrivacy={isOwner ? handleChangePrivacy : undefined}
                replyPrivacy={postSettings.replyPrivacy}
                onCopyLink={handleCopyLink}
                onTogglePin={isOwner ? handleTogglePin : undefined}
                onToggleArchive={isOwner ? handleToggleArchive : undefined}
                onToggleHideLikeCount={isOwner ? handleToggleHideLike : undefined}
                onChangeReplyPrivacy={isOwner ? handleChangeReplyPrivacy : undefined}
                onViewInsights={isOwner ? () => setShowInsights(true) : undefined}
                onDelete={isOwner ? handleDelete : undefined}
              />
            </div>
          </div>

          {/* Post Content */}
          <div className={`mt-1.5 text-slate-800 font-normal leading-relaxed break-words ${fontSizeClass}`}>
            <RichMediaRenderer
              content={post.content}
              media={post.media}
              onNavigateLcid={onNavigateLcid}
            />
          </div>

          {/* Cuộc thăm dò ý kiến (Poll) nếu có */}
          {pollData && (
            <PollRenderer
              postId={post.id}
              poll={pollData}
              userCodeId={codeId}
              onVote={handleVotePoll}
            />
          )}

          {/* ── CỤM NÚT TƯƠNG TÁC CHUẨN THREADS NỀN SÁNG ── */}
          <div className="flex items-center gap-1 sm:gap-2 mt-3 -ml-2 text-slate-600">
            {/* Like button */}
            <button
              type="button"
              onClick={handleLike}
              disabled={likeProcessing}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold hover:bg-slate-100 transition-all cursor-pointer ${
                liked ? 'text-rose-600' : ''
              }`}
              title="Thích"
            >
              <Heart
                size={18}
                className={liked ? 'fill-rose-500 text-rose-500 scale-110 transition-transform' : 'transition-transform hover:scale-110'}
              />
              {!postSettings.hideLikeCount && likesCount > 0 && (
                <span>{likesCount}</span>
              )}
            </button>

            {/* Comment button */}
            <button
              type="button"
              onClick={() => {
                if (onOpenPostDetail) {
                  onOpenPostDetail(post);
                } else {
                  setCommentsExpanded((prev) => !prev);
                }
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold hover:bg-slate-100 transition-all cursor-pointer"
              title="Bình luận"
            >
              <MessageCircle size={18} className="transition-transform hover:scale-110" />
              {commentsCount > 0 && <span>{commentsCount}</span>}
            </button>

            {/* Repost / Quote button (Tạm ẩn theo yêu cầu người dùng) */}
            {false && (
              <button
                type="button"
                onClick={handleCopyLink}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold hover:bg-slate-100 transition-all cursor-pointer"
                title="Đăng lại / Chia sẻ"
              >
                <Repeat2 size={18} className="transition-transform hover:scale-110" />
                {sharesCount > 0 && <span>{sharesCount}</span>}
              </button>
            )}

            {/* Share link button */}
            <button
              type="button"
              onClick={handleCopyLink}
              className="p-1.5 rounded-full hover:bg-slate-100 transition-all cursor-pointer"
              title="Chia sẻ liên kết"
            >
              <Share2 size={17} />
            </button>

            {/* Bookmark button */}
            <button
              type="button"
              onClick={() => {
                setSaved(!saved);
                showToast?.(saved ? 'Đã bỏ lưu bài viết' : 'Đã lưu bài viết vào mục yêu thích', 'info');
              }}
              className={`p-1.5 rounded-full hover:bg-slate-100 transition-all cursor-pointer ml-auto ${
                saved ? 'text-blue-600' : ''
              }`}
              title="Lưu"
            >
              <Bookmark size={17} className={saved ? 'fill-blue-600 text-blue-600' : ''} />
            </button>
          </div>

          {/* Dòng tóm tắt thống kê Threads (Số lượt xem, người thích) */}
          <div className="flex items-center gap-2 mt-2 text-[12px] text-slate-500 font-medium">
            {!postSettings.hideLikeCount && (
              <>
                {commentsCount > 0 && <span>{commentsCount} câu trả lời</span>}
                {commentsCount > 0 && likesCount > 0 && <span>·</span>}
                {likesCount > 0 && <span>{likesCount} lượt thích</span>}
                {(commentsCount > 0 || likesCount > 0) && viewsCount > 0 && <span>·</span>}
              </>
            )}
            {viewsCount > 0 && (
              <span className="flex items-center gap-1">
                <Eye size={12} />
                <span>{viewsCount} lượt xem</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ── MODAL THÔNG TIN CHI TIẾT (INSIGHTS) NỀN SÁNG ── */}
      {showInsights && (
        <div className="mt-3 p-4 rounded-2xl bg-slate-50 border border-slate-200 animate-in fade-in">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <BarChart2 size={14} className="text-blue-600" />
              Thông tin chi tiết bài viết
            </span>
            <button
              type="button"
              onClick={() => setShowInsights(false)}
              className="text-xs text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              Đóng
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center pt-1">
            <div className="p-2 rounded-xl bg-white border border-slate-200/80 shadow-xs">
              <div className="text-base font-extrabold text-slate-900">{viewsCount}</div>
              <div className="text-[10px] text-slate-500 uppercase font-bold">Lượt xem</div>
            </div>
            <div className="p-2 rounded-xl bg-white border border-slate-200/80 shadow-xs">
              <div className="text-base font-extrabold text-slate-900">{likesCount}</div>
              <div className="text-[10px] text-slate-500 uppercase font-bold">Lượt thích</div>
            </div>
            <div className="p-2 rounded-xl bg-white border border-slate-200/80 shadow-xs">
              <div className="text-base font-extrabold text-slate-900">{commentsCount}</div>
              <div className="text-[10px] text-slate-500 uppercase font-bold">Bình luận</div>
            </div>
          </div>
        </div>
      )}

      {/* ── KHU VỰC BÌNH LUẬN DẠNG CÂY (THREAD COMMENTS) NỀN SÁNG ── */}
      {commentsExpanded && (
        <div className="mt-4 pt-4 border-t border-slate-100 space-y-3.5">
          {/* Ô nhập bình luận nhanh bằng Nhập liệu LC */}
          {replyTo && (
            <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-700 font-semibold mb-2">
              <span className="flex items-center gap-1.5">
                <span>Đang trả lời</span>
                <span className="font-bold text-blue-800">@{replyTo.authorLcid}</span>
              </span>
              <button
                type="button"
                onClick={() => setReplyTo(null)}
                className="text-blue-500 hover:text-blue-700 cursor-pointer font-bold px-1"
              >
                ✕
              </button>
            </div>
          )}
          <form onSubmit={handleSubmitComment} className="flex items-start gap-2.5">
            <img
              src={getUserAvatarUrl(currentUser?.photoURL, currentUser?.displayName || currentUser?.fullname || userLcid)}
              alt="me"
              className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0 mt-1"
              onError={(e) => {
                (e.target as HTMLImageElement).src = getUserAvatarUrl('', currentUser?.displayName || currentUser?.fullname || userLcid);
              }}
            />
            <div className="flex-1 min-w-0 space-y-1.5">
              <LCRichEditor
                value={commentText}
                onChange={setCommentText}
                placeholder={`Trả lời ${post.authorName}... (Tag @LCAI, hỗ trợ $LaTeX$, ảnh, tệp)`}
                minRows={1}
                disabled={submittingComment}
                enableMention={true}
                showToolbar={true}
                enableImageUpload={true}
                enableFileUpload={true}
                showToast={showToast}
                containerClassName="!rounded-2xl shadow-xs text-xs"
              />
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    if (!commentText.includes('@LCAI') && !commentText.includes('@lcai')) {
                      setCommentText((prev) => (prev ? prev + ' @LCAI ' : '@LCAI '));
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100/80 transition-colors cursor-pointer"
                  title="Hỏi trợ lý LCAI giải bài, hướng dẫn hoặc trò chuyện"
                >
                  <Sparkles size={11} className="text-indigo-600" />
                  <span>Hỏi @LCAI</span>
                </button>
                <button
                  type="submit"
                  disabled={!commentText.trim() || submittingComment}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-40 cursor-pointer transition-colors shadow-xs"
                >
                  {submittingComment ? (
                    <>
                      <Loader2 size={12} className="animate-spin" />
                      <span>Đang gửi...</span>
                    </>
                  ) : (
                    <>
                      <Send size={12} />
                      <span>Trả lời</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>

          {/* Trạng thái @LCAI đang trả lời */}
          {lcaiResponding && (
            <div className="flex items-center gap-2 p-2.5 rounded-2xl bg-indigo-50/80 border border-indigo-200/60 text-xs text-indigo-700 font-bold animate-pulse">
              <Bot size={14} className="text-indigo-600" />
              <span>LCAI đang soạn câu trả lời cho bạn...</span>
            </div>
          )}

          {/* Danh sách bình luận dạng cây */}
          <div className="space-y-3 pt-2">
            {comments.map((cmt) => {
              const cmtCanDelete = Boolean(
                currentUser &&
                (codeId === cmt.authorCodeId ||
                  currentUser.role === 'admin' ||
                  currentUser.adminLevel === 'owner')
              );
              const cmtIsLiked = Boolean(currentUser && cmt.likes && cmt.likes[codeId]);
              const cmtRoleInfo = getUserRoleInfo({
                authorCodeId: cmt.authorCodeId,
                authorLcid: cmt.authorLcid,
                authorRole: cmt.authorRole,
                isAI: cmt.isAI,
              });

              return (
                <div key={cmt.id} className={`flex items-start gap-2.5 group relative ${cmt.replyToCommentId ? 'ml-6 pl-3 border-l-2 border-slate-200' : ''}`}>
                  {cmt.replyToAuthorLcid && (
                    <div className="absolute -top-2.5 left-3 text-[10px] text-slate-400 flex items-center gap-1 font-sans">
                      <span>↳ trả lời</span>
                      <span className="font-bold text-slate-600 font-mono">{cmt.replyToAuthorLcid}</span>
                    </div>
                  )}
                  {/* Avatar comment */}
                  <button
                    type="button"
                    onClick={() => onNavigateLcid?.(cmt.authorLcid)}
                    className="shrink-0 cursor-pointer mt-0.5"
                  >
                    <img
                      src={cmt.isAI ? '/assets/images/logo.svg' : getUserAvatarUrl(cmt.authorPhoto, cmt.authorName || cmt.authorLcid)}
                      alt="avatar"
                      className={`w-7 h-7 rounded-full object-cover border ${
                        cmt.isAI ? 'border-indigo-400 ring-2 ring-indigo-200' : 'border-slate-200'
                      }`}
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = cmt.isAI ? '/assets/images/logo.svg' : getUserAvatarUrl('', cmt.authorName || cmt.authorLcid);
                      }}
                    />
                  </button>

                  {/* Nội dung comment */}
                  <div className="flex-1 min-w-0">
                    <div className="bg-slate-50/90 rounded-2xl px-3.5 py-2.5 border border-slate-200/70 shadow-2xs">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className={`text-xs font-bold ${cmt.isAI ? 'text-indigo-600' : 'text-slate-900'}`}>
                            {cmt.isAI ? '🤖 LCAI' : (cmt.authorName || cmt.authorLcid)}
                          </span>
                          <span
                            className={`inline-flex items-center px-1.5 py-0.2 rounded-md text-[9px] font-black border uppercase tracking-wider select-none ${cmtRoleInfo.badgeClasses}`}
                            title={`Vai trò: ${cmtRoleInfo.label}`}
                          >
                            {cmtRoleInfo.label}
                          </span>
                          {!cmt.isAI && (
                            <span className="text-[10px] text-slate-400 font-mono">{cmt.authorLcid}</span>
                          )}
                          {cmt.authorLcid === post.authorLcid && (
                            <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full bg-slate-200 text-slate-600">
                              Tác giả
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-400">
                          {formatThreadsTime(cmt.createdAt)}
                        </span>
                      </div>

                      <RichMediaRenderer content={cmt.content} onNavigateLcid={onNavigateLcid} />
                    </div>

                    {/* Comment actions */}
                    <div className="flex items-center gap-3 mt-1 ml-2 text-[11px] text-slate-500">
                      <button
                        type="button"
                        onClick={() => {
                          setReplyTo({ id: cmt.id, authorLcid: cmt.authorLcid, authorName: cmt.authorName || cmt.authorLcid });
                          if (!commentText.includes(cmt.authorLcid)) {
                            setCommentText(prev => (prev ? `${prev} @${cmt.authorLcid} ` : `@${cmt.authorLcid} `));
                          }
                        }}
                        className="hover:text-blue-600 font-semibold transition-colors cursor-pointer"
                      >
                        Trả lời
                      </button>

                      <button
                        type="button"
                        onClick={() => handleLikeComment(cmt.id)}
                        className={`flex items-center gap-1 font-semibold transition-colors cursor-pointer ${
                          cmtIsLiked ? 'text-rose-500' : 'hover:text-rose-500'
                        }`}
                      >
                        <Heart size={12} className={cmtIsLiked ? 'fill-rose-500' : ''} />
                        {cmt.likesCount > 0 && <span>{cmt.likesCount}</span>}
                      </button>

                      {cmtCanDelete && (
                        <button
                          type="button"
                          onClick={() => handleDeleteComment(cmt.id)}
                          className="hover:text-rose-500 transition-colors cursor-pointer opacity-0 group-hover:opacity-100"
                        >
                          Xóa
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </article>
  );
};
export default PostCard;
