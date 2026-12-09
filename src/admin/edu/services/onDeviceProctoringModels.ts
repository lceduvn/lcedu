/**
 * On-Device ML Models (@mediapipe/tasks-vision BlazeFace & @mediapipe/tasks-audio YAMNet)
 * + Bộ phân tích tín hiệu hình ảnh & âm thanh nhẹ (Zero-Server-Cost VAD + Anti-Spoof Liveness).
 * Toàn bộ instance được cô lập trong closure nội bộ, tuyệt đối không gắn lên window.
 */

let faceDetectorInstance: any = null;
let faceLandmarkerInstance: any = null;
let audioClassifierInstance: any = null;
let visionInitPromise: Promise<any> | null = null;
let landmarkerInitPromise: Promise<any> | null = null;
let audioInitPromise: Promise<any> | null = null;

const VISION_WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const BLAZEFACE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite';
const FACE_LANDMARKER_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

const AUDIO_WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-audio@0.10.14/wasm';
const YAMNET_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/audio_classifier/yamnet/float32/1/yamnet.tflite';

async function initFaceDetector(): Promise<any> {
  if (faceDetectorInstance) return faceDetectorInstance;
  if (visionInitPromise) return visionInitPromise;

  visionInitPromise = (async () => {
    const { FilesetResolver, FaceDetector } = await import('@mediapipe/tasks-vision');
    const vision = await FilesetResolver.forVisionTasks(VISION_WASM_URL);
    faceDetectorInstance = await FaceDetector.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: BLAZEFACE_MODEL_URL,
        delegate: 'GPU',
      },
      runningMode: 'VIDEO',
      minDetectionConfidence: 0.55,
    }).catch(async () => {
      // Fallback sang CPU nếu thiết bị không hỗ trợ WebGL GPU delegate
      return FaceDetector.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: BLAZEFACE_MODEL_URL,
          delegate: 'CPU',
        },
        runningMode: 'VIDEO',
        minDetectionConfidence: 0.55,
      });
    });
    return faceDetectorInstance;
  })();

  try {
    return await visionInitPromise;
  } catch (err) {
    visionInitPromise = null;
    throw err;
  }
}

async function initFaceLandmarker(): Promise<any> {
  if (faceLandmarkerInstance) return faceLandmarkerInstance;
  if (landmarkerInitPromise) return landmarkerInitPromise;

  landmarkerInitPromise = (async () => {
    const { FilesetResolver, FaceLandmarker } = await import('@mediapipe/tasks-vision');
    const vision = await FilesetResolver.forVisionTasks(VISION_WASM_URL);
    faceLandmarkerInstance = await FaceLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: FACE_LANDMARKER_MODEL_URL,
        delegate: 'GPU',
      },
      outputFaceBlendshapes: true,
      runningMode: 'VIDEO',
      numFaces: 1,
    }).catch(async () => {
      return FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: FACE_LANDMARKER_MODEL_URL,
          delegate: 'CPU',
        },
        outputFaceBlendshapes: true,
        runningMode: 'VIDEO',
        numFaces: 1,
      });
    });
    return faceLandmarkerInstance;
  })();

  try {
    return await landmarkerInitPromise;
  } catch (err) {
    landmarkerInitPromise = null;
    return null;
  }
}

async function initAudioClassifier(): Promise<any> {
  if (audioClassifierInstance) return audioClassifierInstance;
  if (audioInitPromise) return audioInitPromise;

  audioInitPromise = (async () => {
    const { FilesetResolver, AudioClassifier } = await import('@mediapipe/tasks-audio');
    const audio = await FilesetResolver.forAudioTasks(AUDIO_WASM_URL);
    audioClassifierInstance = await AudioClassifier.createFromOptions(audio, {
      baseOptions: {
        modelAssetPath: YAMNET_MODEL_URL,
      },
      maxResults: 3,
      scoreThreshold: 0.25,
    });
    return audioClassifierInstance;
  })();

  try {
    return await audioInitPromise;
  } catch (err) {
    audioInitPromise = null;
    throw err;
  }
}

export async function preloadProctoringModels(options: {
  vision: boolean;
  audio: boolean;
  gaze?: boolean;
  retries?: number;
}): Promise<{ visionReady: boolean; audioReady: boolean; error?: string }> {
  const maxRetries = options.retries ?? 2;
  let visionReady = !options.vision;
  let audioReady = !options.audio;
  let lastError = '';

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      if (options.vision && !visionReady) {
        await initFaceDetector();
        visionReady = true;
        if (options.gaze !== false) {
          initFaceLandmarker().catch(() => {});
        }
      }
      if (options.audio && !audioReady) {
        await initAudioClassifier();
        audioReady = true;
      }
      if (visionReady && audioReady) {
        return { visionReady: true, audioReady: true };
      }
    } catch (err: any) {
      lastError = err?.message || 'Không thể tải model AI giám sát về máy.';
      await new Promise((r) => setTimeout(r, 800));
    }
  }

  return {
    visionReady,
    audioReady,
    error: lastError || 'Không thể khởi tạo model AI giám sát.',
  };
}

