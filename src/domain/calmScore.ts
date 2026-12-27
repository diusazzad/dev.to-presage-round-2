import type { BioSnapshot, PulseClockState } from '../shared/types';
import type { StillnessAssessment } from './stillnessTracker';

export interface CalmMetrics {
  calmScore: number | null;
  calmLabel: string;
  breathLabel: string;
  heartColor: string;
  pulseDurationSec: number;
  breathDurationSec: number;
}

export function computeCalmMetrics(
  snapshot: BioSnapshot,
  clock: PulseClockState,
  stillness: StillnessAssessment,
): CalmMetrics {
  const activeBpm = snapshot.pulseBpm ?? (clock.locked ? clock.activeBpm : null);
  const pulseDurationSec = activeBpm ? Math.max(0.42, Math.min(1.3, 60 / activeBpm)) : 0.85;
  const breathRpm = snapshot.breathingRpm;
  const breathDurationSec = breathRpm ? Math.max(2.2, Math.min(10, 60 / breathRpm)) : 5.0;

  let heartColor = '#f45b69';
  if (activeBpm !== null) {
    if (activeBpm <= 74) heartColor = '#2dd4bf';
    else if (activeBpm <= 88) heartColor = '#38bdf8';
    else if (activeBpm <= 102) heartColor = '#f59e0b';
  }

  let breathLabel = 'Warming up';
  if (breathRpm !== null) {
    if (breathRpm <= 10) breathLabel = 'Slow & steady';
    else if (breathRpm <= 16) breathLabel = 'Steady';
    else breathLabel = 'Active';
  }

  if (activeBpm === null && breathRpm === null) {
    return {
      calmScore: null,
      calmLabel: 'Warming up',
      breathLabel,
      heartColor,
      pulseDurationSec,
      breathDurationSec,
    };
  }

  let score = 70;
  if (activeBpm !== null) {
    score += Math.max(-25, Math.min(20, (80 - activeBpm) * 1.1));
  }
  if (breathRpm !== null) {
    score += Math.max(-15, Math.min(15, (14 - breathRpm) * 1.8));
  }
  if (stillness.status === 'still') score += 8;
  if (snapshot.smiling) score += 5;

  const calmScore = Math.max(0, Math.min(100, Math.round(score)));
  const calmLabel = calmScore >= 80 ? 'Deeply calm' : calmScore >= 60 ? 'Balanced' : 'Elevated';

  return {
    calmScore,
    calmLabel,
    breathLabel,
    heartColor,
    pulseDurationSec,
    breathDurationSec,
  };
}
