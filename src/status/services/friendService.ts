/**
 * friendService.ts — Dịch vụ Theo dõi / Kết bạn & Nhắn tin riêng LC Edu
 *
 * Firestore schema:
 *   friendships/{sortedId}  — sortedId = [codeId1, codeId2].sort().join('_')
 *     { from, to, status: 'pending'|'accepted'|'rejected', authorUid, creatorUid, createdAt, updatedAt }
 *
 *   direct_messages/{chatId}/messages/{msgId}
 *     chatId = [codeId1, codeId2].sort().join('_')
 *     { senderCodeId, senderLcid, authorUid, text, createdAt }
 *
 * Lưu trữ theo CodeID (không dùng LCID làm key Firestore).
 * Hiển thị ra UI bằng LCID (RAW STRING, không tự thêm @).
 */
import { getFirebaseCore, sanitizeFirestorePayload } from '../../services/lcDatabaseService';
import { sendInteractionNotification } from '../../services/notificationService';

async function getFs() {
  const { auth, db, fs } = await getFirebaseCore();
  return { auth, db, fs };
}

/** Tạo friendshipId từ 2 codeId (sort để nhất quán) */
export function makeFriendshipId(a: string, b: string): string {
  return [a, b].sort().join('_');
}

/** Tạo chatId từ 2 codeId (sort để nhất quán) */
export function makeChatId(a: string, b: string): string {
  return [a, b].sort().join('_');
}

export type FriendshipStatus = 'none' | 'pending_sent' | 'pending_received' | 'accepted' | 'rejected';

export interface FriendshipDoc {
  from: string;
  to: string;
  status: 'pending' | 'accepted' | 'rejected';
  authorUid?: string;
  creatorUid?: string;
  createdAt: number;
  updatedAt: number;
}

export interface DirectMessage {
  id: string;
  senderCodeId: string;
  senderLcid: string;
  text: string;
  createdAt: number;
}

/** Kiểm tra trạng thái friendship giữa myCodeId và otherCodeId */
export async function getFriendshipStatus(
  myCodeId: string,
  otherCodeId: string
): Promise<{ status: FriendshipStatus; docId: string | null }> {
  if (!myCodeId || !otherCodeId || myCodeId === otherCodeId) {
    return { status: 'none', docId: null };
  }
  try {
    const { auth, db, fs } = await getFs();
    if (!db) return { status: 'none', docId: null };
    const docId = makeFriendshipId(myCodeId, otherCodeId);
    let snap: any;
    try {
      snap = await fs.getDoc(fs.doc(db, 'friendships', docId));
    } catch (readErr: any) {
      if (auth?.currentUser && typeof auth.currentUser.getIdToken === 'function') {
        try {
          await auth.currentUser.getIdToken(true);
          snap = await fs.getDoc(fs.doc(db, 'friendships', docId));
        } catch (_) {
          throw readErr;
        }
      } else {
        throw readErr;
      }
    }

    if (!snap || !snap.exists()) return { status: 'none', docId };
    const data = snap.data() as FriendshipDoc;
    if (data.status === 'accepted') return { status: 'accepted', docId };
    if (data.status === 'rejected') return { status: 'none', docId };
    // pending
    if (data.from === myCodeId) return { status: 'pending_sent', docId };
    return { status: 'pending_received', docId };
  } catch (e) {
    console.error('[friendService] getFriendshipStatus error:', e);
    return { status: 'none', docId: null };
  }
}

/** Gửi yêu cầu theo dõi / kết bạn */
export async function sendFriendRequest(fromCodeId: string, toCodeId: string): Promise<void> {
  const { auth, db, fs } = await getFs();
  if (!db) throw new Error('DB unavailable');
  const docId = makeFriendshipId(fromCodeId, toCodeId);
  const payload = sanitizeFirestorePayload({
    from: fromCodeId,
    to: toCodeId,
    authorUid: auth?.currentUser?.uid || null,
    creatorUid: auth?.currentUser?.uid || null,
    status: 'pending',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  });

  try {
    await fs.setDoc(fs.doc(db, 'friendships', docId), payload);
    sendInteractionNotification({
      recipientLcidOrCodeId: toCodeId,
      title: 'Lời mời kết bạn',
      message: 'Bạn có một lời mời kết bạn mới trên Status LC.',
      link: '/status',
      author: 'Status LC',
    }).catch(() => {});
  } catch (err: any) {
    if (auth?.currentUser && typeof auth.currentUser.getIdToken === 'function') {
      try {
        await auth.currentUser.getIdToken(true);
        await fs.setDoc(fs.doc(db, 'friendships', docId), payload);
        return;
      } catch (retryErr) {
        throw retryErr;
      }
    }
    throw err;
  }
}

