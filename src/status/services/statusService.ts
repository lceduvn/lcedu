import type { StatusPost, StatusComment, StatusUserProfile, PublicProfileConfig } from '../types';
import { getFirebaseCore, sanitizeFirestorePayload, getCurrentAuthIdentity } from '../../services/lcDatabaseService';
import { executeLCAIQuery } from './lcaiBrainService';
import { sendInteractionNotification } from '../../services/notificationService';

export function cleanFirestoreData<T>(obj: T): T {
  return sanitizeFirestorePayload(obj);
}

async function getFirestoreModules() {
  return await getFirebaseCore();
}

/**
 * Lắng nghe bảng tin Status LC theo thời gian thực
 */
export async function subscribeStatusPosts(
  callback: (posts: StatusPost[]) => void,
  authorFilterLcid?: string
): Promise<() => void> {
  const { db, fs } = await getFirestoreModules();
  if (!db) {
    callback([]);
    return () => {};
  }

  const postsCol = fs.collection(db, 'status_posts');
  const q = fs.query(postsCol, fs.orderBy('createdAt', 'desc'), fs.limit(60));

  const unsubscribe = fs.onSnapshot(
    q,
    (snapshot: any) => {
      let list: StatusPost[] = snapshot.docs.map((docSnap: any) => ({
        id: docSnap.id,
        ...docSnap.data(),
      }));

      // Nếu cần lọc theo tác giả LCID cho trang cá nhân
      if (authorFilterLcid) {
        const target = authorFilterLcid.trim().toLowerCase();
        list = list.filter(
          (p) =>
            (p.authorLcid && p.authorLcid.toLowerCase() === target) ||
            (p.authorCodeId && p.authorCodeId.toLowerCase() === target)
        );
      }

      callback(list);
    },
    (err: any) => {
      console.warn('[StatusService] Lỗi lắng nghe status_posts:', err);
      // Fallback query không orderBy nếu chưa có index
      const fallbackQuery = fs.query(postsCol, fs.limit(60));
      fs.onSnapshot(fallbackQuery, (snap: any) => {
        let fallbackList: StatusPost[] = snap.docs.map((docSnap: any) => ({
          id: docSnap.id,
          ...docSnap.data(),
        }));
        fallbackList.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        if (authorFilterLcid) {
          const target = authorFilterLcid.trim().toLowerCase();
          fallbackList = fallbackList.filter(
            (p) =>
              (p.authorLcid && p.authorLcid.toLowerCase() === target) ||
              (p.authorCodeId && p.authorCodeId.toLowerCase() === target)
          );
        }
        callback(fallbackList);
      });
    }
  );

  return unsubscribe;
}

/**
 * Tạo bài viết mới trên Status LC
 * Nếu nội dung có tag @LCAI → tự động kích hoạt LCAI trả lời như 1 comment đặc biệt
 */
