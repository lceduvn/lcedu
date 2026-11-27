/**
 * lcaiSyncService.ts — Dịch vụ Đồng bộ Cuộc trò chuyện LCAI Đa Thiết bị (Cross-Device Cloud Sync)
 * 
 * Tính năng:
 * 1. Lưu trữ và đồng bộ hóa đám mây Firestore theo tài khoản người dùng (CodeID: users/{codeId}/lcai_chats/{sessionId}).
 * 2. Lưu đệm cục bộ (localStorage cache) với khóa riêng biệt theo từng CodeID, đảm bảo mở tức thì không giật lag.
 * 3. Lắng nghe thay đổi thời gian thực (realtime onSnapshot) để cập nhật liên thiết bị (máy tính, điện thoại, máy tính bảng).
 * 4. Tự động di chuyển (migrate) các cuộc trò chuyện đã có sẵn ở máy cục bộ lên đám mây ngay khi người dùng đăng nhập.
 * 5. Sanitize dữ liệu bảo vệ Zero-Error trước khi ghi vào Firestore.
 */

import { getFirebaseCore, sanitizeFirestorePayload, getCurrentAuthIdentity } from './lcDatabaseService';

export interface LCAIMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: number;
}

export interface LCAIChatSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: LCAIMessage[];
  authorCodeId?: string;
  authorUid?: string;
  authorLcid?: string;
}

export type LCAISyncStatus = 'idle' | 'syncing' | 'synced' | 'offline' | 'guest';

const BASE_STORAGE_KEY = 'lcai_chat_sessions_v2';

/**
 * Trả về khóa localStorage tương ứng với từng tài khoản (CodeID)
 */
export function getLCAIStorageKey(codeId?: string | null): string {
  if (codeId && codeId.trim() && codeId !== 'guest') {
    return `${BASE_STORAGE_KEY}_${codeId.trim()}`;
  }
  return BASE_STORAGE_KEY;
}

/**
 * Đọc lịch sử trò chuyện từ bộ nhớ cục bộ
 */
export function loadLocalLCAISessions(codeId?: string | null): LCAIChatSession[] {
  try {
    const key = getLCAIStorageKey(codeId);
    let raw = localStorage.getItem(key);

    // Nếu người dùng có CodeID nhưng khóa theo CodeID chưa có dữ liệu, thử đọc từ khóa chung cũ để kế thừa
    if (!raw && codeId) {
      raw = localStorage.getItem(BASE_STORAGE_KEY);
    }

    if (raw) {
      const parsed: LCAIChatSession[] = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((s) => ({
          ...s,
          messages: Array.isArray(s.messages) ? s.messages : [],
        }));
      }
    }
  } catch (err) {
    console.warn('[LCAI Sync] Lỗi đọc cache cục bộ:', err);
  }
  return [];
}

/**
 * Lưu lịch sử trò chuyện vào bộ nhớ cục bộ
 */
export function saveLocalLCAISessions(codeId: string | null | undefined, sessions: LCAIChatSession[]) {
  try {
    const key = getLCAIStorageKey(codeId);
    localStorage.setItem(key, JSON.stringify(sessions));
  } catch (err) {
    console.warn('[LCAI Sync] Lỗi lưu cache cục bộ:', err);
  }
}

/**
 * Lưu hoặc cập nhật một phiên trò chuyện lên Firestore (users/{codeId}/lcai_chats/{sessionId})
 */
export async function syncSessionToCloud(
  codeId: string,
  session: LCAIChatSession
): Promise<void> {
  if (!codeId || !session?.id) return;

  try {
    const { db, fs } = await getFirebaseCore();
    if (!db || !fs) {
      console.warn('[LCAI Sync] Firestore chưa sẵn sàng, lưu cục bộ dự phòng.');
      return;
    }

    const identity = getCurrentAuthIdentity();
    const cleanMessages = (session.messages || []).map((m) => ({
      id: String(m.id || Date.now()),
      sender: m.sender === 'user' ? 'user' : 'assistant',
      text: typeof m.text === 'string' ? m.text : String(m.text || ''),
      timestamp: Number(m.timestamp) || Date.now(),
    }));

    const rawPayload = {
      id: session.id,
      title: session.title || 'Cuộc trò chuyện mới',
      createdAt: Number(session.createdAt) || Date.now(),
      updatedAt: Number(session.updatedAt) || Date.now(),
      messages: cleanMessages,
      authorCodeId: codeId,
      authorUid: identity.authUid || codeId,
      authorLcid: identity.lcid || codeId,
    };

    const payload = sanitizeFirestorePayload(rawPayload);
    const docRef = fs.doc(db, 'users', codeId, 'lcai_chats', session.id);
    await fs.setDoc(docRef, payload, { merge: true });
  } catch (err) {
    console.warn('[LCAI Sync] Không thể đồng bộ phiên lên Firestore:', err);
  }
}

