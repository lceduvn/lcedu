/**
 * On-Device ML Models (@mediapipe/tasks-vision BlazeFace & @mediapipe/tasks-audio YAMNet)
 * Toàn bộ instance được cô lập trong closure nội bộ, tuyệt đối không gắn lên window.
 */

let faceDetectorInstance: any = null;
let audioClassifierInstance: any = null;
let visionInitPromise: Promise<any> | null = null;
let audioInitPromise: Promise<any> | null = null;

const VISION_WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const BLAZEFACE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite';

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

export interface OnDeviceVisionResult {
  faceCount: number;
  highConfidenceFaceCount: number;
  headPose: 'center' | 'left' | 'right' | 'down';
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
      (d: any) => (d.categories?.[0]?.score ?? 0) >= 0.65
    );

    let headPose: 'center' | 'left' | 'right' | 'down' = 'center';
    if (detections.length > 0) {
      const kp = detections[0].keypoints || [];
      // BlazeFace keypoints: 0=rightEye, 1=leftEye, 2=noseTip, 3=mouth, 4=rightEar, 5=leftEar
      const rightEye = kp[0];
      const leftEye = kp[1];
      const nose = kp[2];
      if (rightEye && leftEye && nose) {
        const eyeDist = Math.abs(leftEye.x - rightEye.x);
        if (eyeDist > 0.02) {
          const midX = (rightEye.x + leftEye.x) / 2;
          const yawRatio = (nose.x - midX) / eyeDist;
          if (yawRatio > 0.22) headPose = 'left';
          else if (yawRatio < -0.22) headPose = 'right';
          else {
            const eyeY = (rightEye.y + leftEye.y) / 2;
            const pitchRatio = (nose.y - eyeY) / eyeDist;
            if (pitchRatio > 0.72) headPose = 'down';
          }
        }
      }
    }

    return {
      faceCount: detections.length,
      highConfidenceFaceCount: highConfidence.length,
      headPose,
    };
  } catch {
    return null;
  }
}

export function classifyAudioSamples(
  samples: Float32Array,
  sampleRate: number
): { isSpeech: boolean; label: string; score: number } {
  if (!audioClassifierInstance || samples.length === 0) {
    return { isSpeech: false, label: '', score: 0 };
  }
  try {
    const results = audioClassifierInstance.classify(samples, sampleRate);
    const categories = results?.[0]?.classifications?.[0]?.categories || [];
    for (const cat of categories) {
      const name = String(cat.categoryName || '').toLowerCase();
      if (
        name.includes('speech') ||
        name.includes('whisper') ||
        name.includes('conversation') ||
        name.includes('narration')
      ) {
        return { isSpeech: true, label: cat.categoryName, score: cat.score || 0 };
      }
    }
    return { isSpeech: false, label: '', score: 0 };
  } catch {
    return { isSpeech: false, label: '', score: 0 };
  }
}
