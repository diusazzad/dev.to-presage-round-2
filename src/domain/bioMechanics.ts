import type { BioMechanicsState, BioSnapshot } from '../shared/types';

export const CALIBRATION_TARGET_SAMPLES = 3;
export const SLOW_MO_DURATION_MS = 6_500;
export const SLOW_MO_COOLDOWN_MS = 9_000;
export const SLOW_MO_TIME_SCALE = 0.6;
export const SHIELD_COOLDOWN_MS = 1_800;
export const SHIELD_FLASH_MS = 450;
export const FEVER_DURATION_MS = 5_000;

export function createBioMechanicsState(): BioMechanicsState {
  return {
    baselineBpm: null,
    baselineBreathRpm: null,
    calibrationSamples: 0,
    calibrated: false,
    slowMoActive: false,
    slowMoRemainingMs: 0,
    slowMoCooldownMs: 0,
    shieldFlashMs: 0,
    shieldCooldownMs: 0,
    feverActive: false,
    feverRemainingMs: 0,
    lastBlinkDetected: false,
    slowMoActivations: 0,
    shieldTriggers: 0,
    feverActivations: 0,
  };
}

function updateBaseline(state: BioMechanicsState, snap: BioSnapshot): Partial<BioMechanicsState> {
  if (state.calibrated || snap.pulseBpm === null) return {};
  const count = state.calibrationSamples + 1;
  const prevBpm = state.baselineBpm ?? snap.pulseBpm;
  const nextBpm = (prevBpm * state.calibrationSamples + snap.pulseBpm) / count;
  const nextBreath =
    snap.breathingRpm === null
      ? state.baselineBreathRpm
      : state.baselineBreathRpm === null
        ? snap.breathingRpm
        : (state.baselineBreathRpm * state.calibrationSamples + snap.breathingRpm) / count;

  return {
    baselineBpm: Number(nextBpm.toFixed(1)),
    baselineBreathRpm: nextBreath !== null ? Number(nextBreath.toFixed(1)) : null,
    calibrationSamples: count,
    calibrated: count >= CALIBRATION_TARGET_SAMPLES,
  };
}

function isCalmBreath(state: BioMechanicsState, rpm: number | null): boolean {
  if (rpm === null) return false;
  if (rpm <= 10.5) return true;
  return state.baselineBreathRpm !== null && rpm <= state.baselineBreathRpm - 2.0;
}

export function stepBioMechanics(
  state: BioMechanicsState,
  snap: BioSnapshot,
  dtMs: number,
  manualShieldPressed = false,
): { state: BioMechanicsState; shieldFired: boolean; slowMoJustStarted: boolean; feverJustStarted: boolean } {
  const safeDt = Math.max(0, Math.min(250, dtMs));
  const next: BioMechanicsState = {
    ...state,
    ...updateBaseline(state, snap),
    slowMoRemainingMs: Math.max(0, state.slowMoRemainingMs - safeDt),
    slowMoCooldownMs: Math.max(0, state.slowMoCooldownMs - safeDt),
    shieldFlashMs: Math.max(0, state.shieldFlashMs - safeDt),
    shieldCooldownMs: Math.max(0, state.shieldCooldownMs - safeDt),
    feverRemainingMs: Math.max(0, state.feverRemainingMs - safeDt),
    lastBlinkDetected: snap.blinking,
  };

  let slowMoJustStarted = false;
  next.slowMoActive = next.slowMoRemainingMs > 0;
  if (!next.slowMoActive && next.slowMoCooldownMs === 0 && isCalmBreath(next, snap.breathingRpm)) {
    next.slowMoActive = true;
    next.slowMoRemainingMs = SLOW_MO_DURATION_MS;
    next.slowMoCooldownMs = SLOW_MO_DURATION_MS + SLOW_MO_COOLDOWN_MS;
    next.slowMoActivations += 1;
    slowMoJustStarted = true;
  }

  let feverJustStarted = false;
  next.feverActive = next.feverRemainingMs > 0;
  if (snap.smiling && !next.feverActive) {
    next.feverActive = true;
    next.feverRemainingMs = FEVER_DURATION_MS;
    next.feverActivations += 1;
    feverJustStarted = true;
  }

  const blinkEdge = snap.blinking && !state.lastBlinkDetected;
  const shieldFired = (blinkEdge || manualShieldPressed) && next.shieldCooldownMs === 0;
  if (shieldFired) {
    next.shieldFlashMs = SHIELD_FLASH_MS;
    next.shieldCooldownMs = SHIELD_COOLDOWN_MS;
    next.shieldTriggers += 1;
  }

  return { state: next, shieldFired, slowMoJustStarted, feverJustStarted };
}

export function currentTimeScale(state: BioMechanicsState): number {
  return state.slowMoActive ? SLOW_MO_TIME_SCALE : 1.0;
}
