import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { tracker } from './tracker';
import {
  getStemMetricsSummary,
  exportMetricsAsCsv,
  exportMetricsAsJson,
  clearLocalRecords,
  getLocalRecords,
  CATEGORY_NAME_MAP,
} from './localStorageStore';
import { fetchAllCloudStemRecords, fetchSystemUsersProfileMap } from './cloudSync';
import { getProviderStatus } from './providers';
import { analyticsConfig, isStagingHost, isProductionHost, setStagingTrackingDisabled } from './config';
import { LocalMetricRecord, ProviderConnectionStatus, StemMetricsSummary, StemUserParticipant } from './types';

interface StemReportPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export const StemReportPanel: React.FC<StemReportPanelProps> = ({ isOpen, onClose }) => {
  const [summary, setSummary] = useState<StemMetricsSummary | null>(null);
  const [activeTab, setActiveTab] = useState<'summary' | 'users' | 'tasks' | 'records'>('summary');
  const [providerStatus, setProviderStatus] = useState<ProviderConnectionStatus>(getProviderStatus());
  const [isConfirmingClear, setIsConfirmingClear] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  // Multi-user & Cloud Sync states
  const [dataSource, setDataSource] = useState<'all_cloud' | 'local_only'>('all_cloud');
  const [isLoadingCloud, setIsLoadingCloud] = useState<boolean>(false);
  const [cloudRecords, setCloudRecords] = useState<LocalMetricRecord[]>([]);
  const [usersProfileMap, setUsersProfileMap] = useState<Record<string, { displayName: string; lcid: string; role: string; codeId: string }>>({});
  const [selectedUserFilter, setSelectedUserFilter] = useState<string>('all');

  // Advanced Filters
  const [includeUserFilter, setIncludeUserFilter] = useState<string>('');
  const [excludeUserFilter, setExcludeUserFilter] = useState<string>('');
  const [actionSearchFilter, setActionSearchFilter] = useState<string>('');
  const [showFilterBar, setShowFilterBar] = useState(false);

  // Staging / Production environment tracking control
  const [isStaging] = useState<boolean>(() => isStagingHost());
  const [stagingTrackingDisabled, setStagingTrackingDisabledState] = useState<boolean>(
    () => Boolean(analyticsConfig.disableOnStaging)
  );

  const handleToggleStagingTracking = () => {
    const next = !stagingTrackingDisabled;
    setStagingTrackingDisabled(next);
    setStagingTrackingDisabledState(next);
    setProviderStatus(getProviderStatus());
  };

  // Combine Cloud & Local records, removing duplicate IDs
  const combinedRecords = useMemo(() => {
    const local = getLocalRecords();
    if (dataSource === 'local_only') {
      return local;
    }
    const recordMap = new Map<string, LocalMetricRecord>();
    cloudRecords.forEach((r) => recordMap.set(r.id, r));
    local.forEach((r) => recordMap.set(r.id, r));
    return Array.from(recordMap.values());
  }, [dataSource, cloudRecords]);

  // Load cloud data and users map
  const loadCloudData = useCallback(async () => {
    setIsLoadingCloud(true);
    try {
      const [remoteRecords, profiles] = await Promise.all([
        fetchAllCloudStemRecords(1500),
        fetchSystemUsersProfileMap(),
      ]);
      setCloudRecords(remoteRecords);
      setUsersProfileMap(profiles);
    } catch (err) {
      console.warn('[StemReportPanel] Cloud load error:', err);
    } finally {
      setIsLoadingCloud(false);
    }
  }, []);

