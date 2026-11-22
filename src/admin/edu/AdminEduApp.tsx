import React, { useState, useEffect, useMemo } from 'react';
import {
  FileEdit,
  List,
  Play,
  Lock,
  ArrowLeft,
  AlertCircle,
  ShieldCheck,
  ShieldAlert,
  Settings2,
  GraduationCap,
  Sparkles,
  Key,
  ExternalLink,
  Flame,
  CheckCircle2,
  Database,
  Clock,
  Layers,
  HelpCircle,
  Activity,
  Bot,
  BadgeCheck,
} from 'lucide-react';
import { Toast } from './components/Toast';
import { EditorTab } from './components/EditorTab';
import { PostsTab } from './components/PostsTab';
import { RunnerTab } from './components/RunnerTab';
import { TeacherManagementTab } from './components/TeacherManagementTab';
import { AIGenModal } from './components/modals/AIGenModal';
import { AIReviewModal } from './components/modals/AIReviewModal';
import { AIExplanationModal } from './components/modals/AIExplanationModal';
import { GeminiKeyModal } from './components/modals/GeminiKeyModal';
import { CategoryManagerModal } from './components/modals/CategoryManagerModal';
import { ContactSettingsModal } from './components/modals/ContactSettingsModal';
import {
  listenToAdminAuth,
  subscribeToQuizzesRealtime,
  subscribeToCategoriesRealtime,
  publishQuizToFirestore,
  deleteQuizFromFirestore,
  fetchQuizById,
  toggleQuizHot,
  toggleQuizVerified,
  toggleQuizHidden,
  subscribeToUsersRealtime,
  toggleUserTeacherVerification,
  promoteUserToTeacher,
  getAIConfig,
  saveAIConfig,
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
} from './types';

const ADMIN_DRAFT_KEY = 'edu_admin_editor_draft_v3';

