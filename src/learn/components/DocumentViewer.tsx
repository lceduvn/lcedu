import React, { useState, useEffect, useRef } from 'react';
import {
  FileText,
  Download,
  ExternalLink,
  Maximize2,
  Minimize2,
  AlertCircle,
  FileCheck,
  Presentation,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Image as ImageIcon,
  Sparkles,
  Globe,
  Layers,
  Layout,
} from 'lucide-react';
import { renderAsync as renderDocxAsync } from 'docx-preview';
import { PptxRenderer } from 'pptx-browser';
import { PdfCanvasViewer } from './PdfCanvasViewer';

export interface DocumentViewerProps {
  fileUrl: string;
  fileName: string;
  fileType: 'pdf' | 'docx' | 'pptx' | 'doc' | 'ppt' | 'image' | 'jpg' | 'jpeg' | 'png' | 'webp' | 'gif' | 'svg';
  className?: string;
  allowDownload?: boolean; // Giáo viên cấp phép học sinh tải về hay không
}

/**
 * Trình đọc và hiển thị trực tiếp file DOCX, PPTX, PDF vào trang
 * Hỗ trợ các công cụ kết xuất:
 * 1. Microsoft Office Online Web Viewer (Trình xem gốc chuẩn xác 100% của Microsoft Word / PowerPoint)
 * 2. Google Docs Viewer (Trình xem gốc chuẩn xác của Google Docs / Google Drive)
 * 3. Phân trang A4 nội bộ (Docx A4 Pagination - chia từng trang A4 riêng biệt, không nối dải)
 */
