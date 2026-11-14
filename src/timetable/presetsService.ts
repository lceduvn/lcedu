import React from 'react';
import { PresetSubject, PresetTeacher, SubjectTeacherLink, UserTimetablePresets } from './types';

const STORAGE_PREFIX = 'nd_timetable_presets_';

export const PRESET_COLORS = [
  { id: 'blue', label: 'Xanh dương', bg: 'bg-blue-50/80', text: 'text-blue-800', border: 'border-blue-200/90', dot: 'bg-blue-500', hex: '#3b82f6' },
  { id: 'emerald', label: 'Xanh lá', bg: 'bg-emerald-50/80', text: 'text-emerald-800', border: 'border-emerald-200/90', dot: 'bg-emerald-500', hex: '#10b981' },
  { id: 'purple', label: 'Tím', bg: 'bg-purple-50/80', text: 'text-purple-800', border: 'border-purple-200/90', dot: 'bg-purple-500', hex: '#8b5cf6' },
  { id: 'amber', label: 'Vàng cam', bg: 'bg-amber-50/80', text: 'text-amber-800', border: 'border-amber-200/90', dot: 'bg-amber-500', hex: '#f59e0b' },
  { id: 'rose', label: 'Hồng đỏ', bg: 'bg-rose-50/80', text: 'text-rose-800', border: 'border-rose-200/90', dot: 'bg-rose-500', hex: '#f43f5e' },
  { id: 'indigo', label: 'Chàm', bg: 'bg-indigo-50/80', text: 'text-indigo-800', border: 'border-indigo-200/90', dot: 'bg-indigo-500', hex: '#6366f1' },
  { id: 'cyan', label: 'Xanh lơ', bg: 'bg-cyan-50/80', text: 'text-cyan-800', border: 'border-cyan-200/90', dot: 'bg-cyan-500', hex: '#06b6d4' },
  { id: 'teal', label: 'Xanh mòng két', bg: 'bg-teal-50/80', text: 'text-teal-800', border: 'border-teal-200/90', dot: 'bg-teal-500', hex: '#14b8a6' },
  { id: 'sky', label: 'Xanh da trời', bg: 'bg-sky-50/80', text: 'text-sky-800', border: 'border-sky-200/90', dot: 'bg-sky-500', hex: '#0284c7' },
  { id: 'violet', label: 'Tím hoa cà', bg: 'bg-violet-50/80', text: 'text-violet-800', border: 'border-violet-200/90', dot: 'bg-violet-500', hex: '#7c3aed' },
  { id: 'fuchsia', label: 'Hồng cánh sen', bg: 'bg-fuchsia-50/80', text: 'text-fuchsia-800', border: 'border-fuchsia-200/90', dot: 'bg-fuchsia-500', hex: '#d946ef' },
  { id: 'lime', label: 'Xanh đọt chuối', bg: 'bg-lime-50/80', text: 'text-lime-800', border: 'border-lime-200/90', dot: 'bg-lime-500', hex: '#84cc16' },
  { id: 'slate', label: 'Xám', bg: 'bg-slate-100/80', text: 'text-slate-800', border: 'border-slate-300/90', dot: 'bg-slate-500', hex: '#64748b' },
];

export interface SubjectColorStyle {
  className: string;
  style?: React.CSSProperties;
  dotColor?: string;
}

export const getColorClasses = (colorId?: string) => {
  if (colorId && colorId.startsWith('#')) {
    return {
      id: colorId,
      label: 'Tùy chỉnh',
      bg: '',
      text: 'text-slate-800',
      border: '',
      dot: '',
      hex: colorId,
    };
  }
  const found = PRESET_COLORS.find(c => c.id === colorId);
  return found || PRESET_COLORS[0];
};

/**
 * Trả về màu nhạt (pastel) tinh tế cho ô tiết để không gây chói hoặc mất thẩm mỹ giao diện
 */
