import type { PulseClockState } from '../shared/types';

export const CLOCK_MIN_BPM = 55;
export const CLOCK_MAX_BPM = 130;
export const DEFAULT_HOLD_BPM = 72;
const EMA_ALPHA = 0.18;
const MAX_BPM_SLEW_PER_SEC = 10;

export function clampBpm(bpm: number): number {
  return Math.max(CLOCK_MIN_BPM, Math.min(CLOCK_MAX_BPM, bpm));
}

export function bpmToIntervalMs(bpm: number): number {
  return 60_000 / clampBpm(bpm);
}

export function bpmToSpeedMultiplier(bpm: number): number {
  const clamped = clampBpm(bpm);
  const ratio = (clamped - 65) / 55;
  return Number(Math.max(0.85, Math.min(1.65, 0.95 + ratio * 0.7)).toFixed(2));
}

export function createPulseClock(): PulseClockState {
  return {
    targetBpm: null,
    activeBpm: DEFAULT_HOLD_BPM,
    locked: false,
    beatIntervalMs: bpmToIntervalMs(DEFAULT_HOLD_BPM),
    speedMultiplier: 1.0,
    beatPhase: 0,
    beatCount: 0,
  };
}

/**
 * Advances the beat clock locked to real heart rate packets.
 * Applies EMA smoothing and slew-rate clamping so audio never glitches.
 * Returns how many new beat boundaries were crossed during this tick.
 */
export function stepPulseClock(
  clock: PulseClockState,
  livePulseBpm: number | null,
  dtMs: number,
  timeScale = 1,
): { clock: PulseClockState; crossedBeats: number[] } {
  const safeDt = Math.max(0, Math.min(250, dtMs));
  const locked = livePulseBpm !== null;
  const targetBpm = locked ? clampBpm(livePulseBpm) : clock.targetBpm;

  let activeBpm = clock.activeBpm;
  if (targetBpm !== null) {
    const blended = activeBpm + (targetBpm - activeBpm) * EMA_ALPHA;
    const maxDelta = (MAX_BPM_SLEW_PER_SEC * safeDt) / 1000;
    const delta = Math.max(-maxDelta, Math.min(maxDelta, blended - activeBpm));
    activeBpm = clampBpm(activeBpm + delta);
  }

  const effectiveBpm = activeBpm * Math.max(0.45, Math.min(1.2, timeScale));
  const beatIntervalMs = 60_000 / effectiveBpm;
  const prevTotal = clock.beatCount + clock.beatPhase;
  const nextTotal = prevTotal + safeDt / beatIntervalMs;
  const nextBeatCount = Math.floor(nextTotal);
  const crossedBeats: number[] = [];
  for (let b = clock.beatCount + 1; b <= nextBeatCount; b += 1) {
    crossedBeats.push(b);
  }

  return {
    clock: {
      targetBpm,
      activeBpm,
      locked,
      beatIntervalMs,
      speedMultiplier: bpmToSpeedMultiplier(activeBpm),
      beatPhase: nextTotal - nextBeatCount,
      beatCount: nextBeatCount,
    },
    crossedBeats,
  };
}