export async function createStatusPost(
  postInput: Omit<StatusPost, 'id' | 'likesCount' | 'sharesCount' | 'commentsCount' | 'createdAt'>
): Promise<string> {
  const { db, auth, fs } = await getFirestoreModules();
  if (!db) throw new Error('Không thể kết nối cơ sở dữ liệu Firestore.');

  const postId = `post_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const postRef = fs.doc(db, 'status_posts', postId);

  const identity = getCurrentAuthIdentity();
  const authUid = auth?.currentUser?.uid || identity.authUid || (postInput as any).authorUid || postInput.authorCodeId;

  const payload: StatusPost = {
    ...postInput,
    id: postId,
    authorUid: authUid,
    likes: {},
    likesCount: 0,
    sharesCount: 0,
    commentsCount: 0,
    viewsCount: 0,
    createdAt: Date.now(),
  };

  await fs.setDoc(postRef, cleanFirestoreData(payload));

  // Nếu nội dung bài viết có tag @lcai hoặc @LCAI → LCAI trả lời bài viết như một comment đặc biệt
  const hasLCAITagInPost = /(?:^|\s|[@＠])(?:lcai|LCAI)\b/i.test(postInput.content) || /[@＠]lcai\b/i.test(postInput.content);
  if (hasLCAITagInPost) {
    triggerLCAIPostBodyReply(postId, payload).catch((err) => {
      console.warn('[LCAI] Lỗi khi LCAI trả lời bài viết:', err);
    });
  }

  return postId;
}

/**
 * Xóa bài viết
 * Tự động làm mới Firebase Auth Token (Force Refresh) nếu gặp lỗi permission
 * để ngăn chặn tình trạng token cũ (stale token) của phiên đăng nhập lâu ngày.
 */
export async function deleteStatusPost(postId: string): Promise<void> {
  const { db, auth, fs } = await getFirestoreModules();
  if (!db) throw new Error('Chưa kết nối được cơ sở dữ liệu Firestore.');
  const postRef = fs.doc(db, 'status_posts', postId);

  try {
    await fs.deleteDoc(postRef);
  } catch (err: any) {
    const isPermissionError =
      err?.code === 'permission-denied' ||
      (err?.message && err.message.toLowerCase().includes('insufficient permissions'));

    if (isPermissionError && auth?.currentUser && typeof auth.currentUser.getIdToken === 'function') {
      try {
        console.warn('[StatusService] Gặp lỗi phân quyền khi xóa bài viết, tiến hành tự động làm mới Auth Token...');
        await auth.currentUser.getIdToken(true);
        // Thử lại thao tác xóa với token mới
        await fs.deleteDoc(postRef);
        return;
      } catch (retryErr) {
        throw retryErr;
      }
    }
    throw err;
  }
}

/**
 * Like / Bỏ like bài viết (Atomic Firestore Transaction & Race Condition Protected)
 */
export async function toggleLikeStatusPost(
  postId: string,
  user: { codeId: string; lcid: string; name: string }
): Promise<boolean> {
  const { db, auth, fs } = await getFirestoreModules();
  if (!db) return false;

  const postRef = fs.doc(db, 'status_posts', postId);
  const userKey = user.codeId || user.lcid;

  try {
    const isNowLiked = await fs.runTransaction(db, async (transaction: any) => {
      const snap = await transaction.get(postRef);
      if (!snap.exists()) {
        throw new Error('Bài viết không tồn tại');
      }

      const data = snap.data() as StatusPost;
      const likes = { ...(data.likes || {}) };
      let likedState = false;

      if (likes[userKey]) {
        delete likes[userKey];
        likedState = false;
      } else {
        likes[userKey] = {
          lcid: user.lcid,
          name: user.name || user.lcid,
          time: Date.now(),
        };
        likedState = true;
      }

      const likesCount = Object.keys(likes).length;
      transaction.update(postRef, cleanFirestoreData({
        likes,
        likesCount,
      }));

              if (likedState && data.authorLcid && data.authorLcid !== user.lcid && data.authorCodeId !== userKey) {
          sendInteractionNotification({
            recipientLcidOrCodeId: data.authorLcid || data.authorCodeId,
            title: 'Lượt thích mới',
            message: `${user.name || user.lcid} đã thích bài viết của bạn.`,
            link: `/status?post=${postId}`,
            author: user.name || user.lcid,
            throttleKey: `like_${data.authorLcid || data.authorCodeId}_${postId}`,
            throttleMs: 60 * 60 * 1000,
          }).catch(() => {});
        }
      return likedState;
    });

    return isNowLiked;
  } catch (err: any) {
    const isPermissionError =
      err?.code === 'permission-denied' ||
      err?.status === 403 ||
      (err?.message && (err.message.includes('permission') || err.message.includes('403')));

    if (isPermissionError && auth?.currentUser && typeof auth.currentUser.getIdToken === 'function') {
      try {
        console.warn('[StatusService] Lỗi quyền khi thích bài viết, tiến hành làm mới token...');
        await auth.currentUser.getIdToken(true);
        // Thử lại một lần nữa qua transaction
        return await fs.runTransaction(db, async (transaction: any) => {
          const snap = await transaction.get(postRef);
          if (!snap.exists()) return false;
          const data = snap.data() as StatusPost;
          const likes = { ...(data.likes || {}) };
          let likedState = false;
          if (likes[userKey]) {
            delete likes[userKey];
            likedState = false;
          } else {
            likes[userKey] = {
              lcid: user.lcid,
              name: user.name || user.lcid,
              time: Date.now(),
            };
            likedState = true;
          }
          transaction.update(postRef, cleanFirestoreData({
            likes,
            likesCount: Object.keys(likes).length,
          }));
          return likedState;
        });
      } catch (retryErr) {
        throw retryErr;
      }
    }
    throw err;
  }
}

/**
 * Tăng lượt chia sẻ bài viết thật (Atomic Firestore FieldValue.increment)
 */
export async function incrementShareStatusPost(
  postId: string,
  sharerCodeId?: string
): Promise<number> {
  const { db, fs } = await getFirestoreModules();
  if (!db) return 0;

  const postRef = fs.doc(db, 'status_posts', postId);
  
  // Dùng FieldValue.increment để đảm bảo atomic, tuyệt đối không bị race condition
  await fs.updateDoc(postRef, {
    sharesCount: fs.increment(1)
  });

  const snap = await fs.getDoc(postRef);
  const newShares = snap.exists() ? (snap.data().sharesCount || 0) : 0;

  // Ghi tracking ref (ai chia sẻ, khi nào)
  if (sharerCodeId) {
    try {
      const shareRef = fs.doc(
        db,
        'status_posts',
        postId,
        'share_refs',
        `ref_${sharerCodeId}_${Date.now()}`
      );
      await fs.setDoc(shareRef, {
        sharerCodeId,
        sharedAt: Date.now(),
      });
    } catch (_) {}
  }

  return newShares;
}

/**
 * Ghi lượt nhấp vào link share (từ ref= param)
 */
export async function recordShareClick(
  postId: string,
  refCodeId: string
): Promise<void> {
  const { db, fs } = await getFirestoreModules();
  if (!db) return;

  try {
    const clickRef = fs.doc(
      db,
      'status_posts',
      postId,
      'share_clicks',
      `click_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
    );
    await fs.setDoc(clickRef, {
      refCodeId,
      clickedAt: Date.now(),
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 100) : '',
    });
  } catch (_) {}
}

