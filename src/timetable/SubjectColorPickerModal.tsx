import React, { useState } from 'react';
import { X, Palette, Pipette, Check } from 'lucide-react';
import { PRESET_COLORS, getSubjectColorStyle } from './presetsService';

interface SubjectColorPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentColor?: string;
  subjectName?: string;
  onSaveColor: (newColor: string) => void;
}

export const SubjectColorPickerModal: React.FC<SubjectColorPickerModalProps> = ({
  isOpen,
  onClose,
  currentColor = 'blue',
  subjectName = 'Môn học',
  onSaveColor,
}) => {
  // Determine if currentColor is a preset or custom hex
  const [selectedColor, setSelectedColor] = useState<string>(currentColor);
  const [customHex, setCustomHex] = useState<string>(
    currentColor.startsWith('#')
      ? currentColor
      : PRESET_COLORS.find((c) => c.id === currentColor)?.hex || '#3b82f6'
  );

  if (!isOpen) return null;

  const isPreset = !selectedColor.startsWith('#');
  const previewStyle = getSubjectColorStyle(selectedColor);

  const handlePickPreset = (presetId: string, hex: string) => {
    setSelectedColor(presetId);
    setCustomHex(hex);
  };

  const handleCustomHexChange = (hex: string) => {
    let clean = hex.trim();
    if (!clean.startsWith('#') && clean.length > 0) {
      clean = '#' + clean;
    }
    setCustomHex(clean);
    if (/^#[0-9a-fA-F]{6}$/.test(clean)) {
      setSelectedColor(clean);
    }
  };

  // EyeDropper API (Chromium / Chrome / Edge)
  const handleOpenEyeDropper = async () => {
    try {
      if ((window as any).EyeDropper) {
        const eyeDropper = new (window as any).EyeDropper();
        const res = await eyeDropper.open();
        if (res && res.sRGBHex) {
          setCustomHex(res.sRGBHex);
          setSelectedColor(res.sRGBHex);
        }
      } else {
        alert('Trình duyệt của bạn chưa hỗ trợ công cụ trích xuất màu trên màn hình. Bạn có thể chọn màu từ bảng màu hoặc nhập mã HEX.');
      }
    } catch (_) {}
  };

  const handleConfirm = () => {
    onSaveColor(selectedColor);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <Palette size={14} />
            </div>
            <div>
              <h3 className="text-xs font-bold text-slate-800">
                Chọn màu sắc cho môn &quot;{subjectName}&quot;
              </h3>
              <p className="text-[10px] text-slate-500">
                Tông màu pastel nhẹ nhàng, thanh lịch và không gây chói
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4">
          {/* Live Preview Box */}
          <div>
            <span className="block text-[11px] font-bold text-slate-600 mb-1.5">
              Xem trước hiển thị trên ô tiết:
            </span>
            <div
              style={previewStyle.style}
              className={`p-3 rounded-lg border flex items-center justify-between transition-all ${
                !selectedColor.startsWith('#') && previewStyle.className
                  ? previewStyle.className
                  : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="flex items-center gap-2">
                <span
                  className="w-3 h-3 rounded-full flex-shrink-0"
                  style={{ backgroundColor: previewStyle.dotColor }}
                />
                <div>
                  <span className="text-xs font-bold text-slate-900 block leading-tight">
                    {subjectName || 'Tên môn học'}
                  </span>
                  <span className="text-[11px] text-slate-600 font-medium block leading-tight">
                    Giáo viên bộ môn
                  </span>
                </div>
              </div>
              <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-white/70 border border-slate-200/60 text-slate-700">
                {previewStyle.dotColor || '#3b82f6'}
              </span>
            </div>
          </div>

          {/* Palette preset */}
          <div>
            <span className="block text-[11px] font-bold text-slate-600 mb-1.5">
              Bộ màu có sẵn (Khuyên dùng):
            </span>
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
              {PRESET_COLORS.map((c) => {
                const isCur = selectedColor === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handlePickPreset(c.id, c.hex)}
                    className={`flex flex-col items-center gap-1 p-2 rounded-lg border text-center transition-all ${c.bg} ${c.border} ${
                      isCur
                        ? 'ring-2 ring-indigo-600 ring-offset-1 shadow-xs scale-102 font-bold'
                        : 'hover:opacity-90 opacity-75'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full flex items-center justify-center text-white"
                      style={{ backgroundColor: c.hex }}
                    >
                      {isCur && <Check size={10} />}
                    </span>
                    <span className="text-[10px] text-slate-700 leading-tight">
                      {c.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Color (Color Wheel + HEX + EyeDropper) */}
          <div className="pt-2 border-t border-slate-100 space-y-2">
            <span className="block text-[11px] font-bold text-slate-600">
              Hoặc chọn màu tùy chỉnh tự do:
            </span>
            <div className="flex items-center gap-2">
              {/* Native color picker */}
              <div className="relative flex items-center">
                <input
                  type="color"
                  value={customHex.startsWith('#') ? customHex : '#3b82f6'}
                  onChange={(e) => {
                    handleCustomHexChange(e.target.value);
                  }}
                  className="w-9 h-9 rounded-lg border border-slate-300 p-0.5 cursor-pointer bg-white"
                  title="Mở bảng chọn màu (Color wheel)"
                />
              </div>

              {/* Hex Code Input */}
              <div className="flex-1">
                <input
                  type="text"
                  value={customHex}
                  onChange={(e) => handleCustomHexChange(e.target.value)}
                  placeholder="#3b82f6"
                  maxLength={7}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono font-bold text-slate-800 outline-none focus:bg-white focus:border-indigo-500 uppercase"
                />
              </div>

              {/* EyeDropper button */}
              {typeof window !== 'undefined' && 'EyeDropper' in window && (
                <button
                  type="button"
                  onClick={handleOpenEyeDropper}
                  className="flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg border border-slate-200 transition-colors"
                  title="Lấy màu bất kỳ trên màn hình (EyeDropper)"
                >
                  <Pipette size={13} className="text-indigo-600" />
                  <span className="hidden sm:inline">Hút màu</span>
                </button>
              )}
            </div>
            <p className="text-[10px] text-slate-400">
              Hệ thống tự động điều chỉnh độ trong suốt (pastel) để bảo đảm trang web luôn tinh tế và giữ thẩm mỹ cao nhất.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg border border-slate-200 transition-colors"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
          >
            <Check size={13} />
            <span>Áp dụng màu</span>
          </button>
        </div>
      </div>
    </div>
  );
};
