import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Calendar,
  Clock,
  Coffee,
  MessageSquare,
  Users,
  Sparkles,
  Trash2,
  Lock,
  Globe,
  Plus,
  Share2,
  Copy,
  Edit3,
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  User,
  BookOpen,
  Settings,
  ArrowLeft,
  ArrowRight,
  RefreshCw,
  Eye,
  Sliders,
  Send,
  AlertCircle,
  GitMerge,
  Link2,
  UserCheck,
  Shield,
} from 'lucide-react';
import { AITimetableModal } from './AITimetableModal';
import { AIFormatModal } from './AIFormatModal';
import { AITimetableExtractionResult } from './aiTimetableService';
import {
  SlotItem,
  BreakTime,
  ExtraClassItem,
  DayColumnData,
  TimetableRole,
  Collaborator,
  TimetableComment,
  PresenceUser,
  TimetableWeekData,
  TimetableData,
  CurrentUser,
  UserTimetablePresets,
} from './types';
import {
  getPresets,
  savePresets,
  getUserPresetKey,
  getSubjectColorStyle,
  updateSubject,
  ensureSubject,
  fetchPresetsFromDb,
  syncPresetsToDb,
} from './presetsService';
import { getUserAvatarUrl } from '../utils/avatarHelper';
import { SubjectColorPickerModal } from './SubjectColorPickerModal';
import { DebouncedInput } from './DebouncedInput';
import { SlotCell } from './SlotCell';
import { DayFooterNotes } from './DayFooterNotes';
import { DayFooterExtraClasses } from './DayFooterExtraClasses';
import { PresetPalette } from './PresetPalette';
import { PresetManagerModal } from './PresetManagerModal';
import { QuickSlotPickerModal } from './QuickSlotPickerModal';
import { MergeTimetableModal } from './MergeTimetableModal';
import { RenameWeekModal } from './RenameWeekModal';

export * from './types';

const DAYS_OF_WEEK = [
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
  'Chủ Nhật'
];

const DEFAULT_MORNING_TIMES: Record<number, { startTime: string; endTime: string }> = {
  1: { startTime: '07:15', endTime: '08:00' },
  2: { startTime: '08:05', endTime: '08:50' },
  3: { startTime: '09:05', endTime: '09:50' },
  4: { startTime: '09:55', endTime: '10:40' },
  5: { startTime: '10:45', endTime: '11:30' },
};

const DEFAULT_AFTERNOON_TIMES: Record<number, { startTime: string; endTime: string }> = {
  1: { startTime: '13:30', endTime: '14:15' },
  2: { startTime: '14:20', endTime: '15:05' },
  3: { startTime: '15:20', endTime: '16:05' },
  4: { startTime: '16:10', endTime: '16:55' },
  5: { startTime: '17:00', endTime: '17:45' },
};

const getLocalUser = (): CurrentUser | null => {
  // 1. Kiểm tra hệ thống đa tài khoản NDAccounts nếu có
  try {
    if (typeof window !== 'undefined' && (window as any).NDAccounts) {
      const active = (window as any).NDAccounts.getActiveAccount();
      if (active && (active.uid || active.ndid)) {
        return {
          uid: active.uid || '',
          ndid: (active.ndid || '').trim(),
          displayName: active.displayName || active.fullname || active.ndid || 'Người dùng',
          photoURL: getUserAvatarUrl(active.photoURL, active.displayName || active.fullname || active.ndid),
          role: active.role,
          eduRole: active.eduRole
        };
      }
    }
  } catch (_) {}

  // 2. Kiểm tra mảng nd_accounts và chỉ mục tài khoản active
  try {
    const rawAccounts = localStorage.getItem('nd_accounts');
    if (rawAccounts) {
      const list = JSON.parse(rawAccounts);
      if (Array.isArray(list) && list.length > 0) {
        let idx = 0;
        try {
          const params = new URLSearchParams(window.location.search);
          const uParam = params.get('u');
          if (uParam !== null && !isNaN(parseInt(uParam, 10))) {
            idx = parseInt(uParam, 10);
          } else {
            const storedIdx = localStorage.getItem('nd_active_index');
            if (storedIdx !== null && !isNaN(parseInt(storedIdx, 10))) {
              idx = parseInt(storedIdx, 10);
            }
          }
        } catch (_) {}
        const u = list[idx] || list[0];
        if (u && (u.uid || u.ndid)) {
          return {
            uid: u.uid || '',
            ndid: (u.ndid || '').trim(),
            displayName: u.displayName || u.fullname || u.ndid || 'Người dùng',
            photoURL: getUserAvatarUrl(u.photoURL, u.displayName || u.fullname || u.ndid),
            role: u.role,
            eduRole: u.eduRole
          };
        }
      }
    }
  } catch (_) {}

  // 3. Fallback tài khoản đơn lẻ nd_user
  try {
    const raw = localStorage.getItem('nd_user');
    if (raw) {
      const u = JSON.parse(raw);
      if (u && (u.uid || u.ndid)) {
        return {
          uid: u.uid || '',
          ndid: (u.ndid || '').trim(),
          displayName: u.displayName || u.fullname || u.ndid || 'Người dùng',
          photoURL: getUserAvatarUrl(u.photoURL, u.displayName || u.fullname || u.ndid),
          role: u.role,
          eduRole: u.eduRole
        };
      }
    }
  } catch (_) {}
  return null;
};

/**
 * Sinh ID cố định máy chủ cấp:
 * Dãy mã ngẫu nhiên tối thiểu 6 ký tự gồm chữ hoa, chữ thường và chữ số [a-zA-Z0-9] (phân biệt hoa thường).
 * ID này cố định mãi mãi, dùng cho liên kết vĩnh cửu /timetable/:id.
 */
export const generateServerId = (length = 6): string => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  if (typeof window !== 'undefined' && window.crypto && window.crypto.getRandomValues) {
    const bytes = new Uint8Array(length);
    window.crypto.getRandomValues(bytes);
    for (let i = 0; i < length; i++) {
      result += chars[bytes[i] % chars.length];
    }
  } else {
    for (let i = 0; i < length; i++) {
      result += chars[Math.floor(Math.random() * chars.length)];
    }
  }
  return result;
};

// Loại bỏ các trường undefined để Firestore không báo lỗi khi ghi dữ liệu
export const sanitizeForFirestore = (obj: any): any => {
  if (obj === undefined) return null;
  if (obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(sanitizeForFirestore);
  const result: any = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      result[key] = sanitizeForFirestore(value);
    }
  }
  return result;
};

const createEmptyTimetable = (
  id: string,
  title = '',
  user?: CurrentUser | null,
  customId?: string
): TimetableData => {
  const slotTimes: Record<string, { startTime: string; endTime: string }> = {};
  for (let i = 1; i <= 5; i++) {
    slotTimes[`morning-${i}`] = { ...DEFAULT_MORNING_TIMES[i] };
    slotTimes[`afternoon-${i}`] = { ...DEFAULT_AFTERNOON_TIMES[i] };
  }

  const dayData: Record<number, DayColumnData> = {};
  for (let d = 0; d < 7; d++) {
    dayData[d] = { note: '', notes: [], extraClasses: [] };
  }

  const cleanId = id.trim();
  const cleanCustomId = (customId || id).trim();

  return {
    id: cleanId,
    customId: cleanCustomId,
    title: title || `Thời khóa biểu ${cleanCustomId}`,
    school: '',
    gradeClass: '',
    schoolYear: '2026-2027',
    startWeek: 1,
    endWeek: 1,
    startDate: '',
    endDate: '',
    morningSlotsCount: 5,
    afternoonSlotsCount: 0,
    slotTimes,
    breakTimes: [
      { id: 'b1', name: 'Ra chơi sáng', period: 'morning', afterSlot: 2, startTime: '08:50', endTime: '09:05' },
    ],
    grid: {},
    dayData,
    weeks: undefined,
    activeWeek: 1,
    ownerUid: user?.uid || '',
    ownerNdid: user?.ndid || '',
    ownerName: user?.displayName || user?.ndid || 'Ẩn danh',
    ownerPhotoURL: user?.photoURL || '',
    isPublic: false,
    collaborators: [],
    sharedNdids: []
  };
};

// Helper: tính ngày của từng thứ trong tuần dựa trên ngày bắt đầu
const computeDayDate = (startDateStr: string | undefined, dayOffset: number): string => {
  if (!startDateStr) return '';
  const d = new Date(startDateStr);
  if (isNaN(d.getTime())) return '';
  d.setDate(d.getDate() + dayOffset);
  return d.toISOString().split('T')[0];
};

// Helper: Lấy chuỗi ngày hôm nay YYYY-MM-DD theo giờ địa phương
const getTodayStr = (): string => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// Helper: Sắp xếp các tuần theo trình tự thời gian (startDate -> endDate)
const sortWeeksMapChronologically = (
  weeksMap: Record<number, TimetableWeekData> | undefined
): Record<number, TimetableWeekData> => {
  if (!weeksMap || typeof weeksMap !== 'object') return {};
  const entries = Object.entries(weeksMap).filter(([_, w]) => Boolean(w));
  if (entries.length <= 1) return { ...weeksMap };

  const hasDates = entries.some(([_, w]) => Boolean(w.startDate));
  if (!hasDates) {
    return { ...weeksMap };
  }

  // Sắp xếp theo ngày bắt đầu (startDate) -> ngày kết thúc (endDate) -> số tuần cũ
  entries.sort((a, b) => {
    const startA = a[1].startDate || '';
    const startB = b[1].startDate || '';
    if (startA && startB) {
      const cmp = startA.localeCompare(startB);
      if (cmp !== 0) return cmp;
      const endA = a[1].endDate || '';
      const endB = b[1].endDate || '';
      if (endA && endB) {
        const cmpEnd = endA.localeCompare(endB);
        if (cmpEnd !== 0) return cmpEnd;
      }
    }
    if (startA && !startB) return -1;
    if (!startA && startB) return 1;
    return Number(a[0]) - Number(b[0]);
  });

  const sortedMap: Record<number, TimetableWeekData> = {};
  entries.forEach(([_, weekData], idx) => {
    sortedMap[idx + 1] = weekData;
  });
  return sortedMap;
};

/**
 * Chuẩn hóa và bảo toàn dữ liệu thời khóa biểu cũ:
 * - Bảo toàn 100% các ô được người dùng viết tay trực tiếp (grid, dayData).
 * - Phân định rõ Server ID cố định (id) và mã tùy chỉnh (customId).
 * - Nếu TKB cũ chưa có trường `weeks`, tự động dùng `grid` và `dayData` cũ làm Tuần 1.
 * - Tự động sắp xếp các tuần theo đúng trình tự thời gian (startDate -> endDate).
 */
const normalizeTimetableData = (data: any, id: string): TimetableData => {
  const cleanDocId = (id || data?.id || '').trim();
  // Server ID: nếu document đã có ID thì bảo toàn tuyệt đối ID đó, không được tự ý tạo ID mới làm nhân bản tài liệu
  const serverId = cleanDocId || (data?.serverId || '').trim() || generateServerId(6);
  const customId = (data?.customId || data?.code || (data?.id && data.id !== serverId ? data.id : '') || cleanDocId || serverId).trim();
  const base = createEmptyTimetable(serverId, '', null, customId);
  const rawGrid = data?.grid || {};
  const rawDayData = data?.dayData || {};

  let weeks = data?.weeks;
  if (!weeks || typeof weeks !== 'object' || Object.keys(weeks).length === 0) {
    // TKB cũ chưa có cấu trúc tuần -> Chuyển toàn bộ dữ liệu viết tay cũ sang Tuần 1
    weeks = {
      1: {
        grid: { ...rawGrid },
        dayData: { ...rawDayData },
        startDate: data?.startDate || '',
        endDate: data?.endDate || '',
        title: 'Tuần 1',
      },
    };
  } else {
    weeks = { ...weeks };
    if (weeks[1]) {
      // Giữ nguyên dữ liệu của tuần 1, không ghi đè lại các ô người dùng đã xóa
      weeks[1] = {
        ...weeks[1],
        grid: weeks[1].grid || {},
        dayData: weeks[1].dayData || rawDayData,
        startDate: weeks[1].startDate || data?.startDate || '',
        endDate: weeks[1].endDate || data?.endDate || '',
      };
    }
    // Tự động sắp xếp các tuần theo trình tự thời gian
    weeks = sortWeeksMapChronologically(weeks);
  }

  return {
    ...base,
    ...data,
    id: cleanDocId || serverId,
    serverId: serverId,
    customId: customId,
    grid: rawGrid,
    dayData: rawDayData,
    weeks,
  };
};

const getEffectiveRole = (tt: TimetableData | null, user: CurrentUser | null): TimetableRole => {
  if (!tt) return 'none';

  if (!tt.ownerUid && !tt.ownerNdid && user) {
    return 'owner';
  }

  const isOwner = Boolean(
    user && (
      (user.uid && tt.ownerUid && user.uid === tt.ownerUid) ||
      (user.ndid && tt.ownerNdid && user.ndid.toLowerCase() === tt.ownerNdid.toLowerCase())
    )
  );
  if (isOwner) return 'owner';

  if (user && tt.collaborators && Array.isArray(tt.collaborators)) {
    const userNdid = (user.ndid || '').toLowerCase();
    const userUid = user.uid;
    const found = tt.collaborators.find(
      (c) =>
        (c.ndid && c.ndid.toLowerCase() === userNdid) ||
        (userUid && c.uid && c.uid === userUid)
    );
    if (found) {
      return found.role;
    }
  }

  if (tt.isPublic) {
    return 'view';
  }

  return 'none';
};

const formatCommentTime = (ts: any): string => {
  if (!ts) return '';
  try {
    const date = ts.toDate ? ts.toDate() : new Date(ts);
    if (isNaN(date.getTime())) return '';
    return date.toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
    });
  } catch (_) {
    return '';
  }
};

const CACHE_KEY = 'nd_eduspace_timetables_cache';
const getCachedTimetables = (): TimetableData[] => {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => normalizeTimetableData(item, item.id));
      }
    }
  } catch (_) {}
  return [];
};

const saveCachedTimetables = (items: TimetableData[]) => {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(items));
  } catch (_) {}
};

export interface TimetableRouteInfo {
  id: string;
  ndid?: string;
  ownerNdid?: string;
}

/**
 * Phân tích URL hỗ trợ 2 dạng:
 * 1. Link biến động theo người dùng: /timetable/<ndid>/<id>
 * 2. Link vĩnh cửu theo ID máy chủ: /timetable/<id>
 * 3. Tham số truy vấn: ?id=... (&ndid=...)
 */
