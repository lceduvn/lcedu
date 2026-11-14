import React, { useState, useMemo } from 'react';
import {
  Search,
  CheckCircle2,
  BadgeCheck,
  UserCheck,
  UserX,
  Users,
  GraduationCap,
  Clock,
  Sparkles,
} from 'lucide-react';
import type { AdminUser } from '../types';

interface TeacherManagementTabProps {
  users: AdminUser[];
  currentAdmin: AdminUser | null;
  onToggleVerification: (userCodeId: string, currentStatus: boolean, userNdid: string) => Promise<void>;
  onPromoteTeacher?: (userCodeId: string, isPromoting: boolean) => Promise<void>;
  isLoading?: boolean;
}

export const TeacherManagementTab: React.FC<TeacherManagementTabProps> = ({
  users,
  currentAdmin,
  onToggleVerification,
  onPromoteTeacher,
  isLoading = false,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterTier, setFilterTier] = useState<'all' | 'pending' | 'verified' | 'standard'>('all');
  const [processingId, setProcessingId] = useState<string | null>(null);

  const verifiedCount = useMemo(
    () => users.filter((u) => u.isVerifiedTeacher || u.teacherTier === 'verified').length,
    [users]
  );
  const pendingCount = useMemo(
    () => users.filter((u) => u.teacherVerificationRequested && !u.isVerifiedTeacher).length,
    [users]
  );
  const standardCount = useMemo(
    () => users.filter((u) => !u.isVerifiedTeacher && u.teacherTier !== 'verified' && !u.teacherVerificationRequested).length,
    [users]
  );

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const q = searchTerm.toLowerCase().trim();
      const ndidMatch = (u.ndid || '').toLowerCase().includes(q);
      const nameMatch = (u.fullname || u.displayName || '').toLowerCase().includes(q);
      const codeMatch = (u.codeId || u.uid || '').toLowerCase().includes(q);

      if (q && !ndidMatch && !nameMatch && !codeMatch) return false;

      const isVerified = Boolean(u.isVerifiedTeacher || u.teacherTier === 'verified');
      if (filterTier === 'pending') {
        return Boolean(u.teacherVerificationRequested && !isVerified);
      }
      if (filterTier === 'verified' && !isVerified) return false;
      if (filterTier === 'standard' && (isVerified || u.teacherVerificationRequested)) return false;

      return true;
    });
  }, [users, searchTerm, filterTier]);

  const handleAction = async (targetUser: AdminUser) => {
    const codeId = targetUser.codeId || targetUser.uid;
    const isVerified = Boolean(targetUser.isVerifiedTeacher || targetUser.teacherTier === 'verified');
    const targetNdid = targetUser.ndid || codeId;

    try {
      setProcessingId(codeId);
      await onToggleVerification(codeId, isVerified, targetNdid);
    } finally {
      setProcessingId(null);
    }
  };

  const handlePromote = async (targetUser: AdminUser, isPromote: boolean) => {
    if (!onPromoteTeacher) return;
    const codeId = targetUser.codeId || targetUser.uid;
    try {
      setProcessingId(codeId);
      await onPromoteTeacher(codeId, isPromote);
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Banner & KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Tổng Tài Khoản
            </span>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span className="text-2xl font-bold tracking-tight text-slate-900">{users.length}</span>
              <span className="text-xs font-semibold text-slate-500">tài khoản</span>
            </div>
            <p className="text-[11px] text-slate-400 font-medium">Toàn hệ thống người dùng</p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-slate-50 text-slate-600 flex items-center justify-center border border-slate-200/80">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-amber-200 shadow-2xs flex items-center justify-between bg-gradient-to-br from-amber-50/60 to-white">
          <div>
            <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wider block">
              Đơn Chờ Duyệt Tích Xanh
            </span>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span className="text-2xl font-bold tracking-tight text-amber-900">{pendingCount}</span>
              <span className="text-xs font-semibold text-amber-600">yêu cầu</span>
            </div>
            <p className="text-[11px] text-amber-600/80 font-medium">Đơn xin xác nhận từ giáo viên</p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-amber-500 text-white flex items-center justify-center shadow-xs">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-blue-200/80 shadow-2xs flex items-center justify-between bg-gradient-to-br from-blue-50/50 to-white">
          <div>
            <span className="text-[11px] font-bold text-blue-700 uppercase tracking-wider block">
              Giáo Viên Đã Xác Thực
            </span>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span className="text-2xl font-bold tracking-tight text-blue-900">{verifiedCount}</span>
              <span className="text-xs font-semibold text-blue-600">tích xanh</span>
            </div>
            <p className="text-[11px] text-blue-600/80 font-medium">Đã được Admin duyệt hoặc cấp trực tiếp</p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-blue-600 text-white flex items-center justify-center shadow-xs">
            <BadgeCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Giáo Viên Tiêu Chuẩn
            </span>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span className="text-2xl font-bold tracking-tight text-slate-900">{standardCount}</span>
              <span className="text-xs font-semibold text-slate-500">tài khoản</span>
            </div>
            <p className="text-[11px] text-slate-400 font-medium">Chưa có tích xanh</p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-slate-50 text-slate-600 flex items-center justify-center border border-slate-200/80">
            <GraduationCap className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm theo NDID, họ tên, CodeID..."
              className="w-full pl-9 pr-3 py-2 bg-slate-50 hover:bg-white focus:bg-white border border-slate-200/90 rounded-lg text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-100/80 p-1 rounded-lg border border-slate-200/60 overflow-x-auto">
          <button
            type="button"
            onClick={() => setFilterTier('all')}
            className={`px-3 py-1.5 rounded-md font-bold text-xs transition-all cursor-pointer whitespace-nowrap ${
              filterTier === 'all'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Tất cả ({users.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterTier('pending')}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-md font-bold text-xs transition-all cursor-pointer whitespace-nowrap ${
              filterTier === 'pending'
                ? 'bg-amber-500 text-white shadow-2xs'
                : 'text-amber-700 hover:bg-amber-100/70'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Chờ duyệt ({pendingCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setFilterTier('verified')}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-md font-bold text-xs transition-all cursor-pointer whitespace-nowrap ${
              filterTier === 'verified'
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'text-slate-600 hover:text-blue-700'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Tích xanh ({verifiedCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setFilterTier('standard')}
            className={`px-3 py-1.5 rounded-md font-bold text-xs transition-all cursor-pointer whitespace-nowrap ${
              filterTier === 'standard'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Tiêu chuẩn ({standardCount})
          </button>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50/90 border-b border-slate-200/80 font-bold text-slate-600 text-[11px] uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">CodeID / UID</th>
                <th className="py-3 px-4">NDID &amp; Họ Tên</th>
                <th className="py-3 px-4">Trường Học</th>
                <th className="py-3 px-4">Cấp Giáo Viên</th>
                <th className="py-3 px-4 text-right">Thao Tác Quản Trị</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400 font-medium">
                    Không tìm thấy tài khoản người dùng phù hợp.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const codeId = u.codeId || u.uid;
                  const isVerified = Boolean(u.isVerifiedTeacher || u.teacherTier === 'verified');
                  const isCurrentUser = currentAdmin?.uid === codeId || currentAdmin?.codeId === codeId;
                  const isTargetOwner = u.adminLevel === 'owner';
                  const isProcessing = processingId === codeId;
                  const isTeacher = u.eduRole === 'teacher' || u.role === 'teacher';
                  const hasRequested = Boolean(u.teacherVerificationRequested && !isVerified);

                  return (
                    <tr key={codeId} className="hover:bg-slate-50/70 transition-colors">
                      {/* CodeID */}
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">
                        <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200/80 text-[11px]">
                          {codeId}
                        </span>
                      </td>

                      {/* NDID & Fullname */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center text-xs shrink-0">
                            {(u.ndid || codeId).charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              {/* STRICT RULE: preserve raw string, no '@' prefix */}
                              <span className="font-bold text-slate-900 text-xs">{u.ndid || codeId}</span>
                              {isVerified && (
                                <span title="Giáo viên đã xác thực (Tích xanh)">
                                  <CheckCircle2 className="w-3.5 h-3.5 fill-blue-600 text-white shrink-0 inline-block" />
                                </span>
                              )}
                              {isCurrentUser && (
                                <span className="px-1.5 py-0.2 rounded text-[9px] font-extrabold bg-blue-50 text-blue-700 border border-blue-200">
                                  Bạn
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 font-medium">
                              {u.fullname || u.displayName || 'Chưa đặt họ tên'}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* School */}
                      <td className="py-3 px-4">
                        <span className="text-slate-600 font-medium">
                          {u.school || '—'}
                        </span>
                      </td>

                      {/* Teacher Tier Status */}
                      <td className="py-3 px-4">
                        <div className="flex flex-col gap-1 items-start">
                          {isVerified ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-bold">
                              <BadgeCheck className="w-3.5 h-3.5 text-blue-600" />
                              <span>Giáo viên đã xác thực</span>
                            </span>
                          ) : isTeacher ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-medium">
                              <GraduationCap className="w-3.5 h-3.5 text-slate-500" />
                              <span>Giáo viên tiêu chuẩn</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-50 text-slate-500 border border-slate-200 text-[10px]">
                              Học sinh / Thành viên
                            </span>
                          )}

                          {hasRequested && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-300 text-[10px] font-bold animate-pulse">
                              <Clock className="w-3 h-3 text-amber-600" />
                              <span>Chờ duyệt tích xanh</span>
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        {isTargetOwner ? (
                          <span className="text-[11px] text-purple-700 font-bold bg-purple-50 px-2 py-1 rounded border border-purple-200">
                            Chủ sở hữu (Owner)
                          </span>
                        ) : (
                          <div className="inline-flex items-center gap-1.5 justify-end">
                            {/* Phê duyệt / Cấp tích xanh trực tiếp */}
                            <button
                              type="button"
                              disabled={isProcessing}
                              onClick={() => handleAction(u)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer shadow-2xs ${
                                isVerified
                                  ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                                  : hasRequested
                                  ? 'bg-amber-500 hover:bg-amber-600 text-white'
                                  : 'bg-blue-600 hover:bg-blue-700 text-white'
                              } ${isProcessing ? 'opacity-50 cursor-not-allowed' : ''}`}
                              title={
                                isVerified
                                  ? 'Thu hồi tích xanh xác thực'
                                  : hasRequested
                                  ? 'Duyệt đơn và cấp tích xanh'
                                  : 'Cấp tích xanh xác thực giáo viên'
                              }
                            >
                              {isProcessing ? (
                                <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                              ) : isVerified ? (
                                <>
                                  <UserX className="w-3.5 h-3.5" />
                                  <span>Thu hồi tích xanh</span>
                                </>
                              ) : hasRequested ? (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Duyệt tích xanh</span>
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Cấp tích xanh</span>
                                </>
                              )}
                            </button>

                            {/* Cấp / Thu hồi quyền Giáo viên tiêu chuẩn từ Admin */}
                            {onPromoteTeacher && !isVerified && (
                              <button
                                type="button"
                                disabled={isProcessing}
                                onClick={() => handlePromote(u, !isTeacher)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                                  isTeacher
                                    ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                                    : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-300'
                                } ${isProcessing ? 'opacity-50 cursor-not-allowed' : ''}`}
                                title={isTeacher ? 'Chuyển về Học sinh' : 'Chuyển thành Giáo viên'}
                              >
                                <GraduationCap className="w-3.5 h-3.5 text-slate-500" />
                                <span>{isTeacher ? 'Về học sinh' : 'Thành giáo viên'}</span>
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
