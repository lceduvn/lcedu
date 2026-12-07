import React, { useState, useEffect, useMemo } from 'react';
import {
  FileEdit,
  List,
  Play,
  Lock,
  ArrowLeft,
  AlertCircle,
  ShieldCheck,
  GraduationCap,
  Sparkles,
  Key,
  ExternalLink,
  Users,
  CheckCircle2,
  BadgeCheck,
  Plus,
  Bookmark,
  Send,
  Sliders,
  Clock,
  EyeOff,
  Copy,
  LayoutGrid,
  Save,
  Check,
  Layers,
  HelpCircle,
  FileText,
} from 'lucide-react';
import { Toast } from './components/Toast';
import { EditorTab } from './components/EditorTab';
import { ExamBuilderDashboard } from './components/ExamBuilderDashboard';
import { PostsTab } from './components/PostsTab';
import { RunnerTab } from './components/RunnerTab';
import { ExamSettingsSection } from './components/ExamSettingsSection';
import { ExamAuditSection } from './components/ExamAuditSection';
import { AIGenModal } from './components/modals/AIGenModal';
import { AIReviewModal } from './components/modals/AIReviewModal';
import { AIExplanationModal } from './components/modals/AIExplanationModal';
import { GeminiKeyModal } from './components/modals/GeminiKeyModal';
import {
  listenToAdminAuth,
  subscribeToQuizzesRealtime,
  subscribeToCategoriesRealtime,
  publishQuizToFirestore,
  deleteQuizFromFirestore,
  fetchQuizById,
  toggleQuizHidden,
  canUserEditQuiz,
  DEFAULT_CATEGORIES,
} from './services/firebaseService';
import { isValidShortDecimalAnswer } from './services/aiService';
import type {
  AdminUser,
  QuizRecord,
  Question,
  ExamStructure,
  PassageContext,
  EduCategoriesConfig,
  ToastMessage,
  ExamProctoringConfig,
  AttachedExamDocument,
  ExamDisplayMode,
  ExamVariant,
  VariantShuffleMode,
} from './types';
import { isBetaExamRoute, buildBetaUrl } from './components/beta/betaRouting';

const TEACHER_DRAFT_KEY = 'edu_teacher_editor_draft_v3';

function cleanTeacherPath(pathname: string): string {
  let p = (pathname || '/').toLowerCase().replace(/\/+$/, '') || '/';
  if (p === '/edu' || p === '/edu/') return '/';
  if (p.startsWith('/edu/')) {
    p = p.substring(4) || '/';
  }
  if (p === '/beta') return '/beta';
  if (p.startsWith('/beta/')) {
    p = p.substring(5) || '/';
  }
  return p;
}

function resolveTeacherNavPath(path: string): string {
  return isBetaExamRoute() ? buildBetaUrl(path) : path;
}

interface TeacherEduAppProps {
  currentPath?: string;
}