export type GazeDirection = 'center' | 'left' | 'right' | 'up' | 'down';

/**
 * Phân tích hướng ánh mắt từ FaceLandmarker blendshapes (chạy thuần on-device).
 */
export function extractGazeDirectionFromBlendshapes(
  categories: Array<{ categoryName?: string; score?: number }>
): GazeDirection {
  if (!Array.isArray(categories) || categories.length === 0) return 'center';
  const map: Record<string, number> = {};
  for (const c of categories) {
    if (c?.categoryName) map[c.categoryName] = Number(c.score || 0);
  }

  const lookLeft = Math.max(map.eyeLookOutLeft || 0, map.eyeLookInRight || 0);
  const lookRight = Math.max(map.eyeLookOutRight || 0, map.eyeLookInLeft || 0);
  const lookUp = Math.max(map.eyeLookUpLeft || 0, map.eyeLookUpRight || 0);
  const lookDown = Math.max(map.eyeLookDownLeft || 0, map.eyeLookDownRight || 0);

  if (lookLeft >= 0.52 && lookLeft > lookRight + 0.1) return 'left';
  if (lookRight >= 0.52 && lookRight > lookLeft + 0.1) return 'right';
  if (lookUp >= 0.55) return 'up';
  if (lookDown >= 0.55) return 'down';
  return 'center';
}

export function detectGazeOnVideo(
  video: HTMLVideoElement,
  timestampMs: number
): GazeDirection | null {
  if (!faceLandmarkerInstance || video.readyState < 2) return null;
  try {
    const res = faceLandmarkerInstance.detectForVideo(video, timestampMs);
    const categories = res?.faceBlendshapes?.[0]?.categories;
    if (!categories) return null;
    return extractGazeDirectionFromBlendshapes(categories);
  } catch {
    return null;
  }
}

export interface OnDeviceVisionResult {
  faceCount: number;
  highConfidenceFaceCount: number;
  headPose: 'center' | 'left' | 'right' | 'down' | 'up';
  isOffCenter: boolean;
  faceCoverageRatio: number;
}

export function detectFacesOnVideo(
  video: HTMLVideoElement,
  timestampMs: number
): OnDeviceVisionResult | null {
  if (!faceDetectorInstance || video.readyState < 2) return null;
  try {
    const res = faceDetectorInstance.detectForVideo(video, timestampMs);
    const detections = res?.detections || [];
    const highConfidence = detections.filter(
      (d: any) => (d.categories?.[0]?.score ?? 0) >= 0.62
    );

    let headPose: 'center' | 'left' | 'right' | 'down' | 'up' = 'center';
    let isOffCenter = false;
    let faceCoverageRatio = 0;

    if (detections.length > 0) {
      const primary = detections[0];
      const kp = primary.keypoints || [];
      const bbox = primary.boundingBox;
      const vidW = video.videoWidth || 640;
      const vidH = video.videoHeight || 480;

      if (bbox && vidW > 0 && vidH > 0) {
        const wRatio = (bbox.width || 0) / vidW;
        const hRatio = (bbox.height || 0) / vidH;
        faceCoverageRatio = Math.round(wRatio * hRatio * 1000) / 1000;
        const centerX = ((bbox.originX || 0) + (bbox.width || 0) / 2) / vidW;
        const centerY = ((bbox.originY || 0) + (bbox.height || 0) / 2) / vidH;
        if (centerX < 0.14 || centerX > 0.86 || centerY < 0.12 || centerY > 0.9 || wRatio < 0.08) {
          isOffCenter = true;
        }
      }

      // BlazeFace keypoints: 0=rightEye, 1=leftEye, 2=noseTip, 3=mouth, 4=rightEar, 5=leftEar
      const rightEye = kp[0];
      const leftEye = kp[1];
      const nose = kp[2];
      const rightEar = kp[4];
      const leftEar = kp[5];

      if (rightEye && leftEye && nose) {
        const eyeDist = Math.abs(leftEye.x - rightEye.x);
        if (eyeDist > 0.02) {
          const midX = (rightEye.x + leftEye.x) / 2;
          const yawRatio = (nose.x - midX) / eyeDist;
          const eyeY = (rightEye.y + leftEye.y) / 2;
          const pitchRatio = (nose.y - eyeY) / eyeDist;

          // Kết hợp đối xứng tai-mắt để phát hiện quay nghiêng chính xác hơn
          let earSkew = 0;
          if (rightEar && leftEar) {
            const rightSide = Math.abs(rightEye.x - rightEar.x);
            const leftSide = Math.abs(leftEar.x - leftEye.x);
            earSkew = (rightSide - leftSide) / Math.max(0.01, eyeDist);
          }

          if (yawRatio > 0.22 || earSkew < -0.35) headPose = 'left';
          else if (yawRatio < -0.22 || earSkew > 0.35) headPose = 'right';
          else if (pitchRatio > 0.72) headPose = 'down';
          else if (pitchRatio < 0.18) headPose = 'up';
        }
      }
    }

    return {
      faceCount: detections.length,
      highConfidenceFaceCount: highConfidence.length,
      headPose,
      isOffCenter,
      faceCoverageRatio,
    };
  } catch {
    return null;
  }
}

