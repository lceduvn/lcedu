import React, { useState, useRef } from 'react';
import {
  Send,
  Sparkles,
  Image as ImageIcon,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  FileCode,
  Paperclip,
  Loader2,
  BarChart2,
  Globe,
  Users,
  AtSign,
  X,
} from 'lucide-react';
import type { PostMediaItem, StatusPost, PostPoll } from '../types';
import { createStatusPost } from '../services/statusService';
import { RichMediaRenderer, isYouTubeUrl, isVideoUrl, isAudioUrl, isImageUrl } from './RichMediaRenderer';
import { LCRichEditor } from '../../components/LCRichEditor';
import { triggerReAuthNotice, isFirebasePermissionError } from '../../utils/reauthHelper';
import { getUserAvatarUrl } from '../../utils/avatarHelper';
import { uploadImageToImgBB, uploadFileToImgBB } from '../../services/storageService';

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

  // Threads Poll state
  const [showPollBuilder, setShowPollBuilder] = useState(false);
  const [pollOptions, setPollOptions] = useState<string[]>(['Có', 'Không']);
  const [pollDurationHours, setPollDurationHours] = useState(24);

  // Threads Reply privacy
  const [replyPrivacy, setReplyPrivacy] = useState<'anyone' | 'following' | 'mentioned'>('anyone');
  const [hideLikeCount, setHideLikeCount] = useState(false);

  // Quick math symbols dropdown
  const [mathMenuOpen, setMathMenuOpen] = useState(false);

  // Uploading state
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setIsUploadingImage(true);
    try {
      const url = await uploadImageToImgBB(file);
      const alt = file.name.replace(/\.[^/.]+$/, '') || 'Ảnh';
      setContent((prev) => prev ? `${prev}\n![${alt}](${url})\n` : `![${alt}](${url})\n`);
      setMediaList((prev) => [...prev, { type: 'image', url, caption: file.name }]);
      showToast?.('Đã tải ảnh lên ImgBB thành công!', 'success');
    } catch (err: any) {
      showToast?.(err?.message || 'Không thể tải ảnh', 'error');
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setIsUploadingFile(true);
    try {
      const res = await uploadFileToImgBB(file, { maxSizeMB: 25 });
      setContent((prev) => prev ? `${prev}\n📎 [${res.name}](${res.url})\n` : `📎 [${res.name}](${res.url})\n`);
      showToast?.(`Đã tải tệp "${file.name}" lên ImgBB thành công!`, 'success');
    } catch (err: any) {
      showToast?.(err?.message || 'Không thể tải tệp', 'error');
    } finally {
      setIsUploadingFile(false);
    }
  };

  if (!currentUser) {
    return (
      <div className="bg-white/95 rounded-2xl sm:rounded-3xl p-6 border border-slate-200/90 shadow-sm text-center">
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
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-black transition-all cursor-pointer shadow-xs"
        >
          <span>Đăng nhập ngay</span>
        </button>
      </div>
    );
  }

  const handleInsertText = (inserted: string) => {
    setContent((prev) => prev + inserted);
  };

  const handleRemoveMedia = (index: number) => {
    setMediaList((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleTagLCAI = () => {
    if (!content.includes('@LCAI')) {
      setContent((prev) => (prev ? prev + ' @LCAI ' : '@LCAI '));
    }
  };

  const handleAddPollOption = () => {
    if (pollOptions.length < 5) {
      setPollOptions((prev) => [...prev, '']);
    }
  };

  const handleRemovePollOption = (idx: number) => {
    if (pollOptions.length > 2) {
      setPollOptions((prev) => prev.filter((_, i) => i !== idx));
    }
  };

  const handlePollOptionChange = (idx: number, val: string) => {
    setPollOptions((prev) => {
      const arr = [...prev];
      arr[idx] = val;
      return arr;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() && mediaList.length === 0 && !showPollBuilder) {
      showToast?.('Vui lòng nhập nội dung bài viết', 'error');
      return;
    }

    let pollPayload: PostPoll | undefined = undefined;
    if (showPollBuilder) {
      const validOptions = pollOptions.map((o) => o.trim()).filter(Boolean);
      if (validOptions.length < 2) {
        showToast?.('Cuộc thăm dò ý kiến cần ít nhất 2 lựa chọn', 'error');
        return;
      }
      pollPayload = {
        options: validOptions.map((text, idx) => ({
          id: `opt_${idx}_${Math.random().toString(36).slice(2, 5)}`,
          text,
          votes: {},
          votesCount: 0,
        })),
        expiresAt: Date.now() + pollDurationHours * 60 * 60 * 1000,
      };
    }

    setSubmitting(true);
    try {
      const matches = content.match(/@([a-zA-Z0-9_.]+)/g) || [];
      const taggedUsers = Array.from(new Set(matches.map((m) => m.slice(1))));

      await createStatusPost({
        authorCodeId: currentUser.codeId || currentUser.uid,
        authorLcid: currentUser.lcid || currentUser.ndid || 'anonym',
        authorName: currentUser.displayName || currentUser.fullname || currentUser.lcid || 'Thành viên',
        authorPhoto: getUserAvatarUrl(currentUser.photoURL, currentUser.displayName || currentUser.fullname || currentUser.lcid || currentUser.ndid),
        authorRole: currentUser.eduRole || (currentUser.role === 'admin' ? 'Admin' : 'Thành viên'),
        content: content.trim(),
        media: mediaList.length > 0 ? mediaList : undefined,
        poll: pollPayload,
        taggedUsers: taggedUsers.length > 0 ? taggedUsers : undefined,
        privacy: 'public',
        replyPrivacy,
        hideLikeCount,
      });

      setContent('');
      setMediaList([]);
      setShowPollBuilder(false);
      setPollOptions(['Có', 'Không']);
      setShowPreview(false);
      showToast?.('Đã đăng bài viết mới thành công!', 'success');
    } catch (err: any) {
      showToast?.(err?.message || 'Không thể đăng bài viết', 'error');
      if (isFirebasePermissionError(err)) {
        triggerReAuthNotice({
          errorMessage: 'Lỗi 403 Forbidden / Permission Denied khi đăng bài viết.',
          sourceContext: 'Đăng bài viết mới (Status LC)',
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white/95 rounded-2xl sm:rounded-3xl p-4 sm:p-5 border border-slate-200/90 shadow-sm relative">
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {/* User Info Bar */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <img
              src={getUserAvatarUrl(currentUser.photoURL, currentUser.displayName || currentUser.fullname || currentUser.lcid || currentUser.ndid)}
              alt="Avatar"
              className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
              onError={(e) => {
                (e.target as HTMLImageElement).src = getUserAvatarUrl('', currentUser.displayName || currentUser.fullname || currentUser.lcid || currentUser.ndid);
              }}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[14px] font-extrabold text-slate-800">
                  {currentUser.displayName || currentUser.fullname || 'Thành viên'}
                </span>
                <span className="text-xs text-slate-400 font-mono">
                  {currentUser.lcid || currentUser.ndid}
                </span>
              </div>
            </div>
          </div>

          {/* Chế độ hiển thị bài viết */}
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <button
              type="button"
              onClick={() => {
                setReplyPrivacy((p) => p === 'anyone' ? 'following' : p === 'following' ? 'mentioned' : 'anyone');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-slate-600 transition-colors cursor-pointer"
              title="Chế độ hiển thị bài viết"
            >
              {replyPrivacy === 'anyone' ? <Globe size={11} /> : replyPrivacy === 'following' ? <Users size={11} /> : <EyeOff size={11} />}
              <span>{replyPrivacy === 'anyone' ? 'Công khai' : replyPrivacy === 'following' ? 'Chỉ người theo dõi' : 'Riêng tư'}</span>
            </button>
          </div>
        </div>

        {/* Text Input Area — Nhập liệu LC / LCRichEditor Nền Sáng */}
        <LCRichEditor
          value={content}
          onChange={setContent}
          placeholder="Có gì mới hôm nay? Chia sẻ bài học, bài tập (LaTeX $...$, Markdown, Tag @LCAI)..."
          minRows={showPreview ? 2 : 3}
          disabled={submitting}
          enableMention={true}
          showToolbar={true}
          enableImageUpload={true}
          enableFileUpload={true}
          showToast={showToast}
          containerClassName="!rounded-2xl text-[14px] shadow-2xs"
        />

        {/* Threads Poll Builder */}
        {showPollBuilder && (
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5 animate-in fade-in">
            <div className="flex items-center justify-between text-xs font-bold text-slate-700 pb-1 border-b border-slate-200/80">
              <span className="flex items-center gap-1.5">
                <BarChart2 size={14} className="text-blue-600" />
                Cuộc thăm dò ý kiến (Poll)
              </span>
              <button
                type="button"
                onClick={() => setShowPollBuilder(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                Gỡ thăm dò
              </button>
            </div>

            <div className="space-y-1.5">
              {pollOptions.map((opt, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={opt}
                    onChange={(e) => handlePollOptionChange(idx, e.target.value)}
                    placeholder={`Lựa chọn ${idx + 1}`}
                    maxLength={50}
                    className="flex-1 text-xs px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-800 outline-hidden focus:border-blue-500 shadow-2xs"
                  />
                  {pollOptions.length > 2 && (
                    <button
                      type="button"
                      onClick={() => handleRemovePollOption(idx)}
                      className="p-1.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {pollOptions.length < 5 && (
              <button
                type="button"
                onClick={handleAddPollOption}
                className="text-xs font-bold text-blue-600 hover:text-blue-700 cursor-pointer inline-flex items-center gap-1 pt-0.5"
              >
                <Plus size={13} />
                <span>Thêm lựa chọn khác</span>
              </button>
            )}

            <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500">
              <span>Thời hạn kết thúc:</span>
              <select
                value={pollDurationHours}
                onChange={(e) => setPollDurationHours(Number(e.target.value))}
                className="bg-white border border-slate-200 rounded-lg px-2 py-0.5 text-xs text-slate-700 outline-hidden"
              >
                <option value={1}>1 giờ</option>
                <option value={6}>6 giờ</option>
                <option value={24}>24 giờ (1 ngày)</option>
                <option value={72}>3 ngày</option>
                <option value={168}>7 ngày</option>
              </select>
            </div>
          </div>
        )}

        {/* Live Preview if toggled */}
        {showPreview && content.trim() && (
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500 pb-2 border-b border-slate-200">
              <span className="flex items-center gap-1 text-blue-600">
                <Eye size={13} />
                <span>Bản xem trước trực tiếp:</span>
              </span>
              <button
                type="button"
                onClick={() => setShowPreview(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                Đóng
              </button>
            </div>
            <RichMediaRenderer content={content} media={mediaList} />
          </div>
        )}

        {/* Attached Media List */}
        {mediaList.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <div className="text-[11px] font-bold text-slate-500">Đã đính kèm ({mediaList.length}):</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {mediaList.map((m, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-2 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                >
                  <span className="truncate text-slate-700 font-medium">{m.caption || m.url}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveMedia(idx)}
                    className="p-1 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer shrink-0"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Hidden File Inputs */}
        <input ref={imageInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
        <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileUpload} />

        {/* Toolbar & Action Bar Nền Sáng */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 flex-wrap">
          <div className="flex items-center gap-1 flex-wrap">
            {/* Tag @LCAI button */}
            <button
              type="button"
              onClick={handleTagLCAI}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100/80 transition-colors cursor-pointer"
              title="Hỏi trợ lý LCAI vui vẻ, ngắn gọn"
            >
              <Sparkles size={13} className="text-indigo-600" />
              <span>Tag @LCAI</span>
            </button>

            {/* Upload Ảnh ImgBB */}
            <button
              type="button"
              disabled={isUploadingImage}
              onClick={() => imageInputRef.current?.click()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
              title="Tải ảnh"
            >
              {isUploadingImage ? <Loader2 size={13} className="animate-spin text-sky-600" /> : <ImageIcon size={13} className="text-sky-600" />}
              <span>Ảnh</span>
            </button>

            {/* Upload File ImgBB */}
            <button
              type="button"
              disabled={isUploadingFile}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
              title="Tải tệp đính kèm (Tối đa 25MB)"
            >
              {isUploadingFile ? <Loader2 size={13} className="animate-spin text-indigo-600" /> : <Paperclip size={13} className="text-indigo-600" />}
              <span>Tệp</span>
            </button>

            {/* Thăm dò ý kiến (Threads Poll) */}
            <button
              type="button"
              onClick={() => setShowPollBuilder((prev) => !prev)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                showPollBuilder
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-700 bg-slate-100 hover:bg-slate-200'
              }`}
              title="Tạo cuộc thăm dò ý kiến"
            >
              <BarChart2 size={13} />
              <span>Bình chọn</span>
            </button>

            {/* Toán LaTeX Quick Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setMathMenuOpen((prev) => !prev)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                title="Chèn công thức toán LaTeX"
              >
                <FileCode size={13} className="text-blue-600" />
                <span>LaTeX</span>
              </button>
              {mathMenuOpen && (
                <div className="absolute left-0 bottom-10 z-50 w-64 bg-white rounded-2xl shadow-xl border border-slate-200 p-2 text-xs space-y-1 animate-in fade-in">
                  <div className="text-[10px] font-bold text-slate-400 px-2 py-0.5 uppercase tracking-wider">
                    Ký hiệu nhanh
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {[
                      { label: 'Phân số', code: '$\\frac{a}{b}$ ' },
                      { label: 'Số mũ', code: '$x^2$ ' },
                      { label: 'Căn 2', code: '$\\sqrt{x}$ ' },
                      { label: 'Tích phân', code: '$\\int_{a}^{b} f(x)dx$ ' },
                      { label: 'Xích ma', code: '$\\sum_{i=1}^{n} x_i$ ' },
                      { label: 'Vectơ', code: '$\\vec{v}$ ' },
                      { label: 'Góc α, β', code: '$\\alpha, \\beta$ ' },
                      { label: 'Số Pi π', code: '$\\pi$ ' },
                      { label: 'Khối', code: '$$\nx = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}\n$$ ' },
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

            {/* Toggle Preview */}
            <button
              type="button"
              onClick={() => setShowPreview((prev) => !prev)}
              className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                showPreview
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
              title="Xem trước"
            >
              {showPreview ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>

          {/* Submit Post Button */}
          <button
            type="submit"
            disabled={submitting || (!content.trim() && mediaList.length === 0 && !showPollBuilder)}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-40 disabled:pointer-events-none transition-all cursor-pointer shadow-xs ml-auto"
          >
            {submitting ? (
              <>
                <Loader2 size={13} className="animate-spin" />
                <span>Đang đăng...</span>
              </>
            ) : (
              <span>Đăng</span>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
export default CreatePostBox;
