import React, { useState, useEffect } from 'react';
import {
  UserCheck,
  Fingerprint,
  User,
  Globe,
  Mail,
  Calendar,
  Save,
  Key,
  Download,
  Wifi,
  Check,
  Link2,
  Unlink,
  Loader2,
  Eye,
  EyeOff,
  School,
  GraduationCap,
  BookOpen,
  ShieldCheck,
  Lock,
  X,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';
import { UserProfile } from '../types';
import { parseCountryInfo, COUNTRY_OPTIONS } from '../utils/countryHelper';
import { downloadSettingsCardImage } from '../utils/canvasRenderer';
import { getUserAvatarUrl } from '../../utils/avatarHelper';

interface LcidTabProps {
  user: UserProfile;
  onUserUpdate: (updated: Partial<UserProfile>) => void;
  onOpenPasswordModal: () => void;
  showToast: (msg: string, type: 'success' | 'error' | 'info') => void;
}

// Format issued date (account creation date) to DD/MM/YYYY
function formatIssuedDate(createdAt: any, authCreationTime?: string): string {
  try {
    let date: Date | null = null;
    if (createdAt) {
      if (typeof createdAt.toDate === 'function') {
        date = createdAt.toDate();
      } else if (typeof createdAt === 'number') {
        date = new Date(createdAt);
      } else if (createdAt.seconds) {
        date = new Date(createdAt.seconds * 1000);
      } else if (typeof createdAt === 'string' && !isNaN(Date.parse(createdAt))) {
        date = new Date(createdAt);
      }
    }
    if (!date && authCreationTime) {
      date = new Date(authCreationTime);
    }
    if (!date || isNaN(date.getTime())) {
      date = new Date();
    }
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  } catch {
    return '01/01/2026';
  }
}

// Compute Role title, Verified status, Workplace label & value
function getRoleAndWorkplaceInfo(user: UserProfile, currentSchool: string, currentGrade: string) {
  const role = (user.role || '').toLowerCase();
  const adminLevel = (user.adminLevel || '').toLowerCase();
  const eduRole = (user.eduRole || '').toLowerCase();
  const isVerifiedTeacher = Boolean(
    user.isVerifiedTeacher || user.verifiedTeacher || user.teacherTier === 'verified'
  );

  let roleTitle = 'Học sinh';
  let isTeacherVerified = false;
  let workplaceLabel = 'Nơi học tập';
  const schoolVal = currentSchool.trim() || user.school?.trim() || 'Chưa cập nhật';
  let workplaceValue = schoolVal;

  if (role === 'owner' || adminLevel === 'owner') {
    roleTitle = 'Chủ sở hữu (Owner)';
    workplaceLabel = 'Nơi công tác';
    workplaceValue = currentSchool.trim() || user.school?.trim() || 'LC Edu Foundation';
  } else if (role === 'admin' || adminLevel === 'admin') {
    roleTitle = 'Quản trị viên (Admin)';
    workplaceLabel = 'Nơi công tác';
    workplaceValue = currentSchool.trim() || user.school?.trim() || 'LC Edu';
  } else if (eduRole === 'teacher' || eduRole === 'lecturer' || role === 'teacher') {
    roleTitle = 'Giáo viên';
    isTeacherVerified = isVerifiedTeacher;
    workplaceLabel = 'Nơi công tác';
    workplaceValue = schoolVal;
  } else if (eduRole === 'college_student') {
    roleTitle = 'Sinh viên';
    workplaceLabel = 'Nơi học tập';
    workplaceValue = schoolVal;
  } else {
    // Default student
    roleTitle = 'Học sinh';
    workplaceLabel = 'Nơi học tập';
    const gradeVal = currentGrade.trim() || user.grade?.trim();
    if (gradeVal) {
      workplaceValue = `${schoolVal} (Lớp ${gradeVal})`;
    } else {
      workplaceValue = schoolVal;
    }
  }

  return {
    roleTitle,
    isVerifiedTeacher: isTeacherVerified,
    workplaceLabel,
    workplaceValue,
  };
}

export default function LcidTab({
  user,
  onUserUpdate,
  onOpenPasswordModal,
  showToast,
}: LcidTabProps) {
  // Local form state - Personal Profile
  const [ndid, setNdid] = useState(user.lcid || user.ndid || '');
  const [fullname, setFullname] = useState(user.fullname || user.displayName || '');
  const [gender, setGender] = useState(user.gender || 'Nam');
  const [nationality, setNationality] = useState(user.nationality || 'Việt Nam 🇻🇳');
  const [recoveryEmail, setRecoveryEmail] = useState(
    user.recoveryEmail || user.email || ''
  );
  const [dob, setDob] = useState(user.dob || '');

  // Local form state - LC Edu (Học tập & Khảo thí)
  const [eduRole, setEduRole] = useState(user.eduRole || 'student');
  const [school, setSchool] = useState(user.school || '');
  const [grade, setGrade] = useState(user.grade || '');
  const [subject, setSubject] = useState(user.subject || '');
  const [selectedGrades, setSelectedGrades] = useState<string[]>(user.teachingGrades || []);
  const [teacherVerificationRequested, setTeacherVerificationRequested] = useState(
    Boolean(user.teacherVerificationRequested)
  );

  // Status flags
  const [isSaving, setIsSaving] = useState(false);
  const [isGoogleLinking, setIsGoogleLinking] = useState(false);

  // Gemini API Key state
  const [geminiKey, setGeminiKey] = useState(user.customGeminiKey || localStorage.getItem('custom_gemini_key') || '');
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [isSavingKey, setIsSavingKey] = useState(false);

  // Password verification & reveal modal state
  const [unlockedPassword, setUnlockedPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [showVerifyModal, setShowVerifyModal] = useState<boolean>(false);
  const [verifyPasswordInput, setVerifyPasswordInput] = useState<string>('');
  const [verifyPasswordError, setVerifyPasswordError] = useState<string>('');
  const [isVerifyingPassword, setIsVerifyingPassword] = useState<boolean>(false);
  const [pendingAction, setPendingAction] = useState<'view' | 'download' | null>(null);

  // Sync state if user prop changes
  useEffect(() => {
    setNdid(user.lcid || user.ndid || '');
    setFullname(user.fullname || user.displayName || '');
    setGender(user.gender || 'Nam');
    setNationality(user.nationality || 'Việt Nam 🇻🇳');
    setRecoveryEmail(user.recoveryEmail || user.email || '');
    setDob(user.dob || '');
    setEduRole(user.eduRole || 'student');
    setSchool(user.school || '');
    setGrade(user.grade || '');
    setSubject(user.subject || '');
    setSelectedGrades(user.teachingGrades || []);
    setTeacherVerificationRequested(Boolean(user.teacherVerificationRequested));
  }, [user]);

  // Derived Google Linking status (detect accurately via user state + Firebase Auth providerData)
  const auth = (window as any).firebaseAuth;
  const currentFbUser = auth?.currentUser;
  const fbGoogleProvider = (currentFbUser?.providerData || []).find(
    (p: any) => p?.providerId === 'google.com'
  );
  const isGoogleLinked = Boolean(
    user.googleEmail ||
      user.googleSubjectId ||
      fbGoogleProvider ||
      (user.email && user.email.toLowerCase().endsWith('@gmail.com'))
  );
  const googleDisplayEmail =
    user.googleEmail ||
    fbGoogleProvider?.email ||
    (user.email && user.email.toLowerCase().endsWith('@gmail.com') ? user.email : 'Đã kết nối');

  // Derived live preview data for Citizen Card
  const countryInfo = parseCountryInfo(nationality);
  const formattedDob = dob
    ? dob.includes('-')
      ? dob.split('-').reverse().join('/')
      : dob
    : '—';
  const cardEmail = recoveryEmail || user.email || 'email@example.com';
  const avatarUrl = getUserAvatarUrl(user.photoURL, fullname || user.displayName || user.lcid || user.ndid);
  const codeId = user.codeId || user.uid || '00000000';
  const issuedDate = formatIssuedDate(user.createdAt, currentFbUser?.metadata?.creationTime);

  const { roleTitle, isVerifiedTeacher, workplaceLabel, workplaceValue } =
    getRoleAndWorkplaceInfo(user, school, grade);

  // Validation function for full name
  const validateFullName = (name: string) => {
    if (!name || name.trim().length < 2) {
      return { valid: false, reason: 'Họ và tên quá ngắn.' };
    }
    const clean = name.trim().toLowerCase();
    const badWords = [
      'admin',
      'fuck',
      'shit',
      'bitch',
      'cặc',
      'lồn',
      'địt',
      'buồi',
      'chó',
      'đĩ',
      'dâm',
      'ngu',
      'hacker',
    ];
    for (const bw of badWords) {
      if (clean.includes(bw)) {
        return {
          valid: false,
          reason: `Tên chứa từ ngữ không phù hợp ("${bw}"). Vui lòng đặt họ tên nghiêm túc.`,
        };
      }
    }
    return { valid: true };
  };

  // ── Password verification trigger ──
  const requestPasswordUnlock = (action: 'view' | 'download') => {
    const fbAuth = (window as any).firebaseAuth;
    const currentUser = fbAuth?.currentUser;
    const hasPassword = Boolean(currentUser?.providerData?.some((p: any) => p.providerId === 'password'));
    if (!hasPassword) {
      showToast('Tài khoản của bạn đăng nhập qua Google. Vui lòng thiết lập mật khẩu đăng nhập trực tiếp trước khi xem hoặc tải thẻ.', 'info');
      onOpenPasswordModal();
      return;
    }
    if (unlockedPassword) {
      if (action === 'view') {
        setShowPassword(!showPassword);
      } else if (action === 'download') {
        executeDownload(unlockedPassword);
      }
      return;
    }
    setPendingAction(action);
    setVerifyPasswordInput('');
    setVerifyPasswordError('');
    setShowVerifyModal(true);
  };

  const handleVerifyPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const entered = verifyPasswordInput.trim();
    if (!entered) {
      setVerifyPasswordError('Vui lòng nhập mật khẩu tài khoản.');
      return;
    }

    setIsVerifyingPassword(true);
    setVerifyPasswordError('');
    try {
      const fbAuth = (window as any).firebaseAuth;
      const currentUser = fbAuth?.currentUser;
      if (!currentUser || !currentUser.email) {
        throw new Error('Không tìm thấy phiên đăng nhập Firebase Auth.');
      }

      let verified = false;

      // 1. Try server API loginUser validation
      try {
        const res = await fetch('/api/auth?action=loginUser', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            identifier: user.codeId || user.lcid || currentUser.email,
            password: entered,
          }),
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data && data.success) {
          verified = true;
        }
      } catch (_) {}

      // 2. Fallback to Firebase Auth reauthenticate
      if (!verified) {
        const { EmailAuthProvider, reauthenticateWithCredential } = await import(
          'https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js'
        );
        const credential = EmailAuthProvider.credential(currentUser.email, entered);
        await reauthenticateWithCredential(currentUser, credential);
        verified = true;
      }

      // Successfully verified!
      setUnlockedPassword(entered);
      setShowVerifyModal(false);
      setVerifyPasswordInput('');

      if (pendingAction === 'view') {
        setShowPassword(true);
        showToast('Xác thực thành công! Mật khẩu hiển thị trên thẻ.', 'success');
      } else if (pendingAction === 'download') {
        showToast('Xác thực thành công! Đang tải thẻ công dân về máy...', 'info');
        executeDownload(entered);
      }
    } catch (err: any) {
      console.error('Password verify error:', err);
      if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        setVerifyPasswordError('Mật khẩu không chính xác. Vui lòng kiểm tra lại.');
      } else {
        setVerifyPasswordError(err?.message || 'Xác thực mật khẩu không thành công.');
      }
    } finally {
      setIsVerifyingPassword(false);
    }
  };

  // ── Execute Citizen Card Download ──
  const executeDownload = (passToRender: string) => {
    downloadSettingsCardImage({
      fullname: fullname || 'THÀNH VIÊN LC EDU',
      codeId,
      ndid: user.lcid || user.ndid || ndid,
      dob: formattedDob,
      gender,
      nationality,
      email: cardEmail,
      roleTitle,
      isVerifiedTeacher,
      workplaceLabel,
      workplaceValue,
      issuedDate,
      password: passToRender,
      avatarUrl,
    });
    showToast('Đang tạo và tải Thẻ định danh điện tử LCID...', 'info');
  };

  // ── Save Profile & LC Edu & LCID changes ──
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user.uid) return;

    const trimmedNdid = ndid.trim();
    const trimmedName = fullname.trim();
    const currentLcid = (user.lcid || user.ndid || '').trim();

    const nameCheck = validateFullName(trimmedName);
    if (!nameCheck.valid) {
      showToast(nameCheck.reason || 'Họ và tên không hợp lệ.', 'error');
      return;
    }

    let lcidChanged = false;
    if (trimmedNdid && trimmedNdid !== currentLcid && trimmedNdid !== '...') {
      if (trimmedNdid.length < 3 || trimmedNdid.length > 30) {
        showToast('LCID phải có độ dài từ 3 đến 30 ký tự.', 'error');
        return;
      }
      if (!/^[a-zA-Z0-9_.]+$/.test(trimmedNdid)) {
        showToast(
          'LCID chỉ được chứa chữ cái, chữ số (0-9), dấu gạch dưới (_) và dấu chấm (.).',
          'error'
        );
        return;
      }
      if (trimmedNdid.toLowerCase().includes('admin')) {
        showToast('LCID không được phép chứa từ "admin".', 'error');
        return;
      }
      lcidChanged = true;
    }

    try {
      setIsSaving(true);
      const db = (window as any).firebaseFirestore;
      const fbAuth = (window as any).firebaseAuth;

      if (!db) {
        throw new Error('Dịch vụ cơ sở dữ liệu chưa sẵn sàng.');
      }

      const {
        doc,
        getDoc,
        setDoc,
        updateDoc,
        collection,
        query,
        where,
        getDocs,
        writeBatch,
        serverTimestamp,
      } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js');

      // 1. If LCID changed, check collision in 'lcids' collection
      if (lcidChanged) {
        const lcidRef = doc(db, 'lcids', trimmedNdid.toLowerCase());
        const lcidSnap = await getDoc(lcidRef);
        if (lcidSnap.exists()) {
          const lcidData = lcidSnap.data();
          if (lcidData.uid && lcidData.uid !== user.uid) {
            showToast(`LCID "${trimmedNdid}" đã có người sử dụng. Vui lòng chọn LCID khác.`, 'error');
            setIsSaving(false);
            return;
          }
        }
      }

      // 2. Prepare payload
      const updatedPayload: Record<string, any> = {
        fullname: trimmedName,
        displayName: trimmedName,
        gender,
        nationality,
        recoveryEmail: recoveryEmail.trim(),
        dob,
        eduRole,
        school: school.trim(),
        grade: eduRole === 'student' ? grade.trim() : '',
        subject: eduRole === 'teacher' || eduRole === 'lecturer' ? subject.trim() : '',
        teachingGrades: eduRole === 'teacher' || eduRole === 'lecturer' ? selectedGrades : [],
        updatedAt: serverTimestamp ? serverTimestamp() : new Date().toISOString(),
      };

      if (teacherVerificationRequested) {
        updatedPayload.teacherVerificationRequested = true;
        if (!user.teacherVerificationRequestedAt) {
          updatedPayload.teacherVerificationRequestedAt = new Date().toISOString();
        }
      }

      if (lcidChanged) {
        updatedPayload.lcid = trimmedNdid;
        updatedPayload.ndid = trimmedNdid;
      }

      // 3. Quy chuẩn cốt lõi: Dữ liệu bắt buộc lưu theo CodeID (users/{codeId})
      const primaryDocId = user.codeId || user.uid;
      await setDoc(doc(db, 'users', primaryDocId), updatedPayload, { merge: true });

      // 4. Update LCIDs collection & synchronize Quizzes if LCID changed
      if (lcidChanged) {
        await setDoc(
          doc(db, 'lcids', trimmedNdid.toLowerCase()),
          {
            uid: user.uid,
            codeId: user.codeId || '',
            lcid: trimmedNdid,
            email: user.email || '',
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );

        // Synchronize Quizzes: creatorNdid and collaborators tags
        if (currentLcid) {
          try {
            const quizzesRef = collection(db, 'quizzes');
            const qCreator = query(quizzesRef, where('creatorNdid', '==', currentLcid));
            const snapCreator = await getDocs(qCreator);

            const qCollab = query(quizzesRef, where('collaborators', 'array-contains', currentLcid));
            const snapCollab = await getDocs(qCollab);

            const batch = writeBatch(db);
            let opCount = 0;
            const touchedDocIds = new Set<string>();

            snapCreator.docs.forEach((d) => {
              touchedDocIds.add(d.id);
              const qData = d.data();
              const existingCollaborators: string[] = Array.isArray(qData.collaborators)
                ? qData.collaborators
                : [];
              const updatedCollabs = existingCollaborators.map((c) =>
                c.toLowerCase() === currentLcid.toLowerCase() ? trimmedNdid : c
              );

              const updates: Record<string, any> = {
                creatorNdid: trimmedNdid,
                'quizData.creatorNdid': trimmedNdid,
              };
              if (existingCollaborators.some((c) => c.toLowerCase() === currentLcid.toLowerCase())) {
                updates.collaborators = updatedCollabs;
                updates['quizData.collaborators'] = updatedCollabs;
              }
              batch.update(d.ref, updates);
              opCount++;
            });

            snapCollab.docs.forEach((d) => {
              if (touchedDocIds.has(d.id)) return;
              const qData = d.data();
              const existingCollaborators: string[] = Array.isArray(qData.collaborators)
                ? qData.collaborators
                : [];
              const updatedCollabs = existingCollaborators.map((c) =>
                c.toLowerCase() === currentLcid.toLowerCase() ? trimmedNdid : c
              );

              batch.update(d.ref, {
                collaborators: updatedCollabs,
                'quizData.collaborators': updatedCollabs,
              });
              opCount++;
            });

            if (opCount > 0) {
              await batch.commit();
            }
          } catch (syncErr) {
            console.warn('Failed to sync quizzes collaborator LCID:', syncErr);
          }
        }
      }

      // 5. Update Firebase Auth display name if changed
      if (fbAuth?.currentUser && trimmedName) {
        const { updateProfile } = await import(
          'https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js'
        );
        try {
          await updateProfile(fbAuth.currentUser, { displayName: trimmedName });
        } catch (_) {}
      }

      // 6. Update local state & NDAccounts
      const fullUpdated = { ...user, ...updatedPayload };
      onUserUpdate(fullUpdated);

      try {
        localStorage.setItem('nd_user', JSON.stringify(fullUpdated));
        localStorage.setItem('lc_user', JSON.stringify(fullUpdated));
      } catch (_) {}

      if ((window as any).NDAccounts) {
        (window as any).NDAccounts.saveAccount(fullUpdated, false);
      }

      window.dispatchEvent(
        new CustomEvent('nd-auth-state-changed', { detail: { profile: fullUpdated } })
      );

      const msg = lcidChanged
        ? 'Lưu thông tin và cập nhật LCID thành công!'
        : 'Lưu thông tin thành công!';
      showToast(msg, 'success');
    } catch (err: any) {
      showToast('Lỗi lưu thông tin: ' + (err?.message || err), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // ── Link Google Account ──
  const handleLinkGoogle = async () => {
    try {
      setIsGoogleLinking(true);
      showToast('Đang mở cửa sổ kết nối Google...', 'info');

      const fbAuth = (window as any).firebaseAuth;
      if (!fbAuth || !fbAuth.currentUser) {
        throw new Error('Dịch vụ xác thực chưa sẵn sàng.');
      }

      const { GoogleAuthProvider, linkWithPopup } = await import(
        'https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js'
      );

      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const result = await linkWithPopup(fbAuth.currentUser, provider);

      const googleProvider = (result.user.providerData || []).find(
        (p: any) => p.providerId === 'google.com'
      );
      const googleSubjectId = googleProvider?.uid || null;
      const googleEmail = googleProvider?.email || result.user.email || null;

      // Save to Firestore users/{codeId} collection
      const db = (window as any).firebaseFirestore;
      const targetDocId = user.codeId || user.uid;
      if (db && targetDocId) {
        const { doc, updateDoc } = await import(
          'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js'
        );
        await updateDoc(doc(db, 'users', targetDocId), {
          googleEmail,
          googleSubjectId,
        });
      }

      const updated = { ...user, googleEmail, googleSubjectId };
      onUserUpdate(updated);

      if ((window as any).NDAccounts) {
        (window as any).NDAccounts.saveAccount(updated, false);
      }

      showToast('Liên kết tài khoản Google thành công!', 'success');
    } catch (err: any) {
      console.error('Link Google error:', err);
      if (err.code === 'auth/credential-already-in-use') {
        showToast('Tài khoản Google này đã liên kết với một tài khoản LCID khác.', 'error');
      } else if (err.code === 'auth/popup-closed-by-user') {
        showToast('Bạn đã đóng cửa sổ liên kết Google trước khi hoàn tất.', 'info');
      } else {
        showToast('Lỗi liên kết Google: ' + (err?.message || err), 'error');
      }
    } finally {
      setIsGoogleLinking(false);
    }
  };

  // ── Unlink Google Account ──
  const handleUnlinkGoogle = async () => {
    if (!window.confirm('Bạn có chắc chắn muốn hủy liên kết tài khoản Google khỏi tài khoản LCID này?'))
      return;

    try {
      setIsGoogleLinking(true);
      showToast('Đang xử lý hủy liên kết...', 'info');

      const fbAuth = (window as any).firebaseAuth;
      if (fbAuth?.currentUser) {
        const { unlink } = await import(
          'https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js'
        );
        const googleProvider = (fbAuth.currentUser.providerData || []).find(
          (p: any) => p.providerId === 'google.com'
        );
        if (googleProvider) {
          await unlink(fbAuth.currentUser, 'google.com');
        }
      }

      const db = (window as any).firebaseFirestore;
      const targetDocId = user.codeId || user.uid;
      if (db && targetDocId) {
        const { doc, updateDoc, deleteField } = await import(
          'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js'
        );
        await updateDoc(doc(db, 'users', targetDocId), {
          googleEmail: deleteField ? deleteField() : null,
          googleSubjectId: deleteField ? deleteField() : null,
        });
      }

      const updated = { ...user, googleEmail: undefined, googleSubjectId: undefined };
      onUserUpdate(updated);

      if ((window as any).NDAccounts) {
        (window as any).NDAccounts.saveAccount(updated, false);
      }

      showToast('Đã hủy liên kết tài khoản Google thành công.', 'success');
    } catch (err: any) {
      console.error('Unlink Google error:', err);
      showToast('Lỗi hủy liên kết: ' + (err?.message || err), 'error');
    } finally {
      setIsGoogleLinking(false);
    }
  };

  // Grade checkbox toggle helper
  const handleToggleGrade = (gr: string) => {
    if (selectedGrades.includes(gr)) {
      setSelectedGrades(selectedGrades.filter((g) => g !== gr));
    } else {
      setSelectedGrades([...selectedGrades, gr]);
    }
  };

  return (
    <div className="flex flex-col gap-6 w-full">
      {/* ── 1. THẺ ĐỊNH DANH ĐIỆN TỬ LCID (CITIZEN CARD WIDGET) ── */}
      <div className="w-full max-w-[460px] mx-auto bg-gradient-to-br from-white via-sky-50/70 to-sky-100/80 rounded-3xl p-5 sm:p-6 border-2 border-sky-200 shadow-xl shadow-sky-600/10 relative overflow-hidden">
        {/* Subtle decorative glow */}
        <div className="absolute -top-16 -right-16 w-44 h-44 rounded-full bg-sky-300/25 blur-2xl pointer-events-none" />

        {/* Card Header */}
        <div className="flex items-center justify-between pb-3.5 mb-3.5 border-b border-slate-200/80">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/images/logo.svg"
              alt="LC Edu"
              className="w-6 h-6 object-contain"
            />
            <div>
              <div className="text-[11px] font-black tracking-wider text-[#0284c7] uppercase">
                LC EDU CITIZEN CARD
              </div>
              <div className="text-[9px] font-bold text-slate-500">
                THẺ ĐỊNH DANH ĐIỆN TỬ LCID
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-7 h-5 rounded-md bg-gradient-to-br from-amber-200 to-amber-500 border border-amber-600 shadow-xs relative">
              <div className="absolute inset-0.5 border border-amber-800/20 rounded-xs" />
            </div>
            <Wifi size={16} className="text-sky-600 stroke-[2.5]" />
          </div>
        </div>

        {/* Card Body */}
        <div className="flex gap-4 items-center">
          <img
            src={avatarUrl}
            alt="Avatar"
            className="w-18 h-18 sm:w-20 sm:h-20 rounded-2xl border-2 border-sky-500 object-cover bg-white shadow-md flex-shrink-0"
            onError={(e) => { 
              (e.target as HTMLImageElement).src = getUserAvatarUrl('', fullname || user.displayName || user.lcid || user.ndid); 
            }}
          />
          <div className="flex-1 min-w-0 flex flex-col gap-1 text-[11.5px] leading-snug">
            <div className="text-slate-600 truncate">
              <span>Tên: </span>
              <strong className="text-slate-900 font-extrabold uppercase">
                {fullname || 'Thành viên LC Edu'}
              </strong>
            </div>
            <div className="text-slate-600">
              <span>CodeID: </span>
              <strong className="text-sky-600 font-mono font-extrabold">{codeId}</strong>
            </div>
            {/* RAW STRING LCID, No @ prefix */}
            <div className="text-slate-600 truncate">
              <span>LCID: </span>
              <strong className="text-slate-900 font-extrabold font-mono">
                {user.lcid || user.ndid || ndid || '...'}
              </strong>
            </div>

            {/* Role displaying with Blue check badge for verified teachers */}
            <div className="text-slate-600 flex items-center gap-1.5 flex-wrap">
              <span>Vai trò: </span>
              <span
                className={`inline-flex items-center gap-1 font-bold ${
                  roleTitle.includes('Owner')
                    ? 'text-rose-600'
                    : roleTitle.includes('Admin')
                    ? 'text-amber-600'
                    : roleTitle.includes('Giáo viên')
                    ? 'text-sky-700'
                    : 'text-slate-900'
                }`}
              >
                {roleTitle}
                {isVerifiedTeacher && (
                  <span
                    className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-sky-600 text-white text-[9px] font-black"
                    title="Giáo viên đã xác thực"
                  >
                    ✓
                  </span>
                )}
              </span>
            </div>

            {/* Workplace or School */}
            <div className="text-slate-600 truncate">
              <span>{workplaceLabel}: </span>
              <strong className="text-slate-900 font-extrabold">{workplaceValue}</strong>
            </div>

            <div className="text-slate-600">
              <span>Ngày sinh: </span>
              <strong className="text-slate-900 font-extrabold">{formattedDob}</strong>
            </div>

            <div className="text-slate-600 flex items-center gap-1.5">
              <span>Giới tính: </span>
              <strong className="text-slate-900 font-extrabold">{gender}</strong>
              <span className="text-slate-400">•</span>
              <span className="inline-flex items-center gap-1">
                <img
                  src={countryInfo.flagUrl}
                  alt={countryInfo.code}
                  className="w-3.5 h-2.5 rounded-xs object-cover border border-slate-300"
                />
                <strong className="text-slate-900 font-extrabold">{countryInfo.name}</strong>
              </span>
            </div>

            <div className="text-slate-600 truncate">
              <span>Email: </span>
              <strong className="text-slate-900 font-extrabold">{cardEmail}</strong>
            </div>

            <div className="text-slate-600">
              <span>Ngày cấp: </span>
              <strong className="text-sky-700 font-extrabold">{issuedDate}</strong>
            </div>
          </div>
        </div>

        {/* Password and Actions Box */}
        <div className="mt-4 bg-white/95 border border-sky-200 rounded-2xl p-2.5 sm:p-3 flex items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-2 pl-1 min-w-0">
            <span className="text-[10px] sm:text-[11px] font-black text-slate-500 uppercase tracking-wider flex-shrink-0">
              MẬT KHẨU:
            </span>
            <span className="font-mono font-bold text-sky-600 text-xs sm:text-sm tracking-wider truncate">
              {showPassword && unlockedPassword ? unlockedPassword : '••••••••'}
            </span>
            <button
              type="button"
              onClick={() => requestPasswordUnlock('view')}
              className="text-slate-400 hover:text-sky-600 p-1 rounded-md transition-colors cursor-pointer"
              title={
                unlockedPassword
                  ? showPassword
                    ? 'Ẩn mật khẩu'
                    : 'Hiện mật khẩu'
                  : 'Xác thực để xem mật khẩu'
              }
            >
              {showPassword && unlockedPassword ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
          </div>
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              type="button"
              onClick={onOpenPasswordModal}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-xs font-bold transition-all cursor-pointer"
              title="Đổi mật khẩu tài khoản"
            >
              <Key size={13} />
              <span className="hidden sm:inline">Đổi mật khẩu</span>
            </button>
            <button
              type="button"
              onClick={() => requestPasswordUnlock('download')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white shadow-xs text-xs font-bold transition-all cursor-pointer"
              title="Tải thẻ định danh về máy"
            >
              <Download size={13} />
              <span>Tải thẻ</span>
            </button>
          </div>
        </div>

        {/* Google Linked Badge on Card */}
        {isGoogleLinked && (
          <div className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-100 text-sky-800 border border-sky-300 text-[10.5px] font-extrabold shadow-xs">
            <img
              src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
              alt="Google"
              className="w-3.5 h-3.5"
            />
            <span className="truncate max-w-[240px]">{googleDisplayEmail}</span>
          </div>
        )}
      </div>

      {/* ── Link sang trang Status LC cá nhân ── */}
      {(user.lcid || user.ndid) && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-gradient-to-r from-blue-50/80 to-indigo-50/60 border border-blue-200/70 shadow-xs">
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-blue-800 flex items-center gap-1.5">
              <span>🌐</span>
              <span>Trang cá nhân Status LC</span>
            </div>
            {/* RAW STRING LCID */}
            <div className="text-[11px] text-slate-500 font-mono mt-0.5">
              /status/{user.lcid || user.ndid}
            </div>
          </div>
          <a
            href={`/status/${encodeURIComponent(user.lcid || user.ndid || '')}`}
            onClick={(e) => {
              e.preventDefault();
              if ((window as any).navigateTo) {
                (window as any).navigateTo(`/status/${encodeURIComponent(user.lcid || user.ndid || '')}`);
              } else {
                window.location.href = `/status/${encodeURIComponent(user.lcid || user.ndid || '')}`;
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-black hover:bg-blue-700 transition-colors shadow-sm shadow-blue-500/25 whitespace-nowrap shrink-0"
          >
            <span>Xem trang</span>
            <ExternalLink size={12} />
          </a>
        </div>
      )}

      {/* ── 2. FORM CHỈNH SỬA THÔNG TIN CÁ NHÂN & LCID ── */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white/80 border border-slate-200/80 rounded-2xl p-5 sm:p-6 shadow-sm backdrop-blur-md flex flex-col gap-5"
      >
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
          <UserCheck size={18} className="text-[#0284c7]" />
          <h3 className="text-sm sm:text-base font-extrabold text-slate-800">
            Thông tin định danh LCID
          </h3>
        </div>

        {/* LCID Field */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-bold text-slate-700">Mã định danh LCID *</label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
              <Fingerprint size={16} />
            </div>
            {/* Rule 1: Form input accepts user typing without destructive sanitization */}
            <input
              type="text"
              required
              value={ndid}
              onChange={(e) => setNdid(e.target.value)}
              placeholder="Nhập LCID"
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all font-mono"
            />
          </div>
          <p className="text-[11px] text-slate-500 leading-normal mt-0.5">
            Độ dài 3-30 ký tự, chỉ chứa chữ cái, chữ số (0-9), dấu gạch dưới (<code>_</code>) và dấu chấm (<code>.</code>). Khi thay đổi LCID, toàn bộ quyền cộng tác và bài thi sẽ tự động đồng bộ sang LCID mới.
          </p>
        </div>

        {/* Full Name Field */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-bold text-slate-700">Họ và tên *</label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
              <User size={16} />
            </div>
            <input
              type="text"
              required
              value={fullname}
              onChange={(e) => setFullname(e.target.value)}
              placeholder="Tên của bạn"
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all font-semibold"
            />
          </div>
        </div>

        {/* Gender and Date of Birth in 2 columns */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-slate-700">Giới tính *</label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all font-semibold cursor-pointer"
            >
              <option value="Nam">Nam</option>
              <option value="Nữ">Nữ</option>
              <option value="Khác">Khác</option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-slate-700">Ngày sinh *</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Calendar size={16} />
              </div>
              <input
                type="date"
                required
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all font-semibold"
              />
            </div>
          </div>
        </div>

        {/* Nationality Field */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-bold text-slate-700">Quốc tịch *</label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
              <Globe size={16} />
            </div>
            <select
              value={nationality}
              onChange={(e) => setNationality(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all font-semibold cursor-pointer"
            >
              {COUNTRY_OPTIONS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Recovery Email Field */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-bold text-slate-700">Email khôi phục *</label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
              <Mail size={16} />
            </div>
            <input
              type="email"
              required
              value={recoveryEmail}
              onChange={(e) => setRecoveryEmail(e.target.value)}
              placeholder="email@example.com"
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all"
            />
          </div>
        </div>

        {/* ── 3. PHẦN HỌC TẬP & KHẢO THÍ (LC EDU INTEGRATION) ── */}
        <div className="pt-4 border-t border-slate-200/80 flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <GraduationCap size={18} className="text-[#0284c7]" />
            <h4 className="text-sm sm:text-base font-extrabold text-slate-800">
              Học tập & Khảo thí
            </h4>
          </div>

          {/* Educational Role */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-slate-700">Vai trò trong khảo thí *</label>
            <select
              value={eduRole}
              onChange={(e) => setEduRole(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all font-semibold cursor-pointer"
            >
              <option value="student">Học sinh</option>
              <option value="teacher">Giáo viên</option>
              <option value="college_student">Sinh viên</option>
              <option value="lecturer">Giảng viên</option>
            </select>
          </div>

          {/* School / Organization Field */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-slate-700">
              {eduRole === 'teacher' || eduRole === 'lecturer'
                ? 'Trường / Nơi công tác'
                : 'Trường học'}
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <School size={16} />
              </div>
              <input
                type="text"
                value={school}
                onChange={(e) => setSchool(e.target.value)}
                placeholder={
                  eduRole === 'teacher' || eduRole === 'lecturer'
                    ? 'Ví dụ: THPT Chuyên...'
                    : 'Ví dụ: THCS / THPT...'
                }
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all font-semibold"
              />
            </div>
          </div>

          {/* If Student -> Grade selection */}
          {eduRole === 'student' && (
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-slate-700">Khối / Lớp</label>
              <input
                type="text"
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                placeholder="Ví dụ: 12A1 hoặc 10"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all font-semibold"
              />
            </div>
          )}

          {/* If Teacher or Lecturer -> Subject & Teaching Grades */}
          {(eduRole === 'teacher' || eduRole === 'lecturer') && (
            <div className="flex flex-col gap-4 p-4 rounded-xl bg-sky-50/50 border border-sky-100">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-700">Môn giảng dạy chính</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <BookOpen size={16} />
                  </div>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Ví dụ: Toán, Vật lý, Tin học..."
                    className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all font-semibold"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-xs font-bold text-slate-700">Khối lớp phụ trách</label>
                <div className="flex flex-wrap gap-2">
                  {['6', '7', '8', '9', '10', '11', '12'].map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => handleToggleGrade(g)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                        selectedGrades.includes(g)
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      Khối {g}
                    </button>
                  ))}
                </div>
              </div>

              {/* Teacher Verification Status */}
              <div className="mt-2 pt-3 border-t border-sky-200/60 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck
                    size={20}
                    className={isVerifiedTeacher ? 'text-sky-600' : 'text-slate-400'}
                  />
                  <div>
                    <div className="text-xs font-bold text-slate-800">
                      {isVerifiedTeacher ? 'Giáo viên đã xác thực ✓' : 'Xác thực giáo viên'}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {isVerifiedTeacher
                        ? 'Tài khoản có tích xanh xác nhận danh tính giáo viên chính thức.'
                        : teacherVerificationRequested
                        ? 'Yêu cầu xác thực đã được gửi, quản trị viên đang kiểm tra.'
                        : 'Gửi yêu cầu để nhận tích xanh xác thực trên hệ thống.'}
                    </div>
                  </div>
                </div>

                {!isVerifiedTeacher && (
                  <div>
                    {teacherVerificationRequested ? (
                      <span className="px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold inline-block">
                        Đang chờ duyệt
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setTeacherVerificationRequested(true);
                          showToast('Đã đánh dấu yêu cầu xác thực. Hãy nhấn "Lưu thông tin" để gửi.', 'info');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
                      >
                        Gửi yêu cầu
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Submit Save Button */}
        <div className="pt-3">
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-sky-600/25 transition-all cursor-pointer disabled:opacity-50"
          >
            {isSaving ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                <span>Đang lưu thông tin...</span>
              </>
            ) : (
              <>
                <Save size={16} />
                <span>Lưu thông tin LCID</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* ── 4. LIÊN KẾT TÀI KHOẢN GOOGLE ── */}
      <div className="bg-white/80 border border-slate-200/80 rounded-2xl p-5 sm:p-6 shadow-sm backdrop-blur-md flex flex-col gap-4">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
          <Link2 size={18} className="text-[#0284c7]" />
          <h3 className="text-sm sm:text-base font-extrabold text-slate-800">Liên kết tài khoản</h3>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center shadow-xs flex-shrink-0">
              <img
                src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
                alt="Google"
                className="w-5 h-5"
              />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-800">Google</div>
              <div className="text-xs text-slate-500 font-semibold mt-0.5">
                {isGoogleLinked ? googleDisplayEmail : 'Chưa liên kết'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {isGoogleLinked ? (
              <>
                <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                  <Check size={14} className="stroke-[3]" />
                  Đã liên kết
                </span>
                <button
                  type="button"
                  onClick={handleUnlinkGoogle}
                  disabled={isGoogleLinking}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-all cursor-pointer disabled:opacity-50"
                >
                  {isGoogleLinking ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Unlink size={14} />
                  )}
                  <span>Hủy liên kết</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleLinkGoogle}
                disabled={isGoogleLinking}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 shadow-xs transition-all cursor-pointer disabled:opacity-50"
              >
                {isGoogleLinking ? (
                  <Loader2 size={15} className="animate-spin text-sky-600" />
                ) : (
                  <img
                    src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
                    alt=""
                    className="w-4 h-4"
                  />
                )}
                <span>Liên kết Google</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── 5. BẢO MẬT & MẬT KHẨU CARD ── */}
      <div className="bg-white/80 border border-slate-200/80 rounded-2xl p-5 sm:p-6 shadow-sm backdrop-blur-md flex flex-col gap-3">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
          <Key size={18} className="text-[#0284c7]" />
          <h3 className="text-sm sm:text-base font-extrabold text-slate-800">Bảo mật & Mật khẩu</h3>
        </div>
        <p className="text-xs sm:text-sm text-slate-500">
          Thiết lập mật khẩu an toàn giúp bảo vệ tài khoản và các dữ liệu học tập cá nhân.
        </p>
        <div>
          <button
            type="button"
            onClick={onOpenPasswordModal}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-sky-600/25 transition-all cursor-pointer"
          >
            <Key size={15} />
            <span>Đổi mật khẩu</span>
          </button>
        </div>
      </div>

      {/* ── 6. KHÓA TRÍ TUỆ NHÂN TẠO (GOOGLE AI STUDIO GEMINI KEY) ── */}
      <div className="bg-white/80 border border-slate-200/80 rounded-2xl p-5 sm:p-6 shadow-sm backdrop-blur-md flex flex-col gap-3">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100 flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
              <Key size={18} />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-slate-800">
                Google Gemini API Key (AI Studio)
              </h3>
              <p className="text-xs text-slate-500">
                Khóa cá nhân dùng cho tính năng AI Tạo đề, AI Thẩm định và Trợ lý học tập
              </p>
            </div>
          </div>
          <a
            href="https://aistudio.google.com/app/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1"
          >
            <span>Lấy Key miễn phí tại Google AI Studio</span>
            <ExternalLink size={12} />
          </a>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-700 block">
            Gemini API Key:
          </label>
          <div className="relative">
            <input
              type={showGeminiKey ? 'text' : 'password'}
              value={geminiKey}
              onChange={(e) => setGeminiKey(e.target.value)}
              placeholder="AIzaSy..."
              className="w-full px-3.5 py-2.5 pr-20 bg-slate-50 border border-slate-200 rounded-xl font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowGeminiKey(!showGeminiKey)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
                title={showGeminiKey ? 'Ẩn khóa' : 'Hiện khóa'}
              >
                {showGeminiKey ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>
          <p className="text-[11px] text-slate-500">
            Khóa này được lưu bảo mật trong hồ sơ của bạn trên Firestore và bộ nhớ cục bộ, không bao giờ được chia sẻ công khai.
          </p>
        </div>

        <div>
          <button
            type="button"
            disabled={isSavingKey}
            onClick={async () => {
              setIsSavingKey(true);
              try {
                const trimmed = geminiKey.trim();
                localStorage.setItem('custom_gemini_key', trimmed);
                const primaryDocId = user.codeId || user.uid;
                if (primaryDocId) {
                  const { doc, setDoc } = await import(
                    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js'
                  );
                  const db = (window as any).db;
                  if (db) {
                    await setDoc(doc(db, 'users', primaryDocId), { customGeminiKey: trimmed }, { merge: true });
                  }
                }
                const updated = { ...user, customGeminiKey: trimmed };
                onUserUpdate(updated);
                try {
                  localStorage.setItem('nd_user', JSON.stringify(updated));
                } catch (_) {}
                showToast('Đã lưu Google Gemini API Key thành công!', 'success');
              } catch (err: any) {
                showToast('Lỗi lưu khóa API: ' + (err?.message || err), 'error');
              } finally {
                setIsSavingKey(false);
              }
            }}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-amber-600/25 transition-all cursor-pointer disabled:opacity-50"
          >
            <Save size={14} />
            <span>{isSavingKey ? 'Đang lưu...' : 'Lưu API Key'}</span>
          </button>
        </div>
      </div>

      {/* ── 6. POPUP XÁC THỰC MẬT KHẨU (PASSWORD VERIFICATION MODAL) ── */}
      {showVerifyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-slate-100 relative">
            <button
              type="button"
              onClick={() => setShowVerifyModal(false)}
              className="absolute top-5 right-5 text-slate-400 hover:text-slate-600 p-1 rounded-full cursor-pointer"
            >
              <X size={18} />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-2xl bg-sky-100 text-sky-600 flex items-center justify-center">
                <Lock size={20} />
              </div>
              <div>
                <h4 className="text-base font-extrabold text-slate-800">
                  Xác thực danh tính
                </h4>
                <p className="text-xs text-slate-500">
                  {pendingAction === 'download'
                    ? 'Nhập mật khẩu tài khoản để tải thẻ với đầy đủ thông tin.'
                    : 'Nhập mật khẩu tài khoản để xem mật khẩu trên thẻ.'}
                </p>
              </div>
            </div>

            <form onSubmit={handleVerifyPasswordSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-700">Mật khẩu hiện tại</label>
                <input
                  type="password"
                  autoFocus
                  required
                  value={verifyPasswordInput}
                  onChange={(e) => {
                    setVerifyPasswordInput(e.target.value);
                    setVerifyPasswordError('');
                  }}
                  placeholder="Nhập mật khẩu tài khoản"
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 font-mono"
                />
              </div>

              {verifyPasswordError && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs">
                  <AlertCircle size={15} className="flex-shrink-0" />
                  <span>{verifyPasswordError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowVerifyModal(false)}
                  className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-slate-600 hover:bg-slate-100 transition-all cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isVerifyingPassword}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-bold shadow-md shadow-sky-600/25 transition-all cursor-pointer disabled:opacity-50"
                >
                  {isVerifyingPassword ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      <span>Đang kiểm tra...</span>
                    </>
                  ) : (
                    <span>Xác nhận</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