/**
 * Xóa một phiên trò chuyện khỏi Firestore
 */
export async function deleteSessionFromCloud(
  codeId: string,
  sessionId: string
): Promise<void> {
  if (!codeId || !sessionId) return;

  try {
    const { db, fs } = await getFirebaseCore();
    if (!db || !fs) return;

    const docRef = fs.doc(db, 'users', codeId, 'lcai_chats', sessionId);
    await fs.deleteDoc(docRef);
  } catch (err) {
    console.warn('[LCAI Sync] Lỗi xóa phiên trên Firestore:', err);
  }
}

/**
 * Tải tất cả các phiên hiện có cục bộ lên đám mây khi tài khoản đám mây còn trống
 */
export async function migrateLocalSessionsToCloud(
  codeId: string,
  localSessions: LCAIChatSession[]
): Promise<void> {
  if (!codeId || !Array.isArray(localSessions) || localSessions.length === 0) return;

  try {
    for (const session of localSessions) {
      await syncSessionToCloud(codeId, session);
    }
  } catch (err) {
    console.warn('[LCAI Sync] Lỗi migrate dữ liệu lên đám mây:', err);
  }
}

/**
 * Lắng nghe thay đổi các cuộc trò chuyện trên Firestore theo thời gian thực (onSnapshot)
 * Đồng bộ giữa các thiết bị đang mở đồng thời
 */
export async function subscribeLCAIChatSessions(
  codeId: string,
  onUpdate: (sessions: LCAIChatSession[]) => void,
  onStatusChange?: (status: LCAISyncStatus) => void
): Promise<() => void> {
  if (!codeId || codeId === 'guest') {
    onStatusChange?.('guest');
    return () => {};
  }

  onStatusChange?.('syncing');

  try {
    const { db, fs } = await getFirebaseCore();
    if (!db || !fs) {
      onStatusChange?.('offline');
      return () => {};
    }

    const chatsCol = fs.collection(db, 'users', codeId, 'lcai_chats');
    const q = fs.query(chatsCol, fs.orderBy('updatedAt', 'desc'), fs.limit(50));

    let isInitialLoad = true;

    const unsubscribe = fs.onSnapshot(
      q,
      async (snapshot: any) => {
        const cloudSessions: LCAIChatSession[] = snapshot.docs.map((docSnap: any) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            title: data.title || 'Cuộc trò chuyện',
            createdAt: data.createdAt || Date.now(),
            updatedAt: data.updatedAt || Date.now(),
            messages: Array.isArray(data.messages) ? data.messages : [],
            authorCodeId: data.authorCodeId,
            authorUid: data.authorUid,
            authorLcid: data.authorLcid,
          };
        });

        // Nếu lần đầu tải và đám mây hoàn toàn rỗng, kiểm tra xem máy cục bộ có phiên cũ để migrate lên không
        if (isInitialLoad && cloudSessions.length === 0) {
          const local = loadLocalLCAISessions(codeId);
          if (local.length > 0) {
            await migrateLocalSessionsToCloud(codeId, local);
            onUpdate(local);
            onStatusChange?.('synced');
            isInitialLoad = false;
            return;
          }
        }

        isInitialLoad = false;
        onUpdate(cloudSessions);
        onStatusChange?.('synced');
      },
      (err: any) => {
        console.warn('[LCAI Sync] onSnapshot orderBy lỗi, thử truy vấn thông thường:', err);
        // Fallback truy vấn không orderBy nếu chưa có chỉ mục composite
        try {
          const fallbackCol = fs.collection(db, 'users', codeId, 'lcai_chats');
          const fallbackUnsub = fs.onSnapshot(
            fallbackCol,
            (snap: any) => {
              const sessions: LCAIChatSession[] = snap.docs.map((d: any) => ({
                id: d.id,
                ...d.data(),
                messages: Array.isArray(d.data().messages) ? d.data().messages : [],
              }));
              sessions.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
              onUpdate(sessions);
              onStatusChange?.('synced');
            },
            (fallbackErr: any) => {
              console.error('[LCAI Sync] Lỗi lắng nghe Firestore:', fallbackErr);
              onStatusChange?.('offline');
            }
          );
          return fallbackUnsub;
        } catch (_) {
          onStatusChange?.('offline');
        }
      }
    );

    return () => {
      try {
        if (typeof unsubscribe === 'function') {
          unsubscribe();
        }
      } catch (_) {}
    };
  } catch (err) {
    console.warn('[LCAI Sync] Khởi tạo kết nối lắng nghe thất bại:', err);
    onStatusChange?.('offline');
    return () => {};
  }
}
