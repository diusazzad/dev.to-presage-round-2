export const START_GATE_REQUIRED_MS = 5_000;
export const AUTO_PAUSE_GRACE_MS = 1_200;

export interface SignalGateState {
  readyProgressMs: number;
  gateUnlocked: boolean;
  lostFaceMs: number;
  needsFillLight: boolean;
  shouldPause: boolean;
}

export function createSignalGateState(): SignalGateState {
  return {
    readyProgressMs: 0,
    gateUnlocked: false,
    lostFaceMs: 0,
    needsFillLight: false,
    shouldPause: false,
  };
}

/**
 * SmartSpectra ValidationCode values that indicate missing/poorly lit face:
 * 0 = kOk, 1 = kNoFaceFound, 3 = kFaceNotCentered, 5 = kTooDark,
 * 13 = kFaceTooClose, 14 = kFaceTooFar, 15 = kFaceTooHigh, 16 = kFaceTooLow, 17 = kFaceNotForward.
 */
export function isFaceLightingIssue(code: number | null): boolean {
  if (code === null) return false;
  return code === 1 || code === 3 || code === 5 || code === 13 || code === 14 || code === 15 || code === 16 || code === 17;
}

export function isFaceHealthy(code: number | null, hasPackets: boolean): boolean {
  return hasPackets && code === 0;
}

/**
 * Advances the 5-second live SDK start gate and gameplay auto-pause state machine.
 */
export function stepSignalGate(
  state: SignalGateState,
  validationCode: number | null,
  hasPackets: boolean,
  dtMs: number,
  inGameplay: boolean,
): SignalGateState {
  const safeDt = Math.max(0, Math.min(250, dtMs));
  const healthy = isFaceHealthy(validationCode, hasPackets);
  const lightingIssue = isFaceLightingIssue(validationCode);

  if (!inGameplay) {
    const nextProgress = healthy
      ? Math.min(START_GATE_REQUIRED_MS, state.readyProgressMs + safeDt)
      : Math.max(0, state.readyProgressMs - safeDt * 0.5);
    return {
      readyProgressMs: nextProgress,
      gateUnlocked: nextProgress >= START_GATE_REQUIRED_MS,
      lostFaceMs: healthy ? 0 : state.lostFaceMs + safeDt,
      needsFillLight: lightingIssue || (!healthy && state.lostFaceMs >= AUTO_PAUSE_GRACE_MS),
      shouldPause: false,
    };
  }

  if (healthy) {
    return {
      readyProgressMs: START_GATE_REQUIRED_MS,
      gateUnlocked: true,
      lostFaceMs: 0,
      needsFillLight: false,
      shouldPause: false,
    };
  }

  const nextLostMs = state.lostFaceMs + safeDt;
  const shouldPause = nextLostMs >= AUTO_PAUSE_GRACE_MS;
  return {
    readyProgressMs: START_GATE_REQUIRED_MS,
    gateUnlocked: true,
    lostFaceMs: nextLostMs,
    needsFillLight: lightingIssue || shouldPause,
    shouldPause,
  };
}
