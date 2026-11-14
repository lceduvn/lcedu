import React, { useState } from 'react';
import {
  Send,
  Sparkles,
  Image as ImageIcon,
  Video,
  Volume2,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  FileCode,
  Link as LinkIcon,
} from 'lucide-react';
import type { PostMediaItem, StatusPost } from '../types';
import { createStatusPost } from '../services/statusService';
import { RichMediaRenderer, isYouTubeUrl, isVideoUrl, isAudioUrl, isImageUrl } from './RichMediaRenderer';
import { LCRichEditor } from '../../components/LCRichEditor';
import { getUserAvatarUrl } from '../../utils/avatarHelper';

interface CreatePostBoxProps {
  currentUser: any;
  onPostCreated?: (post: StatusPost) => void;
  showToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onRequestLogin?: () => void;
}

export const CreatePostBox: React.FC<CreatePostBoxProps> = ({
  currentUser,
  onPostCreated,
  showToast,
  onRequestLogin,
}) => {
  const [content, setContent] = useState('');
  const [mediaList, setMediaList] = useState<PostMediaItem[]>([]);
  const [showPreview, setShowPreview] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [mediaModalOpen, setMediaModalOpen] = useState(false);
  const [mediaInputUrl, setMediaInputUrl] = useState('');
  const [mediaInputType, setMediaInputType] = useState<'image' | 'video' | 'audio' | 'youtube'>('image');
  const [mediaInputCaption, setMediaInputCaption] = useState('');

  // Quick math symbols dropdown
  const [mathMenuOpen, setMathMenuOpen] = useState(false);

  // Autocomplete tag
  // LCRichEditor handles @mention nội bộ — không cần tag states nữa

  if (!currentUser) {
    return (
      <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-sm text-center">
        <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-3 shadow-xs">
          <Sparkles size={24} />
        </div>
        <h3 className="text-base font-extrabold text-slate-800 mb-1">
          Tham gia chia sẻ trên Status LC
        </h3>
        <p className="text-xs text-slate-500 mb-4 max-w-md mx-auto">
          Đăng bài viết với công thức Toán LaTeX, Markdown, âm thanh, video và tương tác cùng cộng đồng học sinh, giáo viên và trợ lý AI @LCAI.
        </p>
        <button
          type="button"
          onClick={onRequestLogin}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-black hover:from-blue-700 hover:to-indigo-700 shadow-sm shadow-blue-500/20 transition-all cursor-pointer"
        >
          <span>Đăng nhập ngay</span>
        </button>
      </div>
    );
  }

  const handleInsertText = (inserted: string) => {
    setContent((prev) => prev + inserted);
  };

  const handleAddMedia = () => {
    const url = mediaInputUrl.trim();
    if (!url) return;

    let detectedType = mediaInputType;
    if (isYouTubeUrl(url)) detectedType = 'youtube';
    else if (isVideoUrl(url)) detectedType = 'video';
    else if (isAudioUrl(url)) detectedType = 'audio';
    else if (isImageUrl(url)) detectedType = 'image';

    const newItem: PostMediaItem = {
      type: detectedType,
      url,
      caption: mediaInputCaption.trim() || undefined,
    };

    setMediaList((prev) => [...prev, newItem]);
    setMediaInputUrl('');
    setMediaInputCaption('');
    setMediaModalOpen(false);
  };

  const handleRemoveMedia = (index: number) => {
    setMediaList((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleTagLCAI = () => {
    if (!content.includes('@LCAI')) {
      setContent((prev) => (prev ? prev + ' @LCAI ' : '@LCAI '));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() && mediaList.length === 0) {
      if (showToast) showToast('Vui lòng nhập nội dung hoặc đính kèm phương tiện', 'error');
      return;
    }

    setSubmitting(true);
    try {
      // Find tagged users
      const matches = content.match(/@([a-zA-Z0-9_.]+)/g) || [];
      const taggedUsers = Array.from(new Set(matches.map((m) => m.slice(1))));

      const postId = await createStatusPost({
        authorCodeId: currentUser.codeId || currentUser.uid,
        authorLcid: currentUser.lcid || currentUser.ndid || 'anonym',
        authorName: currentUser.displayName || currentUser.fullname || currentUser.lcid || 'Thành viên',
        authorPhoto: getUserAvatarUrl(currentUser.photoURL, currentUser.displayName || currentUser.fullname || currentUser.lcid || currentUser.ndid),
        authorRole: currentUser.eduRole || (currentUser.role === 'admin' ? 'Admin' : 'Thành viên'),
        content: content.trim(),
        media: mediaList.length > 0 ? mediaList : undefined,
        taggedUsers: taggedUsers.length > 0 ? taggedUsers : undefined,
        privacy: 'public',
      });

      setContent('');
      setMediaList([]);
      setShowPreview(false);
      if (showToast) showToast('Đã đăng bài viết thành công!', 'success');
    } catch (err: any) {
      console.error('[CreatePostBox] Error:', err);
      if (showToast) showToast(err?.message || 'Không thể đăng bài viết', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/90 shadow-sm relative">
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {/* User Info Bar */}
        <div className="flex items-center gap-3">
          <img
            src={getUserAvatarUrl(currentUser.photoURL, currentUser.displayName || currentUser.fullname || currentUser.lcid || currentUser.ndid)}
            alt="Avatar"
            className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
            onError={(e) => {
              (e.target as HTMLImageElement).src = getUserAvatarUrl('', currentUser.displayName || currentUser.fullname || currentUser.lcid || currentUser.ndid);
            }}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-sm font-extrabold text-slate-800">
                {currentUser.displayName || currentUser.fullname || 'Thành viên'}
              </span>
              {/* RAW STRING LCID */}
              <span className="text-xs text-slate-400 font-mono">
                {currentUser.lcid || currentUser.ndid}
              </span>
            </div>
            <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full inline-block">
              Chia sẻ công khai
            </span>
          </div>
        </div>

        {/* Text Input Area — LCRichEditor (Markdown + LaTeX + @mention + link) */}
        <LCRichEditor
          value={content}
          onChange={setContent}
          placeholder="Bạn đang học gì hôm nay? Đặt câu hỏi, chia sẻ bài tập (Hỗ trợ LaTeX $...$, Markdown, Tag @LCAI)..."
          minRows={showPreview ? 2 : 4}
          disabled={submitting}
          enableMention={true}
          showToolbar={true}
        />

        {/* Live Preview if toggled */}
        {showPreview && content.trim() && (
          <div className="p-4 rounded-2xl bg-slate-50/90 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500 pb-2 border-b border-slate-200">
              <span className="flex items-center gap-1 text-blue-600">
                <Eye size={13} />
                <span>Bản xem trước trực tiếp (LaTeX & Markdown):</span>
              </span>
              <button
                type="button"
                onClick={() => setShowPreview(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                Đóng xem trước
              </button>
            </div>
            <RichMediaRenderer content={content} media={mediaList} />
          </div>
        )}

        {/* Attached Media List preview */}
        {mediaList.length > 0 && (
          <div className="space-y-2 pt-1">
            <div className="text-[11px] font-bold text-slate-500">Đã đính kèm ({mediaList.length}):</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {mediaList.map((m, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-2 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0 pr-2">
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase bg-white border border-slate-200 text-slate-600">
                      {m.type}
                    </span>
                    <span className="truncate text-slate-700 font-medium">{m.caption || m.url}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveMedia(idx)}
                    className="p-1 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer shrink-0"
                    title="Xóa phương tiện"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Quick Toolbar */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Tag @LCAI button */}
            <button
              type="button"
              onClick={handleTagLCAI}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100/80 border border-indigo-200 transition-colors cursor-pointer"
              title="Hỏi trợ lý LCAI vui vẻ, siêu ngắn gọn"
            >
              <Sparkles size={13} className="text-indigo-600" />
              <span>Tag @LCAI</span>
            </button>

            {/* LaTeX Math Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setMathMenuOpen((prev) => !prev)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                title="Chèn công thức toán LaTeX"
              >
                <FileCode size={13} className="text-blue-600" />
                <span>Toán LaTeX</span>
              </button>

              {mathMenuOpen && (
                <div className="absolute left-0 bottom-10 z-50 w-64 bg-white rounded-2xl shadow-xl border border-slate-200 p-2 text-xs space-y-1 animate-in fade-in">
                  <div className="text-[10px] font-bold text-slate-400 px-2 py-0.5 uppercase tracking-wider">
                    Chèn ký hiệu nhanh
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {[
                      { label: 'Phân số', code: '$\\frac{a}{b}$ ' },
                      { label: 'Số mũ', code: '$x^2$ ' },
                      { label: 'Căn bậc 2', code: '$\\sqrt{x}$ ' },
                      { label: 'Tích phân', code: '$\\int_{a}^{b} f(x)dx$ ' },
                      { label: 'Tổng xích ma', code: '$\\sum_{i=1}^{n} x_i$ ' },
                      { label: 'Vectơ', code: '$\\vec{v}$ ' },
                      { label: 'Góc α, β', code: '$\\alpha, \\beta$ ' },
                      { label: 'Số Pi π', code: '$\\pi$ ' },
                      { label: 'Khối riêng', code: '$$\nx = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}\n$$ ' },
                    ].map((item, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          handleInsertText(item.code);
                          setMathMenuOpen(false);
                        }}
                        className="px-2 py-1.5 rounded-lg bg-slate-50 hover:bg-blue-50 hover:text-blue-600 text-slate-700 font-medium text-left truncate transition-colors cursor-pointer"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Attach Media Link button */}
            <button
              type="button"
              onClick={() => setMediaModalOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
              title="Đính kèm liên kết Ảnh, Video, Audio"
            >
              <LinkIcon size={13} className="text-emerald-600" />
              <span>Đính kèm link</span>
            </button>

            {/* Toggle Preview */}
            <button
              type="button"
              onClick={() => setShowPreview((prev) => !prev)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                showPreview
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 bg-slate-100 hover:bg-slate-200'
              }`}
            >
              {showPreview ? <EyeOff size={13} /> : <Eye size={13} />}
              <span>Xem trước</span>
            </button>
          </div>

          {/* Submit Post Button */}
          <button
            type="submit"
            disabled={submitting || (!content.trim() && mediaList.length === 0)}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-2xl bg-blue-600 text-white text-xs font-black hover:bg-blue-700 disabled:opacity-50 disabled:pointer-events-none shadow-sm shadow-blue-500/25 transition-all cursor-pointer ml-auto"
          >
            {submitting ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                <span>Đang đăng...</span>
              </>
            ) : (
              <>
                <Send size={13} />
                <span>Đăng bài</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Modal: Add Media Link */}
      {mediaModalOpen && (
        <div className="fixed inset-0 z-[100060] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-5 w-full max-w-md shadow-2xl border border-slate-200 space-y-4 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-sm font-extrabold text-slate-800 flex items-center gap-2">
                <LinkIcon size={16} className="text-blue-600" />
                <span>Đính kèm liên kết phương tiện</span>
              </h3>
              <button
                type="button"
                onClick={() => setMediaModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Loại phương tiện
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { id: 'image', label: 'Hình ảnh', icon: ImageIcon },
                    { id: 'youtube', label: 'YouTube', icon: Video },
                    { id: 'video', label: 'Video MP4', icon: Video },
                    { id: 'audio', label: 'Âm thanh', icon: Volume2 },
                  ].map((t) => {
                    const Icon = t.icon;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setMediaInputType(t.id as any)}
                        className={`p-2 rounded-xl border text-[11px] font-bold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                          mediaInputType === t.id
                            ? 'bg-blue-50 border-blue-500 text-blue-700'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <Icon size={14} />
                        <span>{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Đường dẫn (URL link)
                </label>
                <input
                  type="url"
                  value={mediaInputUrl}
                  onChange={(e) => setMediaInputUrl(e.target.value)}
                  placeholder="https://example.com/image.jpg hoặc https://youtube.com/..."
                  className="w-full p-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:border-blue-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Chú thích (tùy chọn)
                </label>
                <input
                  type="text"
                  value={mediaInputCaption}
                  onChange={(e) => setMediaInputCaption(e.target.value)}
                  placeholder="Mô tả bức ảnh hoặc video này..."
                  className="w-full p-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:border-blue-500 focus:outline-hidden"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setMediaModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleAddMedia}
                disabled={!mediaInputUrl.trim()}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
              >
                Thêm phương tiện
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
