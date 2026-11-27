import React from "react";
import { SystemTabs } from "./SystemTabs";
import { ParamSliders } from "./ParamSliders";
import { VectorToggles } from "./VectorToggles";
import { SpeedControl } from "./SpeedControl";
import { Play, Pause, X } from "lucide-react";
import { SystemType, GraphMode, PhysicsParams } from "./usePhysicsEngine";

interface ControlPanelProps {
  system: SystemType;
  setSystem: (s: SystemType) => void;
  params: PhysicsParams;
  setParams: React.Dispatch<React.SetStateAction<PhysicsParams>>;
  isRunning: boolean;
  start: () => void;
  pause: () => void;
  reset: () => void;
  showVelocity: boolean;
  setShowVelocity: (v: boolean) => void;
  showForce: boolean;
  setShowForce: (v: boolean) => void;
  speedMultiplier: number;
  setSpeedMultiplier: (s: number) => void;
  graphMode: GraphMode;
  setGraphMode: (m: GraphMode) => void;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({
  system,
  setSystem,
  params,
  setParams,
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
}) => {
  return (
    <aside className="w-80 p-4 bg-gray-50 border-r border-gray-200 flex flex-col gap-4 overflow-y-auto">
      {/* System selector tabs */}
      <SystemTabs system={system} setSystem={setSystem} />

      {/* Parameter sliders */}
      <ParamSliders params={params} setParams={setParams} system={system} />

      {/* Vector toggles */}
      <VectorToggles
        showVelocity={showVelocity}
        setShowVelocity={setShowVelocity}
        showForce={showForce}
        setShowForce={setShowForce}
      />

      {/* Speed control – extended range */}
      <SpeedControl speed={speedMultiplier} setSpeed={setSpeedMultiplier} />

      {/* Play / Pause / Reset buttons */}
      <div className="flex gap-2 mt-2">
        {isRunning ? (
          <button
            onClick={pause}
            className="flex-1 flex items-center justify-center py-2 bg-gray-300 hover:bg-gray-400 rounded"
            aria-label="Tạm dừng"
          >
            <Pause size={20} />
          </button>
        ) : (
          <button
            onClick={start}
            className="flex-1 flex items-center justify-center py-2 bg-green-500 hover:bg-green-600 text-white rounded"
            aria-label="Bắt đầu"
          >
            <Play size={20} />
          </button>
        )}
        <button
          onClick={reset}
          className="flex-1 flex items-center justify-center py-2 bg-red-500 hover:bg-red-600 text-white rounded"
          aria-label="Đặt lại"
        >
          <X size={20} />
        </button>
      </div>

      {/* Graph mode pills */}
      <div className="flex flex-wrap gap-1 mt-2">
        {(["combined", "x", "v", "a", "energy"] as const).map((mode) => (
          <button
            key={mode}
            onClick={() => setGraphMode(mode)}
            className={`px-2 py-1 rounded text-xs ${graphMode === mode ? "bg-blue-600 text-white" : "bg-gray-200"}`}
            aria-label={`Chế độ đồ thị: ${mode}`}
          >
            {mode}
          </button>
        ))}
      </div>
    </aside>
  );
};