export const getSubjectColorStyle = (color?: string): SubjectColorStyle => {
  if (!color) {
    return { className: 'bg-slate-50/80 border-slate-200/90 text-slate-800', dotColor: '#94a3b8' };
  }
  if (color.startsWith('#')) {
    // Custom hex: tạo nền nhạt ~10% và viền ~30%
    return {
      className: 'text-slate-900',
      style: {
        backgroundColor: `${color}18`,
        borderColor: `${color}45`,
      },
      dotColor: color,
    };
  }
  const preset = PRESET_COLORS.find(c => c.id === color);
  if (preset) {
    return {
      className: `${preset.bg} ${preset.border} ${preset.text}`,
      dotColor: preset.hex,
    };
  }
  return { className: 'bg-slate-50/80 border-slate-200/90 text-slate-800', dotColor: '#94a3b8' };
};

const DEFAULT_SUBJECT_NAMES = [
  { name: 'Toán', color: 'blue' },
  { name: 'Ngữ văn', color: 'rose' },
  { name: 'Tiếng Anh', color: 'indigo' },
  { name: 'Vật lý', color: 'cyan' },
  { name: 'Hóa học', color: 'emerald' },
  { name: 'Sinh học', color: 'emerald' },
  { name: 'Lịch sử', color: 'amber' },
  { name: 'Địa lý', color: 'amber' },
  { name: 'Tin học', color: 'purple' },
  { name: 'GDCD', color: 'slate' },
  { name: 'Thể dục', color: 'blue' },
  { name: 'Chào cờ', color: 'rose' },
  { name: 'Sinh hoạt lớp', color: 'indigo' },
];

export const getDefaultPresets = (): UserTimetablePresets => {
  const subjects: PresetSubject[] = DEFAULT_SUBJECT_NAMES.map((s, idx) => ({
    id: `sub_${idx + 1}`,
    name: s.name,
    color: s.color,
  }));

  const teachers: PresetTeacher[] = [];
  const links: SubjectTeacherLink[] = [];

  return { subjects, teachers, links };
};

export const getUserPresetKey = (userKey?: string): string => {
  const clean = (userKey || '').trim().toLowerCase();
  return clean ? `${STORAGE_PREFIX}${clean}` : `${STORAGE_PREFIX}default`;
};

export const getPresets = (userKey?: string): UserTimetablePresets => {
  if (typeof window === 'undefined') return getDefaultPresets();
  const storageKey = getUserPresetKey(userKey);
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.subjects) && Array.isArray(parsed.teachers)) {
        return {
          subjects: parsed.subjects,
          teachers: parsed.teachers,
          links: Array.isArray(parsed.links) ? parsed.links : [],
        };
      }
    }
  } catch (err) {
    console.warn('Error reading timetable presets:', err);
  }
  const initial = getDefaultPresets();
  savePresets(userKey, initial);
  return initial;
};

const getFirestoreDb = async (): Promise<any> => {
  if (typeof window === 'undefined') return null;
  if ((window as any).firebaseFirestore) return (window as any).firebaseFirestore;
  return new Promise((resolve) => {
    const handler = () => resolve((window as any).firebaseFirestore || null);
    window.addEventListener('firebase-ready', handler, { once: true });
    setTimeout(() => resolve((window as any).firebaseFirestore || null), 2000);
  });
};

let syncTimer: any = null;

/**
 * Đồng bộ presets (môn, giáo viên, liên kết) lên Firestore
 */
