import type { LCQuiz, QuizRoom, RoomPlayer, RoomSettings, QuizQuestion } from './types';
import { getFirebaseInstance } from '../../services/firebaseService';

const ROOM_STORAGE_PREFIX = 'quiz_lc_room_';
const MY_QUIZZES_STORAGE = 'quiz_lc_my_quizzes_v2';

// Hàm làm sạch dữ liệu đệ quy: loại bỏ hoàn toàn các trường undefined tránh crash Firestore SDK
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
  const firestoreModule = await import(
    'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js' as any
  );
  return { db, auth, fs: firestoreModule };
}

// Đảm bảo client có Auth
async function ensureAuthenticated() {
  try {
    const { auth } = await getFirebaseInstance();
    if (auth && !auth.currentUser) {
      const authModule = await import(
        'https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js' as any
      );
      await authModule.signInAnonymously(auth);
    }
  } catch (err) {
    console.warn('[Quiz LC Realtime] Anonymous auth notice:', err);
  }
}

// Chuyển đổi một câu hỏi từ hệ thống Exam chuẩn sang Quiz LC (loại trừ tự luận)
export function convertExamQuestionToQuizLC(q: any, index: number): QuizQuestion | null {
  if (!q) return null;
  // BẮT BUỘC: Không có câu tự luận trong Quiz LC
  if (q.type === 'essay' || q.isEssay) {
    return null;
  }

  const qText = q.question || q.text || `Câu hỏi ${index + 1}`;
  const timeLimit = q.timeLimit || 25;
  const points = q.points ? Math.round(q.points * 100) : 1000;
  const explanation = q.explanation || '';
  const image = q.imageUrl || q.image;

  // 1. Dạng Trả lời ngắn (Short Answer)
  if (q.type === 'short') {
    const rawAns = q.answer ?? q.shortAnswer ?? '';
    const correctArr = Array.isArray(rawAns) ? rawAns.map(String) : [String(rawAns).trim()];
    return {
      id: q.id || `q_${index}`,
      text: qText,
      image,
      type: 'short',
      options: [],
      correctOptionIds: [],
      correctShortAnswers: correctArr.filter(Boolean),
      timeLimit,
      points,
      explanation,
    };
  }

  // 2. Dạng Đúng/Sai 4 ý (True/False GDPT)
  if (q.type === 'truefalse' && Array.isArray(q.options) && q.options.length > 0) {
    // Chuyển đổi thành dạng các ý lựa chọn
    const opts = q.options.map((opt: any, optIdx: number) => {
      const optText = typeof opt === 'string' ? opt : (opt.text || opt.statement || `Ý ${String.fromCharCode(97 + optIdx)})`);
      return {
        id: `opt_${optIdx}`,
        text: optText,
      };
    });
    // Lấy danh sách các ý đúng
    const correctIds = q.options
      .map((opt: any, optIdx: number) => {
        const isTrue = typeof opt === 'object' ? (opt.isCorrect === true || opt.answer === true || opt.correct === true) : false;
        return isTrue ? `opt_${optIdx}` : null;
      })
      .filter(Boolean) as string[];

    return {
      id: q.id || `q_${index}`,
      text: qText,
      image,
      type: 'true_false',
      options: opts,
      correctOptionIds: correctIds.length > 0 ? correctIds : ['opt_0'],
      timeLimit,
      points,
      explanation,
    };
  }

  // 3. Dạng Trắc nghiệm 4 lựa chọn (Multiple Choice) & Chọn nhiều (Multiselect)
  const isMulti = q.type === 'multiselect';
  const rawOpts = q.options || [];
  const options = rawOpts.map((opt: any, optIdx: number) => {
    const id = `opt_${optIdx}`;
    const text = typeof opt === 'string' ? opt : (opt.text || opt.label || '');
    return { id, text };
  });

  // Xác định đáp án đúng
  let correctOptionIds: string[] = [];
  if (Array.isArray(q.answer)) {
    correctOptionIds = q.answer.map((a: any) => {
      if (typeof a === 'number') return `opt_${a}`;
      if (typeof a === 'string') {
        const charCode = a.trim().toUpperCase().charCodeAt(0);
        if (charCode >= 65 && charCode <= 68) return `opt_${charCode - 65}`;
        const found = options.findIndex((o: any) => o.text.trim() === a.trim());
        if (found !== -1) return `opt_${found}`;
      }
      return String(a);
    });
  } else if (q.answer !== undefined && q.answer !== null) {
    const a = q.answer;
    if (typeof a === 'number') {
      correctOptionIds = [`opt_${a}`];
    } else if (typeof a === 'string') {
      const charCode = a.trim().toUpperCase().charCodeAt(0);
      if (a.trim().length === 1 && charCode >= 65 && charCode <= 68) {
        correctOptionIds = [`opt_${charCode - 65}`];
      } else {
        const found = options.findIndex((o: any) => o.text.trim() === a.trim());
        correctOptionIds = found !== -1 ? [`opt_${found}`] : [a];
      }
    }
  }

  if (correctOptionIds.length === 0 && options.length > 0) {
    correctOptionIds = ['opt_0']; // Fallback
  }

  return {
    id: q.id || `q_${index}`,
    text: qText,
    image,
    type: isMulti ? 'multiple' : 'single',
    options,
    correctOptionIds,
    timeLimit,
    points,
    explanation,
  };
}

