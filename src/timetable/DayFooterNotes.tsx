import React, { useState, useEffect, useRef, useLayoutEffect } from 'react';
import { Plus, X, FileText } from 'lucide-react';
import { DayColumnData, DayNoteItem } from './types';

interface DayFooterNotesProps {
  dayIndex: number;
  dayData: DayColumnData;
  canEdit: boolean;
  onUpdateDayData: (dayIndex: number, updated: DayColumnData) => void;
}

// Convert legacy single note string to note items if needed
const getInitialNoteItems = (dayData: DayColumnData): DayNoteItem[] => {
  if (dayData.notes && Array.isArray(dayData.notes) && dayData.notes.length > 0) {
    return dayData.notes;
  }
  if (dayData.note && dayData.note.trim()) {
    const lines = dayData.note.split('\n').filter(l => l.trim().length > 0);
    if (lines.length > 0) {
      return lines.map((line, idx) => ({
        id: `note_init_${idx}_${Date.now()}`,
        content: line,
      }));
    }
  }
  return [];
};

interface DayNoteRowEditorProps {
  item: DayNoteItem;
  idx: number;
  onTextChange: (id: string, text: string) => void;
  onRemove: (id: string) => void;
  onBlur: () => void;
  onFocus: () => void;
}

const DayNoteRowEditor: React.FC<DayNoteRowEditorProps> = ({
  item,
  idx,
  onTextChange,
  onRemove,
  onBlur,
  onFocus,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const isComposingRef = useRef(false);

  useLayoutEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.max(30, textareaRef.current.scrollHeight)}px`;
    }
  }, [item.content]);

  return (
    <div className="flex items-start gap-1">
      <textarea
        ref={textareaRef}
        rows={1}
        value={item.content}
        onFocus={onFocus}
        onCompositionStart={() => {
          isComposingRef.current = true;
        }}
        onCompositionEnd={(e) => {
          isComposingRef.current = false;
          onTextChange(item.id, (e.target as HTMLTextAreaElement).value);
        }}
        onBlur={onBlur}
        onInput={(e: any) => {
          e.target.style.height = 'auto';
          e.target.style.height = `${Math.max(30, e.target.scrollHeight)}px`;
        }}
        onChange={e => {
          e.target.style.height = 'auto';
          e.target.style.height = `${Math.max(30, e.target.scrollHeight)}px`;
          onTextChange(item.id, e.target.value);
        }}
        placeholder={`Ghi chú dòng ${idx + 1}...`}
        className="w-full px-1.5 py-1 text-xs text-slate-800 font-medium placeholder:text-slate-300 placeholder:whitespace-normal outline-none resize-none min-h-[30px] overflow-hidden bg-transparent focus:bg-white rounded border border-transparent focus:border-blue-400 transition-colors break-words whitespace-normal leading-snug"
      />
      <button
        type="button"
        onClick={() => onRemove(item.id)}
        className="p-1 text-slate-300 hover:text-rose-500 rounded transition-colors shrink-0 mt-0.5"
        title="Xóa dòng ghi chú"
      >
        <X size={12} />
      </button>
    </div>
  );
};

export const DayFooterNotes: React.FC<DayFooterNotesProps> = ({
  dayIndex,
  dayData,
  canEdit,
  onUpdateDayData,
}) => {
  const [items, setItems] = useState<DayNoteItem[]>(() => getInitialNoteItems(dayData));
  const isEditingRef = useRef(false);
  const debounceTimerRef = useRef<any>(null);

  useEffect(() => {
    if (!isEditingRef.current) {
      setItems(getInitialNoteItems(dayData));
    }
  }, [dayData.note, dayData.notes]);

  const commitUpdate = (newItems: DayNoteItem[]) => {
    const joined = newItems.map(i => i.content.trim()).filter(Boolean).join('\n');
    onUpdateDayData(dayIndex, {
      ...dayData,
      note: joined,
      notes: newItems,
    });
  };

  const handleTextChange = (id: string, text: string) => {
    const updated = items.map(item => (item.id === id ? { ...item, content: text } : item));
    setItems(updated);
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      commitUpdate(updated);
    }, 350);
  };

  const handleBlur = () => {
    isEditingRef.current = false;
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    commitUpdate(items);
  };

  const handleFocus = () => {
    isEditingRef.current = true;
  };

  const handleAddLine = () => {
    const newItem: DayNoteItem = {
      id: `note_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      content: '',
    };
    const next = [...items, newItem];
    setItems(next);
    commitUpdate(next);
  };

  const handleRemoveLine = (id: string) => {
    const next = items.filter(i => i.id !== id);
    setItems(next);
    commitUpdate(next);
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
          <FileText size={11} className="text-slate-400" />
          <span>Ghi chú ngày</span>
        </label>
        {canEdit && (
          <button
            type="button"
            onClick={handleAddLine}
            className="flex items-center gap-0.5 text-[10px] font-semibold text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 px-1.5 py-0.5 rounded transition-colors"
          >
            <Plus size={10} />
            <span>Thêm dòng</span>
          </button>
        )}
      </div>

      {/* Note entries container */}
      <div className="bg-white border border-slate-200/90 rounded-lg overflow-hidden shadow-2xs">
        {items.length === 0 ? (
          canEdit ? (
            <div
              onClick={handleAddLine}
              className="p-2.5 text-center text-[11px] text-slate-400 cursor-pointer hover:bg-slate-50 transition-colors"
            >
              + Nhấp để thêm dòng ghi chú
            </div>
          ) : (
            <div className="p-2 text-center text-[11px] text-slate-300 italic">
              Không có ghi chú
            </div>
          )
        ) : (
          <div className="divide-y divide-dashed divide-slate-200">
            {items.map((item, idx) => (
              <div key={item.id} className="relative group p-1.5 hover:bg-slate-50/50 transition-colors">
                {canEdit ? (
                  <DayNoteRowEditor
                    item={item}
                    idx={idx}
                    onTextChange={handleTextChange}
                    onRemove={handleRemoveLine}
                    onBlur={handleBlur}
                    onFocus={handleFocus}
                  />
                ) : (
                  <div className="text-xs text-slate-700 font-medium break-words whitespace-pre-wrap p-1 leading-snug">
                    {item.content || '-'}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
