import React, { useEffect, useRef, useState } from 'react';
import { usePhysicsEngine } from './usePhysicsEngine';
import { RotateCcw } from 'lucide-react'; // for potential reset icon (unused here but kept)

/** Helper to draw an arrow */
const drawArrow = (
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  lineWidth = 2
) => {
  const headLen = 10; // length of head in pixels
  const dx = x2 - x1;
  const dy = y2 - y1;
  const angle = Math.atan2(dy, dx);
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  // arrowhead
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
  ctx.lineTo(x2, y2);
  ctx.fillStyle = color;
  ctx.fill();
};

/** Draw a simple zig‑zag spring */
const drawSpring = (
  ctx: CanvasRenderingContext2D,
  xStart: number,
  yStart: number,
  xEnd: number,
  yEnd: number,
  coils = 6,
  amplitude = 10,
  color = '#4b5563',
  lineWidth = 2
) => {
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.moveTo(xStart, yStart);
  const dx = (xEnd - xStart) / (coils * 2);
  const dy = (yEnd - yStart) / (coils * 2);
  for (let i = 0; i < coils * 2; i++) {
    const nx = xStart + dx * (i + 1);
    const ny = yStart + dy * (i + 1) + (i % 2 === 0 ? -amplitude : amplitude);
    ctx.lineTo(nx, ny);
  }
  ctx.lineTo(xEnd, yEnd);
  ctx.stroke();
};

