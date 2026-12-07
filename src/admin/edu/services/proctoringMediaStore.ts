/**
 * Dịch vụ xử lý & truyền tải video/ảnh giám sát trực tiếp về máy chủ (Firebase Storage)
 * với mức dung lượng tối thiểu (ưu tiên VP9 + Opus VBR tốc độ khung hình thấp sắc nét)
 * và không lưu trữ file lâu dài trên máy học sinh.
 *
 * IndexedDB chỉ đóng vai trò bộ đệm tạm khi mất kết nối mạng; mọi segment sẽ được
 * tự động đồng bộ lên server và xóa sạch khỏi trình duyệt ngay khi máy chủ xác nhận.
 */

import {
  getFirebaseInstance,
  ensureAuthReady,
  appendUploadedMediaSegment,
} from './firebaseService';
import type { ProctoringMediaSegment } from '../types';

const DB_NAME = 'lcedu_proctoring_media';
const STORE_NAME = 'chunks';
const DB_VERSION = 2;

export interface VideoRecorderPresetConfig {
  preset: 'ultra_light' | 'balanced' | 'sharp';
  width: number;
  height: number;
  fps: number;
  videoBitsPerSecond: number;
  audioBitsPerSecond: number;
  mimeType: string;
  codecLabel: string;
}

interface PendingSegmentRecord {
  id?: number;
  sessionId: string;
  examId?: string;
  studentNdid?: string;
  index?: number;
  durationSec?: number;
  codec?: string;
  hasViolation?: boolean;
  createdAt: number;
  blob: Blob;
}

function sanitizeStorageSegment(raw: string, fallback = 'unknown'): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 64);
  return cleaned || fallback;
}

/**
 * Chọn codec & bitrate tối ưu cho video giám sát webcam (rõ nét, dung lượng nhỏ ~0.5–1.1 MB/phút).
 */
export function pickOptimalRecorderConfig(
  preset: 'ultra_light' | 'balanced' | 'sharp' = 'balanced'
): VideoRecorderPresetConfig {
  const dimensions =
    preset === 'ultra_light'
      ? { width: 420, height: 315, fps: 3, videoBitsPerSecond: 55_000, audioBitsPerSecond: 14_000 }
      : preset === 'sharp'
      ? { width: 640, height: 480, fps: 5, videoBitsPerSecond: 130_000, audioBitsPerSecond: 20_000 }
      : { width: 480, height: 360, fps: 4, videoBitsPerSecond: 80_000, audioBitsPerSecond: 16_000 };

  let mimeType = 'video/webm';
  let codecLabel = 'webm';

  if (typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function') {
    const candidates = [
      { mime: 'video/webm;codecs=vp9,opus', label: 'vp9+opus' },
      { mime: 'video/webm;codecs=vp9', label: 'vp9' },
      { mime: 'video/webm;codecs=vp8,opus', label: 'vp8+opus' },
      { mime: 'video/webm;codecs=vp8', label: 'vp8' },
      { mime: 'video/webm', label: 'webm' },
    ];
    for (const c of candidates) {
      try {
        if (MediaRecorder.isTypeSupported(c.mime)) {
          mimeType = c.mime;
          codecLabel = c.label;
          break;
        }
      } catch {}
    }
  }

  return {
    preset,
    ...dimensions,
    mimeType,
    codecLabel,
  };
}

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
        store.createIndex('sessionId', 'sessionId', { unique: false });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function cleanupOldProctoringMedia(maxAgeMs = 12 * 60 * 60 * 1000): Promise<void> {
  try {
    if (typeof indexedDB === 'undefined') return;
    const db = await openMediaDb();
    const cutoff = Date.now() - maxAgeMs;
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const idx = store.index('createdAt');
      const range = IDBKeyRange.upperBound(cutoff);
      const cursorReq = idx.openCursor(range);
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // Ignore cleanup errors
  }
}

async function queuePendingSegment(record: PendingSegmentRecord): Promise<void> {
  if (typeof indexedDB === 'undefined' || !record.blob || record.blob.size === 0) return;
  const writeOnce = async () => {
    const db = await openMediaDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.add(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  };

  try {
    await writeOnce();
  } catch (err: any) {
    if (err?.name === 'QuotaExceededError') {
      await cleanupOldProctoringMedia(60 * 60 * 1000);
      try {
        await writeOnce();
      } catch {}
    }
  }
}

async function deletePendingRecordById(id: number): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {}
}

