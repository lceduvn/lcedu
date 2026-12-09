import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, act, fireEvent, screen } from '@testing-library/react';
import { SilentProctoring } from '../components/SilentProctoring';
import { ProctoringManager } from '../components/ProctoringManager';
import type { ExamProctoringConfig } from '../types';

vi.mock('../services/firebaseService', () => ({
  appendRealtimeProctoringLog: vi.fn().mockResolvedValue(undefined),
  recordExamBanStatus: vi.fn().mockResolvedValue(undefined),
  subscribeToStudentProctoringCommand: vi.fn().mockResolvedValue(() => {}),
  subscribeProctoringSystemFlags: vi.fn().mockResolvedValue(() => {}),
  DEFAULT_PROCTORING_SYSTEM_FLAGS: {
    enableVideoUpload: true,
    enableLiveCameraFeed: true,
    enableLiveAnswersSync: true,
    enableEyeGazeAnalysis: true,
    enableAudioAnalysis: true,
    enableRealtimeLogs: true,
  },
  updateLivePreviewFrame: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../services/onDeviceProctoringModels', () => ({
  detectFacesOnVideo: vi.fn().mockReturnValue(null),
  detectGazeOnVideo: vi.fn().mockReturnValue('center'),
  classifyAudioSamples: vi.fn().mockReturnValue({ isSpeech: false, label: '', score: 0 }),
  analyzeFrameLiveness: vi.fn().mockReturnValue({
    meanLuma: 120,
    lumaStdDev: 25,
    frameDelta: 8,
    isCoveredOrDark: false,
    isFrozenOrStaticSpoof: false,
    nextSample: new Uint8Array(48),
  }),
  analyzeAudioSpectrumAndVad: vi.fn().mockReturnValue({
    db: -55,
    speechBandRatio: 0.2,
    crestFactor: 2,
    isHardMuted: false,
    isLikelyTransientClick: false,
    isSpeechCandidate: false,
    updatedBaselineDb: -55,
  }),
  isSuspiciousVirtualDeviceLabel: vi.fn().mockReturnValue(false),
}));

vi.mock('../services/proctoringWatermark', () => ({
  embedEvidenceIdInImage: vi.fn().mockReturnValue('data:image/webp;base64,test'),
  drawVideoBarcode: vi.fn(),
}));

vi.mock('../services/proctoringMediaStore', () => ({
  saveMediaChunk: vi.fn().mockResolvedValue(undefined),
  pickOptimalRecorderConfig: vi.fn().mockReturnValue({
    preset: 'balanced',
    width: 480,
    height: 360,
    fps: 4,
    videoBitsPerSecond: 80000,
    audioBitsPerSecond: 16000,
    mimeType: 'video/webm',
    codecLabel: 'webm',
  }),
  uploadProctoringVideoSegment: vi.fn().mockResolvedValue(null),
  uploadProctoringSnapshotToServer: vi.fn().mockResolvedValue(null),
  flushPendingMediaSegments: vi.fn().mockResolvedValue(0),
  captureLightweightPreviewFrame: vi.fn().mockReturnValue(null),
}));

const fullProctoringConfig: ExamProctoringConfig = {
  enabled: true,
  appliedModes: 'both',
  requireCamera: true,
  recordAudio: true,
  recordScreenLog: true,
  randomSnapshots: true,
  maxFullscreenExits: 2,
  fullscreenBanDuration: 30,
};

