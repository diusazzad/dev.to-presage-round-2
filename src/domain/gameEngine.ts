import { generateBarNotes, VISIBLE_BEATS_AHEAD } from './chartGenerator';
import type {
  BioMechanicsState,
  GameState,
  HitGrade,
  LaneIndex,
  PulseClockState,
  RunSummary,
} from '../shared/types';

export const DEFAULT_RUN_DURATION_MS = 75_000;
export const PERFECT_WINDOW_BEATS = 0.14;
export const GOOD_WINDOW_BEATS = 0.28;
export const MISS_WINDOW_BEATS = 0.34;
export const SHIELD_WINDOW_BEATS = 0.42;

const GRADE_POINTS: Record<HitGrade, number> = {
  perfect: 300,
  good: 160,
  shielded: 220,
  miss: 0,
};

const GRADE_LABELS: Record<HitGrade, string> = {
  perfect: 'Perfect',
  good: 'Good',
  shielded: 'Shielded',
  miss: 'Miss',
};

export function createGameState(durationMs = DEFAULT_RUN_DURATION_MS): GameState {
  return {
    elapsedMs: 0,
    durationMs,
    score: 0,
    combo: 0,
    maxCombo: 0,
    multiplier: 1,
    perfectCount: 0,
    goodCount: 0,
    shieldedCount: 0,
    missCount: 0,
    nextNoteId: 1,
    lastScheduledBeat: 0,
    notes: [],
    lastJudgment: null,
    bpmSamples: [],
    latestHrvRmssd: null,
    finished: false,
  };
}

/**
 * Aligns a fresh run cleanly ahead of the current beat clock so notes
 * never spawn in the past after calibration or replay.
 */
export function createAlignedGameState(clock: PulseClockState, durationMs = DEFAULT_RUN_DURATION_MS): GameState {
  const currentBeat = clock.beatCount + clock.beatPhase;
  const leadInBeat = Math.ceil(currentBeat / 4) * 4 + 4;
  return { ...createGameState(durationMs), lastScheduledBeat: leadInBeat };
}

function computeMultiplier(combo: number, speedMultiplier: number, feverActive: boolean): number {
  const comboTier = combo >= 20 ? 2 : combo >= 8 ? 1.5 : 1;
  const feverBonus = feverActive ? 1 : 0;
  return Number((comboTier * Math.min(1.5, Math.max(1, speedMultiplier)) + feverBonus).toFixed(2));
}

function applyHit(
  state: GameState,
  grade: HitGrade,
  lane: LaneIndex | null,
  clock: PulseClockState,
  bio: BioMechanicsState,
): GameState {
  const nextCombo = grade === 'miss' ? 0 : state.combo + 1;
  const multiplier = computeMultiplier(nextCombo, clock.speedMultiplier, bio.feverActive);

  return {
    ...state,
    score: state.score + Math.round(GRADE_POINTS[grade] * multiplier),
    combo: nextCombo,
    maxCombo: Math.max(state.maxCombo, nextCombo),
    multiplier,
    perfectCount: state.perfectCount + (grade === 'perfect' ? 1 : 0),
    goodCount: state.goodCount + (grade === 'good' ? 1 : 0),
    shieldedCount: state.shieldedCount + (grade === 'shielded' ? 1 : 0),
    missCount: state.missCount + (grade === 'miss' ? 1 : 0),
    lastJudgment: { grade, lane, label: GRADE_LABELS[grade], atMs: state.elapsedMs },
  };
}

