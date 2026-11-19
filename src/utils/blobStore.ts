/**
 * LC Edu — Offline & Local File Blob Store (IndexedDB)
 * 
 * Cho phép lưu trữ an toàn các tệp tài liệu lớn (DOCX, PDF, PPTX lên tới hàng chục MB)
 * trong cơ sở dữ liệu IndexedDB của trình duyệt mà không bị giới hạn 5MB của LocalStorage
 * và không bị giới hạn 1MB của Firestore document.
 */

const DB_NAME = 'lcedu_blob_store';
const STORE_NAME = 'blobs';
const DB_VERSION = 1;

let _dbPromise: Promise<IDBDatabase> | null = null;

function getBlobDB(): Promise<IDBDatabase> {
  if (_dbPromise) return _dbPromise;

  _dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      return reject(new Error('IndexedDB không được hỗ trợ trên môi trường này.'));
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onerror = () => {
      reject(request.error || new Error('Không thể mở IndexedDB.'));
    };
  });

  return _dbPromise;
}

export interface StoredBlobRecord {
  id: string;
  dataUrl: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  updatedAt: number;
}

/**
 * Lưu tệp Data URL vào IndexedDB
 */
export async function saveBlobToStore(
  id: string,
  dataUrl: string,
  fileName: string,
  fileType: string,
  fileSize: number
): Promise<void> {
  const db = await getBlobDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const record: StoredBlobRecord = {
      id,
      dataUrl,
      fileName,
      fileType,
      fileSize,
      updatedAt: Date.now(),
    };
    const req = store.put(record);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error || new Error('Lỗi ghi blob vào IndexedDB'));
  });
}

/**
 * Lấy tệp Data URL từ IndexedDB theo ID
 */
export async function getBlobFromStore(id: string): Promise<StoredBlobRecord | null> {
  try {
    const db = await getBlobDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(id);
      req.onsuccess = () => {
        resolve(req.result || null);
      };
      req.onerror = () => resolve(null);
    });
  } catch (_) {
    return null;
  }
}

/**
 * Xóa blob theo ID
 */
export async function removeBlobFromStore(id: string): Promise<void> {
  try {
    const db = await getBlobDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
    });
  } catch (_) {}
}
