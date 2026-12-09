/**
 * Dịch vụ xử lý & truyền tải video/ảnh giám sát trực tiếp về máy chủ (Firebase Storage)
 * với mức dung lượng tối thiểu (ưu tiên VP9 + Opus VBR tốc độ khung hình thấp sắc nét)
 * và không lưu trữ file lâu dài trên máy học sinh.
 *
 * IndexedDB chỉ đóng vai trò bộ đệm tạm khi mất kết nối mạng; mọi segment sẽ được
 * tự động đồng bộ lên server và xóa sạch khỏi trình duyệt ngay khi máy chủ xác nhận.
 */

import JSZip from 'jszip';
import {
  getFirebaseInstance,
  ensureAuthReady,
  appendUploadedMediaSegment,
  recordProctoringMediaError,
} from './firebaseService';
import { EDU_CONFIG } from '../../../config';
import type { ProctoringMediaSegment } from '../types';

export const PROCTORING_RETENTION_DAYS = 30;
const RETENTION_MS = PROCTORING_RETENTION_DAYS * 24 * 60 * 60 * 1000;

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

async function getAuthIdToken(): Promise<string | null> {
  try {
    await ensureAuthReady();
    const { auth } = await getFirebaseInstance();
    const user = auth?.currentUser;
    if (user && typeof user.getIdToken === 'function') {
      return await user.getIdToken();
    }
  } catch {}
  return null;
}