export const AdminEduApp: React.FC = () => {
  // Auth state
  const [user, setUser] = useState<AdminUser | null>(null);
  const [isAuthorized, setIsAuthorized] = useState<boolean>(false);
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string>('');

  // Active navigation tab
  const [activeTab, setActiveTab] = useState<'posts' | 'editor' | 'runner' | 'teachers'>('posts');
  const [usersList, setUsersList] = useState<AdminUser[]>([]);
  const [isUsersLoading, setIsUsersLoading] = useState<boolean>(true);

  // Realtime system categories
  const [categories, setCategories] = useState<EduCategoriesConfig>(DEFAULT_CATEGORIES);

  // Realtime Firestore quizzes
  const [quizzes, setQuizzes] = useState<QuizRecord[]>([]);
  const [isRealtimeConnected, setIsRealtimeConnected] = useState<boolean>(false);

  // Category Manager modal
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);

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
  const [collaborators, setCollaborators] = useState<string[]>([]);
  const [collaboratorCodeIds, setCollaboratorCodeIds] = useState<string[]>([]);
  const [accessType, setAccessType] = useState<'all' | 'restricted'>('all');
  const [allowedCodeIds, setAllowedCodeIds] = useState<string[]>([]);
  const [metaYear, setMetaYear] = useState<string>('');
  const [metaSchool, setMetaSchool] = useState<string>('LC Edu');
  const [metaBook, setMetaBook] = useState<string>('');
  const [pubDesc, setPubDesc] = useState<string>('');
  const [pubHot, setPubHot] = useState<boolean>(false);
  const [pubComingSoon, setPubComingSoon] = useState<boolean>(false);
  const [pubHidden, setPubHidden] = useState<boolean>(false);
  const [pubHideLevel, setPubHideLevel] = useState<'standard' | 'strict'>('standard');
  const [pubAllowTakeWhenHidden, setPubAllowTakeWhenHidden] = useState<boolean>(false);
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
    allowShuffle: true,
    allowReview: true,
    allowedSampling: 'both',
    allowedModes: 'both',
    allowClassExam: true,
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
  const [isAIConfigOpen, setIsAIConfigOpen] = useState(false);
  const [aiConfigKey, setAIConfigKey] = useState('');
  const [aiConfigSaving, setAIConfigSaving] = useState(false);
  const [aiConfigLastUpdated, setAIConfigLastUpdated] = useState<string>('');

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

  // Restore Draft
  useEffect(() => {
    try {
      const raw = localStorage.getItem(ADMIN_DRAFT_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d.pubId) setPubId(d.pubId);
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
        if (d.metaBook) setMetaBook(d.metaBook);
        if (d.pubDesc) setPubDesc(d.pubDesc);
        if (d.pubHot !== undefined) setPubHot(d.pubHot);
        if (d.pubComingSoon !== undefined) setPubComingSoon(d.pubComingSoon);
        if (d.pubHidden !== undefined) setPubHidden(d.pubHidden);
        if (d.pubHideLevel) setPubHideLevel(d.pubHideLevel);
        if (d.pubAllowTakeWhenHidden !== undefined) setPubAllowTakeWhenHidden(d.pubAllowTakeWhenHidden);
        if (d.proctoring) setProctoring(d.proctoring);
        if (d.structure) setStructure(d.structure);
        if (d.structPoints) setStructPoints(d.structPoints);
        if (Array.isArray(d.passages)) setPassages(d.passages);
        if (Array.isArray(d.questions) && d.questions.length > 0) setQuestions(d.questions);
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
          metaBook,
          pubDesc,
          pubHot,
          pubComingSoon,
          pubHidden,
          pubHideLevel,
          pubAllowTakeWhenHidden,
          proctoring,
          structure,
          structPoints,
          passages,
          questions,
        };
        try {
          localStorage.setItem(ADMIN_DRAFT_KEY, JSON.stringify(payload));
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
    metaBook,
    pubDesc,
    pubHot,
    pubComingSoon,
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

      // Mặc định gắn thẻ bản thân cho người tạo đề nếu chưa có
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

  // Realtime users listener for Teacher Verification
  useEffect(() => {
    let unsubUsers: (() => void) | null = null;
    if (isAuthorized) {
      subscribeToUsersRealtime(
        (users) => {
          setUsersList(users);
          setIsUsersLoading(false);
        },
        (err) => {
          console.warn('Lỗi Firestore Users:', err);
          setIsUsersLoading(false);
        }
      ).then((u) => {
        unsubUsers = u;
      });
    }

    return () => {
      if (unsubUsers) unsubUsers();
    };
  }, [isAuthorized]);

  // Publish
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

    const invalidShort = questions.findIndex(
      (q) => q.type === 'short' && !isValidShortDecimalAnswer((q as any).correct)
    );
    if (invalidShort >= 0) {
      addToast(`Câu ${invalidShort + 1}: đáp án trả lời ngắn phải là số thập phân.`, true);
      return;
    }

    // Bắt buộc thẩm định đề trước khi được đăng đề (chấm điểm >= 80 & có chữ ký số xác thực)
    if (auditScore === undefined || auditScore < 80 || !auditSignature) {
      addToast(
        'Đề thi bắt buộc phải được Hội đồng Thẩm định AI kiểm định và đạt tối thiểu 80/100 điểm trước khi xuất bản.',
        true
      );
      setIsAIReviewOpen(true);
      return;
    }

    setIsPublishing(true);
    try {
      addToast('Đang lưu đề thi...', false, 'info');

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
        collaborators,
        creatorCodeId: user?.codeId || user?.uid || '',
        collaboratorCodeIds,
        accessType,
        allowedCodeIds,
        year: metaYear.trim(),
        school: metaSchool.trim(),
        book: metaBook.trim(),
        totalPoints: calcPoints,
        allowReview: structure.allowReview ?? true,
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
      };

      const quizRecord: QuizRecord = {
        id: id.toUpperCase(),
        creatorUid: user?.uid || '',
        creatorNdid: user?.ndid || '',
        creatorCodeId: user?.codeId || user?.uid || '',
        author: metaAuthor.trim(),
        collaborators,
        collaboratorCodeIds,
        school: metaSchool.trim(),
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
        visibility: 'public',
        proctoring,
        passages,
        quizData: quizDataObj,
      };

      await publishQuizToFirestore(quizRecord, user);
      addToast(`Đã lưu đề "${pubTitle}" thành công!`);
      setActiveTab('posts');
    } catch (err: any) {
      addToast('Lỗi lưu đề: ' + (err?.message || err), true);
    } finally {
      setIsPublishing(false);
    }
  };

  // Toggle Hot
  const handleToggleHot = async (quizId: string, currentVal: boolean) => {
    try {
      const newVal = await toggleQuizHot(quizId, currentVal);
      addToast(`Đã ${newVal ? 'gắn' : 'bỏ'} thẻ Nổi bật cho đề ${quizId}.`);
    } catch (e: any) {
      addToast('Lỗi thay đổi thẻ Hot: ' + (e?.message || e), true);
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

  // Toggle Teacher Blue Checkmark Verification
  const handleToggleTeacherVerification = async (userCodeId: string, currentStatus: boolean, userNdid: string) => {
    try {
      const newStatus = await toggleUserTeacherVerification(userCodeId, currentStatus, user?.ndid);
      addToast(
        newStatus
          ? `Đã cấp tích xanh cho giáo viên ${userNdid} thành công!`
          : `Đã thu hồi tích xanh của ${userNdid}.`
      );
    } catch (err: any) {
      addToast('Lỗi cập nhật xác thực giáo viên: ' + (err?.message || err), true);
    }
  };

  // Promote / Demote Teacher
  const handlePromoteTeacher = async (userCodeId: string, isPromoting: boolean) => {
    try {
      await promoteUserToTeacher(userCodeId, isPromoting);
      addToast(isPromoting ? `Đã nâng tài khoản lên Giáo viên thành công!` : `Đã chuyển tài khoản về Học sinh.`);
    } catch (err: any) {
      addToast('Lỗi chuyển đổi quyền giáo viên: ' + (err?.message || err), true);
    }
  };

  // Toggle Verified (Đạt chuẩn / Đã kiểm duyệt)
  const handleToggleVerified = async (quizId: string, currentVal: boolean) => {
    try {
      const targetQuiz = quizzes.find((q) => q.id === quizId);
      if (!currentVal && targetQuiz) {
        const score = targetQuiz.auditScore;
        if (score === undefined || score < 80) {
          const proceed = window.confirm(
            `Đề "${targetQuiz.title}" ${
              score !== undefined ? `chỉ đạt ${score}/100 điểm thẩm định` : 'chưa qua thẩm định AI'
            }. Theo quy chuẩn, đề cần đạt tối thiểu 80/100 điểm mới đủ điều kiện duyệt đưa lên cổng khảo thí công khai. Bạn có chắc chắn muốn duyệt đưa lên không?`
          );
          if (!proceed) return;
        }
      }

      const newVal = await toggleQuizVerified(quizId, currentVal, user?.ndid || 'Admin');
      addToast(
        `Đã ${newVal ? 'duyệt đạt chuẩn và đưa lên cổng thi' : 'hủy kiểm duyệt'} cho đề ${quizId}.`
      );
    } catch (e: any) {
      addToast('Lỗi thay đổi trạng thái kiểm duyệt: ' + (e?.message || e), true);
    }
  };

  // Delete quiz (Admin can delete ANY quiz)
  const handleDeletePost = async (id: string) => {
    if (!window.confirm(`[Admin] Bạn có chắc chắn muốn xóa vĩnh viễn đề thi "${id}" khỏi hệ thống?`)) {
      return;
    }
    try {
      addToast('Đang xóa đề thi...', false, 'info');
      await deleteQuizFromFirestore(id);
      setQuizzes((prev) => prev.filter((q) => q.id !== id && q.id?.toUpperCase() !== id.toUpperCase()));
      addToast(`Đã xóa đề thi mã "${id}" thành công.`);
    } catch (err: any) {
      addToast('Lỗi xóa đề: ' + (err?.message || err), true);
    }
  };

  // Load post back to editor
  const handleLoadPostToEditor = async (id: string) => {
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
      setMetaYear(qData.year || '');
      setMetaSchool(record.school || qData.school || 'LC Edu');
      setMetaBook(qData.book || '');
      setPubDesc(record.description || qData.description || '');
      setPubHot(Boolean(record.isHot));
      setPubComingSoon(Boolean(record.isComingSoon));
      setPubHidden(Boolean(record.isHidden || qData.isHidden));
      setPubHideLevel(record.hideLevel || qData.hideLevel || 'standard');
      setPubAllowTakeWhenHidden(Boolean(record.allowTakeWhenHidden ?? qData.allowTakeWhenHidden));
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

      setActiveTab('editor');
      addToast('Đã nạp đề vào trình soạn thảo thành công.');
    } catch (err: any) {
      addToast('Lỗi nạp đề: ' + (err?.message || err), true);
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

  // NDID: strictly preserve raw string, no '@' prefix
  const displayNdid = user?.ndid || user?.displayName || user?.uid || 'Admin';
  const isOwner = user?.adminLevel === 'owner';
  const isAdmin = isOwner || user?.role === 'admin' || user?.adminLevel === 'admin';

  // KPI Metrics Calculation
  const totalQuizzes = quizzes.length;
  const verifiedCount = useMemo(() => quizzes.filter((q) => q.isVerified).length, [quizzes]);
  const hotCount = useMemo(() => quizzes.filter((q) => q.isHot).length, [quizzes]);
  const verifiedPercentage = totalQuizzes > 0 ? Math.round((verifiedCount / totalQuizzes) * 100) : 0;

  const estimatedTotalPoints = useMemo(() => {
    const pts = questions.reduce((sum, q) => {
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
    return Math.round(pts * 100) / 100;
  }, [questions, structPoints]);

  const handleOpenNDAI = () => {
    if (typeof (window as any).LCAI_Assistant?.toggle === 'function') {
      (window as any).LCAI_Assistant.toggle();
    } else if (typeof (window as any).lcai_open === 'function') {
      (window as any).lcai_open();
    } else {
      addToast('Đang kết nối trợ lý học tập LCAI...', false, 'info');
    }
  };

  if (authChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f8fafc] text-slate-800">
        <div className="flex flex-col items-center gap-3 p-6 bg-white rounded-xl border border-slate-200/90 shadow-2xs">
          <div className="w-8 h-8 border-3 border-slate-200 border-t-blue-600 rounded-full animate-spin" />
          <p className="text-xs font-semibold text-slate-600">Đang kết nối hệ thống khảo thí LC Edu...</p>
        </div>
      </div>
    );
  }

  // Permission Barrier: Strictly Owner & Admin
  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f8fafc] text-slate-800 p-4">
        <div className="max-w-md w-full bg-white rounded-xl p-8 border border-slate-200 text-center space-y-4 shadow-sm">
          <div className="w-12 h-12 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 mx-auto flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">Yêu Cầu Quyền Quản Trị Viên</h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            Phân hệ này dành riêng cho Quản trị viên &amp; Chủ sở hữu để quản trị danh mục khảo thí, kiểm định chuẩn đề thi và điều phối toàn hệ thống.
          </p>
          {user?.ndid && (
            <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-left">
              <span className="text-[11px] text-slate-500">Tài khoản: </span>
              <span className="text-xs text-slate-900 font-mono font-bold">{user.ndid}</span>
            </div>
          )}

          <div className="pt-2 flex flex-col gap-2">
            <a
              href="/teacher/exam"
              className="inline-flex items-center justify-center gap-2 w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg transition-all shadow-2xs"
            >
              <GraduationCap className="w-4 h-4" />
              <span>Chuyển sang Cổng Giáo viên</span>
            </a>
            <a
              href="/admin"
              className="inline-flex items-center justify-center gap-2 w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-lg transition-all"
            >
              <span>Về Bảng điều khiển Quản trị</span>
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-800 flex flex-col font-sans antialiased selection:bg-blue-500 selection:text-white">
      <Toast toasts={toasts} onDismiss={dismissToast} />

      {/* Full-width Workspace Container (Không giới hạn chiều ngang) */}
      <div className="w-full px-3.5 sm:px-6 lg:px-8 2xl:px-10 py-4 sm:py-5 space-y-4 flex-1">
        {/* Top Command Header */}
        <header className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200/80 shadow-2xs flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 font-bold text-[11px] uppercase tracking-wider">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                LC Edu Central Admin
              </span>
              <span className="text-slate-300">•</span>
              <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200/80 text-[11px] font-medium">
                <span
                  className={`w-2 h-2 rounded-full ${
                    isRealtimeConnected ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'
                  }`}
                />
                <span className={isRealtimeConnected ? 'text-slate-700 font-semibold' : 'text-rose-600 font-semibold'}>
                  {isRealtimeConnected ? `Realtime Sync: ${totalQuizzes} đề` : 'Ngoại tuyến'}
                </span>
              </div>
            </div>

            <div className="flex items-baseline gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                Bảng Điều Khiển Khảo Thí &amp; Kiểm Định
              </h1>
              <span className="text-xs text-slate-400 font-medium hidden md:inline">
                Chuẩn GDPT 2018 &amp; Đánh giá năng lực HSA / APT
              </span>
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* User Profile Pill */}
            <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 rounded-lg border border-slate-200/80 text-xs">
              <div className="w-6 h-6 rounded-md bg-slate-900 text-white font-bold flex items-center justify-center text-[11px]">
                {displayNdid.charAt(0).toUpperCase()}
              </div>
              <div className="leading-tight">
                <span className="font-bold text-slate-800 block text-xs truncate max-w-[120px]" title={displayNdid}>
                  {displayNdid}
                </span>
                <span className="text-[10px] text-slate-500 font-medium">
                  {isOwner ? 'Chủ sở hữu' : 'Quản trị viên'}
                </span>
              </div>
            </div>

            {/* Quick Action: NDAI Assistant Button */}
            <button
              type="button"
              onClick={handleOpenNDAI}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg shadow-2xs hover:shadow-xs transition-all cursor-pointer"
              title="Kích hoạt Trợ lý Học tập & Khảo thí LCAI"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>Trợ lý LCAI</span>
            </button>

            {/* Category Manager */}
            <button
              type="button"
              onClick={() => setIsCategoryModalOpen(true)}
              className="inline-flex items-center gap-1.5 h-9 px-3 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-lg border border-slate-200/90 shadow-2xs transition-all cursor-pointer"
              title="Quản lý danh mục môn học, khối lớp và loại bài thi"
            >
              <Settings2 className="w-3.5 h-3.5 text-slate-600" />
              <span className="hidden sm:inline">Danh mục</span>
            </button>

            {/* Owner Contact Settings */}
            {isOwner && (
              <button
                type="button"
                onClick={() => setIsContactModalOpen(true)}
                className="inline-flex items-center gap-1.5 h-9 px-3 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-lg border border-slate-200/90 shadow-2xs transition-all cursor-pointer"
                title="Cấu hình kênh hỗ trợ duyệt giáo viên và tài khoản mạng xã hội"
              >
                <Sparkles className="w-3.5 h-3.5 text-slate-600" />
                <span className="hidden sm:inline">Kênh hỗ trợ</span>
              </button>
            )}

            {/* Owner: Quản lý API AI hệ thống */}
            {isOwner && (
              <button
                type="button"
                onClick={async () => {
                  setIsAIConfigOpen(true);
                  try {
                    const cfg = await getAIConfig();
                    if (cfg) {
                      setAIConfigKey(cfg.geminiApiKey || '');
                      if (cfg.updatedAt) {
                        const d = cfg.updatedAt.toDate ? cfg.updatedAt.toDate() : new Date(cfg.updatedAt.seconds * 1000);
                        setAIConfigLastUpdated(`${cfg.updatedBy || 'Admin'} — ${d.toLocaleString('vi-VN')}`);
                      }
                    }
                  } catch (_) {}
                }}
                className="inline-flex items-center gap-1.5 h-9 px-3 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-lg border border-slate-200/90 shadow-2xs transition-all cursor-pointer"
                title="Quản lý Gemini API Key toàn hệ thống trên Firestore"
              >
                <Key className="w-3.5 h-3.5 text-slate-600" />
                <span className="hidden sm:inline">Khóa API AI</span>
              </button>
            )}

            {/* Link to Teacher Portal */}
            <a
              href="/teacher/exam"
              className="inline-flex items-center gap-1.5 h-9 px-3 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-lg border border-slate-200/90 shadow-2xs transition-all"
              title="Chuyển sang Cổng Giáo viên để biên soạn và quản lý đề thi cá nhân"
            >
              <GraduationCap className="w-3.5 h-3.5 text-slate-600" />
              <span className="hidden md:inline">Cổng Giáo viên</span>
            </a>

            {/* Back to main Admin */}
            <a
              href="/admin"
              className="inline-flex items-center gap-1.5 h-9 px-3 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-lg border border-slate-200/90 shadow-2xs transition-all"
              title="Quay lại Bảng điều khiển Quản trị LC Edu"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-slate-600" />
              <span>Admin Hub</span>
            </a>
          </div>
        </header>

        {/* Dashboard KPI Metrics Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {/* Card 1: Tổng kho đề */}
          <div
            onClick={() => setActiveTab('posts')}
            className={`p-4 rounded-xl border transition-all cursor-pointer flex items-center justify-between shadow-2xs ${
              activeTab === 'posts'
                ? 'bg-white border-blue-500 ring-1 ring-blue-500/20'
                : 'bg-white hover:border-slate-300 border-slate-200/80'
            }`}
          >
            <div className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Tổng Kho Đề Thi
              </span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-bold tracking-tight text-slate-900">{totalQuizzes}</span>
                <span className="text-xs font-semibold text-slate-500">đề thi</span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium">Toàn hệ thống Firestore</p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-slate-50 text-slate-700 flex items-center justify-center border border-slate-200/80">
              <Database className="w-4 h-4" />
            </div>
          </div>

          {/* Card 2: Đã kiểm duyệt đạt chuẩn */}
          <div
            onClick={() => setActiveTab('posts')}
            className="p-4 rounded-xl bg-white hover:border-slate-300 border border-slate-200/80 shadow-2xs transition-all cursor-pointer flex items-center justify-between"
          >
            <div className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Đã Kiểm Định
              </span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-bold tracking-tight text-slate-900">{verifiedCount}</span>
                <span className="text-xs font-semibold text-slate-500">({verifiedPercentage}%)</span>
              </div>
              <p className="text-[11px] text-emerald-700 font-semibold">Đạt chuẩn GDPT 2018</p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-slate-50 text-slate-700 flex items-center justify-center border border-slate-200/80">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
            </div>
          </div>

          {/* Card 3: Đề nổi bật Hot */}
          <div
            onClick={() => setActiveTab('posts')}
            className="p-4 rounded-xl bg-white hover:border-slate-300 border border-slate-200/80 shadow-2xs transition-all cursor-pointer flex items-center justify-between"
          >
            <div className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Đề Nổi Bật (Hot)
              </span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-bold tracking-tight text-slate-900">{hotCount}</span>
                <span className="text-xs font-semibold text-slate-500">đề ưu tiên</span>
              </div>
              <p className="text-[11px] text-amber-700 font-semibold">Ghim cổng khảo thí</p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-slate-50 text-slate-700 flex items-center justify-center border border-slate-200/80">
              <Flame className="w-4 h-4 text-amber-500" />
            </div>
          </div>

          {/* Card 4: Bản soạn thảo hiện tại */}
          <div
            onClick={() => setActiveTab('editor')}
            className={`p-4 rounded-xl border transition-all cursor-pointer flex items-center justify-between shadow-2xs ${
              activeTab === 'editor'
                ? 'bg-white border-blue-500 ring-1 ring-blue-500/20'
                : 'bg-white hover:border-slate-300 border-slate-200/80'
            }`}
          >
            <div className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Bản Soạn Thảo (Draft)
              </span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-bold tracking-tight text-slate-900">{questions.length}</span>
                <span className="text-xs font-semibold text-slate-500">câu • {matrixDuration}p</span>
              </div>
              <p className="text-[11px] text-slate-600 font-semibold truncate max-w-[180px]">
                {pubTitle ? pubTitle : 'Tự động lưu nháp'}
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-slate-50 text-slate-700 flex items-center justify-center border border-slate-200/80">
              <FileEdit className="w-4 h-4" />
            </div>
          </div>
        </section>

        {/* Navigation Tabs (Dashboard Mode Switcher) */}
        <div className="bg-white p-1 rounded-xl border border-slate-200/80 shadow-2xs flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1 p-0.5 bg-slate-100/90 rounded-lg border border-slate-200/60 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveTab('posts')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-md font-bold text-xs transition-all cursor-pointer ${
                activeTab === 'posts'
                  ? 'bg-white text-slate-900 shadow-2xs border border-slate-200/70'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Kho Đề Toàn Hệ Thống</span>
              <span className="ml-0.5 px-1.5 py-0.2 rounded text-[10px] font-bold bg-slate-200/80 text-slate-700">
                {totalQuizzes}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('editor')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-md font-bold text-xs transition-all cursor-pointer ${
                activeTab === 'editor'
                  ? 'bg-white text-slate-900 shadow-2xs border border-slate-200/70'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileEdit className="w-3.5 h-3.5" />
              <span>Biên Soạn &amp; Chuẩn Hóa</span>
              {questions.length > 0 && (
                <span className="ml-0.5 px-1.5 py-0.2 rounded text-[10px] font-bold bg-slate-200/80 text-slate-700">
                  {questions.length} câu
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('runner')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-md font-bold text-xs transition-all cursor-pointer ${
                activeTab === 'runner'
                  ? 'bg-white text-slate-900 shadow-2xs border border-slate-200/70'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Play className="w-3.5 h-3.5" />
              <span>Mô Phỏng Phòng Thi</span>
            </button>

            {(user?.role === 'admin' || user?.adminLevel === 'owner') && (
              <button
                type="button"
                onClick={() => setActiveTab('teachers')}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-md font-bold text-xs transition-all cursor-pointer ${
                  activeTab === 'teachers'
                    ? 'bg-white text-slate-900 shadow-2xs border border-slate-200/70'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <BadgeCheck className="w-3.5 h-3.5 text-blue-600" />
                <span>Xác Thực Giáo Viên</span>
                <span className="ml-0.5 px-1.5 py-0.2 rounded text-[10px] font-bold bg-blue-100 text-blue-700">
                  {usersList.filter((u) => u.isVerifiedTeacher || u.teacherTier === 'verified').length}
                </span>
              </button>
            )}
          </div>

          {/* Quick tab controls */}
          <div className="flex items-center gap-2 pr-2">
            {activeTab === 'editor' && (
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-semibold text-slate-500">
                  Tổng điểm: <strong className="text-slate-900 font-bold">{estimatedTotalPoints}đ</strong>
                </span>
                <span className="text-slate-300">•</span>
                <button
                  type="button"
                  onClick={handlePublish}
                  disabled={isPublishing}
                  className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-xs rounded-lg transition-all shadow-2xs cursor-pointer"
                >
                  {isPublishing ? 'Đang lưu...' : 'Lưu Đề'}
                </button>
              </div>
            )}
            {activeTab === 'posts' && (
              <button
                type="button"
                onClick={() => setActiveTab('editor')}
                className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg shadow-2xs transition-all cursor-pointer flex items-center gap-1.5"
              >
                <FileEdit className="w-3.5 h-3.5" />
                <span>+ Soạn đề mới</span>
              </button>
            )}
          </div>
        </div>

        {/* Tab Content Full Width */}
        <main className="w-full">
          {activeTab === 'posts' && (
          <PostsTab
            quizzes={quizzes}
            user={user}
            isRealtimeConnected={isRealtimeConnected}
            isAdminView={true}
            onLoadToEditor={handleLoadPostToEditor}
            onDeleteQuiz={handleDeletePost}
            onCopyShareLink={handleCopyShareLink}
            onToggleHot={handleToggleHot}
            onToggleVerified={handleToggleVerified}
            onToggleHidden={handleToggleHidden}
            onOpenCategoryManager={() => setIsCategoryModalOpen(true)}
          />
        )}

        {activeTab === 'editor' && (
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
            metaBook={metaBook}
            setMetaBook={setMetaBook}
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
            structure={structure}
            setStructure={setStructure}
            structPoints={structPoints}
            setStructPoints={setStructPoints}
            passages={passages}
            setPassages={setPassages}
            questions={questions}
            setQuestions={setQuestions}
            isPublishing={isPublishing}
            onPublish={handlePublish}
            onTestInRunner={() => setActiveTab('runner')}
            onExportJson={handleExportJson}
            onOpenAIGen={() => setIsAIGenOpen(true)}
            auditScore={auditScore}
            onOpenAIReview={() => setIsAIReviewOpen(true)}
            onOpenAIExplanation={() => setIsAIExplanationOpen(true)}
            onToast={addToast}
            onLoadToEditor={handleLoadPostToEditor}
            quizzes={quizzes}
            editorViewMode={editorViewMode}
            setEditorViewMode={setEditorViewMode}
            onClearDraft={() => {
              try {
                localStorage.removeItem(ADMIN_DRAFT_KEY);
              } catch (_) {}
            }}
          />
        )}

        {activeTab === 'runner' && (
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
            onToast={addToast}
            onBackToEditor={() => setActiveTab('editor')}
          />
        )}

        {activeTab === 'teachers' && (user?.role === 'admin' || user?.adminLevel === 'owner') && (
          <TeacherManagementTab
            users={usersList}
            currentAdmin={user}
            onToggleVerification={handleToggleTeacherVerification}
            onPromoteTeacher={handlePromoteTeacher}
            isLoading={isUsersLoading}
          />
        )}
        </main>
      </div>

      {/* Category Manager Modal */}
      <CategoryManagerModal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        categories={categories}
        user={user}
        onToast={addToast}
      />

      {/* Owner Contact Settings Modal */}
      <ContactSettingsModal
        isOpen={isContactModalOpen}
        onClose={() => setIsContactModalOpen(false)}
        onSaved={() => addToast('Đã lưu danh sách kênh hỗ trợ và mạng xã hội thành công!')}
      />

      {/* AI Modals */}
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
          setActiveTab('editor');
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
        onKeySaved={() => addToast('Đã lưu khóa cá nhân Gemini thành công!')}
      />

      {/* AI Config Modal (Owner only) */}
      {isAIConfigOpen && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full mx-4 overflow-hidden">
            <div className="px-6 py-4 bg-gradient-to-r from-amber-500 to-orange-500 text-white">
              <h3 className="font-extrabold text-base flex items-center gap-2">
                <Key className="w-5 h-5" />
                Quản lý API AI Hệ Thống
              </h3>
              <p className="text-xs opacity-80 mt-1">
                Thay đổi API key sẽ áp dụng ngay cho toàn bộ hệ thống.
              </p>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">Gemini API Key</label>
                <input
                  type="password"
                  value={aiConfigKey}
                  onChange={(e) => setAIConfigKey(e.target.value)}
                  placeholder="Nhập API key..."
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm font-mono focus:ring-2 focus:ring-amber-400 focus:border-amber-400 outline-none"
                />
              </div>
              {aiConfigLastUpdated && (
                <p className="text-xs text-slate-400">
                  Cập nhật lần cuối: {aiConfigLastUpdated}
                </p>
              )}
              <div className="flex gap-3 pt-2">
                <button
                  onClick={async () => {
                    if (!aiConfigKey.trim()) {
                      addToast('Vui lòng nhập API key.', true);
                      return;
                    }
                    setAIConfigSaving(true);
                    try {
                      await saveAIConfig(aiConfigKey, user?.ndid || 'Admin');
                      addToast('Đã lưu API AI thành công! Hệ thống sẽ sử dụng key mới ngay lập tức.');
                      setIsAIConfigOpen(false);
                    } catch (err: any) {
                      addToast('Lỗi lưu: ' + (err?.message || 'Không xác định'), true);
                    } finally {
                      setAIConfigSaving(false);
                    }
                  }}
                  disabled={aiConfigSaving}
                  className="flex-1 px-4 py-2.5 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl transition-all cursor-pointer"
                >
                  {aiConfigSaving ? 'Đang lưu...' : 'Lưu API Key'}
                </button>
                <button
                  onClick={() => setIsAIConfigOpen(false)}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-xs rounded-xl transition-all cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Floating NDAI Assistant Action Button (Góc dưới phải) */}
      <button
        type="button"
        onClick={handleOpenNDAI}
        className="fixed bottom-6 right-6 z-40 inline-flex items-center gap-2.5 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-full shadow-lg shadow-slate-900/25 border border-slate-700/80 hover:scale-105 active:scale-95 transition-all cursor-pointer backdrop-blur-md group"
        title="Kích hoạt Trợ lý Khảo thí & Học tập LCAI"
      >
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
        </span>
        <Sparkles className="w-3.5 h-3.5 text-amber-300 group-hover:rotate-12 transition-transform" />
        <span>Trợ lý LCAI</span>
      </button>
    </div>
  );
};
