import { useEffect } from 'react';
import type { MutableRefObject } from 'react';
import type { SynthAudioEngine } from '../audio/synthAudio';
import { handleLaneInput } from '../domain/gameEngine';
import type { AppPhase, BioMechanicsState, GameState, LaneIndex, PulseClockState } from '../shared/types';

const KEY_TO_LANE: Record<string, LaneIndex> = {
  a: 0,
  arrowleft: 0,
  s: 1,
  arrowdown: 1,
  d: 2,
  arrowright: 2,
};

interface UseRhythmInputOptions {
  phaseRef: MutableRefObject<AppPhase>;
  clockRef: MutableRefObject<PulseClockState>;
  bioRef: MutableRefObject<BioMechanicsState>;
  gameRef: MutableRefObject<GameState>;
  shieldQueuedRef: MutableRefObject<boolean>;
  audioRef: MutableRefObject<SynthAudioEngine | null>;
}

export function useRhythmInput({
  phaseRef,
  clockRef,
  bioRef,
  gameRef,
  shieldQueuedRef,
  audioRef,
}: UseRhythmInputOptions): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'playing' || e.repeat) return;
      const key = e.key.toLowerCase();
      if (key === ' ') {
        e.preventDefault();
        shieldQueuedRef.current = true;
        return;
      }
      const lane = KEY_TO_LANE[key];
      if (lane !== undefined) {
        const prev = gameRef.current;
        const next = handleLaneInput(prev, lane, clockRef.current, bioRef.current);
        gameRef.current = next;
        if (next.score > prev.score) {
          audioRef.current?.playHit(next.perfectCount > prev.perfectCount);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (phaseRef.current === 'playing' && e.key === ' ') {
        e.preventDefault();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [phaseRef, clockRef, bioRef, gameRef, shieldQueuedRef, audioRef]);
}
