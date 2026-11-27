import { useState, useRef, useMemo, useCallback, useEffect } from 'react';
import type {
  CameraPreset,
  GraphMode,
  HistoryPoint,
  PhysicsParams,
  SimulationState,
  SnapPoint,
  SystemType,
  ViewMode,
} from '../types';
import {
  computeInstantaneousState,
  computeOmega,
  computeStaticExtension,
  computeTotalEnergy,
  DEFAULT_PARAMS,
  GUIDED_PRESETS,
  stepOscillation,
} from './oscillationMath';

const MAX_HISTORY = 240;

export function useOscillationEngine() {
  const [systemType, setSystemTypeState] = useState<SystemType>('spring-horizontal');
  const [viewMode, setViewMode] = useState<ViewMode>('3d');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('perspective');
  const [params, setParams] = useState<PhysicsParams>(DEFAULT_PARAMS);

  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [speedMultiplier, setSpeedMultiplier] = useState<number>(1.0);
  const [showVelocityVector, setShowVelocityVector] = useState<boolean>(true);
  const [showForceVector, setShowForceVector] = useState<boolean>(true);
  const [showElasticForce, setShowElasticForce] = useState<boolean>(false);
  const [showEquilibrium, setShowEquilibrium] = useState<boolean>(true);
  const [activeGraph, setActiveGraph] = useState<GraphMode>('combined');
  const [activePresetId, setActivePresetId] = useState<string>('ideal');

  const omega = useMemo(() => computeOmega(systemType, params), [systemType, params]);
  const T = useMemo(() => (omega > 0 ? (2 * Math.PI) / omega : 0), [omega]);
  const f = useMemo(() => (T > 0 ? 1 / T : 0), [T]);
  const deltaL0 = useMemo(() => computeStaticExtension(systemType, params), [systemType, params]);
  const vMax = useMemo(() => omega * params.A, [omega, params.A]);
  const aMax = useMemo(() => omega * omega * params.A, [omega, params.A]);
  const totalW = useMemo(() => computeTotalEnergy(systemType, params), [systemType, params]);

  const [simState, setSimState] = useState<SimulationState>(() =>
    computeInstantaneousState('spring-horizontal', DEFAULT_PARAMS, DEFAULT_PARAMS.A, 0, 0)
  );

  const simRef = useRef<SimulationState>(simState);
  simRef.current = simState;

  const historyRef = useRef<HistoryPoint[]>([]);
  const isDraggingRef = useRef<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const recordHistory = useCallback((state: SimulationState) => {
    const arr = historyRef.current;
    arr.push({
      t: state.t,
      x: state.x,
      v: state.v,
      a: state.a,
      Wd: state.Wd,
      Wt: state.Wt,
    });
    if (arr.length > MAX_HISTORY) arr.shift();
  }, []);

  const setImmediateState = useCallback(
    (x: number, v: number, t: number) => {
      const next = computeInstantaneousState(systemType, params, x, v, t);
      simRef.current = next;
      setSimState(next);
      recordHistory(next);
    },
    [systemType, params, recordHistory]
  );

  const handleReset = useCallback(() => {
    historyRef.current = [];
    const x0 = params.A * Math.cos(params.phi);
    const v0 = -omega * params.A * Math.sin(params.phi);
    const next = computeInstantaneousState(systemType, params, x0, v0, 0);
    simRef.current = next;
    setSimState(next);
    recordHistory(next);
  }, [params, omega, systemType, recordHistory]);

  const setSystemType = useCallback((nextType: SystemType) => {
    setSystemTypeState(nextType);
    setParams((prev) => ({
      ...prev,
      A: nextType === 'simple-pendulum' ? Math.min(prev.A, Math.PI - 0.02) : prev.A,
    }));
  }, []);

  // Reset lịch sử khi đổi hệ dao động
  useEffect(() => {
    handleReset();
  }, [systemType]); // eslint-disable-line react-hooks/exhaustive-deps

  // Vòng lặp mô phỏng thời gian thực 60fps
  useEffect(() => {
    if (!isRunning || isDragging) return;
    let rafId: number;
    let lastTime: number | null = null;

    const loop = (timestamp: number) => {
      if (lastTime === null) lastTime = timestamp;
      const rawDt = (timestamp - lastTime) / 1000;
      lastTime = timestamp;

      // Giới hạn dt để tránh nhảy cóc khi chuyển tab
      const dt = Math.min(rawDt, 0.04) * speedMultiplier;
      if (dt > 0) {
        const next = stepOscillation(systemType, params, simRef.current, dt);
        simRef.current = next;
        setSimState(next);
        recordHistory(next);
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [isRunning, isDragging, speedMultiplier, systemType, params, recordHistory]);

  // Đồng bộ lại simState tức thời khi thông số thay đổi lúc đang tạm dừng
  useEffect(() => {
    if (isRunning || isDraggingRef.current) return;
    const clampedX = Math.max(-params.A, Math.min(params.A, simRef.current.x));
    const speedMag = omega * Math.sqrt(Math.max(0, params.A * params.A - clampedX * clampedX));
    const nextV = simRef.current.v === 0 ? 0 : simRef.current.v > 0 ? speedMag : -speedMag;
    const next = computeInstantaneousState(systemType, params, clampedX, nextV, simRef.current.t);
    simRef.current = next;
    setSimState(next);
  }, [params, systemType, omega, isRunning]);

  // Bước từng khung (Step)
  const stepOnce = useCallback(() => {
    setIsRunning(false);
    const next = stepOscillation(systemType, params, simRef.current, 0.02);
    simRef.current = next;
    setSimState(next);
    recordHistory(next);
  }, [systemType, params, recordHistory]);

  // Di chuyển & tạm dừng tại vị trí li độ x (m hoặc rad) bất kỳ trong [-A, +A]
  const snapToPosition = useCallback(
    (rawX: number) => {
      setIsRunning(false);
      const clampedX = Math.max(-params.A, Math.min(params.A, rawX));
      const speedMag = omega * Math.sqrt(Math.max(0, params.A * params.A - clampedX * clampedX));
      const targetV = Math.abs(clampedX) >= params.A * 0.999 ? 0 : speedMag;
      setImmediateState(clampedX, targetV, simRef.current.t);
    },
    [params.A, omega, setImmediateState]
  );

  // Nhảy & tạm dừng tại điểm đặc biệt để học sinh quan sát
  const snapToPoint = useCallback(
    (point: SnapPoint) => {
      setIsRunning(false);
      let targetX = 0;
      let targetV = 0;

      switch (point) {
        case 'neg-amp':
          targetX = -params.A;
          targetV = 0;
          break;
        case 'pos-amp':
          targetX = params.A;
          targetV = 0;
          break;
        case 'equilibrium':
          targetX = 0;
          targetV = vMax;
          break;
        case 'half-pos':
          targetX = params.A / 2;
          targetV = (-vMax * Math.sqrt(3)) / 2;
          break;
      }

      setImmediateState(targetX, targetV, simRef.current.t);
    },
    [params.A, vMax, setImmediateState]
  );

  // Kéo thả trực tiếp (2D hoặc 3D)
  const startDrag = useCallback(() => {
    isDraggingRef.current = true;
    setIsDragging(true);
  }, []);

  const dragTo = useCallback(
    (rawX: number) => {
      const clampedX =
        systemType === 'simple-pendulum'
          ? Math.max(-(Math.PI - 0.02), Math.min(Math.PI - 0.02, rawX))
          : rawX;
      const newA = Math.max(0.005, Math.abs(clampedX));
      setParams((prev) => ({ ...prev, A: newA }));
      const next = computeInstantaneousState(
        systemType,
        { ...params, A: newA },
        clampedX,
        0,
        simRef.current.t
      );
      simRef.current = next;
      setSimState(next);
      recordHistory(next);
    },
    [systemType, params, recordHistory]
  );

  const endDrag = useCallback(() => {
    isDraggingRef.current = false;
    setIsDragging(false);
    setIsRunning(true);
  }, []);

  // Áp dụng kịch bản gợi ý
  const applyPreset = useCallback(
    (presetId: string) => {
      const preset = GUIDED_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      setActivePresetId(presetId);
      const nextParams = { ...params, ...preset.params };
      setParams(nextParams);
      historyRef.current = [];
      const x0 = nextParams.A;
      const next = computeInstantaneousState(systemType, nextParams, x0, 0, 0);
      simRef.current = next;
      setSimState(next);
      recordHistory(next);
    },
    [params, systemType, recordHistory]
  );

  // Điều chỉnh 2 chiều từ công thức (không giới hạn trên cho thông số vật lý)
  const setAmplitude = useCallback(
    (newA: number) => {
      const clampedA =
        systemType === 'simple-pendulum'
          ? Math.max(0.002, Math.min(newA, Math.PI - 0.02))
          : Math.max(0.001, newA);
      const nextParams = { ...params, A: clampedA };
      setParams(nextParams);
      const nextX = isRunning
        ? clampedA
        : Math.max(-clampedA, Math.min(clampedA, simRef.current.x));
      const nextV = isRunning ? 0 : simRef.current.v;
      const next = computeInstantaneousState(systemType, nextParams, nextX, nextV, simRef.current.t);
      simRef.current = next;
      setSimState(next);
    },
    [systemType, params, isRunning]
  );

  const setLinearAmplitudeCm = useCallback(
    (cm: number) => {
      const meters = Math.max(0.001, cm / 100);
      if (systemType === 'simple-pendulum') {
        const theta = meters / Math.max(0.05, params.l);
        setAmplitude(theta);
      } else {
        setAmplitude(meters);
      }
    },
    [systemType, params.l, setAmplitude]
  );

  const setInitialPhase = useCallback(
    (newPhi: number) => {
      const nextParams = { ...params, phi: newPhi };
      setParams(nextParams);
      historyRef.current = [];
      const x0 = nextParams.A * Math.cos(newPhi);
      const v0 = -omega * nextParams.A * Math.sin(newPhi);
      const next = computeInstantaneousState(systemType, nextParams, x0, v0, 0);
      simRef.current = next;
      setSimState(next);
      recordHistory(next);
    },
    [params, omega, systemType, recordHistory]
  );

  const setVelocityInstant = useCallback(
    (newV: number) => {
      const maxAllowedV = Math.max(0.1, vMax);
      const clampedV = Math.max(-maxAllowedV, Math.min(newV, maxAllowedV));
      const ratio = omega > 0 ? clampedV / omega : 0;
      const xSq = Math.max(0, params.A * params.A - ratio * ratio);
      const newX = simRef.current.x >= 0 ? Math.sqrt(xSq) : -Math.sqrt(xSq);
      setImmediateState(newX, clampedV, simRef.current.t);
    },
    [vMax, omega, params.A, setImmediateState]
  );

  const setDisplacementInstant = useCallback(
    (newX: number) => {
      const clampedX = Math.max(-params.A, Math.min(newX, params.A));
      const newV = omega * Math.sqrt(Math.max(0, params.A * params.A - clampedX * clampedX));
      setImmediateState(clampedX, simRef.current.v >= 0 ? newV : -newV, simRef.current.t);
    },
    [params.A, omega, setImmediateState]
  );

  const setOmegaDirect = useCallback(
    (newOmega: number) => {
      const safeOmega = Math.max(0.05, newOmega);
      if (systemType === 'simple-pendulum') {
        const nextL = Math.max(0.01, params.g / (safeOmega * safeOmega));
        setParams((prev) => ({ ...prev, l: nextL }));
      } else {
        const nextK = Math.max(0.01, params.m * safeOmega * safeOmega);
        setParams((prev) => ({ ...prev, k: nextK }));
      }
    },
    [systemType, params.g, params.m]
  );

  const setPeriodDirect = useCallback(
    (newT: number) => {
      const safeT = Math.max(0.02, newT);
      setOmegaDirect((2 * Math.PI) / safeT);
    },
    [setOmegaDirect]
  );

  const setFrequencyDirect = useCallback(
    (newF: number) => {
      const safeF = Math.max(0.01, newF);
      setOmegaDirect(2 * Math.PI * safeF);
    },
    [setOmegaDirect]
  );

  const setVMaxDirect = useCallback(
    (newVMax: number) => {
      const safeVMax = Math.max(0.01, newVMax);
      setAmplitude(safeVMax / (omega || 1));
    },
    [omega, setAmplitude]
  );

  const setTotalEnergyDirect = useCallback(
    (newWJ: number) => {
      const safeW = Math.max(0.0001, newWJ);
      if (systemType === 'simple-pendulum') {
        const denom = Math.max(0.0001, params.m * params.g * params.l);
        const cosA = Math.max(-0.999, Math.min(0.9999, 1 - safeW / denom));
        setAmplitude(Math.acos(cosA));
      } else {
        const nextA = Math.sqrt((2 * safeW) / Math.max(0.01, params.k));
        setAmplitude(nextA);
      }
    },
    [systemType, params.m, params.g, params.l, params.k, setAmplitude]
  );

  return {
    systemType,
    setSystemType,
    viewMode,
    setViewMode,
    cameraPreset,
    setCameraPreset,
    params,
    setParams,
    isRunning,
    setIsRunning,
    speedMultiplier,
    setSpeedMultiplier,
    showVelocityVector,
    setShowVelocityVector,
    showForceVector,
    setShowForceVector,
    showElasticForce,
    setShowElasticForce,
    showEquilibrium,
    setShowEquilibrium,
    activeGraph,
    setActiveGraph,
    activePresetId,
    applyPreset,
    omega,
    T,
    f,
    deltaL0,
    vMax,
    aMax,
    totalW,
    simState,
    simRef,
    historyRef,
    isDragging,
    startDrag,
    dragTo,
    endDrag,
    stepOnce,
    handleReset,
    snapToPoint,
    snapToPosition,
    setAmplitude,
    setLinearAmplitudeCm,
    setInitialPhase,
    setVelocityInstant,
    setDisplacementInstant,
    setOmegaDirect,
    setPeriodDirect,
    setFrequencyDirect,
    setVMaxDirect,
    setTotalEnergyDirect,
  };
}
