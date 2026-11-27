/**
 * LCAIAssistantModal.tsx — Hộp thoại Trợ lý Học tập LCAI Đa phiên & Đồng bộ Đa Thiết bị (Cross-Device Cloud Sync)
 * Hỗ trợ lưu trữ lịch sử nhiều cuộc trò chuyện như ChatGPT/Gemini, ghi nhớ ngữ cảnh đa lượt (Multi-turn),
 * đồng bộ hóa đám mây Firestore theo tài khoản người dùng (CodeID), nhận diện danh tính và ngữ cảnh trang web,
 * tuân thủ chuẩn công cụ Nhập liệu LC (LCRichEditor).
 */
import React, { useState, useEffect, useRef } from 'react';
import { 
  Sparkles, 
  X, 
  Send, 
  Bot, 
  RefreshCw, 
  Plus, 
  Trash2, 
  MessageSquare, 
  PanelLeftClose, 
  PanelLeftOpen, 
  Clock,
  ChevronRight,
  User as UserIcon,
  Cloud,
  CloudOff,
  Loader2,
  CheckCheck
} from 'lucide-react';
import { executeLCAIApiCall, LCAIContent } from '../services/lcaiApiService';
import { 
  LCAIMessage as Message, 
  LCAIChatSession as ChatSession,
  LCAISyncStatus,
  loadLocalLCAISessions,
  saveLocalLCAISessions,
  syncSessionToCloud,
  deleteSessionFromCloud,
  subscribeLCAIChatSessions
} from '../services/lcaiSyncService';
import { LCRichEditor } from './LCRichEditor';
import { RichMediaRenderer } from '../status/components/RichMediaRenderer';

export type { Message, ChatSession };

