import React from 'react';
import { Check, Clock } from 'lucide-react';
import type { PostPoll } from '../types';

interface PollRendererProps {
  postId: string;
  poll: PostPoll;
  userCodeId?: string;
  onVote: (optionId: string) => void;
  disabled?: boolean;
}

export const PollRenderer: React.FC<PollRendererProps> = ({
  poll,
  userCodeId,
  onVote,
  disabled = false,
}) => {
  if (!poll || !poll.options || poll.options.length === 0) return null;

  const totalVotes = poll.options.reduce((sum, opt) => sum + (opt.votesCount || Object.keys(opt.votes || {}).length), 0);
  const isExpired = poll.expiresAt ? Date.now() > poll.expiresAt : false;
  
  // Kiểm tra xem user hiện tại đã vote cho option nào chưa
  const votedOptionId = userCodeId
    ? poll.options.find((opt) => opt.votes && opt.votes[userCodeId])?.id
    : undefined;
  
  const hasVoted = Boolean(votedOptionId);
  const showResults = hasVoted || isExpired;

  // Tính thời gian còn lại
  const formatTimeRemaining = () => {
    if (!poll.expiresAt) return 'Cuộc thăm dò';
    const diff = poll.expiresAt - Date.now();
    if (diff <= 0) return 'Đã kết thúc';
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    if (hours > 24) {
      const days = Math.floor(hours / 24);
      return `Còn ${days} ngày`;
    }
    return `Còn ${hours}h ${mins}m`;
  };

  return (
    <div className="my-3 space-y-2 rounded-2xl bg-slate-50/80 p-3.5 border border-slate-200/80">
      <div className="space-y-2">
        {poll.options.map((opt) => {
          const count = opt.votesCount || Object.keys(opt.votes || {}).length;
          const percentage = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
          const isUserPick = opt.id === votedOptionId;

          return (
            <button
              key={opt.id}
              type="button"
              disabled={disabled || isExpired}
              onClick={() => onVote(opt.id)}
              className={`w-full relative overflow-hidden rounded-xl border text-left transition-all cursor-pointer p-3 ${
                isUserPick
                  ? 'border-blue-500 bg-blue-50/40 ring-1 ring-blue-400'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
              } ${isExpired ? 'cursor-default opacity-90' : ''}`}
            >
              {/* Progress bar background when results shown */}
              {showResults && (
                <div
                  className={`absolute inset-y-0 left-0 transition-all duration-500 ${
                    isUserPick ? 'bg-blue-200/50' : 'bg-slate-200/50'
                  }`}
                  style={{ width: `${percentage}%` }}
                />
              )}

              {/* Option content */}
              <div className="relative z-10 flex items-center justify-between gap-2">
                <span className={`text-xs font-semibold ${isUserPick ? 'text-blue-900 font-bold' : 'text-slate-800'}`}>
                  {opt.text}
                </span>
                {showResults && (
                  <div className="flex items-center gap-1.5 shrink-0 text-xs font-bold text-slate-600">
                    {isUserPick && <Check size={13} className="text-blue-600" />}
                    <span>{percentage}%</span>
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Poll Footer */}
      <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 pt-1">
        <span>{totalVotes} lượt bình chọn</span>
        <span className="flex items-center gap-1 text-slate-400">
          <Clock size={11} />
          <span>{formatTimeRemaining()}</span>
        </span>
      </div>
    </div>
  );
};
