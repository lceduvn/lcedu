import React, { useState, useMemo } from 'react';
import {
  X,
  Search,
  Plus,
  BookOpen,
  User,
  Check,
  Trash2,
  Sparkles,
} from 'lucide-react';
import { UserTimetablePresets, SubjectTeacherLink } from './types';
import {
  linkSubjectAndTeacher,
  getColorClasses,
  removeLink,
} from './presetsService';

interface QuickSlotPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  userKey?: string;
  presets: UserTimetablePresets;
  onPresetsChange: (updated: UserTimetablePresets) => void;
  currentSubject: string;
  currentTeacher: string;
  currentLinkId?: string;
  onSelect: (subject: string, teacher: string, linkId?: string) => void;
  onClear: () => void;
  slotTitle?: string;
}

export const QuickSlotPickerModal: React.FC<QuickSlotPickerModalProps> = ({
  isOpen,
  onClose,
  userKey,
  presets,
  onPresetsChange,
  currentSubject,
  currentTeacher,
  currentLinkId,
  onSelect,
  onClear,
  slotTitle = 'Chọn môn & giáo viên',
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [newSubName, setNewSubName] = useState('');
  const [newTeaName, setNewTeaName] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  const filteredLinks = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return presets.links;
    return presets.links.filter(
      l =>
        l.subjectName.toLowerCase().includes(term) ||
        l.teacherName.toLowerCase().includes(term)
    );
  }, [presets.links, searchTerm]);

  if (!isOpen) return null;

  const handleQuickAddAndApply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubName.trim()) return;
    const { link, presets: updated } = linkSubjectAndTeacher(
      userKey,
      newSubName.trim(),
      newTeaName.trim()
    );
    onPresetsChange(updated);
    onSelect(link.subjectName, link.teacherName, link.id);
    setNewSubName('');
    setNewTeaName('');
    setShowAddForm(false);
    onClose();
  };

  const handleDeleteLink = (e: React.MouseEvent, linkId: string) => {
    e.stopPropagation();
    const updated = removeLink(userKey, linkId);
    onPresetsChange(updated);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-150"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shadow-xs">
              <BookOpen size={15} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800">{slotTitle}</h3>
              <p className="text-[11px] text-slate-500">
                Chọn từ thư viện đã liên kết hoặc tạo mới tại đây
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X size={17} />
          </button>
        </div>

        {/* Search bar & Actions */}
        <div className="p-3 border-b border-slate-100 space-y-2">
          <div className="relative">
            <Search
              size={15}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Tìm kiếm môn học hoặc giáo viên..."
              className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 outline-none focus:bg-white focus:border-blue-500 transition-colors"
              autoFocus
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(!showAddForm)}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg border transition-colors ${
                showAddForm
                  ? 'bg-blue-50 border-blue-200 text-blue-700'
                  : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
              }`}
            >
              <Plus size={13} />
              <span>{showAddForm ? 'Thu gọn tạo mới' : 'Tạo môn & GV mới'}</span>
            </button>

            {(currentSubject || currentTeacher) && (
              <button
                type="button"
                onClick={() => {
                  onClear();
                  onClose();
                }}
                className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg text-rose-600 hover:bg-rose-50 border border-rose-200 transition-colors"
              >
                <Trash2 size={13} />
                <span>Xóa tiết này</span>
              </button>
            )}
          </div>

          {/* Quick Create Form */}
          {showAddForm && (
            <form
              onSubmit={handleQuickAddAndApply}
              className="p-3 bg-blue-50/50 border border-blue-100 rounded-lg space-y-2 mt-2"
            >
              <div className="text-[11px] font-bold text-blue-900 flex items-center gap-1.5">
                <Sparkles size={13} className="text-blue-600" />
                <span>Tạo môn & liên kết giáo viên mới</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                    Tên môn học *
                  </label>
                  <input
                    type="text"
                    required
                    value={newSubName}
                    onChange={e => setNewSubName(e.target.value)}
                    placeholder="vd: Toán hình, Hóa..."
                    className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-xs font-medium text-slate-800 outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                    Tên giáo viên
                  </label>
                  <input
                    type="text"
                    value={newTeaName}
                    onChange={e => setNewTeaName(e.target.value)}
                    placeholder="vd: Thầy Long..."
                    className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-xs font-medium text-slate-800 outline-none focus:border-blue-500"
                  />
                </div>
              </div>
              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={!newSubName.trim()}
                  className="px-3 py-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold rounded shadow-xs transition-colors"
                >
                  Thêm và áp dụng ngay
                </button>
              </div>
            </form>
          )}
        </div>

        {/* List of existing linked pairs */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1.5 divide-y divide-slate-100">
          {filteredLinks.length === 0 ? (
            <div className="py-8 text-center text-slate-400 space-y-2">
              <BookOpen size={24} className="mx-auto text-slate-300" />
              <p className="text-xs">Chưa có liên kết môn - giáo viên nào phù hợp.</p>
              <p className="text-[11px] text-slate-500">
                Bấm &quot;Tạo môn &amp; GV mới&quot; ở trên để tạo nhanh.
              </p>
            </div>
          ) : (
            filteredLinks.map(link => {
              const colorCls = getColorClasses(link.color);
              const isSelected =
                (currentLinkId && currentLinkId === link.id) ||
                (currentSubject.trim().toLowerCase() === link.subjectName.toLowerCase() &&
                currentTeacher.trim().toLowerCase() === link.teacherName.toLowerCase());

              return (
                <div
                  key={link.id}
                  onClick={() => {
                    onSelect(link.subjectName, link.teacherName, link.id);
                    onClose();
                  }}
                  className={`group flex items-center justify-between p-2 rounded-lg cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-blue-50/80 border border-blue-200 shadow-2xs'
                      : 'hover:bg-slate-50 border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${colorCls.dot}`}
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-800">
                          {link.subjectName}
                        </span>
                        {isSelected && (
                          <span className="flex items-center gap-0.5 text-[10px] font-bold text-blue-600 bg-blue-100/70 px-1.5 py-0.2 rounded-full">
                            <Check size={10} /> Đang chọn
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 text-[11px] text-slate-500 font-medium">
                        <User size={11} className="text-slate-400" />
                        <span>{link.teacherName || 'Chưa gán giáo viên'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={e => handleDeleteLink(e, link.id)}
                      title="Xóa liên kết này"
                      className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
          <span>Tổng số {presets.links.length} liên kết có sẵn</span>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 bg-white hover:bg-slate-100 text-slate-700 font-semibold border border-slate-200 rounded-lg transition-colors"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