/**
 * Tăng lượt xem thật (chỉ tính khi bài được nhìn ≥3s liên tục)
 * Chống spam: mỗi viewer chỉ tính 1 lần mỗi 1 giờ (lưu localStorage)
 */
export async function incrementPostView(postId: string, viewerCodeId?: string): Promise<number | null> {
  // Chống spam: check localStorage — cooldown 1 giờ / bài
  const storageKey = `sv_${postId}`;
  try {
    const lastViewed = parseInt(localStorage.getItem(storageKey) || '0', 10);
    if (Date.now() - lastViewed < 3600_000) return null; // còn trong cooldown
    localStorage.setItem(storageKey, String(Date.now()));
  } catch (_) {}

  const { db, fs } = await getFirestoreModules();
  if (!db) return null;

  try {
    const postRef = fs.doc(db, 'status_posts', postId);
    // Dùng FieldValue.increment để atomic, tránh race condition
    await fs.updateDoc(postRef, {
      viewsCount: fs.increment(1),
    });
    // Đọc lại giá trị thực từ Firestore
    const snap = await fs.getDoc(postRef);
    if (snap.exists()) return snap.data().viewsCount ?? null;
    return null;
  } catch (_) { return null; }
}

/**
 * Lắng nghe danh sách bình luận của bài viết
 */
export async function subscribePostComments(
  postId: string,
  callback: (comments: StatusComment[]) => void
): Promise<() => void> {
  const { db, fs } = await getFirestoreModules();
  if (!db) {
    callback([]);
    return () => {};
  }

  const commentsCol = fs.collection(db, 'status_posts', postId, 'comments');
  const q = fs.query(commentsCol, fs.orderBy('createdAt', 'asc'));

  const unsubscribe = fs.onSnapshot(
    q,
    (snapshot: any) => {
      const list: StatusComment[] = snapshot.docs.map((docSnap: any) => ({
        id: docSnap.id,
        ...docSnap.data(),
      }));
      callback(list);
    },
    (err: any) => {
      console.warn('[StatusService] Lỗi lắng nghe comments:', err);
      // Fallback không orderBy
      fs.onSnapshot(commentsCol, (snap: any) => {
        const fallbackList: StatusComment[] = snap.docs.map((docSnap: any) => ({
          id: docSnap.id,
          ...docSnap.data(),
        }));
        fallbackList.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
        callback(fallbackList);
      });
    }
  );

  return unsubscribe;
}

/**
 * Thêm bình luận vào bài viết + Tự động kích hoạt LCAI nếu có tag @LCAI
 */
