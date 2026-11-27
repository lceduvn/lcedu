import React from "react";

interface SpeedControlProps {
  speed: number;
  setSpeed: (s: number) => void;
}

export const SpeedControl: React.FC<SpeedControlProps> = ({ speed, setSpeed }) => {
  const options: number[] = [0.1, 0.25, 0.5, 1, 2, 5, 10];
  return (
    <div className="flex items-center gap-2">
      <label className="text-sm font-medium">Tốc độ</label>
      <select
        value={speed}
        onChange={(e) => setSpeed(parseFloat(e.target.value))}
        className="border rounded px-2 py-1 text-sm"
        aria-label="Chọn tốc độ mô phỏng"
      >
        {options.map((opt) => (
          <option key={opt} value={opt}>
            ×{opt}
          </option>
        ))}
      </select>
    </div>
  );
};