const parseTimetableUrl = (): TimetableRouteInfo | null => {
  if (typeof window === 'undefined') return null;
  const path = window.location.pathname.replace(/\/+$/, '');

  // 1. Dynamic route: /timetable/:ndid/:id
  const dualMatch = path.match(/\/edu\/timetable\/([^/?#]+)\/([^/?#]+)/i);
  if (dualMatch && dualMatch[1] && dualMatch[2]) {
    const seg1 = decodeURIComponent(dualMatch[1]).trim();
    const seg2 = decodeURIComponent(dualMatch[2]).trim();
    if (seg1 && seg2 && seg2 !== 'index.html') {
      return { id: seg2, ownerNdid: seg1 };
    }
  }

  // 2. Permanent / Canonical route: /timetable/:id
  const singleMatch = path.match(/\/edu\/timetable\/([^/?#]+)/i);
  if (singleMatch && singleMatch[1]) {
    const seg1 = decodeURIComponent(singleMatch[1]).trim();
    if (seg1 && seg1 !== 'index.html') {
      return { id: seg1 };
    }
  }

  // 3. Fallback query param: ?id=... (&ndid=...)
  const params = new URLSearchParams(window.location.search);
  const idParam = params.get('id');
  if (idParam && idParam.trim()) {
    const ndidParam = params.get('ndid') || params.get('u');
    return {
      id: idParam.trim(),
      ownerNdid: ndidParam?.trim() || undefined,
    };
  }

  return null;
};

const resolveActiveIdFromUrl = (): string | null => {
  const parsed = parseTimetableUrl();
  return parsed?.id || null;
};

// Helper: lấy danh sách các tuần có sẵn trong TKB theo đúng trình tự thời gian (startDate -> endDate)
const getAvailableWeeks = (tt: TimetableData | null): number[] => {
  if (!tt) return [1];
  if (tt.weeks && Object.keys(tt.weeks).length > 0) {
    const keys = Object.keys(tt.weeks)
      .map(Number)
      .filter((n) => !isNaN(n) && n > 0);

    // Sắp xếp theo trình tự thời gian
    keys.sort((a, b) => {
      const weekA = tt.weeks?.[a];
      const weekB = tt.weeks?.[b];
      const startA = weekA?.startDate || '';
      const startB = weekB?.startDate || '';
      if (startA && startB) {
        const cmp = startA.localeCompare(startB);
        if (cmp !== 0) return cmp;
        const endA = weekA?.endDate || '';
        const endB = weekB?.endDate || '';
        if (endA && endB) {
          const cmpEnd = endA.localeCompare(endB);
          if (cmpEnd !== 0) return cmpEnd;
        }
      }
      if (startA && !startB) return -1;
      if (!startA && startB) return 1;
      return a - b;
    });

    return keys.length > 0 ? keys : [1];
  }
  return [1];
};

// Helper: định dạng ngày hiển thị (DD/MM/YYYY)
const formatDisplayDate = (dateStr: string | undefined): string => {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateStr;
};

/**
 * Tìm tuần tương ứng với ngày hiện tại (mở tuần có ngày hôm nay)
 */
const getWeekForToday = (tt: TimetableData | null): number => {
  if (!tt) return 1;
  const available = getAvailableWeeks(tt);
  if (available.length === 0) return 1;

  const today = getTodayStr();

  // 1. Tìm tuần chứa ngày hôm nay (today nằm trong khoảng startDate -> endDate)
  for (const w of available) {
    const weekData = tt.weeks?.[w];
    if (weekData?.startDate) {
      const start = weekData.startDate;
      const end = weekData.endDate || computeDayDate(start, 6);
      if (today >= start && today <= end) {
        return w;
      }
    }
  }

  // 2. Nếu hôm nay không nằm trong tuần nào, tìm tuần có ngày gần ngày hôm nay nhất
  const datedWeeks = available.filter((w) => Boolean(tt.weeks?.[w]?.startDate));
  if (datedWeeks.length > 0) {
    let closestWeek = datedWeeks[0];
    let minDiff = Infinity;
    const todayTime = new Date(today).getTime();
    for (const w of datedWeeks) {
      const start = tt.weeks?.[w]?.startDate || '';
      const startTime = new Date(start).getTime();
      const diff = Math.abs(startTime - todayTime);
      if (diff < minDiff) {
        minDiff = diff;
        closestWeek = w;
      }
    }
    return closestWeek;
  }

  // Fallback: nếu không có ngày nào, trả về tuần đầu tiên hoặc tuần 1
  return available[0] || 1;
};

// Helper: lấy tuần mới nhất theo trình tự thời gian
const getLatestWeek = (tt: TimetableData | null): number => {
  const weeks = getAvailableWeeks(tt);
  return weeks[weeks.length - 1] || 1;
};

export const TimetableApp: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(() => getLocalUser());
  const [activeId, setActiveId] = useState<string | null>(() => resolveActiveIdFromUrl());

  const [timetables, setTimetables] = useState<TimetableData[]>(() => getCachedTimetables());
  const [currentTimetable, setCurrentTimetable] = useState<TimetableData | null>(null);

  // Active week number inside current timetable (defaults to latest week)
  const [activeWeek, setActiveWeek] = useState<number>(1);

  // User permissions & Effective role for current timetable
  const currentRole = useMemo<TimetableRole>(
    () => getEffectiveRole(currentTimetable, currentUser),
    [currentTimetable, currentUser]
  );
  const isOwner = currentRole === 'owner';
  const canEdit = currentRole === 'owner' || currentRole === 'edit';
  const canComment =
    currentRole === 'owner' ||
    currentRole === 'edit' ||
    currentRole === 'comment' ||
    Boolean(currentTimetable?.isPublic && currentUser);

  const [loading, setLoading] = useState(true);
  const [isCheckingExist, setIsCheckingExist] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string>('');

  // Drag and drop states
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const [dragOverKey, setDragOverKey] = useState<string | null>(null);

  // Modals & popups
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isMergeModalOpen, setIsMergeModalOpen] = useState(false);
  const [isAIModalOpen, setIsAIModalOpen] = useState(false);
  const [isAIFormatModalOpen, setIsAIFormatModalOpen] = useState(false);
  const [isConfigExpanded, setIsConfigExpanded] = useState(false);
  const [isChangeIdModalOpen, setIsChangeIdModalOpen] = useState(false);
  const [newTimetableIdInput, setNewTimetableIdInput] = useState('');
  const [isChangingId, setIsChangingId] = useState(false);
  const [changeIdError, setChangeIdError] = useState<string | null>(null);

  // Presets & Quick picker
  const [presets, setPresets] = useState<UserTimetablePresets>(() =>
    getPresets(currentUser?.uid || currentUser?.ndid)
  );
  const [isPresetManagerOpen, setIsPresetManagerOpen] = useState(false);
  const [quickPickerSlotKey, setQuickPickerSlotKey] = useState<string | null>(null);
  const [renameWeekModal, setRenameWeekModal] = useState<{
    isOpen: boolean;
    week: number;
    title: string;
  } | null>(null);

  // Break time form inputs
  const [newBreakName, setNewBreakName] = useState('');
  const [newBreakPeriod, setNewBreakPeriod] = useState<'morning' | 'afternoon'>('morning');
  const [newBreakAfterSlot, setNewBreakAfterSlot] = useState<number>(2);

  // Share form states
  const [collabNdidInput, setCollabNdidInput] = useState('');
  const [collabRoleInput, setCollabRoleInput] = useState<'view' | 'comment' | 'edit'>('view');
  const [collabError, setCollabError] = useState('');
  const [isAddingCollab, setIsAddingCollab] = useState(false);

  // Share links & Transfer ownership state
  const [copiedLinkType, setCopiedLinkType] = useState<'dynamic' | 'permanent' | null>(null);
  const [transferNdidInput, setTransferNdidInput] = useState('');

  // Column width & resizing states (Slot column + 7 day columns, infinite horizontal stretch)
  // Initialized from Firestore colWidths (authoritative) then localStorage (device fallback)
  const [slotColWidth, setSlotColWidth] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('nd_timetable_slot_col_width');
      if (saved) return Math.max(55, parseInt(saved, 10));
    } catch (_) {}
    return 76;
  });

  const [dayColWidths, setDayColWidths] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem('nd_timetable_day_col_widths');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length === 7) {
          return parsed.map((w: any) => Math.max(100, Number(w) || 160));
        }
      }
    } catch (_) {}
    return [160, 160, 160, 160, 160, 160, 160];
  });

  // Track whether colWidths have been applied from Firestore yet (to avoid overwriting)
  const colWidthsAppliedFromDb = React.useRef(false);

  // [UI] Trạng thái mở/đóng popup chỉnh px và giá trị đang nhập
  const [isColSizePopupOpen, setIsColSizePopupOpen] = useState(false);
  const [colSizeInput, setColSizeInput] = useState('160');

  // Save colWidths to localStorage (always) + debounce save to Firestore
  const colWidthsSyncTimerRef = React.useRef<any>(null);

  const persistColWidths = (newSlotW: number, newDayWs: number[]) => {
    // 1. localStorage – tức thì
    try {
      localStorage.setItem('nd_timetable_slot_col_width', newSlotW.toString());
      localStorage.setItem('nd_timetable_day_col_widths', JSON.stringify(newDayWs));
    } catch (_) {}

    // 2. Firestore – debounce 800ms, chỉ lưu khi có quyền edit hoặc là chủ
    if (colWidthsSyncTimerRef.current) clearTimeout(colWidthsSyncTimerRef.current);
    colWidthsSyncTimerRef.current = setTimeout(async () => {
      // Re-read currentTimetable at flush time to always have the latest
      const timetable = (window as any).__currentTimetableRef as typeof currentTimetable;
      if (!timetable?.id) return;
      try {
        const db: any = await getFirestoreDb();
        if (!db) return;
        const { doc, updateDoc } = await import(
          'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
        );
        await updateDoc(doc(db, 'timetables', timetable.id), {
          'colWidths.slot': newSlotW,
          'colWidths.days': newDayWs,
        });
      } catch (_) {
        // Silent – non-critical
      }
    }, 800);
  };

  // Keep a window ref so the async timer callback can always read current timetable
  React.useEffect(() => {
    (window as any).__currentTimetableRef = currentTimetable;
  }, [currentTimetable]);

  // Sync colWidths from Firestore when timetable first loads (only once per document)
  React.useEffect(() => {
    if (!currentTimetable) return;
    if (colWidthsAppliedFromDb.current) return;
    const cw = (currentTimetable as any).colWidths;
    if (cw && typeof cw.slot === 'number' && Array.isArray(cw.days) && cw.days.length === 7) {
      const newSlot = Math.max(55, cw.slot);
      const newDays = (cw.days as number[]).map((w: number) => Math.max(100, w));
      setSlotColWidth(newSlot);
      setDayColWidths(newDays);
      colWidthsAppliedFromDb.current = true;
    }
  }, [currentTimetable?.id]);

  // Reset applied flag when navigating to a different timetable
  React.useEffect(() => {
    colWidthsAppliedFromDb.current = false;
  }, [activeId]);

  const handleSaveColWidths = (newSlotW: number, newDayWs: number[]) => {
    persistColWidths(newSlotW, newDayWs);
  };

  const handleStartResize = (colIdx: number, e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const startX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const isSlot = colIdx === -1;
    const startWidth = isSlot ? slotColWidth : dayColWidths[colIdx];

    let latestSlotW = slotColWidth;
    let latestDayWs = [...dayColWidths];

    const onMove = (moveEv: MouseEvent | TouchEvent) => {
      const clientX = 'touches' in moveEv ? moveEv.touches[0].clientX : moveEv.clientX;
      const delta = clientX - startX;
      const minW = isSlot ? 55 : 100;
      // Infinite horizontal stretching ("kéo dãn các cột ra vô hạn")
      const newW = Math.max(minW, Math.round(startWidth + delta));

      if (isSlot) {
        latestSlotW = newW;
        setSlotColWidth(newW);
      } else {
        const next = [...latestDayWs];
        next[colIdx] = newW;
        latestDayWs = next;
        setDayColWidths(next);
      }
    };

    const onEnd = () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onEnd);
      document.removeEventListener('touchmove', onMove);
      document.removeEventListener('touchend', onEnd);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      handleSaveColWidths(latestSlotW, latestDayWs);
    };

    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onEnd);
    document.addEventListener('touchmove', onMove);
    document.addEventListener('touchend', onEnd);
  };

  const handleResetColWidth = (colIdx: number) => {
    if (colIdx === -1) {
      setSlotColWidth(76);
      handleSaveColWidths(76, dayColWidths);
    } else {
      const next = [...dayColWidths];
      next[colIdx] = 160;
      setDayColWidths(next);
      handleSaveColWidths(slotColWidth, next);
    }
  };

  const handleResetAllColWidths = () => {
    setSlotColWidth(76);
    const defaultDays = [160, 160, 160, 160, 160, 160, 160];
    setDayColWidths(defaultDays);
    handleSaveColWidths(76, defaultDays);
  };

  // Áp dụng giá trị px đều cho 7 cột Thứ
  const handleApplyEvenColSize = () => {
    const px = Math.max(100, Math.min(2000, parseInt(colSizeInput, 10) || 160));
    const next = [px, px, px, px, px, px, px];
    setDayColWidths(next);
    handleSaveColWidths(slotColWidth, next);
    setIsColSizePopupOpen(false);
  };
  const [isTransferring, setIsTransferring] = useState(false);
  const [transferError, setTransferError] = useState('');
  const [transferSuccess, setTransferSuccess] = useState('');

  // Comments state
  const [comments, setComments] = useState<TimetableComment[]>([]);
  const [newCommentText, setNewCommentText] = useState('');
  const [isPostingComment, setIsPostingComment] = useState(false);

  // List view states
  const [activeTab, setActiveTab] = useState<'public' | 'mine' | 'shared'>('public');
  const [newCustomId, setNewCustomId] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newIsPublic, setNewIsPublic] = useState(false);
  const [createError, setCreateError] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  // Realtime Presence states
  const sessionId = useRef(`sess_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`).current;
  const [onlineUsers, setOnlineUsers] = useState<PresenceUser[]>([]);

  // Debounce refs for Firestore sync
  const debounceSyncTimerRef = useRef<any>(null);

  // Color Picker for slot subject
  const [colorPickerSubject, setColorPickerSubject] = useState<{ id?: string; name: string; color?: string } | null>(null);

  const handleOpenSubjectColorPicker = (subName: string) => {
    const clean = subName.trim();
    if (!clean) return;
    const existing = presets.subjects.find((s) => s.name.toLowerCase() === clean.toLowerCase());
    if (existing) {
      setColorPickerSubject(existing);
    } else {
      const userKey = currentUser?.uid || currentUser?.ndid;
      const { subject, presets: updated } = ensureSubject(userKey, clean);
      setPresets(updated);
      savePresets(userKey, updated);
      setColorPickerSubject(subject);
    }
  };

  // Keep presets synced when user changes (Đồng bộ cả localStorage và Firestore Database)
  useEffect(() => {
    const userKey = currentUser?.uid || currentUser?.ndid;
    // 1. Phản hồi tức thì từ localStorage
    setPresets(getPresets(userKey));

    // 2. Tải và đồng bộ từ Firestore Database
    if (userKey) {
      fetchPresetsFromDb(userKey).then((dbPresets) => {
        if (dbPresets && (dbPresets.subjects.length > 0 || dbPresets.teachers.length > 0)) {
          setPresets(dbPresets);
          try {
            localStorage.setItem(getUserPresetKey(userKey), JSON.stringify(dbPresets));
          } catch (_) {}
        } else {
          // Chưa có presets trên Firestore -> đẩy presets hiện tại lên Firestore
          const local = getPresets(userKey);
          syncPresetsToDb(userKey, local);
        }
      });
    }
  }, [currentUser]);

  // Handle URL navigation
  const navigateTo = (id: string | null, ownerNdid?: string | null, customId?: string | null) => {
    if (id) {
      const codeForDynamicUrl = (customId || id).trim();
      if (ownerNdid && ownerNdid.trim()) {
        window.history.pushState(
          null,
          '',
          `/timetable/${encodeURIComponent(ownerNdid.trim())}/${encodeURIComponent(codeForDynamicUrl)}`
        );
      } else {
        window.history.pushState(
          null,
          '',
          `/timetable/${encodeURIComponent(id)}`
        );
      }
      setActiveId(id);
    } else {
      window.history.pushState(null, '', '/timetable');
      setActiveId(null);
      setCurrentTimetable(null);
      setNotFound(false);
    }
  };

  useEffect(() => {
    const handlePopState = () => {
      setActiveId(resolveActiveIdFromUrl());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Update current user from global auth events
  useEffect(() => {
    const handleAuthChange = () => {
      setCurrentUser(getLocalUser());
    };
    window.addEventListener('nd-account-changed', handleAuthChange);
    window.addEventListener('storage', handleAuthChange);
    return () => {
      window.removeEventListener('nd-account-changed', handleAuthChange);
      window.removeEventListener('storage', handleAuthChange);
    };
  }, []);

  // Helper to get Firestore DB
  const getFirestoreDb = async () => {
    let db = (window as any).firebaseFirestore;
    if (db) return db;
    return new Promise((resolve) => {
      const handler = () => resolve((window as any).firebaseFirestore || null);
      window.addEventListener('firebase-ready', handler, { once: true });
      setTimeout(() => resolve((window as any).firebaseFirestore || null), 2000);
    });
  };

  // Helper to write to Firestore
  const syncDocToFirestore = async (item: TimetableData, overwrite: boolean = false): Promise<boolean> => {
    try {
      const db: any = await getFirestoreDb();
      if (!db) return false;
      const { doc, setDoc, serverTimestamp } = await import(
        'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
      );
      const cleanData = sanitizeForFirestore(item);
      const payload = {
        ...cleanData,
        updatedAt: serverTimestamp(),
      };
      if (overwrite) {
        await setDoc(doc(db, 'timetables', item.id), payload);
      } else {
        await setDoc(doc(db, 'timetables', item.id), payload, { merge: true });
      }
      return true;
    } catch (err) {
      console.warn('Lỗi đồng bộ Firestore:', err);
      return false;
    }
  };

  // Helper to delete from Firestore
  const deleteDocFromFirestore = async (id: string) => {
    try {
      const db: any = await getFirestoreDb();
      if (!db) return;
      const { doc, deleteDoc } = await import(
        'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
      );
      await deleteDoc(doc(db, 'timetables', id));
    } catch (err) {
      console.warn('Lỗi xóa Firestore:', err);
    }
  };

  // Firebase Realtime Connection for Timetables List
  useEffect(() => {
    let unsubscribeList: (() => void) | null = null;

    const setupFirebase = async () => {
      const db: any = await getFirestoreDb();
      if (!db) return;

      try {
        const { collection, onSnapshot } = await import(
          'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
        );

        const colRef = collection(db, 'timetables');
        unsubscribeList = onSnapshot(
          colRef,
          (snapshot: any) => {
            const remoteItems: TimetableData[] = [];
            snapshot.forEach((d: any) => {
              remoteItems.push(normalizeTimetableData(d.data(), d.id));
            });

            // Danh sách tài liệu chuẩn xác từ cơ sở dữ liệu
            setTimetables(remoteItems);
            saveCachedTimetables(remoteItems);
            setLoading(false);
          },
          (err: any) => {
            console.warn('Firestore list listener warning:', err);
            setLoading(false);
          }
        );
      } catch (err) {
        console.warn('Failed to attach Firestore list listener:', err);
        setLoading(false);
      }
    };

    setupFirebase();

    return () => {
      if (unsubscribeList) unsubscribeList();
    };
  }, []);

  // Firebase Realtime Connection for Single Active Timetable
  useEffect(() => {
    if (!activeId) {
      setCurrentTimetable(null);
      setNotFound(false);
      setIsCheckingExist(false);
      return;
    }

    setIsCheckingExist(true);
    setNotFound(false);

    // Initial check from local memory (hỗ trợ cả id cố định máy chủ và customId người dùng)
    const existingMem = getCachedTimetables().find((t) => t.id === activeId || t.customId === activeId);
    if (existingMem) {
      setCurrentTimetable(existingMem);
      // Tự động mở tuần chứa ngày hôm nay
      const initialW = getWeekForToday(existingMem);
      setActiveWeek(initialW);
      setIsCheckingExist(false);
    }

    let unsubscribeDoc: (() => void) | null = null;

    const verifyAndListenDoc = async () => {
      const db: any = await getFirestoreDb();
      if (!db) {
        const inLocal = getCachedTimetables().some((t) => t.id === activeId || t.customId === activeId);
        setIsCheckingExist(false);
        if (!inLocal) {
          setNotFound(true);
        }
        return;
      }

      try {
        const { doc, getDoc, collection, query, where, getDocs, onSnapshot } = await import(
          'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
        );

        // 1. Kiểm tra trực tiếp theo Server ID cố định (hoặc ID doc cũ)
        let resolvedDocId = activeId;
        const directSnap = await getDoc(doc(db, 'timetables', activeId));
        if (directSnap.exists()) {
          resolvedDocId = directSnap.id;
        } else {
          // 2. Nếu không tìm thấy bằng Server ID, tìm kiếm theo customId (Mã thời khóa biểu tùy chỉnh)
          const routeInfo = parseTimetableUrl();
          let foundDoc: any = null;

          if (routeInfo?.ownerNdid) {
            try {
              const qOwner = query(
                collection(db, 'timetables'),
                where('customId', '==', activeId),
                where('ownerNdid', '==', routeInfo.ownerNdid)
              );
              const ownerSnap = await getDocs(qOwner);
              if (!ownerSnap.empty) {
                foundDoc = ownerSnap.docs[0];
              }
            } catch (errQ) {
              console.warn('Query timetable by owner error:', errQ);
            }
          }

          if (!foundDoc) {
            try {
              const qGeneral = query(
                collection(db, 'timetables'),
                where('customId', '==', activeId)
              );
              const genSnap = await getDocs(qGeneral);
              if (!genSnap.empty) {
                foundDoc = genSnap.docs[0];
              }
            } catch (errG) {
              console.warn('Query timetable by customId error:', errG);
            }
          }

          if (foundDoc) {
            resolvedDocId = foundDoc.id;
          }
        }

        const docRef = doc(db, 'timetables', resolvedDocId);
        unsubscribeDoc = onSnapshot(
          docRef,
          (docSnap: any) => {
            setIsCheckingExist(false);

            // Bỏ qua local write echo (pending writes) để tránh nhảy chữ / xung đột phím
            if (docSnap.metadata?.hasPendingWrites) {
              return;
            }

            if (docSnap.exists()) {
              const loaded: TimetableData = normalizeTimetableData(docSnap.data(), docSnap.id);

              // Tự động gán quyền nếu TKB chưa có chủ và người dùng đang đăng nhập
              if (!loaded.ownerUid && !loaded.ownerNdid && currentUser) {
                loaded.ownerUid = currentUser.uid;
                loaded.ownerNdid = currentUser.ndid;
                loaded.ownerName = currentUser.displayName;
                loaded.ownerPhotoURL = currentUser.photoURL;
                syncDocToFirestore(loaded);
              }

              setCurrentTimetable((prev) => {
                // Nếu đang có timer debounce lưu thì không ghi đè dữ liệu đang gõ
                if (debounceSyncTimerRef.current) return prev;
                return loaded;
              });

              // Tự động mở tuần có ngày hôm nay khi nạp TKB
              const todayW = getWeekForToday(loaded);
              setActiveWeek((curr) => {
                const available = getAvailableWeeks(loaded);
                return available.includes(curr) && curr !== 1 ? curr : todayW;
              });

              setNotFound(false);

              setTimetables((prev) => {
                const updated = [loaded, ...prev.filter((t) => t.id !== loaded.id)];
                saveCachedTimetables(updated);
                return updated;
              });
            } else {
              const inMem = getCachedTimetables().find((t) => t.id === activeId || t.customId === activeId);
              if (inMem) {
                setCurrentTimetable(inMem);
                setActiveWeek(getWeekForToday(inMem));
                setNotFound(false);
              } else {
                setCurrentTimetable(null);
                setNotFound(true);
              }
            }
          },
          (err: any) => {
            console.warn('Error verifying timetable:', err);
            setIsCheckingExist(false);
            const inMem = getCachedTimetables().find((t) => t.id === activeId || t.customId === activeId);
            if (!inMem) {
              setNotFound(true);
            }
          }
        );
      } catch (err) {
        console.warn('Failed to listen to timetable doc:', err);
        setIsCheckingExist(false);
      }
    };

    verifyAndListenDoc();

    return () => {
      if (unsubscribeDoc) unsubscribeDoc();
    };
  }, [activeId]);

  // Comments Realtime Listener
  useEffect(() => {
    const targetDocId = currentTimetable?.id || activeId;
    if (!targetDocId) {
      setComments([]);
      return;
    }

    let unsubscribeComments: (() => void) | null = null;

    const setupComments = async () => {
      const db: any = await getFirestoreDb();
      if (!db) return;

      try {
        const { collection, onSnapshot, query, orderBy } = await import(
          'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
        );

        const commentsColRef = collection(db, 'timetables', targetDocId, 'comments');
        const q = query(commentsColRef, orderBy('createdAt', 'asc'));

        unsubscribeComments = onSnapshot(
          q,
          (snapshot: any) => {
            const list: TimetableComment[] = [];
            snapshot.forEach((d: any) => {
              list.push({
                id: d.id,
                ...d.data(),
              });
            });
            setComments(list);
          },
          (err: any) => {
            console.warn('Comments listener warning:', err);
          }
        );
      } catch (err) {
        console.warn('Failed to attach comments listener:', err);
      }
    };

    setupComments();

    return () => {
      if (unsubscribeComments) unsubscribeComments();
    };
  }, [activeId, currentTimetable?.id]);

  // Presence & Collaborative Session Heartbeat
  useEffect(() => {
    const targetDocId = currentTimetable?.id || activeId;
    if (!targetDocId) return;

    let heartbeatTimer: any = null;
    let unsubscribePresence: (() => void) | null = null;

    const setupPresence = async () => {
      const db: any = await getFirestoreDb();
      if (!db) return;

      try {
        const { collection, doc, setDoc, deleteDoc, onSnapshot } = await import(
          'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
        );

        const presenceColRef = collection(db, 'timetables', targetDocId, 'presence');
        const myPresenceDocRef = doc(presenceColRef, sessionId);

        const updateHeartbeat = async () => {
          const u = currentUser;
          const role = getEffectiveRole(currentTimetable, u);
          await setDoc(
            myPresenceDocRef,
            {
              sessionId,
              uid: u?.uid || '',
              ndid: u?.ndid || 'guest',
              name: u?.displayName || u?.ndid || 'Khách xem',
              photoURL: u?.photoURL || '',
              role,
              lastActive: Date.now(),
            },
            { merge: true }
          );
        };

        await updateHeartbeat();
        heartbeatTimer = setInterval(updateHeartbeat, 15000);

        unsubscribePresence = onSnapshot(presenceColRef, (snap: any) => {
          const now = Date.now();
          const activeList: PresenceUser[] = [];
          snap.forEach((d: any) => {
            const data = d.data() as PresenceUser;
            if (now - (data.lastActive || 0) < 40000) {
              activeList.push(data);
            }
          });
          setOnlineUsers(activeList);
        });

        const handleLeave = () => {
          try {
            deleteDoc(myPresenceDocRef);
          } catch (_) {}
        };
        window.addEventListener('beforeunload', handleLeave);

        return () => {
          window.removeEventListener('beforeunload', handleLeave);
          handleLeave();
        };
      } catch (err) {
        console.warn('Presence setup error:', err);
      }
    };

    setupPresence();

    return () => {
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      if (unsubscribePresence) unsubscribePresence();
    };
  }, [activeId, currentTimetable?.id, currentUser, sessionId]);

  // Collaborative Realtime Auto-sync Trigger
  const triggerAutoSync = (updated: TimetableData) => {
    const role = getEffectiveRole(updated, currentUser);
    if (role !== 'owner' && role !== 'edit') return;

    // Lưu ngay lập tức vào bộ nhớ cục bộ
    setTimetables((prev) => {
      const filtered = prev.filter((t) => t.id !== updated.id);
      const merged = [updated, ...filtered];
      saveCachedTimetables(merged);
      return merged;
    });

    if (debounceSyncTimerRef.current) {
      clearTimeout(debounceSyncTimerRef.current);
    }
    setSyncStatus('Đang lưu...');
    debounceSyncTimerRef.current = setTimeout(async () => {
      const ok = await syncDocToFirestore(updated);
      if (ok) {
        setSyncStatus('Đã đồng bộ');
        setTimeout(() => setSyncStatus(''), 2500);
      } else {
        setSyncStatus('Lỗi đồng bộ');
      }
      debounceSyncTimerRef.current = null;
    }, 700);
  };

  // Action: Tạo thời khóa biểu
  const handleCreateTimetable = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    const userCode = newCustomId.trim();

    if (!userCode) {
      setCreateError('Vui lòng nhập mã TKB');
      return;
    }

    if (!currentUser || !currentUser.uid) {
      alert('Vui lòng đăng nhập tài khoản để tạo thời khóa biểu!');
      window.location.href = '/auth/login/';
      return;
    }

    if (!/^[a-zA-Z0-9_-]+$/.test(userCode)) {
      setCreateError('Mã TKB chỉ được chứa chữ cái, số, dấu gạch ngang (-) và gạch dưới (_)');
      return;
    }

    const existsLocally = timetables.some(
      (t) => (t.customId || t.id).toLowerCase() === userCode.toLowerCase()
    );
    if (existsLocally) {
      setCreateError(`Mã thời khóa biểu "${userCode}" đã tồn tại! Vui lòng chọn mã khác.`);
      return;
    }

    // ID cố định máy chủ cấp: dãy mã ngẫu nhiên tối thiểu 6 ký tự gồm chữ hoa, chữ thường và chữ số [a-zA-Z0-9]
    const serverId = generateServerId(6);

    setIsCreating(true);
    try {
      const db: any = await getFirestoreDb();
      if (db) {
        const { collection, query, where, getDocs, doc, getDoc } = await import(
          'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
        );
        const q = query(collection(db, 'timetables'), where('customId', '==', userCode));
        const checkSnap = await getDocs(q);
        if (!checkSnap.empty) {
          setCreateError(`Mã thời khóa biểu "${userCode}" đã được sử dụng! Vui lòng chọn mã khác.`);
          setIsCreating(false);
          return;
        }

        const docCheck = await getDoc(doc(db, 'timetables', serverId));
        if (docCheck.exists()) {
          setCreateError('Hệ thống đang bận, vui lòng bấm tạo lại.');
          setIsCreating(false);
          return;
        }
      }

      const newTkb = createEmptyTimetable(serverId, newTitle.trim(), currentUser, userCode);
      newTkb.isPublic = newIsPublic;

      setTimetables((prev) => {
        const filtered = prev.filter((t) => t.id !== serverId);
        const updated = [newTkb, ...filtered];
        saveCachedTimetables(updated);
        return updated;
      });

      await syncDocToFirestore(newTkb, true);
      setNewCustomId('');
      setNewTitle('');
      setIsCreating(false);
      navigateTo(serverId, currentUser?.ndid, userCode);
    } catch (err) {
      console.error('Lỗi khi tạo TKB:', err);
      setCreateError('Có lỗi xảy ra khi tạo thời khóa biểu. Vui lòng thử lại.');
      setIsCreating(false);
    }
  };

  // Action: Xóa TKB
  const handleDeleteTimetable = async (id: string) => {
    const target = timetables.find((t) => t.id === id);
    if (!target) return;
    const role = getEffectiveRole(target, currentUser);
    if (role !== 'owner') {
      alert('Chỉ chủ sở hữu mới có quyền xóa thời khóa biểu này.');
      return;
    }
    if (!window.confirm(`Bạn có chắc chắn muốn xóa thời khóa biểu "${id}"? Hành động này không thể hoàn tác.`)) {
      return;
    }

    setTimetables((prev) => {
      const updated = prev.filter((t) => t.id !== id);
      saveCachedTimetables(updated);
      return updated;
    });

    await deleteDocFromFirestore(id);
    if (activeId === id) {
      navigateTo(null);
    }
  };

  // Action: Lưu thay đổi thủ công
  const handleSaveDetail = async () => {
    if (!currentTimetable) return;
    const role = getEffectiveRole(currentTimetable, currentUser);
    if (role !== 'owner' && role !== 'edit') {
      alert('Bạn chỉ có quyền xem hoặc nhận xét, không thể lưu thay đổi.');
      return;
    }

    setSyncStatus('Đang lưu...');
    setTimetables((prev) => {
      const updated = prev.map((t) => (t.id === currentTimetable.id ? currentTimetable : t));
      if (!updated.some((t) => t.id === currentTimetable.id)) {
        updated.unshift(currentTimetable);
      }
      saveCachedTimetables(updated);
      return updated;
    });

    const ok = await syncDocToFirestore(currentTimetable);
    if (ok) {
      setSyncStatus('Đã lưu thành công');
      setTimeout(() => setSyncStatus(''), 2500);
    } else {
      setSyncStatus('Lỗi lưu Firebase');
    }
  };

  // Tra cứu màu của môn học dựa trên thư viện người dùng
  const subjectColorMap = useMemo(() => {
    const map = new Map<string, string>();
    presets.subjects.forEach((s) => {
      if (s.name && s.color) {
        map.set(s.name.trim().toLowerCase(), s.color);
      }
    });
    return map;
  }, [presets.subjects]);

  // Thay đổi thứ tự tuần (kéo thả hoặc bấm nút di chuyển)
  const handleMoveWeek = (fromWeekNum: number, toWeekNum: number) => {
    if (!currentTimetable || !canEdit || fromWeekNum === toWeekNum) return;
    const weeks = getAvailableWeeks(currentTimetable);
    if (!weeks.includes(fromWeekNum) || !weeks.includes(toWeekNum)) return;

    const reordered = [...weeks];
    const fromIdx = reordered.indexOf(fromWeekNum);
    const toIdx = reordered.indexOf(toWeekNum);
    if (fromIdx === -1 || toIdx === -1) return;

    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);

    const oldWeeksMap = currentTimetable.weeks || {};
    const newWeeksMap: Record<number, TimetableWeekData> = {};
    let newActiveWeek = activeWeek;

    reordered.forEach((oldWNum, newIdx) => {
      const newWNum = newIdx + 1;
      newWeeksMap[newWNum] = oldWeeksMap[oldWNum] || { grid: {}, dayData: {} };
      if (oldWNum === activeWeek) {
        newActiveWeek = newWNum;
      }
    });

    const updated: TimetableData = {
      ...currentTimetable,
      weeks: newWeeksMap,
      activeWeek: newActiveWeek,
    };

    setActiveWeek(newActiveWeek);
    setCurrentTimetable(updated);
    triggerAutoSync(updated);
  };

  // Áp dụng kết quả AI Định dạng
  const handleApplyAIFormat = (
    formattedTimetable: TimetableData,
    updatedPresets: UserTimetablePresets,
    summaryText: string
  ) => {
    setCurrentTimetable(formattedTimetable);
    setPresets(updatedPresets);
    savePresets(currentUser?.uid || currentUser?.ndid, updatedPresets);
    triggerAutoSync(formattedTimetable);
    setSyncStatus(summaryText);
    setTimeout(() => setSyncStatus(''), 4000);
  };

  // Lấy dữ liệu của tuần đang chọn (Bảo toàn 100% các ô viết tay từ các thời khóa biểu cũ)
  const currentWeekData = useMemo(() => {
    if (!currentTimetable) {
      return { grid: {}, dayData: {} };
    }
    const week = currentTimetable.weeks?.[activeWeek];
    const fallbackGrid = currentTimetable.grid || {};
    const fallbackDayData = currentTimetable.dayData || {};

    if (week) {
      return {
        ...week,
        grid: week.grid || {},
        dayData: week.dayData || fallbackDayData,
      };
    }

    return {
      grid: fallbackGrid,
      dayData: fallbackDayData,
      startDate: currentTimetable.startDate || '',
      endDate: currentTimetable.endDate || '',
    };
  }, [currentTimetable, activeWeek]);

  // MULTI-WEEK ACTIONS
  // Thêm tuần mới vào cùng thời khóa biểu
  const handleAddWeek = () => {
    if (!currentTimetable) return;
    const weeksList = getAvailableWeeks(currentTimetable);
    const nextWeekNum = Math.max(...weeksList) + 1;

    const emptyDayData: Record<number, DayColumnData> = {};
    for (let d = 0; d < 7; d++) {
      emptyDayData[d] = { note: '', notes: [], extraClasses: [] };
    }

    const updatedWeeks: Record<number, TimetableWeekData> = {
      ...(currentTimetable.weeks || {
        1: { grid: currentTimetable.grid || {}, dayData: currentTimetable.dayData || {} },
      }),
      [nextWeekNum]: {
        grid: {},
        dayData: emptyDayData,
        title: `Tuần ${nextWeekNum}`,
      },
    };

    const updated: TimetableData = {
      ...currentTimetable,
      weeks: updatedWeeks,
      activeWeek: nextWeekNum,
    };

    setActiveWeek(nextWeekNum);
    setCurrentTimetable(updated);
    triggerAutoSync(updated);
  };

  // Nhân bản tuần hiện tại sang tuần tiếp theo trong cùng thời khóa biểu
  const handleCloneCurrentWeek = () => {
    if (!currentTimetable) return;
    const weeksList = getAvailableWeeks(currentTimetable);
    const nextWeekNum = Math.max(...weeksList) + 1;

    const clonedGrid = JSON.parse(JSON.stringify(currentWeekData.grid || {}));
    const clonedDayData = JSON.parse(JSON.stringify(currentWeekData.dayData || {}));

    const updatedWeeks: Record<number, TimetableWeekData> = {
      ...(currentTimetable.weeks || {
        1: { grid: currentTimetable.grid || {}, dayData: currentTimetable.dayData || {} },
      }),
      [nextWeekNum]: {
        grid: clonedGrid,
        dayData: clonedDayData,
        title: currentWeekData.title ? `${currentWeekData.title} (Bản sao)` : `Tuần ${nextWeekNum}`,
      },
    };

    const updated: TimetableData = {
      ...currentTimetable,
      weeks: updatedWeeks,
      activeWeek: nextWeekNum,
    };

    setActiveWeek(nextWeekNum);
    setCurrentTimetable(updated);
    triggerAutoSync(updated);
  };

  // Xóa tuần
  const handleDeleteWeek = async (weekNum: number) => {
    if (!currentTimetable || !currentTimetable.weeks) return;
    const weeksList = getAvailableWeeks(currentTimetable);
    if (weeksList.length <= 1) {
      alert('Không thể xóa tuần duy nhất của thời khóa biểu.');
      return;
    }
    if (!window.confirm(`Bạn có chắc chắn muốn xóa dữ liệu Tuần ${weekNum}?`)) {
      return;
    }

    if (debounceSyncTimerRef.current) {
      clearTimeout(debounceSyncTimerRef.current);
      debounceSyncTimerRef.current = null;
    }

    const nextWeeks = { ...currentTimetable.weeks };
    delete nextWeeks[weekNum];

    const remaining = Object.keys(nextWeeks).map(Number).sort((a, b) => a - b);
    const nextActive = remaining.includes(activeWeek) && activeWeek !== weekNum
      ? activeWeek
      : Math.max(...remaining);

    const updated: TimetableData = {
      ...currentTimetable,
      weeks: nextWeeks,
      activeWeek: nextActive,
    };

    setActiveWeek(nextActive);
    setCurrentTimetable(updated);

    // Cập nhật local cache ngay lập tức
    setTimetables((prev) => {
      const filtered = prev.filter((t) => t.id !== updated.id);
      const merged = [updated, ...filtered];
      saveCachedTimetables(merged);
      return merged;
    });

    // Xóa trường weeks[weekNum] trên Firestore
    try {
      const db: any = await getFirestoreDb();
      if (db) {
        const { doc, updateDoc, deleteField, setDoc, serverTimestamp } = await import(
          'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
        );
        const targetDocId = currentTimetable.id;
        try {
          await updateDoc(doc(db, 'timetables', targetDocId), {
            [`weeks.${weekNum}`]: deleteField(),
            activeWeek: nextActive,
            updatedAt: serverTimestamp(),
          });
        } catch (_) {
          // Ghi đè toàn bộ document không dùng merge
          const payload = {
            ...sanitizeForFirestore(updated),
            updatedAt: serverTimestamp(),
          };
          await setDoc(doc(db, 'timetables', targetDocId), payload);
        }
      }
    } catch (err) {
      console.warn('Lỗi khi xóa tuần trên Firestore:', err);
      await syncDocToFirestore(updated, true);
    }
  };

  // Cập nhật ngày bắt đầu tuần (tự động tính ngày kết thúc, ngày 7 thứ và sắp xếp lại theo trình tự thời gian)
  const handleWeekStartDateChange = (val: string) => {
    if (!currentTimetable) return;
    const computedEnd = val ? computeDayDate(val, 6) : (currentWeekData.endDate || '');

    const newDayData = { ...(currentWeekData.dayData || {}) };
    if (val) {
      for (let i = 0; i < 7; i++) {
        newDayData[i] = {
          ...(newDayData[i] || { note: '', extraClasses: [] }),
          date: computeDayDate(val, i),
        };
      }
    }

    const updatedWeeks = {
      ...(currentTimetable.weeks || {}),
      [activeWeek]: {
        ...(currentTimetable.weeks?.[activeWeek] || {}),
        startDate: val,
        endDate: computedEnd,
        dayData: newDayData,
      },
    };

    // Tự động sắp xếp lại các tuần theo đúng trình tự thời gian
    const sortedWeeks = sortWeeksMapChronologically(updatedWeeks);

    // Xác định tuần đang chỉnh sửa chuyển sang vị trí nào
    let targetActive = activeWeek;
    for (const [newNumStr, wData] of Object.entries(sortedWeeks)) {
      if (wData.startDate === val && wData.endDate === computedEnd) {
        targetActive = Number(newNumStr);
        break;
      }
    }

    const updated: TimetableData = {
      ...currentTimetable,
      startDate: targetActive === 1 ? val : (currentTimetable.startDate || val),
      endDate: targetActive === 1 ? computedEnd : (currentTimetable.endDate || computedEnd),
      weeks: sortedWeeks,
      activeWeek: targetActive,
    };

    setActiveWeek(targetActive);
    setCurrentTimetable(updated);
    triggerAutoSync(updated);
  };

  // Cập nhật ngày kết thúc tuần
  const handleWeekEndDateChange = (val: string) => {
    if (!currentTimetable) return;
    const updatedWeeks = {
      ...(currentTimetable.weeks || {}),
      [activeWeek]: {
        ...(currentTimetable.weeks?.[activeWeek] || {}),
        endDate: val,
      },
    };

    const updated: TimetableData = {
      ...currentTimetable,
      endDate: activeWeek === 1 ? val : (currentTimetable.endDate || val),
      weeks: updatedWeeks,
    };

    setCurrentTimetable(updated);
    triggerAutoSync(updated);
  };

  // Đổi tên tuần trực tiếp trong khung
  const handleWeekTitleChange = (newTitle: string, targetWeek = activeWeek) => {
    if (!currentTimetable || !canEdit) return;
    const cleanTitle = (newTitle || '').trim();
    const finalTitle = cleanTitle || `Tuần ${targetWeek}`;

    const existingWeek = currentTimetable.weeks?.[targetWeek];
    const weekData = existingWeek || {
      grid: targetWeek === activeWeek ? (currentWeekData.grid || {}) : {},
      dayData: targetWeek === activeWeek ? (currentWeekData.dayData || {}) : {},
      startDate: targetWeek === activeWeek ? (currentWeekData.startDate || '') : '',
      endDate: targetWeek === activeWeek ? (currentWeekData.endDate || '') : '',
    };

    const updatedWeeks = {
      ...(currentTimetable.weeks || {}),
      [targetWeek]: {
        ...weekData,
        title: finalTitle,
      },
    };

    const updated: TimetableData = {
      ...currentTimetable,
      weeks: updatedWeeks,
    };

    setCurrentTimetable(updated);
    triggerAutoSync(updated);
  };

  // GỘP THỜI KHÓA BIỂU B VÀO THỜI KHÓA BIỂU A:
  // - Giữ nguyên 100% thuộc tính chính của A (Mã, Link, Tên TKB, Trường, Lớp, Năm học, Quyền sở hữu...)
  // - Các tuần từ B sẽ là thuộc tính riêng của tuần đó (ngày, giờ, môn, giáo viên, lịch học thêm, ghi chú...)
  // - Tự động sắp xếp các tuần theo đúng trình tự thời gian (startDate -> endDate).
  // - Gộp xong tự động xóa thời khóa biểu nguồn B để dọn sạch dữ liệu.
  const handleConfirmMerge = async (
    sourceTimetable: TimetableData,
    selectedWeekNums: number[],
    mode: 'append' | 'overwrite'
  ) => {
    if (!currentTimetable) return;

    const currentWeeks = {
      ...(currentTimetable.weeks || {
        1: {
          grid: currentTimetable.grid || {},
          dayData: currentTimetable.dayData || {},
          startDate: currentTimetable.startDate,
          endDate: currentTimetable.endDate,
        },
      }),
    };

    let nextTargetWeekNum = Math.max(...getAvailableWeeks(currentTimetable)) + 1;

    selectedWeekNums.forEach((srcWNum) => {
      const srcWeekData: TimetableWeekData =
        sourceTimetable.weeks?.[srcWNum] || {
          grid: sourceTimetable.grid || {},
          dayData: sourceTimetable.dayData || {},
          startDate: sourceTimetable.startDate,
          endDate: sourceTimetable.endDate,
        };

      // Bản sao sâu dữ liệu tuần từ B để độc lập hoàn toàn với B
      const clonedGrid = JSON.parse(JSON.stringify(srcWeekData.grid || {}));
      const clonedDayData = JSON.parse(JSON.stringify(srcWeekData.dayData || {}));

      const mergedWeekData: TimetableWeekData = {
        grid: clonedGrid,
        dayData: clonedDayData,
        startDate: srcWeekData.startDate || '',
        endDate: srcWeekData.endDate || '',
        title: srcWeekData.title || `Tuần ${srcWNum} (từ ${sourceTimetable.title || sourceTimetable.id})`,
        sourceTimetableId: sourceTimetable.id,
        sourceTimetableTitle: sourceTimetable.title || sourceTimetable.id,
      };

      if (mode === 'append') {
        currentWeeks[nextTargetWeekNum] = mergedWeekData;
        nextTargetWeekNum++;
      } else {
        currentWeeks[srcWNum] = mergedWeekData;
      }
    });

    // Dựa vào thời gian của các tuần để sắp xếp đúng trình tự thời gian
    const finalWeeks = sortWeeksMapChronologically(currentWeeks);

    // Mở tuần chứa ngày hôm nay (nếu có) hoặc tuần đầu tiên
    const targetWeekToOpen = getWeekForToday({ ...currentTimetable, weeks: finalWeeks });

    const updated: TimetableData = {
      ...currentTimetable,
      weeks: finalWeeks,
      activeWeek: targetWeekToOpen,
    };

    setActiveWeek(targetWeekToOpen);
    setCurrentTimetable(updated);
    triggerAutoSync(updated);

    // Gộp xong thì tự động xóa thời khóa biểu B khỏi Firestore và danh sách
    if (sourceTimetable.id && sourceTimetable.id !== currentTimetable.id) {
      await deleteDocFromFirestore(sourceTimetable.id);
      setTimetables((prev) => {
        const filtered = prev.filter((t) => t.id !== sourceTimetable.id);
        saveCachedTimetables(filtered);
        return filtered;
      });
    }

    alert(
      `Đã gộp thành công ${selectedWeekNums.length} tuần từ "${sourceTimetable.title || sourceTimetable.id}" vào thời khóa biểu này và đã xóa thời khóa biểu nguồn!`
    );
  };

  // Áp dụng dữ liệu trích xuất AI
  const handleApplyAI = (
    aiResult: AITimetableExtractionResult,
    mode: 'overwrite' | 'fillEmpty',
    updateMeta: boolean
  ) => {
    if (!currentTimetable) return;

    const newGrid = mode === 'overwrite' ? {} : { ...(currentWeekData.grid || {}) };

    aiResult.slots.forEach((s) => {
      const key = `${s.dayIndex}-${s.period}-${s.slotNumber}`;
      if (mode === 'overwrite' || !newGrid[key]?.subject) {
        newGrid[key] = {
          subject: s.subject || '',
          teacher: s.teacher || '',
        };
      }
    });

    const updatedDayData = { ...(currentWeekData.dayData || {}) };
    if (aiResult.dayNotes) {
      Object.entries(aiResult.dayNotes).forEach(([dIdxStr, note]) => {
        const dIdx = parseInt(dIdxStr, 10);
        if (!isNaN(dIdx) && dIdx >= 0 && dIdx <= 6 && note) {
          updatedDayData[dIdx] = {
            ...(updatedDayData[dIdx] || { extraClasses: [] }),
            note: mode === 'overwrite' || !updatedDayData[dIdx]?.note ? note : updatedDayData[dIdx].note,
          };
        }
      });
    }

    const maxMorningInResult = aiResult.slots
      .filter((s) => s.period === 'morning')
      .reduce((max, s) => Math.max(max, s.slotNumber), 0);
    const maxAfternoonInResult = aiResult.slots
      .filter((s) => s.period === 'afternoon')
      .reduce((max, s) => Math.max(max, s.slotNumber), 0);

    const updatedWeeks = {
      ...(currentTimetable.weeks || {}),
      [activeWeek]: {
        grid: newGrid,
        dayData: updatedDayData,
      },
    };

    const updated: TimetableData = {
      ...currentTimetable,
      grid: activeWeek === 1 ? newGrid : (currentTimetable.grid || newGrid),
      dayData: activeWeek === 1 ? updatedDayData : (currentTimetable.dayData || updatedDayData),
      weeks: updatedWeeks,
      morningSlotsCount: updateMeta
        ? (typeof aiResult.morningSlotsCount === 'number'
            ? aiResult.morningSlotsCount
            : (currentTimetable.morningSlotsCount ?? 5))
        : Math.max(currentTimetable.morningSlotsCount ?? 0, maxMorningInResult),
      afternoonSlotsCount: updateMeta
        ? (typeof aiResult.afternoonSlotsCount === 'number'
            ? aiResult.afternoonSlotsCount
            : (currentTimetable.afternoonSlotsCount ?? 0))
        : Math.max(currentTimetable.afternoonSlotsCount ?? 0, maxAfternoonInResult),
      ...(updateMeta
        ? {
            ...(aiResult.title ? { title: aiResult.title } : {}),
            ...(aiResult.school ? { school: aiResult.school } : {}),
            ...(aiResult.gradeClass ? { gradeClass: aiResult.gradeClass } : {}),
            ...(aiResult.schoolYear ? { schoolYear: aiResult.schoolYear } : {}),
            ...(aiResult.startWeek ? { startWeek: aiResult.startWeek } : {}),
            ...(aiResult.endWeek ? { endWeek: aiResult.endWeek } : {}),
          }
        : {}),
    };

    setCurrentTimetable(updated);
    setTimetables((prev) => {
      const filtered = prev.filter((t) => t.id !== updated.id);
      const merged = [updated, ...filtered];
      saveCachedTimetables(merged);
      return merged;
    });

    triggerAutoSync(updated);
    setSyncStatus('Đã áp dụng dữ liệu AI');
    setTimeout(() => setSyncStatus(''), 3000);
  };

  // Đổi mã TKB tùy chỉnh (Giữ nguyên ID máy chủ cấp vĩnh cửu!)
  const handleChangeTimetableId = async () => {
    if (!currentTimetable) return;
    setChangeIdError(null);
    const cleanNewCode = newTimetableIdInput.trim();

    if (!cleanNewCode) {
      setChangeIdError('Vui lòng nhập mã thời khóa biểu mới');
      return;
    }

    if (!/^[a-zA-Z0-9_-]+$/.test(cleanNewCode)) {
      setChangeIdError('Mã TKB chỉ được chứa chữ cái, số, gạch ngang (-) và gạch dưới (_)');
      return;
    }

    const currentCode = currentTimetable.customId || currentTimetable.id;
    if (cleanNewCode.toLowerCase() === currentCode.toLowerCase()) {
      setIsChangeIdModalOpen(false);
      return;
    }

    setIsChangingId(true);
    try {
      const db: any = await getFirestoreDb();
      if (db) {
        const { collection, query, where, getDocs } = await import(
          'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
        );
        const q = query(collection(db, 'timetables'), where('customId', '==', cleanNewCode));
        const checkSnap = await getDocs(q);
        const duplicate = checkSnap.docs.some((d: any) => d.id !== currentTimetable.id);
        if (duplicate) {
          setChangeIdError(`Mã "${cleanNewCode}" đã tồn tại! Vui lòng chọn mã khác.`);
          setIsChangingId(false);
          return;
        }
      }

      // ID cố định máy chủ (currentTimetable.id) KHÔNG ĐỔI!
      // Chỉ cập nhật mã tùy chỉnh (customId)
      const updatedTimetable: TimetableData = {
        ...currentTimetable,
        customId: cleanNewCode,
      };

      await syncDocToFirestore(updatedTimetable);

      setTimetables((prev) => {
        const filtered = prev.filter((t) => t.id !== currentTimetable.id);
        const nextList = [updatedTimetable, ...filtered];
        saveCachedTimetables(nextList);
        return nextList;
      });

      setCurrentTimetable(updatedTimetable);
      setIsChangeIdModalOpen(false);
      setIsChangingId(false);
      navigateTo(currentTimetable.id, currentTimetable.ownerNdid, cleanNewCode);
    } catch (err: any) {
      console.error('Lỗi khi đổi mã TKB:', err);
      setChangeIdError(err?.message || 'Không thể đổi mã TKB');
      setIsChangingId(false);
    }
  };

  // Giờ ra chơi handlers
  const handleAddBreakTime = () => {
    if (!currentTimetable || !newBreakName.trim()) return;
    const newBreak: BreakTime = {
      id: `break_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: newBreakName.trim(),
      period: newBreakPeriod,
      afterSlot: newBreakAfterSlot,
      startTime: '',
      endTime: '',
    };
    const updated = {
      ...currentTimetable,
      breakTimes: [...(currentTimetable.breakTimes || []), newBreak],
    };
    setCurrentTimetable(updated);
    triggerAutoSync(updated);
    setNewBreakName('');
  };

  const handleRemoveBreakTime = (breakId: string) => {
    if (!currentTimetable) return;
    const updated = {
      ...currentTimetable,
      breakTimes: (currentTimetable.breakTimes || []).filter((b) => b.id !== breakId),
    };
    setCurrentTimetable(updated);
    triggerAutoSync(updated);
  };

  // Drag and drop handlers
  const handleDragStartSlot = (e: React.DragEvent, slotKey: string) => {
    setDraggingKey(slotKey);
    e.dataTransfer.setData('text/plain', slotKey);
    e.dataTransfer.effectAllowed = 'all';
  };

  const handleDragOverSlot = (e: React.DragEvent, targetKey: string) => {
    e.preventDefault();
    if (e.dataTransfer.types.includes('application/json')) {
      e.dataTransfer.dropEffect = 'copy';
    } else {
      e.dataTransfer.dropEffect = 'move';
    }
    if (dragOverKey !== targetKey) {
      setDragOverKey(targetKey);
    }
  };

  const handleDragLeaveSlot = () => {
    setDragOverKey(null);
  };

  const handleDropOnSlot = (e: React.DragEvent, targetKey: string) => {
    e.preventDefault();
    setDragOverKey(null);
    setDraggingKey(null);

    if (!currentTimetable) return;

    // 1. Kiểm tra xem có phải kéo từ Thư viện Preset Môn - Giáo viên không
    const jsonRaw = e.dataTransfer.getData('application/json');
    if (jsonRaw) {
      try {
        const data = JSON.parse(jsonRaw);
        if (data.type === 'preset') {
          handleSlotUpdate(targetKey, {
            subject: data.subject || '',
            teacher: data.teacher || '',
            linkId: data.linkId || undefined,
          });
          return;
        }
      } catch (_) {}
    }

    // 2. Kéo thả di chuyển / đổi vị trí giữa các tiết trong thời khóa biểu
    const sourceKey = e.dataTransfer.getData('text/plain') || draggingKey;
    if (!sourceKey || !targetKey || sourceKey === targetKey) return;

    const newGrid = { ...(currentWeekData.grid || {}) };
    const sourceItem = newGrid[sourceKey] || { subject: '', teacher: '' };
    const targetItem = newGrid[targetKey] || { subject: '', teacher: '' };

    newGrid[targetKey] = { ...sourceItem };
    newGrid[sourceKey] = { ...targetItem };

    const updatedWeeks = {
      ...(currentTimetable.weeks || {}),
      [activeWeek]: {
        ...(currentTimetable.weeks?.[activeWeek] || {
          dayData: currentWeekData.dayData || {},
        }),
        grid: newGrid,
        dayData: currentWeekData.dayData || {},
      },
    };

    const updated: TimetableData = {
      ...currentTimetable,
      weeks: updatedWeeks,
      grid: activeWeek === 1 ? newGrid : (currentTimetable.grid || newGrid),
    };

    setCurrentTimetable(updated);
    triggerAutoSync(updated);
  };

  // Slot Item atomic update handler (cập nhật đồng thời subject và teacher mà không bị ghi đè lẫn nhau)
  const handleSlotUpdate = (slotKey: string, updates: Partial<SlotItem>) => {
    if (!currentTimetable) return;

    const newGrid = { ...(currentWeekData.grid || {}) };
    const existing = newGrid[slotKey] || { subject: '', teacher: '' };
    newGrid[slotKey] = {
      ...existing,
      ...updates,
    };

    const updatedWeeks = {
      ...(currentTimetable.weeks || {}),
      [activeWeek]: {
        ...(currentTimetable.weeks?.[activeWeek] || {}),
        grid: newGrid,
        dayData: currentWeekData.dayData || {},
      },
    };

    const updated: TimetableData = {
      ...currentTimetable,
      weeks: updatedWeeks,
      grid: activeWeek === 1 ? newGrid : (currentTimetable.grid || newGrid),
    };

    setCurrentTimetable(updated);
    triggerAutoSync(updated);
  };

  // Slot Item update handler (tự động lưu vào tuần hiện tại, kết hợp phương pháp nhập thủ công & đối soát mã liên kết)
  const handleSlotChange = (slotKey: string, field: 'subject' | 'teacher', value: string) => {
    const existing = currentWeekData.grid?.[slotKey] || { subject: '', teacher: '' };
    const newSub = field === 'subject' ? value : (existing.subject || '');
    const newTea = field === 'teacher' ? value : (existing.teacher || '');

    // Kiểm tra xem tổ hợp môn & GV mới có khớp với một liên kết có sẵn trong presets không
    const matchingLink = presets.links.find(
      (l) =>
        l.subjectName.trim().toLowerCase() === newSub.trim().toLowerCase() &&
        (l.teacherName.trim().toLowerCase() === newTea.trim().toLowerCase() || (!l.teacherName && !newTea))
    );

    handleSlotUpdate(slotKey, {
      [field]: value,
      linkId: matchingLink ? matchingLink.id : undefined,
    });
  };

  // Day Data (Ghi chú & Lịch học thêm) update handler
  const handleUpdateDayData = (dayIndex: number, newDayCol: DayColumnData) => {
    if (!currentTimetable) return;

    const newDayData = { ...(currentWeekData.dayData || {}), [dayIndex]: newDayCol };

    const updatedWeeks = {
      ...(currentTimetable.weeks || {}),
      [activeWeek]: {
        ...(currentTimetable.weeks?.[activeWeek] || {}),
        grid: currentWeekData.grid || {},
        dayData: newDayData,
      },
    };

    const updated: TimetableData = {
      ...currentTimetable,
      weeks: updatedWeeks,
      dayData: activeWeek === 1 ? newDayData : (currentTimetable.dayData || newDayData),
    };

    setCurrentTimetable(updated);
    triggerAutoSync(updated);
  };

  // Sharing & Collaborators Handlers
  const handleTogglePublic = async (isPub: boolean) => {
    if (!currentTimetable) return;
    const updated = { ...currentTimetable, isPublic: isPub };
    setCurrentTimetable(updated);
    setTimetables((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    saveCachedTimetables(timetables.map((t) => (t.id === updated.id ? updated : t)));
    await syncDocToFirestore(updated);
  };

  const handleAddCollaborator = async (e: React.FormEvent) => {
    e.preventDefault();
    setCollabError('');
    const rawInput = collabNdidInput.trim();

    if (!rawInput) {
      setCollabError('Vui lòng nhập LCID');
      return;
    }

    if (!/^[a-zA-Z0-9_.]+$/.test(rawInput)) {
      setCollabError('LCID chỉ được chứa chữ cái, chữ số, dấu gạch dưới và dấu chấm');
      return;
    }

    if (!currentTimetable) return;

    if (
      (currentUser?.ndid && currentUser.ndid.toLowerCase() === rawInput.toLowerCase()) ||
      (currentTimetable.ownerNdid && currentTimetable.ownerNdid.toLowerCase() === rawInput.toLowerCase())
    ) {
      setCollabError('Đây là chủ sở hữu của thời khóa biểu này');
      return;
    }

    const currentCollabs = currentTimetable.collaborators || [];
    if (currentCollabs.some((c) => c.ndid.toLowerCase() === rawInput.toLowerCase())) {
      setCollabError('Người dùng này đã có trong danh sách phân quyền');
      return;
    }

    setIsAddingCollab(true);
    let photoURL = '';
    let name = rawInput;
    let uid = '';

    try {
      const db: any = await getFirestoreDb();
      if (db) {
        const { collection, query, where, getDocs, limit } = await import(
          'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
        );
        const usersRef = collection(db, 'users');
        const q = query(usersRef, where('ndid', '==', rawInput), limit(1));
        const snap = await getDocs(q);
        if (!snap.empty) {
          const uDoc = snap.docs[0];
          const uData = uDoc.data();
          uid = uDoc.id;
          name = uData.displayName || uData.fullname || rawInput;
          photoURL = uData.photoURL || '';
        }
      }
    } catch (_) {}

    const newCollaborator: Collaborator = {
      ndid: rawInput,
      uid,
      name,
      photoURL,
      role: collabRoleInput,
      addedAt: new Date().toISOString(),
    };

    const nextCollabs = [...currentCollabs, newCollaborator];
    const nextSharedNdids = Array.from(
      new Set([...(currentTimetable.sharedNdids || []), rawInput.toLowerCase()])
    );

    const updated = {
      ...currentTimetable,
      collaborators: nextCollabs,
      sharedNdids: nextSharedNdids,
    };

    setCurrentTimetable(updated);
    setTimetables((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    saveCachedTimetables(timetables.map((t) => (t.id === updated.id ? updated : t)));

    await syncDocToFirestore(updated);
    setCollabNdidInput('');
    setIsAddingCollab(false);
  };

  const handleUpdateCollaboratorRole = async (
    targetNdid: string,
    newRole: 'view' | 'comment' | 'edit'
  ) => {
    if (!currentTimetable) return;
    const nextCollabs = (currentTimetable.collaborators || []).map((c) =>
      c.ndid.toLowerCase() === targetNdid.toLowerCase() ? { ...c, role: newRole } : c
    );
    const updated = { ...currentTimetable, collaborators: nextCollabs };
    setCurrentTimetable(updated);
    setTimetables((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    saveCachedTimetables(timetables.map((t) => (t.id === updated.id ? updated : t)));
    await syncDocToFirestore(updated);
  };

  const handleRemoveCollaborator = async (targetNdid: string) => {
    if (!currentTimetable) return;
    const nextCollabs = (currentTimetable.collaborators || []).filter(
      (c) => c.ndid.toLowerCase() !== targetNdid.toLowerCase()
    );
    const nextSharedNdids = (currentTimetable.sharedNdids || []).filter(
      (n) => n.toLowerCase() !== targetNdid.toLowerCase()
    );
    const updated = {
      ...currentTimetable,
      collaborators: nextCollabs,
      sharedNdids: nextSharedNdids,
    };
    setCurrentTimetable(updated);
    setTimetables((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    saveCachedTimetables(timetables.map((t) => (t.id === updated.id ? updated : t)));
    await syncDocToFirestore(updated);
  };

  // Chuyển quyền sở hữu thời khóa biểu
  const handleTransferOwnership = async (e: React.FormEvent) => {
    e.preventDefault();
    setTransferError('');
    setTransferSuccess('');

    const targetNdid = transferNdidInput.trim();
    if (!targetNdid) {
      setTransferError('Vui lòng nhập LCID của người nhận');
      return;
    }

    // QUY CHUẨN: Chỉ áp dụng Regex validation /^[a-zA-Z0-9_.]+$/ TRÊN CÁC FORM mà người dùng tự nhập
    if (!/^[a-zA-Z0-9_.]+$/.test(targetNdid)) {
      setTransferError('LCID chỉ được chứa chữ cái, chữ số, dấu gạch dưới và dấu chấm');
      return;
    }

    if (!currentTimetable) return;

    if (
      currentTimetable.ownerNdid &&
      currentTimetable.ownerNdid.toLowerCase() === targetNdid.toLowerCase()
    ) {
      setTransferError('Người dùng này hiện đã là chủ sở hữu thời khóa biểu');
      return;
    }

    setIsTransferring(true);
    try {
      let targetUid = '';
      let targetName = targetNdid;
      let targetPhotoURL = '';

      const db: any = await getFirestoreDb();
      if (db) {
        const { collection, query, where, getDocs, limit, doc, getDoc } = await import(
          'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
        );
        const usersRef = collection(db, 'users');
        const q = query(usersRef, where('ndid', '==', targetNdid), limit(1));
        const snap = await getDocs(q);
        if (!snap.empty) {
          const uDoc = snap.docs[0];
          const uData = uDoc.data();
          targetUid = uDoc.id;
          targetName = uData.displayName || uData.fullname || targetNdid;
          targetPhotoURL = uData.photoURL || '';
        } else {
          // Thử tìm theo Document ID nếu bảng users đặt document ID là ndid
          const directSnap = await getDoc(doc(db, 'users', targetNdid));
          if (directSnap.exists()) {
            const uData = directSnap.data();
            targetUid = directSnap.id;
            targetName = uData.displayName || uData.fullname || targetNdid;
            targetPhotoURL = uData.photoURL || '';
          }
        }
      }

      // Xác nhận chuyển quyền sở hữu
      const confirmMsg = `Bạn có chắc chắn muốn chuyển toàn bộ quyền sở hữu thời khóa biểu "${currentTimetable.title || currentTimetable.id}" cho "${targetName}" (${targetNdid})?\n\nSau khi chuyển, bạn sẽ trở thành người chỉnh sửa (Cộng tác viên).`;
      if (!window.confirm(confirmMsg)) {
        setIsTransferring(false);
        return;
      }

      // Chủ sở hữu cũ chuyển thành Cộng tác viên với quyền 'edit'
      const oldOwnerNdid = currentTimetable.ownerNdid || currentUser?.ndid || '';
      const oldOwnerUid = currentTimetable.ownerUid || currentUser?.uid || '';
      const oldOwnerName = currentTimetable.ownerName || currentUser?.displayName || oldOwnerNdid;
      const oldOwnerPhoto = currentTimetable.ownerPhotoURL || currentUser?.photoURL || '';

      // Lọc bỏ người nhận mới khỏi danh sách collaborators nếu trước đó họ đã là collaborator
      const nextCollabs = (currentTimetable.collaborators || []).filter(
        (c) => c.ndid.toLowerCase() !== targetNdid.toLowerCase()
      );

      // Thêm chủ sở hữu cũ vào danh sách phân quyền (quyền edit)
      if (oldOwnerNdid) {
        nextCollabs.unshift({
          ndid: oldOwnerNdid,
          uid: oldOwnerUid,
          name: oldOwnerName,
          photoURL: oldOwnerPhoto,
          role: 'edit',
          addedAt: new Date().toISOString(),
        });
      }

      const nextSharedNdids = Array.from(
        new Set([
          ...(currentTimetable.sharedNdids || []),
          oldOwnerNdid.toLowerCase(),
          targetNdid.toLowerCase(),
        ].filter(Boolean))
      );

      const updated: TimetableData = {
        ...currentTimetable,
        ownerUid: targetUid || targetNdid,
        ownerNdid: targetNdid,
        ownerName: targetName,
        ownerPhotoURL: targetPhotoURL,
        collaborators: nextCollabs,
        sharedNdids: nextSharedNdids,
      };

      setCurrentTimetable(updated);
      setTimetables((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      saveCachedTimetables(timetables.map((t) => (t.id === updated.id ? updated : t)));

      await syncDocToFirestore(updated);

      // Cập nhật URL biến động của chủ sở hữu mới trên thanh địa chỉ
      window.history.replaceState(
        null,
        '',
        `/timetable/${encodeURIComponent(targetNdid)}/${encodeURIComponent(updated.id)}`
      );

      setTransferSuccess(`Đã chuyển quyền sở hữu thành công cho ${targetName} (${targetNdid})!`);
      setTransferNdidInput('');
      setIsTransferring(false);
    } catch (err: any) {
      console.error('Lỗi khi chuyển quyền sở hữu:', err);
      setTransferError('Có lỗi xảy ra khi chuyển quyền sở hữu. Vui lòng thử lại.');
      setIsTransferring(false);
    }
  };

  // Sao chép liên kết chia sẻ với phản hồi thị giác
  const handleCopyShareLink = async (text: string, type: 'dynamic' | 'permanent') => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedLinkType(type);
      setTimeout(() => setCopiedLinkType(null), 2500);
    } catch (err) {
      console.warn('Sao chép liên kết thất bại:', err);
    }
  };

  // Comments Handlers
  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentTimetable || !newCommentText.trim() || !currentUser) return;
    setIsPostingComment(true);

    try {
      const db: any = await getFirestoreDb();
      if (!db) {
        setIsPostingComment(false);
        return;
      }
      const { collection, addDoc, serverTimestamp } = await import(
        'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
      );

      const commentsColRef = collection(db, 'timetables', currentTimetable.id, 'comments');
      await addDoc(commentsColRef, {
        uid: currentUser.uid || '',
        ndid: currentUser.ndid || 'Ẩn danh',
        authorName: currentUser.displayName || currentUser.ndid || 'Người dùng',
        authorPhoto: currentUser.photoURL || '',
        content: newCommentText.trim(),
        createdAt: serverTimestamp(),
      });

      setNewCommentText('');
      setIsPostingComment(false);
    } catch (err) {
      console.error('Lỗi khi gửi nhận xét:', err);
      setIsPostingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!currentTimetable) return;
    if (!window.confirm('Bạn có chắc chắn muốn xóa nhận xét này?')) return;
    try {
      const db: any = await getFirestoreDb();
      if (!db) return;
      const { doc, deleteDoc } = await import(
        'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
      );
      await deleteDoc(doc(db, 'timetables', currentTimetable.id, 'comments', commentId));
    } catch (err) {
      console.error('Lỗi khi xóa nhận xét:', err);
    }
  };

  // Filtered lists for list view
  const publicTimetables = useMemo(() => {
    return timetables.filter((t) => t.isPublic);
  }, [timetables]);

  const myTimetables = useMemo(() => {
    if (!currentUser) return [];
    const uid = currentUser.uid;
    const ndid = (currentUser.ndid || '').toLowerCase();
    return timetables.filter(
      (t) =>
        (uid && t.ownerUid && t.ownerUid === uid) ||
        (ndid && t.ownerNdid && t.ownerNdid.toLowerCase() === ndid)
    );
  }, [timetables, currentUser]);

  const sharedWithMeTimetables = useMemo(() => {
    if (!currentUser) return [];
    const uid = currentUser.uid;
    const ndid = (currentUser.ndid || '').toLowerCase();
    return timetables.filter((t) => {
      if (
        (uid && t.ownerUid && t.ownerUid === uid) ||
        (ndid && t.ownerNdid && t.ownerNdid.toLowerCase() === ndid)
      ) {
        return false;
      }
      if (t.sharedNdids && Array.isArray(t.sharedNdids)) {
        if (t.sharedNdids.some((n) => n.toLowerCase() === ndid)) return true;
      }
      if (t.collaborators && Array.isArray(t.collaborators)) {
        return t.collaborators.some(
          (c) =>
            (c.ndid && c.ndid.toLowerCase() === ndid) ||
            (uid && c.uid && c.uid === uid)
        );
      }
      return false;
    });
  }, [timetables, currentUser]);

  // Loading indicator for single timetable
  if (activeId && isCheckingExist) {
    return (
      <div className="w-full flex items-center justify-center min-h-[50vh]">
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3 shadow-xs">
          <RefreshCw size={24} className="animate-spin text-blue-600 mx-auto" />
          <p className="text-sm font-bold text-slate-700">Đang tải thời khóa biểu...</p>
          <span className="font-mono text-xs text-slate-400">{activeId}</span>
        </div>
      </div>
    );
  }

  // Not Found State
  if (activeId && notFound) {
    return (
      <div className="w-full flex items-center justify-center min-h-[50vh] p-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 text-center space-y-4 shadow-sm">
          <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <AlertCircle size={24} />
          </div>
          <h2 className="text-base font-bold text-slate-900">Không tìm thấy thời khóa biểu</h2>
          <p className="text-xs text-slate-500">
            Mã <strong className="font-mono text-slate-700">{activeId}</strong> chưa được tạo hoặc đã bị xóa.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => navigateTo(null)}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors shadow-xs"
            >
              Về trang danh sách
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================
  // VIEW: CHI TIẾT THỜI KHÓA BIỂU
  // ==========================================
  if (activeId && currentTimetable) {
    const isMultiplayer = onlineUsers.length > 1;

    const morningSlotsCount = currentTimetable.morningSlotsCount ?? 5;
    const afternoonSlotsCount = currentTimetable.afternoonSlotsCount ?? 0;
    const lastDayW = dayColWidths[6] || 160;
    const totalTableW = slotColWidth + dayColWidths.reduce((a: number, b: number) => a + b, 0) + lastDayW;

    const availableWeeks = getAvailableWeeks(currentTimetable);
    const latestWeek = getLatestWeek(currentTimetable);
    const todayWeekNum = getWeekForToday(currentTimetable);

    return (
      <div
        style={{ zoom: '1.1' }}
        className="w-full max-w-[1920px] mx-auto px-2 sm:px-4 lg:px-6 py-3 space-y-2.5 transition-all"
      >
        {/* 1. TOP DASHBOARD BAR */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-3 shadow-xs space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {/* Left: Breadcrumbs & Identity */}
            <div className="flex flex-wrap items-center gap-2">
              <a
                href="/timetable"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo(null);
                }}
                className="px-2.5 py-1 text-xs font-bold text-slate-700 hover:text-blue-600 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg flex items-center gap-1 transition-colors"
              >
                <ArrowLeft size={13} />
                <span>Danh sách TKB</span>
              </a>

              <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-slate-800 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-lg">
                <span className="text-[10px] text-slate-400 font-sans font-semibold">MÃ:</span>
                <span>{currentTimetable.customId || currentTimetable.id}</span>
              </div>

              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    setNewTimetableIdInput(currentTimetable.customId || currentTimetable.id);
                    setChangeIdError(null);
                    setIsChangeIdModalOpen(true);
                  }}
                  className="p-1 text-slate-400 hover:text-blue-600 hover:bg-blue-50 border border-slate-200 rounded-lg text-xs transition-colors"
                  title="Đổi mã thời khóa biểu"
                >
                  <Edit3 size={13} />
                </button>
              )}

              <div
                className="flex items-center gap-1 font-mono text-[11px] text-slate-500 bg-slate-50 border border-slate-200/80 px-2 py-1 rounded-lg"
                title="ID cố định máy chủ cấp (Vĩnh cửu, tối thiểu 6 ký tự phân biệt hoa thường)"
              >
                <Shield size={11} className="text-indigo-500 shrink-0" />
                <span className="text-[10px] text-slate-400 font-sans">ID cố định:</span>
                <span className="font-bold text-slate-700">{currentTimetable.id}</span>
              </div>

              {/* Status badges */}
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-lg flex items-center gap-1 ${
                  currentTimetable.isPublic
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-slate-100 text-slate-600 border border-slate-200'
                }`}
              >
                {currentTimetable.isPublic ? <Globe size={11} /> : <Lock size={11} />}
                <span>{currentTimetable.isPublic ? 'Công khai' : 'Riêng tư'}</span>
              </span>

              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-lg ${
                  currentRole === 'owner'
                    ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                    : currentRole === 'edit'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : currentRole === 'comment'
                    ? 'bg-amber-50 text-amber-700 border border-amber-200'
                    : 'bg-blue-50 text-blue-700 border border-blue-200'
                }`}
              >
                {currentRole === 'owner'
                  ? 'Chủ sở hữu'
                  : currentRole === 'edit'
                  ? 'Được sửa'
                  : currentRole === 'comment'
                  ? 'Nhận xét'
                  : 'Chỉ xem'}
              </span>

              {syncStatus && (
                <span className="text-[11px] font-semibold px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-lg flex items-center gap-1">
                  <RefreshCw size={11} className={syncStatus.includes('Đang') ? 'animate-spin' : ''} />
                  <span>{syncStatus}</span>
                </span>
              )}
            </div>

            {/* Right: DUY NHẤT 1 LẦN HIỂN THỊ NGƯỜI TẠO & Action Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Creator badge */}
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-lg text-xs">
                {currentTimetable.ownerPhotoURL ? (
                  <img
                    src={currentTimetable.ownerPhotoURL}
                    alt=""
                    className="w-4 h-4 rounded-full object-cover border border-slate-200"
                    onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                  />
                ) : (
                  <span className="w-4 h-4 rounded-full bg-blue-100 text-blue-700 font-bold text-[9px] flex items-center justify-center">
                    {(currentTimetable.ownerName || currentTimetable.ownerNdid || 'A').charAt(0).toUpperCase()}
                  </span>
                )}
                <span className="text-slate-400 font-bold uppercase text-[9px]">Tạo bởi:</span>
                <span className="font-bold text-slate-800 text-xs">
                  {currentTimetable.ownerName || currentTimetable.ownerNdid || 'Ẩn danh'}
                </span>
                {currentTimetable.ownerNdid && (
                  <span className="text-[11px] text-slate-400 font-mono">
                    ({currentTimetable.ownerNdid})
                  </span>
                )}
              </div>

              {/* Action: AI Import */}
              {canEdit && (
                <button
                  type="button"
                  onClick={() => setIsAIModalOpen(true)}
                  className="px-2.5 py-1 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white text-xs font-bold rounded-lg transition-all shadow-xs flex items-center gap-1.5"
                  title="Nhập TKB bằng AI"
                >
                  <Sparkles size={13} />
                  <span>Nhập AI</span>
                </button>
              )}

              {/* Action: AI Format / Định dạng AI */}
              {canEdit && (
                <button
                  type="button"
                  onClick={() => setIsAIFormatModalOpen(true)}
                  className="px-2.5 py-1 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-bold rounded-lg transition-all shadow-xs flex items-center gap-1.5"
                  title="AI định dạng toàn bộ thời khóa biểu, thống nhất tên môn &amp; giáo viên và tự động thêm vào thư viện"
                >
                  <Sparkles size={13} className="text-amber-300" />
                  <span>AI định dạng</span>
                </button>
              )}

              {/* Action: Share */}
              <button
                type="button"
                onClick={() => setIsShareModalOpen(true)}
                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition-colors flex items-center gap-1"
                title="Chia sẻ &amp; Lấy liên kết thời khóa biểu"
              >
                <Share2 size={13} className="text-slate-600" />
                <span>Chia sẻ</span>
              </button>

              {/* Action: Gộp TKB B vào A */}
              {canEdit && (
                <button
                  type="button"
                  onClick={() => setIsMergeModalOpen(true)}
                  className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold rounded-lg transition-colors border border-indigo-200 flex items-center gap-1"
                  title="Gộp thời khóa biểu khác vào thời khóa biểu này (giữ nguyên thuộc tính của TKB hiện tại)"
                >
                  <GitMerge size={13} />
                  <span>Gộp TKB</span>
                </button>
              )}

              {/* Action: Toggle Config */}
              {canEdit && (
                <button
                  type="button"
                  onClick={() => setIsConfigExpanded(!isConfigExpanded)}
                  className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition-colors flex items-center gap-1 ${
                    isConfigExpanded
                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                      : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                  title="Cấu hình số tiết, giờ học, giờ ra chơi"
                >
                  <Sliders size={13} />
                  <span>Cấu hình tiết</span>
                </button>
              )}

              {/* Action: Save manually */}
              {canEdit && (
                <button
                  type="button"
                  onClick={handleSaveDetail}
                  className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors shadow-xs"
                >
                  Lưu
                </button>
              )}
            </div>
          </div>

          {/* Realtime Collaborators indicator */}
          {onlineUsers.length > 0 && (
            <div
              className={`px-3 py-1.5 rounded-lg border flex flex-wrap items-center justify-between gap-2 text-xs transition-colors ${
                isMultiplayer
                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="relative flex h-2.5 w-2.5">
                  <span
                    className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                      isMultiplayer ? 'bg-emerald-400' : 'bg-blue-400'
                    }`}
                  />
                  <span
                    className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                      isMultiplayer ? 'bg-emerald-500' : 'bg-blue-500'
                    }`}
                  />
                </span>
                <span className="font-semibold text-[11px]">
                  {isMultiplayer
                    ? `${onlineUsers.length} người đang trực tuyến xem/chỉnh sửa`
                    : '1 người đang truy cập'}
                </span>
              </div>

              <div className="flex items-center gap-1 overflow-x-auto">
                {onlineUsers.map((u) => (
                  <div
                    key={u.sessionId}
                    className="flex items-center gap-1 px-1.5 py-0.5 bg-white border border-slate-200 rounded text-[10px] font-medium shadow-2xs"
                  >
                    <span className="font-bold text-slate-800">{u.name || u.ndid}</span>
                    <span className="text-slate-400 font-mono">({u.ndid})</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tighter General Info Header (Chống nhảy chữ / lag phím với DebouncedInput) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 border-t border-slate-100">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Tên TKB</label>
              <DebouncedInput
                type="text"
                readOnly={!canEdit}
                value={currentTimetable.title || ''}
                onValueChange={(val) => {
                  const updated = { ...currentTimetable, title: val };
                  setCurrentTimetable(updated);
                  triggerAutoSync(updated);
                }}
                placeholder="Tên thời khóa biểu"
                className={`w-full px-2 py-1 border border-slate-200 rounded-lg text-xs text-slate-800 font-semibold outline-none transition-colors ${
                  canEdit ? 'bg-slate-50 focus:bg-white focus:border-blue-500' : 'bg-slate-100 cursor-default'
                }`}
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Trường</label>
              <DebouncedInput
                type="text"
                readOnly={!canEdit}
                value={currentTimetable.school || ''}
                onValueChange={(val) => {
                  const updated = { ...currentTimetable, school: val };
                  setCurrentTimetable(updated);
                  triggerAutoSync(updated);
                }}
                placeholder="Tên trường..."
                className={`w-full px-2 py-1 border border-slate-200 rounded-lg text-xs text-slate-800 font-semibold outline-none transition-colors ${
                  canEdit ? 'bg-slate-50 focus:bg-white focus:border-blue-500' : 'bg-slate-100 cursor-default'
                }`}
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Lớp</label>
              <DebouncedInput
                type="text"
                readOnly={!canEdit}
                value={currentTimetable.gradeClass || ''}
                onValueChange={(val) => {
                  const updated = { ...currentTimetable, gradeClass: val };
                  setCurrentTimetable(updated);
                  triggerAutoSync(updated);
                }}
                placeholder="Lớp..."
                className={`w-full px-2 py-1 border border-slate-200 rounded-lg text-xs text-slate-800 font-semibold outline-none transition-colors ${
                  canEdit ? 'bg-slate-50 focus:bg-white focus:border-blue-500' : 'bg-slate-100 cursor-default'
                }`}
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Năm học</label>
              <DebouncedInput
                type="text"
                readOnly={!canEdit}
                value={currentTimetable.schoolYear || ''}
                onValueChange={(val) => {
                  const updated = { ...currentTimetable, schoolYear: val };
                  setCurrentTimetable(updated);
                  triggerAutoSync(updated);
                }}
                placeholder="Năm học..."
                className={`w-full px-2 py-1 border border-slate-200 rounded-lg text-xs text-slate-800 font-semibold outline-none transition-colors ${
                  canEdit ? 'bg-slate-50 focus:bg-white focus:border-blue-500' : 'bg-slate-100 cursor-default'
                }`}
              />
            </div>
          </div>
        </div>

        {/* 2. MULTI-WEEK TOOLBAR (CÙNG MỘT THỜI KHÓA BIỂU CÓ NHIỀU TUẦN, TỰ ĐỘNG SẮP XẾP THEO TRÌNH TỰ THỜI GIAN) */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-2.5 shadow-xs flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mr-1">
              <Calendar size={14} className="text-blue-600" />
              <span>Quản lý tuần:</span>
            </div>

            {/* Jump to Today button */}
            <button
              type="button"
              onClick={() => setActiveWeek(todayWeekNum)}
              className={`px-2 py-1 rounded-lg text-xs font-bold border transition-colors flex items-center gap-1 ${
                activeWeek === todayWeekNum
                  ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                  : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
              }`}
              title={`Chuyển đến tuần chứa ngày hôm nay (${formatDisplayDate(getTodayStr())})`}
            >
              <span>Hôm nay</span>
            </button>

            {/* Prev week button */}
            <button
              type="button"
              disabled={availableWeeks.indexOf(activeWeek) <= 0}
              onClick={() => {
                const idx = availableWeeks.indexOf(activeWeek);
                if (idx > 0) setActiveWeek(availableWeeks[idx - 1]);
              }}
              className="p-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed text-slate-700 transition-colors"
              title="Tuần trước"
            >
              <ChevronLeft size={14} />
            </button>

            {/* Week Pills (Sửa trực tiếp tên tuần trong khung, kéo thả đổi vị trí) */}
            <div className="flex flex-wrap items-center gap-1">
              {availableWeeks.map((w) => {
                const isSelected = w === activeWeek;
                const isToday = w === todayWeekNum;
                const isLatest = w === latestWeek;
                const weekTitle = currentTimetable.weeks?.[w]?.title?.trim() || `Tuần ${w}`;
                return (
                  <div
                    key={w}
                    draggable={canEdit}
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', String(w));
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragOver={(e) => {
                      if (canEdit) e.preventDefault();
                    }}
                    onDrop={(e) => {
                      if (!canEdit) return;
                      e.preventDefault();
                      const srcW = Number(e.dataTransfer.getData('text/plain'));
                      if (!isNaN(srcW) && srcW !== w) {
                        handleMoveWeek(srcW, w);
                      }
                    }}
                    onClick={() => setActiveWeek(w)}
                    onDoubleClick={() => {
                      if (canEdit) {
                        setRenameWeekModal({
                          isOpen: true,
                          week: w,
                          title: currentTimetable.weeks?.[w]?.title || '',
                        });
                      }
                    }}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all select-none cursor-pointer ${
                      isSelected
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    } ${canEdit ? 'cursor-grab active:cursor-grabbing' : ''}`}
                    title={weekTitle}
                  >
                    <span className="max-w-[130px] truncate">{weekTitle}</span>

                    {canEdit && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setRenameWeekModal({
                            isOpen: true,
                            week: w,
                            title: currentTimetable.weeks?.[w]?.title || '',
                          });
                        }}
                        title="Đổi tên tuần này"
                        className={`p-1 rounded-md transition-all ${
                          isSelected
                            ? 'text-white/80 hover:text-white hover:bg-white/20'
                            : 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/80'
                        }`}
                      >
                        <Edit3 size={12} />
                      </button>
                    )}

                    {isToday && (
                      <span
                        className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full flex-shrink-0 shadow-2xs ${
                          isSelected ? 'bg-amber-400 text-amber-950' : 'bg-amber-100 text-amber-800'
                        }`}
                        title="Tuần chứa ngày hôm nay"
                      >
                        Hôm nay
                      </span>
                    )}

                    {!isToday && isLatest && (
                      <span
                        className={`text-[9px] font-bold px-1 py-0.2 rounded flex-shrink-0 ${
                          isSelected ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        Mới nhất
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Next week button */}
            <button
              type="button"
              disabled={availableWeeks.indexOf(activeWeek) >= availableWeeks.length - 1}
              onClick={() => {
                const idx = availableWeeks.indexOf(activeWeek);
                if (idx < availableWeeks.length - 1) setActiveWeek(availableWeeks[idx + 1]);
              }}
              className="p-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed text-slate-700 transition-colors"
              title="Tuần tiếp theo"
            >
              <ChevronRight size={14} />
            </button>

            {/* Move week position buttons (Bấm nút đổi vị trí tuần) */}
            {canEdit && availableWeeks.length > 1 && (
              <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-lg border border-slate-200" title="Bấm để đổi thứ tự tuần này">
                <button
                  type="button"
                  disabled={availableWeeks.indexOf(activeWeek) === 0}
                  onClick={() => {
                    const idx = availableWeeks.indexOf(activeWeek);
                    if (idx > 0) handleMoveWeek(activeWeek, availableWeeks[idx - 1]);
                  }}
                  className="p-1 rounded text-slate-500 hover:text-blue-600 hover:bg-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                  title="Chuyển tuần này sang trước (←)"
                >
                  <ArrowLeft size={11} />
                </button>
                <button
                  type="button"
                  disabled={availableWeeks.indexOf(activeWeek) === availableWeeks.length - 1}
                  onClick={() => {
                    const idx = availableWeeks.indexOf(activeWeek);
                    if (idx < availableWeeks.length - 1) handleMoveWeek(activeWeek, availableWeeks[idx + 1]);
                  }}
                  className="p-1 rounded text-slate-500 hover:text-blue-600 hover:bg-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                  title="Chuyển tuần này sang sau (→)"
                >
                  <ArrowRight size={11} />
                </button>
              </div>
            )}

            {/* Week Date Range (Thuộc tính ngày của tuần) */}
            <div className="flex items-center gap-1 text-xs text-slate-600 bg-slate-50 px-2 py-0.5 rounded-lg border border-slate-200">
              <span className="font-bold text-[10px] text-slate-500">Ngày:</span>
              <input
                type="date"
                readOnly={!canEdit}
                value={currentWeekData.startDate || ''}
                onChange={(e) => handleWeekStartDateChange(e.target.value)}
                className={`bg-white border border-slate-200 px-1 py-0.5 rounded text-[11px] font-semibold text-slate-800 outline-none ${
                  canEdit ? 'focus:border-blue-500 cursor-pointer' : 'cursor-default'
                }`}
                title="Ngày bắt đầu tuần (Thứ Hai)"
              />
              <span className="text-slate-400 text-[10px]">→</span>
              <input
                type="date"
                readOnly={!canEdit}
                value={currentWeekData.endDate || ''}
                onChange={(e) => handleWeekEndDateChange(e.target.value)}
                className={`bg-white border border-slate-200 px-1 py-0.5 rounded text-[11px] font-semibold text-slate-800 outline-none ${
                  canEdit ? 'focus:border-blue-500 cursor-pointer' : 'cursor-default'
                }`}
                title="Ngày kết thúc tuần (Chủ Nhật)"
              />
            </div>

            {/* Source Timetable Tag (nếu tuần này được gộp từ TKB B) */}
            {currentWeekData.sourceTimetableId && (
              <span
                className="text-[10px] bg-purple-50 text-purple-700 border border-purple-200 px-2 py-0.5 rounded-full font-semibold flex items-center gap-1"
                title={`Tuần này được gộp từ thời khóa biểu: ${currentWeekData.sourceTimetableId}`}
              >
                <GitMerge size={10} />
                <span>Nguồn: {currentWeekData.sourceTimetableTitle || currentWeekData.sourceTimetableId}</span>
              </span>
            )}
          </div>

          {/* Week Add / Duplicate Buttons */}
          {canEdit && (
            <div className="flex items-center gap-1.5 flex-wrap sm:flex-nowrap shrink-0">
              <button
                type="button"
                onClick={handleAddWeek}
                className="flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition-colors border border-slate-200"
                title="Tạo thêm tuần mới (trống)"
              >
                <Plus size={12} />
                <span>Thêm tuần mới</span>
              </button>

              <button
                type="button"
                onClick={handleCloneCurrentWeek}
                className="flex items-center gap-1 px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg transition-colors shadow-xs"
                title="Sao chép toàn bộ lịch của tuần này sang tuần tiếp theo"
              >
                <Copy size={12} />
                <span>Nhân bản sang tuần tiếp</span>
              </button>

              {availableWeeks.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleDeleteWeek(activeWeek)}
                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-slate-200/60 hover:border-rose-200 rounded-lg transition-colors shrink-0"
                  title={`Xóa Tuần ${activeWeek}`}
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          )}
        </div>

        {/* 3. COLLAPSIBLE SCHEDULE CONFIG */}
        {canEdit && isConfigExpanded && (
          <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 space-y-3 shadow-xs animate-in fade-in duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Sliders size={13} className="text-blue-600" />
                <span>Cấu hình số tiết &amp; Khung thời gian</span>
              </h4>
              <button
                type="button"
                onClick={() => setIsConfigExpanded(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={14} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Số tiết sáng</label>
                <input
                  type="number"
                  min="0"
                  max="10"
                  value={currentTimetable.morningSlotsCount ?? 5}
                  onChange={(e) => {
                    const updated = {
                      ...currentTimetable,
                      morningSlotsCount: Math.max(0, Number(e.target.value) || 0),
                    };
                    setCurrentTimetable(updated);
                    triggerAutoSync(updated);
                  }}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 font-semibold outline-none focus:bg-white focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Số tiết chiều</label>
                <input
                  type="number"
                  min="0"
                  max="10"
                  value={currentTimetable.afternoonSlotsCount ?? 0}
                  onChange={(e) => {
                    const updated = {
                      ...currentTimetable,
                      afternoonSlotsCount: Math.max(0, Number(e.target.value) || 0),
                    };
                    setCurrentTimetable(updated);
                    triggerAutoSync(updated);
                  }}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 font-semibold outline-none focus:bg-white focus:border-blue-500"
                />
              </div>
            </div>

            {/* Custom break times */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <span className="block text-[11px] font-bold text-slate-700">Giờ giải lao tùy biến</span>
              <div className="flex flex-wrap items-center gap-2">
                <DebouncedInput
                  type="text"
                  value={newBreakName}
                  onValueChange={(val) => setNewBreakName(val)}
                  placeholder="Tên giờ ra chơi (vd: Ra chơi sáng...)"
                  className="flex-1 min-w-[180px] px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 outline-none focus:bg-white focus:border-blue-500"
                />
                <select
                  value={newBreakPeriod}
                  onChange={(e) => setNewBreakPeriod(e.target.value as 'morning' | 'afternoon')}
                  className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-700 outline-none"
                >
                  <option value="morning">Sáng</option>
                  <option value="afternoon">Chiều</option>
                </select>
                <div className="flex items-center gap-1 text-xs text-slate-600">
                  <span>Sau tiết:</span>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={newBreakAfterSlot}
                    onChange={(e) => setNewBreakAfterSlot(Number(e.target.value) || 1)}
                    className="w-14 px-1.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-800 outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddBreakTime}
                  className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors shadow-xs"
                >
                  Thêm
                </button>
              </div>

              {(currentTimetable.breakTimes || []).length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {(currentTimetable.breakTimes || []).map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center gap-1.5 bg-amber-50 border border-amber-200 text-amber-900 text-xs px-2 py-1 rounded-lg"
                    >
                      <Coffee size={12} className="text-amber-700" />
                      <span className="font-bold">{b.name}</span>
                      <span className="text-amber-700 text-[11px]">
                        ({b.period === 'morning' ? 'Sáng' : 'Chiều'}, sau tiết {b.afterSlot})
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveBreakTime(b.id)}
                        className="text-amber-700 hover:text-rose-600 font-bold ml-1"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 4 & 5. PRESET PALETTE & MAIN TIMETABLE GRID SECTION */}
        <div className="space-y-2 relative">
          {/* Preset Palette - Sticky at top until user scrolls past the timetable */}
          <div className="sticky top-1 z-40 transition-all">
            <PresetPalette
              presets={presets}
              onOpenManager={() => setIsPresetManagerOpen(true)}
              canEdit={canEdit}
            />
          </div>

          {/* Column resizing hints and quick action toolbar */}
          <div className="flex flex-wrap items-center gap-2 px-1">
            <span className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium flex-1 min-w-0">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0" />
              <span className="truncate">Kéo mép phải cột để mở rộng không giới hạn • Nhấp đúp để đặt lại • Lướt ngang để xem hết</span>
            </span>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* Nhập px căn đều các cột Thứ */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setColSizeInput(String(dayColWidths[0] || 160));
                    setIsColSizePopupOpen(v => !v);
                  }}
                  className="flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-2 py-0.5 rounded-lg transition-colors"
                  title="Nhập số px để căn đều toàn bộ cột Thứ"
                >
                  <Sliders size={11} />
                  <span>Căn đều cột</span>
                </button>

                {isColSizePopupOpen && (
                  <div className="absolute right-0 top-full mt-1.5 z-50 bg-white border border-slate-200 rounded-xl shadow-xl p-3 space-y-2 w-52">
                    <p className="text-[11px] font-bold text-slate-700">Căn đều 7 cột Thứ</p>
                    <p className="text-[10px] text-slate-400">Nhập kích thước (px) áp dụng đều cho tất cả cột Thứ</p>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={100}
                        max={2000}
                        step={10}
                        value={colSizeInput}
                        onChange={e => setColSizeInput(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') handleApplyEvenColSize(); }}
                        className="flex-1 min-w-0 px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-800 outline-none focus:border-indigo-500"
                        placeholder="vd: 200"
                        autoFocus
                      />
                      <span className="text-[11px] text-slate-500 shrink-0">px</span>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={handleApplyEvenColSize}
                        className="flex-1 px-2 py-1 bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold rounded-lg transition-colors"
                      >
                        Áp dụng
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsColSizePopupOpen(false)}
                        className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-semibold rounded-lg transition-colors"
                      >
                        Hủy
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleResetAllColWidths}
                className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 hover:underline bg-transparent"
                title="Đặt lại tất cả các cột về độ rộng ban đầu"
              >
                Đặt lại
              </button>
            </div>
          </div>

          {/* Main Timetable Grid Container with horizontal scroll and sticky headers */}
          {/* Extra spacer at right edge = last day col width, for easy drag without hitting screen edge */}
          <div className="bg-white border border-slate-200/90 rounded-xl shadow-xs overflow-hidden">
            <div className="w-full overflow-auto max-h-[calc(100vh-140px)] min-h-[460px] relative">
              <table
                style={{ width: `${totalTableW}px`, minWidth: `${totalTableW}px` }}
                className="table-fixed border-collapse bg-white"
              >
                <colgroup>
                  <col style={{ width: `${slotColWidth}px`, minWidth: `${slotColWidth}px` }} />
                  {dayColWidths.map((w, idx) => {
                    const extra = idx === 6 ? lastDayW : 0;
                    return <col key={idx} style={{ width: `${w + extra}px`, minWidth: `${w + extra}px` }} />;
                  })}
                </colgroup>
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-700">
                    <th
                      style={{
                        width: `${slotColWidth}px`,
                        minWidth: `${slotColWidth}px`,
                        maxWidth: `${slotColWidth}px`,
                      }}
                      className="relative sticky left-0 top-0 z-30 p-2.5 border-r border-slate-200 text-center font-bold text-xs uppercase tracking-wider text-slate-700 bg-slate-100 shadow-2xs select-none"
                    >
                      <span>Tiết</span>
                      {/* Resizer for Tiết column */}
                      <div
                        onMouseDown={(e) => handleStartResize(-1, e)}
                        onTouchStart={(e) => handleStartResize(-1, e)}
                        onDoubleClick={() => handleResetColWidth(-1)}
                        className="absolute right-0 top-0 bottom-0 w-2.5 cursor-col-resize hover:bg-blue-500/30 active:bg-blue-600 transition-colors z-40 flex items-center justify-center"
                        title="Kéo sang trái/phải để chỉnh độ rộng cột Tiết (Nhấp đúp để đặt lại)"
                      >
                        <div className="w-[1.5px] h-3.5 bg-slate-300" />
                      </div>
                    </th>

                    {DAYS_OF_WEEK.map((dayName, dayIdx) => {
                      const w = dayColWidths[dayIdx] || 160;
                      const dayCol = currentWeekData.dayData?.[dayIdx];
                      const calculatedDate =
                        dayCol?.date ||
                        (currentWeekData.startDate
                          ? computeDayDate(currentWeekData.startDate, dayIdx)
                          : '');
                      const displayDateStr = formatDisplayDate(calculatedDate);
                      // Cột cuối thêm extra padding để có thể kéo mà không bị vướng màn hình
                      const isLastDay = dayIdx === 6;
                      const extraPadding = isLastDay ? (dayColWidths[dayIdx] || 160) : 0;

                      return (
                        <th
                          key={dayName}
                          style={{
                            width: `${w + extraPadding}px`,
                            minWidth: `${w + extraPadding}px`,
                            maxWidth: `${w + extraPadding}px`,
                          }}
                          className="relative sticky top-0 z-20 p-2 border-r border-slate-200 text-center font-bold text-xs uppercase tracking-wider text-slate-800 bg-slate-50 last:border-r-0 break-words whitespace-normal shadow-2xs select-none"
                        >
                          <div className="leading-tight">{dayName}</div>
                          {displayDateStr ? (
                            <div className="text-[10px] text-blue-600 font-mono font-bold mt-0.5 normal-case tracking-normal">
                              {displayDateStr}
                            </div>
                          ) : (
                            <div className="text-[10px] text-slate-300 font-normal italic mt-0.5 normal-case tracking-normal">
                              -
                            </div>
                          )}
                          {/* Resizer for Day column - no max width limit; on last day placed relative to the real content area not the extra padding */}
                          <div
                            onMouseDown={(e) => handleStartResize(dayIdx, e)}
                            onTouchStart={(e) => handleStartResize(dayIdx, e)}
                            onDoubleClick={() => handleResetColWidth(dayIdx)}
                            style={isLastDay ? { right: `${extraPadding}px` } : undefined}
                            className="absolute top-0 bottom-0 w-2.5 cursor-col-resize hover:bg-blue-500/30 active:bg-blue-600 transition-colors z-40 flex items-center justify-center"
                            title={`Kéo để chỉnh độ rộng cột ${dayName} (Nhấp đúp để đặt lại)`}
                          >
                            <div className="w-[1.5px] h-3.5 bg-slate-300" />
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>

                <tbody>
                  {/* BUỔI SÁNG */}
                  {morningSlotsCount > 0 && (
                    <React.Fragment>
                      <tr className="bg-blue-50/50 border-y border-blue-100">
                        {/* colSpan = 8 = 1 (Tiết) + 7 (Thứ), dùng số cột thực tế để không bị sai layout */}
                        <td
                          colSpan={1 + DAYS_OF_WEEK.length}
                          className="p-0 bg-blue-50/50 border-y border-blue-100"
                        >
                          <div className="sticky left-0 px-3 py-1 font-bold text-[11px] uppercase tracking-wider text-blue-800 inline-block">
                            Buổi Sáng
                          </div>
                        </td>
                      </tr>

                    {Array.from({ length: morningSlotsCount }).map((_, idx) => {
                      const slotNum = idx + 1;
                      const timeKey = `morning-${slotNum}`;
                      const slotTime = currentTimetable.slotTimes?.[timeKey] || DEFAULT_MORNING_TIMES[slotNum];
                      const timeStr = slotTime?.startTime && slotTime?.endTime
                        ? `${slotTime.startTime} - ${slotTime.endTime}`
                        : '';

                      const breaksAfterThis = (currentTimetable.breakTimes || []).filter(
                        (b) => b.period === 'morning' && b.afterSlot === slotNum
                      );

                      return (
                        <React.Fragment key={`morning-row-${slotNum}`}>
                          <tr className="border-b border-slate-200/80 hover:bg-slate-50/30 transition-colors">
                            {/* Slot header cell */}
                            <td
                              style={{
                                width: `${slotColWidth}px`,
                                minWidth: `${slotColWidth}px`,
                                maxWidth: `${slotColWidth}px`,
                              }}
                              className="sticky left-0 z-10 p-2 border-r border-slate-200 text-center bg-slate-50/95 align-middle shadow-2xs"
                            >
                              <span className="font-bold text-xs text-slate-800 block">
                                Tiết {slotNum}
                              </span>
                              {timeStr && (
                                <span className="text-[10px] text-slate-400 font-mono block mt-0.5 break-words whitespace-normal leading-tight">
                                  {timeStr}
                                </span>
                              )}
                            </td>

                            {/* 7 Ngày Thứ Hai -> Chủ Nhật */}
                            {DAYS_OF_WEEK.map((_, dayIdx) => {
                              const itemKey = `${dayIdx}-morning-${slotNum}`;
                              const item = currentWeekData.grid?.[itemKey] || { subject: '', teacher: '' };
                              const linkedItem = item.linkId
                                ? presets.links.find((l) => l.id === item.linkId)
                                : undefined;
                              const resolvedItem = linkedItem
                                ? { ...item, subject: linkedItem.subjectName, teacher: linkedItem.teacherName }
                                : item;
                              const isDraggingThis = draggingKey === itemKey;
                              const isDropTarget = dragOverKey === itemKey;
                              const subColor = linkedItem?.color || (resolvedItem.subject
                                ? subjectColorMap.get(resolvedItem.subject.trim().toLowerCase())
                                : undefined);
                              const colorStyle = getSubjectColorStyle(subColor);

                              return (
                                <SlotCell
                                  key={itemKey}
                                  slotKey={itemKey}
                                  item={resolvedItem}
                                  canEdit={canEdit}
                                  colWidth={dayColWidths[dayIdx]}
                                  colorStyle={colorStyle}
                                  onSlotChange={handleSlotChange}
                                  onOpenQuickPicker={(key) => setQuickPickerSlotKey(key)}
                                  onOpenColorPicker={handleOpenSubjectColorPicker}
                                  onDragStartSlot={handleDragStartSlot}
                                  onDropOnSlot={handleDropOnSlot}
                                  isDraggingThis={isDraggingThis}
                                  isDropTarget={isDropTarget}
                                  onDragOverSlot={handleDragOverSlot}
                                  onDragLeaveSlot={handleDragLeaveSlot}
                                />
                              );
                            })}
                          </tr>

                          {/* Break Row */}
                          {breaksAfterThis.map((b) => (
                            <tr key={b.id} className="bg-amber-50/60 border-y border-amber-200/70">
                              <td colSpan={8} className="p-0 bg-amber-50/60 border-y border-amber-200/70">
                                <div className="sticky left-0 px-3 py-1 text-xs font-bold text-amber-900 inline-flex items-center gap-1">
                                  <Coffee size={13} className="text-amber-700" />
                                  <span>{b.name}</span>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </React.Fragment>
                      );
                    })}
                  </React.Fragment>
                )}

                {/* BUỔI CHIỀU */}
                {afternoonSlotsCount > 0 && (
                  <React.Fragment>
                    <tr className="bg-indigo-50/50 border-y border-indigo-100">
                      <td
                        colSpan={8}
                        className="p-0 bg-indigo-50/50 border-y border-indigo-100"
                      >
                        <div className="sticky left-0 px-3 py-1 font-bold text-[11px] uppercase tracking-wider text-indigo-800 inline-block">
                          Buổi Chiều
                        </div>
                      </td>
                    </tr>

                    {Array.from({ length: afternoonSlotsCount }).map((_, idx) => {
                      const slotNum = idx + 1;
                      const timeKey = `afternoon-${slotNum}`;
                      const slotTime = currentTimetable.slotTimes?.[timeKey] || DEFAULT_AFTERNOON_TIMES[slotNum];
                      const timeStr = slotTime?.startTime && slotTime?.endTime
                        ? `${slotTime.startTime} - ${slotTime.endTime}`
                        : '';

                      const breaksAfterThis = (currentTimetable.breakTimes || []).filter(
                        (b) => b.period === 'afternoon' && b.afterSlot === slotNum
                      );

                      return (
                        <React.Fragment key={`afternoon-row-${slotNum}`}>
                          <tr className="border-b border-slate-200/80 hover:bg-slate-50/30 transition-colors">
                            <td
                              style={{
                                width: `${slotColWidth}px`,
                                minWidth: `${slotColWidth}px`,
                                maxWidth: `${slotColWidth}px`,
                              }}
                              className="sticky left-0 z-10 p-2 border-r border-slate-200 text-center bg-slate-50/95 align-middle shadow-2xs"
                            >
                              <span className="font-bold text-xs text-slate-800 block">
                                Tiết {slotNum}
                              </span>
                              {timeStr && (
                                <span className="text-[10px] text-slate-400 font-mono block mt-0.5 break-words whitespace-normal leading-tight">
                                  {timeStr}
                                </span>
                              )}
                            </td>

                            {DAYS_OF_WEEK.map((_, dayIdx) => {
                              const itemKey = `${dayIdx}-afternoon-${slotNum}`;
                              const item = currentWeekData.grid?.[itemKey] || { subject: '', teacher: '' };
                              const linkedItem = item.linkId
                                ? presets.links.find((l) => l.id === item.linkId)
                                : undefined;
                              const resolvedItem = linkedItem
                                ? { ...item, subject: linkedItem.subjectName, teacher: linkedItem.teacherName }
                                : item;
                              const isDraggingThis = draggingKey === itemKey;
                              const isDropTarget = dragOverKey === itemKey;
                              const subColor = linkedItem?.color || (resolvedItem.subject
                                ? subjectColorMap.get(resolvedItem.subject.trim().toLowerCase())
                                : undefined);
                              const colorStyle = getSubjectColorStyle(subColor);

                              return (
                                <SlotCell
                                  key={itemKey}
                                  slotKey={itemKey}
                                  item={resolvedItem}
                                  canEdit={canEdit}
                                  colWidth={dayColWidths[dayIdx]}
                                  colorStyle={colorStyle}
                                  onSlotChange={handleSlotChange}
                                  onOpenQuickPicker={(key) => setQuickPickerSlotKey(key)}
                                  onOpenColorPicker={handleOpenSubjectColorPicker}
                                  onDragStartSlot={handleDragStartSlot}
                                  onDropOnSlot={handleDropOnSlot}
                                  isDraggingThis={isDraggingThis}
                                  isDropTarget={isDropTarget}
                                  onDragOverSlot={handleDragOverSlot}
                                  onDragLeaveSlot={handleDragLeaveSlot}
                                />
                              );
                            })}
                          </tr>

                          {breaksAfterThis.map((b) => (
                            <tr key={b.id} className="bg-amber-50/60 border-y border-amber-200/70">
                              <td colSpan={8} className="p-0 bg-amber-50/60 border-y border-amber-200/70">
                                <div className="sticky left-0 px-3 py-1 text-xs font-bold text-amber-900 inline-flex items-center gap-1">
                                  <Coffee size={13} className="text-amber-700" />
                                  <span>{b.name}</span>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </React.Fragment>
                      );
                    })}
                  </React.Fragment>
                )}
              </tbody>

              {/* FOOTER: GHI CHÚ MỞ RỘNG (NÉT ĐỨT NHẠT) & LỊCH HỌC THÊM CẤU TRÚC ĐẦY ĐỦ */}
              <tfoot>
                <tr className="bg-slate-50/70 border-t-2 border-slate-200 align-top">
                  <td
                    style={{
                      width: `${slotColWidth}px`,
                      minWidth: `${slotColWidth}px`,
                      maxWidth: `${slotColWidth}px`,
                    }}
                    className="sticky left-0 z-10 p-2.5 border-r border-slate-200 text-center font-bold text-xs text-slate-600 bg-slate-100 shadow-2xs"
                  >
                    Ghi chú &amp; Lịch thêm
                  </td>
                  {DAYS_OF_WEEK.map((_, dayIndex) => {
                    const dayCol = currentWeekData.dayData?.[dayIndex] || {
                      note: '',
                      notes: [],
                      extraClasses: [],
                    };
                    const isLastFooterDay = dayIndex === 6;
                    const footerExtraPadding = isLastFooterDay ? (dayColWidths[dayIndex] || 160) : 0;

                    return (
                      <td
                        key={`footer-day-${dayIndex}`}
                        style={{
                          width: `${dayColWidths[dayIndex] + footerExtraPadding}px`,
                          minWidth: `${dayColWidths[dayIndex] + footerExtraPadding}px`,
                          maxWidth: `${dayColWidths[dayIndex] + footerExtraPadding}px`,
                        }}
                        className="p-2 border-r border-slate-200 space-y-2 last:border-r-0 align-top"
                      >
                        {/* 0. Thuộc tính ngày cụ thể của thứ này */}
                        <div className="flex flex-wrap items-center justify-between gap-1 pb-1.5 mb-1 border-b border-slate-200/80 text-[11px]">
                          <div className="flex items-center gap-1 font-bold text-slate-600">
                            <Calendar size={11} className="text-blue-600 shrink-0" />
                            <span>Ngày:</span>
                          </div>
                          {canEdit ? (
                            <input
                              type="date"
                              value={
                                dayCol.date ||
                                (currentWeekData.startDate
                                  ? computeDayDate(currentWeekData.startDate, dayIndex)
                                  : '')
                              }
                              onChange={(e) => {
                                handleUpdateDayData(dayIndex, {
                                  ...dayCol,
                                  date: e.target.value,
                                });
                              }}
                              className="flex-1 min-w-[95px] px-1 py-0.5 bg-white border border-slate-200 rounded text-[10px] font-semibold text-slate-700 outline-none focus:border-blue-500 cursor-pointer"
                              title="Tùy chỉnh ngày riêng cho thứ này"
                            />
                          ) : (
                            <span className="font-mono font-bold text-slate-700 text-[10px]">
                              {formatDisplayDate(
                                dayCol.date ||
                                  (currentWeekData.startDate
                                    ? computeDayDate(currentWeekData.startDate, dayIndex)
                                    : '')
                              ) || '-'}
                            </span>
                          )}
                        </div>

                        {/* 1. Ghi chú mở rộng nhiều dòng với phân cách nét đứt nhạt */}
                        <DayFooterNotes
                          dayIndex={dayIndex}
                          dayData={dayCol}
                          canEdit={canEdit}
                          onUpdateDayData={handleUpdateDayData}
                        />

                        {/* 2. Lịch học thêm: Giờ vào, Giờ về, Môn, GV, Chi tiết */}
                        <DayFooterExtraClasses
                          dayIndex={dayIndex}
                          dayData={dayCol}
                          canEdit={canEdit}
                          onUpdateDayData={handleUpdateDayData}
                        />
                      </td>
                    );
                  })}
                </tr>
              </tfoot>
            </table>
            </div>
          </div>

          </div>

        {/* 6. COMMENTS SECTION */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 space-y-3 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <MessageSquare size={14} className="text-blue-600" />
              <span>Nhận xét ({comments.length})</span>
            </h3>
            {!canComment && (
              <span className="text-[11px] text-slate-400 italic">
                Chỉ người có quyền Nhận xét hoặc Sửa mới có thể gửi bình luận.
              </span>
            )}
          </div>

          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {comments.length === 0 ? (
              <p className="text-xs text-slate-400 italic py-2 text-center">
                Chưa có nhận xét nào cho thời khóa biểu này.
              </p>
            ) : (
              comments.map((c) => {
                const canDeleteThisComment =
                  isOwner || (currentUser && currentUser.uid === c.uid) || currentUser?.role === 'admin';

                return (
                  <div key={c.id} className="p-2.5 bg-slate-50 border border-slate-100 rounded-lg space-y-1">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {c.authorPhoto ? (
                          <img
                            src={c.authorPhoto}
                            alt=""
                            className="w-4 h-4 rounded-full object-cover border border-slate-200"
                          />
                        ) : (
                          <div className="w-4 h-4 bg-blue-100 text-blue-700 rounded-full flex items-center justify-center text-[9px] font-bold">
                            {(c.authorName || c.ndid || 'U').charAt(0).toUpperCase()}
                          </div>
                        )}
                        <span className="text-xs font-bold text-slate-800">
                          {c.authorName || c.ndid}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">
                          ({c.ndid})
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-slate-400">
                          {formatCommentTime(c.createdAt)}
                        </span>
                        {canDeleteThisComment && (
                          <button
                            type="button"
                            onClick={() => handleDeleteComment(c.id)}
                            className="text-slate-400 hover:text-rose-600 text-xs px-1"
                            title="Xóa nhận xét"
                          >
                            <X size={12} />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-slate-700 whitespace-pre-wrap pl-6">
                      {c.content}
                    </p>
                  </div>
                );
              })
            )}
          </div>

          {canComment ? (
            <form onSubmit={handlePostComment} className="pt-2 border-t border-slate-100 space-y-2">
              <textarea
                rows={2}
                required
                value={newCommentText}
                onChange={(e) => setNewCommentText(e.target.value)}
                placeholder="Viết nhận xét của bạn..."
                className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 font-medium outline-none focus:bg-white focus:border-blue-500 resize-none transition-colors"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isPostingComment || !newCommentText.trim()}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold rounded-lg transition-colors shadow-xs flex items-center gap-1"
                >
                  <Send size={12} />
                  <span>{isPostingComment ? 'Đang gửi...' : 'Gửi nhận xét'}</span>
                </button>
              </div>
            </form>
          ) : !currentUser ? (
            <div className="text-xs text-center py-2 text-slate-500 bg-slate-50 rounded-lg border border-slate-200">
              Vui lòng <a href="/auth/login/" className="font-bold text-blue-600 hover:underline">đăng nhập</a> để tham gia nhận xét.
            </div>
          ) : null}
        </div>

        {/* QUICK SLOT PICKER MODAL (Khi bấm vào tiết) */}
        {quickPickerSlotKey && (
          <QuickSlotPickerModal
            isOpen={Boolean(quickPickerSlotKey)}
            onClose={() => setQuickPickerSlotKey(null)}
            userKey={currentUser?.uid || currentUser?.ndid}
            presets={presets}
            onPresetsChange={(updated) => {
              setPresets(updated);
              savePresets(currentUser?.uid || currentUser?.ndid, updated);
            }}
            currentSubject={currentWeekData.grid?.[quickPickerSlotKey]?.subject || ''}
            currentTeacher={currentWeekData.grid?.[quickPickerSlotKey]?.teacher || ''}
            currentLinkId={currentWeekData.grid?.[quickPickerSlotKey]?.linkId}
            onSelect={(sub, tea, linkId) => {
              handleSlotUpdate(quickPickerSlotKey, {
                subject: sub,
                teacher: tea,
                linkId: linkId || undefined,
              });
            }}
            onClear={() => {
              handleSlotUpdate(quickPickerSlotKey, { subject: '', teacher: '', linkId: undefined });
            }}
            slotTitle={`Chọn môn cho ${quickPickerSlotKey}`}
          />
        )}

        {/* RENAME WEEK MODAL (Bảng đổi tên tuần với biểu tượng cây bút) */}
        {renameWeekModal && (
          <RenameWeekModal
            isOpen={renameWeekModal.isOpen}
            onClose={() => setRenameWeekModal(null)}
            weekNumber={renameWeekModal.week}
            currentTitle={renameWeekModal.title}
            onConfirm={(newTitle) => {
              handleWeekTitleChange(newTitle, renameWeekModal.week);
              setRenameWeekModal(null);
            }}
          />
        )}

        {/* PRESET MANAGER MODAL */}
        <PresetManagerModal
          isOpen={isPresetManagerOpen}
          onClose={() => setIsPresetManagerOpen(false)}
          userKey={currentUser?.uid || currentUser?.ndid}
          presets={presets}
          onPresetsChange={(updated) => {
            setPresets(updated);
            savePresets(currentUser?.uid || currentUser?.ndid, updated);
          }}
        />

        {/* SUBJECT COLOR PICKER MODAL (Khi bấm vào nút màu ở ô tiết) */}
        {colorPickerSubject && (
          <SubjectColorPickerModal
            isOpen={Boolean(colorPickerSubject)}
            onClose={() => setColorPickerSubject(null)}
            currentColor={
              colorPickerSubject.color ||
              subjectColorMap.get(colorPickerSubject.name.toLowerCase()) ||
              'blue'
            }
            subjectName={colorPickerSubject.name}
            onSaveColor={(newColor) => {
              const userKey = currentUser?.uid || currentUser?.ndid;
              const updated = updateSubject(
                userKey,
                colorPickerSubject.id || '',
                colorPickerSubject.name,
                newColor
              );
              setPresets(updated);
              savePresets(userKey, updated);
              setColorPickerSubject(null);
            }}
          />
        )}

        {/* AI AUTO-FILL MODAL */}
        <AITimetableModal
          isOpen={isAIModalOpen}
          onClose={() => setIsAIModalOpen(false)}
          onApply={handleApplyAI}
        />

        {/* AI FORMAT & STANDARDIZE MODAL */}
        <AIFormatModal
          isOpen={isAIFormatModalOpen}
          onClose={() => setIsAIFormatModalOpen(false)}
          currentTimetable={currentTimetable}
          presets={presets}
          onApplyFormat={handleApplyAIFormat}
        />

        {/* SHARE & COLLABORATORS MODAL */}
        {isShareModalOpen && currentTimetable && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-3">
            <div className="bg-white border border-slate-200 rounded-xl shadow-2xl max-w-lg w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <Share2 size={15} className="text-indigo-600" />
                    <span>Chia sẻ thời khóa biểu</span>
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Mã TKB: <span className="font-mono font-bold text-slate-700">{currentTimetable.customId || currentTimetable.id}</span>
                    <span className="mx-1.5 text-slate-300">|</span>
                    ID cố định: <span className="font-mono font-bold text-indigo-700">{currentTimetable.id}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsShareModalOpen(false)}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
                >
                  <X size={16} />
                </button>
              </div>

              {/* 1. HAI DẠNG LIÊN KẾT CHIA SẺ (BIẾN ĐỘNG THEO NGƯỜI DÙNG & VĨNH CỬU MÁY CHỦ CẤP) */}
              {(() => {
                const origin = typeof window !== 'undefined' ? window.location.origin : '';
                const ownerId = currentTimetable.ownerNdid || currentUser?.ndid || '';
                const userCode = currentTimetable.customId || currentTimetable.id;
                const dynamicUrl = ownerId
                  ? `${origin}/timetable/${encodeURIComponent(ownerId)}/${encodeURIComponent(userCode)}`
                  : `${origin}/timetable/${encodeURIComponent(userCode)}`;
                const permanentUrl = `${origin}/timetable/${encodeURIComponent(currentTimetable.id)}`;

                return (
                  <div className="space-y-2.5 bg-slate-50 border border-slate-200/90 rounded-xl p-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <Link2 size={13} className="text-blue-600" />
                        <span>Liên kết chia sẻ thời khóa biểu</span>
                      </h4>
                      <span className="text-[10px] text-slate-400 font-medium">2 dạng liên kết</span>
                    </div>

                    {/* Dạng 1: Link biến động theo người dùng */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-slate-700 flex items-center gap-1">
                          <Sparkles size={11} className="text-amber-500" />
                          <span>Liên kết theo người dùng (Biến động)</span>
                        </span>
                        <span className="text-[10px] text-slate-400">Thay đổi theo chủ sở hữu</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          readOnly
                          value={dynamicUrl}
                          onClick={(e) => (e.target as HTMLInputElement).select()}
                          className="flex-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono text-slate-700 truncate select-all cursor-pointer focus:border-blue-500 outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleCopyShareLink(dynamicUrl, 'dynamic')}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 flex-shrink-0 ${
                            copiedLinkType === 'dynamic'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs'
                          }`}
                        >
                          {copiedLinkType === 'dynamic' ? (
                            <>
                              <Check size={12} />
                              <span>Đã chép</span>
                            </>
                          ) : (
                            <>
                              <Copy size={12} />
                              <span>Sao chép</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Dạng 2: Link vĩnh cửu máy chủ cấp */}
                    <div className="space-y-1 pt-1.5 border-t border-slate-200/60">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-slate-700 flex items-center gap-1">
                          <Shield size={11} className="text-indigo-500" />
                          <span>Liên kết vĩnh cửu (Cố định máy chủ cấp)</span>
                        </span>
                        <span className="text-[10px] text-slate-400">Mãi mãi không đổi</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          readOnly
                          value={permanentUrl}
                          onClick={(e) => (e.target as HTMLInputElement).select()}
                          className="flex-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono text-slate-700 truncate select-all cursor-pointer focus:border-indigo-500 outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleCopyShareLink(permanentUrl, 'permanent')}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 flex-shrink-0 ${
                            copiedLinkType === 'permanent'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-800 hover:bg-slate-900 text-white shadow-xs'
                          }`}
                        >
                          {copiedLinkType === 'permanent' ? (
                            <>
                              <Check size={12} />
                              <span>Đã chép</span>
                            </>
                          ) : (
                            <>
                              <Copy size={12} />
                              <span>Sao chép</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* 2. Public / Private toggle (Chỉ dành cho Owner) */}
              {isOwner && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-700">Chế độ hiển thị</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleTogglePublic(false)}
                      className={`p-2.5 rounded-lg border text-left transition-all ${
                        !currentTimetable.isPublic
                          ? 'border-blue-500 bg-blue-50/50 ring-1 ring-blue-300'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
                        <Lock size={12} className="text-slate-600" />
                        <span>Riêng tư</span>
                      </div>
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        Chỉ bạn và người được thêm mới xem được.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleTogglePublic(true)}
                      className={`p-2.5 rounded-lg border text-left transition-all ${
                        currentTimetable.isPublic
                          ? 'border-emerald-500 bg-emerald-50/50 ring-1 ring-emerald-300'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="font-bold text-xs text-emerald-900 flex items-center gap-1.5">
                        <Globe size={12} className="text-emerald-600" />
                        <span>Công khai</span>
                      </div>
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        Mọi người đều có thể xem tại trang chính.
                      </p>
                    </button>
                  </div>
                </div>
              )}

              {/* 3. Phân quyền cộng tác viên (Chỉ dành cho Owner) */}
              {isOwner && (
                <>
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <label className="block text-xs font-bold text-slate-700">
                      Thêm người dùng trực tiếp qua LCID
                    </label>
                    <form onSubmit={handleAddCollaborator} className="space-y-1.5">
                      <div className="flex flex-col sm:flex-row gap-1.5">
                        <input
                          type="text"
                          required
                          value={collabNdidInput}
                          onChange={(e) => {
                            setCollabNdidInput(e.target.value);
                            setCollabError('');
                          }}
                          placeholder="Nhập LCID người dùng (vd: nguyenvana)"
                          className="flex-1 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 outline-none focus:bg-white focus:border-blue-500"
                        />
                        <select
                          value={collabRoleInput}
                          onChange={(e) => setCollabRoleInput(e.target.value as 'view' | 'comment' | 'edit')}
                          className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-700 outline-none focus:bg-white"
                        >
                          <option value="view">Chỉ xem</option>
                          <option value="comment">Nhận xét</option>
                          <option value="edit">Được sửa</option>
                        </select>
                        <button
                          type="submit"
                          disabled={isAddingCollab}
                          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold rounded-lg transition-colors shadow-xs flex-shrink-0"
                        >
                          {isAddingCollab ? 'Đang thêm...' : 'Thêm'}
                        </button>
                      </div>
                      {collabError && (
                        <p className="text-[11px] text-rose-600 font-medium">{collabError}</p>
                      )}
                    </form>
                  </div>

                  {/* Collaborators List */}
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <label className="block text-xs font-bold text-slate-700">
                      Danh sách phân quyền ({(currentTimetable.collaborators || []).length})
                    </label>

                    {(currentTimetable.collaborators || []).length === 0 ? (
                      <p className="text-xs text-slate-400 italic py-1">
                        Chưa phân quyền cho người dùng cụ thể nào.
                      </p>
                    ) : (
                      <div className="space-y-1.5 max-h-48 overflow-y-auto">
                        {(currentTimetable.collaborators || []).map((c) => (
                          <div
                            key={c.ndid}
                            className="flex items-center justify-between gap-2 p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                          >
                            <div className="flex items-center gap-1.5">
                              {c.photoURL ? (
                                <img
                                  src={c.photoURL}
                                  alt=""
                                  className="w-5 h-5 rounded-full object-cover border border-slate-200"
                                  onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                                />
                              ) : (
                                <div className="w-5 h-5 bg-slate-200 text-slate-700 rounded-full flex items-center justify-center text-[10px] font-bold">
                                  {(c.name || c.ndid).charAt(0).toUpperCase()}
                                </div>
                              )}
                              <span className="font-bold text-slate-800">{c.name || c.ndid}</span>
                              <span className="text-[10px] text-slate-400 font-mono">({c.ndid})</span>
                            </div>

                            <div className="flex items-center gap-1">
                              <select
                                value={c.role}
                                onChange={(e) =>
                                  handleUpdateCollaboratorRole(
                                    c.ndid,
                                    e.target.value as 'view' | 'comment' | 'edit'
                                  )
                                }
                                className="px-2 py-0.5 bg-white border border-slate-200 rounded text-xs font-bold text-slate-700 outline-none"
                              >
                                <option value="view">Chỉ xem</option>
                                <option value="comment">Nhận xét</option>
                                <option value="edit">Sửa</option>
                              </select>
                              <button
                                type="button"
                                onClick={() => handleRemoveCollaborator(c.ndid)}
                                className="p-1 text-slate-400 hover:text-rose-600 rounded"
                                title="Xóa phân quyền"
                              >
                                <X size={13} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* 4. CHUYỂN QUYỀN SỞ HỮU (TRANSFER OWNERSHIP - CHỈ DÀNH CHO OWNER) */}
              {isOwner && (
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <UserCheck size={13} className="text-amber-600" />
                      <span>Chuyển quyền sở hữu thời khóa biểu</span>
                    </label>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Sau khi chuyển quyền, bạn sẽ trở thành người chỉnh sửa (Cộng tác viên) và người nhận sẽ nắm toàn quyền sở hữu TKB này.
                  </p>
                  <form onSubmit={handleTransferOwnership} className="space-y-1.5">
                    <div className="flex flex-col sm:flex-row gap-1.5">
                      <input
                        type="text"
                        required
                        value={transferNdidInput}
                        onChange={(e) => {
                          setTransferNdidInput(e.target.value);
                          setTransferError('');
                          setTransferSuccess('');
                        }}
                        placeholder="Nhập LCID chủ sở hữu mới (vd: nguyenvana)"
                        className="flex-1 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 outline-none focus:bg-white focus:border-amber-500"
                      />
                      <button
                        type="submit"
                        disabled={isTransferring || !transferNdidInput.trim()}
                        className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-bold rounded-lg transition-colors shadow-xs flex-shrink-0"
                      >
                        {isTransferring ? 'Đang chuyển...' : 'Chuyển quyền'}
                      </button>
                    </div>
                    {transferError && (
                      <p className="text-[11px] text-rose-600 font-medium">{transferError}</p>
                    )}
                    {transferSuccess && (
                      <p className="text-[11px] text-emerald-600 font-medium">{transferSuccess}</p>
                    )}
                  </form>
                </div>
              )}

              {/* Thông báo nếu không phải owner */}
              {!isOwner && (
                <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500 flex items-center gap-1.5 bg-slate-50 p-2.5 rounded-lg border">
                  <AlertCircle size={13} className="text-slate-400 flex-shrink-0" />
                  <span>
                    Bạn đang xem với vai trò {currentRole === 'edit' ? 'Người chỉnh sửa' : 'Người xem'}. Chỉ chủ sở hữu mới có quyền phân quyền và chuyển quyền sở hữu.
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* CHANGE TIMETABLE ID MODAL */}
        {isChangeIdModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-3">
            <div className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-md p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Edit3 size={15} className="text-blue-600" />
                  <span>Đổi mã thời khóa biểu</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setIsChangeIdModalOpen(false)}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded"
                >
                  <X size={15} />
                </button>
              </div>

              {/* Thông tin ID cố định máy chủ */}
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 font-semibold flex items-center gap-1">
                    <Shield size={12} className="text-indigo-600" />
                    <span>ID cố định máy chủ:</span>
                  </span>
                  <span className="font-mono font-bold text-indigo-700 bg-white px-2 py-0.5 rounded border border-slate-200">
                    {currentTimetable.id}
                  </span>
                </div>
                <p className="text-[10px] text-slate-400">
                  Dãy mã ngẫu nhiên tối thiểu 6 ký tự cố định vĩnh viễn, không thay đổi khi đổi mã bên dưới.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">Mã thời khóa biểu tùy chỉnh mới</label>
                <input
                  type="text"
                  value={newTimetableIdInput}
                  onChange={(e) => {
                    setNewTimetableIdInput(e.target.value);
                    setChangeIdError(null);
                  }}
                  placeholder="vd: tkb-lop12a1-hk2"
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono font-bold text-slate-800 outline-none focus:bg-white focus:border-blue-500"
                />
                <p className="text-[10px] text-slate-400">
                  Dùng cho liên kết biến động theo người dùng: <span className="font-mono text-slate-600">/timetable/{currentTimetable.ownerNdid || 'u'}/{newTimetableIdInput.trim() || 'ma-tkb'}</span>
                </p>
                {changeIdError && (
                  <p className="text-[11px] text-rose-600 font-medium">{changeIdError}</p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsChangeIdModalOpen(false)}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={isChangingId || !newTimetableIdInput.trim()}
                  onClick={handleChangeTimetableId}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold rounded-lg shadow-xs"
                >
                  {isChangingId ? 'Đang đổi...' : 'Xác nhận đổi'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MERGE TIMETABLE MODAL (Gộp TKB B vào A) */}
        {isMergeModalOpen && (
          <MergeTimetableModal
            isOpen={isMergeModalOpen}
            onClose={() => setIsMergeModalOpen(false)}
            targetTimetable={currentTimetable}
            availableTimetables={timetables}
            onConfirmMerge={handleConfirmMerge}
          />
        )}
      </div>
    );
  }

  // ==========================================
  // VIEW: DANH SÁCH THỜI KHÓA BIỂU
  // ==========================================
  const displayedTimetables =
    activeTab === 'public'
      ? publicTimetables
      : activeTab === 'mine'
      ? myTimetables
      : sharedWithMeTimetables;

  return (
    <div
      style={{ zoom: '1.1' }}
      className="w-full max-w-[1920px] mx-auto px-3 sm:px-6 lg:px-8 py-5 space-y-4"
    >
      {/* Page Title & User Badge */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200/90 rounded-xl p-4 shadow-xs">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <Calendar size={22} className="text-blue-600" />
            <span>Quản trị Thời khóa biểu</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Lập, xem và chia sẻ thời khóa biểu theo tuần với giao diện bảng hiện đại.
          </p>
        </div>

        {currentUser ? (
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg shadow-2xs">
            {currentUser.photoURL ? (
              <img
                src={getUserAvatarUrl(currentUser.photoURL, currentUser.displayName || currentUser.ndid)}
                alt=""
                className="w-6 h-6 rounded-full object-cover border border-slate-200"
                onError={(e) => { 
                  (e.target as HTMLImageElement).src = getUserAvatarUrl('', currentUser.displayName || currentUser.ndid); 
                }}
              />
            ) : null}
            <div className="text-left">
              <span className="text-xs font-bold text-slate-800 block leading-tight">
                {currentUser.displayName}
              </span>
              <span className="text-[11px] font-mono text-slate-500 block leading-tight">
                {currentUser.ndid}
              </span>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              window.dispatchEvent(new CustomEvent('lc-auth-modal-open', { detail: { mode: 'login' } }));
            }}
            className="px-3.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold rounded-lg transition-colors border border-blue-200 cursor-pointer"
          >
            Đăng nhập LCID
          </button>
        )}
      </div>

      {/* Form Tạo TKB mới */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-xs">
        <form onSubmit={handleCreateTimetable} className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Mã TKB (Custom ID) <span className="text-rose-500">*</span>
              </label>
              <DebouncedInput
                type="text"
                required
                value={newCustomId}
                onValueChange={(val) => {
                  setNewCustomId(val);
                  setCreateError('');
                }}
                placeholder="Ví dụ: tkb-12a1, tkb-hk1-2026..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 font-semibold outline-none focus:bg-white focus:border-blue-500 transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Tên TKB</label>
              <DebouncedInput
                type="text"
                value={newTitle}
                onValueChange={(val) => setNewTitle(val)}
                placeholder="Ví dụ: Thời khóa biểu Lớp 12A1 K65..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 font-semibold outline-none focus:bg-white focus:border-blue-500 transition-colors"
              />
            </div>
          </div>

          {createError && (
            <div className="p-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold rounded-lg">
              {createError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={newIsPublic}
                onChange={(e) => setNewIsPublic(e.target.checked)}
                className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
              />
              <span className="text-xs font-semibold text-slate-700">
                Chia sẻ công khai (Mọi người đều có thể xem tại trang chính)
              </span>
            </label>

            <button
              type="submit"
              disabled={isCreating}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold rounded-lg transition-colors shadow-xs flex items-center gap-1.5"
            >
              <Plus size={14} />
              <span>{isCreating ? 'Đang kiểm tra...' : 'Tạo thời khóa biểu'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* List Created Timetables With Tabs */}
      <div className="bg-white border border-slate-200/90 rounded-xl shadow-xs overflow-hidden">
        {/* Tabs Bar */}
        <div className="p-2 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('public')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 ${
              activeTab === 'public'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Globe size={13} />
            <span>Tất cả công khai ({publicTimetables.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('mine')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 ${
              activeTab === 'mine'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <User size={13} />
            <span>Của tôi ({myTimetables.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('shared')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 ${
              activeTab === 'shared'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Users size={13} />
            <span>Được chia sẻ với tôi ({sharedWithMeTimetables.length})</span>
          </button>
        </div>

        {/* Content list */}
        {loading ? (
          <div className="p-8 text-center text-xs font-medium text-slate-400">
            Đang tải dữ liệu từ máy chủ...
          </div>
        ) : !currentUser && (activeTab === 'mine' || activeTab === 'shared') ? (
          <div className="p-8 text-center text-slate-500 text-xs space-y-2">
            <p>Vui lòng đăng nhập để xem thời khóa biểu của bạn hoặc được chia sẻ.</p>
            <button
              type="button"
              onClick={() => {
                window.dispatchEvent(new CustomEvent('lc-auth-modal-open', { detail: { mode: 'login' } }));
              }}
              className="inline-block px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors shadow-xs cursor-pointer"
            >
              Đăng nhập LCID
            </button>
          </div>
        ) : displayedTimetables.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-xs">
            {activeTab === 'public'
              ? 'Chưa có thời khóa biểu công khai nào. Hãy tạo một thời khóa biểu mới ở trên.'
              : activeTab === 'mine'
              ? 'Bạn chưa tạo thời khóa biểu nào.'
              : 'Chưa có thời khóa biểu nào được chia sẻ với bạn.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {displayedTimetables.map((item) => {
              const role = getEffectiveRole(item, currentUser);
              const isOwner = role === 'owner';
              const weeksCount = getAvailableWeeks(item).length;

              return (
                <div
                  key={item.id}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/50 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-lg border border-slate-200">
                        {item.customId || item.id}
                      </span>
                      {item.customId && item.customId !== item.id && (
                        <span className="font-mono text-[10px] text-slate-400 bg-slate-50 px-1.5 py-0.5 rounded border border-slate-200/60" title="ID cố định máy chủ">
                          #{item.id}
                        </span>
                      )}
                      <h3 className="text-xs font-bold text-slate-900">{item.title || item.customId || item.id}</h3>

                      <span
                        className={`text-[10px] font-bold px-2 py-0.2 rounded-full ${
                          item.isPublic
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border border-slate-200'
                        }`}
                      >
                        {item.isPublic ? 'Công khai' : 'Riêng tư'}
                      </span>

                      {weeksCount > 1 && (
                        <span className="text-[10px] font-bold px-2 py-0.2 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                          {weeksCount} tuần
                        </span>
                      )}

                      {currentUser && role !== 'none' && (
                        <span
                          className={`text-[10px] font-bold px-2 py-0.2 rounded-full ${
                            role === 'owner'
                              ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                              : role === 'edit'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : role === 'comment'
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : 'bg-blue-50 text-blue-700 border border-blue-200'
                          }`}
                        >
                          {role === 'owner'
                            ? 'Chủ sở hữu'
                            : role === 'edit'
                            ? 'Sửa'
                            : role === 'comment'
                            ? 'Nhận xét'
                            : 'Đọc'}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
                      {item.school && <span>Trường: {item.school}</span>}
                      {item.gradeClass && <span>Lớp: {item.gradeClass}</span>}
                      {item.schoolYear && <span>Năm học: {item.schoolYear}</span>}

                      <div className="flex items-center gap-1 text-[11px] text-slate-500">
                        <span>Người tạo: <strong className="text-slate-700">{item.ownerName || item.ownerNdid || 'Ẩn danh'}</strong></span>
                        {item.ownerNdid && (
                          <span className="text-[10px] text-slate-400 font-mono">({item.ownerNdid})</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => navigateTo(item.id, item.ownerNdid, item.customId || item.id)}
                      className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold rounded-lg transition-colors border border-blue-200"
                    >
                      Mở TKB
                    </button>
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => handleDeleteTimetable(item.id)}
                        className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold rounded-lg transition-colors border border-rose-200"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
