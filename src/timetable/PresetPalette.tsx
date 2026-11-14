import React, { useState } from 'react';
import {
  BookOpen,
  Settings,
  GripVertical,
  Search,
  ChevronDown,
  ChevronUp,
  User,
} from 'lucide-react';
import { UserTimetablePresets } from './types';
import { getColorClasses } from './presetsService';

interface PresetPaletteProps {
  presets: UserTimetablePresets;
  onOpenManager: () => void;
  canEdit: boolean;
}

export const PresetPalette: React.FC<PresetPaletteProps> = ({
  presets,
  onOpenManager,
  canEdit,
}) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const [filter, setFilter] = useState('');

  if (!canEdit) return null;

  const filteredLinks = presets.links.filter(
    l =>
      !filter ||
      l.subjectName.toLowerCase().includes(filter.toLowerCase()) ||
      l.teacherName.toLowerCase().includes(filter.toLowerCase())
  );

  return (
    <div className="bg-white/95 backdrop-blur-sm border border-slate-200/90 rounded-xl shadow-xs overflow-hidden transition-all">
      {/* Header bar */}
      <div className="px-3 py-2 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between gap-3">
        <div
          className="flex items-center gap-2 cursor-pointer select-none"
          onClick={() => setIsExpanded(!isExpanded)}
        >
          <div className="w-6 h-6 rounded-md bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <BookOpen size={13} />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-slate-800">
              Thư viện Môn &amp; Giáo viên
            </span>
            <span className="text-[10px] font-semibold bg-indigo-100 text-indigo-700 px-1.5 py-0.2 rounded-full">
              {presets.links.length} liên kết
            </span>
          </div>
          {isExpanded ? (
            <ChevronUp size={14} className="text-slate-400 ml-1" />
          ) : (
            <ChevronDown size={14} className="text-slate-400 ml-1" />
          )}
        </div>

        {isExpanded && (
          <div className="flex items-center gap-2">
            <div className="relative hidden sm:block">
              <Search
                size={12}
                className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={filter}
                onChange={e => setFilter(e.target.value)}
                placeholder="Lọc môn, giáo viên..."
                className="w-40 pl-6 pr-2 py-0.5 bg-white border border-slate-200 rounded-md text-[11px] font-medium text-slate-800 outline-none focus:border-indigo-500"
              />
            </div>
            <button
              type="button"
              onClick={onOpenManager}
              className="flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 shadow-2xs transition-colors"
            >
              <Settings size={12} />
              <span>Quản lý</span>
            </button>
          </div>
        )}
      </div>

      {/* Expanded chip container */}
      {isExpanded && (
        <div className="p-2.5 bg-slate-50/30 max-h-48 overflow-y-auto">
          {presets.links.length === 0 ? (
            <div className="py-2.5 px-3 flex items-center justify-between text-xs text-slate-500">
              <span>
                Chưa có liên kết môn &amp; giáo viên nào. Bấm &quot;Quản lý&quot; để tạo hoặc bấm vào từng tiết để thêm.
              </span>
              <button
                type="button"
                onClick={onOpenManager}
                className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded text-xs transition-colors shadow-xs"
              >
                + Tạo liên kết đầu tiên
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5 items-center">
              <span className="text-[11px] font-medium text-slate-400 pr-1 select-none">
                Kéo thả vào tiết:
              </span>
              {filteredLinks.map(link => {
                const colorCls = getColorClasses(link.color);
                return (
                  <div
                    key={link.id}
                    draggable
                    onDragStart={e => {
                      e.dataTransfer.setData(
                        'application/json',
                        JSON.stringify({
                          type: 'preset',
                          linkId: link.id,
                          subject: link.subjectName,
                          teacher: link.teacherName,
                        })
                      );
                      e.dataTransfer.effectAllowed = 'copy';
                    }}
                    className={`group flex items-center gap-1.5 px-2 py-1 rounded-lg border cursor-grab active:cursor-grabbing select-none transition-all hover:shadow-xs ${colorCls.bg} ${colorCls.border}`}
                  >
                    <GripVertical size={11} className="text-slate-400 group-hover:text-slate-600" />
                    <span className="text-xs font-bold text-slate-800">
                      {link.subjectName}
                    </span>
                    {link.teacherName && (
                      <span className="text-[10px] text-slate-500 font-medium flex items-center gap-0.5">
                        <User size={10} className="text-slate-400" />
                        {link.teacherName}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
