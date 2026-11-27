import { FeatureAdoptionItem, LocalMetricRecord, StemMetricsSummary, StemUserParticipant, TaskDurationStats } from './types';
import { queueRecordForCloudSync } from './cloudSync';

const STORAGE_KEY = 'stem_analytics_records_v1';
const MAX_LOCAL_RECORDS = 1000;

/**
 * Common action names to human-readable Vietnamese labels dictionary fallback
 */
export const ACTION_NAME_MAP: Record<string, { label: string; category: string }> = {
  // Điều hướng chính
  nav_brand_home: { label: 'Logo LC Edu về Trang chủ', category: 'navigation' },
  nav_tab_home: { label: 'Tab Trang chủ', category: 'navigation' },
  nav_tab_status: { label: 'Tab Mạng xã hội Status', category: 'navigation' },
  nav_tab_learn: { label: 'Tab Tài liệu học tập', category: 'navigation' },
  nav_tab_exam: { label: 'Tab Khảo thí & Luyện thi', category: 'navigation' },
  nav_tab_quiz: { label: 'Tab Đố vui Quiz', category: 'navigation' },
  nav_tab_physics_lab: { label: 'Tab Thí nghiệm Vật lý STEM', category: 'navigation' },
  'nav_tab_physics-lab': { label: 'Tab Thí nghiệm Vật lý STEM', category: 'navigation' },
  nav_action_login: { label: 'Nút Đăng nhập trên thanh điều hướng', category: 'auth' },
  nav_action_settings: { label: 'Nút Cài đặt trên thanh điều hướng', category: 'settings' },
  nav_action_notifications: { label: 'Nút Thông báo', category: 'navigation' },
  nav_action_search: { label: 'Thanh Tìm kiếm nhanh', category: 'navigation' },
  nav_menu_toggle: { label: 'Nút Mở menu di động', category: 'navigation' },

  // Trang chủ & Trợ lý AI
  home_hero_cta: { label: 'Nút Khám phá ngay Hero', category: 'home' },
  home_ai_assistant_open: { label: 'Mở Trợ lý Trí tuệ nhân tạo', category: 'ai' },
  home_trending_card_click: { label: 'Bấm thẻ Xu hướng nổi bật', category: 'home' },
  home_grade_select: { label: 'Chọn Khối lớp học tập', category: 'home' },
  home_subject_select: { label: 'Chọn Môn học', category: 'home' },

  // Thời khóa biểu
  timetable_input_ai_start: { label: 'Mở nhập TKB bằng AI', category: 'timetable' },
  timetable_save: { label: 'Lưu Thời khóa biểu', category: 'timetable' },
  timetable_export_image: { label: 'Xuất ảnh Thời khóa biểu', category: 'timetable' },
  timetable_export_pdf: { label: 'Xuất PDF Thời khóa biểu', category: 'timetable' },
  timetable_export_excel: { label: 'Xuất Excel Thời khóa biểu', category: 'timetable' },
  timetable_clear: { label: 'Xóa bảng Thời khóa biểu', category: 'timetable' },

  // Khảo thí & Ôn luyện
  exam_start: { label: 'Bắt đầu làm bài thi', category: 'exam' },
  exam_submit: { label: 'Nộp bài thi', category: 'exam' },
  exam_view_solution: { label: 'Xem lời giải chi tiết', category: 'exam' },
  exam_switch_mode: { label: 'Chuyển chế độ xem đề thi', category: 'exam' },

  // Thí nghiệm Vật lý STEM
  physics_lab_system_switch: { label: 'Chuyển mô hình thí nghiệm', category: 'stem_lab' },
  physics_lab_play_pause: { label: 'Chạy / Tạm dừng mô phỏng', category: 'stem_lab' },
  physics_lab_reset: { label: 'Đặt lại trạng thái thí nghiệm', category: 'stem_lab' },
  physics_lab_param_change: { label: 'Điều chỉnh tham số vật lý', category: 'stem_lab' },

  // Xác thực & Tài khoản
  auth_login_submit: { label: 'Gửi biểu mẫu Đăng nhập', category: 'auth' },
  auth_register_submit: { label: 'Gửi biểu mẫu Đăng ký', category: 'auth' },
  auth_switch_account: { label: 'Chuyển đổi tài khoản', category: 'auth' },
};

