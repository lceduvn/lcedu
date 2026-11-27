/**
 * Module nhúng & trích xuất thủy vân định danh bằng chứng (proctoringEvidenceId)
 * - Ảnh bằng chứng: Block-based LSB (2x2 pixel blocks) kèm magic header & CRC8
 * - Video giám sát (MediaRecorder lossy): Macro-block Visual Barcode (4x4px blocks) ở góc dưới
 * - Âm thanh: Quét marker định danh trong container/metadata
 */

const MAGIC_PREFIX = 'LCEV:';

export function generateProctoringEvidenceId(examId: string, studentCodeId: string): string {
  const cleanExam = (examId || 'EXAM').replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 8);
  const cleanCode = (studentCodeId || 'USER').replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 8);
  const ts36 = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `LCEV-${cleanExam}-${cleanCode}-${ts36}-${rand}`;
}

function computeCrc8(bytes: Uint8Array): number {
  let crc = 0;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i];
    for (let b = 0; b < 8; b++) {
      crc = (crc & 0x80) !== 0 ? ((crc << 1) ^ 0x07) & 0xff : (crc << 1) & 0xff;
    }
  }
  return crc;
}

function encodePayloadBits(evidenceId: string): number[] {
  const textBytes = new TextEncoder().encode(`${MAGIC_PREFIX}${evidenceId}`);
  const crc = computeCrc8(textBytes);
  const full = new Uint8Array(textBytes.length + 2);
  full[0] = textBytes.length;
  full.set(textBytes, 1);
  full[full.length - 1] = crc;

  const bits: number[] = [];
  for (let i = 0; i < full.length; i++) {
    for (let b = 7; b >= 0; b--) {
      bits.push((full[i] >> b) & 1);
    }
  }
  return bits;
}

function decodePayloadBits(bits: number[]): string | null {
  if (bits.length < 16) return null;
  let len = 0;
  for (let b = 0; b < 8; b++) {
    len = (len << 1) | (bits[b] & 1);
  }
  if (len < MAGIC_PREFIX.length + 4 || len > 80) return null;
  const totalBytes = len + 2;
  if (bits.length < totalBytes * 8) return null;

  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    let val = 0;
    const offset = (i + 1) * 8;
    for (let b = 0; b < 8; b++) {
      val = (val << 1) | (bits[offset + b] & 1);
    }
    bytes[i] = val;
  }

  let expectedCrc = 0;
  const crcOffset = (len + 1) * 8;
  for (let b = 0; b < 8; b++) {
    expectedCrc = (expectedCrc << 1) | (bits[crcOffset + b] & 1);
  }
  if (computeCrc8(bytes) !== expectedCrc) return null;

  const decoded = new TextDecoder().decode(bytes);
  if (!decoded.startsWith(MAGIC_PREFIX)) return null;
  return decoded.slice(MAGIC_PREFIX.length);
}

/**
 * Nhúng mã định danh bằng chứng vào ảnh bằng Block-based LSB (khối 2x2 pixel)
 */
export function embedEvidenceIdInImage(canvas: HTMLCanvasElement, evidenceId: string): string {
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas.toDataURL('image/png');
    const { width, height } = canvas;
    if (width < 64 || height < 64) return canvas.toDataURL('image/png');

    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;
    const bits = encodePayloadBits(evidenceId);

    const blocksPerRow = Math.floor(width / 2);
    const maxBlocks = blocksPerRow * Math.floor(height / 2);
    if (bits.length > maxBlocks) return canvas.toDataURL('image/png');

    for (let i = 0; i < bits.length; i++) {
      const bit = bits[i];
      const bx = (i % blocksPerRow) * 2;
      const by = Math.floor(i / blocksPerRow) * 2;
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          const idx = ((by + dy) * width + (bx + dx)) * 4;
          data[idx + 2] = (data[idx + 2] & 0xfe) | bit; // Blue channel LSB
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
    return canvas.toDataURL('image/png');
  } catch {
    return canvas.toDataURL('image/png');
  }
}

export function extractEvidenceIdFromImageElement(
  source: HTMLImageElement | HTMLCanvasElement
): string | null {
  try {
    const canvas = document.createElement('canvas');
    const width = source instanceof HTMLCanvasElement ? source.width : source.naturalWidth;
    const height = source instanceof HTMLCanvasElement ? source.height : source.naturalHeight;
    if (!width || !height || width < 64 || height < 64) return null;

    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(source, 0, 0);

    const data = ctx.getImageData(0, 0, width, height).data;
    const blocksPerRow = Math.floor(width / 2);
    const maxBits = Math.min(blocksPerRow * Math.floor(height / 2), 82 * 8);
    const bits: number[] = [];

    for (let i = 0; i < maxBits; i++) {
      const bx = (i % blocksPerRow) * 2;
      const by = Math.floor(i / blocksPerRow) * 2;
      let ones = 0;
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          const idx = ((by + dy) * width + (bx + dx)) * 4;
          ones += data[idx + 2] & 1;
        }
      }
      bits.push(ones >= 2 ? 1 : 0);
    }

    return decodePayloadBits(bits);
  } catch {
    return null;
  }
}

/**
 * Vẽ Macro-block Visual Barcode (4x4px) ở góc dưới trái của khung hình video
 * giúp sống sót qua nén mất dữ liệu VP8/VP9/H.264 của MediaRecorder.
 */