export interface FrameLivenessAnalysis {
  meanLuma: number;
  lumaStdDev: number;
  frameDelta: number;
  isCoveredOrDark: boolean;
  isFrozenOrStaticSpoof: boolean;
  nextSample: Uint8Array;
}

/**
 * Phân tích độ sống của khung hình camera (siêu nhẹ trên ảnh mẫu 32x24, ~0.15ms):
 * phát hiện che camera tối đen, ảnh in tĩnh / giả lập đứng hình lặp vòng.
 */
export function analyzeFrameLiveness(
  rgbaPixels: Uint8ClampedArray,
  prevSample?: Uint8Array | null
): FrameLivenessAnalysis {
  const sampleCount = Math.floor(rgbaPixels.length / 16); // lấy mẫu thưa 1/4 pixel (~192 điểm trên 32x24)
  const nextSample = new Uint8Array(sampleCount);

  let sum = 0;
  let sumSq = 0;
  let deltaSum = 0;

  for (let s = 0; s < sampleCount; s++) {
    const i = s * 16;
    const luma = Math.round(0.299 * rgbaPixels[i] + 0.587 * rgbaPixels[i + 1] + 0.114 * rgbaPixels[i + 2]);
    nextSample[s] = luma;
    sum += luma;
    sumSq += luma * luma;
    if (prevSample && prevSample.length === sampleCount) {
      deltaSum += Math.abs(luma - prevSample[s]);
    }
  }

  const n = Math.max(1, sampleCount);
  const meanLuma = sum / n;
  const variance = Math.max(0, sumSq / n - meanLuma * meanLuma);
  const lumaStdDev = Math.sqrt(variance);
  const frameDelta = prevSample && prevSample.length === sampleCount ? deltaSum / n : 999;

  const isCoveredOrDark = meanLuma < 12 || lumaStdDev < 4.5 || (meanLuma > 246 && lumaStdDev < 8);
  const isFrozenOrStaticSpoof =
    Boolean(prevSample && prevSample.length === sampleCount) && frameDelta < 1.15;

  return {
    meanLuma: Math.round(meanLuma * 10) / 10,
    lumaStdDev: Math.round(lumaStdDev * 10) / 10,
    frameDelta: Math.round(frameDelta * 100) / 100,
    isCoveredOrDark,
    isFrozenOrStaticSpoof,
    nextSample,
  };
}

/**
 * Resample PCM từ tần số trình duyệt (44.1kHz / 48kHz) xuống 16kHz chuẩn cho YAMNet.
 */
export function resampleTo16kHz(samples: Float32Array, sourceRate: number): Float32Array {
  if (!sourceRate || sourceRate === 16000 || samples.length === 0) return samples;
  const ratio = sourceRate / 16000;
  const targetLen = Math.max(1, Math.floor(samples.length / ratio));
  const out = new Float32Array(targetLen);
  for (let i = 0; i < targetLen; i++) {
    const srcIdx = i * ratio;
    const i0 = Math.floor(srcIdx);
    const i1 = Math.min(samples.length - 1, i0 + 1);
    const frac = srcIdx - i0;
    out[i] = samples[i0] * (1 - frac) + samples[i1] * frac;
  }
  return out;
}

export interface AudioSpectrumVadResult {
  db: number;
  speechBandRatio: number;
  crestFactor: number;
  isHardMuted: boolean;
  isLikelyTransientClick: boolean;
  isSpeechCandidate: boolean;
  updatedBaselineDb: number;
}

/**
 * Voice Activity Detection (VAD) siêu nhẹ kết hợp lọc dải tần giọng nói 300–3400Hz:
 * - Tách tiếng quạt/máy lạnh (<250Hz) và tiếng gõ phím đột ngột (crest factor cao, >3800Hz)
 * - Tự hiệu chuẩn ngưỡng nền động (EMA) để giảm báo nhầm và tiết kiệm >90% lượt chạy YAMNet.
 */
