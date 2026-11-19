import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  StepForward,
  Compass,
  Activity,
  Zap,
  HelpCircle,
  Trophy,
  Eye,
  EyeOff,
  Sliders,
  Timer,
  CheckCircle2,
  Info,
  Maximize2,
  MoveHorizontal,
  ChevronDown,
  Calculator,
  Layers,
  ArrowRight
} from 'lucide-react';

export type SystemType = 'spring-horizontal' | 'spring-vertical' | 'simple-pendulum';
export type GraphMode = 'combined' | 'kinematics-x' | 'kinematics-v' | 'kinematics-a' | 'energy';

export interface PhysicsParams {
  m: number;          // Khối lượng (kg)
  k: number;          // Độ cứng lò xo (N/m)
  l: number;          // Chiều dài dây con lắc đơn (m)
  A: number;          // Biên độ dao động ban đầu (m) hoặc góc alpha0 (rad)
  phi: number;        // Pha ban đầu (rad)
  hasFriction: boolean; // Ma sát môi trường (Bật: Dao động tắt dần; Tắt: Dao động điều hòa)
  g: number;          // Gia tốc trọng trường (m/s^2)
}

export interface SimulationState {
  t: number;          // Thời gian (s)
  x: number;          // Li độ tức thời (m) hoặc Góc lệch theta (rad)
  v: number;          // Vận tốc tức thời (m/s) hoặc Vận tốc góc (rad/s)
  a: number;          // Gia tốc tức thời (m/s^2)
  phase: number;      // Pha dao động tức thời (rad)
  Wd: number;         // Động năng tức thời (J)
  Wt: number;         // Thế năng tức thời (J)
  W: number;          // Cơ năng toàn phần (J)
}