export const TeacherEduApp: React.FC<TeacherEduAppProps> = ({ currentPath: propCurrentPath }) => {
  // Navigation & Route state
  const [currentPath, setCurrentPath] = useState<string>(() => {
    if (propCurrentPath) return cleanTeacherPath(propCurrentPath);
    if (typeof window !== 'undefined') return cleanTeacherPath(window.location.pathname);
    return '/teacher/exam';
  });

  useEffect(() => {
    if (propCurrentPath) {
      setCurrentPath(cleanTeacherPath(propCurrentPath));
    }
  }, [propCurrentPath]);

  // Synchronize route with SPA events and history popstate
  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(cleanTeacherPath(window.location.pathname));
    };
    const handleRouteChanged = (e: any) => {
      if (e?.detail?.path) {
        setCurrentPath(cleanTeacherPath(e.detail.path));
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('cl-route-changed', handleRouteChanged);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('cl-route-changed', handleRouteChanged);
    };
  }, []);

  // Parse active route:
  // 1. /teacher/exam -> mode: 'list' (Kho đề)
  // 2. /teacher/exam/taode -> mode: 'editor', examId: null, isNew: true
  // 3. /teacher/exam/:id -> mode: 'editor', examId: id, isNew: false
  const route = useMemo(() => {
    const p = currentPath;
    if (p === '/teacher/exam' || p === '/teacher/exam/' || p === '/teacher') {
      return { mode: 'list' as const, examId: null, isNew: false };
    }
    if (p === '/teacher/exam/taode') {
      return { mode: 'editor' as const, examId: null, isNew: true };
    }
    if (p.startsWith('/teacher/exam/')) {
      const sub = p.replace('/teacher/exam/', '').split('/')[0].trim();
      if (sub && sub !== 'taode') {
        return { mode: 'editor' as const, examId: sub, isNew: false };
      }
    }
    return { mode: 'list' as const, examId: null, isNew: false };
  }, [currentPath]);

  // Auth state
  const [user, setUser] = useState<AdminUser | null>(null);
  const [isAuthorized, setIsAuthorized] = useState<boolean>(false);
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string>('');

  // Sub-tab inside Exam Studio: 'questions' | 'settings' | 'audit' | 'runner'
  const [editorSubTab, setEditorSubTab] = useState<'questions' | 'settings' | 'audit' | 'runner'>('questions');
  // Canvas mode inside question tab: 'visual' (thẻ trực quan) | 'canvas' (Canvas A4)
  const [editorCanvasMode, setEditorCanvasMode] = useState<'visual' | 'canvas'>('visual');

  // Realtime system categories
  const [categories, setCategories] = useState<EduCategoriesConfig>(DEFAULT_CATEGORIES);

  // Realtime quizzes
  const [quizzes, setQuizzes] = useState<QuizRecord[]>([]);
  const [isRealtimeConnected, setIsRealtimeConnected] = useState<boolean>(false);

  // Editor metadata state
  const [pubId, setPubId] = useState<string>('');
  const [pubTitle, setPubTitle] = useState<string>('');
  const [pubClass, setPubClass] = useState<string>('');
  const [pubSubject, setPubSubject] = useState<string>('');
  const [examType, setExamType] = useState<string>('');
  const [matrixDuration, setMatrixDuration] = useState<number>(45);
  const [fullDuration, setFullDuration] = useState<number>(90);
  const [pubTag, setPubTag] = useState<string>('');
  const [metaAuthor, setMetaAuthor] = useState<string>('');
  const [linkedLessonId, setLinkedLessonId] = useState<string>('');
  const [linkedLessonTitle, setLinkedLessonTitle] = useState<string>('');
  const [collaborators, setCollaborators] = useState<string[]>([]);
  const [collaboratorCodeIds, setCollaboratorCodeIds] = useState<string[]>([]);
  const [accessType, setAccessType] = useState<'all' | 'restricted'>('all');
  const [allowedCodeIds, setAllowedCodeIds] = useState<string[]>([]);
  const [metaYear, setMetaYear] = useState<string>('');
  const [metaSchool, setMetaSchool] = useState<string>('LC Edu');
  const [pubDesc, setPubDesc] = useState<string>('');
  const [pubHot, setPubHot] = useState<boolean>(false);
  const [pubComingSoon, setPubComingSoon] = useState<boolean>(false);
  const [pubHidden, setPubHidden] = useState<boolean>(false);
  const [pubHideLevel, setPubHideLevel] = useState<'standard' | 'strict'>('standard');
  const [pubAllowTakeWhenHidden, setPubAllowTakeWhenHidden] = useState<boolean>(false);
  const [allowGuestExam, setAllowGuestExam] = useState<boolean>(false);
  const [isDraft, setIsDraft] = useState<boolean>(true);
  const [editorViewMode, setEditorViewMode] = useState<'visual' | 'json'>('visual');
  const [proctoring, setProctoring] = useState<ExamProctoringConfig>({
    enabled: false,
    appliedModes: 'exam_only',
    requireLogin: true,
    requireCamera: true,
    recordAudio: true,
    recordScreenLog: true,
    randomSnapshots: true,
  });

  // Structure & Passages & Questions
  const [structure, setStructure] = useState<ExamStructure>({
    enabled: true,
    counts: { multiple: 12, truefalse: 4, short: 6, essay: 0 },
    shuffleWithinType: true,
    allowReview: true,
    allowAiSupport: true,
    matrixDuration: 45,
    fullDuration: 90,
  });
  const [structPoints, setStructPoints] = useState({
    multiple: 0.25,
    truefalse: 1.0,
    short: 0.5,
    essay: 2.0,
    matching: 1.0,
    cloze: 1.0,
    ordering: 1.0,
    multiselect: 1.0,
    grouping: 1.0,
    error_identification: 0.5,
  });
  const [passages, setPassages] = useState<PassageContext[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [isPublishing, setIsPublishing] = useState<boolean>(false);

  // File đề thi & Nhiều mã đề
  const [attachedDocument, setAttachedDocument] = useState<AttachedExamDocument | null | undefined>(null);
  const [examDisplayMode, setExamDisplayMode] = useState<ExamDisplayMode>(() => {
    if (typeof window !== 'undefined' && (window.location.search.includes('mode=file') || window.location.hash.includes('mode=file'))) {
      return 'file_only';
    }
    return 'interactive_only';
  });
  const [examVariants, setExamVariants] = useState<ExamVariant[]>([]);
  const [variantShuffleMode, setVariantShuffleMode] = useState<VariantShuffleMode>('fixed_variants');

  // Mandatory AI Audit state
  const [auditScore, setAuditScore] = useState<number | undefined>(undefined);
  const [auditRemarks, setAuditRemarks] = useState<string>('');
  const [auditPassed, setAuditPassed] = useState<boolean>(false);
  const [auditTimestamp, setAuditTimestamp] = useState<number | undefined>(undefined);
  const [auditSignature, setAuditSignature] = useState<string>('');
  const [auditDetails, setAuditDetails] = useState<any | undefined>(undefined);

  // Modals
  const [isAIGenOpen, setIsAIGenOpen] = useState(false);
  const [isAIReviewOpen, setIsAIReviewOpen] = useState(false);
  const [isAIExplanationOpen, setIsAIExplanationOpen] = useState(false);
  const [isGeminiKeyOpen, setIsGeminiKeyOpen] = useState(false);

  // Helper kiểm tra API Key bắt buộc cho công cụ AI
  const checkHasApiKey = () => {
    try {
      let key = user?.customGeminiKey || '';
      if (!key) {
        const rawUser = localStorage.getItem('nd_user');
        if (rawUser) {
          const u = JSON.parse(rawUser);
          key = u.customGeminiKey || '';
        }
      }
      if (!key) {
        key = localStorage.getItem('custom_gemini_key') || localStorage.getItem('gemini_api_key') || '';
      }
      return Boolean(key && key.trim() && !key.includes('PLACEHOLDER'));
    } catch (_) {
      return false;
    }
  };

  const handleOpenAiFeature = (action: () => void) => {
    if (!checkHasApiKey()) {
      addToast('Vui lòng nhập Google Gemini API Key từ aistudio.google.com để sử dụng công cụ AI này.', true);
      setIsGeminiKeyOpen(true);
      return;
    }
    action();
  };

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = (text: string, isError = false, type?: 'success' | 'error' | 'info') => {
    const id = `${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const finalType = type || (isError ? 'error' : 'success');
    setToasts((prev) => [...prev, { id, text, type: finalType }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Restore Draft on mount if creating a new exam
  useEffect(() => {
    try {
      const raw = localStorage.getItem(TEACHER_DRAFT_KEY);
      if (raw && route.isNew) {
        const d = JSON.parse(raw);
        if (d.pubTitle) setPubTitle(d.pubTitle);
        if (d.pubClass) setPubClass(d.pubClass);
        if (d.pubSubject) setPubSubject(d.pubSubject);
        if (d.examType) setExamType(d.examType);
        if (d.matrixDuration) setMatrixDuration(d.matrixDuration);
        if (d.fullDuration) setFullDuration(d.fullDuration);
        if (d.pubTag) setPubTag(d.pubTag);
        if (d.metaAuthor !== undefined) setMetaAuthor(d.metaAuthor);
        if (Array.isArray(d.collaborators)) setCollaborators(d.collaborators);
        if (d.metaYear) setMetaYear(d.metaYear);
        if (d.metaSchool) setMetaSchool(d.metaSchool);
        if (d.pubDesc) setPubDesc(d.pubDesc);
        if (d.pubHidden !== undefined) setPubHidden(d.pubHidden);
        if (d.pubHideLevel) setPubHideLevel(d.pubHideLevel);
        if (d.pubAllowTakeWhenHidden !== undefined) setPubAllowTakeWhenHidden(d.pubAllowTakeWhenHidden);
        if (d.linkedLessonId) setLinkedLessonId(d.linkedLessonId);
        if (d.linkedLessonTitle) setLinkedLessonTitle(d.linkedLessonTitle);
        if (d.attachedDocument) setAttachedDocument(d.attachedDocument);
        if (d.examDisplayMode) setExamDisplayMode(d.examDisplayMode);
        if (Array.isArray(d.examVariants)) setExamVariants(d.examVariants);
        if (d.variantShuffleMode) setVariantShuffleMode(d.variantShuffleMode);
        if (d.proctoring) setProctoring(d.proctoring);
        if (d.structure) setStructure(d.structure);
        if (d.structPoints) setStructPoints(d.structPoints);
        if (Array.isArray(d.passages)) setPassages(d.passages);
        if (Array.isArray(d.questions) && d.questions.length > 0) setQuestions(d.questions);
        if (d.isDraft !== undefined) setIsDraft(Boolean(d.isDraft));
      }
    } catch (_) {}
  }, []);

  // Autosave Draft
  useEffect(() => {
    const timer = setTimeout(() => {
      if (questions.length > 0 || pubTitle) {
        const payload = {
          pubId,
          pubTitle,
          pubClass,
          pubSubject,
          examType,
          matrixDuration,
          fullDuration,
          pubTag,
          metaAuthor,
          collaborators,
          metaYear,
          metaSchool,
          pubDesc,
          linkedLessonId,
          linkedLessonTitle,
          attachedDocument,
          examDisplayMode,
          examVariants,
          variantShuffleMode,
          pubHidden,
          pubHideLevel,
          pubAllowTakeWhenHidden,
          isDraft,
          proctoring,
          structure,
          structPoints,
          passages,
          questions,
        };
        try {
          localStorage.setItem(TEACHER_DRAFT_KEY, JSON.stringify(payload));
        } catch (_) {}
      }
    }, 1500);

    return () => clearTimeout(timer);
  }, [
    pubId,
    pubTitle,
    pubClass,
    pubSubject,
    examType,
    matrixDuration,
    fullDuration,
    pubTag,
    metaAuthor,
    collaborators,
    metaYear,
    metaSchool,
    pubDesc,
    pubHidden,
    pubHideLevel,
    pubAllowTakeWhenHidden,
    isDraft,
    attachedDocument,
    examDisplayMode,
    examVariants,
    variantShuffleMode,
    structure,
    structPoints,
    passages,
    questions,
  ]);

  // Auth gate listener
  useEffect(() => {
    let unsubAuth: (() => void) | null = null;
    listenToAdminAuth((authedUser, authorized, err) => {
      setUser(authedUser);
      setIsAuthorized(authorized);
      setAuthChecking(false);
      if (err) setAuthError(err);

      if (authedUser) {
        setMetaAuthor((prev) => {
          if (!prev || prev.trim() === '') {
            return authedUser.ndid || authedUser.displayName || authedUser.uid || 'Nhật Đăng - Admin';
          }
          return prev;
        });
      }
    }).then((u) => {
      unsubAuth = u;
    });

    return () => {
      if (unsubAuth) unsubAuth();
    };
  }, []);

  // Realtime categories listener
  useEffect(() => {
    let unsubCat: (() => void) | null = null;
    subscribeToCategoriesRealtime((cat) => {
      setCategories(cat);
    }).then((u) => {
      unsubCat = u;
    });

    return () => {
      if (unsubCat) unsubCat();
    };
  }, []);

  // Realtime quizzes listener
  useEffect(() => {
    let unsubQuizzes: (() => void) | null = null;
    if (isAuthorized) {
      subscribeToQuizzesRealtime(
        (remoteQuizzes) => {
          setQuizzes(remoteQuizzes);
          setIsRealtimeConnected(true);
        },
        (err) => {
          console.warn('Lỗi Firestore Quizzes:', err);
          setIsRealtimeConnected(false);
        }
      ).then((u) => {
        unsubQuizzes = u;
      });
    }

    return () => {
      if (unsubQuizzes) unsubQuizzes();
    };
  }, [isAuthorized]);

  // Synchronize route with active exam state
  useEffect(() => {
    if (route.mode === 'editor') {
      if (route.isNew) {
        // Mở trình tạo đề mới: Nếu đang chứa dữ liệu của đề cũ có ID thì reset để tạo mới sạch sẽ
        if (pubId && pubId !== '') {
          setPubId('');
          setPubTitle('');
          setLinkedLessonId('');
          setLinkedLessonTitle('');
          setQuestions([]);
          setPassages([]);
          setIsDraft(true);
          setAuditScore(undefined);
          setAuditSignature('');
          setAuditPassed(false);
        }
      } else if (route.examId) {
        // Mở trình sửa đề có mã đề: Nếu chưa nạp đúng ID này thì nạp từ Firestore
        if (pubId.toLowerCase() !== route.examId.toLowerCase()) {
          handleLoadPostToEditor(route.examId, false);
        }
      }
    }
  }, [route.mode, route.isNew, route.examId]);

  // Save as Draft (Lưu nháp - KHÔNG đưa lên kho đề thi công khai)
  const handleSaveDraft = async () => {
    let id = pubId.trim().toLowerCase();
    if (!id) {
      const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
      let res = '';
      for (let i = 0; i < 6; i++) res += chars[Math.floor(Math.random() * chars.length)];
      id = res;
      setPubId(id);
    }

    const effectiveTitle = pubTitle.trim() || 'Đề kiểm tra chưa đặt tên';
    setIsPublishing(true);
    try {
      addToast('Đang lưu bản nháp...', false, 'info');

      // Check existing permissions
      const existing = await fetchQuizById(id);
      if (existing) {
        const isOwnerOrAdmin =
          user?.adminLevel === 'owner' || user?.role === 'admin' || user?.adminLevel === 'admin';
        const isCreator =
          (existing.creatorUid && existing.creatorUid === user?.uid) ||
          (existing.creatorNdid && user?.ndid && existing.creatorNdid.toLowerCase() === user.ndid.toLowerCase());
        const isCollaborator =
          Array.isArray(existing.collaborators) &&
          user?.ndid &&
          existing.collaborators.some((c) => c.toLowerCase() === user.ndid?.toLowerCase());

        if (!isOwnerOrAdmin && !isCreator && !isCollaborator) {
          addToast(
            `Mã đề "${id.toUpperCase()}" đã được tạo bởi người khác. Vui lòng đổi mã đề khác.`,
            true
          );
          setIsPublishing(false);
          return;
        }
      }

      // Calculate points
      let calcPoints = questions.reduce((sum, q) => {
        const p =
          q.points !== undefined
            ? Number(q.points)
            : q.type === 'truefalse'
            ? structPoints.truefalse
            : q.type === 'short'
            ? structPoints.short
            : q.type === 'essay'
            ? structPoints.essay
            : structPoints.multiple;
        return sum + (isNaN(p) ? 0 : p);
      }, 0);
      calcPoints = Math.round(calcPoints * 100) / 100;

      const examLayout = {
        multiple: { count: structure.counts.multiple, pointsPerQ: structPoints.multiple },
        truefalse: { count: structure.counts.truefalse, pointsPerQ: structPoints.truefalse },
        short: { count: structure.counts.short, pointsPerQ: structPoints.short },
        essay: { count: structure.counts.essay, pointsPerQ: structPoints.essay },
      };

      const quizDataObj = {
        title: effectiveTitle,
        class: pubClass.trim(),
        grade: pubClass.trim(),
        subject: pubSubject.trim(),
        examType: examType.trim(),
        duration: matrixDuration,
        matrixDuration,
        fullDuration,
        author: metaAuthor.trim(),
        school: metaSchool.trim() || 'LC Edu',
        year: metaYear.trim(),
        collaborators,
        collaboratorCodeIds,
        accessType,
        allowedCodeIds,
        totalPoints: calcPoints,
        allowReview: structure.allowReview ?? true,
        allowAiSupport: structure.allowedModes === 'exam' ? false : (structure.allowAiSupport ?? true),
        auditScore,
        auditRemarks,
        auditPassed,
        auditTimestamp: auditTimestamp || Date.now(),
        auditSignature,
        auditDetails,
        examStructure: {
          ...structure,
          matrixDuration,
          fullDuration,
        },
        config: {
          testDuration: matrixDuration * 60,
          matrixDuration,
          fullDuration,
          examLayout,
          proctoring,
        },
        proctoring,
        passages,
        questions,
        isHidden: pubHidden,
        hideLevel: pubHideLevel,
        allowTakeWhenHidden: pubAllowTakeWhenHidden,
        allowGuestExam,
        linkedLessonId: linkedLessonId || undefined,
        linkedLessonTitle: linkedLessonTitle || undefined,
        attachedDocument: attachedDocument || undefined,
        examDisplayMode,
        examVariants: examVariants && examVariants.length > 0 ? examVariants : undefined,
        variantShuffleMode,
        isDraft: true,
        status: 'draft' as const,
      };

      const quizRecord: QuizRecord = {
        id: id.toUpperCase(),
        creatorUid: user?.uid || '0000',
        creatorNdid: user?.ndid || '0000',
        creatorCodeId: user?.codeId || user?.uid || '0000',
        author: metaAuthor.trim(),
        school: metaSchool.trim() || 'LC Edu',
        year: metaYear.trim(),
        collaborators,
        collaboratorCodeIds,
        accessType,
        allowedCodeIds,
        title: effectiveTitle,
        description: pubDesc.trim(),
        grade: pubClass.trim(),
        class: pubClass.trim(),
        subject: pubSubject.trim(),
        examType: examType.trim(),
        duration: matrixDuration,
        matrixDuration,
        fullDuration,
        allowReview: structure.allowReview ?? true,
        allowAiSupport: structure.allowedModes === 'exam' ? false : (structure.allowAiSupport ?? true),
        auditScore,
        auditRemarks,
        auditPassed,
        auditTimestamp: auditTimestamp || Date.now(),
        auditSignature,
        auditDetails,
        examStructure: {
          ...structure,
          matrixDuration,
          fullDuration,
        },
        tag: pubTag.trim(),
        isHot: pubHot,
        isComingSoon: pubComingSoon,
        isHidden: pubHidden,
        hideLevel: pubHideLevel,
        allowTakeWhenHidden: pubAllowTakeWhenHidden,
        allowGuestExam,
        isVerifiedTeacher: Boolean(
          user?.isVerifiedTeacher ||
          user?.teacherTier === 'verified' ||
          user?.adminLevel === 'owner' ||
          user?.role === 'admin'
        ),
        authorVerified: Boolean(
          user?.isVerifiedTeacher ||
          user?.teacherTier === 'verified' ||
          user?.adminLevel === 'owner' ||
          user?.role === 'admin'
        ),
        visibility: 'private',
        isDraft: true,
        status: 'draft',
        linkedLessonId: linkedLessonId || undefined,
        linkedLessonTitle: linkedLessonTitle || undefined,
        attachedDocument: attachedDocument || undefined,
        examDisplayMode,
        examVariants: examVariants && examVariants.length > 0 ? examVariants : undefined,
        variantShuffleMode,
        proctoring,
        passages,
        quizData: quizDataObj,
      };

      await publishQuizToFirestore(quizRecord, user);

      // Cập nhật URL nếu đang ở /teacher/exam/taode, KHÔNG điều hướng đi đâu!
      const targetPath = resolveTeacherNavPath(`/teacher/exam/${id.toLowerCase()}`);
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', targetPath);
        window.dispatchEvent(
          new CustomEvent('cl-route-changed', {
            detail: { path: targetPath, fullUrl: targetPath },
          })
        );
      }
      setIsDraft(true);
      setPubId(id);
      addToast(`Đã lưu bản nháp an toàn (mã đề: ${id.toUpperCase()}). Đề thi chưa được đưa lên kho đề.`);
    } catch (err: any) {
      addToast('Lỗi lưu bản nháp: ' + (err?.message || err), true);
    } finally {
      setIsPublishing(false);
    }
  };

  // Publish Quiz (Đăng đề chính thức - Xuất bản lên hệ thống, KHÔNG điều hướng)
  const handlePublish = async () => {
    let id = pubId.trim().toLowerCase();
    if (!id) {
      const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
      let res = '';
      for (let i = 0; i < 6; i++) res += chars[Math.floor(Math.random() * chars.length)];
      id = res;
      setPubId(id);
    }

    if (!pubTitle.trim()) {
      addToast('Vui lòng nhập Tiêu đề đề thi.', true);
      return;
    }

    if (questions.length === 0) {
      addToast('Đề thi phải có ít nhất 1 câu hỏi.', true);
      return;
    }

    // Validate short answers
    const invalidShort = questions.findIndex(
      (q) => q.type === 'short' && !isValidShortDecimalAnswer((q as any).correct)
    );
    // Kiểm tra tính hợp lệ của câu hỏi ngắn
    if (invalidShort >= 0) {
      addToast(`Câu ${invalidShort + 1}: đáp án trả lời ngắn phải là số thập phân.`, true);
      return;
    }

    const isTeacherVerified = Boolean(
      user?.isVerifiedTeacher ||
      user?.teacherTier === 'verified' ||
      user?.adminLevel === 'owner' ||
      user?.role === 'admin'
    );
    const isAuditPassed = auditScore !== undefined && auditScore >= 80;

    // Trạng thái xuất bản theo quy định:
    // - Giáo viên chưa xác thực hoặc đề chưa đạt chuẩn 80/100 điểm: Chuyển sang pending_approval (chờ duyệt)
    let publishStatus: 'published' | 'pending_approval' = 'published';
    if (!isTeacherVerified || !isAuditPassed) {
      publishStatus = 'pending_approval';
    }

    setIsPublishing(true);
    try {
      addToast('Đang lưu và xuất bản đề thi lên hệ thống...', false, 'info');

      // Check existing permissions
      const existing = await fetchQuizById(id);
      if (existing) {
        const isOwnerOrAdmin =
          user?.adminLevel === 'owner' || user?.role === 'admin' || user?.adminLevel === 'admin';
        const isCreator =
          (existing.creatorUid && existing.creatorUid === user?.uid) ||
          (existing.creatorNdid && user?.ndid && existing.creatorNdid.toLowerCase() === user.ndid.toLowerCase());
        const isCollaborator =
          Array.isArray(existing.collaborators) &&
          user?.ndid &&
          existing.collaborators.some((c) => c.toLowerCase() === user.ndid?.toLowerCase());

        if (!isOwnerOrAdmin && !isCreator && !isCollaborator) {
          addToast(
            `Mã đề "${id.toUpperCase()}" đã được tạo bởi người khác. Vui lòng đổi mã đề khác.`,
            true
          );
          setIsPublishing(false);
          return;
        }
      }

      // Calculate points
      let calcPoints = questions.reduce((sum, q) => {
        const p =
          q.points !== undefined
            ? Number(q.points)
            : q.type === 'truefalse'
            ? structPoints.truefalse
            : q.type === 'short'
            ? structPoints.short
            : q.type === 'essay'
            ? structPoints.essay
            : structPoints.multiple;
        return sum + (isNaN(p) ? 0 : p);
      }, 0);
      calcPoints = Math.round(calcPoints * 100) / 100;

      const examLayout = {
        multiple: { count: structure.counts.multiple, pointsPerQ: structPoints.multiple },
        truefalse: { count: structure.counts.truefalse, pointsPerQ: structPoints.truefalse },
        short: { count: structure.counts.short, pointsPerQ: structPoints.short },
        essay: { count: structure.counts.essay, pointsPerQ: structPoints.essay },
      };

      const quizDataObj = {
        title: pubTitle.trim(),
        class: pubClass.trim(),
        grade: pubClass.trim(),
        subject: pubSubject.trim(),
        examType: examType.trim(),
        duration: matrixDuration,
        matrixDuration,
        fullDuration,
        author: metaAuthor.trim(),
        school: metaSchool.trim() || 'LC Edu',
        year: metaYear.trim(),
        collaborators,
        collaboratorCodeIds,
        accessType,
        allowedCodeIds,
        totalPoints: calcPoints,
        allowReview: structure.allowReview ?? true,
        allowAiSupport: structure.allowedModes === 'exam' ? false : (structure.allowAiSupport ?? true),
        auditScore,
        auditRemarks,
        auditPassed,
        auditTimestamp: auditTimestamp || Date.now(),
        auditSignature,
        auditDetails,
        examStructure: {
          ...structure,
          matrixDuration,
          fullDuration,
        },
        config: {
          testDuration: matrixDuration * 60,
          matrixDuration,
          fullDuration,
          examLayout,
          proctoring,
        },
        proctoring,
        passages,
        questions,
        isHidden: pubHidden,
        hideLevel: pubHideLevel,
        allowTakeWhenHidden: pubAllowTakeWhenHidden,
        allowGuestExam,
        linkedLessonId: linkedLessonId || undefined,
        linkedLessonTitle: linkedLessonTitle || undefined,
        attachedDocument: attachedDocument || undefined,
        examDisplayMode,
        examVariants: examVariants && examVariants.length > 0 ? examVariants : undefined,
        variantShuffleMode,
        isDraft: false,
        status: publishStatus,
      };

      const quizRecord: QuizRecord = {
        id: id.toUpperCase(),
        creatorUid: user?.uid || '0000',
        creatorNdid: user?.ndid || '0000',
        creatorCodeId: user?.codeId || user?.uid || '0000',
        author: metaAuthor.trim(),
        school: metaSchool.trim() || 'LC Edu',
        year: metaYear.trim(),
        collaborators,
        collaboratorCodeIds,
        accessType,
        allowedCodeIds,
        title: pubTitle.trim(),
        description: pubDesc.trim(),
        grade: pubClass.trim(),
        class: pubClass.trim(),
        subject: pubSubject.trim(),
        examType: examType.trim(),
        duration: matrixDuration,
        matrixDuration,
        fullDuration,
        allowReview: structure.allowReview ?? true,
        allowAiSupport: structure.allowedModes === 'exam' ? false : (structure.allowAiSupport ?? true),
        auditScore,
        auditRemarks,
        auditPassed,
        auditTimestamp: auditTimestamp || Date.now(),
        auditSignature,
        auditDetails,
        examStructure: {
          ...structure,
          matrixDuration,
          fullDuration,
        },
        tag: pubTag.trim(),
        isHot: pubHot,
        isComingSoon: pubComingSoon,
        isHidden: pubHidden,
        hideLevel: pubHideLevel,
        allowTakeWhenHidden: pubAllowTakeWhenHidden,
        allowGuestExam,
        isVerifiedTeacher: Boolean(
          user?.isVerifiedTeacher ||
          user?.teacherTier === 'verified' ||
          user?.adminLevel === 'owner' ||
          user?.role === 'admin'
        ),
        authorVerified: Boolean(
          user?.isVerifiedTeacher ||
          user?.teacherTier === 'verified' ||
          user?.adminLevel === 'owner' ||
          user?.role === 'admin'
        ),
        visibility: 'public',
        isDraft: false,
        status: publishStatus,
        linkedLessonId: linkedLessonId || undefined,
        linkedLessonTitle: linkedLessonTitle || undefined,
        attachedDocument: attachedDocument || undefined,
        examDisplayMode,
        examVariants: examVariants && examVariants.length > 0 ? examVariants : undefined,
        variantShuffleMode,
        proctoring,
        passages,
        quizData: quizDataObj,
      };

      await publishQuizToFirestore(quizRecord, user);

      // Cập nhật URL nếu đang ở /teacher/exam/taode, KHÔNG ĐIỀU HƯỚNG!
      const targetPath = resolveTeacherNavPath(`/teacher/exam/${id.toLowerCase()}`);
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', targetPath);
        window.dispatchEvent(
          new CustomEvent('cl-route-changed', {
            detail: { path: targetPath, fullUrl: targetPath },
          })
        );
      }
      setIsDraft(false);
      setPubId(id);

      if (!isTeacherVerified) {
        addToast(
          `Đã lưu đề "${pubTitle}" (Mã: ${id.toUpperCase()}). Tài khoản giáo viên cần xác thực và được Admin duyệt để hiển thị trên cổng khảo thí chính thức.`
        );
      } else if (!isAuditPassed) {
        addToast(
          `Đã lưu đề "${pubTitle}" (Mã: ${id.toUpperCase()}). Cần thẩm định đạt từ 80/100 điểm để đủ điều kiện Admin duyệt đưa lên trang tìm đề công khai.`
        );
      } else {
        addToast(
          `Đã gửi đề đạt chuẩn "${pubTitle}" (Mã: ${id.toUpperCase()}) tới Admin phê duyệt đưa lên cổng khảo thí chính thức!`
        );
      }
    } catch (err: any) {
      addToast('Lỗi xuất bản đề: ' + (err?.message || err), true);
    } finally {
      setIsPublishing(false);
    }
  };

  // Toggle Hidden (Tạm thời ẩn đề thi)
  const handleToggleHidden = async (
    quizId: string,
    currentVal: boolean,
    hideLevel: 'standard' | 'strict' = 'standard',
    allowTakeWhenHidden: boolean = false,
    targetVal?: boolean
  ) => {
    try {
      const targetQuiz = quizzes.find((q) => q.id.toUpperCase() === quizId.toUpperCase());
      const canEdit = targetQuiz ? canUserEditQuiz(user, targetQuiz) : false;
      const isAdmin = user?.adminLevel === 'owner' || user?.role === 'admin' || user?.adminLevel === 'admin';
      if (!isAdmin && !canEdit) {
        addToast('Bạn không có quyền thay đổi trạng thái đề thi này.', true);
        return;
      }
      const newVal = await toggleQuizHidden(quizId, currentVal, hideLevel, allowTakeWhenHidden, targetVal);
      addToast(
        newVal
          ? `Đề ${quizId} đã tạm ẩn (${hideLevel === 'strict' ? 'triệt để khỏi Cổng khảo thí' : 'tiêu chuẩn'})${allowTakeWhenHidden ? ' - Vẫn mở link làm bài' : ''}.`
          : `Đề ${quizId} hiện đã mở hiển thị lại.`
      );
    } catch (e: any) {
      addToast('Lỗi thay đổi trạng thái ẩn đề: ' + (e?.message || e), true);
    }
  };

  // Load post back to editor
  const handleLoadPostToEditor = async (id: string, shouldNavigate = true) => {
    try {
      addToast('Đang nạp đề vào trình soạn thảo...', false, 'info');
      const record = await fetchQuizById(id);
      if (!record) {
        addToast('Không tìm thấy đề thi trên Firestore.', true);
        return;
      }

      const qData = record.quizData || (record as any);
      setPubId(record.id.toLowerCase());
      setPubTitle(qData.title || record.title || '');
      setPubClass(qData.class || qData.grade || record.grade || record.class || '');
      setPubSubject(qData.subject || record.subject || '');
      setExamType(qData.examType || record.examType || '');
      setMatrixDuration(record.matrixDuration || qData.matrixDuration || record.duration || 45);
      setFullDuration(record.fullDuration || qData.fullDuration || 90);
      setPubTag(record.tag || '');
      setMetaAuthor(record.author || qData.author || '');
      setCollaborators(Array.isArray(record.collaborators) ? record.collaborators : []);
      setCollaboratorCodeIds(
        Array.isArray(record.collaboratorCodeIds)
          ? record.collaboratorCodeIds
          : Array.isArray(qData.collaboratorCodeIds)
          ? qData.collaboratorCodeIds
          : []
      );
      setAccessType(record.accessType || qData.accessType || 'all');
      setAllowedCodeIds(
        Array.isArray(record.allowedCodeIds)
          ? record.allowedCodeIds
          : Array.isArray(qData.allowedCodeIds)
          ? qData.allowedCodeIds
          : []
      );
      setMetaYear(record.year || qData.year || '');
      setMetaSchool(record.school || qData.school || 'LC Edu');
      setPubDesc(record.description || qData.description || '');
      setLinkedLessonId(record.linkedLessonId || qData.linkedLessonId || '');
      setLinkedLessonTitle(record.linkedLessonTitle || qData.linkedLessonTitle || '');
      setAttachedDocument(record.attachedDocument || qData.attachedDocument || null);
      setExamDisplayMode(record.examDisplayMode || qData.examDisplayMode || (record.attachedDocument || qData.attachedDocument ? 'both' : 'interactive_only'));
      setExamVariants(Array.isArray(record.examVariants) ? record.examVariants : Array.isArray(qData.examVariants) ? qData.examVariants : []);
      setVariantShuffleMode(record.variantShuffleMode || qData.variantShuffleMode || 'fixed_variants');
      setPubHot(Boolean(record.isHot));
      setPubComingSoon(Boolean(record.isComingSoon));
      setPubHidden(Boolean(record.isHidden || qData.isHidden));
      setPubHideLevel(record.hideLevel || qData.hideLevel || 'standard');
      setPubAllowTakeWhenHidden(Boolean(record.allowTakeWhenHidden ?? qData.allowTakeWhenHidden));
      setAllowGuestExam(Boolean(record.allowGuestExam ?? qData.allowGuestExam));
      setIsDraft(Boolean(record.isDraft ?? (record.status === 'draft') ?? qData.isDraft));

      if (record.proctoring || qData.proctoring || qData.config?.proctoring) {
        setProctoring(record.proctoring || qData.proctoring || qData.config?.proctoring);
      }

      if (qData.examStructure) {
        setStructure(qData.examStructure);
      }
      if (Array.isArray(record.passages || qData.passages)) {
        setPassages(record.passages || qData.passages || []);
      }
      setQuestions(qData.questions || record.questions || []);

      // Restore audit fields
      setAuditScore(record.auditScore ?? qData.auditScore);
      setAuditRemarks(record.auditRemarks || qData.auditRemarks || '');
      setAuditPassed(Boolean(record.auditPassed ?? qData.auditPassed));
      setAuditTimestamp(record.auditTimestamp || qData.auditTimestamp);
      setAuditSignature(record.auditSignature || qData.auditSignature || '');
      setAuditDetails(record.auditDetails || qData.auditDetails);

      if (shouldNavigate) {
        const targetUrl = resolveTeacherNavPath(`/teacher/exam/${id.toLowerCase()}`);
        if (typeof (window as any).navigateTo === 'function') {
          (window as any).navigateTo(targetUrl);
        } else if (typeof window !== 'undefined') {
          window.history.pushState(null, '', targetUrl);
          window.dispatchEvent(
            new CustomEvent('cl-route-changed', {
              detail: { path: targetUrl, fullUrl: targetUrl },
            })
          );
        }
      }

      setEditorSubTab('questions');
      addToast('Đã nạp đề vào trình soạn thảo thành công.');
    } catch (err: any) {
      addToast('Lỗi nạp đề: ' + (err?.message || err), true);
    }
  };

  // Delete post
  const handleDeletePost = async (id: string) => {
    if (!window.confirm(`Bạn có chắc chắn muốn xóa đề thi mã "${id}" khỏi hệ thống?`)) {
      return;
    }
    try {
      addToast('Đang xóa đề thi...', false, 'info');
      await deleteQuizFromFirestore(id);
      setQuizzes((prev) => prev.filter((q) => q.id !== id && q.id?.toUpperCase() !== id.toUpperCase()));
      addToast('Đã xóa đề thi thành công.');

      // Nếu đang mở trang sửa đề bị xóa, chuyển về danh sách kho đề
      if (route.mode === 'editor' && (route.examId === id || route.examId?.toUpperCase() === id.toUpperCase())) {
        const targetPath = '/teacher/exam';
        if (typeof window !== 'undefined') {
          window.history.pushState(null, '', targetPath);
          window.dispatchEvent(
            new CustomEvent('cl-route-changed', {
              detail: { path: targetPath, fullUrl: targetPath },
            })
          );
        }
      }
    } catch (err: any) {
      addToast('Lỗi xóa đề: ' + (err?.message || err), true);
    }
  };

  const handleCopyShareLink = (id: string) => {
    const url = `${window.location.origin}/exam/?id=${encodeURIComponent(id)}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(() => {
        addToast('Đã sao chép liên kết làm bài vào bộ nhớ tạm.');
      });
    } else {
      window.prompt('Sao chép liên kết làm bài thi:', url);
    }
  };

  const handleExportJson = () => {
    if (questions.length === 0) {
      addToast('Chưa có câu hỏi nào để xuất.', true);
      return;
    }
    const data = {
      title: pubTitle || 'LC Edu Quiz',
      subject: pubSubject,
      grade: pubClass,
      examType,
      author: metaAuthor,
      collaborators,
      matrixDuration,
      fullDuration,
      examStructure: structure,
      passages,
      questions,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quiz_${pubId || 'data'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    addToast('Đã tải tệp JSON về máy.');
  };

  // NDID: raw string preservation
  const displayNdid = user?.ndid || user?.displayName || user?.uid || 'Giáo viên';
  const isAdmin =
    user?.adminLevel === 'owner' || user?.role === 'admin' || user?.adminLevel === 'admin';

  const isVerifiedTeacher = Boolean(
    user?.isVerifiedTeacher ||
    user?.teacherTier === 'verified' ||
    user?.verifiedTeacher ||
    isAdmin
  );

  if (authChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-transparent font-sans">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-bold text-slate-500">Đang kiểm tra quyền truy cập Cổng Giáo viên...</p>
        </div>
      </div>
    );
  }

  // Require Login
  if (!user) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center px-4 bg-transparent font-sans">
        <div className="bg-white rounded-3xl p-8 max-w-md w-full text-center border border-slate-200/90 shadow-sm space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto text-2xl font-black">
            🔒
          </div>
          <h2 className="text-xl font-black text-slate-900">Yêu cầu đăng nhập</h2>
          <p className="text-xs text-slate-500 font-medium leading-relaxed">
            Công cụ soạn và quản lý đề thi chỉ dành cho giáo viên đã đăng nhập tài khoản LCID.
          </p>
          <a
            href={`/auth/login/?redirect=${encodeURIComponent(window.location.pathname)}`}
            className="inline-block w-full py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black transition-all shadow-xs"
          >
            Đăng nhập tài khoản LCID
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full w-full bg-transparent text-slate-800 font-sans overflow-hidden flex flex-col min-h-0">
      {/* Toast Feedback */}
      <Toast toasts={toasts} onDismiss={dismissToast} />

      {/* ========================================================= */}
      {/* VIEW 1: KHO ĐỀ & QUẢN LÝ ĐỀ THI (/teacher/exam)           */}
      {/* ========================================================= */}
      {route.mode === 'list' && (
        <div className="max-w-7xl w-full mx-auto px-3 py-3 md:px-6 flex-1 min-h-0 overflow-y-auto pb-16">
          <div className="space-y-6">
            {/* Header Kho đề */}
            <header className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white/95 backdrop-blur-md p-4 rounded-2xl border border-slate-200/80 shadow-xs">
              <div>
                <div className="flex items-center gap-2.5 text-xs font-bold text-slate-500 mb-1 flex-wrap">
                  <span className="flex items-center gap-1 text-blue-600 font-extrabold uppercase tracking-wider">
                    <GraduationCap className="w-4 h-4" />
                    Cổng Giáo Viên • LC Edu
                  </span>
                  <span className="text-slate-300">•</span>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isRealtimeConnected ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'
                      }`}
                    />
                    <span
                      className={`text-[11px] font-bold ${
                        isRealtimeConnected ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {isRealtimeConnected ? `Realtime Sync (${quizzes.length} đề)` : 'Ngoại tuyến'}
                    </span>
                  </div>
                </div>

                <h1 className="text-xl md:text-2xl font-extrabold tracking-tight text-slate-900 font-sans">
                  Kho Đề Thi &amp; Quản Lý Khảo Thí
                </h1>
                <p className="text-xs text-slate-500 mt-1 font-medium">
                  Soạn và quản lý đề thi chuẩn GDPT 2018.
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {/* Nút Tạo đề bằng tệp PDF */}
                <button
                  type="button"
                  onClick={() => {
                    setExamDisplayMode('file_only');
                    const nextUrl = resolveTeacherNavPath('/teacher/exam/taode?mode=file');
                    if (typeof (window as any).navigateTo === 'function') {
                      (window as any).navigateTo(nextUrl);
                    } else {
                      window.location.href = nextUrl;
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-indigo-600 via-blue-600 to-indigo-700 hover:from-indigo-500 hover:to-blue-500 active:scale-98 text-white text-xs font-black rounded-xl shadow-xs transition-all cursor-pointer"
                  title="Tải lên tệp đề thi PDF và điền phiếu đáp án"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Đề PDF &amp; Phiếu</span>
                </button>

                {/* Nút Tạo đề mới nổi bật */}
                <button
                  type="button"
                  onClick={() => {
                    setExamDisplayMode('interactive_only');
                    const nextUrl = resolveTeacherNavPath('/teacher/exam/taode');
                    if (typeof (window as any).navigateTo === 'function') {
                      (window as any).navigateTo(nextUrl);
                    } else {
                      window.location.href = nextUrl;
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 border border-slate-200 active:scale-98 text-slate-700 text-xs font-bold rounded-xl shadow-2xs transition-all cursor-pointer"
                  title="Biên soạn từng câu hỏi tương tác"
                >
                  <Plus className="w-3.5 h-3.5 text-slate-500" />
                  <span>Soạn đề mới</span>
                </button>

                {/* AI Generator Button */}
                <button
                  onClick={() => handleOpenAiFeature(() => setIsAIGenOpen(true))}
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white text-xs font-black rounded-xl shadow-xs transition-all active:scale-98 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>AI Tạo đề</span>
                </button>

                {/* Gemini Key */}
                <button
                  onClick={() => setIsGeminiKeyOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl border border-slate-200 transition-all cursor-pointer"
                  title="Cài đặt khóa cá nhân Gemini"
                >
                  <Key className="w-3.5 h-3.5 text-amber-600" />
                  <span>Gemini Key</span>
                </button>

                {/* Link to Class */}
                <a
                  href="/teacher/class"
                  title="Mở lớp học để theo dõi thí sinh và nhật ký thi theo thời gian thực"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-extrabold text-xs rounded-xl border border-emerald-200 transition-all shadow-xs"
                >
                  <Users className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Giám sát thi</span>
                </a>

                {/* Link to Hub */}
                <a
                  href="/teacher"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs rounded-xl border border-slate-200 transition-all shadow-xs"
                >
                  <GraduationCap className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Cổng GV</span>
                </a>
              </div>
            </header>

            {/* Banner Nhắc nhở Cấu hình Gemini API Key nếu chưa có */}
            {!checkHasApiKey() && (
              <div className="mb-4 p-3 bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-2xl flex items-center justify-between gap-3 text-xs text-amber-900 shadow-2xs">
                <div className="flex items-center gap-2">
                  <Key className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    Để sử dụng các tính năng AI (AI Tạo đề, Thẩm định GDPT 2018), vui lòng cấu hình <b>Google Gemini API Key</b> từ{' '}
                    <a
                      href="https://aistudio.google.com/app/apikey"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold underline text-amber-800"
                    >
                      aistudio.google.com
                    </a>.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsGeminiKeyOpen(true)}
                  className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl text-[11px] shrink-0 transition cursor-pointer"
                >
                  Cài đặt Key
                </button>
              </div>
            )}

            {/* PostsTab Component */}
            <PostsTab
              quizzes={quizzes}
              user={user}
              isRealtimeConnected={isRealtimeConnected}
              onLoadToEditor={(id) => handleLoadPostToEditor(id, true)}
              onDeleteQuiz={handleDeletePost}
              onCopyShareLink={handleCopyShareLink}
              onToggleHidden={handleToggleHidden}
            />
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* VIEW 2: TRÌNH TẠO / BIÊN SOẠN ĐỀ THI (/taode hoặc /:id)   */}
      {/* ========================================================= */}
      {route.mode === 'editor' && (() => {
        const isBetaVisualStudio =
          isBetaExamRoute() && editorSubTab === 'questions' && editorCanvasMode === 'visual';
        return (
        <div
          className={
            isBetaVisualStudio
              ? 'w-full flex-1 min-h-0 flex flex-col overflow-hidden'
              : 'max-w-7xl w-full mx-auto px-3 py-2 md:px-6 flex-1 min-h-0 flex flex-col overflow-hidden space-y-2'
          }
        >
          {/* Top Sticky Header phong cách Azota & LC Edu Design System (ẩn ở Beta Studio để tận dụng tối đa chiều cao) */}
          {!isBetaVisualStudio && (
            <header className="shrink-0 bg-white/95 backdrop-blur-md border border-slate-200/90 px-3 py-2 md:px-4 rounded-xl shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-2">
              {/* Bên trái: Nút Quay lại, Tiêu đề sửa inline, Mã đề, Badge trạng thái */}
              <div className="flex items-center gap-3 flex-wrap flex-1 min-w-0">
                {/* Back to Exam List */}
                <button
                  type="button"
                  onClick={() => {
                    const nextUrl = resolveTeacherNavPath('/teacher/exam');
                    if (typeof (window as any).navigateTo === 'function') {
                      (window as any).navigateTo(nextUrl);
                    } else {
                      window.location.href = nextUrl;
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs transition-all cursor-pointer shrink-0"
                  title="Quay lại Kho đề thi"
                >
                  <ArrowLeft className="w-4 h-4 text-slate-600" />
                  <span>Kho đề</span>
                </button>

                <div className="h-5 w-px bg-slate-200 hidden sm:block shrink-0" />

                {/* Inline Editable Title */}
                <div className="flex items-center gap-2 flex-1 min-w-[220px]">
                  <input
                    type="text"
                    value={pubTitle}
                    onChange={(e) => setPubTitle(e.target.value)}
                    placeholder="Nhập tiêu đề bài thi tại đây..."
                    className="font-extrabold text-base md:text-lg text-slate-900 bg-transparent hover:bg-slate-50 focus:bg-white px-2.5 py-1 rounded-xl border border-transparent hover:border-slate-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all w-full max-w-md font-sans"
                  />
                </div>

                {/* Exam ID Tag */}
                <div
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200/80 text-xs font-mono font-bold text-slate-700 shrink-0"
                  title="Mã đề thi"
                >
                  <span className="text-slate-400">#</span>
                  <span>{pubId ? pubId.toUpperCase() : 'TAODE'}</span>
                  {pubId && (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(pubId.toUpperCase());
                        addToast(`Đã sao chép mã đề: ${pubId.toUpperCase()}`);
                      }}
                      className="text-slate-400 hover:text-slate-700 ml-1 cursor-pointer"
                      title="Sao chép mã đề"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* Status Badge */}
                {isDraft ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#ffedd5] text-[#b45309] border border-amber-200 text-xs font-extrabold shrink-0">
                    <Clock className="w-3.5 h-3.5 text-[#d97706]" />
                    <span>Bản nháp (chưa đăng)</span>
                  </span>
                ) : pubHidden ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#e0e7ff] text-[#4338ca] border border-indigo-200 text-xs font-extrabold shrink-0">
                    <EyeOff className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Đang tạm ẩn</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#d1fae5] text-[#047857] border border-emerald-200 text-xs font-extrabold shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#059669]" />
                    <span>Đã xuất bản</span>
                  </span>
                )}
              </div>

              {/* Bên phải: Nút Làm thử, Lưu nháp, Đăng đề */}
              <div className="flex items-center gap-2 flex-wrap justify-end shrink-0">
                {/* Thử làm bài */}
                <button
                  type="button"
                  onClick={() => setEditorSubTab('runner')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs transition-all cursor-pointer"
                  title="Làm thử bài thi trong phòng thi mô phỏng"
                >
                  <Play className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Thử làm bài</span>
                </button>

                {/* Lưu nháp */}
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  disabled={isPublishing}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-extrabold text-xs transition-all cursor-pointer shadow-xs disabled:opacity-50"
                  title="Lưu tiến độ bản nháp (không đưa lên kho đề thi công khai)"
                >
                  <Bookmark className="w-3.5 h-3.5 text-amber-600" />
                  <span>{isDraft ? 'Lưu nháp' : 'Lưu thay đổi'}</span>
                </button>

                {/* Đăng đề */}
                <button
                  type="button"
                  onClick={handlePublish}
                  disabled={isPublishing}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs transition-all cursor-pointer shadow-sm hover:shadow active:scale-98 disabled:opacity-50"
                  title="Kiểm tra thẩm định AI và xuất bản đề thi lên Cổng khảo thí"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isPublishing ? 'Đang xuất bản...' : isDraft ? 'Đăng đề ngay' : 'Cập nhật đề thi'}</span>
                </button>
              </div>
            </header>
          )}

            {/* Thanh phân nhánh chuyên nghiệp (Sub-navigation tabs chuẩn tác vụ) */}
            <div
              className={
                isBetaVisualStudio
                  ? 'relative z-20 shrink-0 flex items-center justify-between gap-2 bg-white/95 border-b border-slate-200/80 px-3 py-1 flex-wrap'
                  : 'shrink-0 flex items-center justify-between gap-2 border-b border-slate-200/90 pb-2 flex-wrap'
              }
            >
              <div className="flex items-center gap-1.5 flex-wrap">
                {isBetaVisualStudio && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextUrl = resolveTeacherNavPath('/teacher/exam');
                      if (typeof (window as any).navigateTo === 'function') {
                        (window as any).navigateTo(nextUrl);
                      } else {
                        window.location.href = nextUrl;
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-all cursor-pointer shrink-0"
                    title="Quay lại Kho đề thi"
                  >
                    <ArrowLeft className="w-3.5 h-3.5 text-slate-600" />
                    <span>Kho đề</span>
                  </button>
                )}
              <div className="flex items-center gap-1 bg-slate-100/90 p-0.5 rounded-xl border border-slate-200/70 flex-wrap">
                <button
                  type="button"
                  onClick={() => setEditorSubTab('questions')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-extrabold text-xs transition-all cursor-pointer ${
                    editorSubTab === 'questions'
                      ? 'bg-white text-blue-700 shadow-xs border border-slate-200/60'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileEdit className="w-4 h-4 text-blue-600" />
                  <span>1. Soạn thảo câu hỏi ({questions.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setEditorSubTab('settings')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-extrabold text-xs transition-all cursor-pointer ${
                    editorSubTab === 'settings'
                      ? 'bg-white text-blue-700 shadow-xs border border-slate-200/60'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Sliders className="w-4 h-4 text-indigo-600" />
                  <span>2. Cài đặt bài thi</span>
                </button>

                <button
                  type="button"
                  onClick={() => setEditorSubTab('audit')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-extrabold text-xs transition-all cursor-pointer ${
                    editorSubTab === 'audit'
                      ? 'bg-white text-purple-700 shadow-xs border border-slate-200/60'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 text-purple-600" />
                  <span>
                    {isBetaExamRoute() ? '3. Thẩm định AI' : '3. Thẩm định AI GDPT'}{' '}
                    {auditScore !== undefined && (
                      <span
                        className={`ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                          auditScore >= 80 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {auditScore}/100
                      </span>
                    )}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setEditorSubTab('runner')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-extrabold text-xs transition-all cursor-pointer ${
                    editorSubTab === 'runner'
                      ? 'bg-white text-emerald-700 shadow-xs border border-slate-200/60'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Play className="w-4 h-4 text-emerald-600" />
                  <span>4. Thử làm bài</span>
                </button>
              </div>
              </div>

              {/* Chuyển chế độ xem khi ở tab soạn thảo */}
              {editorSubTab === 'questions' && (
                <div className="flex items-center gap-2">
                  <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200/70">
                    <button
                      type="button"
                      onClick={() => setEditorCanvasMode('visual')}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        editorCanvasMode === 'visual'
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                      title="Chế độ soạn thẻ trực quan"
                    >
                      <LayoutGrid className="w-3.5 h-3.5 text-blue-600" />
                      <span>Thẻ trực quan</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setEditorCanvasMode('canvas')}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        editorCanvasMode === 'canvas'
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                      title="Chế độ Dashboard Canvas A4"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      <span>Canvas A4</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsAIGenOpen(true)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-extrabold text-xs rounded-xl shadow-xs transition-all cursor-pointer"
                    title="AI Tạo câu hỏi"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>AI Tạo câu hỏi</span>
                  </button>
                </div>
              )}
            </div>

            {/* Nội dung tương ứng theo từng nhánh */}
            {editorSubTab === 'questions' && (
              <>
                {editorCanvasMode === 'visual' ? (
                  <div
                    className={
                      isBetaVisualStudio
                        ? 'flex-1 min-h-0 w-full flex flex-col overflow-hidden'
                        : 'flex-1 min-h-0 w-full overflow-y-auto pb-16'
                    }
                  >
                    <EditorTab
                      user={user}
                      categories={categories}
                      pubId={pubId}
                      setPubId={setPubId}
                      pubTitle={pubTitle}
                      setPubTitle={setPubTitle}
                      pubClass={pubClass}
                      setPubClass={setPubClass}
                      pubSubject={pubSubject}
                      setPubSubject={setPubSubject}
                      examType={examType}
                      setExamType={setExamType}
                      matrixDuration={matrixDuration}
                      setMatrixDuration={setMatrixDuration}
                      fullDuration={fullDuration}
                      setFullDuration={setFullDuration}
                      pubTag={pubTag}
                      setPubTag={setPubTag}
                      metaAuthor={metaAuthor}
                      setMetaAuthor={setMetaAuthor}
                      collaborators={collaborators}
                      setCollaborators={setCollaborators}
                      collaboratorCodeIds={collaboratorCodeIds}
                      setCollaboratorCodeIds={setCollaboratorCodeIds}
                      accessType={accessType}
                      setAccessType={setAccessType}
                      allowedCodeIds={allowedCodeIds}
                      setAllowedCodeIds={setAllowedCodeIds}
                      metaYear={metaYear}
                      setMetaYear={setMetaYear}
                      metaSchool={metaSchool}
                      setMetaSchool={setMetaSchool}
                      pubDesc={pubDesc}
                      setPubDesc={setPubDesc}
                      pubHot={pubHot}
                      setPubHot={setPubHot}
                      pubComingSoon={pubComingSoon}
                      setPubComingSoon={setPubComingSoon}
                      pubHidden={pubHidden}
                      setPubHidden={setPubHidden}
                      pubHideLevel={pubHideLevel}
                      setPubHideLevel={setPubHideLevel}
                      pubAllowTakeWhenHidden={pubAllowTakeWhenHidden}
                      setPubAllowTakeWhenHidden={setPubAllowTakeWhenHidden}
                      proctoring={proctoring}
                      setProctoring={setProctoring}
                      linkedLessonId={linkedLessonId}
                      setLinkedLessonId={setLinkedLessonId}
                      linkedLessonTitle={linkedLessonTitle}
                      setLinkedLessonTitle={setLinkedLessonTitle}
                      attachedDocument={attachedDocument}
                      setAttachedDocument={setAttachedDocument}
                      examDisplayMode={examDisplayMode}
                      setExamDisplayMode={setExamDisplayMode}
                      examVariants={examVariants}
                      setExamVariants={setExamVariants}
                      variantShuffleMode={variantShuffleMode}
                      setVariantShuffleMode={setVariantShuffleMode}
                      structure={structure}
                      setStructure={setStructure}
                      structPoints={structPoints}
                      setStructPoints={setStructPoints}
                      passages={passages}
                      setPassages={setPassages}
                      questions={questions}
                      setQuestions={setQuestions}
                      isPublishing={isPublishing}
                      onSaveDraft={handleSaveDraft}
                      onPublish={handlePublish}
                      onTestInRunner={() => setEditorSubTab('runner')}
                      onExportJson={handleExportJson}
                      onOpenAIGen={() => handleOpenAiFeature(() => setIsAIGenOpen(true))}
                      auditScore={auditScore}
                      onOpenAIReview={() => handleOpenAiFeature(() => setIsAIReviewOpen(true))}
                      onOpenAIExplanation={() => handleOpenAiFeature(() => setIsAIExplanationOpen(true))}
                      onToast={addToast}
                      onLoadToEditor={(id) => handleLoadPostToEditor(id, true)}
                      quizzes={quizzes}
                      editorViewMode={editorViewMode}
                      setEditorViewMode={setEditorViewMode}
                      onClearDraft={() => {
                        try {
                          localStorage.removeItem(TEACHER_DRAFT_KEY);
                        } catch (_) {}
                      }}
                    />
                  </div>
                ) : (
                  <div className="flex-1 min-h-0 -mx-4 sm:-mx-6 flex flex-col overflow-hidden">
                    <ExamBuilderDashboard
                      questions={questions}
                      setQuestions={setQuestions}
                      passages={passages}
                      setPassages={setPassages}
                      pubTitle={pubTitle}
                      setPubTitle={setPubTitle}
                      pubClass={pubClass}
                      setPubClass={setPubClass}
                      pubSubject={pubSubject}
                      setPubSubject={setPubSubject}
                      fullDuration={fullDuration}
                      setFullDuration={setFullDuration}
                      structure={structure}
                      setStructure={setStructure}
                      structPoints={structPoints}
                      setStructPoints={setStructPoints}
                      proctoring={proctoring}
                      setProctoring={setProctoring}
                      user={user}
                      categories={categories}
                      quizzes={quizzes}
                      isPublishing={isPublishing}
                      onSaveDraft={handleSaveDraft}
                      onPublish={handlePublish}
                      onTestInRunner={() => setEditorSubTab('runner')}
                      onExportJson={handleExportJson}
                      onOpenAIGen={() => handleOpenAiFeature(() => setIsAIGenOpen(true))}
                      onOpenAIReview={() => handleOpenAiFeature(() => setIsAIReviewOpen(true))}
                      onOpenAIExplanation={() => handleOpenAiFeature(() => setIsAIExplanationOpen(true))}
                      onToast={addToast}
                      onLoadToEditor={(id) => handleLoadPostToEditor(id, true)}
                    />
                  </div>
                )}
              </>
            )}

            {editorSubTab === 'settings' && (
              <div className="flex-1 min-h-0 w-full overflow-y-auto pb-16">
                <ExamSettingsSection
                  pubTitle={pubTitle}
                  setPubTitle={setPubTitle}
                  pubClass={pubClass}
                  setPubClass={setPubClass}
                  pubSubject={pubSubject}
                  setPubSubject={setPubSubject}
                  examType={examType}
                  setExamType={setExamType}
                  matrixDuration={matrixDuration}
                  setMatrixDuration={setMatrixDuration}
                  fullDuration={fullDuration}
                  setFullDuration={setFullDuration}
                  metaSchool={metaSchool}
                  setMetaSchool={setMetaSchool}
                  metaYear={metaYear}
                  setMetaYear={setMetaYear}
                  pubDesc={pubDesc}
                  setPubDesc={setPubDesc}
                  structure={structure}
                  setStructure={setStructure}
                  accessType={accessType}
                  setAccessType={setAccessType}
                  allowedCodeIds={allowedCodeIds}
                  setAllowedCodeIds={setAllowedCodeIds}
                  collaborators={collaborators}
                  setCollaborators={setCollaborators}
                  collaboratorCodeIds={collaboratorCodeIds}
                  setCollaboratorCodeIds={setCollaboratorCodeIds}
                  proctoring={proctoring}
                  setProctoring={setProctoring}
                  pubHidden={pubHidden}
                  setPubHidden={setPubHidden}
                  pubHideLevel={pubHideLevel}
                  setPubHideLevel={setPubHideLevel}
                  pubAllowTakeWhenHidden={pubAllowTakeWhenHidden}
                  setPubAllowTakeWhenHidden={setPubAllowTakeWhenHidden}
                  allowGuestExam={allowGuestExam}
                  setAllowGuestExam={setAllowGuestExam}
                  categories={categories}
                  onSaveDraft={handleSaveDraft}
                  onPublish={handlePublish}
                  isPublishing={isPublishing}
                  isDraft={isDraft}
                  hideExamTypeSelector={isBetaExamRoute()}
                />
              </div>
            )}

            {editorSubTab === 'audit' && (
              <div className="flex-1 min-h-0 w-full overflow-y-auto pb-16">
                <ExamAuditSection
                  auditScore={auditScore}
                  auditRemarks={auditRemarks}
                  auditPassed={auditPassed}
                  auditTimestamp={auditTimestamp}
                  auditSignature={auditSignature}
                  auditDetails={auditDetails}
                  questions={questions}
                  onOpenAIReview={() => handleOpenAiFeature(() => setIsAIReviewOpen(true))}
                  onSaveDraft={handleSaveDraft}
                  onPublish={handlePublish}
                  isPublishing={isPublishing}
                  isDraft={isDraft}
                  hideExamTypeSelector={isBetaExamRoute()}
                />
              </div>
            )}

            {editorSubTab === 'runner' && (
              <div className="flex-1 min-h-0 w-full overflow-y-auto pb-16">
                <RunnerTab
                  editorQuestions={questions}
                  editorTitle={pubTitle}
                  editorGrade={pubClass}
                  editorSubject={pubSubject}
                  matrixDuration={matrixDuration}
                  fullDuration={fullDuration}
                  editorStructure={structure}
                  passages={passages}
                  proctoring={proctoring}
                  attachedDocument={attachedDocument}
                  examDisplayMode={examDisplayMode}
                  examVariants={examVariants}
                  variantShuffleMode={variantShuffleMode}
                  linkedLessonId={linkedLessonId}
                  linkedLessonTitle={linkedLessonTitle}
                  onToast={addToast}
                  onBackToEditor={() => setEditorSubTab('questions')}
                />
              </div>
            )}
        </div>
        );
      })()}

      {/* Modals */}
      <AIGenModal
        isOpen={isAIGenOpen}
        onClose={() => setIsAIGenOpen(false)}
        onAddQuestions={(newQs, passage) => {
          if (passage) {
            setPassages((prev) => [...prev, passage]);
          }
          setQuestions((prev) => [...prev, ...newQs]);
          addToast(
            `Đã thêm thành công ${newQs.length} câu hỏi${
              passage ? ' và 1 ngữ liệu đọc hiểu' : ''
            } do AI tạo vào đề thi!`
          );
        }}
        currentGrade={pubClass}
        currentSubject={pubSubject}
        examTitle={pubTitle}
        examType={examType}
        matrixDuration={matrixDuration}
        structure={structure}
        structPoints={structPoints}
        onSwitchToJsonMode={() => {
          setEditorSubTab('questions');
          setEditorViewMode('json');
        }}
        onToast={addToast}
      />

      <AIReviewModal
        isOpen={isAIReviewOpen}
        onClose={() => setIsAIReviewOpen(false)}
        questions={questions}
        quizId={pubId || 'quiz_draft'}
        examMeta={{ title: pubTitle, grade: pubClass, subject: pubSubject }}
        attachedDocument={attachedDocument}
        onOpenKeyModal={() => setIsGeminiKeyOpen(true)}
        onApplyFix={(questionIndex, fixedQuestion) => {
          setQuestions((prev) => {
            const next = [...prev];
            next[questionIndex] = fixedQuestion;
            return next;
          });
          addToast(`Đã cập nhật câu hỏi số ${questionIndex + 1} theo gợi ý của AI.`);
        }}
        onApplyAllFixes={(fixes) => {
          setQuestions((prev) => {
            const next = [...prev];
            fixes.forEach((f) => {
              if (f.index >= 0 && f.index < next.length) {
                next[f.index] = f.fixedQuestion;
              }
            });
            return next;
          });
          addToast(`Đã áp dụng tất cả ${fixes.length} câu hỏi chỉnh sửa.`);
        }}
        onAuditApproved={(data) => {
          setAuditScore(data.score);
          setAuditRemarks(data.remarks);
          setAuditPassed(data.passed);
          setAuditSignature(data.signature);
          setAuditTimestamp(data.timestamp);
          setAuditDetails(data.details);
          addToast(`Đã cấp chứng nhận chất lượng cho đề thi (${data.score}/100 điểm)!`);
        }}
        onToast={addToast}
      />

      <AIExplanationModal
        isOpen={isAIExplanationOpen}
        onClose={() => setIsAIExplanationOpen(false)}
        questions={questions}
        onUpdateExplanations={(updated) => {
          setQuestions(updated);
          addToast('Đã áp dụng các lời giải AI vào toàn bộ đề thi thành công!');
        }}
      />

      <GeminiKeyModal
        isOpen={isGeminiKeyOpen}
        onClose={() => setIsGeminiKeyOpen(false)}
        user={user}
        onSaved={() => addToast('Đã lưu khóa cá nhân Gemini thành công!')}
        onToast={addToast}
      />
    </div>
  );
};
