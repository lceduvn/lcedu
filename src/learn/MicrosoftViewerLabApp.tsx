import React, { useState, useRef } from 'react';
import {
  FileText,
  Upload,
  Globe,
  ExternalLink,
  Info,
  Maximize2,
  Minimize2,
  CheckCircle2,
  AlertCircle,
  FileCheck,
} from 'lucide-react';
import { uploadFileToCloudChunks } from '../utils/cloudFileStorage';

export const MicrosoftViewerLabApp: React.FC = () => {
  const [fileUrl, setFileUrl] = useState<string>('');
  const [fileName, setFileName] = useState<string>('');
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Link mẫu công khai để kiểm thử tức thì
  const sampleFiles = [
    {
      name: 'Mau_On_Tap_Vat_Ly_11.docx',
      url: 'https://calibre-ebook.com/downloads/demos/demo.docx',
      type: 'DOCX',
    },
    {
      name: 'Mau_Slide_Thuyet_Trinh.pptx',
      url: 'https://scholar.harvard.edu/files/torman_personal/files/samplepptx.pptx',
      type: 'PPTX',
    },
  ];

  // Chuyển URL thành Microsoft Office Online Viewer embed link
  const msOfficeViewerUrl = React.useMemo(() => {
    if (!fileUrl) return '';
    // Xử lý Google Drive share link nếu có
    const gDriveMatch = fileUrl.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (gDriveMatch && gDriveMatch[1]) {
      return `https://drive.google.com/file/d/${gDriveMatch[1]}/preview`;
    }
    return `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(fileUrl)}`;
  }, [fileUrl]);

  // Google Docs Viewer fallback
  const googleDocsViewerUrl = React.useMemo(() => {
    if (!fileUrl) return '';
    if (fileUrl.includes('drive.google.com/file/d/')) return fileUrl;
    return `https://docs.google.com/viewer?url=${encodeURIComponent(fileUrl)}&embedded=true`;
  }, [fileUrl]);

  const [engine, setEngine] = useState<'microsoft' | 'google'>('microsoft');

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setIsUploading(true);
    setUploadStatus('Đang đọc và chuẩn bị tệp tin...');

    try {
      // Đọc tệp thành base64 data URL
      const reader = new FileReader();
      reader.onload = async (ev) => {
        const dataUrl = ev.target?.result as string;
        if (!dataUrl) {
          setIsUploading(false);
          setUploadStatus('Lỗi đọc tệp.');
          return;
        }

        try {
          setUploadStatus('Đang lưu trữ lên đám mây Cloud Chunks...');
          const docId = `lab_${Date.now()}`;
          await uploadFileToCloudChunks('learn_lessons', docId, dataUrl, 1);
          setUploadStatus('Lưu trữ đám mây thành công! (Lưu ý: Microsoft Office Web Viewer yêu cầu URL công khai trên Internet để xem trực tiếp)');
        } catch (err: any) {
          console.warn('Lỗi lưu cloud chunks:', err);
        }

        setIsUploading(false);
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      setIsUploading(false);
      setUploadStatus(err.message || 'Lỗi xử lý tệp.');
    }
  };

  return (
    <div className="w-full min-h-[calc(100vh-54px)] p-4 sm:p-6 lg:p-8 flex flex-col font-['Nunito',sans-serif]">
      {/* Header giới thiệu trang Lab */}
      <div className="max-w-6xl mx-auto w-full mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white/80 backdrop-blur-md p-5 rounded-2xl border border-slate-200/90 shadow-2xs">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-200">
                <FileCheck className="w-4 h-4" />
              </div>
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                Phòng Thử Nghiệm Trình Xem Microsoft Office Online
              </h1>
            </div>
            <p className="text-xs text-slate-500">
              Kiểm thử kết xuất tệp Word (.docx) và PowerPoint (.pptx) trực tiếp bằng bộ máy chính thức của Microsoft Office Web Viewer.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-95 disabled:opacity-50"
            >
              <Upload className="w-4 h-4" />
              <span>{isUploading ? 'Đang nạp...' : 'Tải File Từ Máy'}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".docx,.doc,.pptx,.ppt,.xlsx,.xls"
              onChange={handleFileUpload}
              className="hidden"
            />
          </div>
        </div>

        {/* Thanh nhập URL trực tiếp & Mẫu tệp có sẵn */}
        <div className="mt-4 bg-white/80 backdrop-blur-md p-4 rounded-2xl border border-slate-200/90 shadow-2xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                value={fileUrl}
                onChange={(e) => setFileUrl(e.target.value)}
                placeholder="Nhập đường link trực tiếp đến file Word (.docx) hoặc PowerPoint (.pptx) trên mạng..."
                className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50/80 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-500 focus:outline-hidden text-slate-800 font-medium"
              />
              <Globe className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            </div>

            {fileUrl && (
              <button
                type="button"
                onClick={() => setFileUrl('')}
                className="px-3 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 bg-slate-100 rounded-xl cursor-pointer"
              >
                Xóa
              </button>
            )}
          </div>

          {/* Các tệp mẫu kiểm thử nhanh */}
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-slate-600">
            <span className="font-bold text-slate-400 text-[11px] uppercase tracking-wider">Tệp mẫu kiểm thử:</span>
            {sampleFiles.map((sf, idx) => (
              <button
                key={`sf-${idx}`}
                type="button"
                onClick={() => {
                  setFileUrl(sf.url);
                  setFileName(sf.name);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-600 border border-slate-200 text-[11px] font-semibold cursor-pointer transition-all"
              >
                <FileText className="w-3.5 h-3.5 text-blue-500" />
                <span>{sf.name} ({sf.type})</span>
              </button>
            ))}
          </div>

          {uploadStatus && (
            <div className="p-2.5 bg-blue-50/80 rounded-xl border border-blue-200/80 text-[11px] text-blue-800 flex items-center gap-2">
              <Info className="w-4 h-4 text-blue-600 shrink-0" />
              <span>{uploadStatus}</span>
            </div>
          )}
        </div>
      </div>

      {/* Khung kết xuất tài liệu trực tiếp */}
      <div className="max-w-6xl mx-auto w-full flex-1 flex flex-col min-h-[600px]">
        {fileUrl ? (
          <div
            className={`rounded-2xl border border-slate-200/90 overflow-hidden bg-white/80 backdrop-blur-md shadow-sm flex flex-col transition-all ${
              isFullscreen
                ? 'fixed top-[54px] inset-x-0 bottom-0 z-40 rounded-none border-none bg-slate-900/95 backdrop-blur-lg flex flex-col'
                : 'w-full flex-1 min-h-[620px]'
            }`}
          >
            {/* Header trình đọc */}
            <div className="px-4 py-2.5 bg-white/90 backdrop-blur-md border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <FileCheck className="w-4 h-4 text-blue-600 shrink-0" />
                <span className="font-bold text-xs sm:text-sm text-slate-800 truncate">
                  {fileName || 'Tài liệu Microsoft Office'}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                {/* Chọn engine */}
                <div className="flex items-center p-0.5 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setEngine('microsoft')}
                    className={`px-2 py-1 rounded-md transition-all cursor-pointer ${
                      engine === 'microsoft' ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-600 hover:text-blue-600'
                    }`}
                  >
                    Microsoft Office
                  </button>
                  <button
                    type="button"
                    onClick={() => setEngine('google')}
                    className={`px-2 py-1 rounded-md transition-all cursor-pointer ${
                      engine === 'google' ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-600 hover:text-blue-600'
                    }`}
                  >
                    Google Docs
                  </button>
                </div>

                <a
                  href={fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer shadow-2xs"
                  title="Mở tab mới"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>

                <button
                  type="button"
                  onClick={() => setIsFullscreen(!isFullscreen)}
                  className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer shadow-2xs"
                  title={isFullscreen ? 'Thu nhỏ' : 'Toàn màn hình'}
                >
                  {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Iframe trình đọc Microsoft Office / Google Docs */}
            <div className="flex-1 w-full min-h-0 bg-slate-100/50 relative">
              <iframe
                src={engine === 'microsoft' ? msOfficeViewerUrl : googleDocsViewerUrl}
                title={fileName || 'Microsoft Office Viewer'}
                className="w-full h-full border-none bg-white"
                allowFullScreen
              />
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-12 text-center bg-white/60 backdrop-blur-md rounded-2xl border border-slate-200/80 shadow-2xs">
            <div className="w-16 h-16 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4 border border-blue-100">
              <FileText className="w-8 h-8" />
            </div>
            <h3 className="font-extrabold text-slate-800 text-base mb-1">Chưa chọn tệp tin nào để hiển thị</h3>
            <p className="text-xs text-slate-500 max-w-md mb-4 leading-relaxed">
              Hãy chọn một trong các tệp mẫu phía trên hoặc dán đường dẫn file Word (.docx) / PowerPoint (.pptx) để chạy thử nghiệm bằng trình xem chính thức của Microsoft Office Online.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