export function drawVideoBarcode(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  evidenceId: string
): void {
  const bits = encodePayloadBits(evidenceId);
  const blockSize = 4;
  const cols = Math.min(64, Math.floor((width - 16) / blockSize));
  if (cols < 16) return;

  const rows = Math.ceil(bits.length / cols);
  const startX = 8;
  const startY = Math.max(8, height - rows * blockSize - 8);

  // Nền tham chiếu nhẹ để tăng độ tương phản khi giải mã
  ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.fillRect(startX - 2, startY - 2, cols * blockSize + 4, rows * blockSize + 4);

  for (let i = 0; i < bits.length; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    ctx.fillStyle = bits[i] === 1 ? 'rgba(248, 250, 252, 0.72)' : 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(startX + col * blockSize, startY + row * blockSize, blockSize, blockSize);
  }
}

function readVideoBarcodeFromCanvas(canvas: HTMLCanvasElement): string | null {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const { width, height } = canvas;
  const blockSize = 4;
  const cols = Math.min(64, Math.floor((width - 16) / blockSize));
  if (cols < 16) return null;

  const maxBits = 82 * 8;
  const maxRows = Math.ceil(maxBits / cols);
  const startX = 8;

  // Thử dò ở vị trí chuẩn (bottom-left)
  for (let rowsAttempt = 4; rowsAttempt <= maxRows; rowsAttempt++) {
    const startY = Math.max(8, height - rowsAttempt * blockSize - 8);
    const bits: number[] = [];
    const total = rowsAttempt * cols;
    for (let i = 0; i < total; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const cx = startX + col * blockSize + 1;
      const cy = startY + row * blockSize + 1;
      const px = ctx.getImageData(cx, cy, 2, 2).data;
      let lum = 0;
      for (let p = 0; p < px.length; p += 4) {
        lum += 0.299 * px[p] + 0.587 * px[p + 1] + 0.114 * px[p + 2];
      }
      lum /= 4;
      bits.push(lum >= 128 ? 1 : 0);
    }
    const decoded = decodePayloadBits(bits);
    if (decoded) return decoded;
  }
  return null;
}

export async function extractEvidenceIdFromFile(file: File): Promise<{
  evidenceId: string | null;
  source: 'image' | 'video' | 'audio' | 'unknown';
  detail: string;
}> {
  const mime = (file.type || '').toLowerCase();

  if (mime.startsWith('image/')) {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const id = extractEvidenceIdFromImageElement(img);
        URL.revokeObjectURL(url);
        resolve({
          evidenceId: id,
          source: 'image',
          detail: id
            ? 'Đã giải mã thành công thủy vân Block-LSB từ hình ảnh.'
            : 'Không tìm thấy thủy vân LCEV hợp lệ trong hình ảnh này.',
        });
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve({ evidenceId: null, source: 'image', detail: 'Không thể đọc tệp hình ảnh.' });
      };
      img.src = url;
    });
  }

  if (mime.startsWith('video/')) {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.preload = 'auto';

      const cleanup = () => {
        URL.revokeObjectURL(url);
      };

      video.onloadedmetadata = async () => {
        const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 2;
        const checkpoints = [0.1, 0.3, 0.5, 0.7, 0.9].map((r) => Math.min(duration - 0.05, Math.max(0, duration * r)));
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 480;
        const ctx = canvas.getContext('2d');

        for (const t of checkpoints) {
          await new Promise<void>((resSeek) => {
            const onSeeked = () => {
              video.removeEventListener('seeked', onSeeked);
              resSeek();
            };
            video.addEventListener('seeked', onSeeked);
            video.currentTime = t;
            setTimeout(resSeek, 500);
          });
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const id = readVideoBarcodeFromCanvas(canvas);
            if (id) {
              cleanup();
              resolve({
                evidenceId: id,
                source: 'video',
                detail: 'Đã giải mã thành công Macro-block Visual Barcode từ khung hình video.',
              });
              return;
            }
          }
        }

        cleanup();
        resolve({
          evidenceId: null,
          source: 'video',
          detail: 'Không tìm thấy mã định danh LCEV hợp lệ trong video.',
        });
      };

      video.onerror = () => {
        cleanup();
        resolve({ evidenceId: null, source: 'video', detail: 'Không thể giải mã tệp video.' });
      };

      video.src = url;
    });
  }

  if (mime.startsWith('audio/')) {
    try {
      const buf = await file.slice(0, 1024 * 1024).arrayBuffer();
      const text = new TextDecoder('latin1').decode(buf);
      const match = text.match(/LCEV-[A-Z0-9]+-[A-Z0-9]+-[A-Z0-9]+-[A-Z0-9]+/);
      return {
        evidenceId: match ? match[0] : null,
        source: 'audio',
        detail: match
          ? 'Đã trích xuất mã định danh LCEV từ metadata/luồng âm thanh.'
          : 'Không tìm thấy mã định danh LCEV trong tệp âm thanh.',
      };
    } catch {
      return { evidenceId: null, source: 'audio', detail: 'Lỗi đọc tệp âm thanh.' };
    }
  }

  return {
    evidenceId: null,
    source: 'unknown',
    detail: 'Định dạng tệp chưa được hỗ trợ. Vui lòng chọn Ảnh, Video hoặc Âm thanh.',
  };
}