export async function clearSessionPendingMedia(sessionId: string): Promise<void> {
  if (!sessionId || typeof indexedDB === 'undefined') return;
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const idx = tx.objectStore(STORE_NAME).index('sessionId');
      const cursorReq = idx.openCursor(IDBKeyRange.only(sessionId));
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {}
}

async function uploadBlobToFirebaseStorage(
  storagePath: string,
  blob: Blob,
  contentType: string
): Promise<{ url: string; path: string }> {
  await ensureAuthReady();
  const { app } = await getFirebaseInstance();
  if (!app) {
    throw new Error('Firebase app chưa sẵn sàng để tải lên bằng chứng.');
  }

  const { getStorage, ref, uploadBytes, getDownloadURL } = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-storage.js' as any
  );

  const storage = getStorage(app);
  const fileRef = ref(storage, storagePath);
  const snapshot = await uploadBytes(fileRef, blob, {
    contentType,
    cacheControl: 'private, max-age=86400',
  });
  const url = await getDownloadURL(snapshot.ref);
  return { url, path: storagePath };
}

/**
 * Tải trực tiếp một đoạn video WebM hoàn chỉnh (self-contained) lên Firebase Storage
 * và đồng bộ URL về phiên thi cho giáo viên xem. Nếu đang ngoại tuyến, tạm xếp hàng
 * để tự đẩy lên ngay khi khôi phục mạng và xóa sạch khỏi máy học sinh sau khi xong.
 */
export async function uploadProctoringVideoSegment(params: {
  examId: string;
  studentNdid: string;
  sessionId: string;
  index: number;
  blob: Blob;
  durationSec: number;
  codec: string;
  hasViolation?: boolean;
}): Promise<ProctoringMediaSegment | null> {
  const { examId, studentNdid, sessionId, index, blob, durationSec, codec, hasViolation } = params;
  if (!examId || !studentNdid || !sessionId || !blob || blob.size === 0) return null;

  const cleanExam = sanitizeStorageSegment(examId.toUpperCase(), 'EXAM');
  const cleanStudent = sanitizeStorageSegment(studentNdid, 'STUDENT');
  const cleanSession = sanitizeStorageSegment(sessionId, 'SES');
  const paddedIdx = String(index).padStart(4, '0');
  const storagePath = `proctoring-evidence/${cleanExam}/${cleanStudent}/${cleanSession}/seg_${paddedIdx}_${Date.now()}.webm`;

  const shouldQueueOnly = typeof navigator !== 'undefined' && navigator.onLine === false;

  if (!shouldQueueOnly) {
    try {
      const { url, path } = await uploadBlobToFirebaseStorage(
        storagePath,
        blob,
        blob.type || 'video/webm'
      );
      const segment: ProctoringMediaSegment = {
        index,
        url,
        path,
        sizeBytes: blob.size,
        durationSec: Math.max(1, Math.round(durationSec)),
        codec: codec || 'webm',
        uploadedAt: Date.now(),
        hasViolation: Boolean(hasViolation),
      };
      await appendUploadedMediaSegment(cleanExam, studentNdid, segment);
      return segment;
    } catch (err) {
      console.warn('Tải đoạn video giám sát lên server thất bại tạm thời, đưa vào hàng đợi retry:', err);
    }
  }

  await queuePendingSegment({
    sessionId,
    examId: cleanExam,
    studentNdid,
    index,
    durationSec,
    codec,
    hasViolation: Boolean(hasViolation),
    createdAt: Date.now(),
    blob,
  });
  return null;
}

/**
 * Đẩy toàn bộ các đoạn video còn nằm trong hàng đợi tạm (do rớt mạng) lên server
 * và xóa khỏi IndexedDB ngay lập tức sau khi server nhận thành công.
 */
