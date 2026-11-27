import { describe, expect, it } from 'vitest';
import {
  computeInstantaneousState,
  computeOmega,
  computeStaticExtension,
  DEFAULT_PARAMS,
  stepOscillation,
} from '../engine/oscillationMath';

describe('PhysicsLab oscillationMath', () => {
  it('computes omega and static extension accurately for springs and pendulum', () => {
    expect(computeOmega('spring-horizontal', { ...DEFAULT_PARAMS, m: 0.25, k: 25 })).toBeCloseTo(10, 5);
    expect(computeOmega('simple-pendulum', { ...DEFAULT_PARAMS, l: 1.0, g: 9.8 })).toBeCloseTo(
      Math.sqrt(9.8),
      5
    );
    expect(computeStaticExtension('spring-vertical', { ...DEFAULT_PARAMS, m: 0.5, k: 25, g: 10 })).toBeCloseTo(
      0.2,
      5
    );
    expect(computeStaticExtension('spring-horizontal', DEFAULT_PARAMS)).toBe(0);
  });

  it('conserves mechanical energy without friction and decays with friction', () => {
    let state = computeInstantaneousState('spring-horizontal', DEFAULT_PARAMS, DEFAULT_PARAMS.A, 0, 0);
    const initialW = state.W;

    for (let i = 0; i < 120; i++) {
      state = stepOscillation('spring-horizontal', DEFAULT_PARAMS, state, 0.01);
    }
    expect(state.W).toBeCloseTo(initialW, 3);

    const dampedParams = { ...DEFAULT_PARAMS, hasFriction: true };
    let dampedState = computeInstantaneousState('spring-horizontal', dampedParams, dampedParams.A, 0, 0);
    for (let i = 0; i < 120; i++) {
      dampedState = stepOscillation('spring-horizontal', dampedParams, dampedState, 0.01);
    }
    expect(dampedState.W).toBeLessThan(initialW * 0.9);

    // Chạy đủ lâu để dao động tắt dần dừng hẳn về 0
    for (let i = 0; i < 3500; i++) {
      dampedState = stepOscillation('spring-horizontal', dampedParams, dampedState, 0.02);
    }
    expect(dampedState.x).toBe(0);
    expect(dampedState.v).toBe(0);
    expect(dampedState.Wd).toBe(0);
    expect(dampedState.Wt).toBe(0);
    expect(dampedState.W).toBe(0);
  });
});
