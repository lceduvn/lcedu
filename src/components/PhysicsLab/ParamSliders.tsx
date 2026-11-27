import React from 'react';
import { PhysicsParams, SystemType } from './usePhysicsEngine';
import { Slider } from '../ui/Slider'; // assume a simple slider component exists in the project
import { Input } from '../ui/Input'; // simple numeric input

interface Props {
  params: PhysicsParams;
  setParams: React.Dispatch<React.SetStateAction<PhysicsParams>>;
  system: SystemType;
}

export const ParamSliders: React.FC<Props> = ({ params, setParams, system }) => {
  // Helper to create a slider+input pair
  const SliderItem = ({
    label,
    value,
    min,
    max,
    step,
    onChange,
  }: {
    label: string;
    value: number;
    min: number;
    max: number;
    step: number;
    onChange: (v: number) => void;
  }) => (
    <div className="flex items-center space-x-2 mb-2">
      <span className="w-28 text-sm">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="flex-1"
      />
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
        className="w-16 border rounded px-1 py-0.5 text-sm"
      />
    </div>
  );

  return (
    <div className="mt-2">
      {/* Khối lượng – only relevant for springs */}
      {system !== 'simple-pendulum' && (
        <SliderItem
          label="Khối lượng (kg)"
          value={params.m}
          min={0.05}
          max={5}
          step={0.01}
          onChange={(v) => setParams((p) => ({ ...p, m: v }))}
        />
      )}
      {/* Độ cứng k – only for springs */}
      {system !== 'simple-pendulum' && (
        <SliderItem
          label="Độ cứng k (N/m)"
          value={params.k}
          min={5}
          max={100}
          step={1}
          onChange={(v) => setParams((p) => ({ ...p, k: v }))}
        />
      )}
      {/* Chiều dài dây l – only for pendulum */}
      {system === 'simple-pendulum' && (
        <SliderItem
          label="Chiều dài dây l (m)"
          value={params.l}
          min={0.2}
          max={5}
          step={0.01}
          onChange={(v) => setParams((p) => ({ ...p, l: v }))}
        />
      )}
      {/* Biên độ A */}
      <SliderItem
        label={system === 'simple-pendulum' ? 'Góc (rad)' : 'Biên độ A (m)'}
        value={params.A}
        min={0.01}
        max={system === 'simple-pendulum' ? 0.5 : 0.3}
        step={0.01}
        onChange={(v) => setParams((p) => ({ ...p, A: v }))}
      />
      {/* Pha φ */}
      <SliderItem
        label="Pha φ (rad)"
        value={params.phi}
        min={0}
        max={2 * Math.PI}
        step={0.01}
        onChange={(v) => setParams((p) => ({ ...p, phi: v }))}
      />
      {/* Ma sát toggle */}
      <div className="flex items-center space-x-2 mb-2">
        <span className="w-28 text-sm">Ma sát</span>
        <input
          type="checkbox"
          checked={params.friction}
          onChange={(e) => setParams((p) => ({ ...p, friction: e.target.checked }))}
          className="h-4 w-4"
        />
      </div>
    </div>
  );
};