export const syncPresetsToDb = (userKey: string | undefined, presets: UserTimetablePresets) => {
  const cleanKey = (userKey || '').trim();
  if (!cleanKey || typeof window === 'undefined') return;

  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(async () => {
    try {
      const db: any = await getFirestoreDb();
      if (!db) return;
      const { doc, setDoc, serverTimestamp } = await import(
        'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
      );
      await setDoc(
        doc(db, 'timetable_presets', cleanKey),
        {
          subjects: presets.subjects || [],
          teachers: presets.teachers || [],
          links: presets.links || [],
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (err) {
      console.warn('Lỗi lưu presets lên Firestore:', err);
    }
  }, 350);
};

/**
 * Nạp presets người dùng từ Firestore
 */
export const fetchPresetsFromDb = async (userKey: string | undefined): Promise<UserTimetablePresets | null> => {
  const cleanKey = (userKey || '').trim();
  if (!cleanKey || typeof window === 'undefined') return null;
  try {
    const db: any = await getFirestoreDb();
    if (!db) return null;
    const { doc, getDoc } = await import(
      'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
    );
    const snap = await getDoc(doc(db, 'timetable_presets', cleanKey));
    if (snap.exists()) {
      const data = snap.data();
      if (data && (Array.isArray(data.subjects) || Array.isArray(data.teachers))) {
        return {
          subjects: Array.isArray(data.subjects) ? data.subjects : [],
          teachers: Array.isArray(data.teachers) ? data.teachers : [],
          links: Array.isArray(data.links) ? data.links : [],
        };
      }
    }
  } catch (err) {
    console.warn('Lỗi đọc presets từ Firestore:', err);
  }
  return null;
};

export const savePresets = (userKey: string | undefined, presets: UserTimetablePresets): void => {
  if (typeof window === 'undefined') return;
  const storageKey = getUserPresetKey(userKey);
  try {
    localStorage.setItem(storageKey, JSON.stringify(presets));
  } catch (err) {
    console.warn('Error saving timetable presets:', err);
  }
  syncPresetsToDb(userKey, presets);
};

/**
 * Thêm hoặc lấy môn học đã có
 */
export const ensureSubject = (
  userKey: string | undefined,
  name: string,
  color?: string
): { subject: PresetSubject; presets: UserTimetablePresets } => {
  const trimmed = name.trim();
  const presets = getPresets(userKey);
  const existing = presets.subjects.find(
    s => s.name.trim().toLowerCase() === trimmed.toLowerCase()
  );
  if (existing) {
    return { subject: existing, presets };
  }
  const newSubject: PresetSubject = {
    id: `sub_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    name: trimmed,
    color: color || PRESET_COLORS[presets.subjects.length % PRESET_COLORS.length].id,
  };
  presets.subjects.push(newSubject);
  savePresets(userKey, presets);
  return { subject: newSubject, presets };
};

/**
 * Thêm hoặc lấy giáo viên đã có
 */
export const ensureTeacher = (
  userKey: string | undefined,
  name: string
): { teacher: PresetTeacher; presets: UserTimetablePresets } => {
  const trimmed = name.trim();
  const presets = getPresets(userKey);
  const existing = presets.teachers.find(
    t => t.name.trim().toLowerCase() === trimmed.toLowerCase()
  );
  if (existing) {
    return { teacher: existing, presets };
  }
  const newTeacher: PresetTeacher = {
    id: `tea_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    name: trimmed,
  };
  presets.teachers.push(newTeacher);
  savePresets(userKey, presets);
  return { teacher: newTeacher, presets };
};

/**
 * Liên kết một môn học với một giáo viên (Một môn nhiều GV, một GV nhiều môn)
 */
export const linkSubjectAndTeacher = (
  userKey: string | undefined,
  subjectName: string,
  teacherName: string,
  color?: string
): { link: SubjectTeacherLink; presets: UserTimetablePresets } => {
  const subRes = ensureSubject(userKey, subjectName, color);
  const teaRes = ensureTeacher(userKey, teacherName);
  const presets = getPresets(userKey);

  const cleanSubName = subRes.subject.name;
  const cleanTeaName = teaRes.teacher.name;

  const existingLink = presets.links.find(
    l =>
      l.subjectName.toLowerCase() === cleanSubName.toLowerCase() &&
      l.teacherName.toLowerCase() === cleanTeaName.toLowerCase()
  );

  if (existingLink) {
    return { link: existingLink, presets };
  }

  const newLink: SubjectTeacherLink = {
    id: `link_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    subjectId: subRes.subject.id,
    subjectName: cleanSubName,
    teacherId: teaRes.teacher.id,
    teacherName: cleanTeaName,
    color: subRes.subject.color,
  };

  presets.links.push(newLink);
  savePresets(userKey, presets);
  return { link: newLink, presets };
};

/**
 * Xóa liên kết
 */
export const removeLink = (userKey: string | undefined, linkId: string): UserTimetablePresets => {
  const presets = getPresets(userKey);
  presets.links = presets.links.filter(l => l.id !== linkId);
  savePresets(userKey, presets);
  return presets;
};

/**
 * Xóa môn học
 */
export const removeSubject = (userKey: string | undefined, subjectId: string): UserTimetablePresets => {
  const presets = getPresets(userKey);
  presets.subjects = presets.subjects.filter(s => s.id !== subjectId);
  presets.links = presets.links.filter(l => l.subjectId !== subjectId);
  savePresets(userKey, presets);
  return presets;
};

/**
 * Xóa giáo viên
 */
export const removeTeacher = (userKey: string | undefined, teacherId: string): UserTimetablePresets => {
  const presets = getPresets(userKey);
  presets.teachers = presets.teachers.filter(t => t.id !== teacherId);
  presets.links = presets.links.filter(l => l.teacherId !== teacherId);
  savePresets(userKey, presets);
  return presets;
};

/**
 * Cập nhật màu sắc cho môn học
 */
export const updateSubjectColor = (
  userKey: string | undefined,
  subjectId: string,
  newColor: string
): UserTimetablePresets => {
  const presets = getPresets(userKey);
  const targetSub = presets.subjects.find(s => s.id === subjectId);
  if (targetSub) {
    targetSub.color = newColor;
    presets.links.forEach(l => {
      if (l.subjectId === subjectId) {
        l.color = newColor;
      }
    });
    savePresets(userKey, presets);
  }
  return presets;
};

/**
 * Đổi tên và/hoặc màu sắc của môn học (Đồng bộ cập nhật sang tất cả các liên kết liên quan)
 */
export const updateSubject = (
  userKey: string | undefined,
  subjectId: string,
  newName: string,
  newColor?: string
): UserTimetablePresets => {
  const presets = getPresets(userKey);
  const targetSub = presets.subjects.find(s => s.id === subjectId);
  if (targetSub) {
    const trimmed = newName.trim();
    if (trimmed) {
      targetSub.name = trimmed;
    }
    if (newColor) {
      targetSub.color = newColor;
    }
    presets.links.forEach(l => {
      if (l.subjectId === subjectId) {
        if (trimmed) l.subjectName = trimmed;
        if (newColor) l.color = newColor;
      }
    });
    savePresets(userKey, presets);
  }
  return presets;
};

/**
 * Đổi tên giáo viên (Đồng bộ cập nhật sang tất cả các liên kết liên quan)
 */
export const updateTeacher = (
  userKey: string | undefined,
  teacherId: string,
  newName: string,
  phone?: string
): UserTimetablePresets => {
  const presets = getPresets(userKey);
  const targetTea = presets.teachers.find(t => t.id === teacherId);
  if (targetTea) {
    const trimmed = newName.trim();
    if (trimmed) {
      targetTea.name = trimmed;
    }
    if (phone !== undefined) {
      targetTea.phone = phone.trim();
    }
    presets.links.forEach(l => {
      if (l.teacherId === teacherId) {
        if (trimmed) l.teacherName = trimmed;
      }
    });
    savePresets(userKey, presets);
  }
  return presets;
};

/**
 * Sửa liên kết Môn - Giáo viên
 */
export const updateLink = (
  userKey: string | undefined,
  linkId: string,
  newSubjectName: string,
  newTeacherName: string,
  newColor?: string
): UserTimetablePresets => {
  const presets = getPresets(userKey);
  const targetLink = presets.links.find(l => l.id === linkId);
  if (!targetLink) return presets;

  const subRes = ensureSubject(userKey, newSubjectName, newColor);
  const teaRes = ensureTeacher(userKey, newTeacherName);

  targetLink.subjectId = subRes.subject.id;
  targetLink.subjectName = subRes.subject.name;
  targetLink.teacherId = teaRes.teacher.id;
  targetLink.teacherName = teaRes.teacher.name;
  if (newColor) {
    targetLink.color = newColor;
  } else {
    targetLink.color = subRes.subject.color;
  }

  savePresets(userKey, presets);
  return presets;
};
