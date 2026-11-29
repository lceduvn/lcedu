import React, { useState, useEffect, useRef } from 'react';
import type { LearnLesson, LearnContentBlock, LearnContentType, AttachedExamConfig } from './types';
import { fetchLessonById, saveLearnLesson, generateShortLearnId } from './services/learnService';
import { uploadFileToImgBB } from '../services/storageService';
import { extractFileContent, convertRawDocumentToLessonBlocks } from './services/learnAiService';
import { LearnBlockRenderer } from './components/LearnBlockRenderer';
import { DocumentViewer } from './components/DocumentViewer';
import { LessonOutlineSidebar } from './components/LessonOutlineSidebar';
import { CopilotInspectorDrawer } from './components/CopilotInspectorDrawer';
import { LCRichEditor } from '../components/LCRichEditor';
import {
  ArrowLeft,
  Save,
  Sparkles,
  Upload,
  Plus,
  Trash2,
  MoveUp,
  MoveDown,
  Eye,
  Type,
  Code,
  Image as ImageIcon,
  Video,
  Volume2,
  Table as TableIcon,
  HelpCircle,
  FileText,
  Activity,
  Check,
  ChevronDown,
  Wand2,
  Bot,
  Paperclip,
  FileCheck,
  LayoutTemplate,
  SlidersHorizontal,
  Layers,
  Settings2,
  Share2,
  FileCode,
  AlertCircle,
  BookOpen,
  Info,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
} from 'lucide-react';

