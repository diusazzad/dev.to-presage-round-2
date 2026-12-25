import { describe, expect, it } from 'vitest';
import { clampBpm, createPulseClock, stepPulseClock } from '../src/domain/pulseClock';

describe('pulseClock', () => {
  it('clamps out-of-band bpm values safely', () => {
    expect(clampBpm(25)).toBe(55);
    expect(clampBpm(199)).toBe(130);
  });

  it('smoothly slews activeBpm toward live pulse and emits crossed beats', () => {
    let clock = createPulseClock();
    const res1 = stepPulseClock(clock, 100, 100);
    expect(res1.clock.locked).toBe(true);
    expect(res1.clock.activeBpm).toBeGreaterThan(72);
    expect(res1.clock.activeBpm).toBeLessThan(74); // slew-rate limited

    clock = res1.clock;
    let totalBeats = 0;
    for (let i = 0; i < 10; i += 1) {
      const tick = stepPulseClock(clock, 100, 100);
      clock = tick.clock;
      totalBeats += tick.crossedBeats.length;
    }
    expect(totalBeats).toBeGreaterThanOrEqual(1);
  });

  it('slows beat progression when timeScale < 1 (Slow-Mo)', () => {
    const base = createPulseClock();
    const normal = stepPulseClock(base, 80, 200, 1.0);
    const slowMo = stepPulseClock(base, 80, 200, 0.6);
    expect(slowMo.clock.beatPhase).toBeLessThan(normal.clock.beatPhase);
  });
});
