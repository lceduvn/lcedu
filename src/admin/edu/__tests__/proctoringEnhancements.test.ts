import { describe, it, expect, afterEach } from 'vitest';
import {
  resampleTo16kHz,
  analyzeAudioSpectrumAndVad,
  analyzeFrameLiveness,
  isSuspiciousVirtualDeviceLabel,
  extractGazeDirectionFromBlendshapes,
} from '../services/onDeviceProctoringModels';
import {
  pickOptimalRecorderConfig,
  computeMediaRetentionStatus,
} from '../services/proctoringMediaStore';
import { computeCheatSuspicionAnalysis } from '../services/firebaseService';
import {
  formatExamDateTimeParts,
  formatIpLocationLabel,
  mergeClientIpHistory,
} from '../services/examAccessTelemetry';

describe('Proctoring Audio, Vision, Video Optimization & Anti-Tamper Scoring', () => {
  const originalMediaRecorder = (globalThis as any).MediaRecorder;

  afterEach(() => {
    (globalThis as any).MediaRecorder = originalMediaRecorder;
  });

  it('resamples 48kHz audio down to 16kHz cleanly', () => {
    const input = new Float32Array(4800);
    for (let i = 0; i < input.length; i++) {
      input[i] = Math.sin((2 * Math.PI * 1000 * i) / 48000);
    }
    const resampled = resampleTo16kHz(input, 48000);
    expect(resampled.length).toBe(1600);
  });

  it('detects hard-muted microphone and filters speech-band energy cleanly', () => {
    const zeroBuf = new Float32Array(1024);
    const muted = analyzeAudioSpectrumAndVad(zeroBuf, null, 48000, -55);
    expect(muted.isHardMuted).toBe(true);
    expect(muted.isSpeechCandidate).toBe(false);

    // Simulate strong speech energy inside 300-3400Hz bins at 48kHz
    const speechTime = new Float32Array(1024);
    for (let i = 0; i < speechTime.length; i++) {
      speechTime[i] = 0.08 * Math.sin((2 * Math.PI * 800 * i) / 48000);
    }
    const freqBins = new Uint8Array(512);
    // binHz = 24000 / 512 = 46.875Hz -> bins 7..70 cover ~328..3280Hz
    for (let b = 8; b <= 65; b++) freqBins[b] = 220;

    const speechRes = analyzeAudioSpectrumAndVad(speechTime, freqBins, 48000, -55);
    expect(speechRes.isHardMuted).toBe(false);
    expect(speechRes.speechBandRatio).toBeGreaterThan(0.8);
    expect(speechRes.isSpeechCandidate).toBe(true);
  });

  it('detects dark/covered camera and frozen static image spoof via liveness delta', () => {
    const pxCount = 32 * 24 * 4;
    const black = new Uint8ClampedArray(pxCount);
    for (let i = 3; i < pxCount; i += 4) black[i] = 255;

    const darkRes = analyzeFrameLiveness(black, null);
    expect(darkRes.isCoveredOrDark).toBe(true);

    const normal = new Uint8ClampedArray(pxCount);
    for (let i = 0; i < pxCount; i += 4) {
      const val = (i / 4) % 255;
      normal[i] = val;
      normal[i + 1] = val;
      normal[i + 2] = val;
      normal[i + 3] = 255;
    }

    const first = analyzeFrameLiveness(normal, null);
    expect(first.isCoveredOrDark).toBe(false);
    expect(first.isFrozenOrStaticSpoof).toBe(false);

    const frozen = analyzeFrameLiveness(normal, first.nextSample);
    expect(frozen.isFrozenOrStaticSpoof).toBe(true);
  });

  it('flags virtual loopback cameras while allowing physical cameras', () => {
    expect(isSuspiciousVirtualDeviceLabel('OBS Virtual Camera')).toBe(true);
    expect(isSuspiciousVirtualDeviceLabel('ManyCam Virtual Webcam')).toBe(true);
    expect(isSuspiciousVirtualDeviceLabel('Integrated HD Webcam (04f2:b61e)')).toBe(false);
  });

  it('prefers VP9 + Opus optimal codec and compact bitrate preset', () => {
    (globalThis as any).MediaRecorder = {
      isTypeSupported: (m: string) => m.includes('vp9,opus') || m === 'video/webm',
    };
    const balanced = pickOptimalRecorderConfig('balanced');
    expect(balanced.mimeType).toBe('video/webm;codecs=vp9,opus');
    expect(balanced.codecLabel).toBe('vp9+opus');
    expect(balanced.videoBitsPerSecond).toBeLessThanOrEqual(90_000);
    expect(balanced.fps).toBe(4);
  });

  it('scores system tampering, DevTools, virtual cam, and multi-screen logs accurately', () => {
    const analysis = computeCheatSuspicionAnalysis(
      [
        { type: 'DEVTOOLS_OPENED', detail: 'Opened DevTools', severity: 'high' },
        { type: 'VIRTUAL_CAMERA', detail: 'OBS Virtual', severity: 'high' },
        { type: 'MULTI_SCREEN', detail: 'Extended display', severity: 'high' },
      ],
      600,
      9,
      20
    );
    expect(analysis.suspicionRate).toBe(100);
    expect(analysis.riskLevel).toBe('critical');
    expect(analysis.reasons.some((r) => r.includes('DevTools'))).toBe(true);
    expect(analysis.reasons.some((r) => r.includes('camera ảo'))).toBe(true);
  });

  it('formats full exam date/time parts, normalizes IP location, and flags IP change mid-session', () => {
    const fixedMs = new Date(2026, 11, 7, 9, 5, 3).getTime();
    const parts = formatExamDateTimeParts(fixedMs);
    expect(parts.examDate).toBe('07/12/2026');
    expect(parts.examTime).toBe('09:05:03');
    expect(parts.examDateTime).toBe('07/12/2026 09:05:03');

    expect(formatIpLocationLabel('Hà Nội', 'Hà Nội', 'Việt Nam')).toBe('Hà Nội, Việt Nam');

    const first = mergeClientIpHistory([], {
      clientIp: '14.161.10.20',
      ipLocation: 'TP. Hồ Chí Minh, Việt Nam',
      ipIsp: 'VNPT',
      ipTimezone: 'Asia/Ho_Chi_Minh',
      browserTimezone: 'Asia/Ho_Chi_Minh',
      timezoneMismatch: false,
      deviceSummary: 'Windows • Chrome',
      userAgent: 'Mozilla/5.0',
      resolvedAtMs: fixedMs,
    }, fixedMs);
    expect(first.ipChanged).toBe(false);
    expect(first.history).toHaveLength(1);

    const switched = mergeClientIpHistory(first.history, {
      clientIp: '103.15.22.99',
      ipLocation: 'Hà Nội, Việt Nam',
      ipIsp: 'Viettel',
      ipTimezone: 'Asia/Ho_Chi_Minh',
      browserTimezone: 'Asia/Ho_Chi_Minh',
      timezoneMismatch: false,
      deviceSummary: 'Windows • Chrome',
      userAgent: 'Mozilla/5.0',
      resolvedAtMs: fixedMs + 60000,
    }, fixedMs + 60000);
    expect(switched.ipChanged).toBe(true);
    expect(switched.previousIp).toBe('14.161.10.20');
    expect(switched.history).toHaveLength(2);

    const ipAnalysis = computeCheatSuspicionAnalysis(
      [{ type: 'IP_CHANGED', detail: 'Changed IP', severity: 'high' }],
      600,
      8,
      20
    );
    expect(ipAnalysis.suspicionRate).toBe(35);
    expect(ipAnalysis.reasons.some((r) => r.includes('IP'))).toBe(true);
  });

  it('detects eye gaze directions from FaceLandmarker blendshapes cleanly', () => {
    expect(
      extractGazeDirectionFromBlendshapes([
        { categoryName: 'eyeLookOutLeft', score: 0.71 },
        { categoryName: 'eyeLookInRight', score: 0.65 },
      ])
    ).toBe('left');
    expect(
      extractGazeDirectionFromBlendshapes([
        { categoryName: 'eyeLookOutRight', score: 0.68 },
      ])
    ).toBe('right');
    expect(
      extractGazeDirectionFromBlendshapes([
        { categoryName: 'eyeLookUpLeft', score: 0.62 },
      ])
    ).toBe('up');
    expect(
      extractGazeDirectionFromBlendshapes([
        { categoryName: 'eyeLookDownRight', score: 0.61 },
      ])
    ).toBe('down');
    expect(
      extractGazeDirectionFromBlendshapes([
        { categoryName: 'eyeLookOutLeft', score: 0.12 },
      ])
    ).toBe('center');
  });

  it('computes 30-day retention warning thresholds accurately', () => {
    const now = 1_700_000_000_000;
    const dayMs = 24 * 60 * 60 * 1000;
    const mkSeg = (expiresAtMs: number) => ({
      index: 0,
      url: 'https://r2.example.com/seg.webm',
      path: 'proctoring-evidence/TEST/seg.webm',
      sizeBytes: 1024,
      durationSec: 45,
      codec: 'vp9+opus',
      uploadedAt: expiresAtMs - 30 * dayMs,
      expiresAtMs,
    });

    expect(computeMediaRetentionStatus([], now).level).toBe('none');
    expect(computeMediaRetentionStatus([mkSeg(now + 15 * dayMs)], now).level).toBe('ok');
    expect(computeMediaRetentionStatus([mkSeg(now + 5 * dayMs)], now).level).toBe('warning');
    expect(computeMediaRetentionStatus([mkSeg(now + 24 * 3600_000)], now).level).toBe('critical');
    expect(computeMediaRetentionStatus([mkSeg(now - 1000)], now).level).toBe('expired');
  });
});
