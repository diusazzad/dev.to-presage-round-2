export type AppPhase = 'consent' | 'idle' | 'calibrating' | 'playing' | 'paused' | 'scorecard' | 'error';

export type LaneIndex = 0 | 1 | 2;

export type HitGrade = 'perfect' | 'good' | 'shielded' | 'miss';

export interface BioSnapshot {
  timestampUs: number;
  pulseBpm: number | null;
  pulseConfidence: number;
  breathingRpm: number | null;
  breathingTrace: number | null;
  hrvRmssd: number | null;
  blinking: boolean;
  talking: boolean;
  smiling: boolean;
  rawPacketReceived: boolean;
}

export interface PulseClockState {
  targetBpm: number | null;
  activeBpm: number;
  locked: boolean;
  beatIntervalMs: number;
  speedMultiplier: number;
  beatPhase: number;
  beatCount: number;
}

export interface BioMechanicsState {
  baselineBpm: number | null;
  baselineBreathRpm: number | null;
  calibrationSamples: number;
  calibrated: boolean;
  slowMoActive: boolean;
  slowMoRemainingMs: number;
  slowMoCooldownMs: number;
  shieldFlashMs: number;
  shieldCooldownMs: number;
  feverActive: boolean;
  feverRemainingMs: number;
  lastBlinkDetected: boolean;
  slowMoActivations: number;
  shieldTriggers: number;
  feverActivations: number;
}

export interface Note {
  id: number;
  lane: LaneIndex;
  targetBeat: number;
  resolved: boolean;
  grade: HitGrade | null;
}

export interface JudgmentEvent {
  grade: HitGrade;
  lane: LaneIndex | null;
  label: string;
  atMs: number;
}

export interface RunSummary {
  score: number;
  maxCombo: number;
  perfectCount: number;
  goodCount: number;
  shieldedCount: number;
  missCount: number;
  accuracyPct: number;
  rank: 'S' | 'A' | 'B' | 'C';
  durationSec: number;
  minBpm: number | null;
  maxBpm: number | null;
  avgBpm: number | null;
  latestHrvRmssd: number | null;
  slowMoActivations: number;
  shieldTriggers: number;
  feverActivations: number;
}

export interface GameState {
  elapsedMs: number;
  durationMs: number;
  score: number;
  combo: number;
  maxCombo: number;
  multiplier: number;
  perfectCount: number;
  goodCount: number;
  shieldedCount: number;
  missCount: number;
  nextNoteId: number;
  lastScheduledBeat: number;
  notes: Note[];
  lastJudgment: JudgmentEvent | null;
  bpmSamples: number[];
  latestHrvRmssd: number | null;
  finished: boolean;
}
