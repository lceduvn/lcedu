import React, { useEffect, useRef } from "react";
import { SimState, GraphMode } from "./usePhysicsEngine";

interface GraphPanelProps {
  sim: SimState;
  graphMode: GraphMode;
}

// Simple canvas-based time‑series plot. Stores recent points in a circular buffer.
export const GraphPanel: React.FC<GraphPanelProps> = ({ sim, graphMode }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Keep a fixed window of recent data (e.g., last 6 seconds).
  const historyRef = useRef<SimState[]>([]);

  useEffect(() => {
    // Append current state and trim to keep ~6 s of history (assuming around 60 fps).
    historyRef.current = [...historyRef.current, sim].filter((_, i) => i >= historyRef.current.length - 360);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth * dpr;
    const height = canvas.clientHeight * dpr;
    canvas.width = width;
    canvas.height = height;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);

    // Draw axes
    ctx.strokeStyle = "#bbb";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(40, 10);
    ctx.lineTo(40, canvas.clientHeight - 30);
    ctx.lineTo(canvas.clientWidth - 10, canvas.clientHeight - 30);
    ctx.stroke();

    // Choose which field to plot based on graphMode
    const getter = (s: SimState) => {
      switch (graphMode) {
        case "x":
          return s.x;
        case "v":
          return s.v;
        case "a":
          return s.a;
        case "energy":
          return s.W; // total energy
        case "combined":
        default:
          return s.x; // default to displacement
      }
    };

    const values = historyRef.current.map(getter);
    if (values.length < 2) return;
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const range = Math.max(maxVal - minVal, 1e-6);
    const plotHeight = canvas.clientHeight - 40;
    const plotWidth = canvas.clientWidth - 50;
    ctx.strokeStyle = "#3b82f6"; // blue‑600
    ctx.lineWidth = 2;
    ctx.beginPath();
    historyRef.current.forEach((s, i) => {
      const x = 40 + (i / (values.length - 1)) * plotWidth;
      const y = 10 + ((maxVal - getter(s)) / range) * plotHeight;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }, [sim, graphMode]);

  return (
    <aside className="flex-1 p-4 bg-gray-50 border-l border-gray-200 overflow-hidden">
      <canvas id="graph-canvas" ref={canvasRef} className="w-full h-full" />
    </aside>
  );
};