/**
 * Category code to Vietnamese readable group name
 */
export const CATEGORY_NAME_MAP: Record<string, string> = {
  navigation: 'Điều hướng chính',
  home: 'Trang chủ',
  ai: 'Trợ lý Trí tuệ nhân tạo',
  timetable: 'Thời khóa biểu thông minh',
  exam: 'Khảo thí & Luyện thi',
  quiz: 'Đố vui Quiz',
  stem_lab: 'Thực nghiệm STEM',
  auth: 'Xác thực & Tài khoản',
  settings: 'Cài đặt hệ thống',
  ui_interaction: 'Tương tác giao diện',
  form_submission: 'Gửi biểu mẫu',
  filter_selection: 'Bộ lọc & Tùy chọn',
  general: 'Chung khác',
};

/**
 * Normalize event / action name by removing redundant prefixes like click_, change_, submit_
 */
export function normalizeActionName(rawName: string): string {
  if (!rawName) return '';
  let name = rawName.trim();
  if (name.startsWith('click_')) {
    name = name.slice(6);
  } else if (name.startsWith('change_')) {
    name = name.slice(7);
  } else if (name.startsWith('submit_')) {
    name = name.slice(7);
  }
  return name;
}

export const getLocalRecords = (): LocalMetricRecord[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as LocalMetricRecord[];
  } catch {
    return [];
  }
};

