import React from 'react';
import { Box, Compass, Layers } from 'lucide-react';
import { useOscillationEngine } from './engine/useOscillationEngine';
import { PhysicsLab3DCanvas } from './scene3d/PhysicsLab3DCanvas';
import { PhysicsLab2DCanvas } from './components/PhysicsLab2DCanvas';
import { FloatingPlaybackDock } from './components/FloatingPlaybackDock';
import { ControlSidebar } from './components/ControlSidebar';
import { TelemetryPanel } from './components/TelemetryPanel';
import type { CameraPreset, SystemType } from './types';

const SYSTEM_OPTIONS: { id: SystemType; label: string }[] = [
  { id: 'spring-horizontal', label: 'Lò xo ngang' },
  { id: 'spring-vertical', label: 'Lò xo đứng' },
  { id: 'simple-pendulum', label: 'Con lắc đơn' },
];

const CAMERA_PRESETS: { id: CameraPreset; label: string }[] = [
  { id: 'perspective', label: 'Góc 3D' },
  { id: 'front', label: 'Chính diện' },
  { id: 'top', label: 'Từ trên' },
];

export const PhysicsLabApp: React.FC = () => {
  const engine = useOscillationEngine();

  return (
    <div className="min-h-[calc(100vh-54px)] bg-transparent text-slate-800 font-['Nunito',sans-serif] p-3 flex flex-col gap-3">
      {/* Header gọn gàng: Tiêu đề + SegmentedControl chọn hệ dao động */}
      <header className="bg-white rounded-2xl border border-slate-200/80 shadow-xs px-4 py-2.5 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-sky-500 text-white flex items-center justify-center shadow-sm shrink-0">
            <Compass className="w-5 h-5" />
          </div>
          <h1 className="font-extrabold text-base sm:text-lg text-slate-800 leading-tight">
            Thí Nghiệm Vật Lý 11: Dao Động Cơ
          </h1>
        </div>

        {/* Segmented Control chọn hệ dao động */}
        <div
          className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/70 self-stretch md:self-auto"
          role="tablist"
          aria-label="Chọn hệ dao động"
        >
          {SYSTEM_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={engine.systemType === opt.id}
              onClick={() => engine.setSystemType(opt.id)}
              className={`flex-1 md:flex-none px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                engine.systemType === opt.id
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </header>

      {/* Workbench 3 vùng bằng chiều cao nhau: Điều khiển (3) | Sân khấu 3D nền sáng trung tâm (6) | Đồ thị & Pha (3) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 flex-1 items-stretch">
        <ControlSidebar
          systemType={engine.systemType}
          params={engine.params}
          simState={engine.simState}
          omega={engine.omega}
          T={engine.T}
          f={engine.f}
          deltaL0={engine.deltaL0}
          vMax={engine.vMax}
          aMax={engine.aMax}
          totalW={engine.totalW}
          activePresetId={engine.activePresetId}
          showVelocityVector={engine.showVelocityVector}
          showForceVector={engine.showForceVector}
          showElasticForce={engine.showElasticForce}
          showEquilibrium={engine.showEquilibrium}
          onChangeParams={engine.setParams}
          onApplyPreset={engine.applyPreset}
          onToggleVelocity={() => engine.setShowVelocityVector((v) => !v)}
          onToggleForce={() => engine.setShowForceVector((v) => !v)}
          onToggleElasticForce={() => engine.setShowElasticForce((v) => !v)}
          onToggleEquilibrium={() => engine.setShowEquilibrium((v) => !v)}
          onSetAmplitude={engine.setAmplitude}
          onSetLinearAmplitudeCm={engine.setLinearAmplitudeCm}
          onSetInitialPhase={engine.setInitialPhase}
          onSetDisplacement={engine.setDisplacementInstant}
          onSetOmega={engine.setOmegaDirect}
          onSetPeriod={engine.setPeriodDirect}
          onSetFrequency={engine.setFrequencyDirect}
          onSetVMax={engine.setVMaxDirect}
          onSetTotalEnergy={engine.setTotalEnergyDirect}
          onChangeSpeed={engine.setSpeedMultiplier}
          onSnapTo={engine.snapToPoint}
        />

        {/* Sân khấu mô phỏng trung tâm nền sáng (Hero Stage) */}
        <main className="lg:col-span-6 h-full bg-slate-100 rounded-2xl border border-slate-200/90 shadow-sm relative overflow-hidden flex flex-col">
          {/* Thanh công cụ nổi phía trên sân khấu */}
          <div className="absolute top-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
            {/* Chú giải vector tối giản */}
            <div className="bg-white/85 backdrop-blur-md border border-slate-200/90 rounded-xl px-2.5 py-1.5 flex items-center gap-3 text-[11px] font-bold text-slate-700 shadow-xs pointer-events-auto">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> v
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> F kéo về
              </span>
              {engine.systemType === 'spring-vertical' && engine.showElasticForce && (
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-purple-500" /> F đàn hồi
                </span>
              )}
            </div>

            {/* Chuyển góc nhìn Camera & Chế độ 3D / 2D */}
            <div className="flex items-center gap-1.5 pointer-events-auto">
              {engine.viewMode === '3d' && (
                <div className="hidden sm:flex items-center bg-white/85 backdrop-blur-md p-0.5 rounded-xl border border-slate-200/90 shadow-xs">
                  {CAMERA_PRESETS.map((cam) => (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => engine.setCameraPreset(cam.id)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-all ${
                        engine.cameraPreset === cam.id
                          ? 'bg-slate-800 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {cam.label}
                    </button>
                  ))}
                </div>
              )}

              <div
                className="flex items-center bg-white/90 backdrop-blur-md p-0.5 rounded-xl border border-slate-200/90 shadow-xs"
                role="group"
                aria-label="Chế độ hiển thị"
              >
                <button
                  type="button"
                  onClick={() => engine.setViewMode('3d')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all ${
                    engine.viewMode === '3d'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Box className="w-3 h-3" /> 3D
                </button>
                <button
                  type="button"
                  onClick={() => engine.setViewMode('2d')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all ${
                    engine.viewMode === '2d'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Layers className="w-3 h-3" /> 2D
                </button>
              </div>
            </div>
          </div>

          {/* Khung Render 3D hoặc 2D */}
          <div className="flex-1 min-h-[420px] lg:min-h-[520px]">
            {engine.viewMode === '3d' ? (
              <PhysicsLab3DCanvas
                systemType={engine.systemType}
                params={engine.params}
                simRef={engine.simRef}
                deltaL0={engine.deltaL0}
                vMax={engine.vMax}
                showVelocityVector={engine.showVelocityVector}
                showForceVector={engine.showForceVector}
                showElasticForce={engine.showElasticForce}
                showEquilibrium={engine.showEquilibrium}
                cameraPreset={engine.cameraPreset}
                onDragStart={engine.startDrag}
                onDragTo={engine.dragTo}
                onDragEnd={engine.endDrag}
              />
            ) : (
              <PhysicsLab2DCanvas
                systemType={engine.systemType}
                params={engine.params}
                simState={engine.simState}
                deltaL0={engine.deltaL0}
                vMax={engine.vMax}
                showVelocityVector={engine.showVelocityVector}
                showForceVector={engine.showForceVector}
                showEquilibrium={engine.showEquilibrium}
                onDragStart={engine.startDrag}
                onDragTo={engine.dragTo}
                onDragEnd={engine.endDrag}
              />
            )}
          </div>

          {/* Floating Playback Dock */}
          <div className="p-3 pt-0 bg-slate-100">
            <FloatingPlaybackDock
              systemType={engine.systemType}
              isRunning={engine.isRunning}
              speedMultiplier={engine.speedMultiplier}
              amplitude={engine.params.A}
              pendulumLength={engine.params.l}
              currentX={engine.simState.x}
              onToggleRun={() => engine.setIsRunning((r) => !r)}
              onStep={engine.stepOnce}
              onReset={engine.handleReset}
              onChangeSpeed={engine.setSpeedMultiplier}
              onSnapToPosition={engine.snapToPosition}
            />
          </div>
        </main>

        <TelemetryPanel
          systemType={engine.systemType}
          params={engine.params}
          simState={engine.simState}
          historyRef={engine.historyRef}
          omega={engine.omega}
          T={engine.T}
          vMax={engine.vMax}
          aMax={engine.aMax}
          totalW={engine.totalW}
          activeGraph={engine.activeGraph}
          onChangeGraph={engine.setActiveGraph}
        />
      </div>
    </div>
  );
};

export default PhysicsLabApp;
