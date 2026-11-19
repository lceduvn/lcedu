import React, { useState, useEffect, useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Download,
  AlertCircle,
  FileText,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';

// Thiết lập Global Worker cho PDF.js bằng CDN đồng bộ phiên bản hoặc URL an toàn
if (typeof window !== 'undefined' && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version || '4.10.38'}/pdf.worker.min.mjs`;
}

interface PdfCanvasViewerProps {
  fileUrl: string;
  fileName?: string;
  allowDownload?: boolean;
  className?: string;
}

interface PageThumbnailProps {
  pdfDoc: any;
  pageNum: number;
  isActive: boolean;
  onClick: () => void;
}

const PageThumbnailItem: React.FC<PageThumbnailProps> = ({ pdfDoc, pageNum, isActive, onClick }) => {
  const thumbCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    let isCancelled = false;
    if (!pdfDoc || !thumbCanvasRef.current || rendered) return;

    pdfDoc.getPage(pageNum).then((page: any) => {
      if (isCancelled || !thumbCanvasRef.current) return;
      const canvas = thumbCanvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const viewport = page.getViewport({ scale: 0.22 });
      canvas.width = viewport.width;
      canvas.height = viewport.height;

      page.render({ canvasContext: ctx, viewport }).promise.then(() => {
        if (!isCancelled) setRendered(true);
      }).catch(() => {});
    }).catch(() => {});

    return () => {
      isCancelled = true;
    };
  }, [pdfDoc, pageNum, rendered]);

  return (
    <div
      onClick={onClick}
      className={`group flex flex-col items-center p-2 rounded-xl cursor-pointer transition-all ${
        isActive
          ? 'bg-blue-500/15 border-2 border-blue-500 shadow-sm'
          : 'hover:bg-slate-200/50 border-2 border-transparent'
      }`}
    >
      <div className="w-[100px] h-[130px] bg-white rounded-md shadow-xs border border-slate-200/80 overflow-hidden flex items-center justify-center relative">
        <canvas ref={thumbCanvasRef} className="max-w-full max-h-full object-contain" />
        {!rendered && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-100 text-[10px] text-slate-400 font-bold">
            {pageNum}
          </div>
        )}
      </div>
      <span className={`text-[11px] font-bold mt-1.5 ${isActive ? 'text-blue-600' : 'text-slate-600 group-hover:text-slate-900'}`}>
        Trang {pageNum}
      </span>
    </div>
  );
};

interface PageRowItemProps {
  pdfDoc: any;
  pageNum: number;
  scale: number;
  rotation: number;
  onVisible: (pageNum: number) => void;
}

const PageRowItem: React.FC<PageRowItemProps> = ({ pdfDoc, pageNum, scale, rotation, onVisible }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [rendered, setRendered] = useState(false);
  const renderTaskRef = useRef<any>(null);

  useEffect(() => {
    let isCancelled = false;
    if (!pdfDoc) return;

    const renderPage = async () => {
      try {
        if (renderTaskRef.current) {
          renderTaskRef.current.cancel();
          renderTaskRef.current = null;
        }

        const page = await pdfDoc.getPage(pageNum);
        if (isCancelled || !canvasRef.current) return;

        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const pixelRatio = window.devicePixelRatio || 1;
        const viewport = page.getViewport({ scale: scale * pixelRatio, rotation });

        canvas.width = viewport.width;
        canvas.height = viewport.height;
        canvas.style.width = `${viewport.width / pixelRatio}px`;
        canvas.style.height = `${viewport.height / pixelRatio}px`;

        const renderContext = {
          canvasContext: ctx,
          viewport: viewport,
        };

        const renderTask = page.render(renderContext);
        renderTaskRef.current = renderTask;
        await renderTask.promise;
        if (!isCancelled) setRendered(true);
      } catch (err: any) {
        if (err?.name !== 'RenderingCancelledException') {
          console.error(`[PdfCanvasViewer] Lỗi render trang ${pageNum}:`, err);
        }
      }
    };

    renderPage();

    return () => {
      isCancelled = true;
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }
    };
  }, [pdfDoc, pageNum, scale, rotation]);

  // Observer để phát hiện trang đang nằm trong tầm nhìn
  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.4) {
          onVisible(pageNum);
        }
      },
      { threshold: [0.4] }
    );

    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [pageNum, onVisible]);

  return (
    <div
      ref={containerRef}
      id={`pdf-page-row-${pageNum}`}
      className="my-4 flex flex-col items-center justify-center shrink-0"
    >
      <div className="bg-white rounded-md shadow-md border border-slate-300/80 overflow-hidden relative">
        <canvas ref={canvasRef} className="block max-w-none" />
        {!rendered && (
          <div className="w-[595px] h-[842px] max-w-full flex items-center justify-center bg-slate-50 text-xs text-slate-400">
            Đang tải trang {pageNum}...
          </div>
        )}
      </div>
      <div className="text-[11px] font-bold text-slate-500 mt-2">
        - Trang {pageNum} -
      </div>
    </div>
  );
};

export const PdfCanvasViewer: React.FC<PdfCanvasViewerProps> = ({
  fileUrl,
  fileName,
  allowDownload = false,
  className = '',
}) => {
  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [numPages, setNumPages] = useState<number>(0);
  const [scale, setScale] = useState<number>(1.25);
  const [rotation, setRotation] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showSidebar, setShowSidebar] = useState<boolean>(true);
  const [pageInput, setPageInput] = useState<string>('1');

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  // 1. Tải tài liệu PDF từ URL (hoặc Base64 / Cloud Chunks / Blob)
  useEffect(() => {
    let isCancelled = false;
    setLoading(true);
    setErrorMsg(null);
    setPdfDoc(null);
    setCurrentPage(1);
    setPageInput('1');

    const loadPdf = async () => {
      try {
        if (!fileUrl) {
          throw new Error('Đường dẫn tệp PDF không hợp lệ.');
        }

        let loadingTask: any;

        if (fileUrl.startsWith('data:')) {
          const base64Data = fileUrl.split(',')[1];
          const binaryString = atob(base64Data);
          const len = binaryString.length;
          const bytes = new Uint8Array(len);
          for (let i = 0; i < len; i++) {
            bytes[i] = binaryString.charCodeAt(i);
          }
          loadingTask = pdfjsLib.getDocument({ data: bytes });
        } else if (fileUrl.startsWith('cloud_chunk:') || fileUrl === 'firestore_chunks:originalDocument') {
          const { downloadFileFromCloudChunks } = await import('../../utils/cloudFileStorage');
          const pathId = typeof window !== 'undefined' ? window.location.pathname.split('/').filter(Boolean).pop() || '' : '';
          const isExam = typeof window !== 'undefined' && window.location.pathname.includes('/exam');
          const parentCol = isExam ? 'quizzes' : 'learn_lessons';
          const fullDataUrl = await downloadFileFromCloudChunks(parentCol, pathId, 1);
          if (!fullDataUrl || !fullDataUrl.startsWith('data:')) {
            throw new Error('Không thể nạp dữ liệu PDF từ đám mây.');
          }
          const base64Data = fullDataUrl.split(',')[1];
          const binaryString = atob(base64Data);
          const len = binaryString.length;
          const bytes = new Uint8Array(len);
          for (let i = 0; i < len; i++) {
            bytes[i] = binaryString.charCodeAt(i);
          }
          loadingTask = pdfjsLib.getDocument({ data: bytes });
        } else if (fileUrl.startsWith('idb:')) {
          const { getBlobFromStore } = await import('../../utils/blobStore');
          let cached = await getBlobFromStore(fileUrl.replace('idb:', ''));
          if (!cached?.dataUrl) {
            const pathId = typeof window !== 'undefined' ? window.location.pathname.split('/').filter(Boolean).pop() : '';
            if (pathId) {
              cached = (await getBlobFromStore(`learn_${pathId}`)) || (await getBlobFromStore(`exam_${pathId}`));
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
            loadingTask = pdfjsLib.getDocument({ data: bytes });
          } else {
            throw new Error('Tệp PDF chưa được lưu trữ trực tuyến.');
          }
        } else {
          loadingTask = pdfjsLib.getDocument({
            url: fileUrl,
            cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/cmaps/',
            cMapPacked: true,
          });
        }

        const doc = await loadingTask.promise;
        if (isCancelled) return;

        setPdfDoc(doc);
        setNumPages(doc.numPages);
        setLoading(false);
      } catch (err: any) {
        console.error('[PdfCanvasViewer] Lỗi tải tài liệu PDF:', err);
        if (!isCancelled) {
          setErrorMsg(err.message || 'Không thể mở tệp PDF. Tệp có thể bị hỏng hoặc máy chủ từ chối kết nối.');
          setLoading(false);
        }
      }
    };

    loadPdf();

    return () => {
      isCancelled = true;
    };
  }, [fileUrl]);

  // Cuộn đến trang được chọn
  const scrollToPage = (p: number) => {
    if (p < 1 || p > numPages) return;
    setCurrentPage(p);
    setPageInput(String(p));
    const targetEl = document.getElementById(`pdf-page-row-${p}`);
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handlePageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const p = parseInt(pageInput, 10);
    if (!isNaN(p) && p >= 1 && p <= numPages) {
      scrollToPage(p);
    } else {
      setPageInput(String(currentPage));
    }
  };

  const handleZoomIn = () => {
    setScale((prev) => Math.min(3.0, Number((prev + 0.15).toFixed(2))));
  };

  const handleZoomOut = () => {
    setScale((prev) => Math.max(0.5, Number((prev - 0.15).toFixed(2))));
  };

  const handleFitWidth = () => {
    if (scrollContainerRef.current) {
      const containerWidth = scrollContainerRef.current.clientWidth - (showSidebar ? 190 : 60);
      const targetScale = Math.min(2.5, Math.max(0.6, containerWidth / 640));
      setScale(Number(targetScale.toFixed(2)));
    }
  };

  const handleRotate = () => {
    setRotation((prev) => (prev + 90) % 360);
  };

  return (
    <div className={`flex flex-col h-full w-full select-none bg-slate-100/75 backdrop-blur-md ${className}`}>
      {/* Sub-toolbar tinh tế cho PDF Renderer: Nền sáng bán trong suốt */}
      <div className="flex items-center justify-between px-3.5 py-2 bg-white/80 backdrop-blur-md border-b border-slate-200/80 text-slate-700 text-xs shrink-0 flex-wrap gap-2 shadow-2xs">
        {/* Nút bật/tắt mục lục thumbnail bên trái & điều hướng trang */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSidebar(!showSidebar)}
            className={`p-1.5 rounded-lg border transition-all cursor-pointer flex items-center gap-1.5 ${
              showSidebar
                ? 'bg-blue-50 border-blue-200 text-blue-600'
                : 'bg-white border-slate-200 text-slate-600 hover:text-blue-600 shadow-2xs'
            }`}
            title={showSidebar ? 'Ẩn thanh trang tổng thể' : 'Hiện thanh trang tổng thể bên trái'}
          >
            {showSidebar ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
            <span className="hidden sm:inline font-bold text-[11px]">Trang</span>
          </button>

          <div className="h-4 w-px bg-slate-200" />

          {/* Bộ nhảy trang */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => scrollToPage(currentPage - 1)}
              disabled={currentPage <= 1 || loading}
              className="p-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors shadow-2xs"
              title="Trang trước"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>

            <form onSubmit={handlePageSubmit} className="flex items-center gap-1">
              <input
                type="text"
                value={pageInput}
                onChange={(e) => setPageInput(e.target.value)}
                onBlur={() => setPageInput(String(currentPage))}
                disabled={loading || numPages <= 0}
                className="w-10 text-center py-0.5 bg-white border border-slate-300 rounded-lg text-slate-800 font-bold focus:outline-hidden focus:border-blue-500 shadow-2xs text-xs"
              />
              <span className="text-slate-500 font-bold text-xs">/ {numPages || 1}</span>
            </form>

            <button
              type="button"
              onClick={() => scrollToPage(currentPage + 1)}
              disabled={currentPage >= numPages || loading}
              className="p-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors shadow-2xs"
              title="Trang tiếp"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Bộ thu phóng & Xoay */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleZoomOut}
            disabled={loading}
            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer shadow-2xs transition-colors"
            title="Thu nhỏ"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>

          <span className="text-[11px] font-bold px-1.5 min-w-[42px] text-center text-slate-700">
            {Math.round(scale * 100)}%
          </span>

          <button
            type="button"
            onClick={handleZoomIn}
            disabled={loading}
            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer shadow-2xs transition-colors"
            title="Phóng to"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleFitWidth}
            disabled={loading}
            className="px-2.5 py-1 text-[11px] font-bold rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer shadow-2xs transition-colors"
            title="Vừa chiều rộng"
          >
            Vừa rộng
          </button>

          <button
            type="button"
            onClick={handleRotate}
            disabled={loading}
            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer shadow-2xs transition-colors ml-0.5"
            title="Xoay 90 độ"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Thân chính: Bên trái là Thanh Thumbnail, Bên phải là Khung Lướt Trang Cuộn Liên Tục */}
      <div className="flex-1 w-full min-h-0 flex overflow-hidden relative">
        {/* Cột trái: Thanh tổng thể các trang (Sidebar Thumbnails) */}
        {showSidebar && numPages > 0 && (
          <aside className="w-[145px] sm:w-[160px] shrink-0 h-full border-r border-slate-200/80 bg-slate-50/70 backdrop-blur-md overflow-y-auto p-2.5 space-y-2 select-none">
            <div className="text-[10px] uppercase font-black tracking-wider text-slate-400 px-1 mb-1">
              Mục lục trang ({numPages})
            </div>
            {Array.from({ length: numPages }, (_, i) => i + 1).map((p) => (
              <PageThumbnailItem
                key={`thumb-${p}`}
                pdfDoc={pdfDoc}
                pageNum={p}
                isActive={currentPage === p}
                onClick={() => scrollToPage(p)}
              />
            ))}
          </aside>
        )}

        {/* Khung cuộn dọc hiển thị các trang PDF liên tục */}
        <main
          ref={scrollContainerRef}
          className="flex-1 w-full h-full overflow-y-auto overflow-x-auto p-4 sm:p-8 flex flex-col items-center bg-slate-200/40 backdrop-blur-xs relative"
        >
          {loading && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-white/70 backdrop-blur-sm">
              <div className="w-9 h-9 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mb-3" />
              <span className="text-xs font-bold text-slate-700">Đang chuẩn bị trang PDF sắc nét...</span>
            </div>
          )}

          {errorMsg ? (
            <div className="m-auto max-w-sm p-6 text-center bg-white border border-slate-200 rounded-2xl text-slate-700 shadow-md">
              <AlertCircle className="w-10 h-10 text-rose-500 mx-auto mb-2" />
              <p className="text-sm font-bold text-rose-600 mb-1">Không thể kết xuất PDF trực tiếp</p>
              <p className="text-xs text-slate-500 mb-4">{errorMsg}</p>
              {allowDownload && fileUrl && (
                <a
                  href={fileUrl}
                  download={fileName || 'tai-lieu.pdf'}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Tải tệp PDF</span>
                </a>
              )}
            </div>
          ) : (
            pdfDoc &&
            Array.from({ length: numPages }, (_, i) => i + 1).map((p) => (
              <PageRowItem
                key={`row-page-${p}`}
                pdfDoc={pdfDoc}
                pageNum={p}
                scale={scale}
                rotation={rotation}
                onVisible={(visiblePage) => {
                  setCurrentPage(visiblePage);
                  setPageInput(String(visiblePage));
                }}
              />
            ))
          )}
        </main>
      </div>
    </div>
  );
};
