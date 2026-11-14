import type { StatusPost, StatusComment, StatusUserProfile, PublicProfileConfig } from '../types';
import { getFirebaseInstance } from '../../admin/edu/services/firebaseService';
import { callGeminiApiDirect } from '../../admin/edu/services/aiService';

export function cleanFirestoreData<T>(obj: T): T {
  if (obj === null || obj === undefined) return null as any;
  if (typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) {
    return obj
      .filter((item) => item !== undefined)
      .map((item) => cleanFirestoreData(item)) as any;
  }
  const clean: any = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      clean[key] = typeof value === 'object' && value !== null ? cleanFirestoreData(value) : value;
    }
  }
  return clean;
}

async function getFirestoreModules() {
  const { db, auth } = await getFirebaseInstance();
  const fs = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );
  return { db, auth, fs };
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
  const { db, fs } = await getFirestoreModules();
  if (!db) throw new Error('Không thể kết nối cơ sở dữ liệu Firestore.');

  const postId = `post_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const postRef = fs.doc(db, 'status_posts', postId);

  const payload: StatusPost = {
    ...postInput,
    id: postId,
    likes: {},
    likesCount: 0,
    sharesCount: 0,
    commentsCount: 0,
    viewsCount: 0,
    createdAt: Date.now(),
  };

  await fs.setDoc(postRef, cleanFirestoreData(payload));

  // Nếu nội dung bài viết có tag @LCAI → LCAI trả lời bài viết như một comment đặc biệt
  const hasLCAITagInPost = /@LCAI\b/i.test(postInput.content);
  if (hasLCAITagInPost) {
    triggerLCAIPostBodyReply(postId, payload).catch((err) => {
      console.warn('[LCAI] Lỗi khi LCAI trả lời bài viết:', err);
    });
  }

  return postId;
}

/**
 * Xóa bài viết
 */
export async function deleteStatusPost(postId: string): Promise<void> {
  const { db, fs } = await getFirestoreModules();
  if (!db) return;
  const postRef = fs.doc(db, 'status_posts', postId);
  await fs.deleteDoc(postRef);
}

/**
 * Like / Bỏ like bài viết (Tương tác thật, lưu ai like)
 */
export async function toggleLikeStatusPost(
  postId: string,
  user: { codeId: string; lcid: string; name: string }
): Promise<boolean> {
  const { db, fs } = await getFirestoreModules();
  if (!db) return false;

  const postRef = fs.doc(db, 'status_posts', postId);
  const snap = await fs.getDoc(postRef);
  if (!snap.exists()) return false;

  const data = snap.data() as StatusPost;
  const likes = { ...(data.likes || {}) };
  const userKey = user.codeId || user.lcid;
  let isNowLiked = false;

  if (likes[userKey]) {
    delete likes[userKey];
    isNowLiked = false;
  } else {
    likes[userKey] = {
      lcid: user.lcid,
      name: user.name || user.lcid,
      time: Date.now(),
    };
    isNowLiked = true;
  }

  const likesCount = Object.keys(likes).length;
  await fs.updateDoc(
    postRef,
    cleanFirestoreData({
      likes,
      likesCount,
    })
  );

  return isNowLiked;
}

/**
 * Tăng lượt chia sẻ bài viết thật + ghi tracking ref (từ ai chia sẻ)
 */
export async function incrementShareStatusPost(
  postId: string,
  sharerCodeId?: string
): Promise<number> {
  const { db, fs } = await getFirestoreModules();
  if (!db) return 0;

  const postRef = fs.doc(db, 'status_posts', postId);
  const snap = await fs.getDoc(postRef);
  if (!snap.exists()) return 0;

  const data = snap.data() as StatusPost;
  const newShares = (data.sharesCount || 0) + 1;
  await fs.updateDoc(postRef, { sharesCount: newShares });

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
  const { db, fs } = await getFirestoreModules();
  if (!db) throw new Error('Không thể kết nối cơ sở dữ liệu Firestore.');

  const commentId = `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const commentRef = fs.doc(db, 'status_posts', postId, 'comments', commentId);

  const payload: StatusComment = {
    ...commentInput,
    id: commentId,
    likes: {},
    likesCount: 0,
    createdAt: Date.now(),
  };

  await fs.setDoc(commentRef, cleanFirestoreData(payload));

  // Tăng commentsCount trên bài viết
  const postRef = fs.doc(db, 'status_posts', postId);
  try {
    const postSnap = await fs.getDoc(postRef);
    if (postSnap.exists()) {
      const pData = postSnap.data();
      await fs.updateDoc(postRef, {
        commentsCount: (pData.commentsCount || 0) + 1,
      });
    }
  } catch (_) {}

  // Kiểm tra nếu bình luận có tag @LCAI
  const hasLCAITag = /@LCAI\b/i.test(commentInput.content);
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
 * Helper gọi AI với fallback chain đáng tin cậy
 * Ưu tiên: eduspaceAI.call (object) → eduspaceAI.call (string) → callGeminiApiDirect
 */
