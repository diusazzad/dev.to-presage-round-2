import { describe, expect, it } from 'vitest';
import { HAPPY_EXPRESSION_TYPE, mergeSnapshot, normalizeMetrics } from '../src/domain/signalNormalizer';

describe('signalNormalizer', () => {
  it('returns null pulse/breath/hrv when readings are unstable or below SDK confidence floor', () => {
    const snap = normalizeMetrics(
      {
        cardio: {
          pulseRate: [{ value: 74, confidence: 85, stable: false }],
          hrv: [{ rmssd: 41, confidence: 45, stable: true }], // below HRV floor 50
        },
        breathing: { rate: [{ value: 14, confidence: 30, stable: true }] },
        face: {
          blinking: [{ detected: true }], // stable omitted -> rejected
          talking: [{ detected: true }],
          expression: [{ scores: [{ type: HAPPY_EXPRESSION_TYPE, confidence: 90 }] }], // stable omitted
        },
      },
      1000,
    );
    expect(snap.rawPacketReceived).toBe(true);
    expect(snap.pulseBpm).toBeNull();
    expect(snap.hrvRmssd).toBeNull();
    expect(snap.breathingRpm).toBeNull();
    expect(snap.blinking).toBe(false);
    expect(snap.talking).toBe(false);
    expect(snap.smiling).toBe(false);
  });

  it('rejects out-of-range physiological values without inventing numbers', () => {
    const snap = normalizeMetrics(
      {
        cardio: { pulseRate: [{ value: 250, confidence: 95, stable: true }] },
        breathing: { rate: [{ value: 1, confidence: 95, stable: true }] },
      },
      2000,
    );
    expect(snap.pulseBpm).toBeNull();
    expect(snap.breathingRpm).toBeNull();
  });

  it('extracts valid SmartSpectra v3.5 protobuf pulse, breath, hrv, blink, talk, and HAPPY expression', () => {
    const snap = normalizeMetrics(
      {
        cardio: {
          pulseRate: [{ value: 81.4, confidence: 78, stable: true }],
          hrv: [{ rmssd: 42.1, confidence: 66, stable: true }],
        },
        breathing: {
          rate: [{ value: 12.2, confidence: 72, stable: true }],
          upperTrace: [{ value: 0.34 }],
        },
        face: {
          blinking: [{ detected: true, stable: true }],
          talking: [{ detected: false, stable: true }],
          expression: [
            {
              stable: true,
              scores: [
                { type: 6, confidence: 20 },
                { type: HAPPY_EXPRESSION_TYPE, confidence: 68 },
              ],
            },
          ],
        },
      },
      3000,
    );
    expect(snap.pulseBpm).toBe(81.4);
    expect(snap.pulseConfidence).toBe(78);
    expect(snap.breathingRpm).toBe(12.2);
    expect(snap.hrvRmssd).toBe(42.1);
    expect(snap.blinking).toBe(true);
    expect(snap.talking).toBe(false);
    expect(snap.smiling).toBe(true);
  });

  it('preserves recent valid pulse/breath on partial packets and expires them after TTL', () => {
    const full = normalizeMetrics(
      {
        cardio: { pulseRate: [{ value: 76, confidence: 80, stable: true }] },
        breathing: { rate: [{ value: 13.5, confidence: 70, stable: true }] },
      },
      1_000_000,
    );
    const partialFresh = normalizeMetrics({ face: { blinking: [{ detected: true, stable: true }] } }, 2_000_000);
    const mergedFresh = mergeSnapshot(full, partialFresh);
    expect(mergedFresh.pulseBpm).toBe(76);
    expect(mergedFresh.breathingRpm).toBe(13.5);
    expect(mergedFresh.blinking).toBe(true);

    const partialStale = normalizeMetrics({ face: { blinking: [{ detected: false, stable: true }] } }, 6_000_000);
    const mergedStale = mergeSnapshot(mergedFresh, partialStale);
    expect(mergedStale.pulseBpm).toBeNull();
    expect(mergedStale.breathingRpm).toBeNull();
  });
});