export const TeacherLearnEditorApp: React.FC = () => {
  // Trạng thái bài học (Khởi tạo trống theo quy chuẩn cấm dữ liệu ảo)
  const [lessonId, setLessonId] = useState<string>('');
  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [subject, setSubject] = useState<string>('Toán học');
  const [grade, setGrade] = useState<string>('12');
  const [schoolYear, setSchoolYear] = useState<string>('');
  const [blocks, setBlocks] = useState<LearnContentBlock[]>([]);

  // Trạng thái tệp gốc đính kèm (PDF / DOCX)
  const [originalDocument, setOriginalDocument] = useState<{
    fileUrl: string;
    fileName: string;
    fileType: 'pdf' | 'docx' | 'pptx' | 'doc' | 'ppt';
    fileSize?: number;
    displayMode: 'embed' | 'blocks' | 'both';
    allowDownload?: boolean;
  } | null>(null);
  const [allowDownload, setAllowDownload] = useState<boolean>(false);

  // Trạng thái bài tập liên kết từ /exam
  const [attachedExams, setAttachedExams] = useState<AttachedExamConfig[]>([]);

  // Trạng thái UI & layout
  const [activeTab, setActiveTab] = useState<'editor' | 'preview'>('editor');
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const [isLeftSidebarOpen, setIsLeftSidebarOpen] = useState<boolean>(true);
  const [isRightDrawerOpen, setIsRightDrawerOpen] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // AI Modal & Processing
  const [isAiModalOpen, setIsAiModalOpen] = useState<boolean>(false);
  const [aiRawInput, setAiRawInput] = useState<string>('');
  const [isProcessingAi, setIsProcessingAi] = useState<boolean>(false);
  const [isUploadingDoc, setIsUploadingDoc] = useState<boolean>(false);
  const [docUploadProgress, setDocUploadProgress] = useState<{ percent: number; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const directDocInputRef = useRef<HTMLInputElement | null>(null);

  // Đọc params nếu đang sửa bài cũ
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const id = urlParams.get('id');
    if (id) {
      setLessonId(id);
      fetchLessonById(id).then((l) => {
        if (l) {
          setTitle(l.title);
          setDescription(l.description || '');
          setSubject(l.subject || 'Toán học');
          setGrade(l.grade || '12');
          setSchoolYear(l.schoolYear || '');
          setBlocks(l.blocks || []);
          if (l.originalDocument) {
            setOriginalDocument(l.originalDocument);
          }
          if (l.attachedExams) {
            setAttachedExams(l.attachedExams);
          }
        }
      });
    }
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleBack = () => {
    if (typeof window !== 'undefined' && (window as any).navigateToPath) {
      (window as any).navigateToPath('/teacher/learn');
    } else {
      window.location.href = '/teacher/learn';
    }
  };

  // Quản lý block
  const handleAddBlock = (type: LearnContentType) => {
    const newBlock: LearnContentBlock = {
      id: `b-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type,
      content:
        type === 'heading'
          ? 'Tiêu đề mục mới'
          : type === 'latex'
          ? '\\lim_{x \\to 0} \\frac{\\sin x}{x} = 1'
          : type === 'latex-plot'
          ? 'y = sin(x)'
          : type === 'table'
          ? '| Cột 1 | Cột 2 | Cột 3 |\n| :--- | :--- | :--- |\n| Dữ liệu A | Dữ liệu B | Dữ liệu C |'
          : type === 'callout'
          ? 'Đây là nội dung lưu ý quan trọng dành cho học sinh.'
          : type === 'image'
          ? 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=800'
          : type === 'video'
          ? 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
          : type === 'audio'
          ? 'https://actions.google.com/sounds/v1/water/rain_heavy.ogg'
          : 'Nội dung đoạn văn bản mới...',
      level: type === 'heading' ? 2 : undefined,
      caption: type === 'latex-plot' ? 'Hình vẽ minh họa bằng mã LaTeX' : undefined,
      calloutType: type === 'callout' ? 'note' : undefined,
    };
    setBlocks((prev) => [...prev, newBlock]);
    setActiveBlockId(newBlock.id);
  };

  const handleUpdateBlock = (id: string, updates: Partial<LearnContentBlock>) => {
    setBlocks((prev) => prev.map((b) => (b.id === id ? { ...b, ...updates } : b)));
  };

  const handleRemoveBlock = (id: string) => {
    setBlocks((prev) => prev.filter((b) => b.id !== id));
    if (activeBlockId === id) setActiveBlockId(null);
  };

  const handleMoveBlock = (index: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= blocks.length) return;
    const newArr = [...blocks];
    const [moved] = newArr.splice(index, 1);
    newArr.splice(targetIdx, 0, moved);
    setBlocks(newArr);
  };

  const handleSelectBlockFromOutline = (id: string) => {
    setActiveBlockId(id);
    const el = document.getElementById(`editor-block-${id}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  // Lưu bài học
  const handleSave = async () => {
    if (!title.trim()) {
      showToast('Vui lòng nhập tiêu đề bài học!');
      return;
    }

    setSaving(true);
    try {
      let rawUser: any = null;
      try {
        const u = localStorage.getItem('nd_user');
        if (u) rawUser = JSON.parse(u);
      } catch (_) {}

      const currentActiveId = lessonId || generateShortLearnId();
      const lessonData: LearnLesson = {
        id: currentActiveId,
        title: title.trim(),
        description: description.trim(),
        subject,
        grade,
        schoolYear: schoolYear.trim() || undefined,
        authorCodeId: rawUser?.codeId || rawUser?.uid || 'teacher_code',
        authorName: rawUser?.name || rawUser?.displayName || 'Thầy Cô Giáo',
        authorLcid: rawUser?.lcid || 'teacher',
        isPublic: true,
        blocks,
        originalDocument: originalDocument || undefined,
        allowDownload,
        attachedExams: attachedExams.length > 0 ? attachedExams : undefined,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      const savedId = await saveLearnLesson(lessonData);
      setLessonId(savedId);
      showToast('Đã lưu bài học');
    } catch (err) {
      console.error('Lỗi khi lưu bài học:', err);
      showToast('Có lỗi xảy ra khi lưu bài.');
    } finally {
      setSaving(false);
    }
  };

  // AI Chuyển đổi tệp Docx / PPTX / PDF
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessingAi(true);
    try {
      showToast(`Đang đọc tệp ${file.name}...`);
      const extractedText = await extractFileContent(file);
      setAiRawInput(extractedText);
      showToast('Đã đọc nội dung tệp. Bấm "Chuyển đổi" để hoàn tất.');
    } catch (err: any) {
      console.error('Lỗi đọc tệp:', err);
      showToast(err.message || 'Không thể đọc tệp này.');
    } finally {
      setIsProcessingAi(false);
    }
  };

  const handleRunAiConvert = async () => {
    if (!aiRawInput.trim()) {
      showToast('Vui lòng dán nội dung hoặc tải tệp tài liệu trước!');
      return;
    }

    setIsProcessingAi(true);
    try {
      showToast('Đang phân tích nội dung bài học...');
      const res = await convertRawDocumentToLessonBlocks(aiRawInput);
      setTitle(res.title);
      setDescription(res.description);
      setSubject(res.subject);
      setGrade(res.grade);
      setBlocks(res.blocks);
      setIsAiModalOpen(false);
      showToast('Chuyển đổi thành công!');
    } catch (err) {
      console.error('Lỗi AI:', err);
      showToast('Quá trình chuyển đổi gặp sự cố.');
    } finally {
      setIsProcessingAi(false);
    }
  };

  const handleInsertPlotFromDrawer = (code: string, caption: string) => {
    const newBlock: LearnContentBlock = {
      id: `b-plot-${Date.now()}`,
      type: 'latex-plot',
      content: code,
      caption: caption,
      latexDiagramType: 'function-plot',
    };
    setBlocks((prev) => [...prev, newBlock]);
    showToast('Đã chèn đồ thị vào bài học');
  };

  // Tạo chuỗi JSON biểu diễn toàn bộ bài học hiện tại
  const currentLessonJson = JSON.stringify(
    {
      title,
      description,
      subject,
      grade,
      blocks,
      originalDocument: originalDocument || undefined,
      attachedExams: attachedExams.length > 0 ? attachedExams : undefined,
    },
    null,
    2
  );

  // Áp dụng mã JSON mới khi chỉnh sửa từ Tab JSON
  const handleApplyLessonJson = (newJsonString: string) => {
    try {
      const parsed = JSON.parse(newJsonString);
      if (parsed.title) setTitle(parsed.title);
      if (parsed.description !== undefined) setDescription(parsed.description);
      if (parsed.subject) setSubject(parsed.subject);
      if (parsed.grade) setGrade(parsed.grade);
      if (Array.isArray(parsed.blocks)) {
        setBlocks(
          parsed.blocks.map((b: any, idx: number) => ({
            ...b,
            id: b.id || `b-${Date.now()}-${idx}`,
          }))
        );
      }
      if (parsed.originalDocument !== undefined) setOriginalDocument(parsed.originalDocument);
      if (Array.isArray(parsed.attachedExams)) setAttachedExams(parsed.attachedExams);
      showToast('Đã nạp bài học từ mã JSON');
    } catch (err: any) {
      showToast(err.message || 'Mã JSON không hợp lệ.');
    }
  };

  return (
    <div className="h-full w-full flex flex-col bg-transparent text-slate-800 font-sans overflow-hidden select-none">
      {/* Toast thông báo cao cấp */}
      {toastMessage && (
        <div className="fixed top-16 right-5 z-50 bg-slate-900/95 text-white px-4 py-2.5 rounded-2xl text-xs font-semibold shadow-2xl border border-slate-700 flex items-center gap-2.5 backdrop-blur-md animate-fade-in">
          <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
            <Check className="w-3 h-3 stroke-[3]" />
          </div>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Header thanh công cụ studio - Cố định không lướt */}
      <header className="shrink-0 bg-white/95 backdrop-blur-md border-b border-slate-200/90 px-4 sm:px-6 py-2 shadow-2xs z-30 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={handleBack}
            aria-label="Quay lại danh sách bài giảng"
            className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 active:scale-95 transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setIsLeftSidebarOpen((prev) => !prev)}
            aria-label={isLeftSidebarOpen ? 'Thu gọn mục lục' : 'Mở mục lục'}
            className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 transition-all cursor-pointer"
            title="Đóng/Mở thanh mục lục và cấu trúc khối"
          >
            {isLeftSidebarOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
          </button>

          <div className="min-w-0 flex items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-blue-50 text-blue-700 border border-blue-200 uppercase tracking-wider shrink-0">
              Docx Studio
            </span>
            {lessonId && (
              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-mono text-[11px] font-bold shrink-0">
                #{lessonId}
              </span>
            )}
            <h1 className="text-xs sm:text-sm font-extrabold text-slate-900 truncate max-w-xs sm:max-w-md">
              {title || 'Bài giảng chưa đặt tên'}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Bộ chuyển đổi tab Soạn thảo / Xem trước A4 */}
          <div className="flex bg-slate-100 p-0.5 rounded-xl border border-slate-200 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveTab('editor')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                activeTab === 'editor' ? 'bg-white text-blue-600 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Soạn thảo
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('preview')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                activeTab === 'preview' ? 'bg-white text-blue-600 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Xem trước A4
            </button>
          </div>

          {/* Nút Toggle Inspector / AI Drawer */}
          <button
            type="button"
            onClick={() => setIsRightDrawerOpen((prev) => !prev)}
            aria-label="Mở Trợ lý AI và Studio Đồ Thị"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
              isRightDrawerOpen
                ? 'bg-indigo-50 border-indigo-300 text-indigo-700 shadow-2xs'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-600 animate-pulse" />
            <span className="hidden sm:inline">AI Copilot</span>
          </button>

          {/* Nút Xuất bản / Đăng bài */}
          <button
            type="button"
            onClick={async () => {
              if (!title.trim()) {
                showToast('Vui lòng nhập tiêu đề bài học trước khi đăng!');
                return;
              }
              setSaving(true);
              try {
                let rawUser: any = null;
                try {
                  const u = localStorage.getItem('nd_user');
                  if (u) rawUser = JSON.parse(u);
                } catch (_) {}

                const currentId = lessonId || generateShortLearnId();
                const lessonData: LearnLesson = {
                  id: currentId,
                  title: title.trim(),
                  description: description.trim(),
                  subject,
                  grade,
                  schoolYear: schoolYear.trim() || undefined,
                  authorCodeId: rawUser?.codeId || rawUser?.uid || 'teacher_code',
                  authorName: rawUser?.name || rawUser?.displayName || 'Thầy Cô Giáo',
                  authorLcid: rawUser?.lcid || 'teacher',
                  isPublic: true,
                  blocks,
                  originalDocument: originalDocument || undefined,
                  attachedExams: attachedExams.length > 0 ? attachedExams : undefined,
                  createdAt: Date.now(),
                  updatedAt: Date.now(),
                };

                const savedId = await saveLearnLesson(lessonData);
                setLessonId(savedId);
                showToast('Đã đăng bài học');
                // Chuyển hướng hoặc mở trang bài học để xem ngay
                setTimeout(() => {
                  if (typeof window !== 'undefined' && (window as any).navigateToPath) {
                    (window as any).navigateToPath(`/learn/${savedId}`);
                  } else {
                    window.location.href = `/learn/${savedId}`;
                  }
                }, 800);
              } catch (e: any) {
                console.error('Lỗi khi đăng bài:', e);
                showToast(e.message || 'Lỗi khi đăng bài.');
              } finally {
                setSaving(false);
              }
            }}
            disabled={saving}
            aria-label="Đăng bài học lên thư viện"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-xs hover:-translate-y-0.5 active:scale-95 transition-all cursor-pointer"
            title="Đăng bài học và mở trang xem chi tiết của học sinh"
          >
            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>{saving ? 'Đang xử lý...' : 'Đăng bài'}</span>
          </button>

          {/* Nút bật/tắt Cho phép học sinh In / Xuất PDF */}
          <label
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer hover:bg-slate-50 select-none"
            title="Cho phép học sinh sử dụng nút In / Xuất PDF ở chế độ bài học Canvas"
          >
            <input
              type="checkbox"
              checked={allowDownload}
              onChange={(e) => setAllowDownload(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="hidden sm:inline">Cho phép In / PDF</span>
          </label>

          {/* Nút Lưu Bản Nháp */}
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            aria-label="Lưu bản nháp"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-xs hover:-translate-y-0.5 active:scale-95 transition-all cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Đang lưu...' : 'Lưu nháp'}</span>
          </button>
        </div>
      </header>

      {/* Main Studio 3-Column Workspace: Khung Cố Định, Cuộn Nội Bộ */}
      <div className="flex-1 w-full overflow-hidden flex select-text">
        {/* CỘT 1: OUTLINE & KHỐI NAVIGATOR (TRÁI) */}
        {isLeftSidebarOpen && (
          <LessonOutlineSidebar
            blocks={blocks}
            activeBlockId={activeBlockId}
            onSelectBlock={handleSelectBlockFromOutline}
            originalDocument={originalDocument}
            onUploadDoc={() => directDocInputRef.current?.click()}
            isUploadingDoc={isUploadingDoc}
            uploadProgress={docUploadProgress}
            onAttachUrl={(rawUrl: string) => {
              const url = rawUrl.trim();
              if (!url) return;
              const lower = url.toLowerCase();
              let fType: 'pdf' | 'docx' | 'pptx' | 'doc' | 'ppt' = 'docx';
              if (lower.includes('.pdf') || lower.includes('/pdf')) fType = 'pdf';
              else if (lower.includes('.pptx') || lower.includes('.ppt')) fType = 'pptx';
              else if (lower.includes('.doc')) fType = 'docx';
              
              let name = 'Tài liệu trực tuyến';
              try {
                const uObj = new URL(url);
                const last = uObj.pathname.split('/').filter(Boolean).pop();
                if (last && last.includes('.')) name = decodeURIComponent(last);
              } catch (_) {}

              setOriginalDocument({
                fileUrl: url,
                fileName: name,
                fileType: fType,
                displayMode: 'both',
                allowDownload: false,
              });
              showToast('Đã đính kèm liên kết tài liệu thành công!');
            }}
            onRemoveDoc={() => setOriginalDocument(null)}
            onChangeDisplayMode={(mode) => {
              if (originalDocument) {
                setOriginalDocument({ ...originalDocument, displayMode: mode });
              }
            }}
            onToggleAllowDownload={(allowed) => {
              if (originalDocument) {
                setOriginalDocument({ ...originalDocument, allowDownload: allowed });
              }
            }}
          />
        )}

        {/* CỘT 2: KHUNG CANVAS TỜ GIẤY WORD A4 (GIỮA - CUỘN ĐỘC LẬP) */}
        <main className="flex-1 h-full overflow-y-auto px-4 py-6 flex flex-col items-center">
          <div className="w-full max-w-4xl space-y-4">
            {/* Thanh Ribbon định dạng & Chèn khối nhanh */}
            <div className="sticky top-0 z-20 bg-white/95 backdrop-blur-md p-2 rounded-2xl border border-slate-200/90 shadow-xs flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mr-1.5 ml-1">
                Chèn nhanh:
              </span>
              <button
                type="button"
                onClick={() => handleAddBlock('heading')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg border border-slate-200 cursor-pointer"
              >
                <Type className="w-3.5 h-3.5 text-blue-600" />
                <span>Tiêu đề</span>
              </button>
              <button
                type="button"
                onClick={() => handleAddBlock('paragraph')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg border border-slate-200 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-slate-600" />
                <span>Đoạn văn</span>
              </button>
              <button
                type="button"
                onClick={() => handleAddBlock('latex')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg border border-slate-200 cursor-pointer"
              >
                <Code className="w-3.5 h-3.5 text-purple-600" />
                <span>Công thức LaTeX</span>
              </button>
              <button
                type="button"
                onClick={() => handleAddBlock('latex-plot')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold rounded-lg border border-indigo-200 cursor-pointer"
              >
                <Activity className="w-3.5 h-3.5 text-indigo-600" />
                <span>Vẽ đồ thị</span>
              </button>
              <button
                type="button"
                onClick={() => handleAddBlock('table')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg border border-slate-200 cursor-pointer"
              >
                <TableIcon className="w-3.5 h-3.5 text-emerald-600" />
                <span>Bảng biểu</span>
              </button>
              <button
                type="button"
                onClick={() => handleAddBlock('callout')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg border border-slate-200 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                <span>Lưu ý</span>
              </button>
              <button
                type="button"
                onClick={() => handleAddBlock('image')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg border border-slate-200 cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5 text-rose-600" />
                <span>Ảnh</span>
              </button>
              <button
                type="button"
                onClick={() => handleAddBlock('video')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg border border-slate-200 cursor-pointer"
              >
                <Video className="w-3.5 h-3.5 text-red-600" />
                <span>Video</span>
              </button>
              <button
                type="button"
                onClick={() => handleAddBlock('audio')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg border border-slate-200 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5 text-cyan-600" />
                <span>Âm thanh</span>
              </button>
            </div>

            {/* Chế độ xem trước A4 */}
            {activeTab === 'preview' ? (
              <div className="space-y-4 pb-12">
                {originalDocument && originalDocument.displayMode !== 'blocks' && (
                  <div className="mb-4">
                    <DocumentViewer
                      fileUrl={originalDocument.fileUrl}
                      fileName={originalDocument.fileName}
                      fileType={originalDocument.fileType}
                      allowDownload={!!originalDocument.allowDownload}
                    />
                  </div>
                )}

                {(!originalDocument || originalDocument.displayMode !== 'embed') && (
                  <div className="bg-white rounded-2xl shadow-md border border-slate-200 p-8 sm:p-14 transition-all">
                    <div className="border-b border-slate-200 pb-5 mb-6">
                      <div className="flex items-center gap-2 mb-3">
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                          {subject}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                          Lớp {grade}
                        </span>
                      </div>
                      <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-snug">
                        {title}
                      </h1>
                      {description && (
                        <p className="text-sm text-slate-600 italic mt-2 leading-relaxed">
                          {description}
                        </p>
                      )}
                    </div>

                    <article className="prose prose-slate max-w-none text-slate-800">
                      {blocks.map((block) => (
                        <LearnBlockRenderer key={block.id} block={block} />
                      ))}
                    </article>
                  </div>
                )}
              </div>
            ) : (
              /* TỜ GIẤY WORD A4 SOẠN THẢO TRỰC TIẾP */
              <div className="bg-white rounded-2xl shadow-md border border-slate-200/90 p-6 sm:p-12 space-y-6 pb-20">
                {/* Phần Tiêu Đề & Thông Tin Đầu Trang A4 */}
                <div className="border-b border-slate-200 pb-5">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 mb-3">
                    <div className="sm:col-span-6">
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                        Tiêu đề bài giảng
                      </label>
                      <input
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="Nhập tên bài học..."
                        className="w-full text-xl sm:text-2xl font-extrabold text-slate-900 bg-transparent border-b-2 border-transparent hover:border-slate-200 focus:border-blue-600 pb-1 outline-none transition-all"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                        Môn học
                      </label>
                      <select
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        className="w-full px-2 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg text-slate-800 outline-none"
                      >
                        {[
                          'Toán học',
                          'Vật lý',
                          'Hóa học',
                          'Sinh học',
                          'Ngữ văn',
                          'Lịch sử',
                          'Địa lí',
                          'Tin học',
                          'Tiếng Anh',
                        ].map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                        Khối lớp
                      </label>
                      <select
                        value={grade}
                        onChange={(e) => setGrade(e.target.value)}
                        className="w-full px-2 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg text-slate-800 outline-none"
                      >
                        {['10', '11', '12', 'ĐH'].map((g) => (
                          <option key={g} value={g}>Lớp {g}</option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                        Niên khóa
                      </label>
                      <input
                        type="text"
                        value={schoolYear}
                        onChange={(e) => setSchoolYear(e.target.value)}
                        placeholder="VD: 2026 - 2027"
                        className="w-full px-2 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg text-slate-800 outline-none placeholder:text-slate-400 placeholder:font-normal"
                      />
                    </div>
                  </div>

                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Mô tả tóm tắt nội dung bài giảng..."
                    className="w-full text-xs text-slate-600 italic bg-transparent border-b border-transparent hover:border-slate-200 focus:border-blue-400 py-1 outline-none"
                  />
                </div>

                {/* Các khối nội dung trên trang A4 */}
                <div className="space-y-4">
                  {blocks.map((block, idx) => (
                    <div
                      key={block.id}
                      id={`editor-block-${block.id}`}
                      onClick={() => setActiveBlockId(block.id)}
                      className={`p-4 rounded-xl border transition-all relative group ${
                        activeBlockId === block.id
                          ? 'border-blue-500 shadow-xs bg-blue-50/10'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      {/* Thanh công cụ nổi của block */}
                      <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-100 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-600 font-bold flex items-center justify-center text-[10px]">
                            {idx + 1}
                          </span>
                          <span className="font-extrabold uppercase tracking-wider text-[11px] text-slate-700">
                            {block.type === 'latex-plot' ? 'Đồ thị LaTeX' : block.type}
                          </span>

                          {block.type === 'heading' && (
                            <select
                              value={block.level || 2}
                              onChange={(e) =>
                                handleUpdateBlock(block.id, { level: Number(e.target.value) as any })
                              }
                              className="px-2 py-0.5 bg-slate-50 border border-slate-200 rounded text-[11px] font-semibold text-slate-700"
                            >
                              <option value={1}>Cấp 1 (H1)</option>
                              <option value={2}>Cấp 2 (H2)</option>
                              <option value={3}>Cấp 3 (H3)</option>
                            </select>
                          )}

                          {block.type === 'callout' && (
                            <select
                              value={block.calloutType || 'note'}
                              onChange={(e) =>
                                handleUpdateBlock(block.id, { calloutType: e.target.value as any })
                              }
                              className="px-2 py-0.5 bg-slate-50 border border-slate-200 rounded text-[11px] font-semibold text-slate-700"
                            >
                              <option value="note">Ghi chú</option>
                              <option value="tip">Mẹo nhớ</option>
                              <option value="important">Trọng tâm</option>
                              <option value="warning">Lưu ý</option>
                            </select>
                          )}
                        </div>

                        <div className="flex items-center gap-1 opacity-70 group-hover:opacity-100 transition-opacity">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMoveBlock(idx, 'up');
                            }}
                            disabled={idx === 0}
                            aria-label="Di chuyển lên"
                            className="p-1 rounded hover:bg-slate-100 text-slate-500 disabled:opacity-20 cursor-pointer"
                          >
                            <MoveUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMoveBlock(idx, 'down');
                            }}
                            disabled={idx === blocks.length - 1}
                            aria-label="Di chuyển xuống"
                            className="p-1 rounded hover:bg-slate-100 text-slate-500 disabled:opacity-20 cursor-pointer"
                          >
                            <MoveDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveBlock(block.id);
                            }}
                            aria-label="Xóa khối"
                            className="p-1 rounded hover:bg-rose-50 text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Vùng gõ nội dung & xem trước */}
                      <div>
                        {block.type === 'latex-plot' ? (
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={block.content}
                              onChange={(e) => handleUpdateBlock(block.id, { content: e.target.value })}
                              placeholder="Nhập hàm số hoặc mã LaTeX, ví dụ: y = 0.2x^3 - x"
                              className="w-full px-3 py-1.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-blue-700 outline-none"
                            />
                            <input
                              type="text"
                              value={block.caption || ''}
                              onChange={(e) => handleUpdateBlock(block.id, { caption: e.target.value })}
                              placeholder="Chú thích đồ thị..."
                              className="w-full px-3 py-1 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-600 outline-none"
                            />
                            <div className="mt-2 p-2 bg-slate-50/50 rounded-xl">
                              <LearnBlockRenderer block={block} />
                            </div>
                          </div>
                        ) : block.type === 'image' || block.type === 'video' || block.type === 'audio' ? (
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={block.content}
                              onChange={(e) => handleUpdateBlock(block.id, { content: e.target.value })}
                              placeholder="Đường dẫn liên kết URL..."
                              className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg outline-none"
                            />
                            <input
                              type="text"
                              value={block.caption || ''}
                              onChange={(e) => handleUpdateBlock(block.id, { caption: e.target.value })}
                              placeholder="Chú thích..."
                              className="w-full px-3 py-1 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-600 outline-none"
                            />
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
                              <LCRichEditor
                                value={block.content}
                                onChange={(val) => handleUpdateBlock(block.id, { content: val })}
                                placeholder={
                                  block.type === 'heading'
                                    ? 'Nhập tiêu đề mục...'
                                    : block.type === 'table'
                                    ? 'Cú pháp bảng Markdown: | Cột 1 | Cột 2 |...'
                                    : 'Nhập nội dung bài học...'
                                }
                                minRows={block.type === 'heading' ? 2 : block.type === 'table' ? 4 : 3}
                                showToolbar={true}
                                enableMention={true}
                              />
                            </div>
                            <div className="p-3 bg-slate-50/80 rounded-xl text-slate-900 border border-slate-200/60">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                                Hiển thị tức thì:
                              </span>
                              <LearnBlockRenderer block={block} />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </main>

        {/* CỘT 3: AI COPILOT & LATEX DRAWING STUDIO (PHẢI) */}
        {isRightDrawerOpen && (
          <CopilotInspectorDrawer
            isOpen={isRightDrawerOpen}
            onClose={() => setIsRightDrawerOpen(false)}
            onInsertPlot={handleInsertPlotFromDrawer}
            onAiGenerate={async (promptText) => {
              setIsProcessingAi(true);
              try {
                showToast('AI đang soạn bài giảng...');
                const res = await convertRawDocumentToLessonBlocks(promptText);
                setTitle(res.title);
                setDescription(res.description);
                setSubject(res.subject);
                setGrade(res.grade);
                setBlocks(res.blocks);
                showToast('Đã tạo bài học thành công bằng AI!');
              } catch (err) {
                console.error(err);
                showToast('Có lỗi xảy ra khi tạo bài bằng AI.');
              } finally {
                setIsProcessingAi(false);
              }
            }}
            isAiProcessing={isProcessingAi}
            onUploadFile={() => setIsAiModalOpen(true)}
            attachedExams={attachedExams}
            onAddAttachedExam={(exam) => {
              setAttachedExams((prev) => [...prev, exam]);
              showToast(`Đã gắn bài tập ${exam.examId} vào bài học!`);
            }}
            onRemoveAttachedExam={(idx) => {
              setAttachedExams((prev) => prev.filter((_, i) => i !== idx));
              showToast('Đã xóa liên kết bài tập!');
            }}
            lessonJsonString={currentLessonJson}
            onApplyLessonJson={handleApplyLessonJson}
          />
        )}
      </div>

      {/* Input ẩn phục vụ đính kèm file */}
      <input
        type="file"
        ref={directDocInputRef}
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const lowerName = f.name.toLowerCase();
          const isPdf = lowerName.endsWith('.pdf');
          const isDocx = lowerName.endsWith('.docx') || lowerName.endsWith('.doc');
          const isPptx = lowerName.endsWith('.pptx') || lowerName.endsWith('.ppt');
          if (!isPdf && !isDocx && !isPptx) {
            showToast('Chỉ hỗ trợ tệp tài liệu: .docx, .pptx, .pdf');
            return;
          }
          const detectedType: 'pdf' | 'docx' | 'pptx' | 'doc' | 'ppt' = isPdf
            ? 'pdf'
            : isPptx
            ? 'pptx'
            : 'docx';
          
          try {
            setIsUploadingDoc(true);
            if (!f.name.toLowerCase().endsWith('.pdf') && f.type !== 'application/pdf') {
              showToast('Chỉ hỗ trợ tệp PDF.');
              return;
            }
            setDocUploadProgress({ percent: 10, text: `Bắt đầu xử lý "${f.name}"...` });
            showToast(`Đang tải lên tệp ${f.name}...`);
            const res = await uploadFileToImgBB(f, {
              onProgress: (percent, text) => {
                setDocUploadProgress({ percent, text });
              },
            });
            const cleanUrl = typeof res === 'string' ? res : (res as any)?.url || '';
            if (!cleanUrl) throw new Error('Không nhận được liên kết tệp.');
            setOriginalDocument({
              fileUrl: cleanUrl,
              fileName: f.name,
              fileType: detectedType,
              fileSize: f.size,
              displayMode: 'both',
              allowDownload: false,
            });
            showToast(`Đã đính kèm tệp ${f.name} thành công!`);
          } catch (uploadErr: any) {
            console.error('Lỗi tải tệp tài liệu:', uploadErr);
            showToast('Lỗi đính kèm tệp: ' + (uploadErr?.message || uploadErr));
          } finally {
            setIsUploadingDoc(false);
            setDocUploadProgress(null);
            e.target.value = '';
          }
        }}
        accept=".pdf,application/pdf"
        className="hidden"
      />

      {/* Modal Trợ Lý AI Chuyển Đổi Docx / PPTX / PDF */}
      {isAiModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-7 shadow-2xl border border-slate-200 animate-scale-in max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center">
                  <Sparkles className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Chuyển đổi tài liệu bằng AI
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Hỗ trợ tệp PDF hoặc văn bản
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAiModalOpen(false)}
                aria-label="Đóng cửa sổ"
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Vùng tải tệp */}
            <div className="mb-5">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                accept=".pdf,application/pdf"
                className="hidden"
              />
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-indigo-200 hover:border-indigo-400 bg-indigo-50/50 hover:bg-indigo-50/80 p-6 rounded-2xl text-center cursor-pointer transition-all duration-200 group"
              >
                <Upload className="w-8 h-8 text-indigo-600 group-hover:scale-110 mx-auto mb-2 transition-transform" />
                <p className="text-xs font-bold text-slate-800">
                  Nhấp để tải lên tệp PDF
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  AI sẽ tự động nhận diện bố cục, giữ nguyên bảng biểu và chuyển công thức sang chuẩn LaTeX
                </p>
              </div>
            </div>

            {/* Vùng dán văn bản / sửa nội dung thô */}
            <div className="mb-5">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Hoặc dán trực tiếp nội dung văn bản / đề cương:
              </label>
              <textarea
                value={aiRawInput}
                onChange={(e) => setAiRawInput(e.target.value)}
                rows={6}
                placeholder="Dán nội dung giáo án, bài giảng hoặc câu hỏi cần chuyển đổi tại đây..."
                className="w-full p-3 text-xs bg-slate-50 border border-slate-200 focus:border-indigo-500 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            {/* Nút kích hoạt */}
            <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsAiModalOpen(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl cursor-pointer transition-colors"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleRunAiConvert}
                disabled={isProcessingAi || !aiRawInput.trim()}
                className="inline-flex items-center gap-2 px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer transition-all active:scale-95"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isProcessingAi ? 'Đang chuyển đổi...' : 'Chuyển đổi'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
