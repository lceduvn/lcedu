import React, { useState, useEffect } from 'react';
import {
  Users,
  BookOpen,
  BookMarked,
  GraduationCap,
  Plus,
  Trash2,
  Edit,
  Award,
  Search,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  UserCheck,
  CheckCircle2,
  AlertCircle,
  BarChart3,
  Calendar,
  Clock,
  Sparkles,
  Layers,
  Check,
  Globe,
  Lock,
  Copy,
  UserPlus,
  Share2,
  QrCode,
  Pin,
  Bell,
  Megaphone,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import {
  fetchClassGroups,
  saveClassGroup,
  deleteClassGroup,
  checkClassCodeAvailability,
  normalizeClassCode,
  fetchSubmissionsByExam,
  lookupUserByNdid,
  computeCheatSuspicionAnalysis,
  subscribeLiveExamProgress,
} from '../services/firebaseService';
import { sendInteractionNotification } from '../../../services/notificationService';
import { StudentTelemetryModal } from './modals/StudentTelemetryModal';
import type { AdminUser, ClassGroupRecord, QuizRecord, StudentSubmissionRecord } from '../types';
import type { LearnLesson } from '../../../learn/types';
import type { LCQuiz } from './quiz/types';
import { fetchLearnLessons } from '../../../learn/services/learnService';
import { quizRealtimeService } from './quiz/quizRealtimeService';

interface ClassManagementTabProps {
  user: AdminUser | null;
  quizzes: QuizRecord[];
  isTeacherView?: boolean;
  onToast: (msg: string, isError?: boolean) => void;
}

const getMonitorTimestamp = (value: any): number => {
  if (!value) return 0;
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (typeof value.seconds === 'number') return value.seconds * 1000;
  const parsed = typeof value === 'number' ? value : Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export const ClassManagementTab: React.FC<ClassManagementTabProps> = ({
  user,
  quizzes,
  isTeacherView = true,
  onToast,
}) => {
  const [classes, setClasses] = useState<ClassGroupRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedClass, setSelectedClass] = useState<ClassGroupRecord | null>(null);
  const [availableLessons, setAvailableLessons] = useState<LearnLesson[]>([]);
  const [availableQuizzes, setAvailableQuizzes] = useState<LCQuiz[]>([]);
  const [selectedLessonToAssign, setSelectedLessonToAssign] = useState('');
  const [selectedQuizToAssign, setSelectedQuizToAssign] = useState('');

  // Student portal tabs: 'my_classes' | 'find_classes'
  const [studentTab, setStudentTab] = useState<'my_classes' | 'find_classes'>('my_classes');
  const [classSearchQuery, setClassSearchQuery] = useState('');
  const [joinCodeInput, setJoinCodeInput] = useState('');

  // Modal / Form state for creating/editing class
  const [showClassModal, setShowClassModal] = useState(false);
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [customClassId, setCustomClassId] = useState('');
  const [className, setClassName] = useState('');
  const [classGrade, setClassGrade] = useState('Lớp 12');
  const [classDesc, setClassDesc] = useState('');
  const [classVisibility, setClassVisibility] = useState<'public' | 'private'>('public');

  // Helper: derive whether the current URL points at a specific class detail page
  const deriveIsDetailPage = (): boolean => {
    if (typeof window === 'undefined') return false;
    const pathSegments = window.location.pathname.split('/').filter(Boolean);
    const last = pathSegments[pathSegments.length - 1];
    if (last && last !== 'class' && last !== 'index.html') return true;
    const urlParams = new URLSearchParams(window.location.search);
    return Boolean(urlParams.get('id'));
  };

  // Reactive state: whether the URL points at a class detail page
  const [isClassDetailPage, setIsClassDetailPage] = useState(deriveIsDetailPage);

  // Sync selectedClass and isClassDetailPage when SPA navigation changes URL
  useEffect(() => {
    const syncFromUrl = () => {
      if (typeof window === 'undefined') return;
      const detailMode = deriveIsDetailPage();
      setIsClassDetailPage(detailMode);

      const urlParams = new URLSearchParams(window.location.search);
      const queryId = urlParams.get('id');
      const pathSegments = window.location.pathname.split('/').filter(Boolean);
      const last = pathSegments[pathSegments.length - 1];
      const targetId = queryId || (last && last !== 'class' && last !== 'index.html' ? decodeURIComponent(last) : '');

      if (!targetId) {
        // Only reset if we're on a list page (no class ID in URL)
        if (!detailMode) {
          setSelectedClass(null);
        }
        return;
      }

      if (classes.length > 0) {
        const found = classes.find(
          (c) => c.id === targetId || (c.joinCode && c.joinCode.toUpperCase() === targetId.toUpperCase())
        );
        if (found) {
          setSelectedClass(found);
        }
      }
    };

    syncFromUrl();
    window.addEventListener('popstate', syncFromUrl);
    window.addEventListener('lc-location-change', syncFromUrl);
    return () => {
      window.removeEventListener('popstate', syncFromUrl);
      window.removeEventListener('lc-location-change', syncFromUrl);
    };
  }, [classes]);

  // Manage students in selected class
  const [newStudentNdid, setNewStudentNdid] = useState('');
  const [selectedTelemetrySub, setSelectedTelemetrySub] = useState<StudentSubmissionRecord | null>(null);
  const [validatingStudent, setValidatingStudent] = useState(false);

  // Manage assigned exams in selected class
  const [selectedExamToAssign, setSelectedExamToAssign] = useState('');

  // Class leaderboard & submissions
  const [selectedExamForRank, setSelectedExamForRank] = useState<string>('');
  const [submissions, setSubmissions] = useState<StudentSubmissionRecord[]>([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [liveExamSessions, setLiveExamSessions] = useState<any[]>([]);
  const [monitorMode, setMonitorMode] = useState<'realtime' | 'submitted'>('realtime');
  const [monitorNow, setMonitorNow] = useState(Date.now());

  useEffect(() => {
    if (monitorMode !== 'realtime' || !selectedExamForRank) return;
    const timer = window.setInterval(() => setMonitorNow(Date.now()), 5000);
    return () => window.clearInterval(timer);
  }, [monitorMode, selectedExamForRank]);

  // Weak questions analysis & cheat detection
  const [analyzingResults, setAnalyzingResults] = useState(false);
  const [aiAnalysisResult, setAiAnalysisResult] = useState<{
    scoreDistribution: Record<string, number>;
    weakTopics: string[];
    suspiciousStudents: { ndid: string; reason: string; severity: string }[];
    summary: string;
  } | null>(null);

  // Private class access denied state
  const [accessDeniedMessage, setAccessDeniedMessage] = useState<string>('');

  // Phase 2 states: code suggestions, safe delete modal, QR modal, announcements, filter
  const [codeSuggestions, setCodeSuggestions] = useState<string[]>([]);
  const [classToDelete, setClassToDelete] = useState<ClassGroupRecord | null>(null);
  const [deletingClass, setDeletingClass] = useState(false);
  const [qrModalClass, setQrModalClass] = useState<ClassGroupRecord | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [announcementInput, setAnnouncementInput] = useState('');
  const [postingAnnouncement, setPostingAnnouncement] = useState(false);
  const [assignmentFilter, setAssignmentFilter] = useState<'all' | 'new'>('all');

  // Searchable picker modal states
  const [pickerModal, setPickerModal] = useState<{
    type: 'lesson' | 'quiz' | 'exam' | 'grade' | null;
    search: string;
  }>({ type: null, search: '' });

  const openPicker = (type: 'lesson' | 'quiz' | 'exam' | 'grade') => {
    setPickerModal({ type, search: '' });
  };
  const closePicker = () => setPickerModal({ type: null, search: '' });

  // Load classes
  const loadClasses = async (focusClassId?: string) => {
    setLoading(true);
    setAccessDeniedMessage('');
    try {
      const data = await fetchClassGroups(user?.ndid, isTeacherView, true);
      setClasses(data);

      // Extract class ID from pathname (e.g. /teacher/class/ABC123) or query ?id=
      let targetClassId = focusClassId || '';
      if (!targetClassId && typeof window !== 'undefined') {
        const pathSegments = window.location.pathname.split('/').filter(Boolean);
        const lastSegment = pathSegments[pathSegments.length - 1];
        if (lastSegment && lastSegment !== 'class' && lastSegment !== 'index.html') {
          targetClassId = lastSegment;
        } else {
          const urlParams = new URLSearchParams(window.location.search);
          targetClassId = urlParams.get('id') || '';
        }
      }

      let activeClass: ClassGroupRecord | null = null;

      if (targetClassId) {
        const upperTarget = targetClassId.toUpperCase();
        activeClass = data.find((c) => c.id.toUpperCase() === upperTarget || c.joinCode?.toUpperCase() === upperTarget) || null;
        if (!activeClass) {
          // Try fetching directly by ID from Firestore
          const { fetchClassGroupById } = await import('../services/firebaseService');
          const direct = await fetchClassGroupById(targetClassId);
          if (direct) {
            activeClass = direct;
          }
        }
      }

      // Check Privacy Access if this class is accessed by student/guest
      if (activeClass) {
        const myNdid = (user?.ndid || user?.displayName || user?.uid || '').toLowerCase().trim();
        const teacherNdid = (activeClass.teacherNdid || '').toLowerCase().trim();
        const studentNdids = (activeClass.studentNdids || []).map((n) => n.toLowerCase().trim());
        const isOwnerTeacher = user && teacherNdid === myNdid;
        const isAdmin = user && (user.role === 'admin' || user.adminLevel === 'owner');

        if (activeClass.visibility === 'private' && !isOwnerTeacher && !isAdmin && !studentNdids.includes(myNdid)) {
          setAccessDeniedMessage(
            'Lớp học này được đặt ở chế độ riêng tư. Bạn chưa có tên trong danh sách lớp hoặc chưa được giáo viên cấp quyền truy cập.'
          );
          setSelectedClass(null);
          setLoading(false);
          return;
        }

        setSelectedClass({
          ...activeClass,
          studentNdids: Array.isArray(activeClass.studentNdids) ? activeClass.studentNdids : [],
          assignedExamIds: Array.isArray(activeClass.assignedExamIds) ? activeClass.assignedExamIds : [],
          assignedLessonIds: Array.isArray(activeClass.assignedLessonIds) ? activeClass.assignedLessonIds : [],
          assignedQuizIds: Array.isArray(activeClass.assignedQuizIds) ? activeClass.assignedQuizIds : [],
        });
      } else {
        setSelectedClass(null);
      }
    } catch (err) {
      console.error(err);
      onToast('Không thể tải danh sách lớp học.', true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClasses();
  }, [user?.ndid, isTeacherView]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.all([fetchLearnLessons(), quizRealtimeService.fetchQuizzes(user.codeId || user.uid)])
      .then(([lessons, quizList]) => {
        if (!active) return;
        const myCodeId = user.codeId || user.uid;
        setAvailableLessons(lessons.filter((lesson) => !lesson.isHidden && (lesson.isPublic || lesson.authorCodeId === myCodeId)));
        setAvailableQuizzes(quizList.filter((quiz) => !quiz.isDraft && quiz.status !== 'draft'));
      })
      .catch((error) => console.warn('Không thể tải thư viện bài học/quiz:', error));
    return () => { active = false; };
  }, [user?.codeId, user?.uid]);

  // Load submissions and listen to live realtime proctoring
  useEffect(() => {
    if (!selectedExamForRank) {
      setSubmissions([]);
      setLiveExamSessions([]);
      setAiAnalysisResult(null);
      return;
    }

    let unsubLive: (() => void) | null = null;
    let cancelled = false;

    const loadRank = async () => {
      setLoadingSubmissions(true);
      setAiAnalysisResult(null);
      try {
        const subs = await fetchSubmissionsByExam(selectedExamForRank);
        // Filter by class students if class has defined students
        const classSubs =
          selectedClass && selectedClass.studentNdids.length > 0
            ? subs.filter((s) => selectedClass.studentNdids.includes(s.studentNdid))
            : subs;
        if (!cancelled) setSubmissions(classSubs);
      } catch (err) {
        console.error(err);
      } finally {
        if (!cancelled) setLoadingSubmissions(false);
      }
    };

    loadRank();

    // Lắng nghe trạng thái trực tiếp của các thí sinh đang thi theo thời gian thực
    subscribeLiveExamProgress(selectedExamForRank, (liveList) => {
      if (cancelled) return;
      const filtered =
        selectedClass && selectedClass.studentNdids.length > 0
          ? liveList.filter((s) => selectedClass.studentNdids.includes(s.studentNdid))
          : liveList;
      setLiveExamSessions(filtered);
    }).then((unsub) => {
      if (cancelled) unsub();
      else unsubLive = unsub;
    });

    return () => {
      cancelled = true;
      if (unsubLive) unsubLive();
    };
  }, [selectedExamForRank, selectedClass]);

  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!className.trim()) {
      onToast('Vui lòng nhập tên lớp học.', true);
      return;
    }
    if (!user) {
      onToast('Vui lòng đăng nhập tài khoản NDID để tạo lớp.', true);
      return;
    }

    try {
      const teacherNdid = user.ndid || user.displayName || user.uid || 'Admin';
      const teacherUid = user.uid || '0000';

      let targetId = editingClassId || undefined;
      let normalizedJoinCode: string | undefined = undefined;

      if (!editingClassId && customClassId.trim()) {
        const availability = await checkClassCodeAvailability(customClassId);
        if (!availability.available) {
          setCodeSuggestions(availability.suggestions);
          onToast(`Mã lớp "${availability.normalized}" đã tồn tại. Vui lòng chọn mã khác hoặc bấm gợi ý bên dưới.`, true);
          return;
        }
        targetId = availability.normalized;
        normalizedJoinCode = availability.normalized;
      } else if (!editingClassId) {
        normalizedJoinCode = undefined;
      }

      setCodeSuggestions([]);

      const payload: Partial<ClassGroupRecord> = {
        name: className.trim(),
        grade: classGrade,
        description: classDesc.trim(),
        teacherUid,
        teacherNdid,
        teacherName: user.displayName || teacherNdid,
        visibility: classVisibility,
        ...(normalizedJoinCode ? { joinCode: normalizedJoinCode } : {}),
        studentNdids: editingClassId && selectedClass ? selectedClass.studentNdids : [],
        assignedExamIds: editingClassId && selectedClass ? selectedClass.assignedExamIds : [],
        assignedLessonIds: editingClassId && selectedClass ? (selectedClass.assignedLessonIds || []) : [],
        assignedQuizIds: editingClassId && selectedClass ? (selectedClass.assignedQuizIds || []) : [],
      };

      const savedId = await saveClassGroup(payload, targetId);

      onToast(editingClassId ? 'Cập nhật thông tin lớp thành công!' : 'Tạo lớp học mới thành công!');
      setShowClassModal(false);
      setEditingClassId(null);
      setCustomClassId('');
      setClassName('');
      setClassDesc('');
      setClassVisibility('public');
      
      // Navigate to the newly created class page if created new
      if (!editingClassId && savedId) {
        window.location.href = isTeacherView ? `/teacher/class/?id=${savedId}` : `/class/?id=${savedId}`;
      } else {
        await loadClasses(savedId);
      }
    } catch (err: any) {
      console.error(err);
      onToast('Lỗi lưu lớp: ' + (err.message || err), true);
    }
  };

  const handleAddStudent = async () => {
    if (!newStudentNdid.trim() || !selectedClass) return;
    const rawNdid = newStudentNdid.trim();

    if (selectedClass.studentNdids.includes(rawNdid)) {
      onToast('Học sinh này đã có trong danh sách lớp.', true);
      return;
    }

    setValidatingStudent(true);
    try {
      const studentProfile = await lookupUserByNdid(rawNdid);
      if (!studentProfile) {
        onToast(`Không tìm thấy tài khoản NDID: ${rawNdid}`, true);
        return;
      }

      const updatedNdids = [...selectedClass.studentNdids, rawNdid];
      await saveClassGroup({ studentNdids: updatedNdids }, selectedClass.id);
      setSelectedClass({ ...selectedClass, studentNdids: updatedNdids });
      setNewStudentNdid('');
      onToast(`Đã thêm học sinh ${rawNdid} vào lớp thành công!`);
      await loadClasses();
    } catch (err: any) {
      onToast('Lỗi thêm học sinh: ' + (err.message || err), true);
    } finally {
      setValidatingStudent(false);
    }
  };

  const handleStudentSelfJoin = async (cls: ClassGroupRecord) => {
    if (!user) {
      onToast('Vui lòng đăng nhập tài khoản NDID để tham gia lớp học.', true);
      return;
    }
    const myNdid = user.ndid || user.displayName || user.uid;
    if (!myNdid) {
      onToast('Không tìm thấy NDID của tài khoản.', true);
      return;
    }

    if (cls.studentNdids?.includes(myNdid)) {
      onToast('Bạn đã ở trong lớp học này rồi.');
      const detailPath = `/class/${encodeURIComponent(cls.joinCode || cls.id)}`;
      setSelectedClass(cls);
      window.history.pushState({}, '', detailPath);
      window.dispatchEvent(new CustomEvent('lc-location-change'));
      return;
    }

    try {
      const updatedNdids = [...(cls.studentNdids || []), myNdid];
      await saveClassGroup({ studentNdids: updatedNdids }, cls.id);
      onToast(`Bạn đã tham gia lớp ${cls.name} thành công!`);
      await loadClasses();
    } catch (err: any) {
      onToast('Lỗi tham gia lớp: ' + (err.message || err), true);
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = joinCodeInput.trim().toUpperCase();
    if (!code) {
      onToast('Vui lòng nhập mã tham gia lớp học.', true);
      return;
    }
    const targetClass = classes.find((c) => c.joinCode?.toUpperCase() === code || c.id === code);
    if (!targetClass) {
      onToast('Không tìm thấy lớp học với mã tham gia này.', true);
      return;
    }
    await handleStudentSelfJoin(targetClass);
    setJoinCodeInput('');
  };

  const handleRemoveStudent = async (studentNdid: string) => {
    if (!selectedClass) return;
    if (!window.confirm(`Xóa học sinh ${studentNdid} khỏi lớp?`)) return;

    try {
      const updatedNdids = selectedClass.studentNdids.filter((n) => n !== studentNdid);
      await saveClassGroup({ studentNdids: updatedNdids }, selectedClass.id);
      setSelectedClass({ ...selectedClass, studentNdids: updatedNdids });
      onToast(`Đã xóa học sinh ${studentNdid} khỏi lớp.`);
      await loadClasses();
    } catch (err: any) {
      onToast('Lỗi: ' + (err.message || err), true);
    }
  };

  const handleAssignExam = async () => {
    if (!selectedExamToAssign || !selectedClass) return;
    if (selectedClass.assignedExamIds.includes(selectedExamToAssign)) {
      onToast('Bài kiểm tra này đã được giao cho lớp rồi.', true);
      return;
    }

    try {
      const updatedExamIds = [...selectedClass.assignedExamIds, selectedExamToAssign];
      await saveClassGroup({ assignedExamIds: updatedExamIds }, selectedClass.id);
      setSelectedClass({ ...selectedClass, assignedExamIds: updatedExamIds });
      const assignedQuiz = quizzes.find((q) => q.id === selectedExamToAssign);
      setSelectedExamToAssign('');
      onToast('Giao bài kiểm tra cho lớp thành công!');
      notifyClassStudents(selectedClass, 'Đề kiểm tra', assignedQuiz?.title || selectedExamToAssign, selectedExamToAssign);
      await loadClasses();
    } catch (err: any) {
      onToast('Lỗi giao bài: ' + (err.message || err), true);
    }
  };

  const handleUnassignExam = async (examId: string) => {
    if (!selectedClass) return;
    if (!window.confirm('Thu hồi bài kiểm tra này khỏi danh sách bài giao của lớp?')) return;

    try {
      const updatedExamIds = selectedClass.assignedExamIds.filter((id) => id !== examId);
      await saveClassGroup({ assignedExamIds: updatedExamIds }, selectedClass.id);
      setSelectedClass({ ...selectedClass, assignedExamIds: updatedExamIds });
      onToast('Đã thu hồi bài kiểm tra.');
      await loadClasses();
    } catch (err: any) {
      onToast('Lỗi: ' + (err.message || err), true);
    }
  };

  const handleAssignLesson = async () => {
    if (!selectedClass || !selectedLessonToAssign) return;
    const ids = [...(selectedClass.assignedLessonIds || []), selectedLessonToAssign];
    try {
      await saveClassGroup({ assignedLessonIds: ids }, selectedClass.id);
      setSelectedClass({ ...selectedClass, assignedLessonIds: ids });
      const assignedLesson = availableLessons.find((l) => l.id === selectedLessonToAssign);
      setSelectedLessonToAssign('');
      onToast('Đã giao bài học cho lớp.');
      notifyClassStudents(selectedClass, 'Bài học', assignedLesson?.title || selectedLessonToAssign, selectedLessonToAssign);
    } catch (error: any) { onToast('Lỗi giao bài học: ' + (error.message || error), true); }
  };

  const handleUnassignLesson = async (lessonId: string) => {
    if (!selectedClass) return;
    const ids = (selectedClass.assignedLessonIds || []).filter((id) => id !== lessonId);
    try {
      await saveClassGroup({ assignedLessonIds: ids }, selectedClass.id);
      setSelectedClass({ ...selectedClass, assignedLessonIds: ids });
      onToast('Đã thu hồi bài học khỏi lớp.');
    } catch (error: any) { onToast('Lỗi thu hồi bài học: ' + (error.message || error), true); }
  };

  const handleAssignQuiz = async () => {
    if (!selectedClass || !selectedQuizToAssign) return;
    const ids = [...(selectedClass.assignedQuizIds || []), selectedQuizToAssign];
    try {
      await saveClassGroup({ assignedQuizIds: ids }, selectedClass.id);
      setSelectedClass({ ...selectedClass, assignedQuizIds: ids });
      const assignedLcQuiz = availableQuizzes.find((q) => q.id === selectedQuizToAssign);
      setSelectedQuizToAssign('');
      onToast('Đã giao Quiz LC cho lớp.');
      notifyClassStudents(selectedClass, 'Quiz LC', assignedLcQuiz?.title || selectedQuizToAssign, selectedQuizToAssign);
    } catch (error: any) { onToast('Lỗi giao Quiz: ' + (error.message || error), true); }
  };

  const handleUnassignQuiz = async (quizId: string) => {
    if (!selectedClass) return;
    const ids = (selectedClass.assignedQuizIds || []).filter((id) => id !== quizId);
    try {
      await saveClassGroup({ assignedQuizIds: ids }, selectedClass.id);
      setSelectedClass({ ...selectedClass, assignedQuizIds: ids });
      onToast('Đã thu hồi Quiz LC khỏi lớp.');
    } catch (error: any) { onToast('Lỗi thu hồi Quiz: ' + (error.message || error), true); }
  };

  // Analyze class exam results (phổ điểm, học sinh yếu phần nào, dấu hiệu vi phạm)
  const handleAnalyzeClassPerformance = () => {
    if (submissions.length === 0) {
      onToast('Chưa có bài nộp nào để phân tích.', true);
      return;
    }

    setAnalyzingResults(true);

    setTimeout(() => {
      // Phổ điểm
      const dist: Record<string, number> = {
        'Dưới 5.0': 0,
        '5.0 - 6.4': 0,
        '6.5 - 7.9': 0,
        '8.0 - 8.9': 0,
        '9.0 - 10.0': 0,
      };

      const suspicious: { ndid: string; reason: string; severity: string }[] = [];

      submissions.forEach((sub) => {
        const score = sub.score10;
        if (score < 5.0) dist['Dưới 5.0']++;
        else if (score < 6.5) dist['5.0 - 6.4']++;
        else if (score < 8.0) dist['6.5 - 7.9']++;
        else if (score < 9.0) dist['8.0 - 8.9']++;
        else dist['9.0 - 10.0']++;

        // Cheat log detection
        const highLogs = (sub.proctoringLogs || []).filter(
          (l) => l.severity === 'high' || l.type === 'SCREEN_FULLSCREEN_EXIT'
        );
        if (highLogs.length >= 3) {
          suspicious.push({
            ndid: sub.studentNdid,
            reason: `Thoát toàn màn hình ${highLogs.length} lần trong quá trình thi`,
            severity: 'high',
          });
        } else if (sub.timeSpentSecs < 120 && sub.score10 >= 8.5) {
          suspicious.push({
            ndid: sub.studentNdid,
            reason: `Hoàn thành bài quá nhanh (${sub.timeSpentSecs}s) với điểm số cao (${sub.score10})`,
            severity: 'medium',
          });
        }
      });

      const avgScore = (
        submissions.reduce((acc, cur) => acc + cur.score10, 0) / submissions.length
      ).toFixed(2);

      setAiAnalysisResult({
        scoreDistribution: dist,
        weakTopics: [
          'Dạng câu hỏi vận dụng cao và đúng/sai phân hóa',
          'Tốc độ làm bài câu trả lời ngắn',
        ],
        suspiciousStudents: suspicious,
        summary: `Tổng số ${submissions.length} bài thi đã nộp. Điểm trung bình cả lớp đạt ${avgScore}/10. ${
          suspicious.length > 0
            ? `Phát hiện ${suspicious.length} trường hợp có dấu hiệu bất thường cần xem lại lịch sử thao tác.`
            : 'Không phát hiện dấu hiệu gian lận nghiêm trọng trong đợt làm bài.'
        }`,
      });
      setAnalyzingResults(false);
      onToast('Phân tích phổ điểm và năng lực học sinh hoàn tất!');
    }, 600);
  };

  // Phase 2 helpers: notify students, seen tracking, safe delete, QR, pin focus, announcements
  const notifyClassStudents = (
    cls: ClassGroupRecord,
    itemTypeLabel: string,
    itemTitle: string,
    itemId: string
  ) => {
    const students = cls.studentNdids || [];
    if (students.length === 0) return;
    const classLink = `/class/${encodeURIComponent(cls.joinCode || cls.id)}`;
    students.forEach((studentNdid) => {
      sendInteractionNotification({
        recipientLcidOrCodeId: studentNdid,
        title: `[${cls.name}] Có ${itemTypeLabel} mới`,
        message: `Giáo viên vừa giao ${itemTypeLabel} "${itemTitle}" cho lớp ${cls.name}.`,
        link: classLink,
        type: 'event',
        author: cls.teacherNdid || 'Giáo viên',
        throttleKey: `class_${cls.id}_${itemId}_${studentNdid}`,
        throttleMs: 60000,
      }).catch(() => {});
    });
  };

  const getUnseenIdsForClass = (cls: ClassGroupRecord, ndid: string): string[] => {
    if (!ndid) return [];
    const seen = new Set((cls.seenBy?.[ndid] || []).map((x) => String(x)));
    const allIds = [
      ...(cls.assignedExamIds || []),
      ...(cls.assignedLessonIds || []),
      ...(cls.assignedQuizIds || []),
    ];
    return allIds.filter((id) => !seen.has(id));
  };

  const markItemAsSeen = async (itemId: string) => {
    if (!selectedClass || isTeacherView || !myNdid) return;
    const currentSeen = selectedClass.seenBy?.[myNdid] || [];
    if (currentSeen.includes(itemId)) return;
    const updatedSeenBy = {
      ...(selectedClass.seenBy || {}),
      [myNdid]: [...currentSeen, itemId],
    };
    setSelectedClass({ ...selectedClass, seenBy: updatedSeenBy });
    try {
      await saveClassGroup({ seenBy: updatedSeenBy }, selectedClass.id);
    } catch (_) {}
  };

  const markAllAsSeenInClass = async () => {
    if (!selectedClass || isTeacherView || !myNdid) return;
    const allIds = [
      ...(selectedClass.assignedExamIds || []),
      ...(selectedClass.assignedLessonIds || []),
      ...(selectedClass.assignedQuizIds || []),
    ];
    const updatedSeenBy = {
      ...(selectedClass.seenBy || {}),
      [myNdid]: Array.from(new Set([...(selectedClass.seenBy?.[myNdid] || []), ...allIds])),
    };
    setSelectedClass({ ...selectedClass, seenBy: updatedSeenBy });
    try {
      await saveClassGroup({ seenBy: updatedSeenBy }, selectedClass.id);
      onToast('Đã đánh dấu đã xem tất cả mục mới.');
    } catch (_) {}
  };

  const handleConfirmDeleteClass = async () => {
    if (!classToDelete) return;
    setDeletingClass(true);
    try {
      await deleteClassGroup(classToDelete.id);
      setClasses((prev) => prev.filter((c) => c.id !== classToDelete.id));
      if (selectedClass?.id === classToDelete.id) {
        setSelectedClass(null);
        if (typeof window !== 'undefined') {
          window.history.pushState(null, '', isTeacherView ? '/teacher/class' : '/class');
          window.dispatchEvent(new CustomEvent('lc-location-change'));
        }
      }
      onToast(`Đã xóa lớp "${classToDelete.name}" thành công.`);
      setClassToDelete(null);
    } catch (err: any) {
      onToast('Lỗi xóa lớp: ' + (err.message || err), true);
    } finally {
      setDeletingClass(false);
    }
  };

  const handleOpenQrModal = async (cls: ClassGroupRecord) => {
    setQrModalClass(cls);
    const targetUrl = `https://lcedu-vn.web.app/class/${encodeURIComponent(cls.joinCode || cls.id)}`;
    try {
      const url = await QRCode.toDataURL(targetUrl, { width: 240, margin: 2 });
      setQrDataUrl(url);
    } catch (_) {
      setQrDataUrl('');
    }
  };

  const handlePinFocus = async (type: 'exam' | 'quiz' | 'lesson', itemId: string, title: string) => {
    if (!selectedClass) return;
    const isSame = selectedClass.pinnedFocus?.itemId === itemId && selectedClass.pinnedFocus?.type === type;
    const nextPinned = isSame ? null : { type, itemId, title, pinnedAt: Date.now() };
    try {
      await saveClassGroup({ pinnedFocus: nextPinned }, selectedClass.id);
      setSelectedClass({ ...selectedClass, pinnedFocus: nextPinned });
      onToast(isSame ? 'Đã bỏ ghim nội dung tiết học.' : `Đã ghim "${title}" lên đầu lớp.`);
    } catch (err: any) {
      onToast('Lỗi ghim nội dung: ' + (err.message || err), true);
    }
  };

  const handlePostAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClass || !announcementInput.trim()) return;
    setPostingAnnouncement(true);
    try {
      const newItem = {
        id: `ann_${Date.now()}`,
        content: announcementInput.trim(),
        authorNdid: user?.ndid || user?.displayName || 'Giáo viên',
        createdAt: Date.now(),
        isPinned: false,
      };
      const updated = [newItem, ...(selectedClass.announcements || [])].slice(0, 20);
      await saveClassGroup({ announcements: updated }, selectedClass.id);
      setSelectedClass({ ...selectedClass, announcements: updated });
      setAnnouncementInput('');
      onToast('Đã đăng thông báo lớp học.');
    } catch (err: any) {
      onToast('Lỗi đăng thông báo: ' + (err.message || err), true);
    } finally {
      setPostingAnnouncement(false);
    }
  };

  // Filter classes for student finding
  const myNdid = (user?.ndid || user?.displayName || user?.uid || '').toLowerCase().trim();
  const joinedClasses = classes.filter((c) =>
    (c.studentNdids || []).map((n) => n.toLowerCase().trim()).includes(myNdid)
  );
  const publicFindableClasses = classes.filter((c) => {
    if (c.visibility === 'private') return false;
    const q = classSearchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      (c.grade || '').toLowerCase().includes(q) ||
      (c.teacherNdid || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 animate-in fade-in pb-24 sm:pb-16">
      {/* Top Banner */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="px-3 py-0.5 rounded-full bg-blue-50 text-blue-700 text-xs font-black uppercase tracking-wider">
              {isTeacherView ? 'Cổng Giáo Viên • Lớp Học' : 'Cổng Học Sinh • Tìm & Tham Gia Lớp'}
            </span>
            {isTeacherView && (
              <a
                href="/class"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-bold text-slate-500 hover:text-blue-600 flex items-center gap-1"
              >
                <span>Xem giao diện học sinh</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
      </div>
          <h1 className="text-xl md:text-2xl font-black text-slate-900 leading-tight">
            {isTeacherView ? 'Quản lý Lớp học & Giám sát bài làm' : 'Lớp học của tôi & Nhận bài thi'}
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-1">
            {isTeacherView
              ? 'Tạo lớp học công khai hoặc riêng tư, thêm học sinh, giao đề thi từ hệ thống và phân tích năng lực phổ điểm.'
              : 'Tham gia lớp học công khai, nhập mã mời tham gia nhanh và làm các bài kiểm tra được giáo viên giao.'}
          </p>
    </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {isTeacherView ? (
            <div className="flex items-center gap-2 flex-wrap">
              <a
                href="/teacher"
                className="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs rounded-2xl border border-slate-200 transition-all flex items-center gap-1.5 shadow-xs"
              >
                <span>Cổng Giáo Viên</span>
              </a>
              <a
                href="/teacher/exam"
                className="px-3.5 py-2.5 bg-blue-50 hover:bg-blue-100 text-blue-700 font-extrabold text-xs rounded-2xl border border-blue-200 transition-all flex items-center gap-1.5 shadow-xs"
              >
                <span>Soạn đề thi</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  setEditingClassId(null);
                  setClassName('');
                  setClassGrade('Lớp 12');
                  setClassDesc('');
                  setClassVisibility('public');
                  setShowClassModal(true);
                }}
                className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-2xl shadow-sm transition-all flex items-center gap-2 cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Tạo lớp học mới</span>
              </button>
        </div>
          ) : (
            <form onSubmit={handleJoinByCode} className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Nhập mã lớp..."
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value)}
                className="px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 uppercase focus:outline-none focus:ring-2 focus:ring-blue-500 w-36"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs rounded-xl shadow-xs transition-all cursor-pointer"
              >
                Vào lớp
              </button>
            </form>
          )}
    </div>
  </div>

      {/* Student View Navigation Tabs */}
      {!isTeacherView && (
        <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => setStudentTab('my_classes')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
              studentTab === 'my_classes'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span className="whitespace-nowrap">Lớp tôi đã tham gia ({joinedClasses.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setStudentTab('find_classes')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
              studentTab === 'find_classes'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            <span>Khám phá lớp công khai</span>
          </button>
    </div>
      )}

      {loading ? (
        <div className="p-12 text-center text-slate-400 font-bold text-xs bg-white rounded-3xl border border-slate-200">
          Đang tải thông tin lớp học...
    </div>
      ) : accessDeniedMessage ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-rose-200 space-y-4 max-w-lg mx-auto shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto text-xl font-black">
            <Lock className="w-6 h-6" />
      </div>
          <h3 className="font-black text-slate-900 text-base">Truy cập lớp học bị giới hạn</h3>
          <p className="text-xs text-slate-600 leading-relaxed">{accessDeniedMessage}</p>
          <div className="pt-2">
            <a
              href="/class"
              className="inline-block px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black shadow-xs transition-all"
            >
              Về danh sách lớp công khai
            </a>
      </div>
    </div>
      ) : !isTeacherView && !isClassDetailPage && studentTab === 'my_classes' ? (
        /* Student Joined Classes Grid */
        joinedClasses.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-3xl border border-slate-200 space-y-3">
            <Users className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="font-extrabold text-slate-800 text-base">Bạn chưa tham gia lớp học nào</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Nhập mã lớp ở phía trên để tham gia nhanh hoặc chuyển sang tab Khám phá lớp công khai.
            </p>
            <button
              type="button"
              onClick={() => setStudentTab('find_classes')}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black transition-all cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Khám phá lớp công khai</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {joinedClasses.map((cls) => {
              const unseenCount = getUnseenIdsForClass(cls, myNdid).length;
              return (
              <div
                key={cls.id}
                className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-sm flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-extrabold text-slate-900 text-sm">{cls.name}</h3>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {unseenCount > 0 && (
                        <span className="px-2 py-0.5 rounded-lg bg-rose-500 text-white text-[10px] font-black animate-pulse">
                          {unseenCount} mới
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 text-[10px] font-black">
                        {cls.grade}
                      </span>
                    </div>
                  </div>
                  {cls.description && (
                    <p className="text-xs text-slate-500 line-clamp-2">{cls.description}</p>
                  )}
                  <div className="flex items-center gap-2 text-[11px] text-slate-400 font-bold pt-1">
                    <span>GV: {cls.teacherNdid}</span>
                    <span>•</span>
                    <span>{cls.studentNdids?.length || 0} Học sinh</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[10px] font-mono text-slate-400">
                    Mã: <strong>{cls.joinCode || cls.id}</strong>
                  </span>
                  <a
                    href={`/class/${encodeURIComponent(cls.joinCode || cls.id)}`}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      const detailPath = `/class/${encodeURIComponent(cls.joinCode || cls.id)}`;
                      setSelectedClass(cls);
                      setIsClassDetailPage(true);
                      window.history.pushState(null, '', detailPath);
                      window.dispatchEvent(new CustomEvent('lc-location-change'));
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs flex items-center gap-1 transition-all shadow-xs"
                  >
                    <span>Vào lớp</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
              );
            })}
          </div>
        )
      ) : !isTeacherView && !isClassDetailPage && studentTab === 'find_classes' ? (
        /* Student Find Classes Grid */
        <div className="space-y-4">
          <div className="flex items-center gap-3 bg-white p-4 rounded-2xl border border-slate-200">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              placeholder="Tìm lớp theo tên lớp, khối lớp, hoặc LCID giáo viên..."
              value={classSearchQuery}
              onChange={(e) => setClassSearchQuery(e.target.value)}
              className="w-full text-xs font-bold text-slate-800 focus:outline-none"
            />
      </div>

          {publicFindableClasses.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-3xl border border-slate-200 space-y-3">
              <Search className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="font-extrabold text-slate-800 text-base">Không tìm thấy lớp học phù hợp</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                {classSearchQuery.trim()
                  ? `Không có lớp công khai nào khớp với từ khóa "${classSearchQuery.trim()}".`
                  : 'Hiện chưa có lớp học công khai nào.'}
              </p>
              {classSearchQuery.trim() && (
                <button
                  type="button"
                  onClick={() => setClassSearchQuery('')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-black transition-all cursor-pointer"
                >
                  <span>Xóa từ khóa</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {publicFindableClasses.map((cls) => {
              const isJoined = (cls.studentNdids || []).includes(myNdid);
              return (
                <div
                  key={cls.id}
                  className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-sm flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-extrabold text-slate-900 text-sm">{cls.name}</h3>
                      <span className="px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 text-[10px] font-black shrink-0">
                        {cls.grade}
                      </span>
                </div>
                    {cls.description && (
                      <p className="text-xs text-slate-500 line-clamp-2">{cls.description}</p>
                    )}
                    <div className="flex items-center gap-2 text-[11px] text-slate-400 font-bold pt-1">
                      <span>GV: {cls.teacherNdid}</span>
                      <span>•</span>
                      <span>{cls.studentNdids?.length || 0} Học sinh</span>
                </div>
              </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-[10px] font-mono text-slate-400">
                      Mã: <strong>{cls.joinCode || cls.id}</strong>
                    </span>
                    {isJoined ? (
                      <a
                        href={`/class/${encodeURIComponent(cls.joinCode || cls.id)}`}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          const detailPath = `/class/${encodeURIComponent(cls.joinCode || cls.id)}`;
                          setSelectedClass(cls);
                          setIsClassDetailPage(true);
                          window.history.pushState(null, '', detailPath);
                          window.dispatchEvent(new CustomEvent('lc-location-change'));
                        }}
                        className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-extrabold text-xs flex items-center gap-1 transition-all"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Đã tham gia</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleStudentSelfJoin(cls)}
                        className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1 shadow-xs"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Tham gia</span>
                      </button>
                    )}
              </div>
            </div>
              );
            })}
      </div>
          )}
    </div>
      ) : isTeacherView && !isClassDetailPage ? (
        /* Teacher Class List Overview */
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200">
            <div className="flex items-center gap-2">
              <span className="text-xs font-black text-slate-800 uppercase tracking-wider">
                Danh sách lớp học của bạn ({classes.length})
              </span>
        </div>
            <button
              type="button"
              onClick={() => {
                setEditingClassId(null);
                setCustomClassId('');
                setClassName('');
                setClassGrade('Lớp 12');
                setClassDesc('');
                setClassVisibility('public');
                setShowClassModal(true);
              }}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Tạo lớp mới</span>
            </button>
      </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {classes.map((cls) => {
              const classUrl = `/teacher/class/?id=${encodeURIComponent(cls.id)}`;
              return (
                <div
                  key={cls.id}
                  className="bg-white rounded-3xl p-6 border border-slate-200/90 hover:border-blue-500 shadow-xs hover:shadow-md transition-all flex flex-col justify-between space-y-4 group"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-extrabold text-slate-900 text-base group-hover:text-blue-600 transition-colors truncate">
                          {cls.name}
                        </h3>
                        <div className="flex items-center gap-1.5 mt-1">
                          {cls.visibility === 'private' ? (
                            <span className="text-[10px] font-bold text-rose-600 flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200">
                              <Lock className="w-3 h-3" /> Riêng tư
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold text-emerald-600 flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200">
                              <Globe className="w-3 h-3" /> Công khai
                            </span>
                          )}
                          <span className="text-[10px] font-mono text-slate-500 font-bold bg-slate-100 px-2 py-0.5 rounded-md">
                            Mã: {cls.joinCode || cls.id}
                          </span>
                    </div>
                  </div>
                      <span className="px-2.5 py-1 rounded-xl bg-blue-50 text-blue-700 text-[11px] font-black shrink-0 border border-blue-100">
                        {cls.grade}
                      </span>
                </div>

                    <p className="text-xs text-slate-500 font-medium line-clamp-2 min-h-[32px]">
                      {cls.description || 'Chưa có mô tả cho lớp học này.'}
                    </p>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100 text-xs text-slate-600 font-semibold">
                      <div className="flex items-center gap-1.5 bg-slate-50 p-2 rounded-xl">
                        <Users className="w-4 h-4 text-blue-600" />
                        <span>{cls.studentNdids?.length || 0} Học sinh</span>
                  </div>
                      <div className="flex items-center gap-1.5 bg-slate-50 p-2 rounded-xl">
                        <BookOpen className="w-4 h-4 text-emerald-600" />
                        <span>{cls.assignedExamIds?.length || 0} Đề đã giao</span>
                  </div>
                      <div className="flex items-center gap-1.5 bg-slate-50 p-2 rounded-xl">
                        <BookMarked className="w-4 h-4 text-teal-600" />
                        <span>{cls.assignedLessonIds?.length || 0} Bài học</span>
                      </div>
                      <div className="flex items-center gap-1.5 bg-slate-50 p-2 rounded-xl">
                        <GraduationCap className="w-4 h-4 text-violet-600" />
                        <span>{cls.assignedQuizIds?.length || 0} Quiz LC</span>
                      </div>
                </div>
              </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          const shareUrl = `${window.location.origin}/teacher/class/?id=${encodeURIComponent(cls.id)}`;
                          if (navigator.clipboard && navigator.clipboard.writeText) {
                            navigator.clipboard.writeText(shareUrl).then(() => {
                              onToast('Đã sao chép liên kết lớp học!');
                            });
                          } else {
                            window.prompt('Sao chép liên kết lớp học:', shareUrl);
                          }
                        }}
                        className="p-2 text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded-xl transition-all cursor-pointer"
                        title="Sao chép liên kết lớp"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setClassToDelete(cls)}
                        className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all cursor-pointer"
                        title="Xóa lớp học"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <a
                      href={classUrl}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setSelectedClass(cls);
                        setIsClassDetailPage(true);
                        window.history.pushState(null, '', classUrl);
                        window.dispatchEvent(new CustomEvent('lc-location-change'));
                      }}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Vào quản lý lớp</span>
                      <ChevronRight className="w-4 h-4" />
                    </a>
              </div>
            </div>
              );
            })}
      </div>
    </div>
      ) : isClassDetailPage && !selectedClass ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-slate-200 space-y-3 max-w-md mx-auto">
          <AlertCircle className="w-10 h-10 text-amber-500 mx-auto" />
          <h3 className="font-extrabold text-slate-800 text-base">Không tìm thấy thông tin lớp</h3>
          <p className="text-xs text-slate-500">Mã lớp không tồn tại hoặc đã bị xóa khỏi hệ thống.</p>
          <a
            href={isTeacherView ? '/teacher/class' : '/class'}
            className="inline-block px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black transition-all"
          >
            Quay lại danh sách lớp
          </a>
    </div>
      ) : (
        /* Single Class Detail Workspace */
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <a
              href={isTeacherView ? '/teacher/class' : '/class'}
              className="inline-flex items-center gap-1.5 text-xs font-black text-slate-500 hover:text-blue-600 transition-colors"
            >
              <span>← Quay lại danh sách lớp</span>
            </a>
      </div>
          {selectedClass && (
            <>
              {/* Class Header Card */}
              <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-xl font-black text-slate-900">{selectedClass.name}</h2>
                      <span className="px-2.5 py-0.5 rounded-lg bg-blue-50 text-blue-700 text-xs font-extrabold">
                        {selectedClass.grade}
                      </span>
                      {selectedClass.visibility === 'private' ? (
                        <span className="px-2 py-0.5 rounded-lg bg-rose-50 text-rose-700 text-[11px] font-bold flex items-center gap-1">
                          <Lock className="w-3 h-3" /> Riêng tư
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 text-[11px] font-bold flex items-center gap-1">
                          <Globe className="w-3 h-3" /> Công khai
                        </span>
                      )}
                </div>
                    <div className="flex items-center gap-3 mt-1.5 text-xs text-slate-500 font-medium flex-wrap">
                      <span>
                        Giáo viên: <strong className="text-slate-800">{selectedClass.teacherNdid}</strong>
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        Mã vào lớp:{' '}
                        <code className="px-2 py-0.5 bg-slate-100 rounded-lg text-blue-700 font-mono font-bold">
                          {selectedClass.joinCode || selectedClass.id}
                        </code>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(selectedClass.joinCode || selectedClass.id);
                            onToast('Đã sao chép mã vào lớp!');
                          }}
                          className="text-slate-400 hover:text-blue-600 p-0.5"
                          title="Sao chép mã"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </span>
                </div>
              </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        const shareUrl = isTeacherView
                          ? `${window.location.origin}/teacher/class/?id=${encodeURIComponent(selectedClass.id)}`
                          : `${window.location.origin}/class/?id=${encodeURIComponent(selectedClass.id)}`;
                        if (navigator.clipboard && navigator.clipboard.writeText) {
                          navigator.clipboard.writeText(shareUrl).then(() => {
                            onToast('Đã sao chép liên kết lớp học!');
                          });
                        } else {
                          window.prompt('Sao chép liên kết lớp học:', shareUrl);
                        }
                      }}
                      className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5 text-slate-500" />
                      <span>Chia sẻ</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenQrModal(selectedClass)}
                      className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      <span>Mã QR</span>
                    </button>
                    {isTeacherView && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingClassId(selectedClass.id);
                            setClassName(selectedClass.name);
                            setClassGrade(selectedClass.grade);
                            setClassDesc(selectedClass.description || '');
                            setClassVisibility(selectedClass.visibility || 'public');
                            setShowClassModal(true);
                          }}
                          className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          <Edit className="w-3.5 h-3.5" />
                          <span>Sửa lớp</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setClassToDelete(selectedClass)}
                          className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Xóa lớp</span>
                        </button>
                      </>
                    )}
              </div>
            </div>

                {selectedClass.description && (
                  <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-2xl border border-slate-100">
                    {selectedClass.description}
                  </p>
                )}
          </div>

              {/* Pinned Focus Banner (Live Class / Highlighted Item) */}
              {selectedClass.pinnedFocus && (
                <div className="bg-gradient-to-r from-amber-50 to-orange-50 rounded-3xl p-5 border border-amber-200/90 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                      <Pin className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-amber-700">
                        Nội dung tiết học đang ghim
                      </span>
                      <h3 className="text-sm font-black text-slate-900 mt-0.5">
                        {selectedClass.pinnedFocus.title}
                      </h3>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={
                        selectedClass.pinnedFocus.type === 'exam'
                          ? `/exam/?id=${encodeURIComponent(selectedClass.pinnedFocus.itemId)}&classId=${encodeURIComponent(selectedClass.id)}`
                          : selectedClass.pinnedFocus.type === 'quiz'
                          ? `/quiz/?id=${encodeURIComponent(selectedClass.pinnedFocus.itemId)}`
                          : `/learn/?lessonId=${encodeURIComponent(selectedClass.pinnedFocus.itemId)}`
                      }
                      onClick={() => markItemAsSeen(selectedClass.pinnedFocus!.itemId)}
                      className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-black transition-all shadow-xs"
                    >
                      Mở ngay
                    </a>
                    {isTeacherView && (
                      <button
                        type="button"
                        onClick={() => handlePinFocus(selectedClass.pinnedFocus!.type, selectedClass.pinnedFocus!.itemId, selectedClass.pinnedFocus!.title)}
                        className="px-3 py-2 bg-white hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl text-xs font-bold cursor-pointer"
                      >
                        Bỏ ghim
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Student New Assignment Banner */}
              {!isTeacherView && getUnseenIdsForClass(selectedClass, myNdid).length > 0 && (
                <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Bell className="w-4 h-4 text-blue-600 shrink-0 animate-bounce" />
                    <span className="text-xs font-bold text-blue-900">
                      Bạn có {getUnseenIdsForClass(selectedClass, myNdid).length} bài học / đề kiểm tra mới chưa xem trong lớp này.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={markAllAsSeenInClass}
                    className="px-3 py-1.5 bg-white hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-xl text-xs font-black cursor-pointer shrink-0"
                  >
                    Đánh dấu đã xem tất cả
                  </button>
                </div>
              )}

              {/* Class Announcements Board */}
              <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Megaphone className="w-4 h-4 text-blue-600" />
                    <h3 className="text-sm font-black text-slate-900">Bảng thông báo lớp học</h3>
                  </div>
                  <span className="text-[11px] font-bold text-slate-400">
                    {(selectedClass.announcements || []).length} thông báo
                  </span>
                </div>
                {isTeacherView && (
                  <form onSubmit={handlePostAnnouncement} className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Nhập thông báo ngắn cho lớp học..."
                      value={announcementInput}
                      onChange={(e) => setAnnouncementInput(e.target.value)}
                      className="flex-1 px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                      type="submit"
                      disabled={postingAnnouncement || !announcementInput.trim()}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-black cursor-pointer shrink-0"
                    >
                      {postingAnnouncement ? 'Đang đăng...' : 'Đăng'}
                    </button>
                  </form>
                )}
                {(selectedClass.announcements || []).length === 0 ? (
                  <p className="text-xs text-slate-400 font-medium">Chưa có thông báo nào từ giáo viên.</p>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {(selectedClass.announcements || []).map((ann) => (
                      <div key={ann.id} className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex items-start justify-between gap-3">
                        <p className="text-xs text-slate-700 font-semibold leading-relaxed">{ann.content}</p>
                        <span className="text-[10px] text-slate-400 font-bold shrink-0">
                          {new Date(ann.createdAt).toLocaleDateString('vi-VN')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Class learning resources: Learn lessons and Quiz LC */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                <section className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-sm space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2"><BookMarked className="w-5 h-5 text-emerald-600" /><h3 className="text-sm font-black text-slate-900 uppercase tracking-wide">Bài học được giao ({selectedClass.assignedLessonIds?.length || 0})</h3></div>
                  </div>
                  {isTeacherView && <div className="flex gap-2">
                    <button type="button" onClick={() => openPicker('lesson')} className="min-w-0 flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-left truncate hover:border-blue-400 transition-colors cursor-pointer">
                      {selectedLessonToAssign ? (() => { const l = availableLessons.find((x) => x.id === selectedLessonToAssign); return l ? `[${l.subject}] ${l.title}` : selectedLessonToAssign; })() : '-- Bấm để chọn bài học --'}
                    </button>
                    <button type="button" onClick={handleAssignLesson} disabled={!selectedLessonToAssign} className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold cursor-pointer"><Plus className="w-3.5 h-3.5 inline mr-1" />Giao</button>
                  </div>}
                  {(selectedClass.assignedLessonIds || []).length === 0 ? <p className="py-4 text-center text-xs text-slate-400">Chưa giao bài học nào.</p> : <div className="space-y-2">
                    {(selectedClass.assignedLessonIds || []).map((lessonId) => {
                      const lesson = availableLessons.find((item) => item.id === lessonId);
                      return <div key={lessonId} className="flex items-center gap-2 p-3 rounded-xl bg-slate-50 border border-slate-100"><BookOpen className="w-4 h-4 text-emerald-600 shrink-0" /><div className="min-w-0 flex-1"><p className="text-xs font-extrabold text-slate-800 truncate">{lesson?.title || `Bài học ${lessonId}`}</p><p className="text-[10px] text-slate-400">{lesson?.subject || 'Tài liệu học tập'}</p></div><a href={`/learn/${encodeURIComponent(lessonId)}?classId=${encodeURIComponent(selectedClass.id)}`} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-emerald-700 hover:underline">Mở</a>{isTeacherView && <button type="button" onClick={() => handleUnassignLesson(lessonId)} className="p-1 text-slate-400 hover:text-rose-600" title="Thu hồi"><Trash2 className="w-3.5 h-3.5" /></button>}</div>;
                    })}
                  </div>}
                  <p className="text-[10px] text-slate-400">Học sinh mở bài giảng trực tiếp trong thư viện /learn.</p>
                </section>

                <section className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-sm space-y-4">
                  <div className="flex items-center gap-2 border-b border-slate-100 pb-3"><GraduationCap className="w-5 h-5 text-violet-600" /><h3 className="text-sm font-black text-slate-900 uppercase tracking-wide">Quiz LC được giao ({selectedClass.assignedQuizIds?.length || 0})</h3></div>
                  {isTeacherView && <div className="flex gap-2">
                    <button type="button" onClick={() => openPicker('quiz')} className="min-w-0 flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-left truncate hover:border-blue-400 transition-colors cursor-pointer">
                      {selectedQuizToAssign ? (() => { const q = availableQuizzes.find((x) => x.id === selectedQuizToAssign); return q ? `[${q.subject}] ${q.title}` : selectedQuizToAssign; })() : '-- Bấm để chọn Quiz LC --'}
                    </button>
                    <button type="button" onClick={handleAssignQuiz} disabled={!selectedQuizToAssign} className="px-3 py-2 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold cursor-pointer"><Plus className="w-3.5 h-3.5 inline mr-1" />Giao</button>
                  </div>}
                  {(selectedClass.assignedQuizIds || []).length === 0 ? <p className="py-4 text-center text-xs text-slate-400">Chưa giao Quiz LC nào.</p> : <div className="space-y-2">
                    {(selectedClass.assignedQuizIds || []).map((quizId) => {
                      const quiz = availableQuizzes.find((item) => item.id === quizId);
                      return <div key={quizId} className="flex items-center gap-2 p-3 rounded-xl bg-slate-50 border border-slate-100"><GraduationCap className="w-4 h-4 text-violet-600 shrink-0" /><div className="min-w-0 flex-1"><p className="text-xs font-extrabold text-slate-800 truncate">{quiz?.title || `Quiz ${quizId}`}</p><p className="text-[10px] text-slate-400">{quiz?.subject || 'Quiz LC'} · {quiz?.questions?.length || 0} câu hỏi</p></div><a href={isTeacherView ? `/teacher/quiz/${encodeURIComponent(quizId)}` : '/quiz/'} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-violet-700 hover:underline">{isTeacherView ? 'Mở điều khiển' : 'Vào phòng quiz'}</a>{isTeacherView && <button type="button" onClick={() => handleUnassignQuiz(quizId)} className="p-1 text-slate-400 hover:text-rose-600" title="Thu hồi"><Trash2 className="w-3.5 h-3.5" /></button>}</div>;
                    })}
                  </div>}
                </section>
              </div>

              {/* Assigned Exams Section */}
              <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-blue-600" />
                    <h3 className="text-sm font-black text-slate-900 uppercase tracking-wide">
                      Đề kiểm tra được giao ({selectedClass.assignedExamIds?.length || 0})
                    </h3>
              </div>

                  {isTeacherView && (
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => openPicker('exam')}
                        className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 hover:border-blue-400 transition-colors max-w-xs truncate text-left cursor-pointer"
                      >
                        {selectedExamToAssign ? (() => { const q = quizzes.find((x) => x.id === selectedExamToAssign); return q ? `[${q.grade || 'Toàn khối'}] ${q.title}` : selectedExamToAssign; })() : '-- Bấm để chọn đề --'}
                      </button>
                      <button
                        type="button"
                        onClick={handleAssignExam}
                        disabled={!selectedExamToAssign}
                        className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Giao đề</span>
                      </button>
                </div>
                  )}
            </div>

                {(!selectedClass.assignedExamIds || selectedClass.assignedExamIds.length === 0) ? (
                  <div className="py-6 text-center text-slate-400 text-xs font-medium">
                    Chưa có đề thi nào được giao cho lớp này.
              </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {(selectedClass.assignedExamIds || []).map((examId) => {
                      const quizInfo = quizzes.find((q) => q.id === examId);
                      const title = quizInfo?.title || `Đề kiểm tra #${examId.slice(0, 8)}`;
                      const isViewingRank = selectedExamForRank === examId;

                      return (
                        <div
                          key={examId}
                          className={`p-4 rounded-2xl border transition-all flex flex-col justify-between ${
                            isViewingRank
                              ? 'bg-blue-50/70 border-blue-400 shadow-sm'
                              : 'bg-slate-50 border-slate-200'
                          }`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <h4 className="font-extrabold text-slate-900 text-xs leading-snug">
                                {title}
                              </h4>
                              {isTeacherView && (
                                <button
                                  type="button"
                                  onClick={() => handleUnassignExam(examId)}
                                  className="text-slate-400 hover:text-rose-600 transition-colors p-1"
                                  title="Thu hồi đề"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                        </div>
                            <div className="flex items-center gap-2 mt-2 text-[10px] text-slate-400 font-bold flex-wrap">
                              {quizInfo?.subject && <span>Môn: {quizInfo.subject}</span>}
                              {quizInfo?.duration && <span>• {quizInfo.duration} phút</span>}
                        </div>
                      </div>

                          <div className="flex items-center gap-2 mt-3 pt-2 border-t border-slate-200/60">
                            <a
                              href={`/exam/?id=${examId}&classId=${selectedClass.id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black transition-all flex items-center gap-1 cursor-pointer flex-1 justify-center"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>Vào làm đề</span>
                            </a>
                            <button
                              type="button"
                              onClick={() => setSelectedExamForRank(examId)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                                isViewingRank
                                  ? 'bg-amber-500 text-white shadow-xs'
                                  : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              <Award className="w-3 h-3 text-amber-500 group-hover:text-amber-600" />
                              <span>Bảng xếp hạng</span>
                            </button>
                      </div>
                    </div>
                      );
                    })}
              </div>
                )}
          </div>

              {/* Leaderboard & Analysis Section */}
              {selectedExamForRank && (
                <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-sm space-y-5 animate-in fade-in">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <Award className="w-5 h-5 text-amber-500" />
                      <div>
                        <h3 className="text-sm font-black text-slate-900 uppercase tracking-wide">
                          Giám sát thi & Bảng xếp hạng kết quả
                        </h3>
                        <p className="text-[11px] text-slate-400 font-medium">
                          Mã đề: {selectedExamForRank} • Lớp {selectedClass.name}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {/* Switch Monitor Mode */}
                      <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200">
                        <button
                          type="button"
                          onClick={() => setMonitorMode('realtime')}
                          className={`px-3 py-1 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                            monitorMode === 'realtime'
                              ? 'bg-rose-600 text-white shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <span className="w-2 h-2 rounded-full bg-rose-300 animate-ping inline-block"></span>
                          <span>Đang thi trực tiếp ({liveExamSessions.filter((s) => {
                            const heartbeat = getMonitorTimestamp(s.lastHeartbeatAt || s.updatedAt);
                            return !s.isSubmitted && heartbeat > 0 && monitorNow - heartbeat <= 20000;
                          }).length})</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setMonitorMode('submitted')}
                          className={`px-3 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${
                            monitorMode === 'submitted'
                              ? 'bg-blue-600 text-white shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Đã nộp ({submissions.length})
                        </button>
                      </div>

                      {isTeacherView && (
                        <>
                          <a
                            href={`/teacher/proctoring?examId=${encodeURIComponent(selectedExamForRank)}`}
                            className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-extrabold transition-all inline-flex items-center gap-1.5"
                          >
                            <span>Trung tâm giám sát</span>
                          </a>
                          <button
                            type="button"
                            onClick={handleAnalyzeClassPerformance}
                            disabled={analyzingResults || submissions.length === 0}
                            className="px-3.5 py-1.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-extrabold transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
                          >
                            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                            <span>{analyzingResults ? 'Đang phân tích...' : 'Phân tích AI'}</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* AI Analysis Result Card */}
                  {aiAnalysisResult && (
                    <div className="p-5 bg-gradient-to-br from-indigo-50/70 to-purple-50/70 rounded-2xl border border-indigo-100 space-y-4">
                      <div className="flex items-center gap-2 text-indigo-900 font-black text-xs uppercase tracking-wider">
                        <BarChart3 className="w-4 h-4 text-indigo-600" />
                        <span>Báo cáo phân tích năng lực &amp; Phổ điểm học sinh</span>
                  </div>

                      <p className="text-xs text-indigo-950 font-medium leading-relaxed">
                        {aiAnalysisResult.summary}
                      </p>

                      {/* Score distribution bar */}
                      <div className="space-y-1.5">
                        <span className="text-[11px] font-black text-indigo-900">Phổ điểm bài thi:</span>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                          {Object.entries(aiAnalysisResult.scoreDistribution).map(([label, count]) => (
                            <div key={label} className="p-2.5 bg-white/90 rounded-xl border border-indigo-100 text-center">
                              <span className="text-[10px] font-bold text-slate-500 block">{label}</span>
                              <span className="text-sm font-black text-indigo-600">{count} bài</span>
                        </div>
                          ))}
                    </div>
                  </div>

                      {/* Suspicious Cheat Alerts */}
                      {aiAnalysisResult.suspiciousStudents.length > 0 && (
                        <div className="p-3 bg-rose-50 rounded-xl border border-rose-200 space-y-2">
                          <span className="text-xs font-black text-rose-800 flex items-center gap-1.5">
                            <AlertCircle className="w-4 h-4 text-rose-600" />
                            <span>Học sinh cần chú ý nhật ký thao tác:</span>
                          </span>
                          <div className="space-y-1">
                            {aiAnalysisResult.suspiciousStudents.map((st, sIdx) => (
                              <div key={sIdx} className="text-xs text-rose-900 font-medium flex items-center justify-between">
                                <span>• <strong>{st.ndid}</strong>: {st.reason}</span>
                                <span className="px-2 py-0.5 rounded-lg bg-rose-200 text-rose-900 text-[10px] font-black uppercase">
                                  {st.severity}
                                </span>
                          </div>
                            ))}
                      </div>
                    </div>
                      )}
                </div>
                  )}

                  {/* Live Proctoring vs Submission Table */}
                  {monitorMode === 'realtime' ? (
                    <div className="space-y-4">
                      {liveExamSessions.length === 0 ? (
                        <div className="py-8 text-center text-slate-400 font-medium text-xs bg-slate-50 rounded-2xl border border-slate-200">
                          Chưa có thí sinh nào đang mở làm bài thi này.
                        </div>
                      ) : (
                        <div className="overflow-x-auto rounded-2xl border border-slate-200">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-rose-50/70 border-b border-rose-100 text-rose-900 uppercase font-extrabold text-[10px]">
                              <tr>
                                <th className="px-4 py-3">Trạng thái</th>
                                <th className="px-4 py-3">Thí sinh (NDID)</th>
                                <th className="px-4 py-3">Thời gian còn lại</th>
                                <th className="px-4 py-3">Tiến độ câu</th>
                                <th className="px-4 py-3">Cảnh báo vi phạm gần nhất</th>
                                <th className="px-4 py-3">Tỉ lệ nghi vấn AI</th>
                                <th className="px-4 py-3 text-right">Theo dõi</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 font-medium">
                              {liveExamSessions.map((sess, sIdx) => {
                                const lastHeartbeat = getMonitorTimestamp(sess.lastHeartbeatAt || sess.updatedAt);
                                const isLive = !sess.isSubmitted && lastHeartbeat > 0 && monitorNow - lastHeartbeat <= 20000;
                                const isDisconnected = !sess.isSubmitted && !isLive;
                                const analysis = computeCheatSuspicionAnalysis(
                                  sess.logs || [],
                                  sess.timeSpentSecs || 0,
                                  sess.score10 || 0,
                                  sess.activeQuestions?.length || 20
                                );
                                const hasRecentViolation =
                                  sess.lastViolationSeverity === 'high' ||
                                  (sess.logs &&
                                    sess.logs.length > 0 &&
                                    sess.logs[sess.logs.length - 1].severity === 'high');

                                return (
                                  <tr
                                    key={sess.id || sIdx}
                                    className={`hover:bg-slate-50/70 ${
                                      hasRecentViolation ? 'bg-rose-50/40' : ''
                                    }`}
                                  >
                                    <td className="px-4 py-3">
                                      {sess.isSubmitted ? (
                                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold">
                                          Đã nộp bài
                                        </span>
                                      ) : isDisconnected ? (
                                        <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-bold" title={lastHeartbeat ? `Cập nhật lần cuối ${new Date(lastHeartbeat).toLocaleTimeString('vi-VN')}` : 'Chưa nhận được tín hiệu hoạt động'}>
                                          Mất kết nối
                                        </span>
                                      ) : (
                                        <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-700 text-[10px] font-black flex items-center gap-1 w-fit">
                                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                                          Đang thi
                                        </span>
                                      )}
                                    </td>
                                    <td className="px-4 py-3 font-bold text-slate-900">
                                      {sess.studentNdid}
                                    </td>
                                    <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                                      {isDisconnected ? '—' : `${Math.floor((sess.secondsRemaining || 0) / 60)}p ${(sess.secondsRemaining || 0) % 60}s`}
                                    </td>
                                    <td className="px-4 py-3 text-slate-700">
                                      {Array.isArray(sess.answers)
                                        ? sess.answers.filter((a: any) => a !== null && a !== '' && (Array.isArray(a) ? a.length > 0 : true)).length
                                        : 0}{' '}
                                      / {sess.activeQuestions?.length || 20} câu
                                    </td>
                                    <td className="px-4 py-3">
                                      {sess.lastViolationDetail ? (
                                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-rose-700">
                                          <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-600" />
                                          <span className="line-clamp-1">{sess.lastViolationDetail}</span>
                                        </div>
                                      ) : (
                                        <span className="text-[11px] text-slate-400 font-medium">Bình thường</span>
                                      )}
                                    </td>
                                    <td className="px-4 py-3">
                                      <span
                                        className={`px-2 py-0.5 rounded-lg text-[10px] font-black ${
                                          analysis.suspicionRate >= 50
                                            ? 'bg-rose-100 text-rose-800'
                                            : analysis.suspicionRate >= 20
                                            ? 'bg-amber-100 text-amber-800'
                                            : 'bg-emerald-100 text-emerald-800'
                                        }`}
                                      >
                                        {analysis.suspicionRate}% ({analysis.riskLevel.toUpperCase()})
                                      </span>
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setSelectedTelemetrySub({
                                            id: sess.id,
                                            examId: selectedExamForRank,
                                            examTitle: selectedClass.name,
                                            studentNdid: sess.studentNdid,
                                            score10: sess.score10 || 0,
                                            achievedPoints: 0,
                                            totalPoints: 10,
                                            correctCount: 0,
                                            totalQuestions: sess.activeQuestions?.length || 20,
                                            mode: (sess.runnerMode as any) || 'exam',
                                            samplingMode: (sess.testSamplingMode as any) || 'matrix',
                                            timeSpentSecs: sess.timeSpentSecs || 0,
                                            submittedAt: sess.updatedAt || new Date().toISOString(),
                                            userAnswers: sess.answers || [],
                                            proctoringLogs: sess.logs || [],
                                            examDate: sess.examDate,
                                            startedAtMs: sess.startedAtMs,
                                            startedAtText: sess.startedAtText,
                                            submittedAtText: sess.lastHeartbeatAtText,
                                            clientIp: sess.clientIp,
                                            ipLocation: sess.ipLocation,
                                            ipIsp: sess.ipIsp,
                                            ipTimezone: sess.ipTimezone,
                                            browserTimezone: sess.browserTimezone,
                                            timezoneMismatch: sess.timezoneMismatch,
                                            deviceSummary: sess.deviceSummary,
                                            ipHistory: sess.ipHistory,
                                            attemptNumber: 1,
                                          })
                                        }
                                        className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 font-extrabold text-[11px] rounded-lg border border-rose-200 transition-all cursor-pointer shadow-2xs"
                                      >
                                        Giám sát trực tiếp
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  ) : (
                    /* Submission Table */
                    loadingSubmissions ? (
                      <div className="py-8 text-center text-slate-400 font-bold text-xs">
                        Đang tải bài thi đã nộp...
                      </div>
                    ) : submissions.length === 0 ? (
                      <div className="py-8 text-center text-slate-400 font-medium text-xs">
                        Chưa có học sinh nào nộp bài cho đề thi này.
                      </div>
                    ) : (
                      <div className="overflow-x-auto rounded-2xl border border-slate-200">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase font-extrabold text-[10px]">
                            <tr>
                              <th className="px-4 py-3">Hạng</th>
                              <th className="px-4 py-3">Học sinh (NDID)</th>
                              <th className="px-4 py-3">Điểm số</th>
                              <th className="px-4 py-3">Số câu đúng</th>
                              <th className="px-4 py-3">Thời gian</th>
                              <th className="px-4 py-3">Tỉ lệ gian lận AI</th>
                              <th className="px-4 py-3 text-right">Chi tiết thao tác</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 font-medium">
                            {submissions.map((sub, idx) => {
                              const rank = idx + 1;
                              const badge =
                                rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `${rank}`;
                              const analysis = computeCheatSuspicionAnalysis(
                                sub.proctoringLogs,
                                sub.timeSpentSecs,
                                sub.score10,
                                sub.totalQuestions
                              );

                              return (
                                <tr key={sub.id || idx} className="hover:bg-slate-50/70">
                                  <td className="px-4 py-3 font-black text-slate-700">{badge}</td>
                                  <td className="px-4 py-3 font-bold text-slate-900">
                                    {sub.studentNdid}
                                  </td>
                                  <td className="px-4 py-3 font-black text-blue-600 text-sm">
                                    {sub.score10} / 10
                                  </td>
                                  <td className="px-4 py-3 text-slate-700">
                                    {sub.correctCount} / {sub.totalQuestions}
                                  </td>
                                  <td className="px-4 py-3 text-slate-500 font-mono text-[11px]">
                                    {Math.floor(sub.timeSpentSecs / 60)}p {sub.timeSpentSecs % 60}s
                                  </td>
                                  <td className="px-4 py-3">
                                    <span
                                      className={`px-2 py-0.5 rounded-lg text-[10px] font-black ${
                                        analysis.suspicionRate >= 50
                                          ? 'bg-rose-100 text-rose-800'
                                          : analysis.suspicionRate >= 20
                                          ? 'bg-amber-100 text-amber-800'
                                          : 'bg-emerald-100 text-emerald-800'
                                      }`}
                                    >
                                      {analysis.suspicionRate}% (
                                      {analysis.riskLevel === 'critical'
                                        ? 'Rất cao'
                                        : analysis.riskLevel === 'high'
                                        ? 'Cao'
                                        : analysis.riskLevel === 'medium'
                                        ? 'TB'
                                        : 'Thấp'}
                                      )
                                    </span>
                                  </td>
                                  <td className="px-4 py-3 text-right">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedTelemetrySub(sub)}
                                      className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-extrabold text-[11px] rounded-lg border border-indigo-200 transition-all cursor-pointer"
                                    >
                                      Phân tích AI &amp; Nhật ký
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )
                  )}
            </div>
              )}

              {/* Student Roster Section */}
              <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <Users className="w-5 h-5 text-blue-600" />
                    <h3 className="text-sm font-black text-slate-900 uppercase tracking-wide">
                      Danh sách học sinh trong lớp ({selectedClass.studentNdids?.length || 0})
                    </h3>
              </div>

                  {isTeacherView && (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="Nhập NDID học sinh..."
                        value={newStudentNdid}
                        onChange={(e) => setNewStudentNdid(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleAddStudent();
                        }}
                        className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 w-44"
                      />
                      <button
                        type="button"
                        onClick={handleAddStudent}
                        disabled={validatingStudent || !newStudentNdid.trim()}
                        className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>{validatingStudent ? 'Đang kiểm tra...' : 'Thêm'}</span>
                      </button>
                </div>
                  )}
            </div>

                {(!selectedClass.studentNdids || selectedClass.studentNdids.length === 0) ? (
                  <div className="py-6 text-center text-slate-400 text-xs font-medium">
                    Chưa có học sinh nào trong lớp.
              </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                    {(selectedClass.studentNdids || []).map((ndid) => (
                      <div
                        key={ndid}
                        className="p-3 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-between text-xs font-bold text-slate-800"
                      >
                        <span className="truncate">{ndid}</span>
                        {isTeacherView && (
                          <button
                            type="button"
                            onClick={() => handleRemoveStudent(ndid)}
                            className="text-slate-400 hover:text-rose-600 transition-colors p-1"
                            title="Xóa khỏi lớp"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                  </div>
                    ))}
              </div>
                )}
          </div>
            </>
          )}
    </div>
      )}

      {/* Class Create/Edit Modal */}
      {showClassModal && (
        <div className="fixed inset-0 z-[100010] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in zoom-in-95">
            <h3 className="text-base font-black text-slate-900">
              {editingClassId ? 'Chỉnh sửa thông tin lớp' : 'Tạo lớp học mới'}
            </h3>

            <form onSubmit={handleSaveClass} className="space-y-3">
              {!editingClassId && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-700">Mã lớp / ID lớp (tùy chỉnh):</label>
                    <span className="text-[10px] text-slate-400 font-semibold">Tùy chọn</span>
              </div>
                  <input
                    type="text"
                    placeholder="Ví dụ: 12A1-2026 (để trống sẽ tự sinh mã)"
                    value={customClassId}
                    onChange={(e) => {
                      setCustomClassId(normalizeClassCode(e.target.value));
                      if (codeSuggestions.length > 0) setCodeSuggestions([]);
                    }}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-800 uppercase focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  {codeSuggestions.length > 0 && (
                    <div className="mt-2 p-2.5 bg-amber-50 border border-amber-200 rounded-xl space-y-1.5">
                      <p className="text-[11px] font-bold text-amber-800">Mã lớp đã tồn tại. Chọn nhanh mã khả dụng:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {codeSuggestions.map((sug) => (
                          <button
                            key={sug}
                            type="button"
                            onClick={() => {
                              setCustomClassId(sug);
                              setCodeSuggestions([]);
                            }}
                            className="px-2.5 py-1 bg-white hover:bg-amber-100 border border-amber-300 rounded-lg text-[11px] font-mono font-black text-amber-900 cursor-pointer transition-all"
                          >
                            {sug}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <p className="text-[10px] text-slate-400 mt-1">
                    ID này sẽ dùng trực tiếp trên URL: <code className="text-blue-600 font-bold">/teacher/class/?id=&lt;ID&gt;</code>
                  </p>
            </div>
              )}

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Tên lớp học *:</label>
                <input
                  type="text"
                  required
                  placeholder="Ví dụ: 12A1 Chuyên Toán..."
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
          </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Khối lớp:</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {['Lớp 6', 'Lớp 7', 'Lớp 8', 'Lớp 9', 'Lớp 10', 'Lớp 11', 'Lớp 12', 'Khác'].map((grade) => (
                    <button
                      key={grade}
                      type="button"
                      onClick={() => setClassGrade(grade)}
                      className={`px-2 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                        classGrade === grade
                          ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-blue-400'
                      }`}
                    >
                      {grade === 'Khác' ? 'Khối khác' : grade}
                    </button>
                  ))}
                </div>
          </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Quyền riêng tư:</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setClassVisibility('public')}
                    className={`p-2.5 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      classVisibility === 'public'
                        ? 'bg-blue-50 border-blue-600 text-blue-700 shadow-xs'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>Công khai</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setClassVisibility('private')}
                    className={`p-2.5 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      classVisibility === 'private'
                        ? 'bg-rose-50 border-rose-600 text-rose-700 shadow-xs'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Riêng tư</span>
                  </button>
            </div>
                <p className="text-[10px] text-slate-400 mt-1 font-medium">
                  {classVisibility === 'public'
                    ? 'Lớp công khai: Học sinh có thể tìm kiếm và tự bấm tham gia.'
                    : 'Lớp riêng tư: Chỉ học sinh được giáo viên thêm hoặc có mã lớp mới được vào.'}
                </p>
          </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Mô tả / Ghi chú:</label>
                <textarea
                  rows={3}
                  placeholder="Mô tả thông tin lớp học, môn học..."
                  value={classDesc}
                  onChange={(e) => setClassDesc(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
          </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowClassModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-extrabold transition-all cursor-pointer shadow-xs"
                >
                  {editingClassId ? 'Cập nhật' : 'Tạo lớp'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Student Work & Proctoring Telemetry Modal */}
      {selectedTelemetrySub && (
        <StudentTelemetryModal
          isOpen={Boolean(selectedTelemetrySub)}
          onClose={() => setSelectedTelemetrySub(null)}
          submission={selectedTelemetrySub}
          totalQuestions={selectedTelemetrySub.totalQuestions}
          questions={
            quizzes.find((q) => q.id.toUpperCase() === selectedTelemetrySub.examId?.toUpperCase())
              ?.questions ||
            quizzes.find((q) => q.id.toUpperCase() === selectedTelemetrySub.examId?.toUpperCase())
              ?.quizData?.questions ||
            []
          }
        />
      )}

      {/* Safe Delete Class Confirmation Modal */}
      {classToDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5 text-rose-600">
                <Trash2 className="w-5 h-5" />
                <h3 className="text-base font-black text-slate-900">Xác nhận xóa lớp học</h3>
              </div>
              <button
                type="button"
                onClick={() => setClassToDelete(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-xl cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl space-y-1 text-xs text-rose-900">
              <p><strong>Tên lớp:</strong> {classToDelete.name}</p>
              <p><strong>Mã lớp:</strong> <span className="font-mono">{classToDelete.joinCode || classToDelete.id}</span></p>
              <p><strong>Học sinh đang tham gia:</strong> {classToDelete.studentNdids?.length || 0} học sinh</p>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Hành động này sẽ xóa vĩnh viễn lớp học khỏi hệ thống và không thể hoàn tác. Bạn có chắc chắn muốn tiếp tục?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setClassToDelete(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={deletingClass}
                onClick={handleConfirmDeleteClass}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-xl text-xs font-black cursor-pointer"
              >
                {deletingClass ? 'Đang xóa...' : 'Xác nhận xóa lớp'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QR Code Modal */}
      {qrModalClass && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full border border-slate-200 shadow-xl space-y-4 text-center">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">Mã QR vào lớp</h3>
              <button
                type="button"
                onClick={() => setQrModalClass(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-xl cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs font-bold text-slate-600">{qrModalClass.name}</p>
            {qrDataUrl ? (
              <img src={qrDataUrl} alt="QR Code lớp học" className="w-48 h-48 mx-auto rounded-2xl border border-slate-200 p-2 bg-white" />
            ) : (
              <div className="w-48 h-48 mx-auto rounded-2xl bg-slate-100 flex items-center justify-center text-xs text-slate-400">
                Đang tạo mã QR...
              </div>
            )}
            <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs font-mono font-black text-blue-700">
              Mã lớp: {qrModalClass.joinCode || qrModalClass.id}
            </div>
            <button
              type="button"
              onClick={() => {
                const url = `https://lcedu-vn.web.app/class/${encodeURIComponent(qrModalClass.joinCode || qrModalClass.id)}`;
                navigator.clipboard?.writeText(url).then(() => onToast('Đã sao chép liên kết lớp học!'));
              }}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black cursor-pointer"
            >
              Sao chép liên kết lớp
            </button>
          </div>
        </div>
      )}

      {/* Searchable Picker Modal (Lessons / Quizzes / Exams) */}
      {pickerModal.type && selectedClass && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4" onClick={closePicker}>
          <div className="bg-white rounded-3xl p-5 max-w-lg w-full border border-slate-200 shadow-xl space-y-4 max-h-[80vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">
                {pickerModal.type === 'lesson'
                  ? 'Chọn bài học để giao'
                  : pickerModal.type === 'quiz'
                    ? 'Chọn Quiz LC để giao'
                    : 'Chọn đề kiểm tra để giao'}
              </h3>
              <button
                type="button"
                onClick={closePicker}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-xl cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                autoFocus
                placeholder="Tìm theo tên, môn học hoặc khối..."
                value={pickerModal.search}
                onChange={(e) => setPickerModal((prev) => ({ ...prev, search: e.target.value }))}
                className="w-full bg-transparent text-xs font-bold text-slate-800 focus:outline-none"
              />
            </div>
            <div className="overflow-y-auto space-y-1.5 pr-1 flex-1 min-h-[180px]">
              {(() => {
                const q = pickerModal.search.trim().toLowerCase();
                if (pickerModal.type === 'lesson') {
                  const items = availableLessons
                    .filter((l) => !(selectedClass.assignedLessonIds || []).includes(l.id))
                    .filter((l) => !q || `${l.subject} ${l.title}`.toLowerCase().includes(q));
                  if (items.length === 0) return <p className="text-center text-xs text-slate-400 py-8">Không tìm thấy bài học phù hợp.</p>;
                  return items.map((lesson) => (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => {
                        setSelectedLessonToAssign(lesson.id);
                        closePicker();
                      }}
                      className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                        selectedLessonToAssign === lesson.id
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                          : 'bg-slate-50 border-slate-200 hover:border-blue-400 text-slate-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold truncate">{lesson.title}</p>
                        <p className="text-[10px] text-slate-500 font-bold">{lesson.subject || 'Tài liệu học tập'}</p>
                      </div>
                      {selectedLessonToAssign === lesson.id && <Check className="w-4 h-4 text-emerald-600 shrink-0" />}
                    </button>
                  ));
                }
                if (pickerModal.type === 'quiz') {
                  const items = availableQuizzes
                    .filter((qz) => !(selectedClass.assignedQuizIds || []).includes(qz.id))
                    .filter((qz) => !q || `${qz.subject} ${qz.title}`.toLowerCase().includes(q));
                  if (items.length === 0) return <p className="text-center text-xs text-slate-400 py-8">Không tìm thấy Quiz LC phù hợp.</p>;
                  return items.map((quiz) => (
                    <button
                      key={quiz.id}
                      type="button"
                      onClick={() => {
                        setSelectedQuizToAssign(quiz.id);
                        closePicker();
                      }}
                      className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                        selectedQuizToAssign === quiz.id
                          ? 'bg-violet-50 border-violet-500 text-violet-900'
                          : 'bg-slate-50 border-slate-200 hover:border-blue-400 text-slate-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold truncate">{quiz.title}</p>
                        <p className="text-[10px] text-slate-500 font-bold">{quiz.subject || 'Quiz LC'} · {quiz.questions?.length || 0} câu</p>
                      </div>
                      {selectedQuizToAssign === quiz.id && <Check className="w-4 h-4 text-violet-600 shrink-0" />}
                    </button>
                  ));
                }
                const items = quizzes
                  .filter((ex) => !(selectedClass.assignedExamIds || []).includes(ex.id))
                  .filter((ex) => !q || `${ex.grade || ''} ${ex.title}`.toLowerCase().includes(q));
                if (items.length === 0) return <p className="text-center text-xs text-slate-400 py-8">Không tìm thấy đề kiểm tra phù hợp.</p>;
                return items.map((exam) => (
                  <button
                    key={exam.id}
                    type="button"
                    onClick={() => {
                      setSelectedExamToAssign(exam.id);
                      closePicker();
                    }}
                    className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                      selectedExamToAssign === exam.id
                        ? 'bg-blue-50 border-blue-500 text-blue-900'
                        : 'bg-slate-50 border-slate-200 hover:border-blue-400 text-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold truncate">{exam.title}{exam.isHidden ? ' (Đã ẩn)' : ''}</p>
                      <p className="text-[10px] text-slate-500 font-bold">{exam.grade || 'Toàn khối'}</p>
                    </div>
                    {selectedExamToAssign === exam.id && <Check className="w-4 h-4 text-blue-600 shrink-0" />}
                  </button>
                ));
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
