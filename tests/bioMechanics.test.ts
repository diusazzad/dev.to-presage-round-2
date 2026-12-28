import { describe, expect, it } from 'vitest';
import { createBioMechanicsState, stepBioMechanics } from '../src/domain/bioMechanics';
import { createEmptySnapshot } from '../src/domain/signalNormalizer';

describe('bioMechanics', () => {
  it('calibrates baseline from real stable pulse samples and triggers slow-mo on calm breath', () => {
    let state = createBioMechanicsState();
    for (let i = 0; i < 3; i += 1) {
      const snap = { ...createEmptySnapshot(i * 100), pulseBpm: 78, breathingRpm: 15, rawPacketReceived: true };
      state = stepBioMechanics(state, snap, 100).state;
    }
    expect(state.calibrated).toBe(true);
    expect(state.baselineBpm).toBe(78);

    const calmSnap = { ...createEmptySnapshot(400), pulseBpm: 76, breathingRpm: 10, rawPacketReceived: true };
    const result = stepBioMechanics(state, calmSnap, 100);
    expect(result.slowMoJustStarted).toBe(true);
    expect(result.state.slowMoActive).toBe(true);
    expect(result.state.slowMoActivations).toBe(1);
  });

  it('fires blink shield only on rising edge and respects cooldown', () => {
    const init = createBioMechanicsState();
    const blinkOn = { ...createEmptySnapshot(100), blinking: true, rawPacketReceived: true };
    const r1 = stepBioMechanics(init, blinkOn, 100);
    expect(r1.shieldFired).toBe(true);

    const held = stepBioMechanics(r1.state, blinkOn, 100);
    expect(held.shieldFired).toBe(false);
  });

  it('activates fever mode when smiling', () => {
    const init = createBioMechanicsState();
    const smileSnap = { ...createEmptySnapshot(100), smiling: true, rawPacketReceived: true };
    const res = stepBioMechanics(init, smileSnap, 100);
    expect(res.feverJustStarted).toBe(true);
    expect(res.state.feverActive).toBe(true);
  });
});
