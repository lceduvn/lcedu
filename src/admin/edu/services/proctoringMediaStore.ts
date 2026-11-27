/**
 * Lưu trữ tạm các chunk video/âm thanh giám sát vào IndexedDB theo examSessionId
 * giúp tránh mất dữ liệu khi đóng tab đột ngột và xử lý QuotaExceededError an toàn.
 */

const DB_NAME = 'lcedu_proctoring_media';
const STORE_NAME = 'chunks';
const DB_VERSION = 1;

interface ChunkRecord {
  id?: number;
  sessionId: string;
  createdAt: number;
  blob: Blob;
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

export async function cleanupOldProctoringMedia(maxAgeMs = 24 * 60 * 60 * 1000): Promise<void> {
  try {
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

export async function saveMediaChunk(sessionId: string, blob: Blob): Promise<void> {
  if (!sessionId || !blob || blob.size === 0) return;
  const writeOnce = async () => {
    const db = await openMediaDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const rec: ChunkRecord = { sessionId, createdAt: Date.now(), blob };
        store.add(rec);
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
      await cleanupOldProctoringMedia(2 * 60 * 60 * 1000);
      try {
        await writeOnce();
      } catch {
        // Bỏ qua nếu bộ nhớ thiết bị đã đầy hoàn toàn để không làm gián đoạn bài thi
      }
    }
  }
}

export async function exportAndDownloadSessionMedia(
  sessionId: string,
  evidenceId: string
): Promise<boolean> {
  if (!sessionId) return false;
  try {
    const db = await openMediaDb();
    const blobs: Blob[] = [];
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const idx = store.index('sessionId');
      const req = idx.getAll(IDBKeyRange.only(sessionId));
      req.onsuccess = () => {
        const rows = (req.result || []) as ChunkRecord[];
        rows.sort((a, b) => a.createdAt - b.createdAt);
        rows.forEach((r) => blobs.push(r.blob));
        resolve();
      };
      req.onerror = () => resolve();
    });

    if (blobs.length === 0) {
      db.close();
      return false;
    }

    const merged = new Blob(blobs, { type: 'video/webm' });
    const url = URL.createObjectURL(merged);
    const a = document.createElement('a');
    a.href = url;
    a.download = `LCEdu_Proctoring_${evidenceId || sessionId}.webm`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 10000);

    // Dọn dẹp chunk của phiên đã xuất
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const idx = store.index('sessionId');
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
    return true;
  } catch {
    return false;
  }
}
