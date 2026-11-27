import React from 'react';
import { SystemType } from './usePhysicsEngine';
import { RotateCcw, ArrowRight, Compass } from 'lucide-react';

interface Props {
  system: SystemType;
  setSystem: (s: SystemType) => void;
}

export const SystemSelector: React.FC<Props> = ({ system, setSystem }) => {
  const options: { value: SystemType; label: string; icon: React.ReactNode }[] = [
    { value: 'spring-horizontal', label: 'Lò xo ngang', icon: <RotateCcw size={16} /> },
    { value: 'spring-vertical', label: 'Lò xo dọc', icon: <ArrowRight size={16} /> },
    { value: 'simple-pendulum', label: 'Con lắc đơn', icon: <Compass size={16} /> },
  ];

  return (
    <div className="mb-2">
      <label className="block text-sm font-medium mb-1">Hệ thống</label>
      <select
        value={system}
        onChange={(e) => setSystem(e.target.value as SystemType)}
        className="w-full border rounded px-2 py-1"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
};