export const CanvasView: React.FC<{
  engine: ReturnType<typeof usePhysicsEngine>;
  onDragStart: (clientX: number) => void;
  onDragMove: (clientX: number) => void;
  onDragEnd: () => void;
}> = ({ engine, onDragStart, onDragMove, onDragEnd }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [tooltip, setTooltip] = useState<{x: number; y: number; text: string} | null>(null);

  // Resize handling – keep canvas dimensions up‑to‑date
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ro = new ResizeObserver(() => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.scale(dpr, dpr);
    });
    ro.observe(canvas);
    return () => ro.disconnect();
  }, []);

  // Main render loop
  useEffect(() => {
    let animId: number;
    const draw = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const rect = canvas.getBoundingClientRect();
      ctx.clearRect(0, 0, rect.width, rect.height);

      // baseline (ground) – only for horizontal view
      ctx.strokeStyle = '#e5e7eb';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, rect.height / 2);
      ctx.lineTo(rect.width, rect.height / 2);
      ctx.stroke();

      const { system, sim, equilibriumOffset, omega, showVelocity, showForce } = engine;
      const scalePx = system === 'simple-pendulum' ? 180 : 200; // px per metre (or rad)
      const cx = rect.width / 2;
      const cy = rect.height / 2;

      // compute displacement
      const disp = sim.x - equilibriumOffset;

      // Drawing per system
      if (system === 'spring-horizontal') {
        // fixed support on left
        const supportX = cx - 150;
        const supportY = cy;
        ctx.fillStyle = '#6b7280';
        ctx.fillRect(supportX - 20, supportY - 30, 20, 60); // vertical bar
        // spring from support to mass
        const massX = cx + disp * scalePx;
        drawSpring(ctx, supportX, supportY, massX - 15, supportY, 8, 6);
        // mass block
        ctx.fillStyle = '#2563eb';
        ctx.fillRect(massX - 15, supportY - 15, 30, 30);
        // equilibrium point O (optional visual)
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.arc(cx, supportY, 4, 0, Math.PI * 2);
        ctx.fill();
        // vectors
        if (showVelocity) {
          const vScale = 30;
          drawArrow(ctx, massX, supportY, massX + sim.v * vScale, supportY, '#3b82f6');
        }
        if (showForce) {
          const f = -omega * omega * disp;
          const fScale = 30;
          drawArrow(ctx, massX, supportY, massX, supportY - f * fScale, '#ef4444');
        }
      } else if (system === 'spring-vertical') {
        const topY = 20;
        const yPos = topY + (equilibriumOffset + sim.x) * scalePx;
        // support hook
        ctx.fillStyle = '#6b7280';
        ctx.fillRect(cx - 10, topY - 20, 20, 20);
        // spring
        drawSpring(ctx, cx, topY, cx, yPos - 15, 8, 6);
        // mass block
        ctx.fillStyle = '#2563eb';
        ctx.fillRect(cx - 15, yPos - 15, 30, 30);
        // equilibrium point O
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        const oY = topY + equilibriumOffset * scalePx;
        ctx.arc(cx, oY, 4, 0, Math.PI * 2);
        ctx.fill();
        // vectors (vertical)
        if (showVelocity) {
          const vScale = 30;
          drawArrow(ctx, cx, yPos, cx, yPos + sim.v * vScale, '#3b82f6');
        }
        if (showForce) {
          const f = -omega * omega * (sim.x - equilibriumOffset);
          const fScale = 30;
          drawArrow(ctx, cx, yPos, cx, yPos - f * fScale, '#ef4444');
        }
      } else if (system === 'simple-pendulum') {
        const lengthPx = engine.params.l * scalePx;
        const bobX = cx + lengthPx * Math.sin(sim.x);
        const bobY = cy + lengthPx * Math.cos(sim.x);
        // rod
        ctx.strokeStyle = '#4b5563';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(bobX, bobY);
        ctx.stroke();
        // bob
        ctx.fillStyle = '#2563eb';
        ctx.beginPath();
        ctx.arc(bobX, bobY, 12, 0, Math.PI * 2);
        ctx.fill();
        // equilibrium point O (pivot)
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.arc(cx, cy, 4, 0, Math.PI * 2);
        ctx.fill();
        // velocity vector (tangent)
        if (showVelocity) {
          const vScale = 30;
          const vx = sim.v * Math.cos(sim.x) * vScale;
          const vy = -sim.v * Math.sin(sim.x) * vScale;
          drawArrow(ctx, bobX, bobY, bobX + vx, bobY + vy, '#3b82f6');
        }
        // restoring force vector (radial)
        if (showForce) {
          const f = -omega * omega * sim.x;
          const fScale = 30;
          const fx = f * Math.sin(sim.x) * fScale;
          const fy = f * Math.cos(sim.x) * fScale;
          drawArrow(ctx, bobX, bobY, bobX - fx, bobY - fy, '#ef4444');
        }
      }

      animId = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(animId);
  }, [engine]);

  // Mouse interaction – drag to set displacement
  const handleMouseDown = (e: React.MouseEvent) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    onDragStart(e.clientX - rect.left);
    // tooltip on click
    const { system, sim } = engine;
    const txt = `t: ${sim.t.toFixed(2)} s | x: ${sim.x.toFixed(3)} | v: ${sim.v.toFixed(3)} | a: ${sim.a.toFixed(3)} | Động năng: ${sim.Wd.toFixed(2)} | Thế năng: ${sim.Wt.toFixed(2)} | Cơ năng: ${sim.W.toFixed(2)}`;
    setTooltip({ x: e.clientX, y: e.clientY, text: txt });
  };
  const handleMouseMove = (e: React.MouseEvent) => {
    if (e.buttons !== 1) return;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    onDragMove(e.clientX - rect.left);
  };
  const handleMouseUp = () => {
    onDragEnd();
    setTooltip(null);
  };

  return (
    <main className="flex-1 relative bg-white" id="physics-canvas">
      <canvas
        ref={canvasRef}
        className="w-full h-full select-none"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      />
      {tooltip && (
        <div
          style={{ top: tooltip.y + 10, left: tooltip.x + 10 }}
          className="absolute bg-gray-800 text-white text-xs px-2 py-1 rounded shadow-md pointer-events-none"
        >
          {tooltip.text}
        </div>
      )}
    </main>
  );
};