  // Compute metrics summary
  const refreshData = useCallback(() => {
    const totalSec = tracker.getTotalSessionDurationSeconds();
    const activeSec = tracker.getActiveSessionDurationSeconds();

    // Determine target users to include
    const effectiveIncludes: string[] = [];
    if (selectedUserFilter && selectedUserFilter !== 'all') {
      effectiveIncludes.push(selectedUserFilter);
    }
    if (includeUserFilter.trim()) {
      includeUserFilter.split(',').forEach((s) => {
        const t = s.trim();
        if (t) effectiveIncludes.push(t);
      });
    }

    const effectiveExcludes = excludeUserFilter ? excludeUserFilter.split(',').map((s) => s.trim()).filter(Boolean) : [];

    const stats = getStemMetricsSummary(
      totalSec,
      activeSec,
      {
        includeUsers: effectiveIncludes,
        excludeUsers: effectiveExcludes,
        searchQuery: actionSearchFilter,
      },
      combinedRecords,
      usersProfileMap
    );

    setSummary(stats);
    setProviderStatus(getProviderStatus());
  }, [combinedRecords, usersProfileMap, selectedUserFilter, includeUserFilter, excludeUserFilter, actionSearchFilter]);

  // When panel opens: trigger cloud fetch and initial refresh
  useEffect(() => {
    if (isOpen) {
      loadCloudData();
      setIsConfirmingClear(false);
    }
  }, [isOpen, loadCloudData]);

  // Update summary whenever records or filter inputs change
  useEffect(() => {
    if (isOpen) {
      refreshData();
    }
  }, [isOpen, refreshData]);

  if (!isOpen) return null;

  const getStatusBadge = (status: 'active' | 'queued' | 'off') => {
    switch (status) {
      case 'active':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">Active</span>;
      case 'queued':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/30">Queued</span>;
      case 'off':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-slate-500/20 text-slate-400 border border-slate-500/30">Off</span>;
    }
  };