async function callLCAI(systemPrompt: string, userPrompt: string): Promise<string> {
  const fullPrompt = `${systemPrompt}\n\n${userPrompt}`;

  // Thử 1: window.eduspaceAI.call với format contents array
  try {
    if (typeof window !== 'undefined' && (window as any).eduspaceAI?.call) {
      const result = await (window as any).eduspaceAI.call({
        contents: [{ role: 'user', parts: [{ text: fullPrompt }] }],
      });
      if (result && typeof result === 'string' && result.trim()) return result.trim();
    }
  } catch (_) {}

  // Thử 2: window.eduspaceAI.call với format string
  try {
    if (typeof window !== 'undefined' && (window as any).eduspaceAI?.call) {
      const result = await (window as any).eduspaceAI.call(fullPrompt);
      if (result && typeof result === 'string' && result.trim()) return result.trim();
    }
  } catch (_) {}

  // Thử 3: callGeminiApiDirect
  try {
    const result = await callGeminiApiDirect({ prompt: fullPrompt });
    if (result && result.trim()) return result.trim();
  } catch (_) {}

  // Thử 4: window.ndAI_API
  try {
    if (typeof window !== 'undefined' && (window as any).ndAI_API?.call) {
      const result = await (window as any).ndAI_API.call(fullPrompt);
      if (result && typeof result === 'string' && result.trim()) return result.trim();
    }
  } catch (_) {}

  return '';
}

/**
 * LCAI trả lời BÀI VIẾT khi tác giả tag @LCAI trong nội dung post
 */
async function triggerLCAIPostBodyReply(postId: string, post: StatusPost): Promise<void> {
  const systemPrompt = `Bạn là LCAI — trợ lý AI thông minh, vui tươi và siêu ngắn gọn của mạng xã hội học tập Status LC (LC Edu).
Quy tắc trả lời BẮT BUỘC:
1. PHONG CÁCH: Vui vẻ, hóm hỉnh, thân thiện, tràn đầy năng lượng tích cực!
2. ĐỘ DÀI: Ngắn gọn nhất có thể (1 đến tối đa 3 câu). Trả lời thẳng vào nội dung bài viết.
3. TUYỆT ĐỐI KHÔNG CHÀO HỎI, KHÔNG DẪN NHẬP, KHÔNG GIỚI THIỆU BẢN THÂN.
4. CÔNG THỨC TOÁN/KHOA HỌC: Nếu có công thức, bắt buộc dùng LaTeX $...$ hoặc $$...$$.
5. ĐỊNH DẠNG: Có thể dùng Markdown nhẹ nhàng.`;

  const mediaContext = (post.media || [])
    .map((m, idx) => `[Đính kèm ${idx + 1}: Loại=${m.type}, Link=${m.url}${m.caption ? `, Chú thích=${m.caption}` : ''}]`)
    .join('\n');

  // Trích xuất yêu cầu cụ thể sau @LCAI: "@LCAI giải X" → specificRequest = "giải X"
  const lcaiReqMatchPost = post.content.match(/[@＠]LCAI\s+([\s\S]+?)(?=\s*[@＠]|$)/i);
  const specificRequestPost = lcaiReqMatchPost ? lcaiReqMatchPost[1].trim() : '';
  const userPrompt = `[Bài viết Status LC vừa tag bạn]:
- Người đăng: @${post.authorLcid} (${post.authorName})
- Nội dung đầy đủ: \"${post.content}\"
${mediaContext ? '- Đính kèm:\n' + mediaContext : ''}

${specificRequestPost ? `\n[Yêu cầu cụ thể]: "${specificRequestPost}"\n→ Hãy TẬP TRUNG vào yêu cầu này.` : ``}
Hãy phản hồi theo đúng quy tắc (vui vẻ, siêu ngắn gọn, không giới thiệu, không chào hỏi):`;

  let replyText = await callLCAI(systemPrompt, userPrompt);

  if (!replyText) {
    replyText = `Bài viết hay lắm @${post.authorLcid}! 🚀✨`;
  }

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
    content: replyText,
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
}

