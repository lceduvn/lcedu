import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../services/firebaseService', () => ({
  getFirebaseInstance: async () => ({ db: null, auth: null }),
}));

import { quizRealtimeService, QUIZ_START_COUNTDOWN_MS } from '../components/quiz/quizRealtimeService';
import type { LCQuiz, RoomSettings } from '../components/quiz/types';

const sampleQuiz: LCQuiz = {
  id: 'quiz_sync_1',
  title: 'Kiểm tra đồng bộ Quiz',
  description: '',
  subject: 'Vật lí',
  grade: 'Lớp 11',
  creatorLcid: 'lcedu',
  creatorCodeId: '0001',
  creatorName: 'Giáo viên',
  questions: [
    {
      id: 'q1',
      text: 'Câu 1',
      type: 'single',
      options: [
        { id: 'opt_0', text: 'A' },
        { id: 'opt_1', text: 'B' },
      ],
      correctOptionIds: ['opt_0'],
      timeLimit: 20,
      points: 1000,
    },
    {
      id: 'q2',
      text: 'Câu 2',
      type: 'single',
      options: [
        { id: 'opt_0', text: 'A' },
        { id: 'opt_1', text: 'B' },
      ],
      correctOptionIds: ['opt_1'],
      timeLimit: 30,
      points: 1000,
    },
  ],
  isPublic: true,
  createdAt: 1000,
  updatedAt: 1000,
};

const instructorSettings: RoomSettings = {
  mode: 'instructor',
  shuffleQuestions: false,
  shuffleOptions: false,
  showAnswersAfterQuestion: true,
  soundEnabled: true,
  showMeme: true,
  allowGuest: true,
};

describe('quizRealtimeService timer & state sync', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-04T10:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('synchronizes shared 3-2-1 start countdown and preserves remaining time across pause/resume and +10s adjust', async () => {
    const room = await quizRealtimeService.createRoom(
      sampleQuiz,
      { lcid: 'lcedu', codeId: '0001', name: 'GV' },
      instructorSettings
    );

    await quizRealtimeService.startRoom(room.pin, 20);
    let current = await quizRealtimeService.getRoom(room.pin);
    expect(current?.status).toBe('playing');
    expect(current?.countdownDurationMs).toBe(QUIZ_START_COUNTDOWN_MS);
    expect(current?.hostQuestionStartedAt).toBe(Date.now() + QUIZ_START_COUNTDOWN_MS);
    expect(current?.hostQuestionEndsAt).toBe(Date.now() + QUIZ_START_COUNTDOWN_MS + 20_000);

    // Advance past 3s countdown + 5s into Question 1 -> 15s remaining
    vi.advanceTimersByTime(QUIZ_START_COUNTDOWN_MS + 5_000);
    await quizRealtimeService.hostTogglePause(room.pin, true);
    current = await quizRealtimeService.getRoom(room.pin);
    expect(current?.hostIsPaused).toBe(true);
    expect(current?.hostPausedRemainingMs).toBe(15_000);

    // Stay paused for 12s, add +10s while paused -> 25s remaining
    vi.advanceTimersByTime(12_000);
    await quizRealtimeService.hostAdjustTime(room.pin, 10);
    current = await quizRealtimeService.getRoom(room.pin);
    expect(current?.hostQuestionTimeLimit).toBe(30);
    expect(current?.hostPausedRemainingMs).toBe(25_000);

    // Resume -> endsAt should be exactly Date.now() + 25_000
    await quizRealtimeService.hostTogglePause(room.pin, false);
    current = await quizRealtimeService.getRoom(room.pin);
    expect(current?.hostIsPaused).toBe(false);
    expect(current?.hostPausedRemainingMs).toBeNull();
    expect(current?.hostQuestionEndsAt).toBe(Date.now() + 25_000);
  });

  it('tracks completion by unique answered questions even when classic questions are shuffled', async () => {
    const room = await quizRealtimeService.createRoom(
      sampleQuiz,
      { lcid: 'lcedu', codeId: '0001', name: 'GV' },
      { ...instructorSettings, mode: 'classic', shuffleQuestions: true }
    );
    await quizRealtimeService.joinRoom(room.pin, { id: 'p1', name: 'HS 1', avatar: '🚀' });
    let current = (await quizRealtimeService.getRoom(room.pin))!;

    // Answer question index 1 first (last index in array) -> should NOT mark isFinished yet
    await quizRealtimeService.submitAnswer(room.pin, 'p1', 1, ['opt_1'], undefined, 4, current);
    current = (await quizRealtimeService.getRoom(room.pin))!;
    expect(current.players.p1.isFinished).toBe(false);
    expect(current.players.p1.currentQuestionIndex).toBe(1);

    // Answer question index 0 -> now all 2 unique questions answered -> isFinished === true
    await quizRealtimeService.submitAnswer(room.pin, 'p1', 0, ['opt_0'], undefined, 3, current);
    current = (await quizRealtimeService.getRoom(room.pin))!;
    expect(current.players.p1.isFinished).toBe(true);
    expect(current.players.p1.currentQuestionIndex).toBe(2);
  });
});
