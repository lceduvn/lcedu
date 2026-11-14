import React, { useState, useMemo } from 'react';
import {
  X,
  GitMerge,
  Calendar,
  AlertCircle,
  Check,
  Search,
  ArrowRight,
  Info,
} from 'lucide-react';
import { TimetableData, TimetableWeekData } from './types';

interface MergeTimetableModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetTimetable: TimetableData; // Thời khóa biểu A (giữ nguyên thuộc tính chính)
  availableTimetables: TimetableData[];
  onConfirmMerge: (
    sourceTimetable: TimetableData,
    selectedWeekNums: number[],
    mode: 'append' | 'overwrite'
  ) => void;
}

export const MergeTimetableModal: React.FC<MergeTimetableModalProps> = ({
  isOpen,
  onClose,
  targetTimetable,
  availableTimetables,
  onConfirmMerge,
}) => {
  const [selectedSourceId, setSelectedSourceId] = useState<string>('');
  const [customSourceId, setCustomSourceId] = useState<string>('');
  const [mergeMode, setMergeMode] = useState<'append' | 'overwrite'>('append');
  const [selectedWeeks, setSelectedWeeks] = useState<number[]>([]);
  const [searchTerm, setSearchTerm] = useState('');

  // Lọc danh sách TKB khác TKB hiện tại (TKB A)
  const candidateTimetables = useMemo(() => {
    return availableTimetables.filter(
      (t) => t.id.toLowerCase() !== targetTimetable.id.toLowerCase()
    );
  }, [availableTimetables, targetTimetable.id]);

  // Tìm TKB B được chọn
  const sourceTimetable = useMemo(() => {
    const idToFind = selectedSourceId || customSourceId.trim();
    if (!idToFind) return null;
    return (
      candidateTimetables.find(
        (t) => t.id.toLowerCase() === idToFind.toLowerCase()
      ) || null
    );
  }, [candidateTimetables, selectedSourceId, customSourceId]);

  // Lấy danh sách các tuần của TKB B
  const sourceWeeksList = useMemo(() => {
    if (!sourceTimetable) return [];
    if (sourceTimetable.weeks && Object.keys(sourceTimetable.weeks).length > 0) {
      return Object.keys(sourceTimetable.weeks)
        .map(Number)
        .filter((n) => !isNaN(n) && n > 0)
        .sort((a, b) => a - b);
    }
    return [1];
  }, [sourceTimetable]);

  // Cập nhật selectedWeeks khi chọn TKB B mới
  const handleSelectSource = (id: string) => {
    setSelectedSourceId(id);
    const target = candidateTimetables.find((t) => t.id === id);
    if (target) {
      const weeks =
        target.weeks && Object.keys(target.weeks).length > 0
          ? Object.keys(target.weeks).map(Number).filter((n) => !isNaN(n))
          : [1];
      setSelectedWeeks(weeks);
    }
  };

  const toggleWeekSelection = (w: number) => {
    if (selectedWeeks.includes(w)) {
      setSelectedWeeks(selectedWeeks.filter((item) => item !== w));
    } else {
      setSelectedWeeks([...selectedWeeks, w].sort((a, b) => a - b));
    }
  };

  if (!isOpen) return null;

  const handleExecuteMerge = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceTimetable) {
      alert('Vui lòng chọn thời khóa biểu B để gộp.');
      return;
    }
    if (selectedWeeks.length === 0) {
      alert('Vui lòng chọn ít nhất một tuần từ thời khóa biểu B để gộp.');
      return;
    }

    onConfirmMerge(sourceTimetable, selectedWeeks, mergeMode);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <GitMerge size={17} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800">
                Gộp thời khóa biểu B vào A
              </h3>
              <p className="text-[11px] text-slate-500">
                Giữ nguyên toàn bộ thuộc tính chính của A, tích hợp các tuần từ B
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

        {/* Body */}
        <form onSubmit={handleExecuteMerge} className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Explanation Banner */}
          <div className="p-3 bg-blue-50/60 border border-blue-200/80 rounded-xl text-xs space-y-1.5 text-blue-900">
            <div className="flex items-center gap-1.5 font-bold">
              <Info size={14} className="text-blue-600 shrink-0" />
              <span>Nguyên tắc giữ nguyên thuộc tính:</span>
            </div>
            <ul className="list-disc pl-5 space-y-0.5 text-[11px] text-blue-800/90 leading-relaxed">
              <li>
                <strong>Thuộc tính chính của A được bảo toàn 100%:</strong> Tên thời khóa biểu, mã liên kết, trường, lớp, năm học, quyền sở hữu và thành viên chia sẻ.
              </li>
              <li>
                <strong>Thuộc tính của B là thuộc tính riêng của các tuần được gộp:</strong> Lịch học, ngày bắt đầu/kết thúc, ghi chú, lịch học thêm của từng tuần từ B sẽ được giữ nguyên vẹn.
              </li>
            </ul>
          </div>

          {/* Section 1: Chọn TKB B */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700">
              Bước 1: Chọn thời khóa biểu nguồn (B) để gộp vào TKB này
            </label>

            {/* Quick search filter */}
            <div className="relative">
              <Search
                size={14}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm TKB theo mã, tên hoặc lớp..."
                className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 outline-none focus:bg-white focus:border-indigo-500"
              />
            </div>

            {/* List candidate timetables */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
              {candidateTimetables
                .filter(
                  (t) =>
                    !searchTerm ||
                    t.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    t.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    t.gradeClass?.toLowerCase().includes(searchTerm.toLowerCase())
                )
                .map((t) => {
                  const isSelected =
                    selectedSourceId.toLowerCase() === t.id.toLowerCase();
                  const weeksCount = t.weeks ? Object.keys(t.weeks).length : 1;

                  return (
                    <div
                      key={t.id}
                      onClick={() => handleSelectSource(t.id)}
                      className={`p-2.5 rounded-lg border cursor-pointer transition-all ${
                        isSelected
                          ? 'border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-500'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-slate-800">
                          {t.id}
                        </span>
                        <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-slate-100 text-slate-600">
                          {weeksCount} tuần
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-slate-700 truncate mt-0.5">
                        {t.title || t.id}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                        {t.school || t.gradeClass
                          ? `${t.school || ''} - ${t.gradeClass || ''}`
                          : 'Chưa có thông tin trường/lớp'}
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>

          {/* Section 2: Thông tin TKB B và chọn tuần */}
          {sourceTimetable && (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
              <div className="flex items-center justify-between border-b border-slate-200/80 pb-2">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Đã chọn TKB nguồn (B)
                  </span>
                  <span className="text-xs font-bold text-slate-800">
                    {sourceTimetable.title} ({sourceTimetable.id})
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 text-right">
                  <span>{sourceTimetable.school || ''}</span>
                  {sourceTimetable.gradeClass && (
                    <span className="ml-1 font-semibold text-slate-700">
                      - Lớp {sourceTimetable.gradeClass}
                    </span>
                  )}
                </div>
              </div>

              {/* Chọn các tuần từ B */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700 flex items-center gap-1">
                    <Calendar size={13} className="text-indigo-600" />
                    <span>Chọn tuần từ B muốn gộp ({selectedWeeks.length}/{sourceWeeksList.length})</span>
                  </span>
                  <div className="flex items-center gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setSelectedWeeks(sourceWeeksList)}
                      className="text-indigo-600 hover:underline font-semibold"
                    >
                      Chọn tất cả
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={() => setSelectedWeeks([])}
                      className="text-slate-500 hover:underline"
                    >
                      Bỏ chọn
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {sourceWeeksList.map((wNum) => {
                    const isChecked = selectedWeeks.includes(wNum);
                    const weekData = sourceTimetable.weeks?.[wNum] || {
                      startDate: sourceTimetable.startDate,
                      endDate: sourceTimetable.endDate,
                    };
                    const dateRange =
                      weekData.startDate || weekData.endDate
                        ? `${weekData.startDate || '?'} → ${weekData.endDate || '?'}`
                        : '';

                    return (
                      <button
                        key={wNum}
                        type="button"
                        onClick={() => toggleWeekSelection(wNum)}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition-all ${
                          isChecked
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {isChecked ? <Check size={12} /> : null}
                        <span>Tuần {wNum}</span>
                        {dateRange && (
                          <span
                            className={`text-[10px] font-normal ${
                              isChecked ? 'text-indigo-200' : 'text-slate-400'
                            }`}
                          >
                            ({dateRange})
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Section 3: Chế độ gộp */}
              <div className="space-y-1.5 pt-2 border-t border-slate-200/80">
                <span className="block text-xs font-bold text-slate-700">
                  Phương thức gộp tuần vào TKB A:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label
                    className={`p-2.5 rounded-lg border cursor-pointer text-xs transition-colors ${
                      mergeMode === 'append'
                        ? 'border-indigo-600 bg-white ring-1 ring-indigo-500'
                        : 'border-slate-200 bg-white hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="merge_mode"
                        checked={mergeMode === 'append'}
                        onChange={() => setMergeMode('append')}
                        className="text-indigo-600"
                      />
                      <span className="font-bold text-slate-800">
                        Thêm nối tiếp vào sau (Khuyến nghị)
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1 pl-5">
                      Các tuần từ B sẽ được đánh số tiếp theo sau tuần cuối cùng của A, giữ trọn vẹn mọi tuần của A.
                    </p>
                  </label>

                  <label
                    className={`p-2.5 rounded-lg border cursor-pointer text-xs transition-colors ${
                      mergeMode === 'overwrite'
                        ? 'border-indigo-600 bg-white ring-1 ring-indigo-500'
                        : 'border-slate-200 bg-white hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="merge_mode"
                        checked={mergeMode === 'overwrite'}
                        onChange={() => setMergeMode('overwrite')}
                        className="text-indigo-600"
                      />
                      <span className="font-bold text-slate-800">
                        Ghi đè theo số tuần tương ứng
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1 pl-5">
                      Nếu A đã có tuần cùng số, dữ liệu tuần của B sẽ thay thế tuần đó của A.
                    </p>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* Footer actions */}
          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors"
            >
              Hủy
            </button>

            <button
              type="submit"
              disabled={!sourceTimetable || selectedWeeks.length === 0}
              className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold rounded-lg transition-colors shadow-xs flex items-center gap-1.5"
            >
              <GitMerge size={14} />
              <span>Xác nhận gộp vào TKB A</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
