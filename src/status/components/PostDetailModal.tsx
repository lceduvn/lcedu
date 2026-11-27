import React, { useEffect } from 'react';
import { X, ArrowLeft } from 'lucide-react';
import type { StatusPost } from '../types';
import { PostCard } from './PostCard';

interface PostDetailModalProps {
  post: StatusPost | null;
  currentUser: any;
  isOpen: boolean;
  onClose: () => void;
  onNavigateLcid?: (lcid: string) => void;
  onDelete?: (postId: string) => void;
  showToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const PostDetailModal: React.FC<PostDetailModalProps> = ({
  post,
  currentUser,
  isOpen,
  onClose,
  onNavigateLcid,
  onDelete,
  showToast,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !post) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative w-full max-w-2xl max-h-[92vh] flex flex-col bg-white rounded-3xl border border-slate-200/90 shadow-2xl overflow-hidden z-10 animate-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="shrink-0 px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-white/95 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
              title="Quay lại bảng tin"
            >
              <ArrowLeft size={18} />
            </button>
            <span className="text-sm font-black text-slate-800">Bài viết</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
            title="Đóng"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          <PostCard
            post={post}
            currentUser={currentUser}
            onNavigateLcid={onNavigateLcid}
            onDelete={(id) => {
              onDelete?.(id);
              onClose();
            }}
            showToast={showToast}
            defaultCommentsExpanded={true}
          />
        </div>
      </div>
    </div>
  );
};

export default PostDetailModal;