/** Chấp nhận yêu cầu theo dõi / kết bạn */
export async function acceptFriendRequest(fromCodeId: string, toCodeId: string): Promise<void> {
  const { auth, db, fs } = await getFs();
  if (!db) throw new Error('DB unavailable');
  const docId = makeFriendshipId(fromCodeId, toCodeId);
  const payload = sanitizeFirestorePayload({
    status: 'accepted',
    updatedAt: Date.now(),
    authorUid: auth?.currentUser?.uid || null,
  });

  try {
    await fs.updateDoc(fs.doc(db, 'friendships', docId), payload);
    sendInteractionNotification({
      recipientLcidOrCodeId: fromCodeId,
      title: 'Chấp nhận kết bạn',
      message: 'Lời mời kết bạn của bạn đã được chấp nhận!',
      link: '/status',
      author: 'Status LC',
    }).catch(() => {});
  } catch (err: any) {
    if (auth?.currentUser && typeof auth.currentUser.getIdToken === 'function') {
      try {
        await auth.currentUser.getIdToken(true);
        await fs.updateDoc(fs.doc(db, 'friendships', docId), payload);
        return;
      } catch (retryErr) {
        throw retryErr;
      }
    }
    throw err;
  }
}

/** Hủy yêu cầu hoặc hủy kết bạn / bỏ theo dõi */
export async function removeFriendship(codeId1: string, codeId2: string): Promise<void> {
  const { auth, db, fs } = await getFs();
  if (!db) throw new Error('DB unavailable');
  const docId = makeFriendshipId(codeId1, codeId2);

  try {
    await fs.deleteDoc(fs.doc(db, 'friendships', docId));
  } catch (err: any) {
    if (auth?.currentUser && typeof auth.currentUser.getIdToken === 'function') {
      try {
        await auth.currentUser.getIdToken(true);
        await fs.deleteDoc(fs.doc(db, 'friendships', docId));
        return;
      } catch (retryErr) {
        throw retryErr;
      }
    }
    throw err;
  }
}

/** Lắng nghe danh sách bạn bè / người theo dõi đã accepted */
export async function subscribeFriends(
  myCodeId: string,
  callback: (friends: { codeId: string }[]) => void
): Promise<() => void> {
  if (!myCodeId) { callback([]); return () => {}; }
  const { db, fs } = await getFs();
  if (!db) { callback([]); return () => {}; }

  const col = fs.collection(db, 'friendships');
  // Lắng nghe cả 2 chiều (from=me hoặc to=me)
  const q1 = fs.query(col, fs.where('from', '==', myCodeId), fs.where('status', '==', 'accepted'));
  const q2 = fs.query(col, fs.where('to', '==', myCodeId), fs.where('status', '==', 'accepted'));

  const friends = new Map<string, boolean>();
  let u1: (() => void) | null = null;
  let u2: (() => void) | null = null;

  const notify = () => {
    callback(Array.from(friends.keys()).map((codeId) => ({ codeId })));
  };

  u1 = fs.onSnapshot(q1, (snap: any) => {
    snap.docs.forEach((d: any) => {
      const data = d.data();
      friends.set(data.to, true);
    });
    notify();
  });

  u2 = fs.onSnapshot(q2, (snap: any) => {
    snap.docs.forEach((d: any) => {
      const data = d.data();
      friends.set(data.from, true);
    });
    notify();
  });

  return () => {
    u1?.();
    u2?.();
  };
}

/** Lắng nghe tin nhắn trong 1 cuộc chat */
export async function subscribeDirectMessages(
  myCodeId: string,
  otherCodeId: string,
  callback: (msgs: DirectMessage[]) => void
): Promise<() => void> {
  if (!myCodeId || !otherCodeId) { callback([]); return () => {}; }
  const { db, fs } = await getFs();
  if (!db) { callback([]); return () => {}; }

  const chatId = makeChatId(myCodeId, otherCodeId);
  const col = fs.collection(db, 'direct_messages', chatId, 'messages');
  const q = fs.query(col, fs.orderBy('createdAt', 'asc'), fs.limitToLast(80));

  const unsub = fs.onSnapshot(q, (snap: any) => {
    const msgs: DirectMessage[] = snap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
    callback(msgs);
  });
  return unsub;
}

/** Gửi tin nhắn */
export async function sendDirectMessage(
  fromCodeId: string,
  fromLcid: string,
  toCodeId: string,
  text: string
): Promise<void> {
  if (!text.trim()) return;
  const { auth, db, fs } = await getFs();
  if (!db) throw new Error('DB unavailable');
  const chatId = makeChatId(fromCodeId, toCodeId);
  const col = fs.collection(db, 'direct_messages', chatId, 'messages');
  await fs.addDoc(col, sanitizeFirestorePayload({
    senderCodeId: fromCodeId,
    senderLcid: fromLcid,
    authorUid: auth?.currentUser?.uid || null,
    text: text.trim(),
    createdAt: Date.now(),
  }));
}
