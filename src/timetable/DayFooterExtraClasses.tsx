import React, { useState, useEffect, useRef, useLayoutEffect } from 'react';
import { Plus, Trash2, Clock, BookOpen, User, AlignLeft } from 'lucide-react';
import { DayColumnData, ExtraClassItem } from './types';

interface DayFooterExtraClassesProps {
  dayIndex: number;
  dayData: DayColumnData;
  canEdit: boolean;
  onUpdateDayData: (dayIndex: number, updated: DayColumnData) => void;
}

interface ExtraClassItemEditorProps {
  item: ExtraClassItem;
  onFieldChange: (
    id: string,
    field: 'startTime' | 'endTime' | 'subject' | 'teacher' | 'details',
    val: string
  ) => void;
  onRemove: (id: string) => void;
  onBlur: () => void;
  onFocus: () => void;
}

const ExtraClassItemEditor: React.FC<ExtraClassItemEditorProps> = ({
  item,
  onFieldChange,
  onRemove,
  onBlur,
  onFocus,
}) => {
  const subjectRef = useRef<HTMLTextAreaElement | null>(null);
  const teacherRef = useRef<HTMLTextAreaElement | null>(null);
  const detailsRef = useRef<HTMLTextAreaElement | null>(null);

  // Auto-resize subject
  useLayoutEffect(() => {
    if (subjectRef.current) {
      subjectRef.current.style.height = 'auto';
      subjectRef.current.style.height = `${Math.max(26, subjectRef.current.scrollHeight)}px`;
    }
  }, [item.subject, item.text]);

  // Auto-resize teacher
  useLayoutEffect(() => {
    if (teacherRef.current) {
      teacherRef.current.style.height = 'auto';
      teacherRef.current.style.height = `${Math.max(26, teacherRef.current.scrollHeight)}px`;
    }
  }, [item.teacher]);

  // Auto-resize details (always expand for full existing text or multi-line placeholder)
  useLayoutEffect(() => {
    if (detailsRef.current) {
      detailsRef.current.style.height = 'auto';
      const isValueEmpty = !item.details || !item.details.trim();
      const minH = isValueEmpty ? 38 : 26;
      detailsRef.current.style.height = `${Math.max(minH, detailsRef.current.scrollHeight)}px`;
    }
  }, [item.details]);

  return (
    <div className="bg-white border border-slate-200/90 rounded-lg p-2 space-y-1.5 shadow-2xs hover:border-slate-300 transition-colors overflow-hidden">
      {/* Row 1: Start Time & End Time & Delete button (wraps smoothly on narrow columns) */}
      <div className="flex flex-wrap items-center gap-1 w-full min-w-0">
        <div className="flex items-center gap-1 flex-1 min-w-[125px]">
          <Clock size={11} className="text-slate-400 shrink-0" />
          <input
            type="time"
            value={item.startTime || ''}
            onFocus={onFocus}
            onBlur={onBlur}
            onChange={e => onFieldChange(item.id, 'startTime', e.target.value)}
            className="flex-1 min-w-[55px] px-1 py-0.5 bg-slate-50 border border-slate-200 rounded text-[10px] font-semibold text-slate-700 outline-none focus:border-indigo-500"
            title="Giờ vào học"
          />
          <span className="text-slate-400 text-[10px] shrink-0">-</span>
          <input
            type="time"
            value={item.endTime || ''}
            onFocus={onFocus}
            onBlur={onBlur}
            onChange={e => onFieldChange(item.id, 'endTime', e.target.value)}
            className="flex-1 min-w-[55px] px-1 py-0.5 bg-slate-50 border border-slate-200 rounded text-[10px] font-semibold text-slate-700 outline-none focus:border-indigo-500"
            title="Giờ về"
          />
        </div>
        <button
          type="button"
          onClick={() => onRemove(item.id)}
          className="shrink-0 p-1 text-slate-400 hover:text-rose-600 rounded transition-colors ml-auto"
          title="Xóa buổi học thêm này"
        >
          <Trash2 size={12} />
        </button>
      </div>

      {/* Row 2: Subject & Teacher (auto-expand textareas that wrap cleanly) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 w-full min-w-0">
        <textarea
          ref={subjectRef}
          rows={1}
          placeholder="Môn học"
          value={item.subject || (item.text && !item.subject ? item.text : '')}
          onFocus={onFocus}
          onBlur={onBlur}
          onInput={(e: any) => {
            e.target.style.height = 'auto';
            e.target.style.height = `${Math.max(26, e.target.scrollHeight)}px`;
          }}
          onChange={e => {
            e.target.style.height = 'auto';
            e.target.style.height = `${Math.max(26, e.target.scrollHeight)}px`;
            onFieldChange(item.id, 'subject', e.target.value);
          }}
          className="w-full px-1.5 py-0.5 bg-white border border-slate-200 rounded text-xs font-bold text-slate-800 placeholder:text-slate-300 outline-none focus:border-indigo-500 break-words whitespace-normal resize-none overflow-hidden leading-snug min-h-[26px]"
        />
        <textarea
          ref={teacherRef}
          rows={1}
          placeholder="Giáo viên"
          value={item.teacher || ''}
          onFocus={onFocus}
          onBlur={onBlur}
          onInput={(e: any) => {
            e.target.style.height = 'auto';
            e.target.style.height = `${Math.max(26, e.target.scrollHeight)}px`;
          }}
          onChange={e => {
            e.target.style.height = 'auto';
            e.target.style.height = `${Math.max(26, e.target.scrollHeight)}px`;
            onFieldChange(item.id, 'teacher', e.target.value);
          }}
          className="w-full px-1.5 py-0.5 bg-white border border-slate-200 rounded text-[11px] font-medium text-slate-600 placeholder:text-slate-300 outline-none focus:border-indigo-500 break-words whitespace-normal resize-none overflow-hidden leading-snug min-h-[26px]"
        />
      </div>

      {/* Row 3: Details (placeholder wraps, auto-expands on mount and typing to show 100% text) */}
      <div className="w-full min-w-0">
        <textarea
          ref={detailsRef}
          rows={1}
          placeholder="Chi tiết (phòng học, dặn dò...)"
          value={item.details || ''}
          onFocus={onFocus}
          onBlur={onBlur}
          onInput={(e: any) => {
            e.target.style.height = 'auto';
            const isValueEmpty = !e.target.value.trim();
            const minH = isValueEmpty ? 38 : 26;
            e.target.style.height = `${Math.max(minH, e.target.scrollHeight)}px`;
          }}
          onChange={e => {
            const isValueEmpty = !e.target.value.trim();
            const minH = isValueEmpty ? 38 : 26;
            e.target.style.height = 'auto';
            e.target.style.height = `${Math.max(minH, e.target.scrollHeight)}px`;
            onFieldChange(item.id, 'details', e.target.value);
          }}
          className="w-full px-1.5 py-1 bg-slate-50/60 border border-slate-200/80 rounded text-[11px] font-normal text-slate-600 placeholder:text-slate-300 placeholder:whitespace-normal outline-none focus:bg-white focus:border-indigo-500 break-words whitespace-normal resize-none overflow-hidden leading-snug min-h-[38px]"
        />
      </div>
    </div>
  );
};