export async function addPostComment(
  postId: string,
  post: StatusPost,
  commentInput: Omit<StatusComment, 'id' | 'likesCount' | 'createdAt'>,
  allExistingComments: StatusComment[],
  onLCAIRespondingState?: (isResponding: boolean) => void
): Promise<string> {
  const { db, auth, fs } = await getFirestoreModules();
  if (!db) throw new Error('Không thể kết nối cơ sở dữ liệu Firestore.');

  const commentId = `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const commentRef = fs.doc(db, 'status_posts', postId, 'comments', commentId);

  const identity = getCurrentAuthIdentity();
  const authUid = auth?.currentUser?.uid || identity.authUid || (commentInput as any).authorUid || commentInput.authorCodeId;

  const payload: StatusComment = {
    ...commentInput,
    id: commentId,
    authorUid: authUid,
    likes: {},
    likesCount: 0,
    createdAt: Date.now(),
  };

  await fs.setDoc(commentRef, cleanFirestoreData(payload));

  // Gửi thông báo cho tác giả bài viết
  if (post && post.authorLcid && post.authorLcid !== commentInput.authorLcid && post.authorCodeId !== commentInput.authorCodeId) {
    sendInteractionNotification({
      recipientLcidOrCodeId: post.authorLcid || post.authorCodeId,
      title: 'Bình luận mới',
      message: `${commentInput.authorName} đã bình luận bài viết của bạn: "${commentInput.content.slice(0, 60)}..."`,
      link: `/status?post=${postId}`,
      author: commentInput.authorName,
    }).catch(() => {});
  }

  // Gửi thông báo cho người được tag trong bình luận
  const commentTagMatches = commentInput.content.match(/@([a-zA-Z0-9_.]+)/g) || [];
  commentTagMatches.forEach((m) => {
    const tagged = m.slice(1);
    if (tagged.toLowerCase() !== 'lcai' && tagged !== commentInput.authorLcid && tagged !== post.authorLcid) {
      sendInteractionNotification({
        recipientLcidOrCodeId: tagged,
        title: 'Nhắc đến bạn trong bình luận',
        message: `${commentInput.authorName} đã nhắc đến bạn trong bình luận: "${commentInput.content.slice(0, 60)}..."`,
        link: `/status?post=${postId}`,
        author: commentInput.authorName,
      }).catch(() => {});
    }
  });

  // Tăng commentsCount trên bài viết nguyên tử (Atomic increment)
  const postRef = fs.doc(db, 'status_posts', postId);
  try {
    await fs.updateDoc(postRef, {
      commentsCount: fs.increment(1),
    });
  } catch (_) {}

  // Kiểm tra nếu bình luận có tag @lcai hoặc @LCAI
  const hasLCAITag = /[@＠]lcai\b/i.test(commentInput.content);
  if (hasLCAITag && !commentInput.isAI) {
    // Kích hoạt LCAI trả lời trong nền
    triggerLCAICommentReply(
      postId,
      post,
      payload,
      [...allExistingComments, payload],
      onLCAIRespondingState
    ).catch((err) => {
      console.warn('[LCAI] Lỗi tự động trả lời:', err);
    });
  }

  return commentId;
}

/**
 * LCAI trả lời BÀI VIẾT khi tác giả tag @LCAI trong nội dung post
 */
async function triggerLCAIPostBodyReply(postId: string, post: StatusPost): Promise<void> {
  try {
    const replyText = await executeLCAIQuery({
      authorLcid: post.authorLcid,
      authorName: post.authorName,
      postContent: post.content,
      mediaList: post.media,
    });

    if (!replyText || !replyText.trim()) return;

    const { db, fs } = await getFirestoreModules();
    if (!db) return;

    const aiCommentId = `cmt_lcai_post_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const aiCommentRef = fs.doc(db, 'status_posts', postId, 'comments', aiCommentId);

    const aiCommentPayload: StatusComment = {
      id: aiCommentId,
      postId,
      authorCodeId: 'LCAI',
      authorLcid: 'LCAI',
      authorName: 'LCAI',
      authorPhoto: '/assets/images/logo.svg',
      authorRole: 'Trợ lý AI LC Edu',
      isAI: true,
      content: replyText.trim(),
      likes: {},
      likesCount: 0,
      createdAt: Date.now() + 1000, // +1s để hiện sau bài
    };

    await fs.setDoc(aiCommentRef, cleanFirestoreData(aiCommentPayload));

    // Tăng commentsCount
    const postRef = fs.doc(db, 'status_posts', postId);
    try {
      const pSnap = await fs.getDoc(postRef);
      if (pSnap.exists()) {
        const pData = pSnap.data();
        await fs.updateDoc(postRef, { commentsCount: (pData.commentsCount || 0) + 1 });
      }
    } catch (_) {}
  } catch (err) {
    console.warn('[LCAI] Lỗi khi xử lý trả lời bài viết:', err);
  }
}

