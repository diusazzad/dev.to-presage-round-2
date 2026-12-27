export type StillnessStatus = 'warming' | 'still' | 'moving' | 'talking';

export interface StillnessState {
  status: StillnessStatus;
  confidencePct: number;
  bonusMultiplier: number;
  hint: string;
}

export const DEFAULT_BPM_WINDOW_SIZE = 7;
export const SMILE_WINDOW_PERIOD_MS = 15_000;
export const SMILE_WINDOW_DURATION_MS = 2_500;

/**
 * Adds a valid BPM reading to a bounded sliding window (immutable).
 */
export function pushBpmSample(
  window: readonly number[],
  bpm: number | null,
  maxSize = DEFAULT_BPM_WINDOW_SIZE,
): number[] {
  if (bpm === null || !Number.isFinite(bpm)) return [...window];
  const next = [...window, bpm];
  return next.length > maxSize ? next.slice(next.length - maxSize) : next;
}

/**
 * Computes a robust trimmed mean / median BPM to reject motion-induced spikes.
 * Drops the single lowest and highest readings when >= 5 samples are available.
 */
export function computeRobustBpm(samples: readonly number[]): number | null {
  if (samples.length === 0) return null;
  const sorted = [...samples].sort((a, b) => a - b);
  if (sorted.length < 3) {
    return Number((sorted.reduce((sum, v) => sum + v, 0) / sorted.length).toFixed(1));
  }
  const core = sorted.length >= 5 ? sorted.slice(1, -1) : sorted;
  const mid = Math.floor(core.length / 2);
  const median = core.length % 2 === 1 ? core[mid] : (core[mid - 1] + core[mid]) / 2;
  return Number(median.toFixed(1));
}

/**
 * Evaluates player stillness from live SmartSpectra confidence and talking flags.
 * Rewards steady neutral posture with a gentle score multiplier.
 */
export function evaluateStillness(
  pulseBpm: number | null,
  pulseConfidencePct: number,
  talking: boolean,
): StillnessState {
  const confidencePct = Math.max(0, Math.min(100, Math.round(pulseConfidencePct)));
  if (talking) {
    return {
      status: 'talking',
      confidencePct,
      bonusMultiplier: 1.0,
      hint: 'Relax jaw and stay quiet for accurate pulse.',
    };
  }
  if (pulseBpm === null || confidencePct < 40) {
    return {
      status: 'warming',
      confidencePct,
      bonusMultiplier: 1.0,
      hint: 'Center face in the oval and hold still.',
    };
  }
  if (confidencePct >= 75) {
    return {
      status: 'still',
      confidencePct,
      bonusMultiplier: 1.5,
      hint: 'Locked steady — 1.5x stillness bonus.',
    };
  }
  return {
    status: 'moving',
    confidencePct,
    bonusMultiplier: 1.25,
    hint: 'Good lock — minimize head movement for 1.5x.',
  };
}

/**
 * Opens a short smile Fever window every 15s so the player keeps a neutral face
 * during pulse capture and only smiles briefly when prompted.
 */
export function isSmileFeverWindowOpen(elapsedMs: number): boolean {
  if (elapsedMs < SMILE_WINDOW_PERIOD_MS) return false;
  const phase = elapsedMs % SMILE_WINDOW_PERIOD_MS;
  return phase < SMILE_WINDOW_DURATION_MS;
}
