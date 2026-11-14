import React, { useState, useEffect, useRef } from 'react';
import {
  Heart,
  MessageCircle,
  Share2,
  Trash2,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Bot,
  ThumbsUp,
  Send,
  Reply,
  Loader2,
  Eye,
  Link2,
  Check,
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
  fetchTagUserSuggestions,
} from '../services/statusService';
import { RichMediaRenderer } from './RichMediaRenderer';
import { getUserAvatarUrl } from '../../utils/avatarHelper';

interface PostCardProps {
  post: StatusPost;
  currentUser: any | null;
  onNavigateLcid?: (lcid: string) => void;
  onDelete?: (postId: string) => void;
  showToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
  fontSizeClass?: string;
  compact?: boolean;
  showViewCount?: boolean;
}

function formatTimeAgo(ts: number): string {
  if (!ts) return '';
  const diff = Date.now() - ts;
  if (diff < 60000) return 'Vừa xong';
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins} phút trước`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} giờ trước`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days} ngày trước`;
  const d = new Date(ts);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

function getRoleBadge(user: Partial<StatusPost>): { label: string; color: string } | null {
  if (!user.authorRole) return null;
  const r = (user.authorRole || '').toLowerCase();
  // Vai trò cao nhất ưu tiên trước
  if (r === 'owner') return { label: 'Owner', color: 'bg-purple-50 text-purple-700 border-purple-200' };
  if (r === 'admin') return { label: 'Admin', color: 'bg-orange-50 text-orange-600 border-orange-200' };
  if (r === 'teacher' || r === 'giáo viên') return { label: 'GV', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  if (r === 'trợ lý ai lc edu' || r === 'lcai' || r === 'ai') return { label: 'AI', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' };
  return null;
}

export const PostCard: React.FC<PostCardProps> = ({
  post,
  currentUser,
  onNavigateLcid,
  onDelete,
  showToast,
  fontSizeClass = 'text-base',
  compact = false,
  showViewCount: showViewCountPref = true,
}) => {
  const [liked, setLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(post.likesCount || 0);
  const [sharesCount, setSharesCount] = useState(post.sharesCount || 0);
  const [viewsCount, setViewsCount] = useState(post.viewsCount || 0);
  const [commentsExpanded, setCommentsExpanded] = useState(false);
  const [comments, setComments] = useState<StatusComment[]>([]);
  const [commentsCount, setCommentsCount] = useState(post.commentsCount || 0);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [lcaiResponding, setLcaiResponding] = useState(false);
  const [likeProcessing, setLikeProcessing] = useState(false);
  const [shareProcessing, setShareProcessing] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [showLikesDetail, setShowLikesDetail] = useState(false);
  // Tag autocomplete for comment
  const [cmtTagSuggestions, setCmtTagSuggestions] = useState<{ lcid: string; name: string }[]>([]);
  const [showCmtTagMenu, setShowCmtTagMenu] = useState(false);
  const [cmtTagQuery, setCmtTagQuery] = useState('');
  const [cmtTagAtIndex, setCmtTagAtIndex] = useState(-1);
  const commentInputRef = useRef<HTMLInputElement>(null);
  const unsubscribeRef = useRef<(() => void) | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const viewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const codeId = currentUser?.codeId || currentUser?.uid || '';
  const userLcid = currentUser?.lcid || currentUser?.ndid || '';

  // Check initial like state
  useEffect(() => {
    if (post.likes && codeId) {
      setLiked(!!post.likes[codeId]);
    }
    setLikesCount(post.likesCount || 0);
    setSharesCount(post.sharesCount || 0);
    setViewsCount(post.viewsCount || 0);
    setCommentsCount(post.commentsCount || 0);
  }, [post, codeId]);

  // ─── IntersectionObserver: đếm lượt xem thật sau 3s ─────────────────────
  useEffect(() => {
    if (!cardRef.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
          // Bài đang được nhìn ≥50% → bắt đầu đếm 3s
          viewTimerRef.current = setTimeout(() => {
            incrementPostView(post.id, codeId || undefined).then((realCount) => {
              if (realCount !== null) setViewsCount(realCount);
              else setViewsCount((prev) => prev + 1);
            });
          }, 3000);
        } else {
          // Bài rời khỏi viewport → hủy timer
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

  // Subscribe to comments when expanded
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
      if (showToast) showToast('Đăng nhập để thả tim bài viết', 'info');
      return;
    }
    if (likeProcessing) return;
    setLikeProcessing(true);

    // Optimistic update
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
      // Rollback
      setLiked(wasLiked);
      setLikesCount((prev) => (wasLiked ? prev + 1 : prev - 1));
      if (showToast) showToast('Không thể thả tim, thử lại sau', 'error');
    } finally {
      setLikeProcessing(false);
    }
  };

  const handleShare = async () => {
    if (shareProcessing) return;
    setShareProcessing(true);

    try {
      // Link có tracking: ?post=<id>&ref=<sharerCodeId>
      const refParam = codeId || 'guest';
      const shareUrl = `${window.location.origin}/status?post=${post.id}&ref=${refParam}`;

      if (navigator.share) {
        await navigator.share({
          title: `${post.authorName} trên Status LC`,
          text: post.content.slice(0, 120) + (post.content.length > 120 ? '...' : ''),
          url: shareUrl,
        });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        setShareCopied(true);
        setTimeout(() => setShareCopied(false), 2000);
        if (showToast) showToast('Đã sao chép link bài viết!', 'info');
      }
      const newCount = await incrementShareStatusPost(post.id, codeId || undefined);
      setSharesCount(newCount);
    } catch (_) {
    } finally {
      setShareProcessing(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Xóa bài viết này?')) return;
    try {
      await deleteStatusPost(post.id);
      if (onDelete) onDelete(post.id);
      if (showToast) showToast('Đã xóa bài viết', 'info');
    } catch {
      if (showToast) showToast('Không thể xóa bài viết', 'error');
    }
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    if (!currentUser) {
      if (showToast) showToast('Đăng nhập để bình luận', 'info');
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
          authorRole: currentUser.role === 'owner' ? 'owner'
            : currentUser.role === 'admin' ? 'admin'
            : (currentUser.eduRole === 'teacher' || currentUser.isVerifiedTeacher || currentUser.teacherTier === 'verified') ? 'teacher'
            : currentUser.role || currentUser.eduRole || 'member',
          isAI: false,
          content: commentText.trim(),
        },
        comments,
        (isResponding) => setLcaiResponding(isResponding)
      );
      setCommentText('');
    } catch (err: any) {
      if (showToast) showToast(err?.message || 'Không thể gửi bình luận', 'error');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!window.confirm('Xóa bình luận này?')) return;
    try {
      await deletePostComment(post.id, commentId);
      if (showToast) showToast('Đã xóa bình luận', 'info');
    } catch {
      if (showToast) showToast('Không thể xóa bình luận', 'error');
    }
  };

  const handleLikeComment = async (commentId: string) => {
    if (!currentUser || !codeId) {
      if (showToast) showToast('Đăng nhập để thả tim bình luận', 'info');
      return;
    }
    try {
      await toggleLikePostComment(post.id, commentId, codeId);
    } catch {}
  };

  const canDelete =
    currentUser &&
    (codeId === post.authorCodeId ||
      currentUser.role === 'admin' ||
      currentUser.adminLevel === 'owner');

  const badge = getRoleBadge(post);
  const likesArr = Object.values(post.likes || {}).slice(0, 5);

  // Comment tag autocomplete handlers
  const handleCmtChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setCommentText(val);
    const cursor = e.target.selectionStart ?? val.length;
    const textBefore = val.slice(0, cursor);
    const atMatch = textBefore.match(/@([a-zA-Z0-9_.]*)$/);
    if (atMatch) {
      const q = atMatch[1];
      setCmtTagQuery(q);
      setCmtTagAtIndex(textBefore.lastIndexOf('@'));
      setShowCmtTagMenu(true);
      const suggestions = await fetchTagUserSuggestions(q);
      setCmtTagSuggestions(suggestions.slice(0, 5));
    } else {
      setShowCmtTagMenu(false);
      setCmtTagSuggestions([]);
    }
  };

  const handleSelectCmtTag = (lcid: string) => {
    const inp = commentInputRef.current;
    if (!inp) return;
    const before = commentText.slice(0, cmtTagAtIndex);
    const after = commentText.slice(cmtTagAtIndex + 1 + cmtTagQuery.length);
    const newVal = before + '@' + lcid + ' ' + after;
    setCommentText(newVal);
    setShowCmtTagMenu(false);
    setCmtTagSuggestions([]);
    setTimeout(() => {
      const pos = cmtTagAtIndex + lcid.length + 2;
      inp.setSelectionRange(pos, pos);
      inp.focus();
    }, 0);
  };

  return (
    <article
      id={`status-post-${post.id}`}
      ref={cardRef}
      className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden transition-shadow hover:shadow-md"
    >
      {/* Post Header */}
      <div className="p-4 sm:p-5 pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <button
              type="button"
              onClick={() => onNavigateLcid?.(post.authorLcid)}
              className="shrink-0"
              title={`Xem trang cá nhân ${post.authorLcid}`}
            >
              <img
                src={getUserAvatarUrl(post.authorPhoto, post.authorName || post.authorLcid)}
                alt="avatar"
                className="w-10 h-10 rounded-full object-cover border border-slate-200 hover:border-blue-400 transition-colors"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = getUserAvatarUrl('', post.authorName || post.authorLcid);
                }}
              />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => onNavigateLcid?.(post.authorLcid)}
                  className="text-sm font-extrabold text-slate-800 hover:text-blue-700 transition-colors"
                >
                  {post.authorName}
                </button>
                {/* RAW STRING LCID */}
                <span className="text-xs text-slate-400 font-mono">
                  {post.authorLcid}
                </span>
                {badge && (
                  <span
                    className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded border ${badge.color}`}
                  >
                    {badge.label}
                  </span>
                )}
              </div>
              <span className="text-xs text-slate-400 font-medium">
                {formatTimeAgo(post.createdAt)}
              </span>
            </div>
          </div>

          {canDelete && (
            <button
              type="button"
              onClick={handleDelete}
              className="p-1.5 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50 transition-colors shrink-0 cursor-pointer"
              title="Xóa bài viết"
            >
              <Trash2 size={15} />
            </button>
          )}
        </div>

        {/* Post Content: Text + Media */}
        <div className={`mt-3.5 ${fontSizeClass}`}>
          <RichMediaRenderer
            content={post.content}
            media={post.media}
            onNavigateLcid={onNavigateLcid}
          />
        </div>
      </div>

      {/* Interaction Counts bar */}
      <div className="px-5 py-2 flex items-center justify-between gap-3 border-t border-slate-100">
        <div className="flex items-center gap-3 text-xs text-slate-500 font-medium">
          {likesCount > 0 && (
            <button
              type="button"
              className="flex items-center gap-1 hover:text-rose-500 transition-colors cursor-pointer"
              onClick={() => setShowLikesDetail((p) => !p)}
            >
              <span className="text-rose-500">❤</span>
              <span>{likesCount} lượt thích</span>
            </button>
          )}
          {commentsCount > 0 && (
            <span
              className="cursor-pointer hover:text-blue-600 transition-colors"
              onClick={() => setCommentsExpanded((p) => !p)}
            >
              {commentsCount} bình luận
            </span>
          )}
          {sharesCount > 0 && (
            <span>{sharesCount} lượt chia sẻ</span>
          )}
        </div>
        {/* Lượt xem */}
        {showViewCountPref && viewsCount > 0 && (
          <div className="flex items-center gap-1 text-[11px] text-slate-400 font-medium">
            <Eye size={12} />
            <span>{viewsCount}</span>
          </div>
        )}
      </div>

      {/* Likes detail popover */}
      {showLikesDetail && likesArr.length > 0 && (
        <div className="mx-4 mb-2 p-3 rounded-2xl bg-rose-50/70 border border-rose-200/60 text-xs font-medium text-slate-700 flex flex-wrap gap-1.5 animate-in fade-in">
          {likesArr.map((l: any, idx) => (
            <span key={idx} className="inline-flex items-center gap-1 bg-white border border-rose-200 px-2 py-0.5 rounded-full text-[11px] font-bold text-rose-600">
              ❤ {l.lcid || l.name || '?'}
            </span>
          ))}
          {Object.keys(post.likes || {}).length > 5 && (
            <span className="text-slate-500 text-[11px] self-center">
              và {Object.keys(post.likes || {}).length - 5} người khác...
            </span>
          )}
        </div>
      )}

      {/* Action Buttons */}
      <div className="px-4 pb-3 flex items-center gap-1 border-t border-slate-100 pt-2">
        {/* Like */}
        <button
          type="button"
          onClick={handleLike}
          disabled={likeProcessing}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
            liked
              ? 'text-rose-600 bg-rose-50 hover:bg-rose-100'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Heart
            size={15}
            className={liked ? 'fill-rose-500 text-rose-500' : ''}
          />
          <span>{liked ? 'Đã thích' : 'Thích'}</span>
        </button>

        {/* Comment */}
        <button
          type="button"
          onClick={() => setCommentsExpanded((p) => !p)}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-2xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-all cursor-pointer"
        >
          <MessageCircle size={15} />
          <span>Bình luận</span>
        </button>

        {/* Share */}
        <button
          type="button"
          onClick={handleShare}
          disabled={shareProcessing}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
            shareCopied
              ? 'text-emerald-600 bg-emerald-50'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          {shareCopied ? <Check size={15} /> : <Share2 size={15} />}
          <span>{shareCopied ? 'Đã sao chép!' : 'Chia sẻ'}</span>
        </button>
      </div>

      {/* Comments Section */}
      {commentsExpanded && (
        <div className="border-t border-slate-100 bg-slate-50/60 px-4 pb-4 pt-3 space-y-3 animate-in fade-in">
          {/* Comment Input */}
          <form onSubmit={handleSubmitComment} className="flex items-center gap-2.5">
            <img
              src={getUserAvatarUrl(currentUser?.photoURL, currentUser?.displayName || currentUser?.fullname || currentUser?.lcid || currentUser?.ndid)}
              alt="me"
              className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
              onError={(e) => {
                (e.target as HTMLImageElement).src = getUserAvatarUrl('', currentUser?.displayName || currentUser?.fullname || currentUser?.lcid || currentUser?.ndid);
              }}
            />
            <div className="flex-1 relative flex items-center gap-2 bg-white rounded-2xl border border-slate-200 shadow-xs px-3 py-1.5">
              <input
                ref={commentInputRef}
                type="text"
                value={commentText}
                onChange={handleCmtChange}
                onKeyDown={(e) => { if (e.key === 'Escape') setShowCmtTagMenu(false); }}
                placeholder="Bình luận... (Tag @LCAI để hỏi AI, hỗ trợ $LaTeX$)"
                className="flex-1 text-xs text-slate-800 font-medium outline-hidden bg-transparent placeholder:text-slate-400"
                disabled={submittingComment}
              />
              <button
                type="submit"
                disabled={!commentText.trim() || submittingComment}
                className="p-1 rounded-lg text-blue-600 hover:bg-blue-50 disabled:opacity-40 cursor-pointer shrink-0 transition-colors"
              >
                {submittingComment ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <Send size={15} />
                )}
              </button>
              {/* Tag Autocomplete Dropdown */}
              {showCmtTagMenu && cmtTagSuggestions.length > 0 && (
                <div className="absolute z-50 left-0 bottom-full mb-1 w-64 bg-white rounded-2xl shadow-lg border border-slate-200/80 overflow-hidden">
                  {cmtTagSuggestions.map((s) => (
                    <button
                      key={s.lcid}
                      type="button"
                      onMouseDown={(e) => { e.preventDefault(); handleSelectCmtTag(s.lcid); }}
                      className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-blue-50 text-left transition-colors"
                    >
                      <div className="w-6 h-6 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-[10px] font-black shrink-0">
                        {s.lcid === 'LCAI' ? '🤖' : (s.lcid[0] || '?').toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-800 truncate">{s.name}</div>
                        <div className="text-[10px] text-slate-400 font-mono truncate">{s.lcid}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </form>

          {/* LCAI Responding indicator */}
          {lcaiResponding && (
            <div className="flex items-center gap-2 px-2 py-1.5 rounded-2xl bg-indigo-50/80 border border-indigo-200/60 text-xs text-indigo-700 font-bold animate-pulse">
              <Bot size={14} className="text-indigo-600" />
              <span>LCAI đang soạn trả lời...</span>
              <span className="text-base">🤖✨</span>
            </div>
          )}

          {/* Comments List */}
          {comments.length === 0 && !lcaiResponding && (
            <div className="text-center text-xs text-slate-400 font-medium py-2">
              Chưa có bình luận nào. Hãy là người đầu tiên!
            </div>
          )}

          <div className="space-y-2.5">
            {comments.map((cmt) => {
              const cmtCanDelete =
                currentUser &&
                (codeId === cmt.authorCodeId ||
                  currentUser.role === 'admin' ||
                  currentUser.adminLevel === 'owner');
              const cmtIsLiked = currentUser && cmt.likes && cmt.likes[codeId];
              const cmtBadge = cmt.isAI
                ? { label: 'AI', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' }
                : null;

              return (
                <div
                  key={cmt.id}
                  className={`flex items-start gap-2.5 group ${
                    cmt.isAI
                      ? 'bg-gradient-to-r from-indigo-50/80 to-blue-50/50 border border-indigo-200/50 rounded-2xl p-3'
                      : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onNavigateLcid?.(cmt.authorLcid)}
                    className="shrink-0"
                  >
                    <img
                      src={cmt.isAI ? '/assets/images/logo.svg' : getUserAvatarUrl(cmt.authorPhoto, cmt.authorName || cmt.authorLcid)}
                      alt="avatar"
                      className={`w-8 h-8 rounded-full object-cover border ${
                        cmt.isAI ? 'border-indigo-300 ring-2 ring-indigo-200/60' : 'border-slate-200'
                      }`}
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = cmt.isAI ? '/assets/images/logo.svg' : getUserAvatarUrl('', cmt.authorName || cmt.authorLcid);
                      }}
                    />
                  </button>

                  <div className="flex-1 min-w-0">
                    <div className="inline-block bg-white rounded-2xl px-3 py-2 border border-slate-200/80 shadow-xs max-w-full">
                      <div className="flex items-center gap-1.5 flex-wrap mb-1">
                        <span className={`text-xs font-extrabold ${cmt.isAI ? 'text-indigo-700' : 'text-slate-800'}`}>
                          {cmt.isAI ? '🤖 LCAI' : (cmt.authorName || cmt.authorLcid)}
                        </span>
                        {/* RAW STRING LCID for non-AI */}
                        {!cmt.isAI && (
                          <span className="text-[10px] text-slate-400 font-mono">{cmt.authorLcid}</span>
                        )}
                        {cmtBadge && (
                          <span className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded border ${cmtBadge.color}`}>
                            {cmtBadge.label}
                          </span>
                        )}
                      </div>
                      <RichMediaRenderer content={cmt.content} onNavigateLcid={onNavigateLcid} />
                    </div>

                    {/* Comment Actions */}
                    <div className="flex items-center gap-3 mt-1 ml-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => handleLikeComment(cmt.id)}
                        className={`flex items-center gap-0.5 text-[11px] font-bold transition-colors cursor-pointer ${
                          cmtIsLiked ? 'text-rose-500' : 'text-slate-400 hover:text-rose-500'
                        }`}
                      >
                        <Heart size={11} className={cmtIsLiked ? 'fill-rose-500' : ''} />
                        {cmt.likesCount > 0 && <span>{cmt.likesCount}</span>}
                      </button>
                      <span className="text-[10px] text-slate-400 font-medium">
                        {formatTimeAgo(cmt.createdAt)}
                      </span>
                      {cmtCanDelete && (
                        <button
                          type="button"
                          onClick={() => handleDeleteComment(cmt.id)}
                          className="text-[11px] text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                        >
                          <Trash2 size={11} />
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
