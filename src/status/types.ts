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

export interface StatusPost {
  id: string;
  authorCodeId: string;
  authorLcid: string;
  authorName: string;
  authorPhoto?: string;
  authorRole?: string;
  content: string;
  media?: PostMediaItem[];
  taggedUsers?: string[];
  likes?: Record<string, PostLikeRecord>;
  likesCount: number;
  sharesCount: number;
  commentsCount: number;
  viewsCount?: number;
  createdAt: number;
  updatedAt?: number;
  privacy?: 'public' | 'school' | 'private';
}

export interface StatusComment {
  id: string;
  postId: string;
  authorCodeId: string;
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
