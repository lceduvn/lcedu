import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  Laptop,
  Smartphone,
  Devices,
  ShieldAlert,
  LogOut,
  PlusCircle,
  Trash2,
  Clock,
  Check,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import { ActiveSession, TrustedDevice, SecurityActivityEvent } from '../types';

interface SecurityTabProps {
  showToast: (msg: string, type: 'success' | 'error' | 'info') => void;
}

export default function SecurityTab({ showToast }: SecurityTabProps) {
  const [currentSession, setCurrentSession] = useState<ActiveSession | null>(null);
  const [otherSessions, setOtherSessions] = useState<ActiveSession[]>([]);
  const [trustedDevices, setTrustedDevices] = useState<TrustedDevice[]>([]);
  const [activities, setActivities] = useState<SecurityActivityEvent[]>([]);

  const [loading, setLoading] = useState(true);
  const [revokingSessionId, setRevokingSessionId] = useState<string | null>(null);
  const [revokingOthers, setRevokingOthers] = useState(false);
  const [revokingDeviceId, setRevokingDeviceId] = useState<string | null>(null);
  const [trustingCurrent, setTrustingCurrent] = useState(false);

  const fetchSecurityData = useCallback(async () => {
    const canonicalAuth = (window as any).canonicalAuth;
    if (!canonicalAuth) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);

      // 1. Fetch Sessions
      const sessionsRes = await canonicalAuth.getActiveSessions();
      if (sessionsRes && sessionsRes.sessions) {
        const cur = sessionsRes.sessions.find((s: ActiveSession) => s.isCurrent) || null;
        const others = sessionsRes.sessions.filter((s: ActiveSession) => !s.isCurrent) || [];
        setCurrentSession(cur);
        setOtherSessions(others);
      }

      // 2. Fetch Trusted Devices
      const devicesRes = await canonicalAuth.getTrustedDevices();
      if (devicesRes && devicesRes.devices) {
        setTrustedDevices(devicesRes.devices);
      }

      // 3. Fetch Activity
      const activityRes = await canonicalAuth.getSecurityActivity({ limit: 10 });
      if (activityRes && activityRes.events) {
        setActivities(activityRes.events);
      }
    } catch (err: any) {
      console.error('Security fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSecurityData();
  }, [fetchSecurityData]);

  // Handle single session revoke
  const handleRevokeSession = async (sessionId: string) => {
    if (!window.confirm('Đăng xuất phiên làm việc này?')) return;
    try {
      setRevokingSessionId(sessionId);
      const canonicalAuth = (window as any).canonicalAuth;
      await canonicalAuth.revokeSession(sessionId);
      showToast('Đã đăng xuất phiên làm việc.', 'success');
      await fetchSecurityData();
    } catch (err: any) {
      const canonicalAuth = (window as any).canonicalAuth;
      const mapped = canonicalAuth ? canonicalAuth.mapError(err) : err?.message || err;
      showToast('Lỗi: ' + mapped, 'error');
    } finally {
      setRevokingSessionId(null);
    }
  };

  // Handle revoke all other sessions
  const handleRevokeOtherSessions = async () => {
    if (!window.confirm('Bạn có chắc chắn muốn đăng xuất khỏi tất cả thiết bị khác?')) return;
    try {
      setRevokingOthers(true);
      const canonicalAuth = (window as any).canonicalAuth;
      const res = await canonicalAuth.revokeOtherSessions();
      showToast(`Đã đăng xuất ${res.revokedCount || 0} thiết bị khác.`, 'success');
      await fetchSecurityData();
    } catch (err: any) {
      const canonicalAuth = (window as any).canonicalAuth;
      const mapped = canonicalAuth ? canonicalAuth.mapError(err) : err?.message || err;
      showToast('Lỗi: ' + mapped, 'error');
    } finally {
      setRevokingOthers(false);
    }
  };

  // Handle trust current device
  const handleTrustCurrentDevice = async () => {
    const isMobile = navigator.userAgent.includes('Mobile');
    const defaultLabel = isMobile ? 'Điện thoại cá nhân' : 'Máy tính cá nhân';
    const deviceName = window.prompt('Nhập tên gợi nhớ cho thiết bị này:', defaultLabel);
    if (!deviceName || !deviceName.trim()) return;

    try {
      setTrustingCurrent(true);
      const canonicalAuth = (window as any).canonicalAuth;
      await canonicalAuth.registerTrustedDevice({ deviceName: deviceName.trim() });
      showToast('Đã lưu thiết bị tin cậy.', 'success');
      await fetchSecurityData();
    } catch (err: any) {
      const canonicalAuth = (window as any).canonicalAuth;
      const mapped = canonicalAuth ? canonicalAuth.mapError(err) : err?.message || err;
      showToast('Lỗi: ' + mapped, 'error');
    } finally {
      setTrustingCurrent(false);
    }
  };

  // Handle revoke single trusted device
  const handleRevokeTrustedDevice = async (deviceId: string) => {
    if (!window.confirm('Hủy tin cậy thiết bị này?')) return;
    try {
      setRevokingDeviceId(deviceId);
      const canonicalAuth = (window as any).canonicalAuth;
      await canonicalAuth.revokeTrustedDevice(deviceId);
      showToast('Đã hủy tin cậy thiết bị.', 'success');
      await fetchSecurityData();
    } catch (err: any) {
      const canonicalAuth = (window as any).canonicalAuth;
      const mapped = canonicalAuth ? canonicalAuth.mapError(err) : err?.message || err;
      showToast('Lỗi: ' + mapped, 'error');
    } finally {
      setRevokingDeviceId(null);
    }
  };

  return (
    <div className="flex flex-col gap-6 w-full">
      {/* ── 1. PHIÊN ĐĂNG NHẬP HIỆN TẠI ── */}
      <div className="bg-white/80 border border-slate-200/80 rounded-2xl p-5 sm:p-6 shadow-sm backdrop-blur-md flex flex-col gap-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Laptop size={18} className="text-sky-600" />
            <h3 className="text-sm sm:text-base font-extrabold text-slate-800">
              Phiên đăng nhập hiện tại
            </h3>
          </div>
          <button
            type="button"
            onClick={fetchSecurityData}
            disabled={loading}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
            title="Làm mới"
          >
            <RotateCcw size={15} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>

        {currentSession ? (
          <div className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center flex-shrink-0">
                <Laptop size={20} />
              </div>
              <div className="flex flex-col gap-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold text-slate-900">
                    {currentSession.deviceLabel}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300">
                    <Check size={12} className="stroke-[3]" />
                    Thiết bị này
                  </span>
                </div>
                <div className="text-xs text-slate-500 font-semibold">
                  {currentSession.platform} • {currentSession.browser} • IP: {currentSession.ipSummary}
                </div>
                <div className="text-[11.5px] font-bold text-emerald-700 mt-0.5">
                  Hoạt động: {currentSession.lastActiveRelative}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-4 text-center text-xs text-slate-500">
            {loading ? 'Đang tải thông tin phiên...' : 'Chưa xác định phiên hiện tại.'}
          </div>
        )}
      </div>

      {/* ── 2. CÁC PHIÊN ĐĂNG NHẬP KHÁC ── */}
      <div className="bg-white/80 border border-slate-200/80 rounded-2xl p-5 sm:p-6 shadow-sm backdrop-blur-md flex flex-col gap-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Smartphone size={18} className="text-sky-600" />
            <h3 className="text-sm sm:text-base font-extrabold text-slate-800">
              Các phiên đăng nhập khác
            </h3>
          </div>
          {otherSessions.length > 0 && (
            <button
              type="button"
              onClick={handleRevokeOtherSessions}
              disabled={revokingOthers}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-all cursor-pointer disabled:opacity-50"
            >
              {revokingOthers ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <LogOut size={13} />
              )}
              <span>Đăng xuất tất cả thiết bị khác</span>
            </button>
          )}
        </div>

        {otherSessions.length > 0 ? (
          <div className="flex flex-col gap-2.5">
            {otherSessions.map((s) => (
              <div
                key={s.sessionId}
                className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200/70"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-slate-200 text-slate-600 flex items-center justify-center flex-shrink-0">
                    <Laptop size={18} />
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs sm:text-sm font-bold text-slate-900">
                      {s.deviceLabel}
                    </span>
                    <span className="text-[11.5px] text-slate-500 font-semibold">
                      {s.platform} • {s.browser} • IP: {s.ipSummary}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Hoạt động: {s.lastActiveRelative}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleRevokeSession(s.sessionId)}
                  disabled={revokingSessionId === s.sessionId}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-all cursor-pointer disabled:opacity-50 flex-shrink-0"
                >
                  {revokingSessionId === s.sessionId ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <LogOut size={13} />
                  )}
                  <span>Đăng xuất</span>
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-4 text-center text-xs text-slate-500">
            {loading ? 'Đang tải...' : 'Không có phiên đăng nhập nào khác.'}
          </div>
        )}
      </div>

      {/* ── 3. THIẾT BỊ TIN CẬY ── */}
      <div className="bg-white/80 border border-slate-200/80 rounded-2xl p-5 sm:p-6 shadow-sm backdrop-blur-md flex flex-col gap-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck size={18} className="text-sky-600" />
            <h3 className="text-sm sm:text-base font-extrabold text-slate-800">Thiết bị tin cậy</h3>
          </div>
          <button
            type="button"
            onClick={handleTrustCurrentDevice}
            disabled={trustingCurrent}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 transition-all cursor-pointer disabled:opacity-50"
          >
            {trustingCurrent ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <PlusCircle size={13} />
            )}
            <span>Tin cậy thiết bị này</span>
          </button>
        </div>

        <p className="text-[11.5px] text-slate-500 -mt-2">
          Các thiết bị được lưu tin cậy giúp tài khoản nhận diện đăng nhập quen thuộc và bảo vệ trước truy cập bất thường.
        </p>

        {trustedDevices.length > 0 ? (
          <div className="flex flex-col gap-2.5">
            {trustedDevices.map((d) => (
              <div
                key={d.deviceId}
                className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200/70"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center flex-shrink-0">
                    <ShieldCheck size={18} />
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs sm:text-sm font-bold text-slate-900">{d.deviceName}</span>
                    <span className="text-[11.5px] text-slate-500 font-semibold">
                      {d.platform} • {d.browser}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Thêm: {d.createdRelative} • Dùng gần nhất: {d.lastUsedRelative}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleRevokeTrustedDevice(d.deviceId)}
                  disabled={revokingDeviceId === d.deviceId}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-all cursor-pointer disabled:opacity-50 flex-shrink-0"
                >
                  {revokingDeviceId === d.deviceId ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Trash2 size={13} />
                  )}
                  <span>Hủy tin cậy</span>
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-4 text-center text-xs text-slate-500">
            {loading ? 'Đang tải...' : 'Chưa có thiết bị tin cậy nào.'}
          </div>
        )}
      </div>

      {/* ── 4. HOẠT ĐỘNG BẢO MẬT GẦN ĐÂY ── */}
      <div className="bg-white/80 border border-slate-200/80 rounded-2xl p-5 sm:p-6 shadow-sm backdrop-blur-md flex flex-col gap-4">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
          <Clock size={18} className="text-sky-600" />
          <h3 className="text-sm sm:text-base font-extrabold text-slate-800">
            Hoạt động bảo mật gần đây
          </h3>
        </div>

        {activities.length > 0 ? (
          <div className="flex flex-col gap-2">
            {activities.map((ev, i) => (
              <div
                key={ev.id || i}
                className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100"
              >
                <div className="w-7 h-7 rounded-full bg-sky-100 text-sky-600 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <ShieldAlert size={14} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-slate-800">{ev.description}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    IP: {ev.ipSummary} • {ev.relativeTime}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-4 text-center text-xs text-slate-500">
            {loading ? 'Đang tải...' : 'Chưa có hoạt động bảo mật nào.'}
          </div>
        )}
      </div>
    </div>
  );
}