/**
 * Trợ lý LCAI tự động trả lời bình luận khi được tag @LCAI
 * Yêu cầu: Đọc toàn diện bối cảnh bài viết (nội dung, tệp đính kèm), các comment trước đó, câu hỏi của comment vừa tag.
 */
async function triggerLCAICommentReply(
  postId: string,
  post: StatusPost,
  userComment: StatusComment,
  contextComments: StatusComment[],
  onRespondingState?: (isResponding: boolean) => void
): Promise<void> {
  if (onRespondingState) onRespondingState(true);

  try {
    const replyText = await executeLCAIQuery({
      authorLcid: userComment.authorLcid,
      authorName: userComment.authorName,
      postContent: post.content,
      commentContent: userComment.content,
      mediaList: post.media,
      previousComments: contextComments.map((c) => ({
        authorLcid: c.authorLcid,
        content: c.content,
        isAI: c.isAI,
      })),
    });

    if (!replyText || !replyText.trim()) return;

    // Lưu câu trả lời của LCAI vào Firestore subcollection comments
    const { db, fs } = await getFirestoreModules();
    if (!db) return;

    const aiCommentId = `cmt_lcai_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const aiCommentRef = fs.doc(db, 'status_posts', postId, 'comments', aiCommentId);

    const aiCommentPayload: StatusComment = {
      id: aiCommentId,
      postId,
      authorCodeId: 'LCAI',
      authorLcid: 'LCAI',
      authorName: 'LCAI',
      authorPhoto: '/assets/images/logo.svg',
      authorRole: 'Trợ lý AI LC Edu',
      isAI: true,
      content: replyText.trim(),
      likes: {},
      likesCount: 0,
      createdAt: Date.now(),
      replyToCommentId: userComment.id,
    };

    await fs.setDoc(aiCommentRef, cleanFirestoreData(aiCommentPayload));

    // Cập nhật tăng commentsCount
    const postRef = fs.doc(db, 'status_posts', postId);
    try {
      const pSnap = await fs.getDoc(postRef);
      if (pSnap.exists()) {
        const pData = pSnap.data();
        await fs.updateDoc(postRef, {
          commentsCount: (pData.commentsCount || 0) + 1,
        });
      }
    } catch (_) {}
  } catch (outerErr) {
    console.error('[LCAI] Xử lý trả lời comment thất bại:', outerErr);
  } finally {
    if (onRespondingState) onRespondingState(false);
  }
}

/**
 * Like / Bỏ like bình luận
 */
export async function toggleLikePostComment(
  postId: string,
  commentId: string,
  codeId: string
): Promise<void> {
  const { db, fs } = await getFirestoreModules();
  if (!db) return;

  const commentRef = fs.doc(db, 'status_posts', postId, 'comments', commentId);
  const snap = await fs.getDoc(commentRef);
  if (!snap.exists()) return;

  const data = snap.data() as StatusComment;
  const likes = { ...(data.likes || {}) };

  if (likes[codeId]) {
    delete likes[codeId];
  } else {
    likes[codeId] = true;
  }

  await fs.updateDoc(commentRef, {
    likes,
    likesCount: Object.keys(likes).length,
  });
}

/**
 * Xóa bình luận
 * Tự động làm mới Auth Token nếu gặp lỗi phân quyền
 */
export async function deletePostComment(postId: string, commentId: string): Promise<void> {
  const { db, auth, fs } = await getFirestoreModules();
  if (!db) return;

  const commentRef = fs.doc(db, 'status_posts', postId, 'comments', commentId);

  try {
    await fs.deleteDoc(commentRef);
  } catch (err: any) {
    const isPermissionError =
      err?.code === 'permission-denied' ||
      (err?.message && err.message.toLowerCase().includes('insufficient permissions'));

    if (isPermissionError && auth?.currentUser && typeof auth.currentUser.getIdToken === 'function') {
      try {
        console.warn('[StatusService] Gặp lỗi phân quyền khi xóa bình luận, tiến hành tự động làm mới Auth Token...');
        await auth.currentUser.getIdToken(true);
        await fs.deleteDoc(commentRef);
      } catch (retryErr) {
        throw retryErr;
      }
    } else {
      throw err;
    }
  }

  // Giảm commentsCount nguyên tử (Atomic decrement)
  const postRef = fs.doc(db, 'status_posts', postId);
  try {
    await fs.updateDoc(postRef, {
      commentsCount: fs.increment(-1),
    });
  } catch (_) {}
}

/**
 * Tìm nạp hồ sơ người dùng theo LCID hoặc CodeID
 * TUÂN THỦ: Đọc và ghi bằng CodeID (users/{codeId}), hiển thị bằng LCID nguyên bản.
 */
export async function fetchUserProfileByLcid(
  targetLcidOrCodeId: string
): Promise<StatusUserProfile | null> {
  if (!targetLcidOrCodeId) return null;

  const target = targetLcidOrCodeId.trim();

  // 0. Hồ sơ đặc biệt cho Trợ lý Trí tuệ Nhân tạo LCAI
  if (target.toLowerCase() === 'lcai') {
    return {
      codeId: 'LCAI_SYSTEM_BOT',
      lcid: 'LCAI',
      ndid: 'LCAI',
      displayName: 'Trợ lý Trí tuệ Nhân tạo LCAI',
      fullname: 'Trợ lý Trí tuệ Nhân tạo LCAI',
      role: 'trợ lý ai lc edu',
      roleDisplay: 'Trợ lý AI',
      bio: 'Trợ lý AI chuyên hỗ trợ giải toán LaTeX, bài tập, phân tích tài liệu và đồng hành học tập thông minh trên nền tảng LC Edu. Tag @LCAI trong bài viết hoặc bình luận để nhận hỗ trợ tức thì!',
      photoURL: 'https://api.dicebear.com/7.x/bottts/svg?seed=LCAI&backgroundColor=b6e3f4',
      school: 'LC Edu Smart AI Platform',
      province: 'Việt Nam',
      isTeacherVerified: true,
      publicProfileConfig: {
        showBio: true,
        showSchool: true,
        showProvince: true,
        showPostsCount: true,
        showJoinedDate: true,
      },
    };
  }

  const { db, fs } = await getFirestoreModules();
  if (!db) return null;

  // 1. Thử lấy trực tiếp bằng CodeID (nếu là dạng 4 số trở lên)
  if (/^\d{4,}$/.test(target)) {
    try {
      const snap = await fs.getDoc(fs.doc(db, 'users', target));
      if (snap.exists()) {
        const d = snap.data();
        return {
          codeId: snap.id,
          lcid: d.lcid || d.ndid || snap.id,
          ...d,
        };
      }
    } catch (_) {}
  }

  // 2. Tìm qua truy vấn trường lcid
  try {
    const qLcid = fs.query(
      fs.collection(db, 'users'),
      fs.where('lcid', '==', target),
      fs.limit(1)
    );
    const snapLcid = await fs.getDocs(qLcid);
    if (!snapLcid.empty) {
      const docSnap = snapLcid.docs[0];
      const d = docSnap.data();
      return {
        codeId: docSnap.id,
        lcid: d.lcid || d.ndid || docSnap.id,
        ...d,
      };
    }
  } catch (_) {}

  // 3. Tìm qua truy vấn trường ndid (tương thích ngược)
  try {
    const qNdid = fs.query(
      fs.collection(db, 'users'),
      fs.where('ndid', '==', target),
      fs.limit(1)
    );
    const snapNdid = await fs.getDocs(qNdid);
    if (!snapNdid.empty) {
      const docSnap = snapNdid.docs[0];
      const d = docSnap.data();
      return {
        codeId: docSnap.id,
        lcid: d.lcid || d.ndid || docSnap.id,
        ...d,
      };
    }
  } catch (_) {}

  return null;
}

/**
 * Cập nhật tùy chỉnh thông tin công khai & tiểu sử của người dùng
 * TUÂN THỦ QUY CHUẨN: Ghi vào doc users/{codeId} bằng CodeID
 */
export async function updateUserPublicProfile(
  codeId: string,
  updates: {
    bio?: string;
    coverPhoto?: string;
    publicProfileConfig?: PublicProfileConfig;
  }
): Promise<void> {
  const { db, fs } = await getFirestoreModules();
  if (!db || !codeId) return;

  const userRef = fs.doc(db, 'users', codeId);
  await fs.updateDoc(userRef, cleanFirestoreData(updates));

  // Đồng bộ sang LocalStorage và NDAccounts nếu có
  try {
    if ((window as any).NDAccounts) {
      const current = (window as any).NDAccounts.getActiveAccount();
      if (current && (current.codeId === codeId || current.uid === codeId)) {
        (window as any).NDAccounts.saveAccount(
          {
            ...current,
            ...updates,
          },
          false
        );
      }
    }
  } catch (_) {}
}

/**
 * Danh sách người dùng gợi ý để tag @lcid
 */
export async function fetchTagUserSuggestions(query: string): Promise<{ lcid: string; name: string }[]> {
  const cleanQ = query.trim().toLowerCase();
  const suggestions: { lcid: string; name: string }[] = [
    { lcid: 'LCAI', name: 'LCAI Trợ Lý AI' },
  ];

  try {
    const { db, fs } = await getFirestoreModules();
    if (db) {
      const snap = await fs.getDocs(fs.query(fs.collection(db, 'users'), fs.limit(50)));
      snap.docs.forEach((d: any) => {
        const u = d.data();
        const lcid = u.lcid || u.ndid;
        const name = u.displayName || u.fullname || lcid || '';
        if (lcid && (cleanQ === '' || lcid.toLowerCase().includes(cleanQ) || name.toLowerCase().includes(cleanQ))) {
          suggestions.push({ lcid, name });
        }
      });
    }
  } catch (_) {}

  return suggestions.slice(0, 8);
}

/**
 * Bình chọn trong Poll của bài viết (Atomic Transaction)
 */
export async function voteStatusPoll(
  postId: string,
  optionId: string,
  userCodeId: string
): Promise<void> {
  const { db, fs } = await getFirestoreModules();
  if (!db || !userCodeId) return;

  const postRef = fs.doc(db, 'status_posts', postId);

  await fs.runTransaction(db, async (transaction: any) => {
    const snap = await transaction.get(postRef);
    if (!snap.exists()) return;

    const postData = snap.data() as StatusPost;
    if (!postData.poll || !postData.poll.options) return;

    if (postData.poll.expiresAt && Date.now() > postData.poll.expiresAt) {
      throw new Error('Cuộc thăm dò ý kiến này đã kết thúc.');
    }

    const updatedOptions = postData.poll.options.map((opt) => {
      const votes = { ...(opt.votes || {}) };
      if (opt.id === optionId) {
        votes[userCodeId] = Date.now();
      } else {
        delete votes[userCodeId];
      }
      return {
        ...opt,
        votes,
        votesCount: Object.keys(votes).length,
      };
    });

    const updatedPoll = {
      ...postData.poll,
      options: updatedOptions,
    };

    transaction.update(postRef, {
      poll: updatedPoll,
    });
  });
}

/**
 * Cập nhật thuộc tính bài viết của chủ sở hữu (Pin, Archive, Hide Like, Who can reply)
 */
export async function updateStatusPostSettings(
  postId: string,
  updates: Partial<Pick<StatusPost, 'isPinned' | 'isArchived' | 'hideLikeCount' | 'replyPrivacy' | 'privacy'>>
): Promise<void> {
  const { db, fs } = await getFirestoreModules();
  if (!db) return;

  const postRef = fs.doc(db, 'status_posts', postId);
  await fs.updateDoc(postRef, cleanFirestoreData(updates));
}


/**
 * Tìm kiếm người dùng cho thanh tìm kiếm Status LC
 */
export async function searchStatusUsers(keyword: string): Promise<StatusUserProfile[]> {
  const query = keyword.trim().toLowerCase().replace(/^@/, '');
  if (!query) return [];

  const { db, fs } = await getFirestoreModules();
  if (!db) return [];

  try {
    const snap = await fs.getDocs(fs.query(fs.collection(db, 'users'), fs.limit(60)));
    const results: StatusUserProfile[] = [];
    snap.docs.forEach((docSnap: any) => {
      const d = docSnap.data();
      const lcid = (d.lcid || d.ndid || '').toLowerCase();
      const name = (d.displayName || d.fullname || '').toLowerCase();
      const codeId = docSnap.id.toLowerCase();
      if (lcid.includes(query) || name.includes(query) || codeId.includes(query)) {
        results.push({
          codeId: docSnap.id,
          lcid: d.lcid || d.ndid || docSnap.id,
          ...d,
        });
      }
    });
    return results.slice(0, 8);
  } catch (err) {
    console.warn('[StatusService] Lỗi tìm kiếm người dùng:', err);
    return [];
  }
}
