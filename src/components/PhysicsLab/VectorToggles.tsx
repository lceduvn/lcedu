import React from 'react';
import { Activity, Zap } from 'lucide-react';

export const VectorToggles: React.FC<{
  showVelocity: boolean;
  setShowVelocity: (v: boolean) => void;
  showForce: boolean;
  setShowForce: (v: boolean) => void;
}> = ({ showVelocity, setShowVelocity, showForce, setShowForce }) => (
  <div className="flex flex-col space-y-2">
    <label className="flex items-center space-x-2">
      <Activity size={16} />
      <input
        type="checkbox"
        checked={showVelocity}
        onChange={(e) => setShowVelocity(e.target.checked)}
        className="h-4 w-4"
      />
      <span className="text-sm">Vectơ vận tốc</span>
    </label>
    <label className="flex items-center space-x-2">
      <Zap size={16} />
      <input
        type="checkbox"
        checked={showForce}
        onChange={(e) => setShowForce(e.target.checked)}
        className="h-4 w-4"
      />
      <span className="text-sm">Vectơ lực hồi phục</span>
    </label>
  </div>
);
