import React, { useState, useRef, useEffect } from 'react';
import { Gauge, MoveHorizontal, Pause, Play, RotateCcw, StepForward } from 'lucide-react';
import type { SystemType } from '../types';

interface FloatingPlaybackDockProps {
  systemType: SystemType;
  isRunning: boolean;
  speedMultiplier: number;
  amplitude: number;
  pendulumLength: number;
  currentX: number;
  onToggleRun: () => void;
  onStep: () => void;
  onReset: () => void;
  onChangeSpeed: (rate: number) => void;
  onSnapToPosition: (xRadOrMeters: number) => void;
}

export const FloatingPlaybackDock: React.FC<FloatingPlaybackDockProps> = ({
  systemType,
  isRunning,
  speedMultiplier,
  amplitude,
  pendulumLength,
  currentX,
  onToggleRun,
  onStep,
  onReset,
  onChangeSpeed,
  onSnapToPosition,
}) => {
  const [isEditingSpeed, setIsEditingSpeed] = useState(false);
  const [speedDraft, setSpeedDraft] = useState(speedMultiplier.toFixed(1));
  const speedInputRef = useRef<HTMLInputElement | null>(null);

  const scaleToCm = systemType === 'simple-pendulum' ? pendulumLength * 100 : 100;
  const maxCm = amplitude * scaleToCm;
  const currentCm = currentX * scaleToCm;

  const [isEditingPos, setIsEditingPos] = useState(false);
  const [posDraft, setPosDraft] = useState(currentCm.toFixed(1));
  const posInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isEditingSpeed) setSpeedDraft(speedMultiplier.toFixed(1));
  }, [speedMultiplier, isEditingSpeed]);

  useEffect(() => {
    if (isEditingSpeed) {
      speedInputRef.current?.focus();
      speedInputRef.current?.select();
    }
  }, [isEditingSpeed]);

  useEffect(() => {
    if (!isEditingPos) setPosDraft(currentCm.toFixed(1));
  }, [currentCm, isEditingPos]);

  useEffect(() => {
    if (isEditingPos) {
      posInputRef.current?.focus();
      posInputRef.current?.select();
    }
  }, [isEditingPos]);

  const commitSpeed = () => {
    const parsed = parseFloat(speedDraft.replace(',', '.'));
    if (!Number.isNaN(parsed)) {
      const clamped = Math.max(0.1, Math.min(5.0, Math.round(parsed * 10) / 10));
      onChangeSpeed(clamped);
    }
    setIsEditingSpeed(false);
  };

  const commitPos = () => {
    const parsed = parseFloat(posDraft.replace(',', '.'));
    if (!Number.isNaN(parsed)) {
      const clampedCm = Math.max(-maxCm, Math.min(maxCm, parsed));
      onSnapToPosition(clampedCm / scaleToCm);
    }
    setIsEditingPos(false);
  };

  return (
    <div className="bg-white/90 backdrop-blur-md border border-slate-200/90 rounded-2xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 shadow-md">
      {/* Playback Core */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onToggleRun}
          aria-label={isRunning ? 'Tạm dừng mô phỏng' : 'Chạy mô phỏng'}
          className={`h-8 px-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 ${
            isRunning
              ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-xs'
              : 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs'
          }`}
        >
          {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>{isRunning ? 'Dừng' : 'Chạy'}</span>
        </button>

        <button
          type="button"
          onClick={onStep}
          aria-label="Chạy từng bước"
          title="Chạy từng bước nhỏ"
          className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-all active:scale-95"
        >
          <StepForward className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onReset}
          aria-label="Đặt lại từ đầu"
          title="Đặt lại từ đầu"
          className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-all active:scale-95"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>

      {/* Thanh kéo tốc độ tùy chỉnh (0.1x - 5.0x) + Ô bấm nhập số */}
      <div className="flex items-center gap-1.5 bg-slate-100/90 px-2 py-1 rounded-xl border border-slate-200/80">
        <Gauge className="w-3.5 h-3.5 text-slate-500 shrink-0" />
        <input
          type="range"
          aria-label="Tốc độ mô phỏng"
          min={0.1}
          max={5.0}
          step={0.1}
          value={speedMultiplier}
          onChange={(e) => onChangeSpeed(parseFloat(e.target.value))}
          className="w-16 sm:w-20 h-1.5 bg-slate-300 rounded-lg appearance-none cursor-pointer accent-blue-600"
        />
        {isEditingSpeed ? (
          <div className="flex items-center bg-white border border-blue-500 rounded-lg px-1.5 py-0.5">
            <input
              ref={speedInputRef}
              type="number"
              aria-label="Nhập tốc độ mô phỏng"
              min={0.1}
              max={5.0}
              step={0.1}
              value={speedDraft}
              onChange={(e) => setSpeedDraft(e.target.value)}
              onBlur={commitSpeed}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitSpeed();
                if (e.key === 'Escape') setIsEditingSpeed(false);
              }}
              className="w-10 text-xs font-mono font-bold text-blue-700 outline-none bg-transparent text-right"
            />
            <span className="text-[11px] font-mono font-bold text-slate-500 ml-0.5">x</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setIsEditingSpeed(true)}
            title="Bấm để nhập tốc độ (0.1x – 5.0x)"
            aria-label={`Tốc độ hiện tại ${speedMultiplier.toFixed(1)}x, bấm để nhập số`}
            className="min-w-[44px] px-1.5 py-0.5 rounded-lg bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-xs font-mono font-extrabold text-blue-600 tabular-nums transition-all cursor-text"
          >
            {speedMultiplier.toFixed(1)}x
          </button>
        )}
      </div>

      {/* Thanh kéo mốc vị trí tự do trong [-A, +A] + Ô bấm nhập số */}
      <div className="flex items-center gap-1.5 bg-slate-100/90 px-2 py-1 rounded-xl border border-slate-200/80" role="group" aria-label="Chỉnh mốc vị trí trong biên âm đến biên dương">
        <MoveHorizontal className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
        <input
          type="range"
          aria-label="Kéo vị trí dừng từ biên âm đến biên dương"
          min={-amplitude}
          max={amplitude}
          step={Math.max(0.001, amplitude / 100)}
          value={Math.max(-amplitude, Math.min(amplitude, currentX))}
          onChange={(e) => onSnapToPosition(parseFloat(e.target.value))}
          className="w-20 sm:w-24 h-1.5 bg-slate-300 rounded-lg appearance-none cursor-pointer accent-emerald-600"
        />
        {isEditingPos ? (
          <div className="flex items-center bg-white border border-emerald-500 rounded-lg px-1.5 py-0.5">
            <input
              ref={posInputRef}
              type="number"
              aria-label="Nhập li độ dừng (cm)"
              step="any"
              value={posDraft}
              onChange={(e) => setPosDraft(e.target.value)}
              onBlur={commitPos}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitPos();
                if (e.key === 'Escape') setIsEditingPos(false);
              }}
              className="w-12 text-xs font-mono font-bold text-emerald-700 outline-none bg-transparent text-right"
            />
            <span className="text-[10px] font-mono font-bold text-slate-500 ml-0.5">cm</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setIsEditingPos(true)}
            title="Bấm để nhập vị trí dừng (trong khoảng -A đến +A)"
            aria-label={`Vị trí hiện tại ${currentCm.toFixed(1)} cm, bấm để nhập`}
            className="min-w-[58px] px-1.5 py-0.5 rounded-lg bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-xs font-mono font-extrabold text-emerald-700 tabular-nums transition-all cursor-text"
          >
            {currentCm.toFixed(1)} cm
          </button>
        )}
      </div>
    </div>
  );
};
