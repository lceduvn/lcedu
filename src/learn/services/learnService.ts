import type { LearnLesson, LearnLessonComment } from '../types';
import { getFirebaseInstance, ensureAuthReady, sanitizeForFirestore } from '../../admin/edu/services/firebaseService';
import { saveBlobToStore, getBlobFromStore } from '../../utils/blobStore';
import { uploadFileToCloudChunks, downloadFileFromCloudChunks } from '../../utils/cloudFileStorage';

// Module nạp động Firestore SDK
async function getFirestoreModules() {
  const { db, auth } = await getFirebaseInstance();
  const fs = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );
  return { db, auth, fs };
}

// Không sử dụng dữ liệu giả (Tuân thủ tuyệt đối quy định không tạo thông tin ảo)
export const SAMPLE_LESSONS: LearnLesson[] = [];

export async function fetchLearnLessons(): Promise<LearnLesson[]> {
  try {
    const { db, fs } = await getFirestoreModules();
    if (!db || !fs) return [];

    const lessonsCol = fs.collection(db, 'learn_lessons');
    const q = fs.query(lessonsCol, fs.orderBy('updatedAt', 'desc'), fs.limit(60));
    const snapshot = await fs.getDocs(q);

    if (snapshot.empty) {
      // Đọc thêm từ local storage nếu có
      try {
        const local = JSON.parse(localStorage.getItem('lc_local_lessons') || '[]');
        if (local.length > 0) return local;
      } catch (_) {}
      return [];
    }

    const list: LearnLesson[] = snapshot.docs.map((d: any) => ({
      id: d.id,
      ...d.data(),
    }));

    return list;
  } catch (err) {
    console.warn('[LearnService] Lỗi khi tải danh sách bài học Firestore:', err);
    try {
      const local = JSON.parse(localStorage.getItem('lc_local_lessons') || '[]');
      if (local.length > 0) return local;
    } catch (_) {}
    return [];
  }
}

export async function fetchLessonById(id: string): Promise<LearnLesson | null> {
  // 1. Ưu tiên tìm trên Firestore (nguồn dữ liệu chính thức)
  let lesson: LearnLesson | null = null;
  try {
    const { db, fs } = await getFirestoreModules();
    if (db && fs) {
      const docRef = fs.doc(db, 'learn_lessons', id);
      const snap = await fs.getDoc(docRef);
      if (snap.exists()) {
        lesson = { id: snap.id, ...snap.data() } as LearnLesson;
      }
    }
  } catch (err) {
    console.warn('[LearnService] Lỗi tìm bài học Firestore:', err);
  }

  // 2. Fallback: Tìm trong localStorage (chỉ khi Firestore không có)
  if (!lesson) {
    try {
      const local = JSON.parse(localStorage.getItem('lc_local_lessons') || '[]');
      const foundLocal = local.find((l: any) => l.id === id);
      if (foundLocal) lesson = foundLocal;
    } catch (_) {}
  }

  // 3. Khôi phục nội dung tệp Data URL:
  // Ưu tiên 1: Tải trực tiếp từ Đám mây Firestore Distributed Chunks (áp dụng cho mọi máy/thiết bị)
  if (lesson && lesson.originalDocument) {
    const rawUrl = lesson.originalDocument.fileUrl || '';
    const chunkCount = (lesson.originalDocument as any).chunkCount;
    if (rawUrl.startsWith('cloud_chunk:') || rawUrl === 'firestore_chunks:originalDocument' || (chunkCount && chunkCount > 0 && rawUrl.includes('originalDocument'))) {
      try {
        const fullDataUrl = await downloadFileFromCloudChunks('learn_lessons', lesson.id, chunkCount || 1);
        if (fullDataUrl) {
          lesson.originalDocument.fileUrl = fullDataUrl;
        }
      } catch (cloudErr) {
        console.warn('[LearnService] Lỗi nạp tệp từ Cloud Chunks:', cloudErr);
      }
    } else if (rawUrl === 'idb:originalDocument') {
      // Ưu tiên 2 (dự phòng cục bộ của tác giả nếu chưa sync)
      try {
        const cached = await getBlobFromStore(`learn_${lesson.id}`);
        if (cached?.dataUrl) {
          lesson.originalDocument.fileUrl = cached.dataUrl;
        }
      } catch (_) {}
    }
  }

  return lesson;
}

// Tạo mã định danh bài học ngắn gọn 6 ký tự ngẫu nhiên (chuẩn slug tương tự exam)
export function generateShortLearnId(length = 6): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let res = '';
  for (let i = 0; i < length; i++) {
    res += chars[Math.floor(Math.random() * chars.length)];
  }
  return res;
}

