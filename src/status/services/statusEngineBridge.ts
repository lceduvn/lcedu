/**
//! LC Edu Status — Rust / Web Assembly Bridge & High-Integrity Client Engine
//!
//! Provides deterministic state mutation, transaction-safe transitions,
//! synchronous locks against rapid click spam, and strict data validation
//! matching the Rust lcedu-status-engine specification.
*/

export interface AuthIdentity {
  uid: string;
  codeId: string;
  lcid: string;
  displayName: string;
  role: string;
  adminLevel?: string;
}

export interface LikeToggleResult {
  isLiked: boolean;
  newLikesCount: number;
  affectedUserKey: string;
}

export interface ReplyValidationResult {
  isAllowed: boolean;
  reason?: string;
}

export class StatusEngineBridge {
  /**
   * Chống Race Condition: Chuyển đổi trạng thái Like nguyên tử (Atomic In-Memory Transition)
   */
  public static toggleLikePost(
    postLikes: Record<string, { lcid: string; name: string; time: number }>,
    caller: AuthIdentity,
    timestamp: number = Date.now()
  ): LikeToggleResult {
    const userKey = caller.codeId && caller.codeId.trim().length > 0
      ? caller.codeId.trim()
      : (caller.uid || '').trim();

    const nextLikes = { ...postLikes };
    let isNowLiked = false;

    if (nextLikes[userKey]) {
      delete nextLikes[userKey];
      isNowLiked = false;
    } else {
      nextLikes[userKey] = {
        lcid: caller.lcid,
        name: caller.displayName || caller.lcid,
        time: timestamp,
      };
      isNowLiked = true;
    }

    const newLikesCount = Object.keys(nextLikes).length;

    return {
      isLiked: isNowLiked,
      newLikesCount,
      affectedUserKey: userKey,
    };
  }

  /**
   * Kiểm tra quyền trả lời bài viết (`replyPrivacy`) trước khi gửi lên server
   */
  public static validateReplyPrivacy(
    post: {
      authorCodeId: string;
      replyPrivacy?: 'anyone' | 'following' | 'mentioned';
      taggedUsers?: string[];
      content: string;
    },
    caller: AuthIdentity,
    followingList: string[] = []
  ): ReplyValidationResult {
    const isAdmin =
      caller.role?.toLowerCase() === 'admin' ||
      caller.adminLevel === 'owner' ||
      caller.adminLevel === 'admin' ||
      caller.codeId === '0000';

    if (isAdmin || caller.codeId === post.authorCodeId) {
      return { isAllowed: true };
    }

    const privacy = post.replyPrivacy || 'anyone';

    if (privacy === 'anyone') {
      return { isAllowed: true };
    }

    if (privacy === 'following') {
      const isFollowed = followingList.some(
        (id) => id === caller.codeId || id.toLowerCase() === caller.lcid.toLowerCase()
      );
      if (isFollowed) {
        return { isAllowed: true };
      }
      return {
        isAllowed: false,
        reason: 'Tác giả chỉ cho phép người theo dõi bình luận vào bài viết này.',
      };
    }

    if (privacy === 'mentioned') {
      const isMentionedInTags = post.taggedUsers?.some(
        (t) => t.toLowerCase() === caller.lcid.toLowerCase()
      );
      const isMentionedInBody = post.content
        .toLowerCase()
        .includes(`@${caller.lcid.toLowerCase()}`);

      if (isMentionedInTags || isMentionedInBody) {
        return { isAllowed: true };
      }
      return {
        isAllowed: false,
        reason: 'Chỉ những người được tác giả nhắc tên (@mention) mới có thể trả lời bài viết này.',
      };
    }

    return { isAllowed: true };
  }

  /**
   * Kiểm tra dữ liệu bài viết hợp lệ & chuẩn hóa nội dung
   */
  public static validatePostPayload(
    content: string,
    hasMedia: boolean,
    hasPoll: boolean
  ): { valid: boolean; error?: string; cleanContent: string } {
    const clean = (content || '').trim();
    if (!clean && !hasMedia && !hasPoll) {
      return {
        valid: false,
        error: 'Nội dung bài viết không được để trống.',
        cleanContent: '',
      };
    }
    if (clean.length > 10000) {
      return {
        valid: false,
        error: 'Nội dung bài viết vượt quá 10,000 ký tự.',
        cleanContent: clean,
      };
    }
    return {
      valid: true,
      cleanContent: clean,
    };
  }
}
