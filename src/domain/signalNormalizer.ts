import type { BioSnapshot } from '../shared/types';

export const MIN_VALID_PULSE_BPM = 40;
export const MAX_VALID_PULSE_BPM = 190;
export const MIN_VALID_BREATH_RPM = 4;
export const MAX_VALID_BREATH_RPM = 45;
export const MIN_PULSE_CONFIDENCE_PCT = 40;
export const MIN_BREATH_CONFIDENCE_PCT = 45;
export const MIN_HRV_CONFIDENCE_PCT = 50;
export const HAPPY_EXPRESSION_TYPE = 5;
export const MIN_SMILE_CONFIDENCE_PCT = 50;
export const SIGNAL_TTL_US = 3_500_000;

interface RawRateSample {
  value?: number | null;
  confidence?: number | null;
  stable?: boolean | null;
}

interface RawDetection {
  detected?: boolean | null;
  stable?: boolean | null;
}

interface RawExpressionScore {
  type?: number | null;
  confidence?: number | null;
}

interface RawExpression {
  stable?: boolean | null;
  scores?: RawExpressionScore[] | null;
}

interface RawHrv {
  rmssd?: number | null;
  confidence?: number | null;
  stable?: boolean | null;
}

export interface RawDecodedMetrics {
  cardio?: {
    pulseRate?: RawRateSample[] | null;
    hrv?: RawHrv[] | null;
  } | null;
  breathing?: {
    rate?: RawRateSample[] | null;
    upperTrace?: Array<{ value?: number | null }> | null;
  } | null;
  face?: {
    blinking?: RawDetection[] | null;
    talking?: RawDetection[] | null;
    expression?: RawExpression[] | null;
  } | null;
}

function acceptRate(
  sample: RawRateSample | undefined,
  minValue: number,
  maxValue: number,
  minConfidencePct: number,
): { value: number; confidence: number } | null {
  if (!sample || typeof sample.value !== 'number' || !Number.isFinite(sample.value)) {
    return null;
  }
  const confidence = typeof sample.confidence === 'number' ? sample.confidence : 0;
  if (sample.stable !== true || confidence < minConfidencePct) {
    return null;
  }
  if (sample.value < minValue || sample.value > maxValue) {
    return null;
  }
  return { value: sample.value, confidence };
}

function detectHappyExpression(expr: RawExpression | undefined): boolean {
  if (!expr || expr.stable !== true || !Array.isArray(expr.scores)) {
    return false;
  }
  return expr.scores.some(
    (entry) =>
      entry.type === HAPPY_EXPRESSION_TYPE &&
      typeof entry.confidence === 'number' &&
      entry.confidence >= MIN_SMILE_CONFIDENCE_PCT,
  );
}

export function createEmptySnapshot(timestampUs = 0): BioSnapshot {
  return {
    timestampUs,
    pulseBpm: null,
    pulseConfidence: 0,
    breathingRpm: null,
    breathingTrace: null,
    hrvRmssd: null,
    blinking: false,
    talking: false,
    smiling: false,
    rawPacketReceived: false,
  };
}

/**
 * Normalizes a decoded `presage.smartspectra.Metrics` protobuf payload.
 * Confidence values in @smartspectra/node-sdk v3.5 are percentages [0..100].
 * Unstable or low-confidence samples return null so the UI displays "Warming up".
 */
export function normalizeMetrics(decoded: unknown, timestampUs: number): BioSnapshot {
  if (!decoded || typeof decoded !== 'object') {
    return createEmptySnapshot(timestampUs);
  }
  const metrics = decoded as RawDecodedMetrics;
  const pulse = acceptRate(
    metrics.cardio?.pulseRate?.at(-1),
    MIN_VALID_PULSE_BPM,
    MAX_VALID_PULSE_BPM,
    MIN_PULSE_CONFIDENCE_PCT,
  );
  const breath = acceptRate(
    metrics.breathing?.rate?.at(-1),
    MIN_VALID_BREATH_RPM,
    MAX_VALID_BREATH_RPM,
    MIN_BREATH_CONFIDENCE_PCT,
  );
  const rawTrace = metrics.breathing?.upperTrace?.at(-1);
  const hrvSample = metrics.cardio?.hrv?.at(-1);
  const hrvRmssd =
    hrvSample &&
    hrvSample.stable === true &&
    typeof hrvSample.rmssd === 'number' &&
    Number.isFinite(hrvSample.rmssd) &&
    (hrvSample.confidence ?? 0) >= MIN_HRV_CONFIDENCE_PCT
      ? hrvSample.rmssd
      : null;

  const blinkSample = metrics.face?.blinking?.at(-1);
  const talkSample = metrics.face?.talking?.at(-1);

  return {
    timestampUs,
    pulseBpm: pulse ? pulse.value : null,
    pulseConfidence: pulse ? pulse.confidence : 0,
    breathingRpm: breath ? breath.value : null,
    breathingTrace:
      rawTrace && typeof rawTrace.value === 'number' && Number.isFinite(rawTrace.value)
        ? rawTrace.value
        : null,
    hrvRmssd,
    blinking: Boolean(blinkSample?.detected && blinkSample.stable === true),
    talking: Boolean(talkSample?.detected && talkSample.stable === true),
    smiling: detectHappyExpression(metrics.face?.expression?.at(-1)),
    rawPacketReceived: true,
  };
}

/**
 * Merges a partial SDK packet over the previous snapshot without letting
 * face-only updates flicker locked pulse/breathing back to null.
 * Stale values automatically expire after `ttlUs`.
 */
export function mergeSnapshot(
  prev: BioSnapshot,
  incoming: BioSnapshot,
  ttlUs = SIGNAL_TTL_US,
): BioSnapshot {
  const fresh = prev.timestampUs > 0 && incoming.timestampUs - prev.timestampUs <= ttlUs;
  return {
    timestampUs: incoming.timestampUs,
    pulseBpm: incoming.pulseBpm !== null ? incoming.pulseBpm : fresh ? prev.pulseBpm : null,
    pulseConfidence: incoming.pulseBpm !== null ? incoming.pulseConfidence : fresh ? prev.pulseConfidence : 0,
    breathingRpm: incoming.breathingRpm !== null ? incoming.breathingRpm : fresh ? prev.breathingRpm : null,
    breathingTrace: incoming.breathingTrace !== null ? incoming.breathingTrace : fresh ? prev.breathingTrace : null,
    hrvRmssd: incoming.hrvRmssd !== null ? incoming.hrvRmssd : fresh ? prev.hrvRmssd : null,
    blinking: incoming.blinking,
    talking: incoming.talking,
    smiling: incoming.smiling,
    rawPacketReceived: prev.rawPacketReceived || incoming.rawPacketReceived,
  };
}
