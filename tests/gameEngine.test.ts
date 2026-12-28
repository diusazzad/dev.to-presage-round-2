import { describe, expect, it } from 'vitest';
import { createBioMechanicsState } from '../src/domain/bioMechanics';
import {
  buildRunSummary,
  createAlignedGameState,
  createGameState,
  handleLaneInput,
  handleShieldParry,
  stepGame,
} from '../src/domain/gameEngine';
import { createPulseClock } from '../src/domain/pulseClock';

describe('gameEngine', () => {
  it('scores perfect hit on matching lane within tight timing window', () => {
    const bio = createBioMechanicsState();
    const clock = { ...createPulseClock(), beatCount: 0, beatPhase: 0.02, locked: true };
    const seeded = {
      ...createGameState(),
      notes: [{ id: 1, lane: 0 as const, targetBeat: 0, resolved: false, grade: null }],
    };

    const next = handleLaneInput(seeded, 0, clock, bio);
    expect(next.perfectCount).toBe(1);
    expect(next.combo).toBe(1);
    expect(next.score).toBeGreaterThan(0);
  });

  it('counts every simultaneous missed note in one tick and resets combo', () => {
    const bio = createBioMechanicsState();
    const clock = { ...createPulseClock(), beatCount: 4, beatPhase: 0, locked: true };
    const seeded = {
      ...createGameState(),
      combo: 5,
      lastScheduledBeat: 12,
      notes: [
        { id: 1, lane: 0 as const, targetBeat: 1, resolved: false, grade: null },
        { id: 2, lane: 1 as const, targetBeat: 2, resolved: false, grade: null },
      ],
    };

    const next = stepGame(seeded, clock, bio, 16, null);
    expect(next.missCount).toBe(2);
    expect(next.combo).toBe(0);
  });

  it('aligns fresh runs ahead of current beat clock to prevent calibration false misses', () => {
    const bio = createBioMechanicsState();
    const clock = { ...createPulseClock(), beatCount: 9, beatPhase: 0.5, locked: true };
    const aligned = createAlignedGameState(clock);
    expect(aligned.lastScheduledBeat).toBeGreaterThanOrEqual(16);

    const stepped = stepGame(aligned, clock, bio, 16, null, true);
    expect(stepped.missCount).toBe(0);
    expect(stepped.bpmSamples).toEqual([72]);
  });

  it('shields nearby notes on blink parry and produces accurate rank summary', () => {
    const bio = createBioMechanicsState();
    const clock = { ...createPulseClock(), beatCount: 0, beatPhase: 0.1, locked: true };
    const seeded = {
      ...createGameState(),
      bpmSamples: [72, 78, 84],
      notes: [{ id: 1, lane: 2 as const, targetBeat: 0.3, resolved: false, grade: null }],
    };

    const parried = handleShieldParry(seeded, clock, bio);
    expect(parried.shieldedCount).toBe(1);

    const summary = buildRunSummary(parried, bio);
    expect(summary.rank).toBe('S');
    expect(summary.minBpm).toBe(72);
    expect(summary.maxBpm).toBe(84);
    expect(summary.avgBpm).toBe(78);
  });
});
