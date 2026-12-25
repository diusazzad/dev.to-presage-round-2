import { describe, expect, it } from 'vitest';
import {
  AUTO_PAUSE_GRACE_MS,
  START_GATE_REQUIRED_MS,
  createSignalGateState,
  isFaceLightingIssue,
  stepSignalGate,
} from '../src/domain/signalGate';

describe('signalGate', () => {
  it('flags missing face and low-light validation codes for 75% fill-light', () => {
    expect(isFaceLightingIssue(1)).toBe(true); // kNoFaceFound
    expect(isFaceLightingIssue(5)).toBe(true); // kTooDark
    expect(isFaceLightingIssue(0)).toBe(false); // kOk
  });

  it('unlocks start gate only after 5 seconds of continuous healthy face + SDK packets', () => {
    let gate = createSignalGateState();
    for (let t = 0; t < 20; t += 1) {
      gate = stepSignalGate(gate, 0, true, 250, false);
    }
    expect(gate.readyProgressMs).toBe(START_GATE_REQUIRED_MS);
    expect(gate.gateUnlocked).toBe(true);
    expect(gate.needsFillLight).toBe(false);
  });

  it('auto-pauses gameplay after grace period when face is lost and resumes when restored', () => {
    let gate = { ...createSignalGateState(), readyProgressMs: START_GATE_REQUIRED_MS, gateUnlocked: true };
    const ticks = Math.ceil((AUTO_PAUSE_GRACE_MS + 100) / 250);
    for (let i = 0; i < ticks; i += 1) {
      gate = stepSignalGate(gate, 1, true, 250, true);
    }
    expect(gate.shouldPause).toBe(true);
    expect(gate.needsFillLight).toBe(true);

    gate = stepSignalGate(gate, 0, true, 100, true);
    expect(gate.shouldPause).toBe(false);
    expect(gate.needsFillLight).toBe(false);
  });
});