export function analyzeAudioSpectrumAndVad(
  timeBuf: Float32Array,
  freqBuf: Uint8Array | null,
  sampleRate: number,
  currentBaselineDb: number
): AudioSpectrumVadResult {
  let rmsSq = 0;
  let peak = 0;
  for (let i = 0; i < timeBuf.length; i++) {
    const v = Math.abs(timeBuf[i]);
    if (v > peak) peak = v;
    rmsSq += v * v;
  }
  const rms = timeBuf.length > 0 ? Math.sqrt(rmsSq / timeBuf.length) : 0;
  const db = 20 * Math.log10(Math.max(rms, 1e-6));
  const crestFactor = rms > 1e-6 ? peak / rms : 0;
  const isHardMuted = rms <= 1e-7;

  // Mặc định tỷ lệ giọng nói nếu chưa có FFT
  let speechBandRatio = 0.55;
  let highFreqRatio = 0;

  if (freqBuf && freqBuf.length > 0 && sampleRate > 0) {
    const nyquist = sampleRate / 2;
    const binHz = nyquist / freqBuf.length;
    let totalEnergy = 1;
    let speechEnergy = 0;
    let highEnergy = 0;

    for (let i = 0; i < freqBuf.length; i++) {
      const hz = i * binHz;
      const e = freqBuf[i] * freqBuf[i];
      totalEnergy += e;
      if (hz >= 300 && hz <= 3400) {
        speechEnergy += e;
      } else if (hz > 3800) {
        highEnergy += e;
      }
    }

    speechBandRatio = speechEnergy / totalEnergy;
    highFreqRatio = highEnergy / totalEnergy;
  }

  // Tiếng gõ phím / va chạm ngắn thường có crest factor rất cao (>7) hoặc năng lượng cao tần lớn
  const isLikelyTransientClick = crestFactor > 7.5 && highFreqRatio > 0.35;

  // Cập nhật ngưỡng nền êm dịu khi đang yên tĩnh (không tăng ngưỡng nếu có tiếng nói)
  let updatedBaselineDb = currentBaselineDb;
  if (!isHardMuted && db < currentBaselineDb + 6) {
    updatedBaselineDb = Math.max(-72, Math.min(-24, currentBaselineDb * 0.92 + db * 0.08));
  }

  const isSpeechCandidate =
    !isHardMuted &&
    !isLikelyTransientClick &&
    db > updatedBaselineDb + 11 &&
    speechBandRatio >= 0.38;

  return {
    db,
    speechBandRatio: Math.round(speechBandRatio * 100) / 100,
    crestFactor: Math.round(crestFactor * 10) / 10,
    isHardMuted,
    isLikelyTransientClick,
    isSpeechCandidate,
    updatedBaselineDb,
  };
}

export function classifyAudioSamples(
  samples: Float32Array,
  sampleRate: number
): { isSpeech: boolean; label: string; score: number } {
  if (!audioClassifierInstance || samples.length === 0) {
    return { isSpeech: false, label: '', score: 0 };
  }
  try {
    const pcm16k = resampleTo16kHz(samples, sampleRate);
    const results = audioClassifierInstance.classify(pcm16k, 16000);
    const categories = results?.[0]?.classifications?.[0]?.categories || [];
    for (const cat of categories) {
      const name = String(cat.categoryName || '').toLowerCase();
      if (
        name.includes('speech') ||
        name.includes('whisper') ||
        name.includes('conversation') ||
        name.includes('narration') ||
        name.includes('babbling')
      ) {
        return { isSpeech: true, label: cat.categoryName, score: cat.score || 0 };
      }
    }
    return { isSpeech: false, label: '', score: 0 };
  } catch {
    return { isSpeech: false, label: '', score: 0 };
  }
}

/**
 * Phát hiện tên thiết bị camera/micro ảo dùng để phát lại video giả lập (OBS, ManyCam, SnapCam...)
 */
export function isSuspiciousVirtualDeviceLabel(label: string): boolean {
  const lower = String(label || '').toLowerCase();
  if (!lower) return false;
  const virtualSignatures = [
    'obs virtual',
    'obs-camera',
    'manycam',
    'snap camera',
    'youcam',
    'camtwist',
    'splitcam',
    'xsplit vcam',
    'ndi webcam',
    'streamlabs',
    'e2esoft ivcam',
    'virtual camera',
    'virtual cam',
  ];
  return virtualSignatures.some((sig) => lower.includes(sig));
}