export function cleanSessionTitle(raw: string): string {
  if (!raw) return 'Cuộc trò chuyện mới';
  // Strip HTML tags
  let cleaned = raw.replace(/<[^>]*>/g, ' ');
  // Strip markdown symbols and excessive punctuation
  cleaned = cleaned.replace(/[$#*_`~[\]()]/g, ' ');
  // Normalize whitespace
  cleaned = cleaned.replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'Cuộc trò chuyện mới';
  return cleaned.slice(0, 36) + (cleaned.length > 36 ? '...' : '');
}

function getCurrentUserInfo() {
  let profile: any = null;
  try {
    const raw = localStorage.getItem('nd_user') || localStorage.getItem('lc_user');
    if (raw) profile = JSON.parse(raw);
  } catch (_) {}
  if (!profile && typeof window !== 'undefined' && (window as any).LCAccounts?.getActiveAccount) {
    try { profile = (window as any).LCAccounts.getActiveAccount(); } catch (_) {}
  }
  const name = profile?.displayName || profile?.name || profile?.lcid || profile?.ndid || '';
  const lcid = profile?.lcid || profile?.ndid || '';
  const codeId = profile?.codeId || '';
  const isOwner = profile?.adminLevel === 'owner' || profile?.role === 'owner';
  const isAdmin = isOwner || profile?.role === 'admin' || profile?.adminLevel === 'admin' || codeId === '0000';
  const isTeacher = profile?.eduRole === 'teacher' || profile?.isVerifiedTeacher || profile?.teacherTier === 'verified';
  
  let roleName = 'Khách chưa đăng nhập';
  if (isOwner) roleName = 'Chủ sở hữu hệ thống (Owner)';
  else if (isAdmin) roleName = 'Quản trị viên (Admin)';
  else if (isTeacher) roleName = 'Giáo viên LC Edu';
  else if (profile) roleName = 'Học sinh / Thành viên LC Edu';

  const path = typeof window !== 'undefined' ? window.location.pathname : '/';
  let pageDesc = 'Trang chủ LC Edu';
  if (path.startsWith('/teacher/exam')) pageDesc = 'Cổng Giáo viên - Quản lý & Biên soạn Đề thi';
  else if (path.startsWith('/teacher/learn')) pageDesc = 'Cổng Giáo viên - Soạn thảo Bài học';
  else if (path.startsWith('/teacher')) pageDesc = 'Cổng Giáo viên LC Edu';
  else if (path.startsWith('/admin')) pageDesc = 'Trung tâm Quản trị Admin';
  else if (path.startsWith('/exam')) pageDesc = 'Khảo thí Trực tuyến (Thi & Làm bài kiểm tra)';
  else if (path.startsWith('/quiz')) pageDesc = 'Đấu trường Quiz LC Edu';
  else if (path.startsWith('/learn')) pageDesc = 'Học tập & Tài liệu Trực tuyến';
  else if (path.startsWith('/status')) pageDesc = 'Mạng Xã Hội Status LC Edu';
  else if (path.startsWith('/timetable')) pageDesc = 'Thời khóa biểu & Lịch học';
  else if (path.startsWith('/physics-lab')) pageDesc = 'Phòng Thí nghiệm Ảo';
  else if (path.startsWith('/auth/settings')) pageDesc = 'Cài đặt Tài khoản LC Edu';

  return { profile, name, lcid, codeId, roleName, grade: profile?.grade, path, pageDesc };
}

function createWelcomeMessage(userInfo: ReturnType<typeof getCurrentUserInfo>): Message {
  const greeting = userInfo.name
    ? `Chào <span style="color:#2563eb;font-weight:bold;">${userInfo.name}</span>! Mình là LCAI — Trợ lý học tập của LC Edu. Hôm nay bạn muốn cùng mình ôn tập hay giải quyết bài tập nào?`
    : `Chào bạn! Mình là <span style="color:#2563eb;font-weight:bold;">LCAI</span> — Trợ lý học tập thông minh của LC Edu. Bạn có câu hỏi nào cần giải đáp không?`;
  return {
    id: 'welcome',
    sender: 'assistant',
    text: greeting,
    timestamp: Date.now(),
  };
}

function createNewSession(userInfo: ReturnType<typeof getCurrentUserInfo>): ChatSession {
  const now = Date.now();
  return {
    id: `session_${now}_${Math.random().toString(36).substring(2, 7)}`,
    title: 'Cuộc trò chuyện mới',
    createdAt: now,
    updatedAt: now,
    messages: [createWelcomeMessage(userInfo)],
    authorCodeId: userInfo.codeId,
    authorLcid: userInfo.lcid,
  };
}

function formatSessionTime(timestamp: number): string {
  const diff = Date.now() - timestamp;
  if (diff < 60_000) return 'Vừa xong';
  if (diff < 3600_000) return `${Math.floor(diff / 60_000)} phút trước`;
  if (diff < 86400_000) return `${Math.floor(diff / 3600_000)} giờ trước`;
  const date = new Date(timestamp);
  return `${date.getDate()}/${date.getMonth() + 1}`;
}

export const LCAIAssistantModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  initialPrompt?: string;
}> = ({ isOpen, onClose, initialPrompt }) => {
  const initialUserInfo = getCurrentUserInfo();

  const [sessions, setSessions] = useState<ChatSession[]>(() => {
    const cached = loadLocalLCAISessions(initialUserInfo.codeId);
    if (cached.length > 0) return cached;
    return [createNewSession(initialUserInfo)];
  });

  const [activeSessionId, setActiveSessionId] = useState<string>(() => {
    return sessions[0]?.id || '';
  });

  const [syncStatus, setSyncStatus] = useState<LCAISyncStatus>(() => {
    return initialUserInfo.codeId ? 'syncing' : 'guest';
  });

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Đồng bộ session đang kích hoạt
  const currentSession = sessions.find((s) => s.id === activeSessionId) || sessions[0] || createNewSession(getCurrentUserInfo());

  // Lưu sessions vào cache cục bộ mỗi khi có thay đổi
  useEffect(() => {
    if (sessions.length > 0) {
      const userInfo = getCurrentUserInfo();
      saveLocalLCAISessions(userInfo.codeId, sessions);
    }
  }, [sessions]);

  // Đảm bảo activeSessionId luôn trỏ vào một session hợp lệ
  useEffect(() => {
    if (sessions.length > 0 && !sessions.some((s) => s.id === activeSessionId)) {
      setActiveSessionId(sessions[0].id);
    }
  }, [sessions, activeSessionId]);

  // Lắng nghe và đồng bộ dữ liệu thời gian thực từ Firestore đám mây (Cross-Device Cloud Sync)
  useEffect(() => {
    if (!isOpen) return;

    const userInfo = getCurrentUserInfo();
    const codeId = userInfo.codeId;

    if (!codeId) {
      setSyncStatus('guest');
      return;
    }

    let isMounted = true;
    let unsubscribe: (() => void) | null = null;

    const startSync = async () => {
      unsubscribe = await subscribeLCAIChatSessions(
        codeId,
        (cloudSessions) => {
          if (!isMounted) return;
          if (cloudSessions.length > 0) {
            setSessions((prev) => {
              // Gộp các session đám mây với session mới tạo tại máy cục bộ (nếu có tin nhắn chưa kịp lên cloud)
              const cloudMap = new Map(cloudSessions.map((s) => [s.id, s]));
              const localUnsynced = prev.filter(
                (s) => !cloudMap.has(s.id) && s.messages.some((m) => m.sender === 'user')
              );
              const merged = [...localUnsynced, ...cloudSessions];
              merged.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
              return merged;
            });
            saveLocalLCAISessions(codeId, cloudSessions);
          }
        },
        (status) => {
          if (isMounted) {
            setSyncStatus(status);
          }
        }
      );
    };

    startSync();

    return () => {
      isMounted = false;
      if (typeof unsubscribe === 'function') {
        unsubscribe();
      }
    };
  }, [isOpen]);

  // Nhận initialPrompt khi mở từ bên ngoài (như click gợi ý bài giảng, câu hỏi...)
  useEffect(() => {
    if (initialPrompt && isOpen) {
      handleSend(initialPrompt);
    }
  }, [initialPrompt, isOpen]);

  // Tự động cuộn xuống cuối khi có tin nhắn mới
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [currentSession.messages, loading]);

  // Tạo cuộc trò chuyện mới
  const handleCreateNewSession = async () => {
    const userInfo = getCurrentUserInfo();
    const newSess = createNewSession(userInfo);

    setSessions((prev) => [newSess, ...prev]);
    setActiveSessionId(newSess.id);
    setInputText('');
    setIsSidebarOpen(false);

    // Đồng bộ lên đám mây nếu người dùng đã đăng nhập
    if (userInfo.codeId) {
      setSyncStatus('syncing');
      await syncSessionToCloud(userInfo.codeId, newSess);
      setSyncStatus('synced');
    }
  };

  // Xóa một cuộc trò chuyện
  const handleDeleteSession = async (sessionId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const userInfo = getCurrentUserInfo();
    const remaining = sessions.filter((s) => s.id !== sessionId);

    if (remaining.length === 0) {
      const fresh = createNewSession(userInfo);
      setSessions([fresh]);
      setActiveSessionId(fresh.id);
      if (userInfo.codeId) {
        await syncSessionToCloud(userInfo.codeId, fresh);
      }
    } else {
      setSessions(remaining);
      if (activeSessionId === sessionId) {
        setActiveSessionId(remaining[0].id);
      }
    }

    // Xóa khỏi đám mây Firestore
    if (userInfo.codeId) {
      await deleteSessionFromCloud(userInfo.codeId, sessionId);
    }
  };

  // Gửi tin nhắn
  const handleSend = async (textToSend?: string) => {
    const query = (textToSend || inputText).trim();
    if (!query || loading) return;

    const userInfo = getCurrentUserInfo();
    const userMsg: Message = {
      id: `u_${Date.now()}`,
      sender: 'user',
      text: query,
      timestamp: Date.now(),
    };

    // Cập nhật tin nhắn người dùng vào session
    const updatedMessages = [...currentSession.messages, userMsg];
    const isFirstQuestion = currentSession.messages.filter((m) => m.sender === 'user').length === 0;
    const newTitle = isFirstQuestion
      ? cleanSessionTitle(query)
      : currentSession.title;

    const updatedSessionWithUser: ChatSession = {
      ...currentSession,
      title: newTitle,
      updatedAt: Date.now(),
      messages: updatedMessages,
    };

    setSessions((prev) =>
      prev.map((s) => (s.id === currentSession.id ? updatedSessionWithUser : s))
    );

    // Đồng bộ ngay tin nhắn người dùng lên đám mây
    if (userInfo.codeId) {
      setSyncStatus('syncing');
      syncSessionToCloud(userInfo.codeId, updatedSessionWithUser).then(() => {
        setSyncStatus('synced');
      });
    }

    setInputText('');
    setLoading(true);

    try {
      // Chuẩn bị Multi-turn history cho Gemini API
      const historyContents: LCAIContent[] = updatedMessages
        .filter((m) => m.id !== 'welcome')
        .map((m) => ({
          role: m.sender === 'user' ? 'user' : 'model',
          parts: [{ text: m.text }],
        }));

      // Thu thập thông tin người dùng và ngữ cảnh trang web hiện tại
      const userContext = `[THÔNG TIN NGƯỜI DÙNG HIỆN TẠI]:
- Họ và tên: ${userInfo.name || 'Khách (chưa đăng nhập tài khoản)'}
- LCID: ${userInfo.lcid || 'Chưa có'}
- Vai trò: ${userInfo.roleName}
- Khối lớp: ${userInfo.grade || 'Chưa cập nhật'}
- Trang web hiện tại: ${userInfo.path} (${userInfo.pageDesc})
- Thời gian hiện tại: ${new Date().toLocaleString('vi-VN')}`;

      const response = await executeLCAIApiCall({
        contents: historyContents,
        context: userContext,
      });

      const responseText =
        typeof response === 'string'
          ? response
          : (response as any).content || String(response);

      const aiMsg: Message = {
        id: `ai_${Date.now()}`,
        sender: 'assistant',
        text:
          responseText ||
          'Rất tiếc, LCAI chưa thể trả lời câu hỏi này lúc này. Bạn hãy thử lại xem sao nhé!',
        timestamp: Date.now(),
      };

      const updatedSessionWithAi: ChatSession = {
        ...updatedSessionWithUser,
        updatedAt: Date.now(),
        messages: [...updatedMessages, aiMsg],
      };

      setSessions((prev) =>
        prev.map((s) => (s.id === currentSession.id ? updatedSessionWithAi : s))
      );

      // Đồng bộ câu trả lời của LCAI lên đám mây
      if (userInfo.codeId) {
        setSyncStatus('syncing');
        await syncSessionToCloud(userInfo.codeId, updatedSessionWithAi);
        setSyncStatus('synced');
      }
    } catch (err: any) {
      console.error('[LCAI Modal] Lỗi gọi AI:', err);
      const errMsg: Message = {
        id: `err_${Date.now()}`,
        sender: 'assistant',
        text:
          'Đã xảy ra lỗi khi kết nối với LCAI (' +
          (err.message || 'Lỗi không xác định') +
          '). Bạn vui lòng kiểm tra lại kết nối hoặc thử lại sau nhé!',
        timestamp: Date.now(),
      };

      const updatedSessionWithError: ChatSession = {
        ...updatedSessionWithUser,
        updatedAt: Date.now(),
        messages: [...updatedMessages, errMsg],
      };

      setSessions((prev) =>
        prev.map((s) => (s.id === currentSession.id ? updatedSessionWithError : s))
      );

      if (userInfo.codeId) {
        syncSessionToCloud(userInfo.codeId, updatedSessionWithError);
      }
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-4xl h-[90vh] max-h-[780px] bg-white rounded-3xl shadow-2xl flex flex-col border border-slate-200 overflow-hidden relative">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-slate-100 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 text-white shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            {/* Nút Toggle Sidebar Lịch sử hội thoại */}
            <button
              type="button"
              onClick={() => setIsSidebarOpen((prev) => !prev)}
              className="p-1.5 sm:p-2 bg-white/15 hover:bg-white/25 text-white rounded-xl transition-all cursor-pointer shrink-0"
              title={isSidebarOpen ? 'Đóng lịch sử trò chuyện' : 'Mở danh sách các cuộc trò chuyện'}
              aria-label="Lịch sử trò chuyện"
            >
              {isSidebarOpen ? <PanelLeftClose className="w-4 h-4 sm:w-5 sm:h-5" /> : <PanelLeftOpen className="w-4 h-4 sm:w-5 sm:h-5" />}
            </button>

            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center shadow-xs shrink-0">
              <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300" />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="font-black text-sm sm:text-base tracking-tight truncate">
                  {cleanSessionTitle(currentSession.title)}
                </span>
                <span className="px-1.5 py-0.5 text-[9px] font-black bg-amber-400 text-blue-950 rounded-full uppercase tracking-wider shrink-0">
                  2.0
                </span>

                {/* Huy hiệu Đồng bộ Đa Thiết bị (Cloud Sync Status Badge) */}
                {syncStatus === 'synced' && (
                  <div
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-400/40 text-emerald-100 text-[10px] font-bold shrink-0"
                    title="Dữ liệu đã được đồng bộ tự động giữa các thiết bị (máy tính, điện thoại)"
                  >
                    <Cloud className="w-3 h-3 text-emerald-300" />
                    <span className="hidden xs:inline">Đồng bộ</span>
                  </div>
                )}
                {syncStatus === 'syncing' && (
                  <div
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/25 border border-sky-400/40 text-sky-100 text-[10px] font-bold shrink-0"
                    title="Đang đồng bộ với đám mây LC Edu..."
                  >
                    <Loader2 className="w-3 h-3 text-sky-300 animate-spin" />
                    <span className="hidden xs:inline">Đang lưu...</span>
                  </div>
                )}
                {syncStatus === 'guest' && (
                  <div
                    className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-300/30 text-amber-100 text-[10px] font-medium shrink-0"
                    title="Đăng nhập tài khoản để tự động đồng bộ cuộc trò chuyện giữa các thiết bị"
                  >
                    <CloudOff className="w-3 h-3 text-amber-300" />
                    <span>Lưu cục bộ</span>
                  </div>
                )}
                {syncStatus === 'offline' && (
                  <div
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-500/25 text-slate-200 text-[10px] font-medium shrink-0"
                    title="Chế độ ngoại tuyến"
                  >
                    <CloudOff className="w-3 h-3 text-slate-300" />
                    <span>Ngoại tuyến</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {/* Nút tạo cuộc trò chuyện mới nhanh trên header */}
            <button
              type="button"
              onClick={handleCreateNewSession}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/15 hover:bg-white/25 text-white text-xs font-bold rounded-xl transition-all cursor-pointer"
              title="Bắt đầu cuộc trò chuyện mới"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Đoạn chat mới</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-full transition-all cursor-pointer"
              aria-label="Đóng cửa sổ"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Main Content: Sidebar + Chat Box */}
        <div className="flex-1 flex min-h-0 relative overflow-hidden bg-slate-50/50">
          {/* Sidebar Danh Sách Các Cuộc Trò Chuyện (Giống ChatGPT / Gemini) */}
          {isSidebarOpen && (
            <>
              {/* Mobile overlay */}
              <div
                className="sm:hidden fixed inset-0 z-20 bg-slate-900/30 backdrop-blur-2xs"
                onClick={() => setIsSidebarOpen(false)}
                aria-hidden="true"
              />
              <aside className="absolute sm:relative z-30 left-0 top-0 bottom-0 w-[260px] sm:w-[280px] bg-white border-r border-slate-200/90 flex flex-col shadow-xl sm:shadow-none animate-in slide-in-from-left duration-200 shrink-0">
                {/* Header Sidebar */}
                <div className="p-3 border-b border-slate-100 flex items-center justify-between gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCreateNewSession}
                    className="flex-1 flex items-center justify-center gap-2 py-2 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black shadow-sm transition-all cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Cuộc trò chuyện mới</span>
                  </button>
                </div>

                {/* Danh sách các đoạn chat */}
                <div className="flex-1 overflow-y-auto p-2 space-y-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                  <div className="px-2 py-1 text-[10px] font-black uppercase tracking-wider text-slate-400">
                    Lịch sử ({sessions.length})
                  </div>
                  {sessions.map((sess) => {
                    const isActive = sess.id === currentSession.id;
                    return (
                      <div
                        key={sess.id}
                        onClick={() => {
                          setActiveSessionId(sess.id);
                          setIsSidebarOpen(false);
                        }}
                        className={`group flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs transition-all cursor-pointer ${
                          isActive
                            ? 'bg-blue-50 text-blue-700 font-bold border border-blue-200/80 shadow-2xs'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <MessageSquare className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-blue-600' : 'text-slate-400'}`} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate leading-tight">{cleanSessionTitle(sess.title)}</p>
                            <span className="text-[10px] text-slate-400 font-normal">
                              {formatSessionTime(sess.updatedAt)}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteSession(sess.id, e)}
                          className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all shrink-0 cursor-pointer"
                          title="Xóa đoạn chat này"
                          aria-label="Xóa đoạn chat"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Footer Sidebar với Trạng thái Đồng bộ */}
                <div className="p-3 border-t border-slate-100 text-[11px] text-slate-400 flex items-center justify-between shrink-0">
                  <div className="flex items-center gap-1.5 truncate">
                    <UserIcon className="w-3 h-3 text-slate-400 shrink-0" />
                    <span className="truncate">{getCurrentUserInfo().name || 'Khách'}</span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0 text-[10px]">
                    {syncStatus === 'synced' && (
                      <span className="inline-flex items-center gap-1 text-emerald-600 font-medium">
                        <Cloud className="w-3 h-3" />
                        <span className="hidden sm:inline">Đã đồng bộ</span>
                      </span>
                    )}
                    {syncStatus === 'syncing' && (
                      <span className="inline-flex items-center gap-1 text-sky-600 font-medium">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        <span className="hidden sm:inline">Đang lưu...</span>
                      </span>
                    )}
                    {syncStatus === 'guest' && (
                      <span className="inline-flex items-center gap-1 text-amber-600">
                        <CloudOff className="w-3 h-3" />
                        <span className="hidden sm:inline">Cục bộ</span>
                      </span>
                    )}
                    {syncStatus === 'offline' && (
                      <span className="inline-flex items-center gap-1 text-slate-400">
                        <CloudOff className="w-3 h-3" />
                        <span>Ngoại tuyến</span>
                      </span>
                    )}
                  </div>
                </div>
              </aside>
            </>
          )}

          {/* Chat Messages Viewport */}
          <div className="flex-1 flex flex-col min-w-0 h-full">
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {currentSession.messages.map((m) => {
                const isUser = m.sender === 'user';
                return (
                  <div
                    key={m.id}
                    className={`flex gap-2.5 sm:gap-3 ${isUser ? 'justify-end' : 'justify-start'} animate-in fade-in-50`}
                  >
                    {!isUser && (
                      <div className="w-8 h-8 rounded-xl bg-white border border-slate-200/90 shadow-2xs flex items-center justify-center shrink-0 p-1 mt-0.5">
                        <img
                          src="/assets/images/logo.svg"
                          alt="LC Edu LCAI"
                          className="w-5 h-5 object-contain"
                          onError={(e) => {
                            (e.currentTarget as HTMLElement).style.display = 'none';
                          }}
                        />
                      </div>
                    )}
                    <div
                      className={`max-w-[88%] sm:max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-xs ${
                        isUser
                          ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-br-xs [&_*]:text-white'
                          : 'bg-white border border-slate-200/80 text-slate-800 rounded-bl-xs'
                      }`}
                    >
                      <RichMediaRenderer
                        content={m.text}
                        className={isUser ? '[&_*]:text-white [&_.katex]:text-white' : ''}
                      />
                    </div>
                  </div>
                );
              })}

              {loading && (
                <div className="flex gap-3 justify-start items-center text-slate-500 text-xs italic pl-10 sm:pl-11 animate-pulse">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-600" />
                  <span>LCAI đang suy nghĩ...</span>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input Bar — Sử dụng Nhập liệu LC (LCRichEditor) chuẩn hệ thống LC Edu */}
            <div className="p-3 sm:p-4 border-t border-slate-100 bg-white shrink-0 space-y-2">
              <LCRichEditor
                value={inputText}
                onChange={setInputText}
                placeholder="Nhập câu hỏi hoặc yêu cầu hướng dẫn bài tập (hỗ trợ $LaTeX$, ảnh, tệp)..."
                minRows={2}
                disabled={loading}
                enableMention={true}
                showToolbar={true}
                enableImageUpload={true}
                enableFileUpload={true}
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => handleSend()}
                  disabled={!inputText.trim() || loading}
                  className="px-4 sm:px-5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl transition-all shadow-sm flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Gửi</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
