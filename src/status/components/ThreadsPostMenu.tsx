import React, { useEffect, useRef } from 'react';
import {
  Link2,
  Bookmark,
  EyeOff,
  BellOff,
  Flag,
  Pin,
  Archive,
  BarChart2,
  Trash2,
} from 'lucide-react';

interface ThreadsMenuProps {
  isOpen: boolean;
  onClose: () => void;
  isOwner: boolean;
  isPinned?: boolean;
  isArchived?: boolean;
  hideLikeCount?: boolean;
  privacy?: 'public' | 'friends' | 'private' | 'mentioned';
  replyPrivacy?: 'anyone' | 'following' | 'mentioned';
  onCopyLink: () => void;
  onTogglePin?: () => void;
  onToggleArchive?: () => void;
  onToggleHideLikeCount?: () => void;
  onChangePrivacy?: (privacy: 'public' | 'friends' | 'private' | 'mentioned') => void;
  onChangeReplyPrivacy?: (privacy: 'anyone' | 'following' | 'mentioned') => void;
  onViewInsights?: () => void;
  onDelete?: () => void;
}

export const ThreadsPostMenu: React.FC<ThreadsMenuProps> = ({
  isOpen,
  onClose,
  isOwner,
  isPinned = false,
  isArchived = false,
  hideLikeCount = false,
  privacy = 'public',
  replyPrivacy = 'anyone',
  onCopyLink,
  onTogglePin,
  onToggleArchive,
  onToggleHideLikeCount,
  onChangePrivacy,
  onChangeReplyPrivacy,
  onViewInsights,
  onDelete,
}) => {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      ref={menuRef}
      className="absolute right-0 top-8 z-50 w-64 rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-xl shadow-slate-200/50 overflow-hidden py-1.5 text-xs font-semibold animate-in fade-in duration-150"
    >
      {/* ─── DÀNH CHO CHỦ BÀI VIẾT (OWNER) ─── */}
      {isOwner ? (
        <>
          {/* Nhóm 1: Thống kê & Sao chép */}
          <div className="py-1">
            {onViewInsights && (
              <button
                type="button"
                onClick={() => { onViewInsights(); onClose(); }}
                className="w-full flex items-center justify-between px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <span>Thông tin chi tiết</span>
                <BarChart2 size={14} className="text-slate-400" />
              </button>
            )}
            <button
              type="button"
              onClick={() => { onCopyLink(); onClose(); }}
              className="w-full flex items-center justify-between px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <span>Sao chép liên kết</span>
              <Link2 size={14} className="text-slate-400" />
            </button>
          </div>

          <div className="h-px bg-slate-100 my-1" />

          {/* Nhóm 2: Quản trị hiển thị */}
          <div className="py-1">
            {onTogglePin && (
              <button
                type="button"
                onClick={() => { onTogglePin(); onClose(); }}
                className="w-full flex items-center justify-between px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <span>{isPinned ? 'Bỏ ghim khỏi trang cá nhân' : 'Ghim lên trang cá nhân'}</span>
                <Pin size={14} className={isPinned ? 'text-blue-600 fill-blue-600' : 'text-slate-400'} />
              </button>
            )}
            {onToggleArchive && (
              <button
                type="button"
                onClick={() => { onToggleArchive(); onClose(); }}
                className="w-full flex items-center justify-between px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <span>{isArchived ? 'Bỏ lưu trữ bài viết' : 'Lưu trữ bài viết'}</span>
                <Archive size={14} className="text-slate-400" />
              </button>
            )}
            {onToggleHideLikeCount && (
              <button
                type="button"
                onClick={() => { onToggleHideLikeCount(); onClose(); }}
                className="w-full flex items-center justify-between px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <span>{hideLikeCount ? 'Hiện số lượt thích và xem' : 'Ẩn số lượt thích và xem'}</span>
                <EyeOff size={14} className="text-slate-400" />
              </button>
            )}
            {(onChangePrivacy || onChangeReplyPrivacy) && (
              <button
                type="button"
                onClick={() => {
                  if (onChangePrivacy) {
                    const next = privacy === 'public' ? 'friends' : privacy === 'friends' ? 'mentioned' : privacy === 'mentioned' ? 'private' : 'public';
                    onChangePrivacy(next);
                  } else if (onChangeReplyPrivacy) {
                    const next = replyPrivacy === 'anyone' ? 'following' : replyPrivacy === 'following' ? 'mentioned' : 'anyone';
                    onChangeReplyPrivacy(next);
                  }
                  onClose();
                }}
                className="w-full flex items-center justify-between px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <span>Ai có thể xem bài viết</span>
                <span className="text-[10px] text-blue-600 font-bold uppercase">
                  {privacy === 'friends'
                    ? 'Bạn bè'
                    : privacy === 'mentioned'
                    ? 'Được tag'
                    : privacy === 'private'
                    ? 'Chỉ mình tôi'
                    : 'Công khai'}
                </span>
              </button>
            )}
          </div>

          <div className="h-px bg-slate-100 my-1" />

          {/* Nhóm 3: Xóa bài viết */}
          {onDelete && (
            <div className="py-1">
              <button
                type="button"
                onClick={() => { onDelete(); onClose(); }}
                className="w-full flex items-center justify-between px-3.5 py-2 text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer font-bold"
              >
                <span>Xóa bài viết</span>
                <Trash2 size={14} className="text-rose-600" />
              </button>
            </div>
          )}
        </>
      ) : (
        /* ─── DÀNH CHO BÀI VIẾT CỦA NGƯỜI KHÁC ─── */
        <>
          <div className="py-1">
            <button
              type="button"
              onClick={() => { onCopyLink(); onClose(); }}
              className="w-full flex items-center justify-between px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <span>Sao chép liên kết</span>
              <Link2 size={14} className="text-slate-400" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-full flex items-center justify-between px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <span>Lưu bài viết</span>
              <Bookmark size={14} className="text-slate-400" />
            </button>
          </div>

          <div className="h-px bg-slate-100 my-1" />

          <div className="py-1">
            <button
              type="button"
              onClick={onClose}
              className="w-full flex items-center justify-between px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <span>Không quan tâm</span>
              <EyeOff size={14} className="text-slate-400" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-full flex items-center justify-between px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <span>Tắt thông báo bài viết</span>
              <BellOff size={14} className="text-slate-400" />
            </button>
          </div>

          <div className="h-px bg-slate-100 my-1" />

          <div className="py-1">
            <button
              type="button"
              onClick={onClose}
              className="w-full flex items-center justify-between px-3.5 py-2 text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
            >
              <span>Báo cáo bài viết</span>
              <Flag size={14} className="text-rose-600" />
            </button>
          </div>
        </>
      )}
    </div>
  );
};
export default ThreadsPostMenu;
