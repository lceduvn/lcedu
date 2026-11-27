/**
 * ChatPanel.tsx — Panel nhắn tin riêng nổi (floating) góc dưới phải
 * Hỗ trợ nhiều chat đồng thời (mỗi chat là 1 tab nhỏ)
 */
import React, { useState, useEffect, useRef } from 'react';
import { X, Send, MessageCircle, ChevronDown, Loader2 } from 'lucide-react';
import {
  subscribeDirectMessages,
  sendDirectMessage,
  type DirectMessage,
} from '../services/friendService';
import { getUserAvatarUrl } from '../../utils/avatarHelper';
import { LCRichEditor } from '../../components/LCRichEditor';
import { RichMediaRenderer } from './RichMediaRenderer';
import { triggerReAuthNotice, isFirebasePermissionError } from '../../utils/reauthHelper';

export interface ChatPeer {
  codeId: string;
  lcid: string;
  name: string;
  photo?: string;
}

interface OpenChat {
  peer: ChatPeer;
  minimized: boolean;
  messages: DirectMessage[];
  unsubscribe?: () => void;
}

interface ChatPanelProps {
  myCodeId: string;
  myLcid: string;
  myName: string;
  initialPeer?: ChatPeer | null;
  onClearInitialPeer?: () => void;
}

