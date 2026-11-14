/**
 * FriendButton.tsx — Nút kết bạn + nhắn tin hiển thị trên UserProfilePage
 */
import React, { useState, useEffect } from 'react';
import { UserPlus, UserCheck, UserX, MessageCircle, Loader2, Clock } from 'lucide-react';
import {
  getFriendshipStatus,
  sendFriendRequest,
  acceptFriendRequest,
  removeFriendship,
  type FriendshipStatus,
} from '../services/friendService';

interface FriendButtonProps {
  myCodeId: string;
  myLcid: string;
  otherCodeId: string;
  otherLcid: string;
  otherName: string;
  otherPhoto?: string;
  onOpenChat?: (peer: { codeId: string; lcid: string; name: string; photo?: string }) => void;
  showToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const FriendButton: React.FC<FriendButtonProps> = ({
  myCodeId,
  myLcid,
  otherCodeId,
  otherLcid,
  otherName,
  otherPhoto,
  onOpenChat,
  showToast,
}) => {
  const [status, setStatus] = useState<FriendshipStatus>('none');
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);

  useEffect(() => {
    if (!myCodeId || !otherCodeId || myCodeId === otherCodeId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    getFriendshipStatus(myCodeId, otherCodeId).then(({ status: s }) => {
      setStatus(s);
      setLoading(false);
    });
  }, [myCodeId, otherCodeId]);

  if (!myCodeId || myCodeId === otherCodeId) return null;

  const handleSendRequest = async () => {
    setActing(true);
    try {
      await sendFriendRequest(myCodeId, otherCodeId);
      setStatus('pending_sent');
      showToast?.('Đã gửi yêu cầu kết bạn!', 'success');
    } catch {
      showToast?.('Không thể gửi yêu cầu kết bạn', 'error');
    } finally {
      setActing(false);
    }
  };

  const handleAccept = async () => {
    setActing(true);
    try {
      await acceptFriendRequest(otherCodeId, myCodeId);
      setStatus('accepted');
      showToast?.('Đã chấp nhận kết bạn!', 'success');
    } catch {
      showToast?.('Không thể chấp nhận yêu cầu', 'error');
    } finally {
      setActing(false);
    }
  };

  const handleRemove = async () => {
    if (!confirm(`Hủy kết bạn với ${otherName}?`)) return;
    setActing(true);
    try {
      await removeFriendship(myCodeId, otherCodeId);
      setStatus('none');
      showToast?.('Đã hủy kết bạn', 'info');
    } catch {
      showToast?.('Không thể hủy kết bạn', 'error');
    } finally {
      setActing(false);
    }
  };

  const handleChat = () => {
    onOpenChat?.({ codeId: otherCodeId, lcid: otherLcid, name: otherName, photo: otherPhoto });
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2">
        <div className="px-4 py-2 rounded-2xl border border-slate-200 bg-slate-50 text-xs text-slate-400 flex items-center gap-1.5">
          <Loader2 size={13} className="animate-spin" />
          <span>Đang tải...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {/* Friend action button */}
      {status === 'none' && (
        <button
          type="button"
          onClick={handleSendRequest}
          disabled={acting}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-bold hover:from-blue-700 hover:to-indigo-700 shadow-sm transition-all cursor-pointer disabled:opacity-60"
        >
          {acting ? <Loader2 size={13} className="animate-spin" /> : <UserPlus size={13} />}
          <span>Kết bạn</span>
        </button>
      )}

      {status === 'pending_sent' && (
        <button
          type="button"
          onClick={handleRemove}
          disabled={acting}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl border border-slate-200 bg-slate-50 text-slate-600 text-xs font-bold hover:border-rose-300 hover:text-rose-600 hover:bg-rose-50 transition-all cursor-pointer disabled:opacity-60"
        >
          {acting ? <Loader2 size={13} className="animate-spin" /> : <Clock size={13} />}
          <span>Đang chờ</span>
        </button>
      )}

      {status === 'pending_received' && (
        <>
          <button
            type="button"
            onClick={handleAccept}
            disabled={acting}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 shadow-sm transition-all cursor-pointer disabled:opacity-60"
          >
            {acting ? <Loader2 size={13} className="animate-spin" /> : <UserCheck size={13} />}
            <span>Chấp nhận</span>
          </button>
          <button
            type="button"
            onClick={handleRemove}
            disabled={acting}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl border border-slate-200 text-slate-500 text-xs font-bold hover:border-rose-300 hover:text-rose-600 hover:bg-rose-50 transition-all cursor-pointer"
          >
            <UserX size={13} />
          </button>
        </>
      )}

      {status === 'accepted' && (
        <button
          type="button"
          onClick={handleRemove}
          disabled={acting}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-bold hover:border-rose-300 hover:text-rose-600 hover:bg-rose-50 transition-all cursor-pointer disabled:opacity-60"
          title="Bấm để hủy kết bạn"
        >
          {acting ? <Loader2 size={13} className="animate-spin" /> : <UserCheck size={13} />}
          <span>Bạn bè</span>
        </button>
      )}

      {/* Chat button — hiện nếu đã là bạn bè */}
      {status === 'accepted' && (
        <button
          type="button"
          onClick={handleChat}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl border border-blue-200 bg-blue-50 text-blue-700 text-xs font-bold hover:bg-blue-100 transition-all cursor-pointer"
        >
          <MessageCircle size={13} />
          <span>Nhắn tin</span>
        </button>
      )}
    </div>
  );
};
