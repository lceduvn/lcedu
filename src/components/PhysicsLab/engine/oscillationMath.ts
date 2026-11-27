import type { GuidedPreset, PhysicsParams, SimulationState, SystemType } from '../types';

export const DEFAULT_PARAMS: PhysicsParams = {
  m: 0.25,
  k: 25,
  l: 1.0,
  A: 0.08,
  phi: 0,
  hasFriction: false,
  g: 9.8,
};

export const GUIDED_PRESETS: GuidedPreset[] = [
  {
    id: 'ideal',
    label: 'Cơ bản',
    description: 'Dao động điều hòa lý tưởng, cơ năng bảo toàn',
    params: { m: 0.25, k: 25, l: 1.0, A: 0.08, hasFriction: false },
  },
  {
    id: 'damped',
    label: 'Tắt dần',
    description: 'Có ma sát môi trường, biên độ và cơ năng giảm dần',
    params: { m: 0.25, k: 25, l: 1.0, A: 0.1, hasFriction: true },
  },
  {
    id: 'heavy-mass',
    label: 'Tăng m (×4)',
    description: 'Khối lượng tăng 4 lần → Chu kỳ T tăng 2 lần',
    params: { m: 1.0, k: 25, A: 0.08, hasFriction: false },
  },
  {
    id: 'stiff-spring',
    label: 'Lò xo cứng',
    description: 'Độ cứng k lớn → Tần số góc ω tăng, dao động nhanh',
    params: { m: 0.25, k: 80, A: 0.08, hasFriction: false },
  },
];

/**
 * Tần số góc riêng omega (rad/s)
 */
export function computeOmega(systemType: SystemType, params: PhysicsParams): number {
  if (systemType === 'simple-pendulum') {
    return params.l > 0 ? Math.sqrt(params.g / params.l) : 0;
  }
  return params.m > 0 ? Math.sqrt(params.k / params.m) : 0;
}

/**
 * Độ biến dạng tĩnh tại VTCB của con lắc lò xo thẳng đứng: delta_l0 = mg / k (m)
 */
export function computeStaticExtension(systemType: SystemType, params: PhysicsParams): number {
  if (systemType === 'spring-vertical' && params.k > 0) {
    return (params.m * params.g) / params.k;
  }
  return 0;
}

/**
 * Cơ năng toàn phần lý tưởng (J)
 */
export function computeTotalEnergy(systemType: SystemType, params: PhysicsParams): number {
  if (systemType === 'simple-pendulum') {
    return params.m * params.g * params.l * (1 - Math.cos(params.A));
  }
  return 0.5 * params.k * params.A * params.A;
}

/**
 * Chuẩn hóa góc pha về [0, 2π)
 */
export function normalizePhase(angle: number): number {
  const twoPi = 2 * Math.PI;
  return ((angle % twoPi) + twoPi) % twoPi;
}

/**
 * Tính toàn bộ đại lượng tức thời từ (x, v, t)
 */
export function computeInstantaneousState(
  systemType: SystemType,
  params: PhysicsParams,
  x: number,
  v: number,
  t: number
): SimulationState {
  const omega = computeOmega(systemType, params);
  const a =
    systemType === 'simple-pendulum'
      ? -(params.g / Math.max(0.05, params.l)) * Math.sin(x)
      : -omega * omega * x;

  let Wd = 0;
  let Wt = 0;
  let Fkv = 0;
  let Fdh = 0;

  if (systemType === 'simple-pendulum') {
    const vLinear = v * params.l;
    Wd = 0.5 * params.m * vLinear * vLinear;
    Wt = params.m * params.g * params.l * (1 - Math.cos(x));
    Fkv = -params.m * params.g * Math.sin(x);
    Fdh = params.m * params.g * Math.cos(x) + params.m * v * v * params.l; // Lực căng dây T
  } else {
    Wd = 0.5 * params.m * v * v;
    Wt = 0.5 * params.k * x * x;
    Fkv = -params.k * x;
    if (systemType === 'spring-vertical') {
      const deltaL0 = computeStaticExtension(systemType, params);
      // Hướng dương Ox hướng xuống: F_đh = -k * (deltaL0 + x) (hướng lên trên khi dãn)
      Fdh = -params.k * (deltaL0 + x);
    } else {
      Fdh = Fkv;
    }
  }

  // Pha dao động tức thời trên vòng tròn lượng giác
  const phase =
    params.A > 0
      ? normalizePhase(Math.atan2(-v / (omega || 1), x))
      : 0;

  return {
    t,
    x,
    v,
    a,
    phase,
    Wd,
    Wt,
    W: Wd + Wt,
    Fkv,
    Fdh,
  };
}

/**
 * Bước tích phân Velocity-Verlet bảo toàn năng lượng (khi không ma sát)
 */
export function stepOscillation(
  systemType: SystemType,
  params: PhysicsParams,
  prev: SimulationState,
  dt: number
): SimulationState {
  const omega = computeOmega(systemType, params);
  const damping = params.hasFriction ? 0.35 : 0; // Hệ số cản nhớt

  const accel = (xPos: number, vel: number) => {
    const restoring =
      systemType === 'simple-pendulum'
        ? -(params.g / Math.max(0.05, params.l)) * Math.sin(xPos)
        : -omega * omega * xPos;
    return restoring - damping * vel;
  };

  const a0 = accel(prev.x, prev.v);
  const vHalf = prev.v + 0.5 * a0 * dt;
  const xNew = prev.x + vHalf * dt;
  const aNew = accel(xNew, prev.v + a0 * dt);
  const vNew = vHalf + 0.5 * aNew * dt;

  // Nếu dao động tắt dần đã suy giảm về sát VTCB thì dừng hẳn tại (0, 0)
  if (params.hasFriction && omega > 0) {
    const instAmp = Math.hypot(xNew, vNew / omega);
    if (instAmp < Math.max(1e-4, params.A * 0.004)) {
      return computeInstantaneousState(systemType, params, 0, 0, prev.t + dt);
    }
  }

  return computeInstantaneousState(systemType, params, xNew, vNew, prev.t + dt);
}