export function getConfiguredR2WorkerUrl(): string | null {
  try {
    const winUrl = typeof window !== 'undefined' ? (window as any).EDU_CONFIG?.cloudflareWorkerUrl : '';
    const raw = String(winUrl || EDU_CONFIG.cloudflareWorkerUrl || '').trim();
    if (!raw || raw.includes('PLACEHOLDER') || !raw.startsWith('http')) return null;
    return raw.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export async function resolveAuthorizedMediaUrl(url: string): Promise<string> {
  if (!url) return url;
  const workerUrl = getConfiguredR2WorkerUrl();
  if (!workerUrl || !url.startsWith(workerUrl)) return url;
  if (url.includes('token=')) return url;
  const token = await getAuthIdToken();
  if (!token) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}token=${encodeURIComponent(token)}`;
}

async function uploadBlobToCloudServer(
  storagePath: string,
  blob: Blob,
  contentType: string
): Promise<{
  url: string;
  path: string;
  storageProvider: 'r2' | 'firebase';
  expiresAtMs: number;
}> {
  const workerUrl = getConfiguredR2WorkerUrl();
  if (workerUrl) {
    const idToken = await getAuthIdToken();
    if (idToken) {
      const res = await fetch(
        `${workerUrl}/upload?key=${encodeURIComponent(storagePath)}`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${idToken}`,
            'Content-Type': contentType,
          },
          body: blob,
        }
      );
      if (res.ok) {
        const data = await res.json();
        return {
          url: data.mediaUrl || `${workerUrl}/media/${storagePath}`,
          path: storagePath,
          storageProvider: 'r2',
          expiresAtMs: Number(data.expiresAt || Date.now() + RETENTION_MS),
        };
      }
      console.warn(`Cloudflare R2 Worker trả về HTTP ${res.status}, chuyển sang fallback.`);
    }
  }

  await ensureAuthReady();
  const { app } = await getFirebaseInstance();
  if (!app) {
    throw new Error('Dịch vụ lưu trữ chưa sẵn sàng để tải lên bằng chứng.');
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
  return {
    url,
    path: storagePath,
    storageProvider: 'firebase',
    expiresAtMs: Date.now() + RETENTION_MS,
  };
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
      const { url, path, storageProvider, expiresAtMs } = await uploadBlobToCloudServer(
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
        expiresAtMs,
        storageProvider,
        hasViolation: Boolean(hasViolation),
      };
      await appendUploadedMediaSegment(cleanExam, studentNdid, segment);
      return segment;
    } catch (err: any) {
      const msg = err?.message || 'Lỗi tải video lên Firebase Storage.';
      console.warn('Tải đoạn video giám sát lên server thất bại tạm thời, đưa vào hàng đợi retry:', err);
      recordProctoringMediaError(cleanExam, studentNdid, msg).catch(() => {});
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
        const { url, path, storageProvider, expiresAtMs } = await uploadBlobToCloudServer(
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
          expiresAtMs,
          storageProvider,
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

    return await uploadBlobToCloudServer(storagePath, blob, blob.type || 'image/png');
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

export interface MediaRetentionStatus {
  earliestExpiresAtMs: number | null;
  remainingMs: number;
  daysLeft: number;
  hoursLeft: number;
  level: 'none' | 'ok' | 'warning' | 'critical' | 'expired';
  label: string;
}

export function computeMediaRetentionStatus(
  segments: ProctoringMediaSegment[] | undefined,
  nowMs = Date.now(),
  retentionDays = PROCTORING_RETENTION_DAYS
): MediaRetentionStatus {
  if (!Array.isArray(segments) || segments.length === 0) {
    return {
      earliestExpiresAtMs: null,
      remainingMs: 0,
      daysLeft: 0,
      hoursLeft: 0,
      level: 'none',
      label: 'Chưa có video',
    };
  }

  const retentionMs = retentionDays * 24 * 60 * 60 * 1000;
  let earliest = Infinity;
  for (const s of segments) {
    const exp = s.expiresAtMs || (s.uploadedAt ? s.uploadedAt + retentionMs : 0);
    if (exp > 0 && exp < earliest) earliest = exp;
  }

  if (!Number.isFinite(earliest)) {
    return {
      earliestExpiresAtMs: null,
      remainingMs: 0,
      daysLeft: 0,
      hoursLeft: 0,
      level: 'none',
      label: 'Chưa rõ hạn lưu trữ',
    };
  }

  const remainingMs = earliest - nowMs;
  if (remainingMs <= 0) {
    return {
      earliestExpiresAtMs: earliest,
      remainingMs: 0,
      daysLeft: 0,
      hoursLeft: 0,
      level: 'expired',
      label: `Đã quá hạn ${retentionDays} ngày — dữ liệu có thể đã bị xóa`,
    };
  }

  const hoursLeft = Math.max(1, Math.ceil(remainingMs / 3600_000));
  const daysLeft = Math.max(1, Math.ceil(remainingMs / (24 * 3600_000)));

  if (remainingMs <= 48 * 3600_000) {
    return {
      earliestExpiresAtMs: earliest,
      remainingMs,
      daysLeft,
      hoursLeft,
      level: 'critical',
      label: `Sắp xóa sau ${hoursLeft} giờ — hãy tải về ngay`,
    };
  }

  if (remainingMs <= 7 * 24 * 3600_000) {
    return {
      earliestExpiresAtMs: earliest,
      remainingMs,
      daysLeft,
      hoursLeft,
      level: 'warning',
      label: `Còn ${daysLeft} ngày trước khi tự xóa`,
    };
  }

  return {
    earliestExpiresAtMs: earliest,
    remainingMs,
    daysLeft,
    hoursLeft,
    level: 'ok',
    label: `Còn ${daysLeft} ngày lưu trữ`,
  };
}

export interface BatchVideoZipItem {
  examId: string;
  studentNdid: string;
  segment: ProctoringMediaSegment;
}

export async function downloadProctoringVideosAsZip(
  items: BatchVideoZipItem[],
  zipFileName = 'LCEdu_Proctoring_Videos.zip',
  onProgress?: (done: number, total: number, statusText: string) => void
): Promise<{ downloadedCount: number; failedCount: number }> {
  if (!items || items.length === 0) {
    return { downloadedCount: 0, failedCount: 0 };
  }

  const zip = new JSZip();
  const workerUrl = getConfiguredR2WorkerUrl();
  const idToken = workerUrl ? await getAuthIdToken() : null;

  let downloadedCount = 0;
  let failedCount = 0;

  for (let i = 0; i < items.length; i++) {
    const { examId, studentNdid, segment } = items[i];
    onProgress?.(i, items.length, `Đang tải đoạn ${(segment.index ?? i) + 1} của ${studentNdid}...`);

    try {
      const headers: Record<string, string> = {};
      if (workerUrl && idToken && segment.url.startsWith(workerUrl)) {
        headers['Authorization'] = `Bearer ${idToken}`;
      }
      const res = await fetch(segment.url, { headers });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();

      const folder = `${sanitizeStorageSegment(examId || 'EXAM')}/${sanitizeStorageSegment(studentNdid || 'STUDENT')}`;
      const segNum = String((segment.index ?? i) + 1).padStart(3, '0');
      const fileName = `doan_${segNum}_${segment.hasViolation ? 'VI_PHAM_' : ''}${segment.durationSec || 45}s.webm`;
      zip.file(`${folder}/${fileName}`, blob);
      downloadedCount += 1;
    } catch {
      failedCount += 1;
    }
  }

  if (downloadedCount === 0) {
    return { downloadedCount: 0, failedCount };
  }

  onProgress?.(items.length, items.length, 'Đang nén thành tệp .zip...');
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const blobUrl = URL.createObjectURL(zipBlob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = zipFileName.endsWith('.zip') ? zipFileName : `${zipFileName}.zip`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);

  return { downloadedCount, failedCount };
}

/**
 * Chụp 1 khung hình WebP siêu nhẹ (240x180, ~5-8KB) để truyền trực tiếp khi giáo viên đang mở xem.
 */
export function captureLightweightPreviewFrame(video: HTMLVideoElement | null): string | null {
  try {
    if (!video || video.readyState < 2) return null;
    const canvas = document.createElement('canvas');
    canvas.width = 240;
    canvas.height = 180;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, 240, 180);
    return canvas.toDataURL('image/webp', 0.48);
  } catch {
    return null;
  }
}
