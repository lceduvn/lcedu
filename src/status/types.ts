export interface PostMediaItem {
  id?: string;
  type: 'image' | 'video' | 'audio' | 'youtube';
  url: string;
  caption?: string;
}

export interface PostLikeRecord {
  lcid: string;
  name: string;
  time: number;
}

export interface PostPollOption {
  id: string;
  text: string;
  votes: Record<string, number>; // codeId -> timestamp
  votesCount: number;
}

export interface PostPoll {
  options: PostPollOption[];
  expiresAt: number; // timestamp
}

export interface StatusPost {
  id: string;
  authorCodeId: string;
  /** Firebase Authentication UID, used to bind Firestore writes to the signed-in author. */
  authorUid?: string;
  authorLcid: string;
  authorName: string;
  authorPhoto?: string;
  authorRole?: string;
  content: string;
  media?: PostMediaItem[];
  poll?: PostPoll;
  taggedUsers?: string[];
  topicTag?: string;
  hashtags?: string[];
  replyPrivacy?: 'anyone' | 'following' | 'mentioned';
  hideLikeCount?: boolean;
  isPinned?: boolean;
  isArchived?: boolean;
  likes?: Record<string, PostLikeRecord>;
  likesCount: number;
  sharesCount: number;
  commentsCount: number;
  viewsCount?: number;
  createdAt: number;
  updatedAt?: number;
  privacy?: 'public' | 'friends' | 'private' | 'mentioned' | 'school';
}

export interface StatusComment {
  id: string;
  postId: string;
  authorCodeId: string;
  authorUid?: string;
  authorLcid: string;
  authorName: string;
  authorPhoto?: string;
  authorRole?: string;
  isAI?: boolean;
  content: string;
  media?: PostMediaItem[];
  likes?: Record<string, boolean>;
  likesCount: number;
  createdAt: number;
  replyToCommentId?: string;
  replyToAuthorLcid?: string;
  replyToAuthorName?: string;
  parentCommentId?: string;
}

export interface PublicProfileConfig {
  showEmail?: boolean;
  showDob?: boolean;
  showSchool?: boolean;
  showGrade?: boolean;
  showGender?: boolean;
  showNationality?: boolean;
  showJoinDate?: boolean;
  customStatus?: string;
  socialLinks?: {
    facebook?: string;
    github?: string;
    youtube?: string;
    website?: string;
  };
}

export interface StatusUserProfile {
  codeId: string;
  lcid: string;
  displayName?: string;
  fullname?: string;
  photoURL?: string;
  coverPhoto?: string;
  bio?: string;
  role?: string;
  eduRole?: string;
  adminLevel?: string;
  school?: string;
  grade?: string;
  email?: string;
  recoveryEmail?: string;
  dob?: string;
  gender?: string;
  nationality?: string;
  createdAt?: any;
  publicProfileConfig?: PublicProfileConfig;
}