export async function flushPendingMediaSegments(sessionId: string): Promise<number> {
  if (!sessionId || typeof indexedDB === 'undefined') return 0;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 0;

  let uploadedCount = 0;
  try {
    const db = await openMediaDb();
    const rows = await new Promise<PendingSegmentRecord[]>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const idx = tx.objectStore(STORE_NAME).index('sessionId');
      const req = idx.getAll(IDBKeyRange.only(sessionId));
      req.onsuccess = () => resolve((req.result || []) as PendingSegmentRecord[]);
      req.onerror = () => resolve([]);
    });
    db.close();

    rows.sort((a, b) => (a.index ?? a.createdAt) - (b.index ?? b.createdAt));

    for (const row of rows) {
      if (!row.examId || !row.studentNdid || !row.blob || row.blob.size === 0) {
        if (row.id !== undefined) await deletePendingRecordById(row.id);
        continue;
      }

      const cleanExam = sanitizeStorageSegment(row.examId.toUpperCase(), 'EXAM');
      const cleanStudent = sanitizeStorageSegment(row.studentNdid, 'STUDENT');
      const cleanSession = sanitizeStorageSegment(sessionId, 'SES');
      const segIdx = row.index ?? 0;
      const storagePath = `proctoring-evidence/${cleanExam}/${cleanStudent}/${cleanSession}/seg_${String(segIdx).padStart(4, '0')}_${row.createdAt}.webm`;

      try {
        const { url, path } = await uploadBlobToFirebaseStorage(
          storagePath,
          row.blob,
          row.blob.type || 'video/webm'
        );
        const segment: ProctoringMediaSegment = {
          index: segIdx,
          url,
          path,
          sizeBytes: row.blob.size,
          durationSec: Math.max(1, Math.round(row.durationSec || 30)),
          codec: row.codec || 'webm',
          uploadedAt: Date.now(),
          hasViolation: Boolean(row.hasViolation),
        };
        await appendUploadedMediaSegment(cleanExam, row.studentNdid, segment);
        if (row.id !== undefined) {
          await deletePendingRecordById(row.id);
        }
        uploadedCount += 1;
      } catch {
        // Giữ lại để thử lại ở lượt tiếp theo
      }
    }
  } catch {}
  return uploadedCount;
}

/**
 * Tải ảnh chụp bằng chứng vi phạm (đã nhúng thủy vân LSB) thẳng lên Firebase Storage
 * thay vì nhồi Base64 nặng vào Firestore document (tránh phình dung lượng DB > 1MB).
 */
export async function uploadProctoringSnapshotToServer(params: {
  examId: string;
  studentNdid: string;
  sessionId: string;
  seq: number;
  dataUrl: string;
}): Promise<{ url: string; path: string } | null> {
  const { examId, studentNdid, sessionId, seq, dataUrl } = params;
  if (!examId || !studentNdid || !sessionId || !dataUrl) return null;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;

  try {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    if (!blob || blob.size === 0) return null;

    const ext = blob.type.includes('webp') ? 'webp' : blob.type.includes('jpeg') ? 'jpg' : 'png';
    const cleanExam = sanitizeStorageSegment(examId.toUpperCase(), 'EXAM');
    const cleanStudent = sanitizeStorageSegment(studentNdid, 'STUDENT');
    const cleanSession = sanitizeStorageSegment(sessionId, 'SES');
    const storagePath = `proctoring-evidence/${cleanExam}/${cleanStudent}/${cleanSession}/snap_${seq}_${Date.now()}.${ext}`;

    return await uploadBlobToFirebaseStorage(storagePath, blob, blob.type || 'image/png');
  } catch {
    return null;
  }
}

/**
 * Giữ tương thích ngược tên hàm cũ: đẩy toàn bộ hàng đợi video lên server
 * và KHÔNG tải tệp về máy học sinh nữa.
 */
export async function saveMediaChunk(
  sessionId: string,
  blob: Blob,
  meta?: { examId?: string; studentNdid?: string; index?: number; durationSec?: number; codec?: string }
): Promise<void> {
  if (!sessionId || !blob || blob.size === 0) return;
  if (meta?.examId && meta?.studentNdid) {
    await uploadProctoringVideoSegment({
      examId: meta.examId,
      studentNdid: meta.studentNdid,
      sessionId,
      index: meta.index ?? 0,
      blob,
      durationSec: meta.durationSec ?? 30,
      codec: meta.codec || 'webm',
    });
    return;
  }
  await queuePendingSegment({ sessionId, createdAt: Date.now(), blob });
}

export async function flushSessionMediaToServer(sessionId: string): Promise<boolean> {
  if (!sessionId) return false;
  await flushPendingMediaSegments(sessionId);
  await clearSessionPendingMedia(sessionId);
  return true;
}

export async function exportAndDownloadSessionMedia(
  sessionId: string,
  _evidenceId: string
): Promise<boolean> {
  return flushSessionMediaToServer(sessionId);
}
