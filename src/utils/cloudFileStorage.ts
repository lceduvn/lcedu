/**
 * LC Edu — Cloud File Storage Engine via Firestore Distributed Chunks
 * 
 * Tác dụng:
 *   • Lưu trữ tệp đề thi & bài học (DOCX, PDF, PPTX lên tới 25MB+) trực tiếp lên Đám mây LC Edu (Cloud Firestore)
 *   • KHÔNG phụ thuộc vào bộ nhớ cục bộ (Cache / LocalStorage / IndexedDB) của máy người tạo.
 *   • Mọi thiết bị khác (học sinh, giáo viên khác, máy lạ) đều truy xuất tệp gốc trực tiếp qua Cloud Firestore.
 *   • Tự động chia tệp Data URL thành các block nhỏ (~450KB) lưu vào subcollection `file_chunks`,
 *     hoàn toàn không bao giờ vi phạm giới hạn 1MiB document của Firestore.
 */

import { getFirebaseInstance } from '../admin/edu/services/firebaseService';

const CHUNK_SIZE = 450 * 1024; // 450KB per chunk an toàn cho Firestore

export interface CloudFileMetadata {
  fileUrl: string;
  fileName: string;
  fileType: 'pdf' | 'docx' | 'pptx' | 'doc' | 'ppt' | 'image';
  fileSize: number;
  chunkCount: number;
  storageMode: 'firestore_chunks' | 'direct_url';
}

/**
 * Tải tệp lên đám mây Firestore dưới dạng các chunks phân tán
 * @param parentCollection 'learn_lessons' | 'quizzes'
 * @param parentDocId ID của bài học hoặc đề thi
 * @param dataUrl Base64 Data URL của tệp
 * @param fileName Tên tệp
 * @param fileType Loại tệp
 * @param fileSize Kích thước tệp (bytes)
 */
export async function uploadFileToCloudChunks(
  parentCollection: 'learn_lessons' | 'quizzes',
  parentDocId: string,
  dataUrl: string,
  fileName: string,
  fileType: 'pdf' | 'docx' | 'pptx' | 'doc' | 'ppt' | 'image',
  fileSize: number,
  onProgress?: (percent: number, text: string) => void
): Promise<CloudFileMetadata> {
  const { db } = await getFirebaseInstance();
  if (!db) throw new Error('Cơ sở dữ liệu đám mây chưa sẵn sàng.');

  const { doc, setDoc } = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );

  const cleanId = parentDocId.trim();
  const totalLength = dataUrl.length;
  const chunkCount = Math.ceil(totalLength / CHUNK_SIZE);

  if (onProgress) onProgress(10, `Đang chuẩn bị lưu trữ ${chunkCount} khối dữ liệu lên đám mây...`);

  const parentRef = doc(db, parentCollection, cleanId);

  for (let i = 0; i < chunkCount; i++) {
    const start = i * CHUNK_SIZE;
    const end = Math.min(totalLength, start + CHUNK_SIZE);
    const chunkString = dataUrl.substring(start, end);

    const chunkRef = doc(parentRef, 'file_chunks', `chunk_${i}`);
    await setDoc(chunkRef, {
      index: i,
      data: chunkString,
      updatedAt: Date.now(),
    });

    const percent = Math.round(10 + ((i + 1) / chunkCount) * 85);
    if (onProgress) {
      onProgress(percent, `Đang đồng bộ khối ${i + 1}/${chunkCount} lên đám mây...`);
    }
  }

  if (onProgress) onProgress(100, 'Đã lưu trữ tệp lên đám mây thành công!');

  return {
    fileUrl: `cloud_chunk:${parentCollection}/${cleanId}`,
    fileName,
    fileType,
    fileSize,
    chunkCount,
    storageMode: 'firestore_chunks',
  };
}

/**
 * Tải tệp trực tiếp từ các khối trên đám mây Firestore về máy khách
 * Hoạt động trên MỌI MÁY / TRÌNH DUYỆT mà không cần cache cục bộ
 */
export async function downloadFileFromCloudChunks(
  parentCollection: 'learn_lessons' | 'quizzes',
  parentDocId: string,
  chunkCount: number,
  onProgress?: (percent: number) => void
): Promise<string> {
  const { db } = await getFirebaseInstance();
  if (!db) throw new Error('Không thể kết nối cơ sở dữ liệu đám mây.');

  const { doc, getDoc } = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );

  const cleanId = parentDocId.trim();
  const parentRef = doc(db, parentCollection, cleanId);

  const chunkPromises: Promise<string>[] = [];

  for (let i = 0; i < chunkCount; i++) {
    const chunkRef = doc(parentRef, 'file_chunks', `chunk_${i}`);
    chunkPromises.push(
      getDoc(chunkRef).then((snap: any) => {
        if (!snap.exists()) {
          throw new Error(`Thiếu dữ liệu khối ${i} của tệp trên đám mây.`);
        }
        return snap.data().data as string;
      })
    );
  }

  const chunks = await Promise.all(chunkPromises);
  if (onProgress) onProgress(100);

  return chunks.join('');
}
