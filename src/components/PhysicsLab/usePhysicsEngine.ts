// src/components/PhysicsLab/usePhysicsEngine.ts
import { useState, useRef, useCallback, useMemo } from "react";

export type SystemType = "spring-horizontal" | "spring-vertical" | "simple-pendulum";
export type GraphMode = "combined" | "x" | "v" | "a" | "energy";

export interface PhysicsParams {
  m: number; // kg
  k: number; // N/m (spring constant)
  l: number; // m (pendulum length)
  A: number; // amplitude (m or rad)
  phi: number; // initial phase (rad)
  friction: boolean; // linear damping
  g: number; // 9.81 m/s²
}

export interface SimState {
  t: number; // s
  x: number; // displacement (m) or angle (rad)
  v: number; // velocity (m/s) or angular velocity (rad/s)
  a: number; // acceleration (m/s²) or angular accel (rad/s²)
  Wd: number; // kinetic energy (J)
  Wt: number; // potential energy (J)
  W: number; // total energy (J)
}

/**
 * Hook that encapsulates the physics engine.
 * Uses Velocity‑Verlet integration for energy‑conserving updates.
 * Exposes all UI‑state (system, params, graphMode, toggles, speed, etc.)
 */
export function usePhysicsEngine(initialParams: PhysicsParams, initialSystem: SystemType) {
  // ----- UI / configuration state -----
  const [system, setSystem] = useState<SystemType>(initialSystem);
  const [params, setParams] = useState<PhysicsParams>(initialParams);
  const [graphMode, setGraphMode] = useState<GraphMode>("combined");
  const [isRunning, setRunning] = useState(true);
  const [showVelocity, setShowVelocity] = useState(true);
  const [showForce, setShowForce] = useState(true);
  const [speedMultiplier, setSpeedMultiplier] = useState(1);

  // ----- animation refs -----
  const requestRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

  // ----- derived physics constants -----
  const omega = useMemo(() => {
    if (system === "simple-pendulum") {
      return params.l > 0 ? Math.sqrt(params.g / params.l) : 0;
    }
    // springs (horizontal & vertical) share ω = √(k/m)
    return params.m > 0 ? Math.sqrt(params.k / params.m) : 0;
  }, [system, params.k, params.m, params.l, params.g]);

  const equilibriumOffset = useMemo(() => {
    // only vertical spring has static offset Δl₀ = mg/k
    if (system === "spring-vertical") {
      return (params.m * params.g) / params.k;
    }
    return 0;
  }, [system, params.m, params.g, params.k]);

  // ----- energy calculator -----
  const computeEnergy = useCallback(
    (x: number, v: number) => {
      const kinetic = 0.5 * params.m * v * v;
      let potential = 0;
      if (system === "simple-pendulum") {
        // x is θ (rad)
        potential = params.m * params.g * params.l * (1 - Math.cos(x));
      } else {
        // spring → displacement from equilibrium
        const disp = x - equilibriumOffset;
        potential = 0.5 * params.k * disp * disp;
      }
      return { Wd: kinetic, Wt: potential, W: kinetic + potential };
    },
    [params, system, equilibriumOffset]
  );

  // ----- initial simulation state -----
  const [sim, setSim] = useState<SimState>(() => {
    const x0 = params.A; // start at amplitude
    const v0 = 0;
    const { Wd, Wt, W } = computeEnergy(x0, v0);
    return { t: 0, x: x0, v: v0, a: -omega * omega * (x0 - equilibriumOffset), Wd, Wt, W };
  });

  // ----- core integration (Velocity‑Verlet) -----
  const tick = useCallback(
    (timestamp: number) => {
      if (!isRunning) return;
      const rawDt = (timestamp - lastTimeRef.current) / 1000; // seconds
      const dt = Math.min(rawDt, 0.05) * speedMultiplier; // clamp & speed
      lastTimeRef.current = timestamp;

      setSim((prev) => {
        // acceleration at current position
        const xRel = prev.x - equilibriumOffset;
        let a = -omega * omega * xRel;
        if (params.friction) {
          a -= 0.02 * prev.v; // linear damping coefficient c≈0.02
        }
        // Velocity‑Verlet step
        const vHalf = prev.v + (a * dt) / 2;
        const xNew = prev.x + vHalf * dt;
        const xRelNew = xNew - equilibriumOffset;
        let aNew = -omega * omega * xRelNew;
        if (params.friction) {
          aNew -= 0.02 * (prev.v + a * dt);
        }
        const vNew = vHalf + (aNew * dt) / 2;
        const { Wd, Wt, W } = computeEnergy(xNew, vNew);
        return {
          t: prev.t + dt,
          x: xNew,
          v: vNew,
          a: aNew,
          Wd,
          Wt,
          W,
        };
      });

      requestRef.current = requestAnimationFrame(tick);
    },
    [isRunning, omega, equilibriumOffset, params, system, speedMultiplier, computeEnergy]
  );

  // ----- control helpers -----
  const start = useCallback(() => {
    if (!requestRef.current) {
      lastTimeRef.current = performance.now();
      requestRef.current = requestAnimationFrame(tick);
      setRunning(true);
    }
  }, [tick]);

  const pause = useCallback(() => {
    if (requestRef.current) {
      cancelAnimationFrame(requestRef.current);
      requestRef.current = null;
      setRunning(false);
    }
  }, []);

  const reset = useCallback(() => {
    pause();
    const x0 = params.A;
    const v0 = 0;
    const { Wd, Wt, W } = computeEnergy(x0, v0);
    setSim({ t: 0, x: x0, v: v0, a: -omega * omega * (x0 - equilibriumOffset), Wd, Wt, W });
    start();
  }, [pause, start, params, omega, equilibriumOffset, computeEnergy]);

  // ----- drag handling -----
  const dragInfo = useRef<{ startX: number; startSim: SimState } | null>(null);
  const onDragStart = (clientX: number) => {
    const rect = (document.querySelector("#physics-canvas") as HTMLCanvasElement)?.getBoundingClientRect();
    if (!rect) return;
    const startX = clientX - rect.left;
    dragInfo.current = { startX, startSim: sim };
    pause();
  };
  const onDragMove = (clientX: number) => {
    if (!dragInfo.current) return;
    const rect = (document.querySelector("#physics-canvas") as HTMLCanvasElement)?.getBoundingClientRect();
    if (!rect) return;
    const dxPx = clientX - rect.left - dragInfo.current.startX;
    const scale = system === "simple-pendulum" ? 180 : 200; // px per metre (or rad)
    const dx = dxPx / scale;
    const newX = dragInfo.current.startSim.x + dx;
    const { Wd, Wt, W } = computeEnergy(newX, dragInfo.current.startSim.v);
    setSim({
      ...dragInfo.current.startSim,
      x: newX,
      a: -omega * omega * (newX - equilibriumOffset),
      Wd,
      Wt,
      W,
    });
  };
  const onDragEnd = () => {
    dragInfo.current = null;
    start();
  };

  // ----- expose -----
  return {
    system,
    setSystem,
    params,
    setParams,
    sim,
    isRunning,
    start,
    pause,
    reset,
    showVelocity,
    setShowVelocity,
    showForce,
    setShowForce,
    speedMultiplier,
    setSpeedMultiplier,
    graphMode,
    setGraphMode,
    onDragStart,
    onDragMove,
    onDragEnd,
    omega,
    equilibriumOffset,
  } as const;
}
