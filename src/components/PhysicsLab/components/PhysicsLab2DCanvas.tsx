import React, { useEffect, useRef } from 'react';
import type { PhysicsParams, SimulationState, SystemType } from '../types';

interface PhysicsLab2DCanvasProps {
  systemType: SystemType;
  params: PhysicsParams;
  simState: SimulationState;
  deltaL0: number;
  vMax: number;
  showVelocityVector: boolean;
  showForceVector: boolean;
  showEquilibrium: boolean;
  onDragStart: () => void;
  onDragTo: (x: number) => void;
  onDragEnd: () => void;
}

const getScale2D = (A: number) => Math.min(1200, 170 / Math.max(0.14, A));

export const PhysicsLab2DCanvas: React.FC<PhysicsLab2DCanvasProps> = ({
  systemType,
  params,
  simState,
  deltaL0,
  vMax,
  showVelocityVector,
  showForceVector,
  showEquilibrium,
  onDragStart,
  onDragTo,
  onDragEnd,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef<boolean>(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const centerX = w / 2;
    const centerY = h / 2;

    ctx.clearRect(0, 0, w, h);

    // Nền lưới kỹ thuật sáng sạch
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const scale2D = getScale2D(params.A);

    if (systemType === 'spring-horizontal') {
      const yBase = centerY + 10;
      const wallX = 36;
      const eqX = centerX + 20;
      const blockX = eqX + simState.x * scale2D;

      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, yBase + 28, w, 12);
      ctx.fillStyle = '#475569';
      ctx.fillRect(wallX - 16, yBase - 60, 16, 88);

      // Lò xo zic-zac
      drawSpring2D(ctx, wallX, yBase, blockX - 28, yBase, 14, 15);

      // Vật nặng
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(blockX - 28, yBase - 28, 56, 56);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${params.m} kg`, blockX, yBase + 4);

      if (showEquilibrium) {
        drawDashedVLine(ctx, eqX, yBase - 85, yBase + 48, '#059669', 'O');
        drawDashedVLine(ctx, eqX - params.A * scale2D, yBase - 65, yBase + 45, '#e11d48', '-A');
        drawDashedVLine(ctx, eqX + params.A * scale2D, yBase - 65, yBase + 45, '#e11d48', '+A');
      }

      if (showVelocityVector && Math.abs(simState.v) > 0.01) {
        const len = (simState.v / (vMax || 1)) * 75;
        drawArrow2D(ctx, blockX, yBase - 42, blockX + len, yBase - 42, '#16a34a', 3, 'v');
      }
      if (showForceVector && Math.abs(simState.x) > 0.002) {
        const len = (-simState.x / (params.A || 0.01)) * 75;
        drawArrow2D(ctx, blockX, yBase + 52, blockX + len, yBase + 52, '#dc2626', 3, 'Fkv');
      }
    } else if (systemType === 'spring-vertical') {
      const topY = 30;
      const l0Y = 125;
      const eqY = l0Y + Math.min(80, deltaL0 * 180);
      const vScale2D = Math.min(1000, 105 / Math.max(0.12, params.A));
      const blockY = eqY + simState.x * vScale2D;

      ctx.fillStyle = '#475569';
      ctx.fillRect(centerX - 65, topY - 12, 130, 12);

      drawSpring2D(ctx, centerX, topY, centerX, blockY - 24, 14, 15);

      ctx.fillStyle = '#2563eb';
      ctx.fillRect(centerX - 26, blockY - 24, 52, 48);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${params.m} kg`, centerX, blockY + 4);

      if (showEquilibrium) {
        drawDashedHLine(ctx, centerX - 75, centerX + 75, l0Y, '#64748b', 'l₀');
        drawDashedHLine(ctx, centerX - 85, centerX + 85, eqY, '#059669', 'O');
      }

      if (showVelocityVector && Math.abs(simState.v) > 0.01) {
        const len = (simState.v / (vMax || 1)) * 65;
        drawArrow2D(ctx, centerX + 42, blockY, centerX + 42, blockY + len, '#16a34a', 3, 'v');
      }
      if (showForceVector && Math.abs(simState.x) > 0.002) {
        const len = (-simState.x / (params.A || 0.01)) * 65;
        drawArrow2D(ctx, centerX - 42, blockY, centerX - 42, blockY + len, '#dc2626', 3, 'Fkv');
      }
    } else {
      const pivotX = centerX;
      const pivotY = 44;
      const lenPx = Math.min(260, 130 + Math.log10(1 + params.l) * 90);
      const bobX = pivotX + lenPx * Math.sin(simState.x);
      const bobY = pivotY + lenPx * Math.cos(simState.x);

      ctx.fillStyle = '#475569';
      ctx.fillRect(pivotX - 50, pivotY - 10, 100, 10);

      if (showEquilibrium) {
        drawDashedVLine(ctx, pivotX, pivotY, pivotY + lenPx + 30, '#059669', 'O');
      }

      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(bobX, bobY);
      ctx.stroke();

      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.arc(bobX, bobY, 18, 0, Math.PI * 2);
      ctx.fill();

      if (showVelocityVector && Math.abs(simState.v) > 0.01) {
        const len = (simState.v / (vMax || 1)) * 65;
        drawArrow2D(
          ctx,
          bobX,
          bobY,
          bobX + len * Math.cos(simState.x),
          bobY - len * Math.sin(simState.x),
          '#16a34a',
          3,
          'v'
        );
      }
      if (showForceVector && Math.abs(simState.x) > 0.002) {
        const len = (-simState.x / (params.A || 0.01)) * 65;
        drawArrow2D(
          ctx,
          bobX,
          bobY,
          bobX + len * Math.cos(simState.x),
          bobY - len * Math.sin(simState.x),
          '#dc2626',
          3,
          'Fkv'
        );
      }
    }
  }, [systemType, params, simState, deltaL0, vMax, showVelocityVector, showForceVector, showEquilibrium]);

  const handlePointer = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    const centerX = canvas.width / 2;
    const scale2D = getScale2D(params.A);

    if (systemType === 'spring-horizontal') {
      onDragTo((x - (centerX + 20)) / scale2D);
    } else if (systemType === 'spring-vertical') {
      const eqY = 125 + Math.min(80, deltaL0 * 180);
      const vScale2D = Math.min(1000, 105 / Math.max(0.12, params.A));
      onDragTo((y - eqY) / vScale2D);
    } else {
      onDragTo(Math.atan2(x - centerX, Math.max(40, y - 44)));
    }
  };

  return (
    <div className="w-full h-full min-h-[380px] lg:min-h-[480px] bg-slate-100 flex items-center justify-center">
      <canvas
        ref={canvasRef}
        width={600}
        height={440}
        onPointerDown={(e) => {
          draggingRef.current = true;
          onDragStart();
          handlePointer(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (draggingRef.current) handlePointer(e.clientX, e.clientY);
        }}
        onPointerUp={() => {
          if (draggingRef.current) {
            draggingRef.current = false;
            onDragEnd();
          }
        }}
        onPointerLeave={() => {
          if (draggingRef.current) {
            draggingRef.current = false;
            onDragEnd();
          }
        }}
        className="w-full h-full max-h-[480px] object-contain cursor-grab active:cursor-grabbing touch-none"
      />
    </div>
  );
};

function drawSpring2D(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  coils: number,
  amp: number
) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 10) return;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;

  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  for (let i = 1; i < coils; i++) {
    const t = i / coils;
    const offset = (i % 2 === 0 ? 1 : -1) * amp;
    ctx.lineTo(x1 + dx * t + nx * offset, y1 + dy * t + ny * offset);
  }
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawDashedVLine(
  ctx: CanvasRenderingContext2D,
  x: number,
  y1: number,
  y2: number,
  color: string,
  label: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(x, y1);
  ctx.lineTo(x, y2);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.font = 'bold 11px Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y1 - 6);
  ctx.restore();
}

function drawDashedHLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  x2: number,
  y: number,
  color: string,
  label: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.font = 'bold 11px Nunito, sans-serif';
  ctx.fillText(label, x2 + 8, y + 4);
  ctx.restore();
}

function drawArrow2D(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  width: number,
  label?: string
) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const head = 8;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(angle - Math.PI / 6), y2 - head * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(x2 - head * Math.cos(angle + Math.PI / 6), y2 - head * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();

  if (label) {
    ctx.font = 'bold 11px Nunito, sans-serif';
    ctx.fillText(label, x2 + 8 * Math.cos(angle), y2 + 8 * Math.sin(angle) - 3);
  }
}