export const quizRealtimeService = {
  // Tạo mã Quiz LC ngắn gọn 6 ký tự ngẫu nhiên (chuẩn slug tương tự exam)
  generateShortQuizId: (length = 6): string => {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let res = '';
    for (let i = 0; i < length; i++) {
      res += chars[Math.floor(Math.random() * chars.length)];
    }
    return res;
  },

  // Tạo mã PIN 6 chữ số ngẫu nhiên
  generatePin: (): string => {
    return Math.floor(100000 + Math.random() * 900000).toString();
  },

  // 1. Giáo viên tạo phòng thi đấu mới
  createRoom: async (
    quiz: LCQuiz,
    hostUser: { lcid: string; codeId: string; name: string },
    settings: RoomSettings
  ): Promise<QuizRoom> => {
    await ensureAuthenticated();
    const pin = quizRealtimeService.generatePin();

    const initialQ = quiz.questions && quiz.questions.length > 0 ? quiz.questions[0] : null;
    const initialTimeLimit = initialQ?.timeLimit || 20;

    const room: QuizRoom = {
      pin,
      quizId: quiz.id,
      title: quiz.title,
      hostLcid: hostUser.lcid || 'teacher',
      hostCodeId: hostUser.codeId || '0000',
      hostName: hostUser.name || 'Giáo viên',
      status: 'waiting',
      mode: settings.mode || 'classic',
      hostCurrentQuestionIndex: 0,
      hostQuestionStartedAt: 0,
      hostQuestionTimeLimit: initialTimeLimit,
      hostShowAnswer: false,
      hostIsPaused: false,
      settings,
      questions: quiz.questions,
      players: {},
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    try {
      const { db, fs } = await getFirestoreModules();
      if (db) {
        const roomRef = fs.doc(db, 'quiz_rooms', pin);
        await fs.setDoc(roomRef, cleanFirestoreData(room));
      }
    } catch (err) {
      console.warn('[Quiz LC Realtime] Lưu Firestore thất bại, fallback sang localStorage:', err);
    }

    try {
      localStorage.setItem(ROOM_STORAGE_PREFIX + pin, JSON.stringify(room));
      window.dispatchEvent(new CustomEvent('quiz-lc-room-updated', { detail: { pin, room } }));
    } catch (_) {}

    return room;
  },

  // 2. Giáo viên cập nhật cài đặt chế độ phòng (Chỉ Giáo Viên có quyền)
  updateRoomSettings: async (pin: string, newSettings: Partial<RoomSettings>): Promise<void> => {
    await ensureAuthenticated();
    try {
      const { db, fs } = await getFirestoreModules();
      if (db) {
        const roomRef = fs.doc(db, 'quiz_rooms', pin);
        await fs.updateDoc(roomRef, cleanFirestoreData({
          settings: newSettings,
          mode: newSettings.mode || 'classic',
          updatedAt: Date.now(),
        }));
      }
    } catch (err) {
      console.warn('[Quiz LC] Update settings error, fallback local:', err);
    }

    try {
      const raw = localStorage.getItem(ROOM_STORAGE_PREFIX + pin);
      if (raw) {
        const room: QuizRoom = JSON.parse(raw);
        room.settings = { ...room.settings, ...newSettings };
        if (newSettings.mode) room.mode = newSettings.mode;
        room.updatedAt = Date.now();
        localStorage.setItem(ROOM_STORAGE_PREFIX + pin, JSON.stringify(room));
        window.dispatchEvent(new CustomEvent('quiz-lc-room-updated', { detail: { pin, room } }));
      }
    } catch (_) {}
  },

  // 3b. Kiểm tra phòng có hợp lệ không (trước khi join)
  checkRoomExists: async (pin: string): Promise<{ exists: boolean; status?: string; allowGuest?: boolean; title?: string }> => {
    try {
      await ensureAuthenticated();
      const { db, fs } = await getFirestoreModules();
      if (!db) return { exists: false };

      const roomRef = fs.doc(db, 'quiz_rooms', pin);
      const snap = await fs.getDoc(roomRef);
      if (!snap.exists()) return { exists: false };

      const data = snap.data();
      return {
        exists: true,
        status: data?.status,
        allowGuest: data?.settings?.allowGuest !== false, // default true
        title: data?.title,
      };
    } catch (_) {
      // Fallback: thử LocalStorage
      try {
        const raw = localStorage.getItem(ROOM_STORAGE_PREFIX + pin);
        if (raw) {
          const room = JSON.parse(raw);
          return { exists: true, status: room?.status, allowGuest: room?.settings?.allowGuest !== false, title: room?.title };
        }
      } catch (_) {}
      return { exists: false };
    }
  },

  // 3. Lắng nghe thay đổi của phòng theo thời gian thực (Realtime Listener)
  subscribeToRoom: (
    pin: string,
    onUpdate: (room: QuizRoom | null) => void
  ): (() => void) => {
    let unsubFirestore: (() => void) | null = null;
    let isCancelled = false;

    // Lấy trước dữ liệu từ LocalStorage để render tức thì
    try {
      const cached = localStorage.getItem(ROOM_STORAGE_PREFIX + pin);
      if (cached) {
        onUpdate(JSON.parse(cached));
      }
    } catch (_) {}

    // Lắng nghe Firestore Realtime
    (async () => {
      try {
        await ensureAuthenticated();
        const { db, fs } = await getFirestoreModules();
        if (isCancelled) return;

        if (db) {
          const roomRef = fs.doc(db, 'quiz_rooms', pin);
          unsubFirestore = fs.onSnapshot(
            roomRef,
            (snap: any) => {
              if (snap.exists()) {
                const data = snap.data() as QuizRoom;
                try {
                  localStorage.setItem(ROOM_STORAGE_PREFIX + pin, JSON.stringify(data));
                } catch (_) {}
                onUpdate(data);
              } else {
                const local = localStorage.getItem(ROOM_STORAGE_PREFIX + pin);
                if (local) {
                  onUpdate(JSON.parse(local));
                } else {
                  onUpdate(null);
                }
              }
            },
            (err: any) => {
              console.warn('[Quiz LC Realtime] onSnapshot warning:', err);
            }
          );
        }
      } catch (err) {
        console.warn('[Quiz LC Realtime] Setup realtime listener error:', err);
      }
    })();

    // Lắng nghe custom event nội bộ khi chạy song song trên cùng trình duyệt
    const handleLocalUpdate = (e: any) => {
      if (e?.detail?.pin === pin && e?.detail?.room) {
        onUpdate(e.detail.room);
      }
    };
    window.addEventListener('quiz-lc-room-updated', handleLocalUpdate);

    return () => {
      isCancelled = true;
      if (unsubFirestore) unsubFirestore();
      window.removeEventListener('quiz-lc-room-updated', handleLocalUpdate);
    };
  },

  // 4. Học sinh tham gia vào phòng (Học sinh KHÔNG có quyền chọn chế độ)
  joinRoom: async (
    pin: string,
    playerInfo: { id: string; name: string; lcid?: string; codeId?: string; avatar: string }
  ): Promise<RoomPlayer> => {
    await ensureAuthenticated();

    const newPlayer: RoomPlayer = {
      id: playerInfo.id,
      name: playerInfo.name.trim() || 'Học sinh',
      lcid: playerInfo.lcid || '',
      codeId: playerInfo.codeId || '',
      avatar: playerInfo.avatar || '🚀',
      score: 0,
      streak: 0,
      maxStreak: 0,
      currentQuestionIndex: 0,
      isFinished: false,
      answers: {},
      joinedAt: Date.now(),
      lastPing: Date.now(),
    };

    try {
      const { db, fs } = await getFirestoreModules();
      if (db) {
        const roomRef = fs.doc(db, 'quiz_rooms', pin);
        await fs.updateDoc(roomRef, cleanFirestoreData({
          [`players.${newPlayer.id}`]: cleanFirestoreData(newPlayer),
          updatedAt: Date.now(),
        }));
      }
    } catch (err) {
      console.warn('[Quiz LC] Update Firestore join error, fallback local:', err);
      try {
        const raw = localStorage.getItem(ROOM_STORAGE_PREFIX + pin);
        if (raw) {
          const room: QuizRoom = JSON.parse(raw);
          if (!room.players) room.players = {};
          room.players[newPlayer.id] = newPlayer;
          room.updatedAt = Date.now();
          localStorage.setItem(ROOM_STORAGE_PREFIX + pin, JSON.stringify(room));
          window.dispatchEvent(new CustomEvent('quiz-lc-room-updated', { detail: { pin, room } }));
        }
      } catch (_) {}
    }

    return newPlayer;
  },

  // 5. Giáo viên bấm "Bắt đầu trận đấu"
  startRoom: async (pin: string, firstQTimeLimit: number = 20): Promise<void> => {
    await ensureAuthenticated();
    const now = Date.now();
    const updateData = {
      status: 'playing',
      hostCurrentQuestionIndex: 0,
      hostQuestionStartedAt: now,
      hostQuestionTimeLimit: firstQTimeLimit,
      hostShowAnswer: false,
      hostIsPaused: false,
      startedAt: now,
      updatedAt: now,
    };

    try {
      const { db, fs } = await getFirestoreModules();
      if (db) {
        const roomRef = fs.doc(db, 'quiz_rooms', pin);
        await fs.updateDoc(roomRef, cleanFirestoreData(updateData));
      }
    } catch (err) {
      console.warn('[Quiz LC] Start room error, fallback local:', err);
    }

    try {
      const raw = localStorage.getItem(ROOM_STORAGE_PREFIX + pin);
      if (raw) {
        const room: QuizRoom = { ...JSON.parse(raw), ...updateData };
        localStorage.setItem(ROOM_STORAGE_PREFIX + pin, JSON.stringify(room));
        window.dispatchEvent(new CustomEvent('quiz-lc-room-updated', { detail: { pin, room } }));
      }
    } catch (_) {}
  },

  // 6. Giáo viên chuyển câu hỏi kế tiếp (dành cho chế độ đồng bộ Instructor-paced)
  hostNextQuestion: async (pin: string, nextIndex: number, timeLimit: number = 20): Promise<void> => {
    await ensureAuthenticated();
    const now = Date.now();
    const updateData = {
      hostCurrentQuestionIndex: nextIndex,
      hostQuestionStartedAt: now,
      hostQuestionTimeLimit: timeLimit,
      hostShowAnswer: false,
      hostIsPaused: false,
      updatedAt: now,
    };

    try {
      const { db, fs } = await getFirestoreModules();
      if (db) {
        const roomRef = fs.doc(db, 'quiz_rooms', pin);
        await fs.updateDoc(roomRef, cleanFirestoreData(updateData));
      }
    } catch (err) {
      console.warn('[Quiz LC] Host next question error, fallback local:', err);
    }

    try {
      const raw = localStorage.getItem(ROOM_STORAGE_PREFIX + pin);
      if (raw) {
        const room: QuizRoom = JSON.parse(raw);
        room.hostCurrentQuestionIndex = nextIndex;
        room.hostQuestionStartedAt = now;
        room.hostQuestionTimeLimit = timeLimit;
        room.hostShowAnswer = false;
        room.hostIsPaused = false;
        room.updatedAt = now;
        localStorage.setItem(ROOM_STORAGE_PREFIX + pin, JSON.stringify(room));
        window.dispatchEvent(new CustomEvent('quiz-lc-room-updated', { detail: { pin, room } }));
      }
    } catch (_) {}
  },

  // 6.1. Giáo viên bật/tắt hiển thị đáp án đúng trên màn hình lớn
  hostToggleShowAnswer: async (pin: string, show: boolean): Promise<void> => {
    await ensureAuthenticated();
    const updateData = {
      hostShowAnswer: show,
      updatedAt: Date.now(),
    };
    try {
      const { db, fs } = await getFirestoreModules();
      if (db) {
        const roomRef = fs.doc(db, 'quiz_rooms', pin);
        await fs.updateDoc(roomRef, cleanFirestoreData(updateData));
      }
    } catch (err) {
      console.warn('[Quiz LC] Toggle show answer error:', err);
    }

    try {
      const raw = localStorage.getItem(ROOM_STORAGE_PREFIX + pin);
      if (raw) {
        const room: QuizRoom = { ...JSON.parse(raw), ...updateData };
        localStorage.setItem(ROOM_STORAGE_PREFIX + pin, JSON.stringify(room));
        window.dispatchEvent(new CustomEvent('quiz-lc-room-updated', { detail: { pin, room } }));
      }
    } catch (_) {}
  },

  // 6.2. Giáo viên cộng thêm hoặc bớt thời gian làm câu hỏi (+10s...)
  hostAdjustTime: async (pin: string, addSeconds: number): Promise<void> => {
    await ensureAuthenticated();
    try {
      const { db, fs } = await getFirestoreModules();
      if (db) {
        const roomRef = fs.doc(db, 'quiz_rooms', pin);
        const snap = await fs.getDoc(roomRef);
        if (snap.exists()) {
          const curLimit = snap.data()?.hostQuestionTimeLimit || 20;
          await fs.updateDoc(roomRef, {
            hostQuestionTimeLimit: Math.max(5, curLimit + addSeconds),
            updatedAt: Date.now(),
          });
        }
      }
    } catch (err) {
      console.warn('[Quiz LC] Adjust time error:', err);
    }

    try {
      const raw = localStorage.getItem(ROOM_STORAGE_PREFIX + pin);
      if (raw) {
        const room: QuizRoom = JSON.parse(raw);
        room.hostQuestionTimeLimit = Math.max(5, (room.hostQuestionTimeLimit || 20) + addSeconds);
        room.updatedAt = Date.now();
        localStorage.setItem(ROOM_STORAGE_PREFIX + pin, JSON.stringify(room));
        window.dispatchEvent(new CustomEvent('quiz-lc-room-updated', { detail: { pin, room } }));
      }
    } catch (_) {}
  },

  // 6.3. Giáo viên tạm dừng hoặc tiếp tục đếm ngược
  hostTogglePause: async (pin: string, isPaused: boolean): Promise<void> => {
    await ensureAuthenticated();
    const updateData = {
      hostIsPaused: isPaused,
      updatedAt: Date.now(),
    };
    try {
      const { db, fs } = await getFirestoreModules();
      if (db) {
        const roomRef = fs.doc(db, 'quiz_rooms', pin);
        await fs.updateDoc(roomRef, cleanFirestoreData(updateData));
      }
    } catch (err) {
      console.warn('[Quiz LC] Toggle pause error:', err);
    }

    try {
      const raw = localStorage.getItem(ROOM_STORAGE_PREFIX + pin);
      if (raw) {
        const room: QuizRoom = { ...JSON.parse(raw), ...updateData };
        localStorage.setItem(ROOM_STORAGE_PREFIX + pin, JSON.stringify(room));
        window.dispatchEvent(new CustomEvent('quiz-lc-room-updated', { detail: { pin, room } }));
      }
    } catch (_) {}
  },

  // 7. Học sinh nộp đáp án một câu hỏi (Tính điểm tốc độ + chuỗi)
  submitAnswer: async (
    pin: string,
    playerId: string,
    questionIndex: number,
    selectedOptionIds: string[],
    shortAnswerText: string | undefined,
    timeSpentSeconds: number,
    room: QuizRoom
  ): Promise<{ pointsEarned: number; isCorrect: boolean; streak: number; totalScore: number }> => {
    await ensureAuthenticated();

    const question = room.questions[questionIndex];
    if (!question) {
      return { pointsEarned: 0, isCorrect: false, streak: 0, totalScore: 0 };
    }

    let isCorrect = false;

    // Kiểm tra theo loại câu hỏi
    if (question.type === 'short') {
      const userText = (shortAnswerText || '').trim().toLowerCase();
      const validAnswers = (question.correctShortAnswers || []).map((ans) => ans.trim().toLowerCase());
      isCorrect = userText.length > 0 && validAnswers.some((va) => va === userText);
    } else {
      const correctIds = question.correctOptionIds || [];
      isCorrect =
        selectedOptionIds.length === correctIds.length &&
        selectedOptionIds.every((id) => correctIds.includes(id));
    }

    const currentPlayer = room.players[playerId];
    const oldScore = currentPlayer?.score || 0;
    const oldStreak = currentPlayer?.streak || 0;
    const oldMaxStreak = currentPlayer?.maxStreak || 0;

    let pointsEarned = 0;
    let newStreak = 0;

    if (isCorrect) {
      newStreak = oldStreak + 1;
      const timeLimit = question.timeLimit || 20;
      const timeRemaining = Math.max(0, timeLimit - timeSpentSeconds);

      // Điểm cơ bản 500 + Tốc độ tối đa 500 + Streak bonus (+50/streak, tối đa +250)
      const basePoints = 500;
      const speedBonus = Math.round(500 * (timeRemaining / timeLimit));
      const streakBonus = Math.min(250, (newStreak - 1) * 50);

      pointsEarned = basePoints + speedBonus + streakBonus;
    } else {
      newStreak = 0;
      pointsEarned = 0;
    }

    const newScore = oldScore + pointsEarned;
    const newMaxStreak = Math.max(oldMaxStreak, newStreak);
    const isFinished = questionIndex + 1 >= room.questions.length;

    const answerRecord = cleanFirestoreData({
      selectedIds: selectedOptionIds || [],
      shortAnswerText: shortAnswerText !== undefined ? shortAnswerText : '',
      isCorrect,
      pointsEarned,
      timeSpent: timeSpentSeconds,
      answeredAt: Date.now(),
    });

    const updatePayload: Record<string, any> = {
      [`players.${playerId}.score`]: newScore,
      [`players.${playerId}.streak`]: newStreak,
      [`players.${playerId}.maxStreak`]: newMaxStreak,
      [`players.${playerId}.currentQuestionIndex`]: questionIndex + 1,
      [`players.${playerId}.isFinished`]: isFinished,
      [`players.${playerId}.answers.${questionIndex}`]: answerRecord,
      [`players.${playerId}.lastPing`]: Date.now(),
      updatedAt: Date.now(),
    };
    if (isFinished) {
      updatePayload[`players.${playerId}.finishedAt`] = Date.now();
    }

    try {
      const { db, fs } = await getFirestoreModules();
      if (db) {
        const roomRef = fs.doc(db, 'quiz_rooms', pin);
        await fs.updateDoc(roomRef, cleanFirestoreData(updatePayload));
      }
    } catch (err) {
      console.warn('[Quiz LC] Submit answer error, fallback local:', err);
    }

    try {
      const raw = localStorage.getItem(ROOM_STORAGE_PREFIX + pin);
      if (raw) {
        const r: QuizRoom = JSON.parse(raw);
        if (r.players && r.players[playerId]) {
          r.players[playerId] = {
            ...r.players[playerId],
            score: newScore,
            streak: newStreak,
            maxStreak: newMaxStreak,
            currentQuestionIndex: questionIndex + 1,
            isFinished,
            lastPing: Date.now(),
            ...(isFinished ? { finishedAt: Date.now() } : {}),
            answers: {
              ...r.players[playerId].answers,
              [questionIndex]: answerRecord,
            },
          };
          r.updatedAt = Date.now();
          localStorage.setItem(ROOM_STORAGE_PREFIX + pin, JSON.stringify(r));
          window.dispatchEvent(new CustomEvent('quiz-lc-room-updated', { detail: { pin, room: r } }));
        }
      }
    } catch (_) {}

    return {
      pointsEarned,
      isCorrect,
      streak: newStreak,
      totalScore: newScore,
    };
  },

  // 8. Giáo viên kết thúc trận đấu (End Game)
  endRoom: async (pin: string): Promise<void> => {
    await ensureAuthenticated();
    const updateData = {
      status: 'ended',
      endedAt: Date.now(),
      updatedAt: Date.now(),
    };

    try {
      const { db, fs } = await getFirestoreModules();
      if (db) {
        const roomRef = fs.doc(db, 'quiz_rooms', pin);
        await fs.updateDoc(roomRef, updateData);
      }
    } catch (err) {
      console.warn('[Quiz LC] End room error, fallback local:', err);
    }

    try {
      const raw = localStorage.getItem(ROOM_STORAGE_PREFIX + pin);
      if (raw) {
        const room: QuizRoom = { ...JSON.parse(raw), ...updateData };
        localStorage.setItem(ROOM_STORAGE_PREFIX + pin, JSON.stringify(room));
        window.dispatchEvent(new CustomEvent('quiz-lc-room-updated', { detail: { pin, room } }));
      }
    } catch (_) {}
  },

  // 9. Giáo viên kích người chơi
  kickPlayer: async (pin: string, playerId: string): Promise<void> => {
    try {
      const { db, fs } = await getFirestoreModules();
      if (db) {
        const roomRef = fs.doc(db, 'quiz_rooms', pin);
        await fs.updateDoc(roomRef, {
          [`players.${playerId}`]: fs.deleteField(),
          updatedAt: Date.now(),
        });
      }
    } catch (err) {
      console.warn('[Quiz LC] Kick player error, fallback local:', err);
    }

    try {
      const raw = localStorage.getItem(ROOM_STORAGE_PREFIX + pin);
      if (raw) {
        const room: QuizRoom = JSON.parse(raw);
        if (room.players && room.players[playerId]) {
          delete room.players[playerId];
          room.updatedAt = Date.now();
          localStorage.setItem(ROOM_STORAGE_PREFIX + pin, JSON.stringify(room));
          window.dispatchEvent(new CustomEvent('quiz-lc-room-updated', { detail: { pin, room } }));
        }
      }
    } catch (_) {}
  },

  // 10. Tải danh sách Quiz LC độc lập (KHÔNG CÓ QUIZ MẪU, ĐỘC LẬP HOÀN TOÀN KHÔNG CHUNG LUỒNG VỚI EXAM)
  fetchQuizzes: async (hostCodeId?: string): Promise<LCQuiz[]> => {
    const list: LCQuiz[] = [];
    const seenIds = new Set<string>();

    // A. Đọc từ LocalStorage các đề Quiz LC đã lưu cục bộ
    try {
      const local = localStorage.getItem(MY_QUIZZES_STORAGE);
      if (local) {
        const customList: LCQuiz[] = JSON.parse(local);
        customList.forEach((q) => {
          if (!seenIds.has(q.id)) {
            seenIds.add(q.id);
            list.push(q);
          }
        });
      }
    } catch (_) {}

    // B. Đọc từ Firestore collection 'lc_quizzes' ĐỘC LẬP (Tách riêng hoàn toàn khỏi collection 'quizzes' của Exam)
    try {
      const { db, fs } = await getFirestoreModules();
      if (db) {
        const qRef = fs.collection(db, 'lc_quizzes');
        const qSnap = await fs.getDocs(qRef);

        qSnap.forEach((docSnap: any) => {
          const data = docSnap.data();
          if (!data) return;

          if (!seenIds.has(docSnap.id)) {
            seenIds.add(docSnap.id);
            list.unshift({
              id: docSnap.id,
              title: data.title || 'Bộ Quiz LC',
              description: data.description || '',
              subject: data.subject || 'Tổng hợp',
              grade: data.grade || 'Mọi lứa tuổi',
              examType: data.examType || 'Trắc nghiệm nhanh',
              creatorLcid: data.creatorLcid || 'teacher',
              creatorCodeId: data.creatorCodeId || '0000',
              creatorName: data.creatorName || 'Giáo viên',
              questions: (data.questions || []).filter((q: any) => q.type !== 'essay' && !q.isEssay),
              isPublic: data.isPublic ?? true,
              isDraft: Boolean(data.isDraft ?? (data.status === 'draft')),
              status: data.status || (data.isDraft ? 'draft' : 'published'),
              auditScore: data.auditScore,
              auditRemarks: data.auditRemarks,
              auditPassed: data.auditPassed,
              auditSignature: data.auditSignature,
              auditTimestamp: data.auditTimestamp,
              settings: data.settings,
              createdAt: data.createdAt || Date.now(),
              updatedAt: data.updatedAt || Date.now(),
              isQuizLC: true,
            });
          }
        });
      }
    } catch (err) {
      console.warn('[Quiz LC] Fetch lc_quizzes from Firestore error:', err);
    }

    return list;
  },

  // 10.5. Tải một bộ Quiz LC theo ID (Từ localStorage hoặc Firestore 'lc_quizzes')
  fetchQuizById: async (quizId: string): Promise<LCQuiz | null> => {
    const cleanId = quizId.trim();
    if (!cleanId) return null;

    // 1. Thử đọc từ localStorage
    try {
      const raw = localStorage.getItem(MY_QUIZZES_STORAGE);
      if (raw) {
        const list: LCQuiz[] = JSON.parse(raw);
        const found = list.find((q) => q.id.toLowerCase() === cleanId.toLowerCase());
        if (found) return found;
      }
    } catch (_) {}

    // 2. Thử đọc từ Firestore 'lc_quizzes'
    try {
      const { db, fs } = await getFirestoreModules();
      if (db) {
        let snap = await fs.getDoc(fs.doc(db, 'lc_quizzes', cleanId));
        if (!snap.exists()) {
          snap = await fs.getDoc(fs.doc(db, 'lc_quizzes', cleanId.toUpperCase()));
        }
        if (!snap.exists()) {
          snap = await fs.getDoc(fs.doc(db, 'lc_quizzes', cleanId.toLowerCase()));
        }

        if (snap.exists()) {
          const data = snap.data();
          return {
            id: snap.id,
            ...data,
            questions: (data.questions || []).filter((q: any) => q.type !== 'essay' && !q.isEssay),
            isDraft: Boolean(data.isDraft ?? (data.status === 'draft')),
            status: data.status || (data.isDraft ? 'draft' : 'published'),
            isQuizLC: true,
          } as LCQuiz;
        }
      }
    } catch (err) {
      console.warn('[Quiz LC] fetchQuizById error:', err);
    }

    return null;
  },

  // 11. Lưu một bộ Quiz LC (Lưu vào collection độc lập 'lc_quizzes')
  saveQuiz: async (quiz: LCQuiz): Promise<void> => {
    await ensureAuthenticated();

    // Loại trừ câu tự luận
    quiz.questions = (quiz.questions || []).filter((q: any) => q.type !== 'essay' && !q.isEssay);

    // Lưu LocalStorage
    try {
      const raw = localStorage.getItem(MY_QUIZZES_STORAGE);
      let list: LCQuiz[] = raw ? JSON.parse(raw) : [];
      list = list.filter((q) => q.id !== quiz.id);
      list.unshift(quiz);
      localStorage.setItem(MY_QUIZZES_STORAGE, JSON.stringify(list));
    } catch (_) {}

    // Lưu Firestore vào collection độc lập 'lc_quizzes'
    try {
      const { db, fs } = await getFirestoreModules();
      if (db) {
        const ref = fs.doc(db, 'lc_quizzes', quiz.id);
        await fs.setDoc(ref, cleanFirestoreData({
          ...quiz,
          isQuizLC: true,
          tags: ['quiz_lc', ...(quiz.tags || [])],
          format: 'quiz_lc',
          updatedAt: Date.now(),
        }));
      }
    } catch (err) {
      console.warn('[Quiz LC] Save quiz to Firestore error:', err);
    }
  },

  // 12. Xóa một bộ Quiz LC khỏi kho độc lập
  deleteQuiz: async (quizId: string): Promise<void> => {
    try {
      const raw = localStorage.getItem(MY_QUIZZES_STORAGE);
      if (raw) {
        const list: LCQuiz[] = JSON.parse(raw).filter((q: LCQuiz) => q.id !== quizId);
        localStorage.setItem(MY_QUIZZES_STORAGE, JSON.stringify(list));
      }
    } catch (_) {}

    try {
      const { db, fs } = await getFirestoreModules();
      if (db) {
        const ref = fs.doc(db, 'lc_quizzes', quizId);
        await fs.deleteDoc(ref);
      }
    } catch (err) {
      console.warn('[Quiz LC] Delete quiz error:', err);
    }
  },
};