export const ChatPanel: React.FC<ChatPanelProps> = ({
  myCodeId,
  myLcid,
  myName,
  initialPeer,
  onClearInitialPeer,
}) => {
  const [chats, setChats] = useState<OpenChat[]>([]);
  const [inputValues, setInputValues] = useState<Record<string, string>>({});
  const [sending, setSending] = useState<Record<string, boolean>>({});
  const msgEndRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Mở chat từ ngoài (ví dụ bấm "Nhắn tin" từ FriendButton)
  useEffect(() => {
    if (!initialPeer || !myCodeId) return;
    openChat(initialPeer);
    onClearInitialPeer?.();
  }, [initialPeer]);

  const openChat = async (peer: ChatPeer) => {
    // Kiểm tra đã mở chưa
    setChats((prev) => {
      const existing = prev.find((c) => c.peer.codeId === peer.codeId);
      if (existing) {
        return prev.map((c) =>
          c.peer.codeId === peer.codeId ? { ...c, minimized: false } : c
        );
      }
      // Tạo mới
      const newChat: OpenChat = { peer, minimized: false, messages: [] };
      return [...prev.slice(-3), newChat]; // Giới hạn 4 chat cùng lúc
    });

    // Subscribe messages
    const unsub = await subscribeDirectMessages(myCodeId, peer.codeId, (msgs) => {
      setChats((prev) =>
        prev.map((c) => (c.peer.codeId === peer.codeId ? { ...c, messages: msgs } : c))
      );
      // Scroll to bottom
      setTimeout(() => {
        msgEndRefs.current[peer.codeId]?.scrollIntoView({ behavior: 'smooth' });
      }, 50);
    });

    setChats((prev) =>
      prev.map((c) => (c.peer.codeId === peer.codeId ? { ...c, unsubscribe: unsub } : c))
    );
  };

  const closeChat = (codeId: string) => {
    setChats((prev) => {
      const chat = prev.find((c) => c.peer.codeId === codeId);
      chat?.unsubscribe?.();
      return prev.filter((c) => c.peer.codeId !== codeId);
    });
  };

  const toggleMinimize = (codeId: string) => {
    setChats((prev) =>
      prev.map((c) => (c.peer.codeId === codeId ? { ...c, minimized: !c.minimized } : c))
    );
  };

  const handleSend = async (chat: OpenChat) => {
    const text = inputValues[chat.peer.codeId]?.trim();
    if (!text) return;
    setSending((prev) => ({ ...prev, [chat.peer.codeId]: true }));
    setInputValues((prev) => ({ ...prev, [chat.peer.codeId]: '' }));
    try {
      await sendDirectMessage(myCodeId, myLcid, chat.peer.codeId, text);
    } catch (err: any) {
      if (isFirebasePermissionError(err)) {
        triggerReAuthNotice({
          errorMessage: 'Không thể gửi tin nhắn do phiên xác thực bị từ chối quyền (403 Forbidden). Vui lòng đăng xuất và đăng nhập lại.',
          sourceContext: 'Status LC - Tin nhắn riêng',
        });
      }
      setInputValues((prev) => ({ ...prev, [chat.peer.codeId]: text }));
    } finally {
      setSending((prev) => ({ ...prev, [chat.peer.codeId]: false }));
    }
  };

  if (!myCodeId || chats.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[99999] flex items-end gap-2 flex-row-reverse">
      {chats.map((chat) => (
        <div
          key={chat.peer.codeId}
          className="flex flex-col bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
          style={{ width: 300, maxHeight: chat.minimized ? 48 : 420 }}
        >
          {/* Header */}
          <div
            className="flex items-center gap-2 px-3 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 cursor-pointer select-none"
            onClick={() => toggleMinimize(chat.peer.codeId)}
          >
            <img
              src={getUserAvatarUrl(chat.peer.photo, chat.peer.name || chat.peer.lcid)}
              alt={chat.peer.name}
              className="w-7 h-7 rounded-full object-cover border-2 border-white/40 shrink-0"
              onError={(e) => { 
                (e.target as HTMLImageElement).src = getUserAvatarUrl('', chat.peer.name || chat.peer.lcid); 
              }}
            />
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold text-white truncate">{chat.peer.name}</div>
              <div className="text-[10px] text-blue-200 font-mono truncate">{chat.peer.lcid}</div>
            </div>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); toggleMinimize(chat.peer.codeId); }}
              className="text-white/70 hover:text-white p-0.5 rounded cursor-pointer"
            >
              <ChevronDown size={14} className={chat.minimized ? 'rotate-180' : ''} />
            </button>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); closeChat(chat.peer.codeId); }}
              className="text-white/70 hover:text-white p-0.5 rounded cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>

          {/* Messages */}
          {!chat.minimized && (
            <>
              <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-slate-50/60" style={{ minHeight: 280, maxHeight: 320 }}>
                {chat.messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full gap-2 py-8">
                    <MessageCircle size={28} className="text-slate-300" />
                    <p className="text-xs text-slate-400 text-center">Chưa có tin nhắn nào.<br />Hãy bắt đầu cuộc trò chuyện!</p>
                  </div>
                ) : (
                  chat.messages.map((msg) => {
                    const isMe = msg.senderCodeId === myCodeId;
                    return (
                      <div
                        key={msg.id}
                        className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[80%] px-3 py-2 rounded-2xl text-xs font-medium leading-relaxed ${
                            isMe
                              ? 'bg-blue-600 text-white rounded-br-sm'
                              : 'bg-white text-slate-800 border border-slate-200 rounded-bl-sm shadow-xs'
                          }`}
                        >
                          {/* RAW STRING LCID — không tự thêm @ */}
                          {!isMe && (
                            <div className="text-[9px] font-bold text-slate-400 mb-0.5">{msg.senderLcid}</div>
                          )}
                          <RichMediaRenderer content={msg.text} className="text-xs break-words" />
                          <div className={`text-[9px] mt-0.5 ${isMe ? 'text-blue-200' : 'text-slate-400'}`}>
                            {new Date(msg.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={(el) => { msgEndRefs.current[chat.peer.codeId] = el; }} />
              </div>

              {/* Input bằng Nhập liệu LC (LCRichEditor) */}
              <div className="p-2 border-t border-slate-100 bg-white space-y-1.5">
                <LCRichEditor
                  value={inputValues[chat.peer.codeId] || ''}
                  onChange={(val) => setInputValues((prev) => ({ ...prev, [chat.peer.codeId]: val }))}
                  placeholder="Nhắn tin (hỗ trợ $LaTeX$, ảnh, file)..."
                  minRows={1}
                  disabled={sending[chat.peer.codeId]}
                  enableMention={true}
                  showToolbar={true}
                  enableImageUpload={true}
                  enableFileUpload={true}
                  containerClassName="!rounded-xl text-xs"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => handleSend(chat)}
                    disabled={!inputValues[chat.peer.codeId]?.trim() || sending[chat.peer.codeId]}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 disabled:opacity-40 cursor-pointer shrink-0 transition-colors shadow-xs"
                  >
                    {sending[chat.peer.codeId]
                      ? <Loader2 size={13} className="animate-spin" />
                      : <Send size={13} />
                    }
                    <span>Gửi</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      ))}
    </div>
  );
};