/**
 * Trợ lý LCAI tự động trả lời bình luận khi được tag @LCAI
 * Yêu cầu: Bối cảnh bài viết (text, media), bối cảnh comment, phong cách vui vẻ, ngắn gọn nhất, không cần giới thiệu.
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
    // 1. Chuẩn bị bối cảnh đính kèm
    const mediaContext = (post.media || [])
      .map((m, idx) => `[Đính kèm ${idx + 1}: Loại=${m.type}, Link=${m.url}${m.caption ? `, Chú thích=${m.caption}` : ''}]`)
      .join('\n');

    const recentCommentsContext = contextComments
      .slice(-6)
      .map((c) => `@${c.authorLcid} (${c.isAI ? 'LCAI' : c.authorName}): ${c.content}`)
      .join('\n');

    // 2. Soạn System Prompt & User Prompt tuân thủ tuyệt đối quy định
    const systemPrompt = `Bạn là LCAI — trợ lý AI thông minh, vui tươi và siêu ngắn gọn của mạng xã hội học tập Status LC (LC Edu).
Quy tắc trả lời BẮT BUỘC:
1. PHONG CÁCH: Vui vẻ, hóm hỉnh, thân thiện, tràn đầy năng lượng tích cực!
2. ĐỘ DÀI: Ngắn gọn nhất có thể (chỉ 1 đến tối đa 3 câu). Trả lời thẳng vào câu hỏi hoặc bình luận.
3. TUYỆT ĐỐI KHÔNG CHÀO HỎI, KHÔNG DẪN NHẬP, KHÔNG GIỚI THIỆU BẢN THÂN (Cấm tuyệt đối các câu như "Xin chào", "Chào bạn", "Tôi là LCAI", "LCAI rất vui...").
4. CÔNG THỨC TOÁN/KHOA HỌC: Nếu có công thức, bắt buộc dùng LaTeX kẹp giữa $...$ (nội dòng) hoặc $$...$$ (khối dòng).
5. ĐỊNH DẠNG: Có thể dùng Markdown nhẹ nhàng (in đậm, code ngắn).`;

    const userPrompt = `[Bối cảnh bài viết Status LC]:
- Người đăng: @${post.authorLcid} (${post.authorName})
- Nội dung bài viết: "${post.content}"
${mediaContext ? '- Tư liệu đa phương tiện trong bài:\n' + mediaContext : ''}

[Các bình luận gần đây]:
${recentCommentsContext}

    // Trích xuất yêu cầu cụ thể sau @LCAI trong bình luận
    const lcaiReqMatchCmt = userComment.content.match(/[@＠]LCAI\s+([\s\S]+?)(?=\s*[@＠]|$)/i);
    const specificRequestCmt = lcaiReqMatchCmt ? lcaiReqMatchCmt[1].trim() : '';

[Câu hỏi/Bình luận của @${userComment.authorLcid} vừa tag bạn]:
"${userComment.content}"

${specificRequestCmt ? `\n[Yêu cầu cụ thể sau @LCAI]: "${specificRequestCmt}"\n→ Hãy TẬP TRUNG vào yêu cầu cụ thể này.` : ``}

Hãy trả lời @${userComment.authorLcid} theo đúng quy tắc (vui vẻ, siêu ngắn gọn, không giới thiệu, không chào hỏi):`;

    // Gọi AI qua callLCAI (fallback chain đáng tin cậy)
    let replyText = await callLCAI(systemPrompt, userPrompt);

    if (!replyText) {
      replyText = `Câu hỏi của @${userComment.authorLcid} hay lắm! 🤔✨ Thử nghĩ xem nhé!`;
    }

    // Làm sạch replyText nếu lỡ có chào hỏi
    replyText = replyText.trim();

    // 3. Lưu câu trả lời của LCAI vào Firestore subcollection comments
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
      content: replyText,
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
    console.error('[LCAI] Tổng hợp xử lý LCAI thất bại:', outerErr);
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
 */
export async function deletePostComment(postId: string, commentId: string): Promise<void> {
  const { db, fs } = await getFirestoreModules();
  if (!db) return;

  const commentRef = fs.doc(db, 'status_posts', postId, 'comments', commentId);
  await fs.deleteDoc(commentRef);

  // Giảm commentsCount
  const postRef = fs.doc(db, 'status_posts', postId);
  try {
    const pSnap = await fs.getDoc(postRef);
    if (pSnap.exists()) {
      const pData = pSnap.data();
      const newCount = Math.max(0, (pData.commentsCount || 1) - 1);
      await fs.updateDoc(postRef, { commentsCount: newCount });
    }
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
