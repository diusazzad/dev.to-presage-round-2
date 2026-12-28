import { describe, expect, it } from 'vitest';
import { computeCalmMetrics } from '../src/domain/calmScore';
import { createPulseClock } from '../src/domain/pulseClock';
import { createEmptySnapshot } from '../src/domain/signalNormalizer';

describe('computeCalmMetrics', () => {
  it('returns warming up when no pulse or breathing is locked', () => {
    const res = computeCalmMetrics(createEmptySnapshot(), createPulseClock(), {
      status: 'warming',
      confidencePct: 0,
      bonusMultiplier: 1,
      hint: 'Hold still',
    });
    expect(res.calmScore).toBeNull();
    expect(res.calmLabel).toBe('Warming up');
    expect(res.breathLabel).toBe('Warming up');
  });

  it('scores deeply calm with teal heart when pulse is low, breath is slow, and still', () => {
    const snap = { ...createEmptySnapshot(1000), pulseBpm: 68, breathingRpm: 8, smiling: true };
    const res = computeCalmMetrics(snap, createPulseClock(), {
      status: 'still',
      confidencePct: 88,
      bonusMultiplier: 1.5,
      hint: 'Locked',
    });
    expect(res.calmScore).toBeGreaterThanOrEqual(80);
    expect(res.calmLabel).toBe('Deeply calm');
    expect(res.heartColor).toBe('#2dd4bf');
    expect(res.breathLabel).toBe('Slow & steady');
  });

  it('scores elevated with coral heart when pulse is high', () => {
    const snap = { ...createEmptySnapshot(1000), pulseBpm: 112, breathingRpm: 20 };
    const res = computeCalmMetrics(snap, createPulseClock(), {
      status: 'moving',
      confidencePct: 55,
      bonusMultiplier: 1.25,
      hint: 'Hold still',
    });
    expect(res.calmScore).toBeLessThan(60);
    expect(res.calmLabel).toBe('Elevated');
    expect(res.heartColor).toBe('#f45b69');
    expect(res.breathLabel).toBe('Active');
  });
});
