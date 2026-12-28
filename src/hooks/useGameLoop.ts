import { useEffect } from 'react';
import type { MutableRefObject } from 'react';
import type { SynthAudioEngine } from '../audio/synthAudio';
import { currentTimeScale, stepBioMechanics } from '../domain/bioMechanics';
import { buildRunSummary, createAlignedGameState, handleShieldParry, stepGame } from '../domain/gameEngine';
import { stepPulseClock } from '../domain/pulseClock';
import { stepSignalGate } from '../domain/signalGate';
import { computeRobustBpm, pushBpmSample } from '../domain/stillnessTracker';
import type { SignalGateState } from '../domain/signalGate';
import type { AppPhase, BioMechanicsState, BioSnapshot, GameState, PulseClockState, RunSummary } from '../shared/types';

const HUD_SYNC_INTERVAL_MS = 90;

interface UseGameLoopOptions {
  phaseRef: MutableRefObject<AppPhase>;
  viewModeRef?: MutableRefObject<'game' | 'mirror'>;
  snapRef: MutableRefObject<BioSnapshot>;
  validationCodeRef: MutableRefObject<number | null>;
  packetCountRef: MutableRefObject<number>;
  gateRef: MutableRefObject<SignalGateState>;
  clockRef: MutableRefObject<PulseClockState>;
  bioRef: MutableRefObject<BioMechanicsState>;
  gameRef: MutableRefObject<GameState>;
  shieldQueuedRef: MutableRefObject<boolean>;
  audioRef: MutableRefObject<SynthAudioEngine | null>;
  onHudSync: (
    snap: BioSnapshot,
    clock: PulseClockState,
    bio: BioMechanicsState,
    gate: SignalGateState,
  ) => void;
  onPhaseChange: (phase: AppPhase) => void;
  onRunFinished: (summary: RunSummary) => void;
}

export function useGameLoop({
  phaseRef,
  viewModeRef,
  snapRef,
  validationCodeRef,
  packetCountRef,
  gateRef,
  clockRef,
  bioRef,
  gameRef,
  shieldQueuedRef,
  audioRef,
  onHudSync,
  onPhaseChange,
  onRunFinished,
}: UseGameLoopOptions): void {
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let hudTimerMs = 0;
    let bpmWindow: number[] = [];

    const frame = (now: number) => {
      const dtMs = Math.min(80, now - lastTs);
      lastTs = now;
      const activePhase = phaseRef.current;

      if (activePhase === 'calibrating' || activePhase === 'playing' || activePhase === 'paused') {
        const inMirror = viewModeRef?.current === 'mirror';
        const inGameplay = !inMirror && (activePhase === 'playing' || activePhase === 'paused');
        const nextGate = stepSignalGate(
          gateRef.current,
          validationCodeRef.current,
          packetCountRef.current > 0,
          dtMs,
          inGameplay,
        );
        gateRef.current = nextGate;

        if (!inMirror && activePhase === 'playing' && nextGate.shouldPause) {
          phaseRef.current = 'paused';
          onPhaseChange('paused');
          onHudSync(snapRef.current, clockRef.current, bioRef.current, nextGate);
        } else if (!inMirror && activePhase === 'paused' && !nextGate.shouldPause) {
          phaseRef.current = 'playing';
          onPhaseChange('playing');
          onHudSync(snapRef.current, clockRef.current, bioRef.current, nextGate);
        } else if (inMirror || activePhase !== 'paused') {
          const manualShield = inMirror ? false : shieldQueuedRef.current;
          shieldQueuedRef.current = false;

          const bioRes = stepBioMechanics(bioRef.current, snapRef.current, dtMs, manualShield);
          bioRef.current = bioRes.state;
          if (!inMirror) {
            audioRef.current?.setSlowMo(bioRes.state.slowMoActive);
            if (bioRes.slowMoJustStarted) audioRef.current?.playAbility('slowmo');
            if (bioRes.feverJustStarted) audioRef.current?.playAbility('fever');
            if (bioRes.shieldFired) audioRef.current?.playAbility('shield');
          }

          bpmWindow = pushBpmSample(bpmWindow, snapRef.current.pulseBpm);
          const smoothedBpm = computeRobustBpm(bpmWindow);
          const clockRes = stepPulseClock(
            clockRef.current,
            smoothedBpm,
            dtMs,
            currentTimeScale(bioRes.state),
          );
          clockRef.current = clockRes.clock;

          if (activePhase === 'calibrating' && nextGate.gateUnlocked) {
            if (!inMirror) {
              gameRef.current = createAlignedGameState(clockRes.clock);
            }
            phaseRef.current = 'playing';
            onPhaseChange('playing');
            onHudSync(snapRef.current, clockRes.clock, bioRes.state, nextGate);
          } else if (inMirror) {
            // Keep biometrics & clock live during Bio-Mirror 60s session without advancing Rhythm notes/misses.
          } else if (activePhase === 'playing') {
            for (const beatNum of clockRes.crossedBeats) {
              audioRef.current?.playBeat(beatNum, bioRes.state.feverActive);
            }

            let nextGame = gameRef.current;
            if (bioRes.shieldFired) {
              nextGame = handleShieldParry(nextGame, clockRes.clock, bioRes.state);
            }
            nextGame = stepGame(
              nextGame,
              clockRes.clock,
              bioRes.state,
              dtMs,
              snapRef.current.hrvRmssd,
              clockRes.crossedBeats.length > 0,
            );
            gameRef.current = nextGame;

            if (nextGame.finished) {
              onHudSync(snapRef.current, clockRes.clock, bioRes.state, nextGate);
              onRunFinished(buildRunSummary(nextGame, bioRes.state));
              phaseRef.current = 'scorecard';
              onPhaseChange('scorecard');
            }
          }
        }

        hudTimerMs += dtMs;
        if (hudTimerMs >= HUD_SYNC_INTERVAL_MS) {
          hudTimerMs = 0;
          onHudSync(snapRef.current, clockRef.current, bioRef.current, gateRef.current);
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [
    phaseRef,
    viewModeRef,
    snapRef,
    validationCodeRef,
    packetCountRef,
    gateRef,
    clockRef,
    bioRef,
    gameRef,
    shieldQueuedRef,
    audioRef,
    onHudSync,
    onPhaseChange,
    onRunFinished,
  ]);
}
