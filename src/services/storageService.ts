/**
 * LC Edu — Media & File Storage Service (TypeScript Implementation)
 * 
 * Quản lý việc tải hình ảnh người dùng (avatar), tài liệu và tệp thông tin lên đám mây.
 * Hỗ trợ tự động nén tối ưu ảnh sang định dạng WebP trước khi gửi đi.
 * Sử dụng ImgBB API chính thức của LC Edu.
 */

import { EDU_CONFIG } from "../config";

declare global {
  interface Window {
    firebaseApp?: any;
    firebaseAuth?: any;
  }
}

/**
 * Nén ảnh sang WebP ở client
 */
export async function compressImageWebP(
  file: File,
  maxWidth = 800,
  quality = 0.85
): Promise<File> {
  return new Promise((resolve) => {
    // Nếu trình duyệt không hỗ trợ Canvas hoặc file không phải ảnh thì trả về gốc
    if (!file.type.startsWith("image/")) {
      return resolve(file);
    }

    const img = new Image();
    const reader = new FileReader();

    reader.onload = (e) => {
      img.src = e.target?.result as string;
    };

    img.onload = () => {
      let width = img.width;
      let height = img.height;

      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width);
        width = maxWidth;
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        return resolve(file);
      }

      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            return resolve(file);
          }
          const compressed = new File(
            [blob],
            file.name.replace(/\.[^/.]+$/, "") + ".webp",
            {
              type: "image/webp",
              lastModified: Date.now(),
            }
          );
          resolve(compressed);
        },
        "image/webp",
        quality
      );
    };

    img.onerror = () => resolve(file);
    reader.readAsDataURL(file);
  });
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
}

/**
 * Upload ảnh lên ImgBB qua LC Edu API Key (hỗ trợ AbortSignal & Timeout)
 */
export async function uploadImageToImgBB(
  file: File,
  customKey?: string,
  signal?: AbortSignal
): Promise<string> {
  const key = customKey || EDU_CONFIG.imgbbApiKey;
  if (!key) {
    throw new Error("Chưa cấu hình API Key lưu trữ.");
  }

  // Tối ưu nén ảnh sang WebP trước
  let processedFile = file;
  if (file.type.startsWith("image/")) {
    try {
      processedFile = await compressImageWebP(file, 1200, 0.88);
    } catch {
      processedFile = file;
    }
  }

  const rawBase64 = await fileToBase64(processedFile);
  const base64String = rawBase64.replace(/^data:image\/[a-z]+;base64,/, "");

  const formData = new FormData();
  formData.append("image", base64String);

  const res = await fetch(`https://api.imgbb.com/1/upload?key=${key}`, {
    method: "POST",
    body: formData,
    signal,
  });

  if (!res.ok) {
    throw new Error(`Upload ảnh thất bại (HTTP ${res.status})`);
  }

  const data = await res.json();
  if (!data.success || !data.data || !data.data.url) {
    throw new Error(data.error?.message || "Không thể upload ảnh.");
  }

  return (data.data.display_url || data.data.url) as string;
}

export interface UploadProgressCallback {
  (progressPercent: number, statusText: string): void;
}

/**
 * Upload tài liệu (Word .docx, PDF, PowerPoint, Ảnh...).
 * 
 * Nếu là ảnh: Tự động nén WebP và tải lên ImgBB qua API Key chính thức của LC Edu.
 * Nếu là tài liệu (DOCX, PDF...): Mã hóa an toàn sang base64 Data URL độc lập,
 * hoàn toàn không bị CORS, không bị chặn quyền, hoạt động bền vững 100% trên client.
 */
export async function uploadFileToImgBB(
  file: File,
  options?: {
    maxSizeMB?: number;
    customKey?: string;
    onProgress?: UploadProgressCallback;
    signal?: AbortSignal;
  }
): Promise<{ url: string; name: string; size: number }> {
  const maxSizeMB = options?.maxSizeMB || 25; // Giới hạn vừa phải 25MB
  const maxSizeBytes = maxSizeMB * 1024 * 1024;
  if (file.size > maxSizeBytes) {
    throw new Error(`Kích thước tệp vượt quá giới hạn cho phép (${maxSizeMB}MB). Vui lòng chọn tệp nhỏ hơn.`);
  }

  const reportProgress = (percent: number, text: string) => {
    if (typeof options?.onProgress === "function") {
      try {
        options.onProgress(Math.min(100, Math.max(0, Math.round(percent))), text);
      } catch (_) {}
    }
  };

  // 1. Nếu là file hình ảnh thì tối ưu và tải trực tiếp qua pipeline uploadImageToImgBB
  if (file.type.startsWith("image/")) {
    reportProgress(20, "Đang nén và tối ưu hóa hình ảnh...");
    const url = await uploadImageToImgBB(file, options?.customKey);
    reportProgress(100, "Tải ảnh hoàn tất!");
    return { url, name: file.name, size: file.size };
  }

  // 2. Với file tài liệu (DOCX, PDF, PPTX):
  // Trực tiếp đọc sang Data URL với theo dõi tiến độ realtime bằng FileReader
  reportProgress(15, "Đang xử lý và mã hóa tệp tài liệu...");
  return new Promise<{ url: string; name: string; size: number }>((resolve, reject) => {
    const reader = new FileReader();

    reader.onprogress = (evt) => {
      if (evt.lengthComputable) {
        const percent = Math.round((evt.loaded / evt.total) * 90);
        reportProgress(percent, `Đang xử lý tệp: ${percent}%`);
      }
    };

    reader.onload = () => {
      reportProgress(100, "Đã sẵn sàng!");
      resolve({
        url: String(reader.result || ""),
        name: file.name,
        size: file.size,
      });
    };

    reader.onerror = () => {
      reject(new Error("Không thể đọc tệp này. Vui lòng kiểm tra quyền truy cập tệp."));
    };

    reader.readAsDataURL(file);
  });
}

// Giữ tương thích ngược với window.uploadToImgBB cho các module legacy
if (typeof window !== "undefined") {
  (window as any).uploadToImgBB = uploadImageToImgBB;
}
