import React, { useState } from "react";
import { usePhysicsEngine, SystemType, GraphMode, PhysicsParams } from "./usePhysicsEngine";
import { ControlPanel } from "./ControlPanel";
import { CanvasView } from "./CanvasView";
import { GraphPanel } from "./GraphPanel";

/**
 * Root component of the Physics Lab page.  It composes three columns:
 *   - ControlPanel (left)
 *   - CanvasView   (center)
 *   - GraphPanel   (right)
 * All state lives in `usePhysicsEngine` and is passed down via props.
 */
export const PhysicsLabRoot: React.FC = () => {
  // default parameters – easy for learning
  const defaultParams: PhysicsParams = {
    m: 0.25,
    k: 25,
    l: 1,
    A: 0.08,
    phi: 0,
    friction: false,
    g: 9.8,
  };

  const engine = usePhysicsEngine(defaultParams, "spring-horizontal");

  return (
    <div className="flex h-screen overflow-hidden bg-gray-100">
      <ControlPanel
        system={engine.system}
        setSystem={engine.setSystem}
        params={engine.params}
        setParams={engine.setParams}
        isRunning={engine.isRunning}
        start={engine.start}
        pause={engine.pause}
        reset={engine.reset}
        showVelocity={engine.showVelocity}
        setShowVelocity={engine.setShowVelocity}
        showForce={engine.showForce}
        setShowForce={engine.setShowForce}
        speedMultiplier={engine.speedMultiplier}
        setSpeedMultiplier={engine.setSpeedMultiplier}
        graphMode={engine.graphMode ?? "combined"}
        setGraphMode={(mode) => (engine.graphMode = mode)}
      />
      <CanvasView
        engine={engine}
        onDragStart={engine.onDragStart}
        onDragMove={engine.onDragMove}
        onDragEnd={engine.onDragEnd}
      />
      <GraphPanel sim={engine.sim} graphMode={engine.graphMode ?? "combined"} />
    </div>
  );
};
