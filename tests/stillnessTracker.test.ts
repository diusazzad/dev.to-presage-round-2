import { describe, expect, it } from 'vitest';
import {
  computeRobustBpm,
  evaluateStillness,
  isSmileFeverWindowOpen,
  pushBpmSample,
} from '../src/domain/stillnessTracker';

describe('stillnessTracker', () => {
  it('pushBpmSample ignores null and keeps bounded window size', () => {
    let win: number[] = [];
    win = pushBpmSample(win, null, 3);
    expect(win).toEqual([]);
    win = pushBpmSample(win, 70, 3);
    win = pushBpmSample(win, 72, 3);
    win = pushBpmSample(win, 74, 3);
    win = pushBpmSample(win, 76, 3);
    expect(win).toEqual([72, 74, 76]);
  });

  it('computeRobustBpm rejects single motion spike outliers', () => {
    expect(computeRobustBpm([])).toBeNull();
    expect(computeRobustBpm([70, 72, 71, 145, 73, 40, 72])).toBe(72);
  });

  it('evaluateStillness rewards steady high-confidence capture and flags talking', () => {
    const talking = evaluateStillness(74, 90, true);
    expect(talking.status).toBe('talking');
    expect(talking.bonusMultiplier).toBe(1.0);

    const warming = evaluateStillness(null, 20, false);
    expect(warming.status).toBe('warming');

    const still = evaluateStillness(74, 82, false);
    expect(still.status).toBe('still');
    expect(still.bonusMultiplier).toBe(1.5);
  });

  it('isSmileFeverWindowOpen opens a 2.5s window every 15s', () => {
    expect(isSmileFeverWindowOpen(5_000)).toBe(false);
    expect(isSmileFeverWindowOpen(15_200)).toBe(true);
    expect(isSmileFeverWindowOpen(18_000)).toBe(false);
  });
});