export const saveLocalRecord = (record: Omit<LocalMetricRecord, 'id' | 'timestamp'>): void => {
  try {
    const records = getLocalRecords();
    const newRecord: LocalMetricRecord = {
      ...record,
      id: `${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      timestamp: new Date().toISOString(),
    };

    records.unshift(newRecord);
    // Keep bounded list to prevent storage bloat
    if (records.length > MAX_LOCAL_RECORDS) {
      records.length = MAX_LOCAL_RECORDS;
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));

    // Asynchronously queue to Firestore cloud collection for multi-user aggregation
    queueRecordForCloudSync(newRecord);
  } catch (e) {
    console.warn('[Analytics] Failed to save local record to localStorage:', e);
  }
};

export const clearLocalRecords = (): void => {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
};

function computeMedian(numbers: number[]): number {
  if (numbers.length === 0) return 0;
  const sorted = [...numbers].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 !== 0) {
    return sorted[mid];
  }
  return Math.round(((sorted[mid - 1] + sorted[mid]) / 2) * 10) / 10;
}

export interface MetricsFilterOptions {
  includeUsers?: string[]; // Danh sách User ID / LCID cần lọc (chỉ lấy những người này)
  excludeUsers?: string[]; // Danh sách User ID / LCID cần loại trừ
  category?: string;       // Lọc theo phân hệ (hoặc 'all')
  searchQuery?: string;    // Tìm kiếm theo tên thao tác / label
}

/**
 * Generate aggregate STEM statistical summary from local records with optional filtering
 * Includes Mean, Median, Min, Max, and Task Completion Rate (%)
 */
export const getStemMetricsSummary = (
  totalSessionDurationSeconds = 0,
  activeSessionDurationSeconds = 0,
  filterOptions: MetricsFilterOptions = {},
  customRecords?: LocalMetricRecord[],
  userProfilesMap: Record<string, { displayName: string; lcid: string; role: string; codeId: string }> = {}
): StemMetricsSummary => {
  let records = customRecords && customRecords.length > 0 ? [...customRecords] : getLocalRecords();

  // 1. Filter out any records that originated from admin routes (historical safety)
  records = records.filter((r) => {
    const p = (r.path || '').toLowerCase();
    return !p.startsWith('/admin') && !p.includes('/admin/') && !p.includes('/admin') && !p.startsWith('/edu/admin');
  });

  // Calculate participants across all non-admin records before applying individual user filters
  const participantMap = new Map<
    string,
    {
      userId: string;
      userLcid: string;
      displayName?: string;
      userRole?: string;
      interactionCount: number;
      lastActiveTime: string;
      completedTasksCount: number;
      sessions: Set<string>;
    }
  >();

  records.forEach((r) => {
    const rawKey = r.userId || r.userLcid || r.sessionId || 'guest';
    const profileLookup = (r.userId && userProfilesMap[r.userId.toLowerCase()]) ||
      (r.userLcid && userProfilesMap[r.userLcid.toLowerCase()]);

    const resolvedLcid = profileLookup?.lcid || r.userLcid || r.userId || 'Khách vãng lai';
    const resolvedName = profileLookup?.displayName || r.userLcid || r.userId || 'Khách vãng lai';
    const resolvedRole = profileLookup?.role || r.userRole || 'user';

    let item = participantMap.get(rawKey);
    if (!item) {
      item = {
        userId: r.userId || r.sessionId || 'guest',
        userLcid: resolvedLcid,
        displayName: resolvedName,
        userRole: resolvedRole,
        interactionCount: 0,
        lastActiveTime: r.timestamp,
        completedTasksCount: 0,
        sessions: new Set<string>(),
      };
      participantMap.set(rawKey, item);
    }

    if (r.sessionId) item.sessions.add(r.sessionId);
    if (r.type === 'interaction' || r.type === 'event') item.interactionCount += 1;
    if (r.type === 'task_duration') item.completedTasksCount += 1;
    if (new Date(r.timestamp).getTime() > new Date(item.lastActiveTime).getTime()) {
      item.lastActiveTime = r.timestamp;
    }
  });

  const participants: StemUserParticipant[] = Array.from(participantMap.values())
    .map((p) => ({
      userId: p.userId,
      userLcid: p.userLcid,
      displayName: p.displayName,
      userRole: p.userRole,
      interactionCount: p.interactionCount,
      lastActiveTime: p.lastActiveTime,
      completedTasksCount: p.completedTasksCount,
      sessionCount: p.sessions.size,
    }))
    .sort((a, b) => b.interactionCount - a.interactionCount || new Date(b.lastActiveTime).getTime() - new Date(a.lastActiveTime).getTime());

  // 2. Filter by Users (Include / Exclude)
  const includeList = (filterOptions.includeUsers || []).map((u) => u.trim().toLowerCase()).filter(Boolean);
  const excludeList = (filterOptions.excludeUsers || []).map((u) => u.trim().toLowerCase()).filter(Boolean);

  if (includeList.length > 0 || excludeList.length > 0) {
    records = records.filter((r) => {
      const uId = (r.userId || '').toLowerCase();
      const uLcid = (r.userLcid || '').toLowerCase();
      const sId = (r.sessionId || '').toLowerCase();

      // If exclude list applies
      if (excludeList.length > 0) {
        const isExcluded = excludeList.some(
          (ex) => uId === ex || uLcid === ex || sId.includes(ex) || uId.includes(ex) || uLcid.includes(ex)
        );
        if (isExcluded) return false;
      }

      // If include list applies
      if (includeList.length > 0) {
        const isIncluded = includeList.some(
          (inc) => uId === inc || uLcid === inc || sId.includes(inc) || uId.includes(inc) || uLcid.includes(inc)
        );
        if (!isIncluded) return false;
      }

      return true;
    });
  }

  // 3. Filter by Search Query if provided
  if (filterOptions.searchQuery && filterOptions.searchQuery.trim()) {
    const q = filterOptions.searchQuery.trim().toLowerCase();
    records = records.filter((r) => {
      const name = (r.name || '').toLowerCase();
      const label = ((r.properties?.label as string) || '').toLowerCase();
      return name.includes(q) || label.includes(q);
    });
  }
  const featureUsageCount: Record<string, number> = {};
  const featureLabelMap: Record<string, string> = {};
  const featureCategoryMap: Record<string, string> = {};
  const taskStartedCount: Record<string, number> = {};
  const taskDurationValues: Record<string, number[]> = {};
  let totalInteractions = 0;
  let rapidRepeatCount = 0;

  const seenEventBuckets = new Set<string>();

  records.forEach((rec) => {
    if (rec.rapidRepeat) {
      rapidRepeatCount += 1;
    }

    // Feature usage counting with deduplication & name normalization
    if (rec.type === 'interaction' || rec.type === 'event') {
      const rawName = rec.name;
      // Do not count internal lifecycle events as general UI features
      if (rawName.startsWith('task_started_') || rawName.startsWith('task_cancelled_')) {
        if (rawName.startsWith('task_started_')) {
          const rawTask = rawName.replace('task_started_', '');
          taskStartedCount[rawTask] = (taskStartedCount[rawTask] || 0) + 1;
        }
        return;
      }

      const normalizedKey = normalizeActionName(rawName);

      // Deduplicate historical events occurring within the exact same second for the same action
      // (Handles legacy duplicates where both 'interaction' and 'click_' were logged at identical timestamps)
      const secTimestamp = Math.floor(new Date(rec.timestamp).getTime() / 1000);
      const bucketKey = `${normalizedKey}_${secTimestamp}_${rec.sessionId || ''}`;
      if (seenEventBuckets.has(bucketKey)) {
        return; // Skip duplicate instance
      }
      seenEventBuckets.add(bucketKey);

      totalInteractions += 1;
      featureUsageCount[normalizedKey] = (featureUsageCount[normalizedKey] || 0) + 1;

      // Extract best human-readable label
      const propLabel = (rec.properties?.label as string) || '';
      if (propLabel && !featureLabelMap[normalizedKey]) {
        featureLabelMap[normalizedKey] = propLabel;
      }

      // Extract best category
      const cat = rec.category || (rec.properties?.category as string) || '';
      if (cat && cat !== 'general' && !featureCategoryMap[normalizedKey]) {
        featureCategoryMap[normalizedKey] = cat;
      }
    }

    // Task duration aggregation
    if (rec.type === 'task_duration' && typeof rec.durationSeconds === 'number') {
      const taskKey = rec.name;
      if (!taskDurationValues[taskKey]) {
        taskDurationValues[taskKey] = [];
      }
      taskDurationValues[taskKey].push(rec.durationSeconds);
    }
  });

  // Build sorted Feature Adoption list with labels, categories and percentage
  const totalFeatureUses = Object.values(featureUsageCount).reduce((sum, v) => sum + v, 0);
  const featureAdoptionList: FeatureAdoptionItem[] = Object.entries(featureUsageCount)
    .sort((a, b) => b[1] - a[1])
    .map(([key, count]) => {
      const dictInfo = ACTION_NAME_MAP[key];
      const label = featureLabelMap[key] || dictInfo?.label || key;
      const category = featureCategoryMap[key] || dictInfo?.category || 'ui_interaction';
      const percentage = totalFeatureUses > 0 ? Math.round((count / totalFeatureUses) * 1000) / 10 : 0;
      return {
        key,
        count,
        label,
        category,
        percentage,
      };
    });

  const taskDurationStats: Record<string, TaskDurationStats> = {};

  // Combine tasks that either completed or only started
  const allTaskNames = new Set([...Object.keys(taskDurationValues), ...Object.keys(taskStartedCount)]);

  allTaskNames.forEach((taskKey) => {
    const durations = taskDurationValues[taskKey] || [];
    const completedCount = durations.length;
    const startedCount = Math.max(completedCount, taskStartedCount[taskKey] || 0);

    const totalSec = durations.reduce((sum, val) => sum + val, 0);
    const avgSec = completedCount > 0 ? Math.round((totalSec / completedCount) * 10) / 10 : 0;
    const medianSec = computeMedian(durations);
    const minSec = completedCount > 0 ? Math.min(...durations) : 0;
    const maxSec = completedCount > 0 ? Math.max(...durations) : 0;
    const completionRate = startedCount > 0 ? Math.round((completedCount / startedCount) * 100) : 100;

    taskDurationStats[taskKey] = {
      startedCount,
      completedCount,
      completionRatePercent: completionRate,
      avgSeconds: avgSec,
      medianSeconds: medianSec,
      minSeconds: Math.round(minSec * 10) / 10,
      maxSeconds: Math.round(maxSec * 10) / 10,
      totalSeconds: Math.round(totalSec * 10) / 10,
    };
  });

  return {
    totalSessionDurationSeconds: Math.round(totalSessionDurationSeconds),
    activeSessionDurationSeconds: Math.round(activeSessionDurationSeconds),
    totalEvents: records.length,
    totalInteractions,
    rapidRepeatCount,
    featureUsageCount,
    featureAdoptionList,
    taskDurationStats,
    recentRecords: records.slice(0, 100),
    participants,
  };
};

/**
 * Export STEM summary as downloadable JSON
 */
export const exportMetricsAsJson = (summary: StemMetricsSummary): void => {
  const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(summary, null, 2));
  const dlAnchorElem = document.createElement('a');
  dlAnchorElem.setAttribute('href', dataStr);
  dlAnchorElem.setAttribute('download', `stem_analytics_report_${new Date().toISOString().slice(0, 10)}.json`);
  dlAnchorElem.click();
};

/**
 * Robust CSV Escaping conforming to RFC 4180
 */
function escapeCsvCell(cell: unknown): string {
  if (cell === null || cell === undefined) return '""';
  const str = String(cell);
  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * Export raw records as RFC 4180-compliant CSV for Excel / SPSS / Google Sheets / Python Pandas
 */
export const exportMetricsAsCsv = (records: LocalMetricRecord[]): void => {
  if (records.length === 0) {
    alert('Không có dữ liệu thực nghiệm để xuất CSV!');
    return;
  }

  const headers = [
    'id',
    'session_id',
    'user_id',
    'user_lcid',
    'user_role',
    'timestamp_iso',
    'env',
    'type',
    'name',
    'category',
    'duration_seconds',
    'route_path',
    'is_mobile',
    'viewport_width',
    'rapid_repeat',
    'properties_json',
  ];

  const rows = records.map((r) => [
    escapeCsvCell(r.id),
    escapeCsvCell(r.sessionId),
    escapeCsvCell(r.userId || ''),
    escapeCsvCell(r.userLcid || ''),
    escapeCsvCell(r.userRole || ''),
    escapeCsvCell(r.timestamp),
    escapeCsvCell(r.env),
    escapeCsvCell(r.type),
    escapeCsvCell(r.name),
    escapeCsvCell(r.category || ''),
    r.durationSeconds !== undefined ? String(r.durationSeconds) : '',
    escapeCsvCell(r.path),
    r.isMobile ? 'TRUE' : 'FALSE',
    String(r.viewportWidth || ''),
    r.rapidRepeat ? 'TRUE' : 'FALSE',
    escapeCsvCell(JSON.stringify(r.properties || {})),
  ]);

  // UTF-8 BOM (\uFEFF) for Microsoft Excel compatibility
  const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((row) => row.join(','))].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const dlAnchorElem = document.createElement('a');
  dlAnchorElem.setAttribute('href', url);
  dlAnchorElem.setAttribute('download', `stem_analytics_raw_${new Date().toISOString().slice(0, 10)}.csv`);
  dlAnchorElem.click();
  URL.revokeObjectURL(url);
};