export const DayFooterExtraClasses: React.FC<DayFooterExtraClassesProps> = ({
  dayIndex,
  dayData,
  canEdit,
  onUpdateDayData,
}) => {
  const [items, setItems] = useState<ExtraClassItem[]>(dayData.extraClasses || []);
  const isEditingRef = useRef(false);
  const debounceTimerRef = useRef<any>(null);

  useEffect(() => {
    if (!isEditingRef.current) {
      setItems(dayData.extraClasses || []);
    }
  }, [dayData.extraClasses]);

  const commitUpdate = (newItems: ExtraClassItem[]) => {
    onUpdateDayData(dayIndex, {
      ...dayData,
      extraClasses: newItems,
    });
  };

  const handleFieldChange = (
    id: string,
    field: 'startTime' | 'endTime' | 'subject' | 'teacher' | 'details',
    val: string
  ) => {
    const updated = items.map(item => (item.id === id ? { ...item, [field]: val } : item));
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

  const handleAddItem = () => {
    const newItem: ExtraClassItem = {
      id: `extra_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      startTime: '',
      endTime: '',
      subject: '',
      teacher: '',
      details: '',
    };
    const next = [...items, newItem];
    setItems(next);
    commitUpdate(next);
  };

  const handleRemoveItem = (id: string) => {
    const next = items.filter(i => i.id !== id);
    setItems(next);
    commitUpdate(next);
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
          <Clock size={11} className="text-slate-400" />
          <span>Lịch học thêm</span>
        </label>
        {canEdit && (
          <button
            type="button"
            onClick={handleAddItem}
            className="flex items-center gap-0.5 text-[10px] font-semibold text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-1.5 py-0.5 rounded transition-colors"
          >
            <Plus size={10} />
            <span>Thêm buổi</span>
          </button>
        )}
      </div>

      <div className="space-y-1.5">
        {items.length === 0 ? (
          <div className="p-2 text-center text-[11px] text-slate-400 bg-slate-50/50 border border-slate-200/60 rounded-lg">
            {canEdit ? 'Chưa có lịch học thêm' : 'Không có'}
          </div>
        ) : (
          items.map(item => (
            canEdit ? (
              <ExtraClassItemEditor
                key={item.id}
                item={item}
                onFieldChange={handleFieldChange}
                onRemove={handleRemoveItem}
                onBlur={handleBlur}
                onFocus={handleFocus}
              />
            ) : (
              <div
                key={item.id}
                className="bg-white border border-slate-200/90 rounded-lg p-2 space-y-1.5 shadow-2xs hover:border-slate-300 transition-colors overflow-hidden"
              >
                <div className="space-y-1">
                  {(item.startTime || item.endTime) && (
                    <div className="flex flex-wrap items-center gap-1 text-[11px] font-mono text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded w-fit break-words">
                      <Clock size={10} className="shrink-0" />
                      <span className="break-words">
                        {item.startTime || '??:??'} - {item.endTime || '??:??'}
                      </span>
                    </div>
                  )}
                  <div className="text-xs font-bold text-slate-800 break-words whitespace-normal leading-snug">
                    {item.subject || item.text || 'Buổi học thêm'}
                  </div>
                  {item.teacher && (
                    <div className="text-[11px] text-slate-600 font-medium flex items-center gap-1 break-words whitespace-normal leading-snug">
                      <User size={10} className="text-slate-400 shrink-0" />
                      <span className="break-words">{item.teacher}</span>
                    </div>
                  )}
                  {item.details && (
                    <div className="text-[11px] text-slate-500 break-words whitespace-pre-wrap border-t border-slate-100 pt-1 leading-snug">
                      {item.details}
                    </div>
                  )}
                </div>
              </div>
            )
          ))
        )}
      </div>
    </div>
  );
};
