import React from 'react';
import { SystemType } from './usePhysicsEngine';
import { RotateCcw, ArrowRight, Compass } from 'lucide-react';

/** Tab component for selecting the simulation system */
export const SystemTabs: React.FC<{
  system: SystemType;
  setSystem: (s: SystemType) => void;
}> = ({ system, setSystem }) => {
  const tabs: { id: SystemType; label: string; icon: React.ReactNode }[] = [
    { id: 'spring-horizontal', label: 'Lò xo ngang', icon: <RotateCcw size={16} /> },
    { id: 'spring-vertical', label: 'Lò xo dọc', icon: <ArrowRight size={16} /> },
    { id: 'simple-pendulum', label: 'Con lắc đơn', icon: <Compass size={16} /> },
  ];

  return (
    <div className="flex gap-2 mb-2">
      {tabs.map((t) => (
        <button
          key={t.id}
          onClick={() => setSystem(t.id)}
          className={`flex-1 flex items-center justify-center py-1 px-2 rounded text-sm transition-colors ${
            system === t.id ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-800'
          }`}
        >
          {t.icon}
          <span className="ml-1">{t.label}</span>
        </button>
      ))}
    </div>
  );
};