export const DocumentViewer: React.FC<DocumentViewerProps> = ({
  fileUrl,
  fileName,
  fileType,
  className = '',
  allowDownload = false,
}) => {
  // Chuẩn hóa fileUrl: đảm bảo luôn là chuỗi an toàn kể cả khi nhận nhầm object
  const safeFileUrl = React.useMemo(() => {
    if (!fileUrl) return '';
    if (typeof fileUrl === 'object' && fileUrl !== null) {
      return (fileUrl as any).url || (fileUrl as any).fileUrl || String(fileUrl);
    }
    return String(fileUrl);
  }, [fileUrl]);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Điều khiển PPTX Slide (chế độ direct)
  const [currentSlide, setCurrentSlide] = useState(0);
  const [totalSlides, setTotalSlides] = useState(0);
  const [slideScale, setSlideScale] = useState(1);
  const pptxRendererRef = useRef<PptxRenderer | null>(null);
  const pptxCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Tham chiếu container DOCX
  const docxContainerRef = useRef<HTMLDivElement | null>(null);

  // Điều khiển phóng to / xoay ảnh
  const [imageScale, setImageScale] = useState(1);
  const [imageRotate, setImageRotate] = useState(0);

  const isDataUrl = safeFileUrl.startsWith('data:') || safeFileUrl.startsWith('blob:');

  const normalizedType = (fileType || '').toLowerCase();
  const isPdf = normalizedType === 'pdf';
  const isPptx = normalizedType === 'pptx' || normalizedType === 'ppt';
  const isDocx = normalizedType === 'docx' || normalizedType === 'doc';
  const isImage =
    normalizedType === 'image' ||
    ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg'].includes(normalizedType) ||
    /\.(jpe?g|png|webp|gif|svg)(\?.*)?$/i.test(safeFileUrl);

  // Chọn engine xem tài liệu: 'microsoft' | 'google' | 'direct'
  const [viewEngine, setViewEngine] = useState<'microsoft' | 'google' | 'direct'>(() => {
    if (isImage || isPdf) return 'direct';
    if (!isDataUrl && (isDocx || isPptx)) return 'microsoft';
    return 'direct';
  });

  // Tự động chuyển engine hợp lý nếu url hoặc loại file thay đổi
  useEffect(() => {
    if (isImage || isPdf) {
      setViewEngine('direct');
    } else if (!isDataUrl && (isDocx || isPptx)) {
      setViewEngine('microsoft');
    } else {
      setViewEngine('direct');
    }
  }, [safeFileUrl, normalizedType, isDataUrl, isDocx, isPptx, isPdf, isImage]);

  const toggleFullscreen = () => {
    setIsFullscreen((prev) => !prev);
  };

  // Tạo URL cho các trình đọc đám mây
  const processedOnlineUrl = React.useMemo(() => {
    if (isDataUrl || !safeFileUrl) return '';
    // Nếu là Google Drive link, chuyển thành embed preview
    const gDriveMatch = safeFileUrl.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (gDriveMatch && gDriveMatch[1]) {
      return `https://drive.google.com/file/d/${gDriveMatch[1]}/preview`;
    }
    return safeFileUrl;
  }, [safeFileUrl, isDataUrl]);

  const msOfficeViewerUrl = React.useMemo(() => {
    if (!processedOnlineUrl) return '';
    return `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(processedOnlineUrl)}`;
  }, [processedOnlineUrl]);

  const googleDocsViewerUrl = React.useMemo(() => {
    if (!processedOnlineUrl) return '';
    // Nếu bản thân URL đã là google drive preview thì dùng thẳng
    if (processedOnlineUrl.includes('drive.google.com/file/d/')) {
      return processedOnlineUrl;
    }
    return `https://docs.google.com/viewer?url=${encodeURIComponent(processedOnlineUrl)}&embedded=true`;
  }, [processedOnlineUrl]);

  // 1. Render DOCX phân trang A4 trực tiếp bằng docx-preview (khi chọn direct)
  useEffect(() => {
    if (!isDocx || viewEngine !== 'direct' || !safeFileUrl) return;

    let isCancelled = false;
    setLoading(true);
    setErrorMsg(null);

    const renderDocx = async () => {
      try {
        let arrayBuffer: ArrayBuffer;
        if (safeFileUrl.startsWith('data:')) {
          const base64Data = safeFileUrl.split(',')[1];
          const binaryString = atob(base64Data);
          const len = binaryString.length;
          const bytes = new Uint8Array(len);
          for (let i = 0; i < len; i++) {
            bytes[i] = binaryString.charCodeAt(i);
          }
          arrayBuffer = bytes.buffer;
        } else if (safeFileUrl.startsWith('cloud_chunk:') || safeFileUrl === 'firestore_chunks:originalDocument') {
          // TẢI TRỰC TIẾP TỪ ĐÁM MÂY CLOUD CHUNKS FIRESTORE (HOẠT ĐỘNG TRÊN MỌI THIẾT BỊ)
          const { downloadFileFromCloudChunks } = await import('../../utils/cloudFileStorage');
          const pathId = typeof window !== 'undefined' ? window.location.pathname.split('/').filter(Boolean).pop() || '' : '';
          const isExam = typeof window !== 'undefined' && window.location.pathname.includes('/exam');
          const parentCol = isExam ? 'quizzes' : 'learn_lessons';
          const fullDataUrl = await downloadFileFromCloudChunks(parentCol, pathId, 1);
          const base64Data = fullDataUrl.split(',')[1];
          const binaryString = atob(base64Data);
          const len = binaryString.length;
          const bytes = new Uint8Array(len);
          for (let i = 0; i < len; i++) {
            bytes[i] = binaryString.charCodeAt(i);
          }
          arrayBuffer = bytes.buffer;
        } else if (safeFileUrl.startsWith('idb:')) {
          // Kiểm tra xem bài học/đề thi có chunks đám mây không trước khi fallback
          let resolvedFromCloud = false;
          try {
            const pathId = typeof window !== 'undefined' ? window.location.pathname.split('/').filter(Boolean).pop() || '' : '';
            if (pathId) {
              const { downloadFileFromCloudChunks } = await import('../../utils/cloudFileStorage');
              const isExam = typeof window !== 'undefined' && window.location.pathname.includes('/exam');
              const parentCol = isExam ? 'quizzes' : 'learn_lessons';
              const fullDataUrl = await downloadFileFromCloudChunks(parentCol, pathId, 1);
              if (fullDataUrl && fullDataUrl.startsWith('data:')) {
                const base64Data = fullDataUrl.split(',')[1];
                const binaryString = atob(base64Data);
                const len = binaryString.length;
                const bytes = new Uint8Array(len);
                for (let i = 0; i < len; i++) {
                  bytes[i] = binaryString.charCodeAt(i);
                }
                arrayBuffer = bytes.buffer;
                resolvedFromCloud = true;
              }
            }
          } catch (_) {}

          if (!resolvedFromCloud) {
            // Khôi phục an toàn từ IndexedDB khi là placeholder idb:...
            const { getBlobFromStore } = await import('../../utils/blobStore');
            let cached = await getBlobFromStore(safeFileUrl.replace('idb:', ''));
            if (!cached?.dataUrl) {
              const pathId = typeof window !== 'undefined' ? window.location.pathname.split('/').filter(Boolean).pop() : '';
              if (pathId) {
                cached = await getBlobFromStore(`learn_${pathId}`) || await getBlobFromStore(`exam_${pathId}`);
              }
            }
            if (cached?.dataUrl && cached.dataUrl.startsWith('data:')) {
              const base64Data = cached.dataUrl.split(',')[1];
              const binaryString = atob(base64Data);
              const len = binaryString.length;
              const bytes = new Uint8Array(len);
              for (let i = 0; i < len; i++) {
                bytes[i] = binaryString.charCodeAt(i);
              }
              arrayBuffer = bytes.buffer;
            } else {
              throw new Error('Tệp tài liệu này chưa có sẵn trên đám mây. Vui lòng liên hệ giáo viên để tải lại.');
            }
          }
        } else {
          const res = await fetch(safeFileUrl);
          if (!res.ok) throw new Error(`Không thể tải tệp từ máy chủ (${res.status})`);
          arrayBuffer = await res.arrayBuffer();
        }

        if (isCancelled || !docxContainerRef.current) return;

        docxContainerRef.current.innerHTML = '';
        // Phân tách từng trang rõ ràng, không đè chồng layout
        await renderDocxAsync(arrayBuffer, docxContainerRef.current, undefined, {
          className: 'lc-docx-page',
          inWrapper: true,    // Giữ wrapper chuẩn của docx-preview để nó tự tính toán dòng và block flow
          ignoreWidth: false,
          ignoreHeight: true,  // Không ép cứng chiều cao fixed để chữ, bảng và hình ảnh co giãn tự nhiên không đè lên nhau
          ignoreFonts: false,
          breakPages: true,    // Phân trang tự nhiên
          ignoreLastRenderedPageBreak: true, // Không ép theo page break cũ bị lệch font máy in của Word
          experimental: true,
          useBase64URL: true,
        });

        if (!isCancelled) {
          setLoading(false);
        }
      } catch (err: any) {
        console.error('[DocumentViewer] Lỗi render DOCX phân trang:', err);
        if (!isCancelled) {
          setErrorMsg(err.message || 'Không thể hiển thị tệp DOCX này bằng trình đọc nội bộ.');
          setLoading(false);
        }
      }
    };

    renderDocx();

    return () => {
      isCancelled = true;
    };
  }, [safeFileUrl, isDocx, viewEngine]);

  // 2. Render PPTX trực tiếp bằng PptxRenderer
  useEffect(() => {
    if (!isPptx || viewEngine !== 'direct' || !safeFileUrl) return;

    let isCancelled = false;
    setLoading(true);
    setErrorMsg(null);
    setCurrentSlide(0);

    const renderPptx = async () => {
      try {
        let arrayBuffer: ArrayBuffer;
        if (safeFileUrl.startsWith('data:')) {
          const base64Data = safeFileUrl.split(',')[1];
          const binaryString = atob(base64Data);
          const len = binaryString.length;
          const bytes = new Uint8Array(len);
          for (let i = 0; i < len; i++) {
            bytes[i] = binaryString.charCodeAt(i);
          }
          arrayBuffer = bytes.buffer;
        } else {
          const res = await fetch(safeFileUrl);
          arrayBuffer = await res.arrayBuffer();
        }

        if (isCancelled) return;

        const renderer = new PptxRenderer();
        await renderer.load(arrayBuffer);
        pptxRendererRef.current = renderer;

        const count = renderer.slideCount;
        setTotalSlides(count);

        if (count > 0 && pptxCanvasRef.current && !isCancelled) {
          await renderer.renderSlide(0, pptxCanvasRef.current, 1920);
        }

        if (!isCancelled) {
          setLoading(false);
        }
      } catch (err: any) {
        console.error('[DocumentViewer] Lỗi render PPTX:', err);
        if (!isCancelled) {
          setErrorMsg(err.message || 'Không thể hiển thị tệp trình chiếu PPTX này.');
          setLoading(false);
        }
      }
    };

    renderPptx();

    return () => {
      isCancelled = true;
      if (pptxRendererRef.current) {
        try {
          pptxRendererRef.current.destroy();
        } catch (_) {}
      }
    };
  }, [safeFileUrl, isPptx, viewEngine]);

  // Đổi slide PPTX
  const handleSlideChange = async (index: number) => {
    if (!pptxRendererRef.current || !pptxCanvasRef.current) return;
    if (index < 0 || index >= totalSlides) return;
    try {
      setCurrentSlide(index);
      await pptxRendererRef.current.renderSlide(index, pptxCanvasRef.current, 1920);
    } catch (err) {
      console.error('[DocumentViewer] Lỗi chuyển slide:', err);
    }
  };

  return (
    <div
      className={`rounded-2xl border border-slate-200/90 overflow-hidden bg-white/80 backdrop-blur-md shadow-sm flex flex-col transition-all ${
        isFullscreen
          ? 'fixed top-[54px] inset-x-0 bottom-0 z-40 rounded-none border-none bg-slate-900/95 backdrop-blur-lg flex flex-col'
          : `w-full h-[760px] max-h-[82vh] ${className}`
      }`}
    >
      {/* CSS phân trang A4 chuẩn hoá: Mỗi trang A4 là một tờ giấy trắng riêng biệt, có bóng đổ, cách nhau 28px */}
      <style>{`
        .lc-docx-wrapper,
        .lc-docx-wrapper .docx-wrapper {
          background: transparent !important;
          padding: 32px 16px !important;
          display: flex !important;
          flex-direction: column !important;
          align-items: center !important;
          gap: 28px !important;
          min-height: 100% !important;
          width: 100% !important;
          box-sizing: border-box !important;
        }
        .lc-docx-wrapper section,
        .lc-docx-wrapper .lc-docx-page,
        .lc-docx-wrapper .docx-wrapper > section {
          background: #ffffff !important;
          box-shadow: 0 4px 20px -2px rgba(0, 0, 0, 0.08), 0 2px 6px -1px rgba(0, 0, 0, 0.04) !important;
          border-radius: 4px !important;
          margin: 0 auto 28px auto !important;
          width: 210mm !important;
          max-width: calc(100% - 16px) !important;
          min-height: 297mm !important;
          height: auto !important;
          overflow: visible !important;
          box-sizing: border-box !important;
          border: 1px solid #cbd5e1 !important;
          position: relative !important;
          padding: 20mm 18mm !important;
          display: block !important;
        }
        /* Giữ nguyên cấu trúc văn bản gốc Word, không phá vỡ layout */
        .lc-docx-wrapper table {
          border-collapse: collapse !important;
          max-width: 100% !important;
        }
        .lc-docx-wrapper img {
          max-width: 100% !important;
          height: auto !important;
        }
      `}</style>

      {/* Top Header Thanh công cụ - Nền sáng sang trọng chuẩn LCEdu */}
      <div className={`px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0 border-b ${
        isFullscreen ? 'bg-slate-900/90 backdrop-blur-md text-white border-slate-800' : 'bg-white/80 backdrop-blur-md text-slate-800 border-slate-200/80 shadow-2xs'
      }`}>
        <div className="flex items-center gap-2.5 min-w-0">
          <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
            isFullscreen ? 'bg-slate-800 border-slate-700 text-blue-400' : 'bg-white border-slate-200/90 text-blue-600 shadow-2xs'
          }`}>
            {isPdf ? (
              <FileText className="w-4 h-4 text-rose-500" />
            ) : isPptx ? (
              <Presentation className="w-4 h-4 text-amber-500" />
            ) : isImage ? (
              <ImageIcon className="w-4 h-4 text-emerald-500" />
            ) : (
              <FileCheck className="w-4 h-4 text-blue-600" />
            )}
          </div>
          <div className="min-w-0">
            <h4 className="text-xs sm:text-sm font-bold truncate max-w-xs sm:max-w-md text-slate-900">
              {fileName || (isPdf ? 'Tài liệu PDF' : isPptx ? 'Slide PowerPoint' : isImage ? 'Hình ảnh đề thi' : 'Tài liệu Word')}
            </h4>
            <div className="flex items-center gap-2 mt-0.5">
              <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider ${
                isPdf ? 'bg-rose-50 text-rose-700 border border-rose-200' :
                isPptx ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                'bg-blue-50 text-blue-700 border border-blue-200'
              }`}>
                {fileType ? fileType.toUpperCase() : 'DOC'}
              </span>
              <span className="text-[10px] text-slate-500 font-medium hidden sm:inline">
                {viewEngine === 'microsoft'
                  ? 'Microsoft Office gốc'
                  : viewEngine === 'google'
                  ? 'Google Docs gốc'
                  : isPdf
                  ? 'PDF Canvas HiDPI'
                  : 'Phân trang A4'}
              </span>
            </div>
          </div>
        </div>

        {/* Thanh chọn Engine xem: Microsoft Office | Google Docs | Phân trang A4 / PDF Canvas */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {!isImage && !isDataUrl && (
            <div className={`flex items-center p-0.5 rounded-xl border text-[11px] font-bold ${
              isFullscreen ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200 shadow-2xs'
            }`}>
              {(isDocx || isPptx) && (
                <button
                  type="button"
                  onClick={() => setViewEngine('microsoft')}
                  className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                    viewEngine === 'microsoft'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-blue-600'
                  }`}
                  title="Sử dụng trình đọc gốc Microsoft Office Online (chia trang chuẩn 100%)"
                >
                  <Layout className="w-3.5 h-3.5" />
                  <span>Microsoft Office</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setViewEngine('direct')}
                className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                  viewEngine === 'direct'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-blue-600'
                }`}
                title={isPdf ? 'Trình đọc PDF Canvas HiDPI chống lỗi' : 'Xem phân trang A4 nội bộ'}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>{isPdf ? 'PDF Trực Tiếp' : 'Trang A4'}</span>
              </button>

              <button
                type="button"
                onClick={() => setViewEngine('google')}
                className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                  viewEngine === 'google'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-blue-600'
                }`}
                title="Sử dụng trình đọc gốc Google Docs Viewer"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Google Docs</span>
              </button>
            </div>
          )}

          {/* Thanh chuyển slide PPTX ở chế độ direct */}
          {isPptx && viewEngine === 'direct' && totalSlides > 0 && (
            <div className={`flex items-center px-2 py-1 rounded-xl border text-xs font-semibold gap-1.5 ${
              isFullscreen ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-white border-slate-200 text-slate-700 shadow-2xs'
            }`}>
              <button
                type="button"
                onClick={() => handleSlideChange(currentSlide - 1)}
                disabled={currentSlide <= 0}
                className="p-1 hover:text-blue-600 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                title="Slide trước"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-[11px] font-bold px-1">
                {currentSlide + 1} / {totalSlides}
              </span>
              <button
                type="button"
                onClick={() => handleSlideChange(currentSlide + 1)}
                disabled={currentSlide >= totalSlides - 1}
                className="p-1 hover:text-blue-600 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                title="Slide tiếp theo"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Thu phóng Slide PPTX */}
          {isPptx && viewEngine === 'direct' && (
            <div className={`hidden md:flex items-center p-0.5 rounded-xl border text-xs ${
              isFullscreen ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-white border-slate-200 text-slate-700 shadow-2xs'
            }`}>
              <button
                type="button"
                onClick={() => setSlideScale((s) => Math.max(0.6, s - 0.1))}
                className="p-1.5 hover:text-blue-600 cursor-pointer"
                title="Thu nhỏ"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[10px] font-bold px-1">
                {Math.round(slideScale * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setSlideScale((s) => Math.min(1.8, s + 0.1))}
                className="p-1.5 hover:text-blue-600 cursor-pointer"
                title="Phóng to"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Bộ điều khiển Phóng to / Xoay Hình ảnh */}
          {isImage && (
            <div className={`flex items-center rounded-xl border px-1.5 py-0.5 gap-1 ${
              isFullscreen ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-white border-slate-200 text-slate-700 shadow-2xs'
            }`}>
              <button
                type="button"
                onClick={() => setImageScale((s) => Math.max(0.4, Number((s - 0.15).toFixed(2))))}
                className="p-1.5 hover:text-blue-600 cursor-pointer"
                title="Thu nhỏ ảnh"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setImageScale(1)}
                className="text-[10px] font-bold px-1 hover:text-blue-600 cursor-pointer"
                title="Khôi phục kích thước chuẩn (100%)"
              >
                {Math.round(imageScale * 100)}%
              </button>
              <button
                type="button"
                onClick={() => setImageScale((s) => Math.min(3, Number((s + 0.15).toFixed(2))))}
                className="p-1.5 hover:text-blue-600 cursor-pointer"
                title="Phóng to ảnh"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setImageRotate((r) => (r + 90) % 360)}
                className="p-1.5 hover:text-blue-600 cursor-pointer border-l border-slate-200/80 ml-0.5"
                title="Xoay ảnh 90 độ"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Tải về máy (Chỉ hiển thị khi giáo viên cho phép) */}
          {allowDownload && safeFileUrl && (
            <a
              href={safeFileUrl}
              download={fileName || `tai-lieu.${isPdf ? 'pdf' : isPptx ? 'pptx' : 'docx'}`}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border transition-all cursor-pointer ${
                isFullscreen
                  ? 'bg-slate-800 hover:bg-slate-700 text-white border-slate-700'
                  : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200 shadow-2xs hover:text-blue-600'
              }`}
              title="Tải tệp về máy tính"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden md:inline">Tải về</span>
            </a>
          )}

          {/* Mở tab mới ngoài trình duyệt */}
          {!isDataUrl && safeFileUrl && (
            <a
              href={safeFileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`p-2 rounded-xl transition-all cursor-pointer border ${
                isFullscreen
                  ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                  : 'bg-white hover:bg-slate-50 text-slate-600 border-slate-200 shadow-2xs hover:text-blue-600'
              }`}
              title="Mở tab mới"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          )}

          {/* Toàn màn hình */}
          <button
            type="button"
            onClick={toggleFullscreen}
            className={`p-2 rounded-xl transition-all cursor-pointer border ${
              isFullscreen
                ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                : 'bg-white hover:bg-slate-50 text-slate-600 border-slate-200 shadow-2xs hover:text-blue-600'
            }`}
            title={isFullscreen ? 'Thu nhỏ giao diện' : 'Xem toàn màn hình'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* VÙNG NỘI DUNG CUỘN ĐỘC LẬP BÊN TRONG (Nền sáng thanh lịch, trong suốt nhẹ lộ caro đằng sau) */}
      <div className={`flex-1 w-full min-h-0 relative flex flex-col overflow-hidden ${
        isFullscreen ? 'bg-slate-900/90 backdrop-blur-md' : 'bg-slate-100/60 backdrop-blur-xs'
      }`}>
        {loading && (
          <div className="absolute inset-0 z-20 bg-white/80 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center">
            <div className="w-10 h-10 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mb-3" />
            <p className="text-xs font-semibold text-slate-700">
              Đang chuẩn bị trang tài liệu nguyên bản ({isPdf ? 'PDF' : isPptx ? 'PowerPoint' : 'Word'})...
            </p>
          </div>
        )}

        {errorMsg ? (
          <div className="p-8 text-center bg-white rounded-2xl max-w-md m-auto text-slate-700 border border-slate-200 shadow-sm">
            <AlertCircle className="w-10 h-10 text-rose-500 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-800 mb-1">{errorMsg}</p>
            <p className="text-xs text-slate-500 mb-4">Bạn có thể chọn trình đọc khác ở thanh công cụ hoặc liên hệ giáo viên.</p>
            {allowDownload && safeFileUrl && (
              <a
                href={safeFileUrl}
                download={fileName || 'tai-lieu'}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-xs"
              >
                <Download className="w-4 h-4" />
                <span>Tải tệp về máy</span>
              </a>
            )}
          </div>
        ) : viewEngine === 'microsoft' && !isDataUrl && msOfficeViewerUrl ? (
          /* TRƯỜNG HỢP 1: Trình xem gốc Microsoft Office Online (Word/PPTX phân trang chuẩn 100%) */
          <div className="w-full h-full flex-1 min-h-0 bg-slate-100 flex flex-col">
            <iframe
              src={msOfficeViewerUrl}
              title={fileName || 'Microsoft Office Online Viewer'}
              className="w-full h-full flex-1 border-none bg-white"
              allowFullScreen
            />
          </div>
        ) : viewEngine === 'google' && !isDataUrl && googleDocsViewerUrl ? (
          /* TRƯỜNG HỢP 2: Trình xem gốc Google Docs / Google Drive */
          <div className="w-full h-full flex-1 min-h-0 bg-slate-100 flex flex-col">
            <iframe
              src={googleDocsViewerUrl}
              title={fileName || 'Google Docs Viewer'}
              className="w-full h-full flex-1 border-none bg-white"
              allowFullScreen
            />
          </div>
        ) : isPdf ? (
          /* TRƯỜNG HỢP 3: Tệp PDF - Render sắc nét qua PdfCanvasViewer HiDPI */
          <div className="w-full h-full flex-1 min-h-0 bg-transparent flex flex-col">
            <PdfCanvasViewer
              fileUrl={safeFileUrl}
              fileName={fileName}
              allowDownload={allowDownload}
              className="w-full h-full"
            />
          </div>
        ) : isDocx ? (
          /* TRƯỜNG HỢP 4: Tệp Word DOCX đọc phân trang A4 độc lập từng trang giấy trắng */
          <div className="w-full h-full flex-1 min-h-0 overflow-y-auto overflow-x-hidden flex justify-center">
            <div
              ref={docxContainerRef}
              className="lc-docx-wrapper w-full flex flex-col items-center"
            />
          </div>
        ) : isPptx ? (
          /* TRƯỜNG HỢP 5: Tệp PowerPoint PPTX đọc trực tiếp từng slide sắc nét */
          <div className="w-full h-full flex-1 min-h-0 overflow-auto flex flex-col items-center justify-center p-4">
            <div
              className="relative shadow-md rounded-2xl overflow-hidden bg-white transition-transform duration-200 border border-slate-200"
              style={{
                transform: `scale(${slideScale})`,
                transformOrigin: 'center center',
                maxWidth: '100%',
                maxHeight: '100%',
              }}
            >
              <canvas
                ref={pptxCanvasRef}
                className="block max-w-full max-h-[70vh] w-auto h-auto rounded-xl"
              />
            </div>
          </div>
        ) : isImage ? (
          /* TRƯỜNG HỢP 6: Tệp Hình ảnh (Ảnh chụp đề thi JPG/PNG/WebP) */
          <div className="w-full h-full flex-1 min-h-0 overflow-y-auto p-4 flex flex-col items-center justify-start bg-slate-100/50">
            <div
              className="transition-transform duration-150 inline-block w-full max-w-4xl text-center"
              style={{
                transform: `scale(${imageScale}) rotate(${imageRotate}deg)`,
                transformOrigin: 'top center',
              }}
            >
              <img
                src={safeFileUrl}
                alt={fileName || 'Hình ảnh đề thi'}
                className="max-w-full h-auto rounded-xl shadow-lg border border-slate-200 object-contain mx-auto select-none bg-white"
                loading="lazy"
              />
            </div>
          </div>
        ) : (
          <div className="p-8 text-center bg-white rounded-2xl max-w-md m-auto text-slate-700 border border-slate-200">
            <FileText className="w-10 h-10 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-800">Không hỗ trợ định dạng này</p>
          </div>
        )}
      </div>
    </div>
  );
};
