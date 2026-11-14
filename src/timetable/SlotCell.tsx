import React, { useState, useEffect, useRef } from 'react';
import { GripVertical, BookOpen, User, Link2 } from 'lucide-react';
import { SlotItem } from './types';
import { SubjectColorStyle } from './presetsService';

interface SlotCellProps {
  slotKey: string;
  item: SlotItem;
  canEdit: boolean;
  colWidth?: number;
  colorStyle?: SubjectColorStyle;
  onSlotChange: (slotKey: string, field: 'subject' | 'teacher', value: string) => void;
  onOpenQuickPicker: (slotKey: string) => void;
  onOpenColorPicker?: (subjectName: string) => void;
  onDragStartSlot: (e: React.DragEvent, slotKey: string) => void;
  onDropOnSlot: (e: React.DragEvent, slotKey: string) => void;
  isDraggingThis: boolean;
  isDropTarget: boolean;
  onDragOverSlot: (e: React.DragEvent, slotKey: string) => void;
  onDragLeaveSlot: (e: React.DragEvent) => void;
}

export const SlotCell: React.FC<SlotCellProps> = React.memo(
  ({
    slotKey,
    item,
    canEdit,
    colWidth,
    colorStyle,
    onSlotChange,
    onOpenQuickPicker,
    onOpenColorPicker,
    onDragStartSlot,
    onDropOnSlot,
    isDraggingThis,
    isDropTarget,
    onDragOverSlot,
    onDragLeaveSlot,
  }) => {
    // Local state for smooth, glitch-free typing (no IME jumping / character duplication)
    const [localSubject, setLocalSubject] = useState(item.subject || '');
    const [localTeacher, setLocalTeacher] = useState(item.teacher || '');
    const focusedFieldRef = useRef<'subject' | 'teacher' | null>(null);
    const isComposingRef = useRef(false);
    const debounceTimerRef = useRef<any>(null);
    const subjectTextareaRef = useRef<HTMLTextAreaElement | null>(null);
    const teacherTextareaRef = useRef<HTMLTextAreaElement | null>(null);

    // Sync from props independently for each field only when NOT actively typing in that specific field
    useEffect(() => {
      if (focusedFieldRef.current !== 'subject') {
        setLocalSubject(item.subject || '');
      }
      if (focusedFieldRef.current !== 'teacher') {
        setLocalTeacher(item.teacher || '');
      }
    }, [item.subject, item.teacher]);

    // Auto-resize textareas to stretch vertically and display 100% of text
    useEffect(() => {
      if (subjectTextareaRef.current) {
        subjectTextareaRef.current.style.height = 'auto';
        subjectTextareaRef.current.style.height = `${Math.max(26, subjectTextareaRef.current.scrollHeight)}px`;
      }
    }, [localSubject]);

    useEffect(() => {
      if (teacherTextareaRef.current) {
        teacherTextareaRef.current.style.height = 'auto';
        teacherTextareaRef.current.style.height = `${Math.max(24, teacherTextareaRef.current.scrollHeight)}px`;
      }
    }, [localTeacher]);

    const handleSubjectChange = (val: string) => {
      setLocalSubject(val);
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(() => {
        if (!isComposingRef.current) {
          onSlotChange(slotKey, 'subject', val);
        }
      }, 250);
    };

    const handleTeacherChange = (val: string) => {
      setLocalTeacher(val);
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(() => {
        if (!isComposingRef.current) {
          onSlotChange(slotKey, 'teacher', val);
        }
      }, 250);
    };

    const handleBlur = (field: 'subject' | 'teacher') => {
      focusedFieldRef.current = null;
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      onSlotChange(slotKey, field, field === 'subject' ? localSubject : localTeacher);
    };

    const handleDragStart = (e: React.DragEvent) => {
      (document.activeElement as HTMLElement)?.blur();
      focusedFieldRef.current = null;
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      onSlotChange(slotKey, 'subject', localSubject);
      onSlotChange(slotKey, 'teacher', localTeacher);
      onDragStartSlot(e, slotKey);
    };

    const hasSubject = Boolean((localSubject || item.subject || '').trim());
    const isDraggable = canEdit && Boolean((localSubject || item.subject || '').trim() || (localTeacher || item.teacher || '').trim());

    return (
      <td
        onDragOver={canEdit ? e => onDragOverSlot(e, slotKey) : undefined}
        onDragLeave={canEdit ? onDragLeaveSlot : undefined}
        onDrop={canEdit ? e => onDropOnSlot(e, slotKey) : undefined}
        style={colWidth ? { width: `${colWidth}px`, minWidth: `${colWidth}px`, maxWidth: `${colWidth}px` } : undefined}
        className={`p-1 border-r border-slate-200 align-top transition-colors ${
          isDropTarget ? 'bg-blue-100/90 ring-2 ring-blue-500 ring-inset' : ''
        }`}
      >
        <div
          style={hasSubject ? colorStyle?.style : undefined}
          className={`min-h-[52px] flex flex-col justify-between p-1.5 border rounded-lg transition-all ${
            hasSubject && colorStyle?.className
              ? colorStyle.className
              : 'bg-slate-50/80 border-slate-200/90 text-slate-800'
          } ${canEdit ? 'hover:shadow-2xs' : ''} ${
            isDraggingThis ? 'opacity-30 border-dashed border-blue-400' : ''
          }`}
        >
          {canEdit ? (
            <div className="space-y-1 w-full min-w-0">
              {/* Top toolbar of cell: Grip handle, Color picker trigger & Quick picker trigger */}
              <div
                draggable={isDraggable}
                onDragStart={isDraggable ? handleDragStart : undefined}
                className={`flex items-center justify-between gap-1 pb-1 pt-0.5 px-0.5 rounded border-b border-slate-200/50 select-none ${
                  isDraggable
                    ? 'cursor-grab active:cursor-grabbing hover:bg-slate-200/40'
                    : ''
                }`}
                title={isDraggable ? 'Kéo để đổi vị trí tiết này' : undefined}
              >
                <div className="flex items-center gap-1 text-slate-400">
                  <GripVertical
                    size={12}
                    className={isDraggable ? 'text-slate-500' : 'text-slate-300 opacity-40'}
                  />
                  {isDraggable && (
                    <span className="text-[10px] font-semibold text-slate-400">Kéo</span>
                  )}
                  {hasSubject && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenColorPicker?.(localSubject || item.subject);
                      }}
                      title="Đổi màu sắc cho môn này (Bảng màu tùy chỉnh)"
                      className="w-2.5 h-2.5 rounded-full border border-slate-300 shadow-2xs hover:scale-125 transition-transform ml-0.5"
                      style={{ backgroundColor: colorStyle?.dotColor || '#94a3b8' }}
                    />
                  )}
                </div>

                <div className="flex items-center gap-1">
                  {item.linkId && (
                    <span
                      title="Tiết này đã được gắn mã liên kết môn & giáo viên"
                      className="p-0.5 text-indigo-500 bg-indigo-50/80 rounded"
                    >
                      <Link2 size={10} />
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenQuickPicker(slotKey)}
                    title="Chọn từ thư viện môn & giáo viên"
                    className="p-0.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded transition-colors"
                  >
                    <BookOpen size={11} />
                  </button>
                </div>
              </div>

              {/* Subject Textarea (Tự động kéo dãn xuống hiển thị hết tất cả chữ) */}
              <textarea
                ref={subjectTextareaRef}
                rows={1}
                draggable={false}
                placeholder="Tên môn"
                value={localSubject}
                onFocus={() => {
                  focusedFieldRef.current = 'subject';
                }}
                onCompositionStart={() => {
                  isComposingRef.current = true;
                }}
                onCompositionEnd={(e) => {
                  isComposingRef.current = false;
                  handleSubjectChange((e.target as HTMLTextAreaElement).value);
                }}
                onBlur={() => handleBlur('subject')}
                onChange={e => {
                  e.target.style.height = 'auto';
                  e.target.style.height = `${Math.max(26, e.target.scrollHeight)}px`;
                  handleSubjectChange(e.target.value);
                }}
                className="w-full px-1.5 py-0.5 bg-white/90 border border-slate-200 rounded text-xs font-bold text-slate-800 placeholder:text-slate-300 outline-none focus:border-blue-500 focus:bg-white focus:ring-1 focus:ring-blue-500/20 break-words whitespace-normal resize-none overflow-hidden leading-snug min-h-[26px]"
              />

              {/* Teacher Textarea (Tự động kéo dãn xuống) */}
              <textarea
                ref={teacherTextareaRef}
                rows={1}
                draggable={false}
                placeholder="Giáo viên"
                value={localTeacher}
                onFocus={() => {
                  focusedFieldRef.current = 'teacher';
                }}
                onCompositionStart={() => {
                  isComposingRef.current = true;
                }}
                onCompositionEnd={(e) => {
                  isComposingRef.current = false;
                  handleTeacherChange((e.target as HTMLTextAreaElement).value);
                }}
                onBlur={() => handleBlur('teacher')}
                onChange={e => {
                  e.target.style.height = 'auto';
                  e.target.style.height = `${Math.max(24, e.target.scrollHeight)}px`;
                  handleTeacherChange(e.target.value);
                }}
                className="w-full px-1.5 py-0.5 bg-white/80 border border-slate-200 rounded text-[11px] font-medium text-slate-600 placeholder:text-slate-300 outline-none focus:border-blue-500 focus:bg-white focus:ring-1 focus:ring-blue-500/20 break-words whitespace-normal resize-none overflow-hidden leading-snug min-h-[24px]"
              />
            </div>
          ) : (
            <div className="min-h-[46px] flex flex-col justify-center py-1 w-full min-w-0">
              <div className="flex items-start gap-1.5 min-w-0">
                {hasSubject && colorStyle?.dotColor && (
                  <span
                    className="w-2 h-2 rounded-full shrink-0 mt-1"
                    style={{ backgroundColor: colorStyle.dotColor }}
                  />
                )}
                <span
                  className={`text-xs font-bold break-words whitespace-normal leading-snug min-w-0 flex-1 ${
                    item.subject ? 'text-slate-900' : 'text-slate-300 italic'
                  }`}
                >
                  {item.subject || '(Trống)'}
                </span>
              </div>
              {item.teacher && (
                <div className="text-[11px] text-slate-600 font-medium mt-1 flex items-start gap-1 break-words whitespace-normal leading-tight min-w-0">
                  <User size={10} className="text-slate-400 shrink-0 mt-0.5" />
                  <span className="break-words min-w-0 flex-1">{item.teacher}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </td>
    );
  }
);

SlotCell.displayName = 'SlotCell';