export async function saveLearnLesson(lesson: LearnLesson): Promise<string> {
  const lessonId = lesson.id ? lesson.id.trim().toLowerCase() : generateShortLearnId();
  
  // LƯU TRỮ TRỰC TIẾP LÊN ĐÁM MÂY FIRESTORE DISTRIBUTED CHUNKS NẾU TỆP LỚN (> 500KB)
  let firestoreOriginalDoc = lesson.originalDocument ? { ...lesson.originalDocument } : undefined;
  if (lesson.originalDocument?.fileUrl && lesson.originalDocument.fileUrl.startsWith('data:')) {
    const dataLen = lesson.originalDocument.fileUrl.length;
    // Nếu tệp lớn hơn 500KB, lưu trực tiếp lên Cloud Chunks Firestore để mọi máy đều đọc được
    if (dataLen > 500 * 1024) {
      try {
        const cloudMeta = await uploadFileToCloudChunks(
          'learn_lessons',
          lessonId,
          lesson.originalDocument.fileUrl,
          lesson.originalDocument.fileName,
          lesson.originalDocument.fileType,
          lesson.originalDocument.fileSize || dataLen
        );
        firestoreOriginalDoc = {
          ...lesson.originalDocument,
          fileUrl: cloudMeta.fileUrl,
          chunkCount: cloudMeta.chunkCount,
        };
      } catch (cloudUploadErr) {
        console.warn('[LearnService] Không thể lưu Cloud Chunks, dùng fallback an toàn:', cloudUploadErr);
        // Fallback lưu IndexedDB cục bộ của máy soạn
        try {
          await saveBlobToStore(
            `learn_${lessonId}`,
            lesson.originalDocument.fileUrl,
            lesson.originalDocument.fileName,
            lesson.originalDocument.fileType,
            lesson.originalDocument.fileSize || dataLen
          );
          firestoreOriginalDoc = {
            ...lesson.originalDocument,
            fileUrl: 'idb:originalDocument',
          };
        } catch (_) {}
      }
    }
  }

  const payload = {
    ...lesson,
    originalDocument: firestoreOriginalDoc,
    id: lessonId,
    updatedAt: Date.now(),
  };

  // 1. Đảm bảo Firebase Auth đã sẵn sàng trước khi ghi Firestore
  await ensureAuthReady();

  // 2. Lưu lên Cloud Firestore (ưu tiên — nguồn dữ liệu chính thức)
  try {
    const { db, fs } = await getFirestoreModules();
    if (!db || !fs) throw new Error('Firestore chưa sẵn sàng');
    const docRef = fs.doc(db, 'learn_lessons', lessonId);
    const cleanPayload = sanitizeForFirestore(payload);
    await fs.setDoc(docRef, cleanPayload, { merge: true });
  } catch (dbErr) {
    console.error('[LearnService] Lưu Firestore thất bại:', dbErr);
    throw dbErr;
  }

  // 3. Đồng bộ LocalStorage để hỗ trợ offline (lược bỏ data URL lớn để không gây crash 5MB)
  try {
    const offlinePayload = {
      ...payload,
      originalDocument: firestoreOriginalDoc?.fileUrl?.startsWith('data:')
        ? { ...firestoreOriginalDoc, fileUrl: 'idb:originalDocument' }
        : firestoreOriginalDoc,
    };
    const local = JSON.parse(localStorage.getItem('lc_local_lessons') || '[]');
    const idx = local.findIndex((l: any) => l.id === lessonId);
    if (idx >= 0) {
      local[idx] = offlinePayload;
    } else {
      local.unshift(offlinePayload);
    }
    localStorage.setItem('lc_local_lessons', JSON.stringify(local));
  } catch (localErr) {
    console.warn('[LearnService] Không thể lưu LocalStorage:', localErr);
  }

  return lessonId;
}

export async function fetchLessonComments(lessonId: string): Promise<LearnLessonComment[]> {
  try {
    const { db, fs } = await getFirestoreModules();
    if (!db || !fs) {
      const stored = localStorage.getItem(`lc_comments_${lessonId}`);
      return stored ? JSON.parse(stored) : [];
    }

    const commentsCol = fs.collection(db, 'learn_lessons', lessonId, 'comments');
    const q = fs.query(commentsCol, fs.orderBy('createdAt', 'desc'), fs.limit(40));
    const snap = await fs.getDocs(q);

    return snap.docs.map((d: any) => ({
      id: d.id,
      ...d.data(),
    }));
  } catch (e) {
    console.warn('[LearnService] Lỗi tải comment:', e);
    const stored = localStorage.getItem(`lc_comments_${lessonId}`);
    return stored ? JSON.parse(stored) : [];
  }
}

