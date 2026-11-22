export interface UserProfile {
  uid: string;
  ndid: string;
  codeId?: string;
  fullname?: string;
  displayName?: string;
  gender?: string;
  nationality?: string;
  recoveryEmail?: string;
  email?: string;
  dob?: string;
  photoURL?: string;
  role?: string;
  adminLevel?: string;
  googleEmail?: string;
  googleSubjectId?: string;
  createdAt?: any;
  lcid?: string;
  
  // Khảo thí & Hồ sơ LC Edu
  eduRole?: 'student' | 'teacher' | 'college_student' | 'lecturer' | string;
  teacherTier?: 'standard' | 'verified' | string;
  isVerifiedTeacher?: boolean;
  verifiedTeacher?: boolean;
  teacherVerificationRequested?: boolean;
  teacherVerificationRequestedAt?: string;
  teacherVerificationNotes?: string;
  school?: string;
  grade?: string;
  major?: string;
  subject?: string;
  teachingGrades?: string[];
  subjects?: string[];
  lastSchoolYearUpdate?: string;
  customGeminiKey?: string;
}

export interface ActiveSession {
  sessionId: string;
  deviceLabel: string;
  platform: string;
  browser: string;
  ipSummary: string;
  lastActiveRelative: string;
  isCurrent?: boolean;
}

export interface TrustedDevice {
  deviceId: string;
  deviceName: string;
  platform: string;
  browser: string;
  createdRelative: string;
  lastUsedRelative: string;
}

export interface SecurityActivityEvent {
  id?: string;
  description: string;
  ipSummary: string;
  relativeTime: string;
  timestamp?: number;
}

export interface CountryInfo {
  code: string;
  name: string;
  flagUrl: string;
}