export const PhysicsLabApp: React.FC = () => {
  // --- 1. STATE THÔNG SỐ VẬT LÝ ---
  const [systemType, setSystemType] = useState<SystemType>('spring-horizontal');
  const [params, setParams] = useState<PhysicsParams>({
    m: 0.25,           // 250g = 0.25kg
    k: 25,             // 25 N/m -> omega = 10 rad/s
    l: 1.0,            // 1.0 m -> T ~ 2.0s
    A: 0.08,           // 8 cm (hoặc 0.12 rad ~ 6.9 độ)
    phi: 0.0,          // Pha ban đầu phi = 0
    hasFriction: false, // Mặc định không ma sát (điều hòa lí tưởng)
    g: 9.8,            // Gia tốc trọng trường chuẩn
  });

  // --- 2. STATE ĐIỀU KHIỂN & HIỂN THỊ ---
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [speedMultiplier, setSpeedMultiplier] = useState<number>(1.0);
  const [showVelocityVector, setShowVelocityVector] = useState<boolean>(true);
  const [showForceVector, setShowForceVector] = useState<boolean>(true);
  const [showEquilibrium, setShowEquilibrium] = useState<boolean>(true);
  const [activeGraph, setActiveGraph] = useState<GraphMode>('combined');
  const [activeTab, setActiveTab] = useState<'control' | 'formulas' | 'challenge' | 'quiz'>('control');
  const [selectedFormulaKey, setSelectedFormulaKey] = useState<string>('eq-displacement');

  // --- 3. ĐỒNG HỒ BẤM GIÂY & HỘP ĐEN ---
  const [isBlackBox, setIsBlackBox] = useState<boolean>(false);
  const [hiddenMass] = useState<number>(0.36); // 360g ẩn giấu
  const [userGuess, setUserGuess] = useState<string>('');
  const [guessFeedback, setGuessFeedback] = useState<string | null>(null);
  const [stopwatchTime, setStopwatchTime] = useState<number>(0);
  const [stopwatchRunning, setStopwatchRunning] = useState<boolean>(false);
  const stopwatchRef = useRef<number | null>(null);

  // --- 4. TÍNH TOÁN CÁC ĐẠI LƯỢNG ĐẶC TRƯNG TỔNG QUÁT ---
  const currentMass = isBlackBox ? hiddenMass : params.m;

  // Tần số góc riêng omega (rad/s)
  const omega = useMemo(() => {
    if (systemType === 'simple-pendulum') {
      return params.l > 0 ? Math.sqrt(params.g / params.l) : 0;
    }
    return currentMass > 0 ? Math.sqrt(params.k / currentMass) : 0;
  }, [systemType, params.k, currentMass, params.l, params.g]);

  // Chu kỳ dao động T (s)
  const T = useMemo(() => (omega > 0 ? (2 * Math.PI) / omega : 0), [omega]);
  // Tần số dao động f (Hz)
  const f = useMemo(() => (T > 0 ? 1 / T : 0), [T]);

  // Vận tốc cực đại v_max = omega * A (m/s)
  const vMax = useMemo(() => omega * params.A, [omega, params.A]);
  // Gia tốc cực đại a_max = omega^2 * A (m/s^2)
  const aMax = useMemo(() => omega * omega * params.A, [omega, params.A]);

  // Cơ năng toàn phần cực đại W = 1/2 * k * A^2 (J)
  const totalW = useMemo(() => {
    if (systemType === 'simple-pendulum') {
      return currentMass * params.g * params.l * (1 - Math.cos(params.A));
    }
    return 0.5 * params.k * params.A * params.A;
  }, [systemType, currentMass, params.g, params.l, params.k, params.A]);

  // --- 5. STATE MÔ PHỎNG THỜI GIAN THỰC ---
  const [simState, setSimState] = useState<SimulationState>({
    t: 0,
    x: params.A,
    v: 0,
    a: -omega * omega * params.A,
    phase: params.phi,
    Wd: 0,
    Wt: totalW,
    W: totalW,
  });

  // Bộ đệm lịch sử dữ liệu vẽ đồ thị
  const historyRef = useRef<Array<{ t: number; x: number; v: number; a: number; Wd: number; Wt: number; W: number }>>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const graphCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseCircleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameId = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);

  // --- 6. DRAG & DROP TƯƠNG TÁC KÉO THẢ VẬT TRÊN CANVAS ---
  const isDraggingRef = useRef<boolean>(false);
  const dragStartPosRef = useRef<{ x: number; y: number; time: number }>({ x: 0, y: 0, time: 0 });
  const [dragInfo, setDragInfo] = useState<{ isDragging: boolean; pullDistanceCm: number; restoringForceN: number } | null>(null);

  // Tỉ lệ pixel hiển thị
  const scale = useMemo(() => (systemType === 'simple-pendulum' ? 220 : 1200), [systemType]);

  // Cập nhật trạng thái dao động khi thay đổi các thông số từ slider/input
  const updateOscillatorState = useCallback((newX: number, newV: number, newT: number = 0) => {
    // Tính A và phi mới từ điều kiện độc lập thời gian: A^2 = x^2 + (v/omega)^2
    const safeOmega = omega > 0 ? omega : 1;
    const computedA = Math.sqrt(newX * newX + Math.pow(newV / safeOmega, 2));
    const computedPhase = Math.atan2(-newV / safeOmega, newX);
    const normalizedPhase = computedPhase < 0 ? computedPhase + 2 * Math.PI : computedPhase;
    const newA = -safeOmega * safeOmega * newX;

    let computedWd = 0;
    let computedWt = 0;
    if (systemType === 'simple-pendulum') {
      const linV = newV * params.l;
      computedWd = 0.5 * currentMass * linV * linV;
      computedWt = currentMass * params.g * params.l * (1 - Math.cos(newX));
    } else {
      computedWd = 0.5 * currentMass * newV * newV;
      computedWt = 0.5 * params.k * newX * newX;
    }
    const computedW = computedWd + computedWt;

    setSimState({
      t: newT,
      x: newX,
      v: newV,
      a: newA,
      phase: normalizedPhase,
      Wd: computedWd,
      Wt: computedWt,
      W: computedW,
    });
  }, [omega, systemType, params.l, params.k, params.g, currentMass]);

  // Reset về trạng thái ban đầu
  const handleReset = useCallback(() => {
    historyRef.current = [];
    updateOscillatorState(params.A, 0, 0);
  }, [params.A, updateOscillatorState]);

  useEffect(() => {
    handleReset();
  }, [systemType, isBlackBox, handleReset]);

  // --- CÁC HÀM ĐIỀU CHỈNH 2 CHIỀU TỪ CÔNG THỨC (BIDIRECTIONAL PARAMETER TUNING) ---
  // 1. Chỉnh Biên độ A
  const handleSetAmplitude = (newA: number) => {
    const clampedA = Math.max(0.01, Math.min(newA, systemType === 'simple-pendulum' ? 0.17 : 0.15));
    setParams(prev => ({ ...prev, A: clampedA }));
    updateOscillatorState(clampedA, 0, simState.t);
  };

  // 2. Chỉnh Vận tốc tức thời v
  const handleSetVelocity = (newV: number) => {
    // Giữ nguyên vị trí x hiện tại, thay đổi v => Tính lại A mới
    const safeOmega = omega > 0 ? omega : 1;
    const computedA = Math.sqrt(simState.x * simState.x + Math.pow(newV / safeOmega, 2));
    setParams(prev => ({ ...prev, A: computedA }));
    updateOscillatorState(simState.x, newV, simState.t);
  };

  // 3. Chỉnh Vận tốc cực đại v_max
  const handleSetVMax = (newVMax: number) => {
    const safeOmega = omega > 0 ? omega : 1;
    const newA = newVMax / safeOmega;
    handleSetAmplitude(newA);
  };

  // 4. Chỉnh Gia tốc cực đại a_max
  const handleSetAMax = (newAMax: number) => {
    const safeOmega = omega > 0 ? omega : 1;
    const newA = newAMax / (safeOmega * safeOmega);
    handleSetAmplitude(newA);
  };

  // 5. Chỉnh Cơ năng W
  const handleSetTotalEnergy = (newW: number) => {
    // W = 1/2 * k * A^2 => A = sqrt(2W / k)
    if (systemType === 'simple-pendulum') {
      const denom = currentMass * params.g * params.l;
      if (denom > 0 && newW < denom) {
        const cosAlpha = 1 - newW / denom;
        const newA = Math.acos(Math.max(-1, Math.min(1, cosAlpha)));
        handleSetAmplitude(newA);
      }
    } else {
      if (params.k > 0) {
        const newA = Math.sqrt((2 * newW) / params.k);
        handleSetAmplitude(newA);
      }
    }
  };

  // 6. Chỉnh Động năng tức thời Wd
  const handleSetWd = (newWd: number) => {
    const clampedWd = Math.max(0, Math.min(newWd, simState.W));
    const targetV = Math.sqrt((2 * clampedWd) / (currentMass || 1)) * (simState.v >= 0 ? 1 : -1);
    handleSetVelocity(targetV);
  };

  // 7. Chỉnh Thế năng tức thời Wt
  const handleSetWt = (newWt: number) => {
    const clampedWt = Math.max(0, Math.min(newWt, simState.W));
    let targetX = 0;
    if (systemType === 'simple-pendulum') {
      const denom = currentMass * params.g * params.l;
      if (denom > 0) {
        const cosAlpha = 1 - clampedWt / denom;
        targetX = Math.acos(Math.max(-1, Math.min(1, cosAlpha))) * (simState.x >= 0 ? 1 : -1);
      }
    } else {
      targetX = Math.sqrt((2 * clampedWt) / (params.k || 1)) * (simState.x >= 0 ? 1 : -1);
    }
    updateOscillatorState(targetX, simState.v, simState.t);
  };

  // --- 7. VÒNG LẶP MÔ PHỎNG VẬT LÝ REAL-TIME ---
  useEffect(() => {
    let currentT = simState.t;

    const step = (realTimestamp: number) => {
      if (!lastTimeRef.current) lastTimeRef.current = realTimestamp;
      const elapsed = (realTimestamp - lastTimeRef.current) / 1000;
      lastTimeRef.current = realTimestamp;

      // Không chạy vật lý nếu đang kéo thả chuột
      if (isRunning && !isDraggingRef.current) {
        const dt = Math.min(elapsed, 0.05) * speedMultiplier;
        currentT += dt;

        // Mô phỏng dao động theo đúng chuẩn SGK Vật lý 11
        const dampingFactor = params.hasFriction ? Math.exp(-0.15 * currentT) : 1.0;
        const currentAmp = params.A * dampingFactor;
        const currentPhase = (omega * currentT + params.phi) % (2 * Math.PI);

        // x(t) = A * cos(omega * t + phi)
        const currentX = currentAmp * Math.cos(currentPhase);
        // v(t) = -omega * A * sin(omega * t + phi)
        const currentV = -omega * currentAmp * Math.sin(currentPhase);
        // a(t) = -omega^2 * x(t)
        const currentA = -omega * omega * currentX;

        // Tính năng lượng
        let Wd = 0;
        let Wt = 0;
        if (systemType === 'simple-pendulum') {
          const linV = currentV * params.l;
          Wd = 0.5 * currentMass * linV * linV;
          Wt = currentMass * params.g * params.l * (1 - Math.cos(currentX));
        } else {
          Wd = 0.5 * currentMass * currentV * currentV;
          Wt = 0.5 * params.k * currentX * currentX;
        }
        const W = Wd + Wt;

        const nextState: SimulationState = {
          t: currentT,
          x: currentX,
          v: currentV,
          a: currentA,
          phase: currentPhase,
          Wd,
          Wt,
          W,
        };

        setSimState(nextState);

        // Buffer dữ liệu đồ thị (600 điểm ~ 10 giây)
        historyRef.current.push({
          t: currentT,
          x: currentX,
          v: currentV,
          a: currentA,
          Wd,
          Wt,
          W,
        });
        if (historyRef.current.length > 600) {
          historyRef.current.shift();
        }
      }

      animFrameId.current = requestAnimationFrame(step);
    };

    animFrameId.current = requestAnimationFrame(step);
    return () => {
      if (animFrameId.current) cancelAnimationFrame(animFrameId.current);
    };
  }, [isRunning, speedMultiplier, omega, params, currentMass, systemType]);

  // --- 8. XỬ LÝ SỰ KIỆN MOUSE / TOUCH ĐỂ KÉO THẢ TRỰC QUAN ---
  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;

    let isHit = false;

    if (systemType === 'spring-horizontal') {
      const yBase = centerY + 30;
      const currentBlockX = centerX + simState.x * scale;
      // Vùng kiểm tra click vật nặng (52x44)
      if (Math.abs(clickX - currentBlockX) <= 35 && Math.abs(clickY - yBase) <= 30) {
        isHit = true;
      }
    } else if (systemType === 'spring-vertical') {
      const ceilingY = 40;
      const deltaL0 = (currentMass * params.g) / (params.k || 1);
      const vtcbY = ceilingY + 110 + deltaL0 * scale * 0.25;
      const currentBlockY = vtcbY + simState.x * scale;
      if (Math.abs(clickX - centerX) <= 30 && Math.abs(clickY - currentBlockY) <= 30) {
        isHit = true;
      }
    } else {
      // Con lắc đơn
      const pivotX = centerX;
      const pivotY = 55;
      const visualL = Math.max(120, Math.min(params.l * 180, 260));
      const bobX = pivotX + visualL * Math.sin(simState.x);
      const bobY = pivotY + visualL * Math.cos(simState.x);
      const dist = Math.hypot(clickX - bobX, clickY - bobY);
      if (dist <= 25) {
        isHit = true;
      }
    }

    if (isHit) {
      isDraggingRef.current = true;
      dragStartPosRef.current = { x: clickX, y: clickY, time: performance.now() };
      setDragInfo({
        isDragging: true,
        pullDistanceCm: Math.abs(simState.x * 100),
        restoringForceN: Math.abs(params.k * simState.x),
      });
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDraggingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;

    let newX = 0;

    if (systemType === 'spring-horizontal') {
      // Kéo ngang: deltaX = mouseX - centerX
      newX = (mouseX - centerX) / scale;
      // Giới hạn biên độ tối đa 14cm
      newX = Math.max(-0.14, Math.min(0.14, newX));
    } else if (systemType === 'spring-vertical') {
      const ceilingY = 40;
      const deltaL0 = (currentMass * params.g) / (params.k || 1);
      const vtcbY = ceilingY + 110 + deltaL0 * scale * 0.25;
      newX = (mouseY - vtcbY) / scale;
      newX = Math.max(-0.14, Math.min(0.14, newX));
    } else {
      // Con lắc đơn: tính góc theta từ tâm pivot
      const pivotX = centerX;
      const pivotY = 55;
      const angle = Math.atan2(mouseX - pivotX, mouseY - pivotY);
      // Giới hạn góc lệch bé <= 10 độ (~0.17 rad) theo chuẩn SGK
      newX = Math.max(-0.17, Math.min(0.17, angle));
    }

    const pullDist = Math.abs(newX * 100);
    const force = Math.abs(params.k * newX);

    setDragInfo({
      isDragging: true,
      pullDistanceCm: pullDist,
      restoringForceN: force,
    });

    // Cập nhật vị trí kéo trực tiếp (vận tốc tức thời = 0 khi đang kéo tĩnh)
    updateOscillatorState(newX, 0, simState.t);
  };

  const handleCanvasMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    setDragInfo(null);

    // Tính biên độ mới từ li độ vừa kéo
    const finalAmp = Math.max(0.01, Math.abs(simState.x));
    setParams(prev => ({ ...prev, A: finalAmp }));
    updateOscillatorState(simState.x, 0, simState.t);
  };

  // --- 9. RENDER MÔ PHỎNG VẬT LÝ (CANVAS) ---
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    // Lưới tọa độ
    ctx.strokeStyle = '#f1f5f9';
    ctx.lineWidth = 1;
    for (let i = 0; i < width; i += 40) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, height);
      ctx.stroke();
    }
    for (let j = 0; j < height; j += 40) {
      ctx.beginPath();
      ctx.moveTo(0, j);
      ctx.lineTo(width, j);
      ctx.stroke();
    }

    const centerX = width / 2;
    const centerY = height / 2;

    if (systemType === 'spring-horizontal') {
      // --- CON LẮC LÒ XO NẰM NGANG ---
      const yBase = centerY + 30;
      const wallX = 70;
      const blockWidth = 54;
      const blockHeight = 44;
      const currentBlockX = centerX + simState.x * scale;

      // Giá gắn cố định & Bàn trượt
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(wallX - 16, yBase - 65, 16, 95);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(wallX - 16, yBase + blockHeight / 2, width - wallX + 16, 8);

      // Thước chia độ cm nằm dưới bàn
      ctx.fillStyle = '#94a3b8';
      ctx.font = '9px Nunito, sans-serif';
      ctx.textAlign = 'center';
      for (let cm = -12; cm <= 12; cm += 2) {
        const tickX = centerX + (cm / 100) * scale;
        ctx.beginPath();
        ctx.moveTo(tickX, yBase + blockHeight / 2 + 8);
        ctx.lineTo(tickX, yBase + blockHeight / 2 + 14);
        ctx.stroke();
        if (cm % 4 === 0) {
          ctx.fillText(`${cm}`, tickX, yBase + blockHeight / 2 + 24);
        }
      }

      // Lò xo dao động
      ctx.beginPath();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3.5;
      const coils = 16;
      const springLength = currentBlockX - wallX;
      ctx.moveTo(wallX, yBase);
      for (let i = 1; i <= coils; i++) {
        const xCoord = wallX + (springLength / coils) * i;
        const yOffset = i === coils ? 0 : (i % 2 === 0 ? 15 : -15);
        ctx.lineTo(xCoord, yBase + yOffset);
      }
      ctx.stroke();

      // Vật nặng m
      const grad = ctx.createLinearGradient(currentBlockX - blockWidth / 2, 0, currentBlockX + blockWidth / 2, 0);
      grad.addColorStop(0, '#2563eb');
      grad.addColorStop(1, '#1d4ed8');
      ctx.fillStyle = grad;
      ctx.shadowColor = 'rgba(37,99,235,0.3)';
      ctx.shadowBlur = isDraggingRef.current ? 16 : 8;
      ctx.fillRect(currentBlockX - blockWidth / 2, yBase - blockHeight / 2, blockWidth, blockHeight);
      ctx.shadowBlur = 0;

      // Tay cầm kéo vật (Gợi ý kéo thả)
      ctx.fillStyle = '#93c5fd';
      ctx.fillRect(currentBlockX - 6, yBase - blockHeight / 2 - 8, 12, 8);

      // Nhãn khối lượng
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(isBlackBox ? '?? kg' : `${params.m} kg`, currentBlockX, yBase + 4);

      // Vị trí cân bằng (O) & 2 Vị trí biên (-A, +A)
      if (showEquilibrium) {
        // VTCB (O)
        ctx.strokeStyle = '#059669';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(centerX, yBase - 85);
        ctx.lineTo(centerX, yBase + 50);
        ctx.stroke();

        // Biên âm -A
        const leftLimit = centerX - params.A * scale;
        ctx.strokeStyle = '#94a3b8';
        ctx.beginPath();
        ctx.moveTo(leftLimit, yBase - 70);
        ctx.lineTo(leftLimit, yBase + 35);
        ctx.stroke();

        // Biên dương +A
        const rightLimit = centerX + params.A * scale;
        ctx.beginPath();
        ctx.moveTo(rightLimit, yBase - 70);
        ctx.lineTo(rightLimit, yBase + 35);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#059669';
        ctx.font = 'bold 11px Nunito, sans-serif';
        ctx.fillText('VTCB (x = 0)', centerX, yBase - 92);

        ctx.fillStyle = '#64748b';
        ctx.font = '11px Nunito, sans-serif';
        ctx.fillText(`-A (-${(params.A * 100).toFixed(0)}cm)`, leftLimit, yBase + 45);
        ctx.fillText(`+A (+${(params.A * 100).toFixed(0)}cm)`, rightLimit, yBase + 45);
      }

      // Vector Vận tốc (Xanh lá)
      if (showVelocityVector && Math.abs(simState.v) > 0.01) {
        const vLen = simState.v * 80;
        drawArrow(ctx, currentBlockX, yBase, currentBlockX + vLen, yBase, '#16a34a', 3, 'v');
      }

      // Vector Gia tốc / Lực kéo về (Đỏ)
      if (showForceVector && Math.abs(simState.a) > 0.1) {
        const aLen = simState.a * 10;
        drawArrow(ctx, currentBlockX, yBase - 16, currentBlockX + aLen, yBase - 16, '#dc2626', 3, 'F kéo về');
      }

    } else if (systemType === 'spring-vertical') {
      // --- CON LẮC LÒ XO TREO THẲNG ĐỨNG ---
      const ceilingY = 40;
      const blockWidth = 48;
      const blockHeight = 44;
      const deltaL0 = (currentMass * params.g) / (params.k || 1);
      const vtcbY = ceilingY + 110 + deltaL0 * scale * 0.25;
      const currentBlockY = vtcbY + simState.x * scale;

      // Trần treo
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(centerX - 50, ceilingY - 10, 100, 10);

      // Lò xo treo
      ctx.beginPath();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3.5;
      const coils = 18;
      const springLength = currentBlockY - ceilingY - blockHeight / 2;
      ctx.moveTo(centerX, ceilingY);
      for (let i = 1; i <= coils; i++) {
        const yCoord = ceilingY + (springLength / coils) * i;
        const xOffset = i === coils ? 0 : (i % 2 === 0 ? 12 : -12);
        ctx.lineTo(centerX + xOffset, yCoord);
      }
      ctx.stroke();

      // Quả nặng m
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(centerX - blockWidth / 2, currentBlockY - blockHeight / 2, blockWidth, blockHeight);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(isBlackBox ? '?? kg' : `${params.m} kg`, centerX, currentBlockY + 4);

      // VTCB
      if (showEquilibrium) {
        ctx.strokeStyle = '#059669';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(centerX - 70, vtcbY);
        ctx.lineTo(centerX + 70, vtcbY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#059669';
        ctx.font = 'bold 11px Nunito, sans-serif';
        ctx.fillText('VTCB (O)', centerX + 95, vtcbY + 4);
      }

      if (showVelocityVector && Math.abs(simState.v) > 0.01) {
        drawArrow(ctx, centerX, currentBlockY, centerX, currentBlockY + simState.v * 70, '#16a34a', 3, 'v');
      }

      if (showForceVector && Math.abs(simState.a) > 0.1) {
        drawArrow(ctx, centerX + 20, currentBlockY, centerX + 20, currentBlockY + simState.a * 10, '#dc2626', 3, 'F');
      }

    } else {
      // --- CON LẮC ĐƠN ---
      const pivotX = centerX;
      const pivotY = 55;
      const visualL = Math.max(120, Math.min(params.l * 180, 260));
      const theta = simState.x;

      const bobX = pivotX + visualL * Math.sin(theta);
      const bobY = pivotY + visualL * Math.cos(theta);
      const bobRadius = 18;

      // Điểm treo cố định
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, 6, 0, 2 * Math.PI);
      ctx.fill();

      // Thước đo góc mờ
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, 70, Math.PI / 2 - 0.25, Math.PI / 2 + 0.25);
      ctx.stroke();

      // VTCB
      if (showEquilibrium) {
        ctx.strokeStyle = '#059669';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(pivotX, pivotY);
        ctx.lineTo(pivotX, pivotY + visualL + 40);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#059669';
        ctx.font = 'bold 11px Nunito, sans-serif';
        ctx.fillText('VTCB (α = 0)', pivotX, pivotY + visualL + 55);
      }

      // Dây treo
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(bobX, bobY);
      ctx.stroke();

      // Quả cầu nặng
      const bobGrad = ctx.createRadialGradient(bobX - 4, bobY - 4, 2, bobX, bobY, bobRadius);
      bobGrad.addColorStop(0, '#38bdf8');
      bobGrad.addColorStop(1, '#0284c7');
      ctx.fillStyle = bobGrad;
      ctx.beginPath();
      ctx.arc(bobX, bobY, bobRadius, 0, 2 * Math.PI);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${params.m} kg`, bobX, bobY + 4);

      if (showVelocityVector && Math.abs(simState.v) > 0.01) {
        const vTangential = simState.v * visualL * 0.35;
        const vVx = vTangential * Math.cos(theta);
        const vVy = -vTangential * Math.sin(theta);
        drawArrow(ctx, bobX, bobY, bobX + vVx, bobY + vVy, '#16a34a', 3, 'v');
      }

      if (showForceVector) {
        const fLength = -Math.sin(theta) * 60;
        const fX = fLength * Math.cos(theta);
        const fY = -fLength * Math.sin(theta);
        drawArrow(ctx, bobX, bobY, bobX + fX, bobY + fY, '#dc2626', 3, 'F phục hồi');
      }
    }
  }, [simState, systemType, params, isBlackBox, currentMass, showEquilibrium, showVelocityVector, showForceVector, scale]);

  // --- 10. RENDER VÒNG TRÒN LƯỢNG GIÁC ĐỒNG BỘ ---
  useEffect(() => {
    const canvas = phaseCircleCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const cX = w / 2;
    const cY = h / 2;
    const radius = 62;

    // Trục Ox
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(15, cY);
    ctx.lineTo(w - 15, cY);
    ctx.stroke();
    drawArrowHead(ctx, w - 15, cY, 0, '#94a3b8');
    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 10px Nunito, sans-serif';
    ctx.fillText('x (cm)', w - 24, cY - 8);

    // Trục Oy
    ctx.beginPath();
    ctx.moveTo(cX, h - 15);
    ctx.lineTo(cX, 15);
    ctx.stroke();
    drawArrowHead(ctx, cX, 15, -Math.PI / 2, '#94a3b8');

    // Đường tròn bán kính A
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cX, cY, radius, 0, 2 * Math.PI);
    ctx.stroke();

    // Điểm ngọn M trên đường tròn
    const phiAngle = simState.phase;
    const pointX = cX + radius * Math.cos(-phiAngle);
    const pointY = cY + radius * Math.sin(-phiAngle);

    // Bán kính quét OM
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cX, cY);
    ctx.lineTo(pointX, pointY);
    ctx.stroke();

    // Điểm ngọn M
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.arc(pointX, pointY, 5, 0, 2 * Math.PI);
    ctx.fill();
    ctx.fillStyle = '#1e40af';
    ctx.font = 'bold 11px Nunito, sans-serif';
    ctx.fillText('M', pointX + 7, pointY - 5);

    // Dóng vuông góc xuống Ox
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(pointX, pointY);
    ctx.lineTo(pointX, cY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Điểm P(x)
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(pointX, cY, 4.5, 0, 2 * Math.PI);
    ctx.fill();
    ctx.fillStyle = '#b91c1c';
    ctx.font = 'bold 10px Nunito, sans-serif';
    ctx.fillText('P(x)', pointX - 8, cY + 16);

    // Góc pha tức thời
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 10px monospace';
    const deg = Math.round((phiAngle * 180) / Math.PI) % 360;
    ctx.fillText(`Φ = ${deg}° (${phiAngle.toFixed(2)} rad)`, 10, h - 8);
  }, [simState.phase]);

  // --- 11. RENDER ĐỒ THỊ THỜI GIAN THỰC (REAL-TIME OSCILLOSCOPE STRIP CHART) ---
  useEffect(() => {
    const canvas = graphCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const history = historyRef.current;
    const tNow = simState.t;
    const timeWindow = 4.0; // Cửa sổ hiển thị 4.0 giây trôi qua
    const xLeft = 45;
    const xRight = w - 18;
    const plotW = xRight - xLeft;
    const zeroY = (h - 10) / 2;

    // 1. Vẽ lưới thời gian cuộn động (Real-time Time Grid)
    ctx.strokeStyle = '#f1f5f9';
    ctx.lineWidth = 1;

    const firstSec = Math.floor((tNow - timeWindow) / 1.0) * 1.0;
    ctx.fillStyle = '#94a3b8';
    ctx.font = '9px Nunito, sans-serif';
    ctx.textAlign = 'center';

    for (let sec = firstSec; sec <= tNow + 0.1; sec += 1.0) {
      if (sec < tNow - timeWindow) continue;
      const gx = xRight - ((tNow - sec) / timeWindow) * plotW;
      if (gx >= xLeft && gx <= xRight) {
        ctx.strokeStyle = '#e2e8f0';
        ctx.setLineDash([2, 3]);
        ctx.beginPath();
        ctx.moveTo(gx, 15);
        ctx.lineTo(gx, h - 25);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillText(`${sec.toFixed(0)}s`, gx, h - 12);
      }
    }

    // Trục chuẩn đồ thị
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(xLeft, 15);
    ctx.lineTo(xLeft, h - 25);
    ctx.lineTo(xRight, h - 25);
    ctx.stroke();

    // Lọc các điểm thuộc cửa sổ thời gian
    const visiblePoints = history.filter(pt => pt.t >= tNow - timeWindow);

    if (activeGraph === 'energy') {
      // Đồ thị Năng lượng (0 -> W_max)
      const baseY = h - 25;
      const topY = 28;
      const maxW = Math.max(totalW * 1.25, 0.04);
      const scaleW = (baseY - topY) / maxW;

      // Vạch mốc 0, W/2 và W
      ctx.strokeStyle = '#e2e8f0';
      ctx.setLineDash([2, 2]);
      const midW_Y = baseY - (totalW / 2) * scaleW;
      ctx.beginPath();
      ctx.moveTo(xLeft, midW_Y);
      ctx.lineTo(xRight, midW_Y);
      ctx.stroke();

      const totalW_Y = baseY - totalW * scaleW;
      ctx.beginPath();
      ctx.moveTo(xLeft, totalW_Y);
      ctx.lineTo(xRight, totalW_Y);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#64748b';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'right';
      ctx.fillText('0', xLeft - 4, baseY + 3);
      ctx.fillText(`${(totalW * 1000).toFixed(0)}mJ`, xLeft - 4, totalW_Y + 3);

      if (visiblePoints.length > 1) {
        // 1. Đường Wt (Xanh dương)
        ctx.strokeStyle = '#3b82f6';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        visiblePoints.forEach((pt, idx) => {
          const px = xRight - ((tNow - pt.t) / timeWindow) * plotW;
          const py = baseY - Math.min(pt.Wt * scaleW, baseY - 15);
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();

        // 2. Đường Wd (Cam)
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        visiblePoints.forEach((pt, idx) => {
          const px = xRight - ((tNow - pt.t) / timeWindow) * plotW;
          const py = baseY - Math.min(pt.Wd * scaleW, baseY - 15);
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();

        // 3. Đường W (Tím)
        ctx.strokeStyle = '#7c3aed';
        ctx.lineWidth = 2;
        ctx.beginPath();
        visiblePoints.forEach((pt, idx) => {
          const px = xRight - ((tNow - pt.t) / timeWindow) * plotW;
          const py = baseY - Math.min(pt.W * scaleW, baseY - 15);
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();

        // Chấm sáng nhấp nhô tức thời ở đầu sóng bên phải
        const liveWtY = baseY - Math.min(simState.Wt * scaleW, baseY - 15);
        drawGlowingDot(ctx, xRight, liveWtY, '#3b82f6');

        const liveWdY = baseY - Math.min(simState.Wd * scaleW, baseY - 15);
        drawGlowingDot(ctx, xRight, liveWdY, '#f97316');
      }

      ctx.textAlign = 'left';
      ctx.font = 'bold 10px Nunito, sans-serif';
      ctx.fillStyle = '#3b82f6';
      ctx.fillText(`— Wt: ${(simState.Wt * 1000).toFixed(1)}mJ`, xLeft + 6, 20);
      ctx.fillStyle = '#f97316';
      ctx.fillText(`— Wd: ${(simState.Wd * 1000).toFixed(1)}mJ`, xLeft + 115, 20);
      ctx.fillStyle = '#7c3aed';
      ctx.fillText(`— W: ${(simState.W * 1000).toFixed(1)}mJ`, xLeft + 225, 20);

    } else {
      // Đồ thị Động học (combined, x, v, a)
      ctx.strokeStyle = '#cbd5e1';
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.moveTo(xLeft, zeroY);
      ctx.lineTo(xRight, zeroY);
      ctx.stroke();
      ctx.setLineDash([]);

      const maxPlotH = zeroY - 25;

      if (activeGraph === 'combined') {
        const safeA = params.A > 0 ? params.A : 0.08;
        const safeV = vMax > 0 ? vMax : 1;
        const safeA_acc = aMax > 0 ? aMax : 10;

        ctx.fillStyle = '#64748b';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'right';
        ctx.fillText('+Max', xLeft - 4, zeroY - maxPlotH + 3);
        ctx.fillText('0', xLeft - 4, zeroY + 3);
        ctx.fillText('-Max', xLeft - 4, zeroY + maxPlotH + 3);

        if (visiblePoints.length > 1) {
          // Đường x(t) - Xanh dương
          ctx.strokeStyle = '#2563eb';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          visiblePoints.forEach((pt, idx) => {
            const px = xRight - ((tNow - pt.t) / timeWindow) * plotW;
            const py = zeroY - (pt.x / safeA) * maxPlotH;
            if (idx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.stroke();

          // Đường v(t) - Xanh lá
          ctx.strokeStyle = '#16a34a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          visiblePoints.forEach((pt, idx) => {
            const px = xRight - ((tNow - pt.t) / timeWindow) * plotW;
            const py = zeroY - (pt.v / safeV) * maxPlotH;
            if (idx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.stroke();

          // Đường a(t) - Đỏ
          ctx.strokeStyle = '#dc2626';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          visiblePoints.forEach((pt, idx) => {
            const px = xRight - ((tNow - pt.t) / timeWindow) * plotW;
            const py = zeroY - (pt.a / safeA_acc) * maxPlotH;
            if (idx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.stroke();

          // Chấm phát sáng đầu sóng nhấp nhô
          drawGlowingDot(ctx, xRight, zeroY - (simState.x / safeA) * maxPlotH, '#2563eb');
          drawGlowingDot(ctx, xRight, zeroY - (simState.v / safeV) * maxPlotH, '#16a34a');
          drawGlowingDot(ctx, xRight, zeroY - (simState.a / safeA_acc) * maxPlotH, '#dc2626');
        }

        ctx.textAlign = 'left';
        ctx.font = 'bold 10px Nunito, sans-serif';
        ctx.fillStyle = '#2563eb';
        ctx.fillText(`— x: ${(simState.x * 100).toFixed(1)}cm`, xLeft + 6, 20);
        ctx.fillStyle = '#16a34a';
        ctx.fillText(`— v: ${simState.v.toFixed(2)}m/s`, xLeft + 110, 20);
        ctx.fillStyle = '#dc2626';
        ctx.fillText(`— a: ${simState.a.toFixed(1)}m/s²`, xLeft + 215, 20);

      } else if (activeGraph === 'kinematics-x') {
        const safeA = params.A > 0 ? params.A : 0.08;
        const scaleY = maxPlotH / safeA;

        ctx.fillStyle = '#2563eb';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'right';
        ctx.fillText(`+${(params.A * 100).toFixed(0)}`, xLeft - 4, zeroY - maxPlotH + 3);
        ctx.fillText('0', xLeft - 4, zeroY + 3);
        ctx.fillText(`-${(params.A * 100).toFixed(0)}`, xLeft - 4, zeroY + maxPlotH + 3);

        if (visiblePoints.length > 1) {
          ctx.strokeStyle = '#2563eb';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          visiblePoints.forEach((pt, idx) => {
            const px = xRight - ((tNow - pt.t) / timeWindow) * plotW;
            const py = zeroY - pt.x * scaleY;
            if (idx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.stroke();

          drawGlowingDot(ctx, xRight, zeroY - simState.x * scaleY, '#2563eb');
        }

        ctx.textAlign = 'left';
        ctx.font = 'bold 11px Nunito, sans-serif';
        ctx.fillStyle = '#2563eb';
        ctx.fillText(`Li độ tức thời x(t) = ${(simState.x * 100).toFixed(1)} cm`, xLeft + 10, 20);

      } else if (activeGraph === 'kinematics-v') {
        const safeV = vMax > 0 ? vMax : 1;
        const scaleY = maxPlotH / safeV;

        ctx.fillStyle = '#16a34a';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'right';
        ctx.fillText(`+${vMax.toFixed(2)}`, xLeft - 4, zeroY - maxPlotH + 3);
        ctx.fillText('0', xLeft - 4, zeroY + 3);
        ctx.fillText(`-${vMax.toFixed(2)}`, xLeft - 4, zeroY + maxPlotH + 3);

        if (visiblePoints.length > 1) {
          ctx.strokeStyle = '#16a34a';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          visiblePoints.forEach((pt, idx) => {
            const px = xRight - ((tNow - pt.t) / timeWindow) * plotW;
            const py = zeroY - pt.v * scaleY;
            if (idx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.stroke();

          drawGlowingDot(ctx, xRight, zeroY - simState.v * scaleY, '#16a34a');
        }

        ctx.textAlign = 'left';
        ctx.font = 'bold 11px Nunito, sans-serif';
        ctx.fillStyle = '#16a34a';
        ctx.fillText(`Vận tốc tức thời v(t) = ${simState.v.toFixed(2)} m/s`, xLeft + 10, 20);

      } else if (activeGraph === 'kinematics-a') {
        const safeA_acc = aMax > 0 ? aMax : 10;
        const scaleY = maxPlotH / safeA_acc;

        ctx.fillStyle = '#dc2626';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'right';
        ctx.fillText(`+${aMax.toFixed(1)}`, xLeft - 4, zeroY - maxPlotH + 3);
        ctx.fillText('0', xLeft - 4, zeroY + 3);
        ctx.fillText(`-${aMax.toFixed(1)}`, xLeft - 4, zeroY + maxPlotH + 3);

        if (visiblePoints.length > 1) {
          ctx.strokeStyle = '#dc2626';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          visiblePoints.forEach((pt, idx) => {
            const px = xRight - ((tNow - pt.t) / timeWindow) * plotW;
            const py = zeroY - pt.a * scaleY;
            if (idx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.stroke();

          drawGlowingDot(ctx, xRight, zeroY - simState.a * scaleY, '#dc2626');
        }

        ctx.textAlign = 'left';
        ctx.font = 'bold 11px Nunito, sans-serif';
        ctx.fillStyle = '#dc2626';
        ctx.fillText(`Gia tốc tức thời a(t) = ${simState.a.toFixed(1)} m/s²`, xLeft + 10, 20);
      }
    }
  }, [simState, activeGraph, params.A, vMax, aMax, totalW]);

  // --- 12. BẤM GIỜ & HỘP ĐEN ---
  const toggleStopwatch = () => {
    if (stopwatchRunning) {
      if (stopwatchRef.current) clearInterval(stopwatchRef.current);
      setStopwatchRunning(false);
    } else {
      setStopwatchRunning(true);
      const startLocal = performance.now() - stopwatchTime * 1000;
      stopwatchRef.current = window.setInterval(() => {
        setStopwatchTime((performance.now() - startLocal) / 1000);
      }, 50);
    }
  };

  const resetStopwatch = () => {
    if (stopwatchRef.current) clearInterval(stopwatchRef.current);
    setStopwatchRunning(false);
    setStopwatchTime(0);
  };

  const handleCheckBlackBox = () => {
    const val = parseFloat(userGuess);
    if (isNaN(val)) return;
    const diff = Math.abs(val - hiddenMass);
    if (diff <= 0.03) {
      setGuessFeedback(`🎉 Chính xác tuyệt vời! Khối lượng thực tế là ${hiddenMass} kg.`);
    } else {
      setGuessFeedback(`❌ Chưa chính xác. Khối lượng tính ra lệch ${diff.toFixed(3)} kg. Hãy đo nhiều chu kỳ hơn để giảm sai số!`);
    }
  };

  return (
    <div className="min-h-[calc(100vh-54px)] bg-transparent text-[#1e293b] font-['Nunito',sans-serif] p-3 sm:p-5 flex flex-col gap-4">
      {/* --- BANNER HEADER ĐỒNG BỘ HỆ THỐNG --- */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_4px_20px_rgba(37,99,235,0.06)] p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-blue-600 to-sky-500 text-white flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0">
            <Compass className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-extrabold text-lg text-slate-800">
                Phòng Thí Nghiệm Vật Lý 11: Dao Động & Năng Lượng
              </h1>
              <span className="text-xs bg-blue-50 text-blue-600 border border-blue-200 font-bold px-2 py-0.5 rounded-full">
                GDPT 2018
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Kéo thả chuột trực tiếp trên vật nặng • Điều chỉnh hai chiều mọi thành phần trong công thức
            </p>
          </div>
        </div>

        {/* Tab chuyển đổi chế độ */}
        <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/70 self-stretch md:self-auto justify-center">
          <button
            onClick={() => setActiveTab('control')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
              activeTab === 'control' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-blue-600'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" /> Điều Chỉnh Thông Số
          </button>
          <button
            onClick={() => setActiveTab('formulas')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
              activeTab === 'formulas' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:text-indigo-600'
            }`}
          >
            <Calculator className="w-3.5 h-3.5" /> Khám Phá Công Thức
          </button>
          <button
            onClick={() => setActiveTab('challenge')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
              activeTab === 'challenge' ? 'bg-amber-600 text-white shadow-sm' : 'text-slate-600 hover:text-amber-600'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" /> Hộp Đen Đo Chu Kỳ
          </button>
          <button
            onClick={() => setActiveTab('quiz')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
              activeTab === 'quiz' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:text-emerald-600'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" /> Ôn Tập
          </button>
        </div>
      </div>

      {/* --- NỘI DUNG CHÍNH (3 CỘT) --- */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-1">
        
        {/* ============================================================ */}
        {/* CỘT 1: BẢNG ĐIỀU KHIỂN & CHỈNH 2 CHIỀU TẤT CẢ CÁC ĐẠI LƯỢNG */}
        {/* ============================================================ */}
        <aside className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 shadow-[0_4px_20px_rgba(37,99,235,0.06)] p-4 flex flex-col gap-4 overflow-y-auto max-h-[750px]">
          {activeTab === 'control' && (
            <>
              {/* Chọn hệ dao động */}
              <div>
                <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wide block mb-2">
                  1. Hệ Dao Động
                </label>
                <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-xl">
                  <button
                    onClick={() => setSystemType('spring-horizontal')}
                    className={`py-1.5 text-xs font-bold rounded-lg transition-all ${
                      systemType === 'spring-horizontal' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-blue-600'
                    }`}
                  >
                    Lò xo ngang
                  </button>
                  <button
                    onClick={() => setSystemType('spring-vertical')}
                    className={`py-1.5 text-xs font-bold rounded-lg transition-all ${
                      systemType === 'spring-vertical' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-blue-600'
                    }`}
                  >
                    Lò xo đứng
                  </button>
                  <button
                    onClick={() => setSystemType('simple-pendulum')}
                    className={`py-1.5 text-xs font-bold rounded-lg transition-all ${
                      systemType === 'simple-pendulum' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-blue-600'
                    }`}
                  >
                    Con lắc đơn
                  </button>
                </div>
              </div>

              {/* BẢNG ĐIỀU CHỈNH 2 CHIỀU MỌI THÀNH PHẦN TRONG CÔNG THỨC */}
              <div className="space-y-3.5 bg-slate-50/70 p-3.5 rounded-xl border border-slate-200/60">
                <div className="text-xs font-extrabold text-slate-800 flex justify-between items-center border-b border-slate-200 pb-1.5">
                  <span className="flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5 text-blue-600" /> Tùy Chỉnh Các Đại Lượng
                  </span>
                  <span className="text-[11px] font-mono text-blue-600 font-bold">
                    ω = {omega.toFixed(2)} rad/s
                  </span>
                </div>

                {/* 1. Nhóm cấu hình: m, k hoặc l */}
                <div className="grid grid-cols-2 gap-2">
                  {systemType === 'simple-pendulum' ? (
                    <div>
                      <div className="flex justify-between text-[11px] text-slate-600 font-semibold mb-1">
                        <span>Chiều dài (l):</span>
                        <span className="font-mono text-blue-600 font-bold">{params.l.toFixed(2)}m</span>
                      </div>
                      <input
                        type="range"
                        min="0.2"
                        max="2.0"
                        step="0.05"
                        value={params.l}
                        onChange={(e) => setParams(prev => ({ ...prev, l: parseFloat(e.target.value) }))}
                        className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                      />
                    </div>
                  ) : (
                    <div>
                      <div className="flex justify-between text-[11px] text-slate-600 font-semibold mb-1">
                        <span>Độ cứng (k):</span>
                        <span className="font-mono text-blue-600 font-bold">{params.k} N/m</span>
                      </div>
                      <input
                        type="range"
                        min="10"
                        max="100"
                        step="5"
                        value={params.k}
                        onChange={(e) => setParams(prev => ({ ...prev, k: parseFloat(e.target.value) }))}
                        className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                      />
                    </div>
                  )}

                  <div>
                    <div className="flex justify-between text-[11px] text-slate-600 font-semibold mb-1">
                      <span>Khối lượng (m):</span>
                      <span className="font-mono text-blue-600 font-bold">
                        {isBlackBox ? '?? kg' : `${params.m.toFixed(2)} kg`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.05"
                      max="1.0"
                      step="0.05"
                      value={params.m}
                      disabled={isBlackBox}
                      onChange={(e) => setParams(prev => ({ ...prev, m: parseFloat(e.target.value) }))}
                      className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600 disabled:opacity-50"
                    />
                  </div>
                </div>

                {/* 2. Điều chỉnh Biên độ A & Li độ x */}
                <div className="space-y-2 pt-2 border-t border-slate-200/80">
                  <div className="flex justify-between text-xs font-semibold text-slate-700">
                    <span>Biên độ dao động (A):</span>
                    <span className="font-mono text-blue-600 font-bold">
                      {systemType === 'simple-pendulum'
                        ? `${((params.A * 180) / Math.PI).toFixed(1)}°`
                        : `${(params.A * 100).toFixed(1)} cm`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={systemType === 'simple-pendulum' ? 0.02 : 0.02}
                    max={systemType === 'simple-pendulum' ? 0.17 : 0.14}
                    step="0.005"
                    value={params.A}
                    onChange={(e) => handleSetAmplitude(parseFloat(e.target.value))}
                    className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                  />
                  <div className="text-[10px] text-slate-500 italic">
                    * Đổi A tự động đồng bộ lại v_max, a_max và Cơ năng W
                  </div>
                </div>

                {/* 3. Điều chỉnh Vận tốc cực đại v_max */}
                <div className="space-y-1.5 pt-2 border-t border-slate-200/80">
                  <div className="flex justify-between text-xs font-semibold text-slate-700">
                    <span>Vận tốc cực đại (v_max = ωA):</span>
                    <span className="font-mono text-emerald-600 font-bold">{vMax.toFixed(2)} m/s</span>
                  </div>
                  <input
                    type="range"
                    min="0.1"
                    max="2.5"
                    step="0.05"
                    value={vMax}
                    onChange={(e) => handleSetVMax(parseFloat(e.target.value))}
                    className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-600"
                  />
                </div>

                {/* 4. Điều chỉnh Gia tốc cực đại a_max */}
                <div className="space-y-1.5 pt-2 border-t border-slate-200/80">
                  <div className="flex justify-between text-xs font-semibold text-slate-700">
                    <span>Gia tốc cực đại (a_max = ω²A):</span>
                    <span className="font-mono text-rose-600 font-bold">{aMax.toFixed(2)} m/s²</span>
                  </div>
                  <input
                    type="range"
                    min="1.0"
                    max="25.0"
                    step="0.5"
                    value={aMax}
                    onChange={(e) => handleSetAMax(parseFloat(e.target.value))}
                    className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-rose-600"
                  />
                </div>

                {/* 5. Điều chỉnh Cơ năng W & Phân bổ Wd, Wt */}
                <div className="space-y-2 pt-2 border-t border-slate-200/80">
                  <div className="flex justify-between text-xs font-semibold text-slate-700">
                    <span>Cơ năng toàn phần (W = 1/2 kA²):</span>
                    <span className="font-mono text-purple-700 font-bold">{(totalW * 1000).toFixed(1)} mJ</span>
                  </div>
                  <input
                    type="range"
                    min="0.005"
                    max="0.200"
                    step="0.005"
                    value={totalW}
                    onChange={(e) => handleSetTotalEnergy(parseFloat(e.target.value))}
                    className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-purple-600"
                  />

                  {/* Sliders điều chỉnh tức thời Wd và Wt */}
                  <div className="grid grid-cols-2 gap-2 mt-2 bg-white p-2.5 rounded-lg border border-slate-200">
                    <div>
                      <div className="flex justify-between text-[10px] text-slate-600 font-bold mb-1">
                        <span>Động năng (Wd):</span>
                        <span className="font-mono text-orange-600">{(simState.Wd * 1000).toFixed(1)}mJ</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max={simState.W}
                        step="0.001"
                        value={simState.Wd}
                        onChange={(e) => handleSetWd(parseFloat(e.target.value))}
                        className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-orange-500"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[10px] text-slate-600 font-bold mb-1">
                        <span>Thế năng (Wt):</span>
                        <span className="font-mono text-blue-600">{(simState.Wt * 1000).toFixed(1)}mJ</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max={simState.W}
                        step="0.001"
                        value={simState.Wt}
                        onChange={(e) => handleSetWt(parseFloat(e.target.value))}
                        className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Công tắc Bật/Tắt Ma sát */}
                <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-slate-700 block">Ma sát môi trường</span>
                    <span className="text-[10px] text-slate-500">
                      {params.hasFriction ? 'Dao động tắt dần' : 'Dao động điều hòa (W = const)'}
                    </span>
                  </div>
                  <button
                    onClick={() => setParams(prev => ({ ...prev, hasFriction: !prev.hasFriction }))}
                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      params.hasFriction ? 'bg-amber-500' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        params.hasFriction ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Lớp hiển thị vector */}
              <div className="bg-slate-50/70 p-3.5 rounded-xl border border-slate-200/60 space-y-2">
                <div className="text-xs font-extrabold text-slate-700 mb-1.5">Lớp hiển thị trực quan</div>
                <label className="flex items-center gap-2 text-xs text-slate-700 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showVelocityVector}
                    onChange={(e) => setShowVelocityVector(e.target.checked)}
                    className="rounded accent-emerald-600"
                  />
                  <span>Vector Vận tốc (<span className="text-emerald-600 font-bold">v⃗</span>)</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-slate-700 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showForceVector}
                    onChange={(e) => setShowForceVector(e.target.checked)}
                    className="rounded accent-rose-600"
                  />
                  <span>Vector Lực kéo về (<span className="text-rose-600 font-bold">F⃗</span>)</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-slate-700 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showEquilibrium}
                    onChange={(e) => setShowEquilibrium(e.target.checked)}
                    className="rounded accent-blue-600"
                  />
                  <span>Vị trí cân bằng (VTCB) & Biên</span>
                </label>
              </div>
            </>
          )}

          {activeTab === 'formulas' && (
            <div className="space-y-3">
              <div className="bg-indigo-50 border border-indigo-200 p-3 rounded-xl">
                <div className="text-xs font-extrabold text-indigo-900 mb-1 flex items-center gap-1.5">
                  <Calculator className="w-4 h-4 text-indigo-600" /> Khám Phá Công Thức & Dữ Liệu Thực Tế
                </div>
                <p className="text-[11px] text-slate-600">
                  Bấm chọn từng công thức dưới đây để đối soát phép tính số học trực tiếp từ trạng thái dao động hiện tại:
                </p>
              </div>

              {/* Danh sách các công thức */}
              <div className="space-y-2">
                {/* 1. Phương trình li độ */}
                <div
                  onClick={() => setSelectedFormulaKey('eq-displacement')}
                  className={`p-3 rounded-xl border cursor-pointer transition-all ${
                    selectedFormulaKey === 'eq-displacement'
                      ? 'bg-blue-50 border-blue-400 shadow-sm'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-bold text-slate-800 flex justify-between">
                    <span>1. Phương trình Li độ</span>
                    <span className="font-mono text-blue-600 font-extrabold">x = A·cos(ωt + φ)</span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    x = {(params.A * 100).toFixed(1)}·cos({omega.toFixed(1)}·{simState.t.toFixed(1)} + {params.phi.toFixed(1)}) = <strong>{(simState.x * 100).toFixed(1)} cm</strong>
                  </div>
                </div>

                {/* 2. Phương trình vận tốc */}
                <div
                  onClick={() => setSelectedFormulaKey('eq-velocity')}
                  className={`p-3 rounded-xl border cursor-pointer transition-all ${
                    selectedFormulaKey === 'eq-velocity'
                      ? 'bg-emerald-50 border-emerald-400 shadow-sm'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-bold text-slate-800 flex justify-between">
                    <span>2. Phương trình Vận tốc</span>
                    <span className="font-mono text-emerald-600 font-extrabold">v = -ωA·sin(ωt + φ)</span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    v = -{omega.toFixed(1)}·{params.A.toFixed(2)}·sin(...) = <strong>{simState.v.toFixed(2)} m/s</strong> (sớm pha π/2 so với x)
                  </div>
                </div>

                {/* 3. Phương trình gia tốc */}
                <div
                  onClick={() => setSelectedFormulaKey('eq-accel')}
                  className={`p-3 rounded-xl border cursor-pointer transition-all ${
                    selectedFormulaKey === 'eq-accel'
                      ? 'bg-rose-50 border-rose-400 shadow-sm'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-bold text-slate-800 flex justify-between">
                    <span>3. Phương trình Gia tốc</span>
                    <span className="font-mono text-rose-600 font-extrabold">a = -ω²x</span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    a = -({omega.toFixed(1)})²·({simState.x.toFixed(3)}) = <strong>{simState.a.toFixed(2)} m/s²</strong> (ngược pha π với x)
                  </div>
                </div>

                {/* 4. Hệ thức độc lập thời gian */}
                <div
                  onClick={() => setSelectedFormulaKey('eq-independent')}
                  className={`p-3 rounded-xl border cursor-pointer transition-all ${
                    selectedFormulaKey === 'eq-independent'
                      ? 'bg-purple-50 border-purple-400 shadow-sm'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-bold text-slate-800 flex justify-between">
                    <span>4. Hệ thức độc lập thời gian</span>
                    <span className="font-mono text-purple-600 font-extrabold">A² = x² + (v/ω)²</span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    √(({simState.x.toFixed(3)})² + ({simState.v.toFixed(2)}/{omega.toFixed(1)})²) = <strong>{params.A.toFixed(3)} m</strong>
                  </div>
                </div>

                {/* 5. Năng lượng & Bảo toàn cơ năng */}
                <div
                  onClick={() => setSelectedFormulaKey('eq-energy')}
                  className={`p-3 rounded-xl border cursor-pointer transition-all ${
                    selectedFormulaKey === 'eq-energy'
                      ? 'bg-amber-50 border-amber-400 shadow-sm'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-bold text-slate-800 flex justify-between">
                    <span>5. Bảo toàn Cơ năng</span>
                    <span className="font-mono text-amber-700 font-extrabold">W = Wd + Wt = const</span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    Wd ({(simState.Wd * 1000).toFixed(1)}mJ) + Wt ({(simState.Wt * 1000).toFixed(1)}mJ) = <strong>{(simState.W * 1000).toFixed(1)} mJ</strong>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'challenge' && (
            <div className="space-y-4">
              <div className="bg-amber-50 border border-amber-200 p-3.5 rounded-xl">
                <h3 className="text-xs font-extrabold text-amber-800 uppercase tracking-wide flex items-center gap-1.5 mb-1.5">
                  <Trophy className="w-4 h-4 text-amber-600" /> Thử Thách Hộp Đen
                </h3>
                <p className="text-xs text-slate-700 leading-relaxed">
                  Khối lượng của vật đang bị giấu đi! Hãy dùng đồng hồ bấm giây ảo phía dưới để đo thời gian $10$ dao động toàn phần, suy ra chu kỳ $T$ và tính toán khối lượng $m$:
                </p>
                <div className="text-center font-mono text-amber-700 font-bold text-xs my-2 bg-amber-100/70 py-1.5 rounded-lg">
                  T = 2π√(m / k) ⟹ m = k·(T / 2π)²
                </div>
              </div>

              <button
                onClick={() => setIsBlackBox(!isBlackBox)}
                className={`w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                  isBlackBox ? 'bg-rose-600 hover:bg-rose-700 text-white' : 'bg-slate-800 hover:bg-slate-700 text-white'
                }`}
              >
                {isBlackBox ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                {isBlackBox ? 'Đang ẩn khối lượng (Nhấn để Hiện)' : 'Bật Ẩn Khối Lượng m'}
              </button>

              <div className="bg-slate-900 text-white p-4 rounded-xl text-center space-y-3 shadow-sm">
                <div className="text-xs font-semibold text-slate-300 flex items-center justify-center gap-1.5">
                  <Timer className="w-4 h-4 text-sky-400" /> Đồng Hồ Bấm Giây Kỹ Thuật Số
                </div>
                <div className="text-3xl font-mono font-extrabold text-emerald-400 tracking-wider">
                  {stopwatchTime.toFixed(2)}s
                </div>
                <div className="flex gap-2 justify-center">
                  <button
                    onClick={toggleStopwatch}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      stopwatchRunning ? 'bg-amber-500 text-white' : 'bg-emerald-600 text-white'
                    }`}
                  >
                    {stopwatchRunning ? 'Dừng' : 'Bắt đầu'}
                  </button>
                  <button
                    onClick={resetStopwatch}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 text-slate-300 hover:bg-slate-700"
                  >
                    Reset
                  </button>
                </div>
              </div>

              <div className="space-y-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <label className="text-xs font-extrabold text-slate-700 block">
                  Khối lượng bạn tính được (kg):
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    step="0.01"
                    placeholder="ví dụ: 0.36"
                    value={userGuess}
                    onChange={(e) => setUserGuess(e.target.value)}
                    className="flex-1 bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 font-mono focus:outline-none focus:border-blue-500"
                  />
                  <button
                    onClick={handleCheckBlackBox}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold shadow-sm"
                  >
                    Kiểm Tra
                  </button>
                </div>
                {guessFeedback && (
                  <p className="text-xs font-semibold mt-2 leading-normal p-2 rounded-lg bg-white border border-slate-200">
                    {guessFeedback}
                  </p>
                )}
              </div>
            </div>
          )}

          {activeTab === 'quiz' && (
            <div className="space-y-3">
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2">
                <span className="text-[10px] font-bold text-blue-600 uppercase">Câu hỏi 1 (SGK Vật lý 11)</span>
                <p className="text-xs text-slate-700 leading-relaxed font-medium">
                  Khi vật dao động điều hòa đi qua <strong>Vị trí cân bằng (x = 0)</strong>, giá trị nào sau đây đạt cực đại?
                </p>
                <div className="space-y-1.5 text-xs font-medium">
                  <div className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600">
                    A. Thế năng của vật
                  </div>
                  <div className="p-2 rounded-lg bg-blue-50 border border-blue-300 text-blue-700 font-bold">
                    B. Động năng và độ lớn vận tốc
                  </div>
                  <div className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600">
                    C. Độ lớn lực kéo về
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2">
                <span className="text-[10px] font-bold text-blue-600 uppercase">Câu hỏi 2: Năng lượng dao động</span>
                <p className="text-xs text-slate-700 leading-relaxed font-medium">
                  Một vật dao động điều hòa với chu kỳ $T$. Động năng và thế năng của vật biến thiên tuần hoàn với chu kỳ là:
                </p>
                <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold">
                  T&apos; = T / 2 (Tần số f&apos; = 2f)
                </div>
              </div>
            </div>
          )}
        </aside>

        {/* ============================================================ */}
        {/* CỘT 2: KHUNG MÔ PHỎNG VẬT LÝ KÉO THẢ TRỰC TIẾP & VÒNG TRÒN LƯỢNG GIÁC */}
        {/* ============================================================ */}
        <main className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 shadow-[0_4px_20px_rgba(37,99,235,0.06)] flex flex-col overflow-hidden">
          {/* Thanh điều khiển Playback */}
          <div className="h-12 bg-slate-50 border-b border-slate-200 px-3.5 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setIsRunning(!isRunning)}
                className={`p-2 rounded-xl text-white font-bold transition-all shadow-sm ${
                  isRunning ? 'bg-amber-500 hover:bg-amber-600' : 'bg-blue-600 hover:bg-blue-700'
                }`}
                title={isRunning ? 'Tạm dừng' : 'Chạy tiếp'}
              >
                {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>
              <button
                onClick={() => {
                  setIsRunning(false);
                  const nextT = simState.t + 0.02;
                  const currentPhase = (omega * nextT + params.phi) % (2 * Math.PI);
                  const nextX = params.A * Math.cos(currentPhase);
                  const nextV = -omega * params.A * Math.sin(currentPhase);
                  const nextA = -omega * omega * nextX;
                  updateOscillatorState(nextX, nextV, nextT);
                }}
                className="p-2 bg-white hover:bg-slate-100 text-slate-700 rounded-xl border border-slate-200"
                title="Từng bước (Step)"
              >
                <StepForward className="w-4 h-4" />
              </button>
              <button
                onClick={handleReset}
                className="p-2 bg-white hover:bg-slate-100 text-slate-700 rounded-xl border border-slate-200"
                title="Đặt lại từ đầu (Reset)"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <div className="h-5 w-px bg-slate-300 mx-1.5" />

              {/* Tốc độ mô phỏng */}
              <div className="flex items-center gap-1 text-xs text-slate-500">
                <span>Tốc độ:</span>
                {[0.5, 1.0, 2.0].map((rate) => (
                  <button
                    key={rate}
                    onClick={() => setSpeedMultiplier(rate)}
                    className={`px-2 py-0.5 rounded-lg text-xs font-bold transition-all ${
                      speedMultiplier === rate ? 'bg-blue-600 text-white' : 'bg-white text-slate-600 border border-slate-200'
                    }`}
                  >
                    {rate}x
                  </button>
                ))}
              </div>
            </div>

            {/* Readout thông số động */}
            <div className="flex items-center gap-3 text-xs font-mono">
              <span className="text-slate-500">t: <strong className="text-slate-800">{simState.t.toFixed(2)}s</strong></span>
              <span className="text-slate-500">x: <strong className="text-blue-600">{(simState.x * 100).toFixed(1)}cm</strong></span>
              <span className="text-slate-500">v: <strong className="text-emerald-600">{simState.v.toFixed(2)}m/s</strong></span>
            </div>
          </div>

          {/* Canvas mô phỏng chuyển động có kéo thả */}
          <div className="flex-1 relative flex items-center justify-center p-3 bg-gradient-to-b from-white to-slate-50/50">
            {/* Banner hướng dẫn kéo thả */}
            <div className="absolute top-3 left-3 bg-white/90 backdrop-blur border border-slate-200 rounded-xl px-2.5 py-1 text-[11px] text-slate-600 font-semibold flex items-center gap-1.5 shadow-xs z-10">
              <MoveHorizontal className="w-3.5 h-3.5 text-blue-600" />
              <span>Dùng chuột <strong>kéo vật nặng</strong> để thử nghiệm</span>
            </div>

            {dragInfo?.isDragging && (
              <div className="absolute top-12 left-3 bg-blue-600 text-white rounded-xl px-3 py-1.5 text-xs font-bold shadow-md z-10 animate-in fade-in">
                Độ lệch: {dragInfo.pullDistanceCm.toFixed(1)} cm | Lực kéo: {dragInfo.restoringForceN.toFixed(2)} N
              </div>
            )}

            <canvas
              ref={canvasRef}
              width={500}
              height={400}
              onMouseDown={handleCanvasMouseDown}
              onMouseMove={handleCanvasMouseMove}
              onMouseUp={handleCanvasMouseUp}
              onMouseLeave={handleCanvasMouseUp}
              className={`max-w-full max-h-full object-contain ${
                isDraggingRef.current ? 'cursor-grabbing' : 'cursor-grab'
              }`}
            />

            {/* Vòng tròn lượng giác đồng bộ ở góc dưới bên phải */}
            <div className="absolute bottom-3 right-3 bg-white/95 backdrop-blur border border-slate-200/90 rounded-2xl p-2 shadow-lg">
              <div className="text-[10px] font-extrabold text-slate-700 uppercase tracking-wide mb-1 flex items-center justify-between">
                <span>Vòng Tròn Lượng Giác</span>
                <span className="text-blue-600 font-mono">M ⟼ P(x)</span>
              </div>
              <canvas
                ref={phaseCircleCanvasRef}
                width={150}
                height={150}
                className="bg-slate-50 rounded-xl"
              />
            </div>
          </div>
        </main>

        {/* ============================================================ */}
        {/* CỘT 3: HỆ THỐNG ĐỒ THỊ CHUYÊN SÂU & NĂNG LƯỢNG */}
        {/* ============================================================ */}
        <aside className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 shadow-[0_4px_20px_rgba(37,99,235,0.06)] p-4 flex flex-col gap-4">
          {/* Lựa chọn loại đồ thị */}
          <div>
            <div className="text-xs font-extrabold text-slate-700 uppercase tracking-wide mb-2 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-blue-600" /> Hệ Thống Đồ Thị Thời Gian Thực
            </div>
            <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl">
              <button
                onClick={() => setActiveGraph('combined')}
                className={`py-1.5 text-[11px] font-bold rounded-lg transition-all ${
                  activeGraph === 'combined' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-blue-600'
                }`}
              >
                Kết hợp x, v, a
              </button>
              <button
                onClick={() => setActiveGraph('kinematics-x')}
                className={`py-1.5 text-[11px] font-bold rounded-lg transition-all ${
                  activeGraph === 'kinematics-x' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-blue-600'
                }`}
              >
                Li độ x(t)
              </button>
              <button
                onClick={() => setActiveGraph('kinematics-v')}
                className={`py-1.5 text-[11px] font-bold rounded-lg transition-all ${
                  activeGraph === 'kinematics-v' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-blue-600'
                }`}
              >
                Vận tốc v(t)
              </button>
              <button
                onClick={() => setActiveGraph('kinematics-a')}
                className={`py-1.5 text-[11px] font-bold rounded-lg transition-all ${
                  activeGraph === 'kinematics-a' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-blue-600'
                }`}
              >
                Gia tốc a(t)
              </button>
              <button
                onClick={() => setActiveGraph('energy')}
                className={`col-span-2 py-1.5 text-[11px] font-bold rounded-lg transition-all ${
                  activeGraph === 'energy' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-blue-600'
                }`}
              >
                Năng lượng Wd, Wt, W
              </button>
            </div>
          </div>

          {/* Canvas Đồ thị */}
          <div className="bg-slate-50 rounded-xl border border-slate-200 p-2">
            <canvas
              ref={graphCanvasRef}
              width={380}
              height={220}
              className="w-full h-[220px]"
            />
          </div>

          {/* Thanh chuyển hóa năng lượng trực quan */}
          <div className="bg-slate-50/70 p-3.5 rounded-xl border border-slate-200 space-y-3">
            <div className="flex justify-between items-center text-xs font-extrabold text-slate-800">
              <span className="flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-amber-500" /> Chuyển Hóa Cơ Năng
              </span>
              <span className="font-mono text-purple-700 font-bold">
                W = {(simState.W * 1000).toFixed(1)} mJ
              </span>
            </div>

            {/* Thanh Thế năng Wt */}
            <div>
              <div className="flex justify-between text-[11px] text-slate-600 font-semibold mb-1">
                <span>Thế năng (Wt = 1/2 kx²):</span>
                <span className="font-mono text-blue-600 font-bold">{(simState.Wt * 1000).toFixed(1)} mJ</span>
              </div>
              <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
                <div
                  className="bg-blue-600 h-full transition-all duration-75 rounded-full"
                  style={{ width: `${Math.min(100, (simState.Wt / (simState.W || 0.001)) * 100)}%` }}
                />
              </div>
            </div>

            {/* Thanh Động năng Wd */}
            <div>
              <div className="flex justify-between text-[11px] text-slate-600 font-semibold mb-1">
                <span>Động năng (Wd = 1/2 mv²):</span>
                <span className="font-mono text-orange-600 font-bold">{(simState.Wd * 1000).toFixed(1)} mJ</span>
              </div>
              <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
                <div
                  className="bg-orange-500 h-full transition-all duration-75 rounded-full"
                  style={{ width: `${Math.min(100, (simState.Wd / (simState.W || 0.001)) * 100)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Ghi chú định luật */}
          <div className="bg-blue-50/60 p-3 rounded-xl border border-blue-200/70 text-xs text-slate-700 space-y-1 leading-relaxed">
            <div className="font-bold text-blue-900 flex items-center gap-1">
              <Info className="w-3.5 h-3.5 text-blue-600" /> Quy luật trọng tâm:
            </div>
            <p>• Tại <strong>Vị trí cân bằng (x = 0)</strong>: Thế năng Wt = 0, Động năng đạt cực đại Wd = W.</p>
            <p>• Tại <strong>Vị trí biên (x = ±A)</strong>: Vận tốc v = 0 ⟹ Wd = 0, Thế năng cực đại Wt = W.</p>
            <p>• Trong dao động điều hòa (không ma sát), Cơ năng luôn được <strong>bảo toàn</strong>: W = Wd + Wt = hằng số.</p>
          </div>
        </aside>
      </div>
    </div>
  );
};

// --- HÀM VẼ MŨI TÊN VECTOR TRÊN CANVAS ---
function drawArrow(
  ctx: CanvasRenderingContext2D,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  color: string,
  width: number,
  label?: string
) {
  const headLen = 9;
  const angle = Math.atan2(toY - fromY, toX - fromX);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;

  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.lineTo(toX, toY);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(toX, toY);
  ctx.lineTo(toX - headLen * Math.cos(angle - Math.PI / 6), toY - headLen * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(toX - headLen * Math.cos(angle + Math.PI / 6), toY - headLen * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();

  if (label) {
    ctx.font = 'bold 11px Nunito, sans-serif';
    ctx.fillText(label, toX + 6 * Math.cos(angle), toY + 6 * Math.sin(angle) - 4);
  }
}

function drawArrowHead(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, color: string) {
  const headLen = 7;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - headLen * Math.cos(angle - Math.PI / 6), y - headLen * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(x - headLen * Math.cos(angle + Math.PI / 6), y - headLen * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();
}

function drawGlowingDot(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 8;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, 4.5, 0, 2 * Math.PI);
  ctx.fill();
  ctx.restore();
}

export default PhysicsLabApp;
