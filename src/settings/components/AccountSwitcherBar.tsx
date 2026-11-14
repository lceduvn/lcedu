import React from 'react';
import { Users, Plus, Check } from 'lucide-react';
import { UserProfile } from '../types';
import { getUserAvatarUrl } from '../../utils/avatarHelper';

interface AccountSwitcherBarProps {
  accounts: UserProfile[];
  activeIdx: number;
  onSwitchAccount: (idx: number) => void;
}

export default function AccountSwitcherBar({
  accounts,
  activeIdx,
  onSwitchAccount,
}: AccountSwitcherBarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 bg-white/80 border border-slate-200/80 p-3 sm:p-4 rounded-2xl shadow-sm backdrop-blur-md mb-6">
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-xl bg-sky-100 text-sky-600 flex items-center justify-center flex-shrink-0">
          <Users size={18} />
        </div>
        <span className="text-xs sm:text-sm font-bold text-slate-800">Tài khoản đang quản trị:</span>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto max-w-full pb-1 sm:pb-0 scrollbar-thin">
        {accounts.map((acc, idx) => {
          const isActive = idx === activeIdx;
          // Rule 2 & 3: Raw string, no added @ prefix
          const accountLabel = acc.ndid || acc.displayName || `Tài khoản ${idx + 1}`;
          const avatarUrl = getUserAvatarUrl(acc.photoURL, acc.displayName || acc.lcid || acc.ndid);

          return (
            <button
              key={acc.uid || idx}
              type="button"
              onClick={() => onSwitchAccount(idx)}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-sky-600 text-white shadow-md shadow-sky-600/25 border border-sky-600'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200'
              }`}
            >
              <img
                src={avatarUrl}
                alt=""
                className="w-5 h-5 rounded-full object-cover border border-white/50"
                onError={(e) => { 
                  (e.target as HTMLImageElement).src = getUserAvatarUrl('', acc.displayName || acc.lcid || acc.ndid); 
                }}
              />
              <span className="truncate max-w-[130px]">{accountLabel}</span>
              {isActive && <Check size={13} className="stroke-[3]" />}
            </button>
          );
        })}

        {accounts.length < 10 && (
          <a
            href="/auth/login/?addAccount=true"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-sky-50 hover:bg-sky-100 text-sky-700 border border-dashed border-sky-300 text-xs font-bold transition-all whitespace-nowrap"
            title="Đăng nhập thêm tài khoản"
          >
            <Plus size={14} />
            <span>Thêm tài khoản</span>
          </a>
        )}
      </div>
    </div>
  );
}
