import React, { useEffect, useRef } from 'react';
import type { GraphMode, HistoryPoint, PhysicsParams, SimulationState, SystemType } from '../types';

interface TelemetryPanelProps {
  systemType: SystemType;
  params: PhysicsParams;
  simState: SimulationState;
  historyRef: React.MutableRefObject<HistoryPoint[]>;
  omega: number;
  T: number;
  vMax: number;
  aMax: number;
  totalW: number;
  activeGraph: GraphMode;
  onChangeGraph: (mode: GraphMode) => void;
}

const GRAPH_TABS: { id: GraphMode; label: string }[] = [
  { id: 'combined', label: 'x, v, a' },
  { id: 'kinematics-x', label: 'x' },
  { id: 'kinematics-v', label: 'v' },
  { id: 'kinematics-a', label: 'a' },
  { id: 'energy', label: 'Wđ, Wt' },
];

export const TelemetryPanel: React.FC<TelemetryPanelProps> = ({
  systemType,
  params,
  simState,
  historyRef,
  omega,
  T,
  vMax,
  aMax,
  totalW,
  activeGraph,
  onChangeGraph,
}) => {
  const phaseCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const graphCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const instAmp = omega > 0 ? Math.hypot(simState.x, simState.v / omega) : Math.abs(simState.x);
  const isStopped = instAmp < Math.max(1e-4, params.A * 0.005);

  // 1. Vẽ Vòng tròn lượng giác sắc nét (HiDPI / Retina)
  useEffect(() => {
    const canvas = phaseCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cssW = 220;
    const cssH = 165;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    if (canvas.width !== cssW * dpr || canvas.height !== cssH * dpr) {
      canvas.width = cssW * dpr;
      canvas.height = cssH * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = cssW / 2;
    const cy = cssH / 2;
    const r = 64;

    ctx.clearRect(0, 0, cssW, cssH);

    // Trục tọa độ sắc nét
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(16, cy);
    ctx.lineTo(cssW - 16, cy);
    ctx.moveTo(cx, 12);
    ctx.lineTo(cx, cssH - 12);
    ctx.stroke();

    // Đường tròn bán kính A ban đầu
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    const rInst = isStopped ? 0 : r * Math.min(1, instAmp / (params.A || 1));
    const px = cx + rInst * Math.cos(simState.phase);
    const py = cy - rInst * Math.sin(simState.phase);

    if (!isStopped) {
      ctx.save();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.25;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px, cy);
      ctx.stroke();
      ctx.restore();

      ctx.strokeStyle = '#6366f1';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(px, py);
      ctx.stroke();
    }

    ctx.fillStyle = isStopped ? '#94a3b8' : '#6366f1';
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isStopped ? '#94a3b8' : '#2563eb';
    ctx.beginPath();
    ctx.arc(px, cy, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 11px Nunito, system-ui, sans-serif';
    ctx.fillText('+A', cx + r + 5, cy + 4);
    ctx.fillText('-A', cx - r - 19, cy + 4);
  }, [simState.phase, isStopped, instAmp, params.A]);

  // 2. Vẽ Đồ thị thời gian thực sắc nét (HiDPI / Retina)
  useEffect(() => {
    const canvas = graphCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cssW = 260;
    const cssH = 128;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    if (canvas.width !== cssW * dpr || canvas.height !== cssH * dpr) {
      canvas.width = cssW * dpr;
      canvas.height = cssH * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cy = cssH / 2;
    ctx.clearRect(0, 0, cssW, cssH);

    // Đường lưới ngang mờ
    ctx.strokeStyle = '#f1f5f9';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, cssH * 0.25);
    ctx.lineTo(cssW, cssH * 0.25);
    ctx.moveTo(0, cssH * 0.75);
    ctx.lineTo(cssW, cssH * 0.75);
    ctx.stroke();

    // Trục thời gian 0
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(cssW, cy);
    ctx.stroke();

    const hist = historyRef.current;
    if (hist.length < 2) return;

    const drawCurve = (getter: (pt: HistoryPoint) => number, maxVal: number, color: string) => {
      const safeMax = maxVal > 0 ? maxVal : 1;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      hist.forEach((pt, idx) => {
        const px = (idx / 240) * cssW;
        const valNorm = Math.max(-1, Math.min(1, getter(pt) / safeMax));
        const py =
          activeGraph === 'energy'
            ? cssH - 12 - valNorm * (cssH - 24)
            : cy - valNorm * (cssH / 2 - 12);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    };

    if (activeGraph === 'combined' || activeGraph === 'kinematics-x') {
      drawCurve((p) => p.x, params.A, '#2563eb');
    }
    if (activeGraph === 'combined' || activeGraph === 'kinematics-v') {
      drawCurve((p) => p.v, vMax, '#16a34a');
    }
    if (activeGraph === 'combined' || activeGraph === 'kinematics-a') {
      drawCurve((p) => p.a, aMax, '#ef4444');
    }
    if (activeGraph === 'energy') {
      drawCurve((p) => p.Wd, totalW, '#f97316');
      drawCurve((p) => p.Wt, totalW, '#3b82f6');
    }
  }, [simState, historyRef, activeGraph, params.A, vMax, aMax, totalW]);

  // Luôn hiển thị Li độ x theo đơn vị cm
  const dispCm =
    systemType === 'simple-pendulum'
      ? (simState.x * params.l * 100).toFixed(1)
      : (simState.x * 100).toFixed(1);

  const refEnergy = totalW > 0 ? totalW : 0.0001;
  const wtPct = Math.min(100, (simState.Wt / refEnergy) * 100);
  const wdPct = Math.min(100, (simState.Wd / refEnergy) * 100);

  return (
    <aside className="lg:col-span-3 h-full bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 flex flex-col justify-between gap-3">
      {/* 1. Chỉ số tức thời gọn gàng */}
      <div className="grid grid-cols-2 gap-2">
        <MetricCell label="Li độ (x)" value={`${dispCm} cm`} color="text-blue-600" />
        <MetricCell label="Vận tốc (v)" value={`${simState.v.toFixed(2)} m/s`} color="text-emerald-600" />
        <MetricCell label="Lực kéo về" value={`${simState.Fkv.toFixed(2)} N`} color="text-rose-600" />
        <MetricCell label="Chu kỳ (T)" value={`${T.toFixed(2)} s`} color="text-slate-800" />
      </div>

      {/* 2. Vòng tròn lượng giác */}
      <div className="bg-slate-50 rounded-xl border border-slate-200/70 p-2.5 flex flex-col items-center">
        <div className="w-full flex items-center justify-between text-[11px] font-bold text-slate-600 mb-1">
          <span>Vòng tròn pha</span>
          <span className="font-mono text-indigo-600 tabular-nums">
            {isStopped ? 'Đã dừng' : `Φ = ${((simState.phase * 180) / Math.PI).toFixed(0)}°`}
          </span>
        </div>
        <canvas
          ref={phaseCanvasRef}
          style={{ width: 220, height: 165 }}
          className="max-w-full"
        />
      </div>

      {/* 3. Đồ thị dao động */}
      <div className="bg-slate-50 rounded-xl border border-slate-200/70 p-2.5 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] font-bold text-slate-600">Đồ thị</span>
          <div className="flex gap-1 bg-white p-0.5 rounded-lg border border-slate-200/80">
            {GRAPH_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onChangeGraph(t.id)}
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-all ${
                  activeGraph === t.id ? 'bg-blue-600 text-white' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
        <canvas
          ref={graphCanvasRef}
          style={{ width: '100%', height: 128 }}
          className="w-full bg-white rounded-lg border border-slate-200/60"
        />
      </div>

      {/* 4. Thanh năng lượng (cập nhật tức thời 60fps không trễ CSS transition) */}
      <div className="space-y-2 pt-0.5">
        <EnergyBar label="Thế năng (Wt)" valueMj={simState.Wt * 1000} pct={wtPct} barClass="bg-blue-600" textClass="text-blue-600" />
        <EnergyBar label="Động năng (Wd)" valueMj={simState.Wd * 1000} pct={wdPct} barClass="bg-orange-500" textClass="text-orange-600" />
      </div>
    </aside>
  );
};

const MetricCell: React.FC<{ label: string; value: string; color: string }> = ({
  label,
  value,
  color,
}) => (
  <div className="bg-slate-50 rounded-xl border border-slate-200/70 px-2.5 py-2">
    <div className="text-[10px] font-bold text-slate-500 uppercase">{label}</div>
    <div className={`text-sm font-mono font-extrabold tabular-nums ${color}`}>{value}</div>
  </div>
);

const EnergyBar: React.FC<{
  label: string;
  valueMj: number;
  pct: number;
  barClass: string;
  textClass: string;
}> = ({ label, valueMj, pct, barClass, textClass }) => (
  <div>
    <div className="flex justify-between text-[11px] font-semibold text-slate-600 mb-0.5">
      <span>{label}</span>
      <span className={`font-mono font-bold tabular-nums ${textClass}`}>{valueMj.toFixed(1)} mJ</span>
    </div>
    <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
      <div className={`h-full rounded-full ${barClass}`} style={{ width: `${pct}%` }} />
    </div>
  </div>
);
