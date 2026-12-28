import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, HeartPulse, Square, Volume2, VolumeX } from 'lucide-react';
import { SynthAudioEngine } from './audio/synthAudio';
import { BeatCanvas } from './components/BeatCanvas';
import { BioMirror } from './components/BioMirror';
import { CalibrationGate } from './components/CalibrationGate';
import { ConsentDialog } from './components/ConsentDialog';
import { FillLightOverlay } from './components/FillLightOverlay';
import { ScorecardModal } from './components/ScorecardModal';
import { createBioMechanicsState } from './domain/bioMechanics';
import { createAlignedGameState, createGameState } from './domain/gameEngine';
import { createPulseClock } from './domain/pulseClock';
import { START_GATE_REQUIRED_MS, createSignalGateState } from './domain/signalGate';
import type { SignalGateState } from './domain/signalGate';
import { useGameLoop } from './hooks/useGameLoop';
import { useRhythmInput } from './hooks/useRhythmInput';
import { useSmartSpectraSession } from './hooks/useSmartSpectraSession';
import type { AppPhase, BioMechanicsState, BioSnapshot, GameState, PulseClockState, RunSummary } from './shared/types';

export function App() {
  const [phase, setPhase] = useState<AppPhase>('consent');
  const [viewMode, setViewMode] = useState<'game' | 'mirror'>('game');
  const [muted, setMuted] = useState(false);
  const [summary, setSummary] = useState<RunSummary | null>(null);
  const [clock, setClock] = useState<PulseClockState>(() => createPulseClock());
  const [bio, setBio] = useState<BioMechanicsState>(() => createBioMechanicsState());
  const [gate, setGate] = useState<SignalGateState>(() => createSignalGateState());

  const phaseRef = useRef<AppPhase>(phase);
  const viewModeRef = useRef<'game' | 'mirror'>(viewMode);
  const gateRef = useRef<SignalGateState>(gate);
  const clockRef = useRef<PulseClockState>(clock);
  const bioRef = useRef<BioMechanicsState>(bio);
  const gameRef = useRef<GameState>(createGameState());
  const shieldQueuedRef = useRef(false);
  const audioRef = useRef<SynthAudioEngine | null>(null);
  phaseRef.current = phase;
  viewModeRef.current = viewMode;

  const getAudio = () => {
    if (!audioRef.current) audioRef.current = new SynthAudioEngine();
    return audioRef.current;
  };

  const resetSimulation = useCallback((preserveBaseline = false) => {
    shieldQueuedRef.current = false;
    const freshClock = preserveBaseline
      ? { ...createPulseClock(), activeBpm: clockRef.current.activeBpm, targetBpm: clockRef.current.targetBpm, locked: clockRef.current.locked }
      : createPulseClock();
    const freshBio = preserveBaseline
      ? { ...createBioMechanicsState(), baselineBpm: bioRef.current.baselineBpm, baselineBreathRpm: bioRef.current.baselineBreathRpm, calibrated: bioRef.current.calibrated }
      : createBioMechanicsState();
    const freshGate = preserveBaseline
      ? { ...createSignalGateState(), readyProgressMs: START_GATE_REQUIRED_MS, gateUnlocked: true }
      : createSignalGateState();
    const freshGame = preserveBaseline ? createAlignedGameState(freshClock) : createGameState();

    clockRef.current = freshClock;
    bioRef.current = freshBio;
    gateRef.current = freshGate;
    gameRef.current = freshGame;
    setClock(freshClock);
    setBio(freshBio);
    setGate(freshGate);
    setSummary(null);
  }, []);

  const session = useSmartSpectraSession({
    onBeforeStart: useCallback(() => {
      getAudio().unlock();
      setPhase('calibrating');
    }, []),
    onSessionError: useCallback(() => setPhase('error'), []),
    onSessionStopped: useCallback(() => {
      resetSimulation(false);
      setPhase('consent');
    }, [resetSimulation]),
  });

  const handleHudSync = useCallback(
    (snap: BioSnapshot, nextClock: PulseClockState, nextBio: BioMechanicsState, nextGate: SignalGateState) => {
      session.setSnapshot(snap);
      setClock(nextClock);
      setBio(nextBio);
      setGate(nextGate);
    },
    [session.setSnapshot],
  );

  useGameLoop({
    phaseRef,
    viewModeRef,
    snapRef: session.snapRef,
    validationCodeRef: session.validationCodeRef,
    packetCountRef: session.packetCountRef,
    gateRef,
    clockRef,
    bioRef,
    gameRef,
    shieldQueuedRef,
    audioRef,
    onHudSync: handleHudSync,
    onPhaseChange: setPhase,
    onRunFinished: setSummary,
  });

  useRhythmInput({ phaseRef, clockRef, bioRef, gameRef, shieldQueuedRef, audioRef });

  useEffect(() => () => audioRef.current?.dispose(), []);

  const handleReplay = () => {
    resetSimulation(true);
    phaseRef.current = 'playing';
    setPhase('playing');
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    getAudio().setMuted(next);
  };

  const showFillLight = (phase === 'calibrating' || phase === 'paused') && gate.needsFillLight;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark"><HeartPulse size={16} /></span>
          <span>CardiacBeat</span>
        </div>

        <div className="topbar-status">
          <div style={{ display: 'inline-flex', background: '#161b24', borderRadius: 999, padding: 2, border: '1px solid #252c3a' }}>
            <button
              type="button"
              className={viewMode === 'game' ? 'btn-primary' : 'btn-ghost'}
              style={{ padding: '4px 10px', fontSize: 12, borderRadius: 999, border: 'none' }}
              onClick={() => setViewMode('game')}
            >
              Rhythm
            </button>
            <button
              type="button"
              className={viewMode === 'mirror' ? 'btn-primary' : 'btn-ghost'}
              style={{ padding: '4px 10px', fontSize: 12, borderRadius: 999, border: 'none' }}
              onClick={() => setViewMode('mirror')}
            >
              Bio-Mirror
            </button>
          </div>
          <span className={`pill ${clock.locked ? 'pill-live' : ''}`}>
            <span className="mono">
              {clock.locked
                ? `${Math.round(clock.activeBpm)} bpm locked`
                : phase === 'playing'
                  ? 'Syncing pulse'
                  : 'Warming up'}
            </span>
          </span>
          {phase === 'paused' && <span className="pill pill-fever">Paused — face lost</span>}
          {bio.slowMoActive && <span className="pill pill-slow">Slow-mo 0.6x</span>}
          {bio.feverActive && <span className="pill pill-fever">Fever +1x</span>}
        </div>

        <div className="topbar-actions">
          <button type="button" className="btn-ghost" onClick={toggleMute} aria-label="Toggle sound">
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            {muted ? 'Muted' : 'Sound'}
          </button>
          {session.cameraActive && (
            <button type="button" className="btn-ghost btn-danger" onClick={() => void session.stopCamera()}>
              <Square size={13} />
              Stop camera
            </button>
          )}
        </div>
      </header>

      <main className="stage-grid" style={{ gridTemplateColumns: '1fr' }}>
        <section className={`arena-wrap ${bio.slowMoActive ? 'slow-mo' : ''}`}>
          {viewMode === 'mirror' ? (
            <BioMirror snapshot={session.snapshot} clock={clock} />
          ) : (
            <BeatCanvas phaseRef={phaseRef} clockRef={clockRef} bioRef={bioRef} gameRef={gameRef} />
          )}

          {phase === 'idle' && (
            <div className="arena-overlay">
              <h2>Camera is off</h2>
              <p>Enable your camera whenever you are ready to sync the beat clock to your real pulse.</p>
              <button type="button" className="btn-primary" onClick={() => setPhase('consent')}>
                <Camera size={16} />
                Review consent and enable
              </button>
            </div>
          )}

          {viewMode === 'game' && phase === 'calibrating' && (
            <CalibrationGate
              packetCount={session.packetCount}
              faceOk={session.validationCodeRef.current === 0 || session.validationHint === 'Signal locked — tracking live metrics.'}
              pulseBpm={session.snapshot.pulseBpm}
              breathingRpm={session.snapshot.breathingRpm}
              validationHint={session.validationHint}
              readyProgressMs={gate.readyProgressMs}
            />
          )}

          {viewMode === 'game' && phase === 'paused' && (
            <div className="arena-overlay">
              <h2>Paused — face not detected</h2>
              <p>Move back into the light so SmartSpectra locks onto your face. The run will resume automatically.</p>
            </div>
          )}

          {phase === 'error' && (
            <div className="arena-overlay">
              <h2>Camera setup needed</h2>
              <p>{session.errorMessage ?? 'Unable to open the camera.'}</p>
              <button type="button" className="btn-primary" onClick={() => void session.startCamera()}>
                Retry camera
              </button>
            </div>
          )}
        </section>
      </main>

      <FillLightOverlay
        visible={showFillLight}
        reason={session.validationHint}
        onStopCamera={() => void session.stopCamera()}
      />

      <ConsentDialog
        open={phase === 'consent'}
        telemetryEnabled={session.telemetryEnabled}
        onAccept={() => void session.startCamera()}
        onDecline={() => {
          session.setValidationHint('Camera kept off. No video stream has been opened.');
          setPhase('idle');
        }}
      />

      <ScorecardModal
        summary={phase === 'scorecard' ? summary : null}
        onReplay={handleReplay}
        onStopCamera={() => void session.stopCamera()}
      />
    </div>
  );
}