describe('SilentProctoring & ProctoringManager lifecycle', () => {
  const originalRequestFullscreen = document.documentElement.requestFullscreen;
  const originalMediaDevices = navigator.mediaDevices;

  beforeEach(() => {
    vi.useFakeTimers();
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      get: () => null,
    });
    document.documentElement.requestFullscreen = vi.fn().mockRejectedValue(new Error('Not allowed without gesture'));
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        enumerateDevices: vi.fn().mockResolvedValue([{ kind: 'videoinput', deviceId: 'cam-1' }]),
        getUserMedia: vi.fn().mockRejectedValue(new Error('Permission denied')),
      },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    document.documentElement.requestFullscreen = originalRequestFullscreen;
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: originalMediaDevices,
    });
    vi.clearAllMocks();
  });

  it('mounts cleanly with randomSnapshots & fullscreen without ReferenceError even when device/fullscreen APIs reject or are absent', async () => {
    const onViolationLog = vi.fn();
    const onBlockAccess = vi.fn();

    // Also test missing requestFullscreen method (non-standard WebView / headless)
    (document.documentElement as any).requestFullscreen = undefined;

    const { unmount } = render(
      <SilentProctoring
        config={fullProctoringConfig}
        runnerMode="exam"
        isSubmitted={false}
        examId="B9LMP3"
        studentNdid="lcedu"
        examSessionId="ses_test_1"
        onViolationLog={onViolationLog}
        onBlockAccess={onBlockAccess}
      />
    );

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(onViolationLog).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'NO_CAMERA' })
    );
    expect(onBlockAccess).toHaveBeenCalledWith('Permission denied');

    // Advance timers beyond max random snapshot interval & ensure unmount leaves zero pending/crashing timers
    unmount();
    await act(async () => {
      vi.advanceTimersByTime(65000);
    });
  });

  it('tracks fullscreen exits, shows warning modal first, then auto-bans on max exits and cleans up on submit', async () => {
    const onViolationLog = vi.fn();
    const onAutoSubmitExam = vi.fn();

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: undefined,
    });

    const { rerender } = render(
      <SilentProctoring
        config={{ ...fullProctoringConfig, requireCamera: false, recordAudio: false }}
        runnerMode="exam"
        isSubmitted={false}
        examId="B9LMP3"
        studentNdid="lcedu"
        onViolationLog={onViolationLog}
        onAutoSubmitExam={onAutoSubmitExam}
      />
    );

    // Exit fullscreen 1/2 -> warning modal appears
    act(() => {
      document.dispatchEvent(new Event('fullscreenchange'));
    });

    expect(screen.getByText(/Cảnh Báo Vi Phạm Toàn Màn Hình/i)).toBeTruthy();
    expect(onAutoSubmitExam).not.toHaveBeenCalled();

    // Clicking re-enter closes modal safely
    fireEvent.click(screen.getByText(/Quay lại toàn màn hình ngay/i));
    expect(screen.queryByText(/Cảnh Báo Vi Phạm Toàn Màn Hình/i)).toBeNull();

    // Exit fullscreen 2/2 -> triggers ban callback
    act(() => {
      document.dispatchEvent(new Event('fullscreenchange'));
    });

    expect(onAutoSubmitExam).toHaveBeenCalledTimes(1);
    expect(onViolationLog).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'EXAM_BANNED' })
    );

    // Marking exam submitted disarms listeners & timers
    rerender(
      <SilentProctoring
        config={{ ...fullProctoringConfig, requireCamera: false, recordAudio: false }}
        runnerMode="exam"
        isSubmitted={true}
        examId="B9LMP3"
        studentNdid="lcedu"
        onViolationLog={onViolationLog}
        onAutoSubmitExam={onAutoSubmitExam}
      />
    );

    const prevCalls = onAutoSubmitExam.mock.calls.length;
    act(() => {
      document.dispatchEvent(new Event('fullscreenchange'));
      document.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new Event('blur'));
      vi.advanceTimersByTime(65000);
    });
    expect(onAutoSubmitExam.mock.calls.length).toBe(prevCalls);
  });

  it('mounts and cleans up ProctoringManager safely under randomSnapshots & media failure', async () => {
    const onViolationLog = vi.fn();
    (document.documentElement as any).requestFullscreen = undefined;

    const { unmount } = render(
      <ProctoringManager
        config={{ ...fullProctoringConfig, recordAudio: false }}
        runnerMode="exam"
        isSubmitted={false}
        onViolationLog={onViolationLog}
      />
    );

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(onViolationLog).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'NO_CAMERA' })
    );

    unmount();
    await act(async () => {
      vi.advanceTimersByTime(65000);
    });
  });
});