export function stepGame(
  state: GameState,
  clock: PulseClockState,
  bio: BioMechanicsState,
  dtMs: number,
  hrvRmssd: number | null,
  recordBpmSample = false,
): GameState {
  if (state.finished) return state;
  const currentBeat = clock.beatCount + clock.beatPhase;
  let next: GameState = {
    ...state,
    elapsedMs: Math.min(state.durationMs, state.elapsedMs + Math.max(0, dtMs)),
    latestHrvRmssd: hrvRmssd ?? state.latestHrvRmssd,
    bpmSamples:
      recordBpmSample && clock.locked
        ? [...state.bpmSamples, Math.round(clock.activeBpm)]
        : state.bpmSamples,
  };

  while (next.lastScheduledBeat < currentBeat + VISIBLE_BEATS_AHEAD + 4) {
    const barIndex = Math.floor(next.lastScheduledBeat / 4);
    const bar = generateBarNotes(barIndex, clock.speedMultiplier, next.nextNoteId);
    next = {
      ...next,
      nextNoteId: bar.nextId,
      lastScheduledBeat: (barIndex + 1) * 4,
      notes: [...next.notes, ...bar.notes],
    };
  }

  let missedCountInTick = 0;
  const updatedNotes = next.notes.map((note) => {
    if (!note.resolved && currentBeat - note.targetBeat > MISS_WINDOW_BEATS) {
      missedCountInTick += 1;
      return { ...note, resolved: true, grade: 'miss' as const };
    }
    return note;
  });

  next = {
    ...next,
    notes: updatedNotes.filter((n) => currentBeat - n.targetBeat < 3.5),
    multiplier: computeMultiplier(next.combo, clock.speedMultiplier, bio.feverActive),
  };

  for (let i = 0; i < missedCountInTick; i += 1) {
    next = applyHit(next, 'miss', null, clock, bio);
  }
  if (next.elapsedMs >= next.durationMs) {
    next = { ...next, finished: true };
  }
  return next;
}

export function handleLaneInput(
  state: GameState,
  lane: LaneIndex,
  clock: PulseClockState,
  bio: BioMechanicsState,
): GameState {
  const currentBeat = clock.beatCount + clock.beatPhase;
  let bestIdx = -1;
  let bestDist = Infinity;

  for (let i = 0; i < state.notes.length; i += 1) {
    const note = state.notes[i];
    if (note.resolved || note.lane !== lane) continue;
    const dist = Math.abs(note.targetBeat - currentBeat);
    if (dist <= GOOD_WINDOW_BEATS && dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }

  if (bestIdx === -1) return state;
  const grade: HitGrade = bestDist <= PERFECT_WINDOW_BEATS ? 'perfect' : 'good';
  const notes = state.notes.map((n, i) => (i === bestIdx ? { ...n, resolved: true, grade } : n));
  return applyHit({ ...state, notes }, grade, lane, clock, bio);
}

export function handleShieldParry(
  state: GameState,
  clock: PulseClockState,
  bio: BioMechanicsState,
): GameState {
  const currentBeat = clock.beatCount + clock.beatPhase;
  let next = state;
  const notes = [...state.notes];
  for (let i = 0; i < notes.length; i += 1) {
    const note = notes[i];
    if (!note.resolved && Math.abs(note.targetBeat - currentBeat) <= SHIELD_WINDOW_BEATS) {
      notes[i] = { ...note, resolved: true, grade: 'shielded' };
      next = applyHit(next, 'shielded', note.lane, clock, bio);
    }
  }
  return { ...next, notes };
}

export function buildRunSummary(state: GameState, bio: BioMechanicsState): RunSummary {
  const total = state.perfectCount + state.goodCount + state.shieldedCount + state.missCount;
  const weighted = state.perfectCount + state.shieldedCount + state.goodCount * 0.7;
  const accuracyPct = total > 0 ? Math.round((weighted / total) * 100) : 0;
  const rank: RunSummary['rank'] =
    accuracyPct >= 92 ? 'S' : accuracyPct >= 80 ? 'A' : accuracyPct >= 65 ? 'B' : 'C';

  const samples = state.bpmSamples;
  const minBpm = samples.length > 0 ? Math.min(...samples) : null;
  const maxBpm = samples.length > 0 ? Math.max(...samples) : null;
  const avgBpm =
    samples.length > 0 ? Math.round(samples.reduce((sum, n) => sum + n, 0) / samples.length) : null;

  return {
    score: state.score,
    maxCombo: state.maxCombo,
    perfectCount: state.perfectCount,
    goodCount: state.goodCount,
    shieldedCount: state.shieldedCount,
    missCount: state.missCount,
    accuracyPct,
    rank,
    durationSec: Math.round(state.elapsedMs / 1000),
    minBpm,
    maxBpm,
    avgBpm,
    latestHrvRmssd: state.latestHrvRmssd,
    slowMoActivations: bio.slowMoActivations,
    shieldTriggers: bio.shieldTriggers,
    feverActivations: bio.feverActivations,
  };
}
