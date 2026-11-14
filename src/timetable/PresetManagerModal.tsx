import React, { useState } from 'react';
import {
  X,
  BookOpen,
  User,
  Plus,
  Trash2,
  Link as LinkIcon,
  Palette,
  Search,
  Pencil,
  Check,
} from 'lucide-react';
import { UserTimetablePresets, PresetSubject } from './types';
import {
  PRESET_COLORS,
  getColorClasses,
  getSubjectColorStyle,
  updateSubjectColor,
  ensureSubject,
  ensureTeacher,
  linkSubjectAndTeacher,
  removeLink,
  removeSubject,
  removeTeacher,
  updateSubject,
  updateTeacher,
  updateLink,
} from './presetsService';
import { SubjectColorPickerModal } from './SubjectColorPickerModal';

interface PresetManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  userKey?: string;
  presets: UserTimetablePresets;
  onPresetsChange: (updated: UserTimetablePresets) => void;
}

export const PresetManagerModal: React.FC<PresetManagerModalProps> = ({
  isOpen,
  onClose,
  userKey,
  presets,
  onPresetsChange,
}) => {
  const [activeTab, setActiveTab] = useState<'links' | 'subjects' | 'teachers'>('links');
  const [searchTerm, setSearchTerm] = useState('');

  // Form states
  const [subName, setSubName] = useState('');
  const [subColor, setSubColor] = useState('blue');

  const [teaName, setTeaName] = useState('');

  const [linkSubName, setLinkSubName] = useState('');
  const [linkTeaName, setLinkTeaName] = useState('');

  // Edit Link State
  const [editingLinkId, setEditingLinkId] = useState<string | null>(null);
  const [editLinkSub, setEditLinkSub] = useState('');
  const [editLinkTea, setEditLinkTea] = useState('');

  // Edit Subject State
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [editSubName, setEditSubName] = useState('');

  // Edit Teacher State
  const [editingTeaId, setEditingTeaId] = useState<string | null>(null);
  const [editTeaName, setEditTeaName] = useState('');

  // Color picker modal for a subject
  const [colorPickerTarget, setColorPickerTarget] = useState<PresetSubject | null>(null);

  if (!isOpen) return null;

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subName.trim()) return;
    const { presets: updated } = ensureSubject(userKey, subName.trim(), subColor);
    onPresetsChange(updated);
    setSubName('');
  };

  const handleAddTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!teaName.trim()) return;
    const { presets: updated } = ensureTeacher(userKey, teaName.trim());
    onPresetsChange(updated);
    setTeaName('');
  };

  const handleCreateLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkSubName.trim() || !linkTeaName.trim()) return;
    const { presets: updated } = linkSubjectAndTeacher(
      userKey,
      linkSubName.trim(),
      linkTeaName.trim()
    );
    onPresetsChange(updated);
    setLinkSubName('');
    setLinkTeaName('');
  };

  const handleSaveEditLink = (linkId: string) => {
    if (!editLinkSub.trim() || !editLinkTea.trim()) return;
    const updated = updateLink(userKey, linkId, editLinkSub.trim(), editLinkTea.trim());
    onPresetsChange(updated);
    setEditingLinkId(null);
  };

  const handleSaveEditSubject = (subId: string) => {
    if (!editSubName.trim()) return;
    const updated = updateSubject(userKey, subId, editSubName.trim());
    onPresetsChange(updated);
    setEditingSubId(null);
  };

  const handleSaveEditTeacher = (teaId: string) => {
    if (!editTeaName.trim()) return;
    const updated = updateTeacher(userKey, teaId, editTeaName.trim());
    onPresetsChange(updated);
    setEditingTeaId(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-150"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <BookOpen size={16} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800">
                Quản lý Môn học &amp; Giáo viên
              </h3>
              <p className="text-[11px] text-slate-500">
                Chỉnh sửa tên môn, giáo viên, màu sắc và liên kết linh hoạt
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tab switcher */}
        <div className="flex border-b border-slate-200 px-4 pt-2 bg-slate-50/50 gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab('links');
              setEditingLinkId(null);
            }}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-bold border-b-2 transition-all ${
              activeTab === 'links'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <LinkIcon size={14} />
            <span>Liên kết Môn - GV ({presets.links.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('subjects');
              setEditingSubId(null);
            }}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-bold border-b-2 transition-all ${
              activeTab === 'subjects'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <BookOpen size={14} />
            <span>Môn học ({presets.subjects.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('teachers');
              setEditingTeaId(null);
            }}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-bold border-b-2 transition-all ${
              activeTab === 'teachers'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <User size={14} />
            <span>Giáo viên ({presets.teachers.length})</span>
          </button>
        </div>

        {/* Body based on tab */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* TAB 1: LINKS */}
          {activeTab === 'links' && (
            <div className="space-y-4">
              {/* Form create link */}
              <form
                onSubmit={handleCreateLink}
                className="p-3 bg-indigo-50/50 border border-indigo-100 rounded-lg space-y-2.5"
              >
                <div className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                  <Plus size={14} className="text-indigo-600" />
                  <span>Tạo liên kết mới (1 Môn nhiều GV, 1 GV nhiều Môn)</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Môn học *
                    </label>
                    <input
                      type="text"
                      list="preset-subjects-list"
                      required
                      value={linkSubName}
                      onChange={e => setLinkSubName(e.target.value)}
                      placeholder="Chọn hoặc nhập môn mới..."
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-800 outline-none focus:border-indigo-500"
                    />
                    <datalist id="preset-subjects-list">
                      {presets.subjects.map(s => (
                        <option key={s.id} value={s.name} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Giáo viên *
                    </label>
                    <input
                      type="text"
                      list="preset-teachers-list"
                      required
                      value={linkTeaName}
                      onChange={e => setLinkTeaName(e.target.value)}
                      placeholder="Chọn hoặc nhập tên GV..."
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-800 outline-none focus:border-indigo-500"
                    />
                    <datalist id="preset-teachers-list">
                      {presets.teachers.map(t => (
                        <option key={t.id} value={t.name} />
                      ))}
                    </datalist>
                  </div>
                </div>
                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
                  >
                    <LinkIcon size={13} />
                    <span>Thêm liên kết</span>
                  </button>
                </div>
              </form>

              {/* Search */}
              <div className="relative">
                <Search
                  size={14}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  placeholder="Lọc liên kết theo môn hoặc giáo viên..."
                  className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 outline-none focus:bg-white focus:border-indigo-500"
                />
              </div>

              {/* List */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
                {presets.links
                  .filter(
                    l =>
                      !searchTerm ||
                      l.subjectName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                      l.teacherName.toLowerCase().includes(searchTerm.toLowerCase())
                  )
                  .map(link => {
                    const colorCls = getColorClasses(link.color);
                    const isEditingThis = editingLinkId === link.id;

                    if (isEditingThis) {
                      return (
                        <div
                          key={link.id}
                          className="p-2.5 bg-blue-50/50 border border-blue-200 rounded-lg shadow-xs space-y-2 col-span-1 sm:col-span-2"
                        >
                          <div className="text-[11px] font-bold text-blue-900">
                            Chỉnh sửa liên kết Môn - Giáo viên
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Môn học</label>
                              <input
                                type="text"
                                list="preset-subjects-list"
                                value={editLinkSub}
                                onChange={e => setEditLinkSub(e.target.value)}
                                className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-xs font-medium text-slate-800 outline-none focus:border-blue-500"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Giáo viên</label>
                              <input
                                type="text"
                                list="preset-teachers-list"
                                value={editLinkTea}
                                onChange={e => setEditLinkTea(e.target.value)}
                                className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-xs font-medium text-slate-800 outline-none focus:border-blue-500"
                              />
                            </div>
                          </div>
                          <div className="flex justify-end gap-1.5 pt-1">
                            <button
                              type="button"
                              onClick={() => setEditingLinkId(null)}
                              className="px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-100 rounded transition-colors"
                            >
                              Hủy
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveEditLink(link.id)}
                              className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded shadow-xs transition-colors flex items-center gap-1"
                            >
                              <Check size={12} />
                              <span>Lưu liên kết</span>
                            </button>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={link.id}
                        className="flex items-center justify-between p-2.5 bg-white border border-slate-200 rounded-lg shadow-2xs hover:border-slate-300 transition-colors"
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1 mr-2">
                          <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${colorCls.dot}`} />
                          <div className="min-w-0">
                            <span className="text-xs font-bold text-slate-800 block truncate">
                              {link.subjectName}
                            </span>
                            <span className="text-[11px] text-slate-500 font-medium flex items-center gap-1 truncate">
                              <User size={11} className="text-slate-400 flex-shrink-0" />
                              <span className="truncate">{link.teacherName}</span>
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 flex-shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingLinkId(link.id);
                              setEditLinkSub(link.subjectName);
                              setEditLinkTea(link.teacherName);
                            }}
                            title="Sửa liên kết này thay vì phải xóa"
                            className="p-1 rounded text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const updated = removeLink(userKey, link.id);
                              onPresetsChange(updated);
                            }}
                            title="Xóa liên kết"
                            className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* TAB 2: SUBJECTS */}
          {activeTab === 'subjects' && (
            <div className="space-y-4">
              <form
                onSubmit={handleAddSubject}
                className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5"
              >
                <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Plus size={14} className="text-blue-600" />
                  <span>Thêm môn học mới</span>
                </div>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    required
                    value={subName}
                    onChange={e => setSubName(e.target.value)}
                    placeholder="Tên môn học (vd: Lịch sử, Tin học...)"
                    className="flex-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-800 outline-none focus:border-blue-500"
                  />
                  <div className="flex items-center gap-1.5">
                    <Palette size={14} className="text-slate-400" />
                    <select
                      value={subColor.startsWith('#') ? 'custom' : subColor}
                      onChange={e => {
                        const val = e.target.value;
                        if (val !== 'custom') {
                          setSubColor(val);
                        }
                      }}
                      className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 outline-none"
                    >
                      {PRESET_COLORS.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                      <option value="custom">Tùy chỉnh...</option>
                    </select>

                    <input
                      type="color"
                      value={subColor.startsWith('#') ? subColor : (PRESET_COLORS.find(c => c.id === subColor)?.hex || '#3b82f6')}
                      onChange={e => setSubColor(e.target.value)}
                      title="Chọn màu tùy chỉnh cho môn"
                      className="w-7 h-7 rounded border border-slate-200 p-0.5 cursor-pointer bg-white"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-xs transition-colors shrink-0"
                  >
                    Thêm môn
                  </button>
                </div>
              </form>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-72 overflow-y-auto pr-1">
                {presets.subjects.map(s => {
                  const colorStyle = getSubjectColorStyle(s.color);
                  const isEditingThis = editingSubId === s.id;

                  if (isEditingThis) {
                    return (
                      <div
                        key={s.id}
                        className="p-2 border border-blue-300 bg-blue-50/50 rounded-lg shadow-2xs space-y-1.5"
                      >
                        <input
                          type="text"
                          value={editSubName}
                          onChange={e => setEditSubName(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === 'Enter') handleSaveEditSubject(s.id);
                          }}
                          className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                          autoFocus
                        />
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setEditingSubId(null)}
                            className="px-2 py-0.5 text-[11px] text-slate-600 hover:bg-slate-100 rounded"
                          >
                            Hủy
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveEditSubject(s.id)}
                            className="px-2.5 py-0.5 bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold rounded shadow-xs"
                          >
                            Lưu
                          </button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={s.id}
                      style={s.color?.startsWith('#') ? colorStyle.style : undefined}
                      className={`flex items-center justify-between p-2 border rounded-lg shadow-2xs transition-colors ${
                        !s.color?.startsWith('#') && colorStyle.className ? colorStyle.className : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0 mr-1">
                        <button
                          type="button"
                          onClick={() => setColorPickerTarget(s)}
                          title="Bấm để mở bảng chọn màu hoàn chỉnh (Preset + Color Wheel + HEX + EyeDropper)"
                          className="w-4 h-4 rounded-full border border-slate-300 shadow-2xs flex-shrink-0 cursor-pointer hover:scale-110 transition-transform"
                          style={{ backgroundColor: colorStyle.dotColor || '#3b82f6' }}
                        />
                        <span className="text-xs font-bold text-slate-800 truncate" title={s.name}>
                          {s.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSubId(s.id);
                            setEditSubName(s.name);
                          }}
                          title="Đổi tên môn học này"
                          className="p-1 rounded text-slate-400 hover:text-blue-600 hover:bg-white/60 transition-colors"
                        >
                          <Pencil size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const updated = removeSubject(userKey, s.id);
                            onPresetsChange(updated);
                          }}
                          title="Xóa môn"
                          className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: TEACHERS */}
          {activeTab === 'teachers' && (
            <div className="space-y-4">
              <form
                onSubmit={handleAddTeacher}
                className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5"
              >
                <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Plus size={14} className="text-blue-600" />
                  <span>Thêm giáo viên mới</span>
                </div>
                <div className="flex gap-2.5">
                  <input
                    type="text"
                    required
                    value={teaName}
                    onChange={e => setTeaName(e.target.value)}
                    placeholder="Tên giáo viên (vd: Thầy Minh, Cô Hà...)"
                    className="flex-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-800 outline-none focus:border-blue-500"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-xs transition-colors shrink-0"
                  >
                    Thêm giáo viên
                  </button>
                </div>
              </form>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-72 overflow-y-auto pr-1">
                {presets.teachers.map(t => {
                  const isEditingThis = editingTeaId === t.id;

                  if (isEditingThis) {
                    return (
                      <div
                        key={t.id}
                        className="p-2 border border-blue-300 bg-blue-50/50 rounded-lg shadow-2xs space-y-1.5"
                      >
                        <input
                          type="text"
                          value={editTeaName}
                          onChange={e => setEditTeaName(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === 'Enter') handleSaveEditTeacher(t.id);
                          }}
                          className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                          autoFocus
                        />
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setEditingTeaId(null)}
                            className="px-2 py-0.5 text-[11px] text-slate-600 hover:bg-slate-100 rounded"
                          >
                            Hủy
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveEditTeacher(t.id)}
                            className="px-2.5 py-0.5 bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold rounded shadow-xs"
                          >
                            Lưu
                          </button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={t.id}
                      className="flex items-center justify-between p-2 bg-white border border-slate-200 rounded-lg shadow-2xs"
                    >
                      <div className="flex items-center gap-2 min-w-0 mr-1">
                        <User size={13} className="text-slate-400 flex-shrink-0" />
                        <span className="text-xs font-bold text-slate-800 truncate" title={t.name}>
                          {t.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTeaId(t.id);
                            setEditTeaName(t.name);
                          }}
                          title="Đổi tên giáo viên này"
                          className="p-1 rounded text-slate-400 hover:text-blue-600 hover:bg-slate-100 transition-colors"
                        >
                          <Pencil size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const updated = removeTeacher(userKey, t.id);
                            onPresetsChange(updated);
                          }}
                          title="Xóa giáo viên"
                          className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
          <span className="text-[11px] text-slate-500">
            Dữ liệu được lưu vĩnh viễn và dùng chung cho mọi thời khóa biểu
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-lg transition-colors shadow-xs"
          >
            Hoàn tất
          </button>
        </div>
      </div>

      {/* Color picker popup modal */}
      {colorPickerTarget && (
        <SubjectColorPickerModal
          isOpen={Boolean(colorPickerTarget)}
          onClose={() => setColorPickerTarget(null)}
          currentColor={colorPickerTarget.color || 'blue'}
          subjectName={colorPickerTarget.name}
          onSaveColor={newColor => {
            const updated = updateSubjectColor(userKey, colorPickerTarget.id, newColor);
            onPresetsChange(updated);
          }}
        />
      )}
    </div>
  );
};
