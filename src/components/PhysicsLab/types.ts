export type SystemType = 'spring-horizontal' | 'spring-vertical' | 'simple-pendulum';

export type ViewMode = '3d' | '2d';

export type CameraPreset = 'perspective' | 'front' | 'top';

export type GraphMode = 'combined' | 'kinematics-x' | 'kinematics-v' | 'kinematics-a' | 'energy';

export type SnapPoint = 'neg-amp' | 'equilibrium' | 'half-pos' | 'pos-amp';

export interface PhysicsParams {
  m: number;          // Khối lượng (kg)
  k: number;          // Độ cứng lò xo (N/m)
  l: number;          // Chiều dài dây con lắc đơn (m)
  A: number;          // Biên độ dao động (m cho lò xo, rad cho con lắc đơn)
  phi: number;        // Pha ban đầu (rad)
  hasFriction: boolean; // Ma sát / lực cản môi trường
  g: number;          // Gia tốc trọng trường (m/s^2)
}

export interface SimulationState {
  t: number;          // Thời gian (s)
  x: number;          // Li độ (m) hoặc góc lệch theta (rad)
  v: number;          // Vận tốc (m/s) hoặc vận tốc góc (rad/s)
  a: number;          // Gia tốc (m/s^2) hoặc gia tốc góc (rad/s^2)
  phase: number;      // Pha dao động (rad)
  Wd: number;         // Động năng (J)
  Wt: number;         // Thế năng (J)
  W: number;          // Cơ năng (J)
  Fkv: number;        // Lực kéo về (N)
  Fdh: number;        // Lực đàn hồi (N) - khác Fkv với con lắc lò xo đứng
}

export interface HistoryPoint {
  t: number;
  x: number;
  v: number;
  a: number;
  Wd: number;
  Wt: number;
}

export interface GuidedPreset {
  id: string;
  label: string;
  description: string;
  systemType?: SystemType;
  params: Partial<PhysicsParams>;
}