  const handleSelectUser = (userKey: string) => {
    setSelectedUserFilter(userKey);
    setActiveTab('summary');
  };

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-3 sm:p-4 font-sans text-slate-800">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header with Connection Indicators & Cloud Status */}
        <div className="flex flex-row items-center justify-between px-5 sm:px-6 py-3.5 bg-slate-900 text-white border-b border-slate-800 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-3 w-3 rounded-full bg-emerald-400 animate-pulse shrink-0"></span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-bold tracking-tight truncate">
                  Báo Cáo Thực Nghiệm Khoa Học STEM
                </h2>
                <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-700/60 shrink-0 font-bold">
                  {dataSource === 'all_cloud' ? '☁️ Toàn Hệ Thống' : '💻 Cục Bộ Máy Này'}
                </span>
                {isLoadingCloud && (
                  <span className="text-[10px] text-amber-300 flex items-center gap-1 animate-pulse font-medium">
                    <span className="w-2 h-2 rounded-full bg-amber-400"></span> Đang nạp dữ liệu đám mây...
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 hidden sm:block truncate mt-0.5">
                Tổng hợp số liệu tương tác thực tế của tất cả người dùng / học sinh phục vụ nghiên cứu STEM
              </p>
            </div>
          </div>

          {/* Right Header: Badges & Controls */}
          <div className="flex items-center gap-2 shrink-0">
            {isStaging ? (
              <button
                type="button"
                onClick={handleToggleStagingTracking}
                className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition flex items-center gap-1 cursor-pointer ${
                  stagingTrackingDisabled
                    ? 'bg-amber-950/90 text-amber-300 border-amber-600 hover:bg-amber-900'
                    : 'bg-emerald-950/90 text-emerald-300 border-emerald-600 hover:bg-emerald-900'
                }`}
                title="Nhấn để Bật/Tắt thu thập theo dõi trên web thử nghiệm (Staging)"
              >
                <span>{stagingTrackingDisabled ? '🟡 Staging: ĐÃ TẮT theo dõi' : '🟢 Staging: ĐANG theo dõi'}</span>
              </button>
            ) : (
              <div className="hidden sm:flex items-center px-2 py-1 text-xs font-bold rounded-lg bg-blue-950/80 text-blue-300 border border-blue-700/60">
                <span>🌐 Production</span>
              </div>
            )}

            <div className="hidden md:flex items-center gap-2 text-xs">
              <div className="flex items-center gap-1.5 bg-slate-800/80 px-2 py-1 rounded-lg border border-slate-700/60">
                <span className="text-slate-400 font-semibold text-[11px]">PostHog:</span>
                {getStatusBadge(providerStatus.posthog)}
              </div>
              <div className="flex items-center gap-1.5 bg-slate-800/80 px-2 py-1 rounded-lg border border-slate-700/60">
                <span className="text-slate-400 font-semibold text-[11px]">Mixpanel:</span>
                {getStatusBadge(providerStatus.mixpanel)}
              </div>
              <div className="flex items-center gap-1.5 bg-slate-800/80 px-2 py-1 rounded-lg border border-slate-700/60">
                <span className="text-slate-400 font-semibold text-[11px]">Clarity:</span>
                {getStatusBadge(providerStatus.clarity)}
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer flex items-center justify-center w-8 h-8 shrink-0 border border-transparent hover:border-slate-700"
              aria-label="Đóng bảng số liệu"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Global Toolbar: User Selector, Scope Toggle & Tab Controls */}
        <div className="flex flex-col border-b border-slate-200 bg-slate-50 text-sm">
          
          {/* Top Control Bar: Fast User Switcher & Data Source Toggle */}
          <div className="flex flex-wrap items-center justify-between px-6 py-2.5 bg-indigo-50/70 border-b border-indigo-100 gap-2">
            <div className="flex items-center gap-2 flex-wrap min-w-0">
              <span className="text-xs font-bold text-indigo-900 flex items-center gap-1">
                👤 Chọn người dùng:
              </span>
              <select
                value={selectedUserFilter}
                onChange={(e) => setSelectedUserFilter(e.target.value)}
                className="px-2.5 py-1 bg-white border border-indigo-200 rounded-lg text-xs font-bold text-indigo-950 focus:outline-indigo-500 shadow-2xs max-w-xs truncate cursor-pointer"
              >
                <option value="all">
                  👥 Tất cả người dùng ({summary?.participants?.length || 0} người - Toàn hệ thống)
                </option>
                {summary?.participants?.map((p) => (
                  <option key={p.userId} value={p.userId}>
                    {p.displayName || p.userLcid} ({p.userLcid}) • {p.interactionCount} thao tác [{p.userRole || 'user'}]
                  </option>
                ))}
              </select>

              {selectedUserFilter !== 'all' && (
                <button
                  onClick={() => setSelectedUserFilter('all')}
                  className="px-2 py-0.5 text-[11px] font-bold rounded bg-indigo-200/80 text-indigo-900 hover:bg-indigo-300 transition cursor-pointer"
                >
                  ✕ Xem tất cả
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="inline-flex rounded-lg border border-slate-300 p-0.5 bg-white text-xs shadow-2xs">
                <button
                  onClick={() => setDataSource('all_cloud')}
                  className={`px-2.5 py-1 rounded-md font-bold transition cursor-pointer ${
                    dataSource === 'all_cloud'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:text-indigo-600'
                  }`}
                  title="Dữ liệu tổng hợp từ toàn bộ người dùng và thiết bị trên Cloud Firestore"
                >
                  ☁️ Toàn hệ thống
                </button>
                <button
                  onClick={() => setDataSource('local_only')}
                  className={`px-2.5 py-1 rounded-md font-bold transition cursor-pointer ${
                    dataSource === 'local_only'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:text-indigo-600'
                  }`}
                  title="Chỉ xem dữ liệu thu thập trên trình duyệt hiện tại"
                >
                  💻 Cục bộ máy này
                </button>
              </div>

              <button
                onClick={loadCloudData}
                disabled={isLoadingCloud}
                className="px-2.5 py-1 text-xs font-bold rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
                title="Đồng bộ lại dữ liệu mới nhất từ Cloud Firestore"
              >
                🔄 Đồng bộ Cloud
              </button>
            </div>
          </div>

          {/* Sub Navigation Tabs & Export Buttons */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between px-6 py-2.5 text-sm gap-2">
            <div className="flex gap-1.5 overflow-x-auto">
              <button
                onClick={() => setActiveTab('summary')}
                className={`px-3 py-1.5 rounded-lg font-semibold text-xs transition cursor-pointer ${
                  activeTab === 'summary' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                📊 Tổng hợp Chỉ số
              </button>
              <button
                onClick={() => setActiveTab('users')}
                className={`px-3 py-1.5 rounded-lg font-semibold text-xs transition cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'users' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                👥 Tất cả người dùng ({summary?.participants?.length || 0})
              </button>
              <button
                onClick={() => setActiveTab('tasks')}
                className={`px-3 py-1.5 rounded-lg font-semibold text-xs transition cursor-pointer ${
                  activeTab === 'tasks' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                ⏱️ Tác vụ & Thời lượng ({summary ? Object.keys(summary.taskDurationStats).length : 0})
              </button>
              <button
                onClick={() => setActiveTab('records')}
                className={`px-3 py-1.5 rounded-lg font-semibold text-xs transition cursor-pointer ${
                  activeTab === 'records' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                📝 Nhật ký Chi tiết ({combinedRecords.length})
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => setShowFilterBar((prev) => !prev)}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition flex items-center gap-1.5 cursor-pointer ${
                  showFilterBar || includeUserFilter || excludeUserFilter || actionSearchFilter
                    ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                🔍 Bộ lọc {(includeUserFilter || excludeUserFilter || actionSearchFilter) && '•'}
              </button>
              <button
                onClick={() => summary && exportMetricsAsCsv(combinedRecords)}
                className="px-3 py-1.5 text-xs font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                title="Xuất định dạng CSV chuẩn RFC 4180 mở được trên Excel, SPSS, Python"
              >
                📊 Xuất CSV
              </button>
              <button
                onClick={() => summary && exportMetricsAsJson(summary)}
                className="px-3 py-1.5 text-xs font-bold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                💾 Xuất JSON
              </button>
              
              {/* Safe 2-step clear */}
              {isConfirmingClear ? (
                <div className="flex items-center gap-1 bg-red-50 p-0.5 rounded-lg border border-red-200">
                  <button
                    onClick={() => {
                      clearLocalRecords();
                      setIsConfirmingClear(false);
                      refreshData();
                    }}
                    className="px-2.5 py-1 text-xs font-extrabold rounded-md bg-red-600 text-white hover:bg-red-700 transition cursor-pointer"
                  >
                    Xác nhận xóa local!
                  </button>
                  <button
                    onClick={() => setIsConfirmingClear(false)}
                    className="px-2 py-1 text-xs font-semibold text-slate-600 hover:text-slate-800 transition cursor-pointer"
                  >
                    Hủy
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setIsConfirmingClear(true)}
                  className="px-2.5 py-1.5 text-xs font-medium rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 border border-slate-200 transition cursor-pointer"
                  title="Xóa bộ đệm dữ liệu cục bộ trên máy này"
                >
                  Xóa Local
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Expandable Advanced Filter Bar */}
        {showFilterBar && (
          <div className="px-6 py-3 bg-indigo-50/50 border-b border-indigo-100 flex flex-col md:flex-row items-stretch md:items-center gap-3 text-xs">
            <div className="flex-1 flex flex-col sm:flex-row gap-2">
              <div className="flex-1">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  🔍 Tìm thao tác / tính năng:
                </label>
                <input
                  type="text"
                  placeholder="Ví dụ: nav_, timetable, home_..."
                  value={actionSearchFilter}
                  onChange={(e) => setActionSearchFilter(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs focus:outline-indigo-500"
                />
              </div>

              <div className="flex-1">
                <label className="block text-[11px] font-bold text-emerald-700 mb-1">
                  👤 Chỉ lọc người dùng này (Include):
                </label>
                <input
                  type="text"
                  placeholder="Nhập LCID, CodeID (phẩy để ngăn cách)"
                  value={includeUserFilter}
                  onChange={(e) => setIncludeUserFilter(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-emerald-200 rounded-lg text-xs focus:outline-emerald-500"
                />
              </div>

              <div className="flex-1">
                <label className="block text-[11px] font-bold text-rose-700 mb-1">
                  🚫 Lọc trừ người dùng (Exclude):
                </label>
                <input
                  type="text"
                  placeholder="Ví dụ: lcedu, 0000, admin..."
                  value={excludeUserFilter}
                  onChange={(e) => setExcludeUserFilter(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-rose-200 rounded-lg text-xs focus:outline-rose-500"
                />
              </div>
            </div>

            {(includeUserFilter || excludeUserFilter || actionSearchFilter) && (
              <button
                onClick={() => {
                  setIncludeUserFilter('');
                  setExcludeUserFilter('');
                  setActionSearchFilter('');
                }}
                className="self-end md:self-auto px-2.5 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-lg cursor-pointer"
              >
                Đặt lại
              </button>
            )}
          </div>
        )}

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {summary && (
            <>
              {activeTab === 'summary' && (
                <div className="space-y-6">
                  {/* Selected User Banner */}
                  {selectedUserFilter !== 'all' && (
                    <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xl">🎯</span>
                        <div>
                          <p className="text-xs font-bold text-indigo-950">
                            Đang xem dữ liệu của người dùng:{' '}
                            <span className="font-mono text-indigo-600 font-extrabold">{selectedUserFilter}</span>
                          </p>
                          <p className="text-[11px] text-indigo-700">
                            Chỉ số hiển thị dưới đây đã được lọc riêng cho học sinh / tài khoản này.
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() => setSelectedUserFilter('all')}
                        className="px-2.5 py-1 text-xs font-bold bg-white text-indigo-700 border border-indigo-200 rounded-lg hover:bg-indigo-100 transition cursor-pointer"
                      >
                        Quay về toàn hệ thống
                      </button>
                    </div>
                  )}

                  {/* Top Stats Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="p-4 rounded-xl bg-gradient-to-br from-indigo-50 to-indigo-100/60 border border-indigo-200">
                      <p className="text-[11px] font-bold text-indigo-700 uppercase tracking-wider">Thời gian tương tác thực</p>
                      <h3 className="text-2xl font-black text-indigo-950 mt-1">
                        {summary.activeSessionDurationSeconds}s
                      </h3>
                      <p className="text-[11px] text-indigo-600 mt-1">
                        (Tổng: {summary.totalSessionDurationSeconds}s - Đã trừ thời gian ẩn tab)
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-50 to-emerald-100/60 border border-emerald-200">
                      <p className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">Tổng số lượt tương tác</p>
                      <h3 className="text-2xl font-black text-emerald-950 mt-1">
                        {summary.totalInteractions}
                      </h3>
                      <p className="text-[11px] text-emerald-600 mt-1">
                        {selectedUserFilter === 'all'
                          ? `Từ ${summary.participants.length} người dùng trên hệ thống`
                          : 'Tổng tương tác của người dùng này'}
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-gradient-to-br from-amber-50 to-amber-100/60 border border-amber-200">
                      <p className="text-[11px] font-bold text-amber-700 uppercase tracking-wider">Số loại tính năng sử dụng</p>
                      <h3 className="text-2xl font-black text-amber-950 mt-1">
                        {Object.keys(summary.featureUsageCount).length}
                      </h3>
                      <p className="text-[11px] text-amber-600 mt-1">
                        Đo lường mức độ tiếp nhận (Adoption)
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-gradient-to-br from-rose-50 to-rose-100/60 border border-rose-200">
                      <p className="text-[11px] font-bold text-rose-700 uppercase tracking-wider">Click lặp nhanh (Rage Clicks)</p>
                      <h3 className="text-2xl font-black text-rose-950 mt-1">
                        {summary.rapidRepeatCount}
                      </h3>
                      <p className="text-[11px] text-rose-600 mt-1">
                        Bấm lặp &lt; 1.5s (Phát hiện ma sát thao tác UX)
                      </p>
                    </div>
                  </div>

                  {/* Feature Adoption Table with Vietnamese Names, Categories & Visual Progress Bars */}
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
                      <div>
                        <h4 className="font-bold text-slate-800 text-sm">Tần Suất Tiếp Nhận Tính Năng (Feature Adoption)</h4>
                        <p className="text-xs text-slate-500 mt-0.5">Xếp hạng mức độ sử dụng theo lượt thao tác và tỷ trọng (%) tương tác</p>
                      </div>

                      {/* Category Filter Pills */}
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          onClick={() => setSelectedCategory('all')}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                            selectedCategory === 'all'
                              ? 'bg-slate-800 text-white shadow-2xs'
                              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          Tất cả ({summary.featureAdoptionList?.length || 0})
                        </button>
                        {Array.from(new Set((summary.featureAdoptionList || []).map((f) => f.category))).map((cat) => (
                          <button
                            key={cat}
                            onClick={() => setSelectedCategory(cat)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                              selectedCategory === cat
                                ? 'bg-indigo-600 text-white shadow-2xs'
                                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {CATEGORY_NAME_MAP[cat] || cat}
                          </button>
                        ))}
                      </div>
                    </div>

                    {!summary.featureAdoptionList || summary.featureAdoptionList.length === 0 ? (
                      <p className="text-sm text-slate-500 italic py-4">Chưa có tương tác nào được ghi nhận.</p>
                    ) : (
                      <div className="space-y-2.5">
                        {summary.featureAdoptionList
                          .filter((item) => selectedCategory === 'all' || item.category === selectedCategory)
                          .map((item, idx) => (
                            <div
                              key={item.key}
                              className="p-3 bg-white border border-slate-200/90 rounded-xl shadow-2xs hover:border-indigo-300 transition-all flex flex-col gap-2"
                            >
                              <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span className="w-6 h-6 rounded-lg bg-slate-100 text-slate-600 font-extrabold text-[11px] flex items-center justify-center shrink-0 border border-slate-200">
                                    {idx + 1}
                                  </span>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className="font-bold text-slate-800 text-sm">{item.label}</span>
                                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                                        {CATEGORY_NAME_MAP[item.category] || item.category}
                                      </span>
                                    </div>
                                    <div className="text-[11px] font-mono text-slate-400 truncate mt-0.5" title={item.key}>
                                      {item.key}
                                    </div>
                                  </div>
                                </div>

                                <div className="text-right shrink-0">
                                  <span className="text-xs font-black text-indigo-700 bg-indigo-50 px-2 py-1 rounded-md border border-indigo-100">
                                    {item.count} lượt
                                  </span>
                                  <span className="text-xs font-bold text-slate-500 ml-2">
                                    {item.percentage}%
                                  </span>
                                </div>
                              </div>

                              {/* Visual Progress Bar */}
                              <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                                <div
                                  className="bg-gradient-to-r from-indigo-500 to-blue-500 h-1.5 rounded-full transition-all duration-500"
                                  style={{ width: `${Math.max(item.percentage, 2)}%` }}
                                ></div>
                              </div>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* NEW TAB: All Users / Participants List */}
              {activeTab === 'users' && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
                    <div>
                      <h4 className="font-bold text-slate-800 text-sm">
                        Danh Sách Tất Cả Người Dùng Tham Gia Thực Nghiệm ({summary.participants.length})
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Liệt kê toàn bộ học sinh và người dùng đã tương tác trên hệ thống. Bấm "Xem chi tiết" để lọc riêng từng người.
                      </p>
                    </div>
                  </div>

                  {summary.participants.length === 0 ? (
                    <p className="text-sm text-slate-500 italic py-6 text-center">
                      Chưa có người dùng nào được ghi nhận. Hãy mở các trang học tập/thời khóa biểu công cộng để phát sinh dữ liệu thực nghiệm.
                    </p>
                  ) : (
                    <div className="overflow-x-auto border border-slate-200 rounded-xl">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-600 uppercase font-bold text-[10px] tracking-wider bg-slate-100/80">
                            <th className="py-2.5 px-3">STT</th>
                            <th className="py-2.5 px-3">Người dùng / Học sinh</th>
                            <th className="py-2.5 px-3">LCID / Định danh</th>
                            <th className="py-2.5 px-3 text-center">Vai trò</th>
                            <th className="py-2.5 px-3 text-center">Lượt tương tác</th>
                            <th className="py-2.5 px-3 text-center">Tác vụ hoàn thành</th>
                            <th className="py-2.5 px-3 text-center">Số phiên (Sessions)</th>
                            <th className="py-2.5 px-3">Hoạt động gần nhất</th>
                            <th className="py-2.5 px-3 text-center">Thao tác</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 bg-white">
                          {summary.participants.map((user, idx) => (
                            <tr key={user.userId} className="hover:bg-slate-50/80 transition-colors">
                              <td className="py-3 px-3 font-mono text-slate-400 font-bold">{idx + 1}</td>
                              <td className="py-3 px-3">
                                <div className="font-bold text-slate-900 text-xs">
                                  {user.displayName || user.userLcid}
                                </div>
                                <div className="text-[10px] text-slate-400 font-mono">
                                  ID: {user.userId}
                                </div>
                              </td>
                              <td className="py-3 px-3">
                                <span className="font-mono font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
                                  {user.userLcid}
                                </span>
                              </td>
                              <td className="py-3 px-3 text-center">
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  user.userRole === 'admin' || user.userRole === 'owner'
                                    ? 'bg-rose-100 text-rose-800'
                                    : user.userRole === 'teacher'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-emerald-100 text-emerald-800'
                                }`}>
                                  {user.userRole || 'Học sinh'}
                                </span>
                              </td>
                              <td className="py-3 px-3 text-center font-black text-indigo-700 text-xs">
                                {user.interactionCount}
                              </td>
                              <td className="py-3 px-3 text-center font-bold text-slate-700">
                                {user.completedTasksCount}
                              </td>
                              <td className="py-3 px-3 text-center text-slate-600 font-mono">
                                {user.sessionCount}
                              </td>
                              <td className="py-3 px-3 text-slate-500 font-mono text-[11px] whitespace-nowrap">
                                {new Date(user.lastActiveTime).toLocaleString('vi-VN')}
                              </td>
                              <td className="py-3 px-3 text-center">
                                <button
                                  onClick={() => handleSelectUser(user.userId)}
                                  className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-indigo-50 hover:bg-indigo-600 hover:text-white text-indigo-700 border border-indigo-200 transition cursor-pointer"
                                  title="Lọc báo cáo cho riêng người này"
                                >
                                  Xem chỉ số
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'tasks' && (
                /* Advanced Task Duration Table */
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                    <div>
                      <h4 className="font-bold text-slate-800 text-sm">Chỉ Số Thời Gian Thực Hiện Tác Vụ (Task Duration Statistics)</h4>
                      <p className="text-xs text-slate-500 mt-0.5">Thời gian thực tế người dùng tương tác để hoàn thành một nhiệm vụ (đã loại trừ treo tab)</p>
                    </div>
                  </div>

                  {Object.keys(summary.taskDurationStats).length === 0 ? (
                    <p className="text-sm text-slate-500 italic py-4">Chưa có tác vụ nào được kích hoạt qua <code>startTimer</code> / <code>endTimer</code>.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-600 uppercase font-bold text-[10px] tracking-wider bg-slate-100/70">
                            <th className="py-2.5 px-3">Tên Tác Vụ</th>
                            <th className="py-2.5 px-3 text-center">Bắt đầu</th>
                            <th className="py-2.5 px-3 text-center">Hoàn thành</th>
                            <th className="py-2.5 px-3 text-center">Tỷ lệ hoàn thành</th>
                            <th className="py-2.5 px-3 text-right">Trung bình (Mean)</th>
                            <th className="py-2.5 px-3 text-right">Trung vị (Median)</th>
                            <th className="py-2.5 px-3 text-right">Min – Max</th>
                            <th className="py-2.5 px-3 text-right">Tổng thời gian</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 bg-white">
                          {Object.entries(summary.taskDurationStats).map(([task, val]) => (
                            <tr key={task} className="hover:bg-slate-50/80 transition-colors">
                              <td className="py-3 px-3 font-bold text-slate-800">{task}</td>
                              <td className="py-3 px-3 text-center text-slate-600">{val.startedCount}</td>
                              <td className="py-3 px-3 text-center font-bold text-slate-700">{val.completedCount}</td>
                              <td className="py-3 px-3 text-center">
                                <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                                  val.completionRatePercent >= 80 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                                }`}>
                                  {val.completionRatePercent}%
                                </span>
                              </td>
                              <td className="py-3 px-3 text-right font-black text-indigo-600 text-sm">{val.avgSeconds}s</td>
                              <td className="py-3 px-3 text-right font-semibold text-slate-700">{val.medianSeconds}s</td>
                              <td className="py-3 px-3 text-right text-slate-500 font-mono text-[11px]">
                                {val.minSeconds}s – {val.maxSeconds}s
                              </td>
                              <td className="py-3 px-3 text-right text-slate-600">{val.totalSeconds}s</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'records' && (
                /* Recent Records Table */
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-600 font-bold bg-slate-100/80">
                        <th className="py-2.5 px-3">Thời gian</th>
                        <th className="py-2.5 px-3">Người dùng</th>
                        <th className="py-2.5 px-3">Loại</th>
                        <th className="py-2.5 px-3">Tên sự kiện / thao tác</th>
                        <th className="py-2.5 px-3">Thời lượng</th>
                        <th className="py-2.5 px-3">Đường dẫn</th>
                        <th className="py-2.5 px-3 text-center">Thiết bị</th>
                        <th className="py-2.5 px-3 text-center">Rage Click</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {summary.recentRecords.map((r) => (
                        <tr key={r.id} className="hover:bg-slate-50">
                          <td className="py-2 px-3 text-slate-400 whitespace-nowrap font-mono text-[11px]">
                            {new Date(r.timestamp).toLocaleTimeString()}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <span className="font-bold text-slate-700 text-xs">
                              {r.userLcid || r.userId || 'Guest'}
                            </span>
                            {r.userRole && (
                              <span className="ml-1.5 px-1.5 py-0.2 rounded text-[10px] font-mono bg-slate-100 text-slate-500 border border-slate-200">
                                {r.userRole}
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-black uppercase ${
                                r.type === 'task_duration'
                                  ? 'bg-amber-100 text-amber-800'
                                  : r.type === 'pageview'
                                  ? 'bg-blue-100 text-blue-800'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {r.type}
                            </span>
                          </td>
                          <td className="py-2 px-3 font-semibold text-slate-800">{r.name}</td>
                          <td className="py-2 px-3 font-bold text-indigo-600">
                            {r.durationSeconds !== undefined ? `${r.durationSeconds}s` : '-'}
                          </td>
                          <td className="py-2 px-3 text-slate-500 truncate max-w-[180px] font-mono text-[11px]">{r.path}</td>
                          <td className="py-2 px-3 text-center">
                            <span className="text-[10px] font-bold text-slate-500">
                              {r.isMobile ? 'Mobile' : 'Desktop'}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-center">
                            {r.rapidRepeat ? (
                              <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 font-extrabold text-[10px]">
                                Cảnh báo
                              </span>
                            ) : (
                              <span className="text-slate-300">-</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 text-xs text-slate-500 flex justify-between items-center">
          <span>
            Phím tắt mở nhanh bảng: <kbd className="px-1.5 py-0.5 bg-white border border-slate-300 rounded shadow-2xs font-mono font-bold">Ctrl + Shift + A</kbd>
          </span>
          <button
            onClick={refreshData}
            className="text-indigo-600 hover:text-indigo-800 font-bold cursor-pointer"
          >
            Làm mới số liệu
          </button>
        </div>
      </div>
    </div>
  );
};