export async function addLessonComment(
  lessonId: string,
  comment: Omit<LearnLessonComment, 'id' | 'createdAt'>
): Promise<LearnLessonComment> {
  const item: LearnLessonComment = {
    ...comment,
    id: `cm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: Date.now(),
  };

  try {
    const { db, fs } = await getFirestoreModules();
    if (db && fs) {
      const docRef = fs.doc(db, 'learn_lessons', lessonId, 'comments', item.id);
      await fs.setDoc(docRef, item);
      return item;
    }
  } catch (e) {
    console.warn('[LearnService] Lưu Firestore comment thất bại, lưu local:', e);
  }

  // Fallback lưu local
  try {
    const key = `lc_comments_${lessonId}`;
    const list = JSON.parse(localStorage.getItem(key) || '[]');
    list.unshift(item);
    localStorage.setItem(key, JSON.stringify(list));
  } catch (_) {}

  return item;
}

export async function deleteLessonComment(
  lessonId: string,
  commentId: string
): Promise<boolean> {
  try {
    const { db, fs } = await getFirestoreModules();
    if (db && fs) {
      const docRef = fs.doc(db, 'learn_lessons', lessonId, 'comments', commentId);
      await fs.deleteDoc(docRef);
    }
  } catch (e) {
    console.warn('[LearnService] Xóa Firestore comment thất bại:', e);
  }

  try {
    const key = `lc_comments_${lessonId}`;
    const list = JSON.parse(localStorage.getItem(key) || '[]');
    const filtered = list.filter((c: any) => c.id !== commentId);
    localStorage.setItem(key, JSON.stringify(filtered));
  } catch (_) {}

  return true;
}

export async function updateLessonComment(
  lessonId: string,
  commentId: string,
  content: string
): Promise<boolean> {
  try {
    const { db, fs } = await getFirestoreModules();
    if (db && fs) {
      const docRef = fs.doc(db, 'learn_lessons', lessonId, 'comments', commentId);
      await fs.updateDoc(docRef, {
        content,
        updatedAt: Date.now(),
      });
    }
  } catch (e) {
    console.warn('[LearnService] Cập nhật Firestore comment thất bại:', e);
  }

  try {
    const key = `lc_comments_${lessonId}`;
    const list = JSON.parse(localStorage.getItem(key) || '[]');
    const idx = list.findIndex((c: any) => c.id === commentId);
    if (idx !== -1) {
      list[idx].content = content;
      list[idx].updatedAt = Date.now();
      localStorage.setItem(key, JSON.stringify(list));
    }
  } catch (_) {}

  return true;
}

/**
 * Duyệt bài học (Gắn nhãn Đạt chuẩn / Verified) - Dành riêng cho Quản trị viên
 */
export async function toggleLessonVerified(
  lessonId: string,
  currentVal: boolean,
  adminNdid: string
): Promise<boolean> {
  await ensureAuthReady();
  const { db, fs } = await getFirestoreModules();
  if (!db || !fs) throw new Error('Firestore chưa sẵn sàng.');

  const newVal = !currentVal;
  const docRef = fs.doc(db, 'learn_lessons', lessonId);
  await fs.updateDoc(docRef, {
    isVerified: newVal,
    verifiedAt: newVal ? fs.serverTimestamp() : null,
    verifiedBy: newVal ? adminNdid : null,
    updatedAt: Date.now(),
  });
  return newVal;
}

/**
 * Bật / tắt gắn thẻ Hot cho bài học
 */
export async function toggleLessonHot(
  lessonId: string,
  currentVal: boolean
): Promise<boolean> {
  await ensureAuthReady();
  const { db, fs } = await getFirestoreModules();
  if (!db || !fs) throw new Error('Firestore chưa sẵn sàng.');

  const newVal = !currentVal;
  const docRef = fs.doc(db, 'learn_lessons', lessonId);
  await fs.updateDoc(docRef, {
    isHot: newVal,
    updatedAt: Date.now(),
  });
  return newVal;
}

/**
 * Bật / tắt ẩn bài học khỏi cổng công khai
 */
export async function toggleLessonHidden(
  lessonId: string,
  targetHidden: boolean
): Promise<boolean> {
  await ensureAuthReady();
  const { db, fs } = await getFirestoreModules();
  if (!db || !fs) throw new Error('Firestore chưa sẵn sàng.');

  const docRef = fs.doc(db, 'learn_lessons', lessonId);
  await fs.updateDoc(docRef, {
    isHidden: targetHidden,
    updatedAt: Date.now(),
  });
  return targetHidden;
}

/**
 * Xóa bài học khỏi hệ thống
 */
export async function deleteLearnLesson(lessonId: string): Promise<void> {
  await ensureAuthReady();
  const { db, fs } = await getFirestoreModules();
  if (!db || !fs) throw new Error('Firestore chưa sẵn sàng.');

  const docRef = fs.doc(db, 'learn_lessons', lessonId);
  await fs.deleteDoc(docRef);

  // Xóa local fallback nếu có
  try {
    const local = JSON.parse(localStorage.getItem('lc_local_lessons') || '[]');
    const nextLocal = local.filter((l: any) => l.id !== lessonId);
    localStorage.setItem('lc_local_lessons', JSON.stringify(nextLocal));
  } catch (_) {}
}
