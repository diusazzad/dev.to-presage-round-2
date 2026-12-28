import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { BreathAudioEngine } from '../audio/breathAudio';
import { computeCalmMetrics } from '../domain/calmScore';
import { evaluateStillness } from '../domain/stillnessTracker';
import type { BioSnapshot, PulseClockState } from '../shared/types';
import { BioMirrorScene } from './BioMirrorScene';
import { MoonlitSkyCanvas } from './MoonlitSkyCanvas';
import { PulseSparkline } from './PulseSparkline';

const MAX_GRAPH_SAMPLES = 40;

interface BioMirrorProps {
  snapshot: BioSnapshot;
  clock: PulseClockState;
}

export function BioMirror({ snapshot, clock }: BioMirrorProps) {
  const [audioOn, setAudioOn] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [bpmHistory, setBpmHistory] = useState<number[]>([]);
  const audioRef = useRef<BreathAudioEngine | null>(null);
  const lastSampleTsRef = useRef<number>(0);

  const stillness = evaluateStillness(snapshot.pulseBpm, snapshot.pulseConfidence, snapshot.talking);
  const calm = computeCalmMetrics(snapshot, clock, stillness);
  const activeBpm = snapshot.pulseBpm ?? (clock.locked ? clock.activeBpm : null);
  const bpmDisplay = activeBpm !== null ? `${Math.round(activeBpm)} bpm` : 'Warming up';
  const breathDisplay = snapshot.breathingRpm !== null ? `${snapshot.breathingRpm.toFixed(1)} rpm` : 'Warming up';

  useEffect(() => {
    if (activeBpm === null || snapshot.timestampUs === lastSampleTsRef.current) return;
    if (snapshot.timestampUs - lastSampleTsRef.current < 900_000 && lastSampleTsRef.current > 0) return;
    lastSampleTsRef.current = snapshot.timestampUs;
    setBpmHistory((prev) => [...prev.slice(-(MAX_GRAPH_SAMPLES - 1)), activeBpm]);
  }, [activeBpm, snapshot.timestampUs]);

  useEffect(() => {
    if (!audioOn) {
      audioRef.current?.stop();
      return;
    }
    if (!audioRef.current) audioRef.current = new BreathAudioEngine();
    audioRef.current.start(calm.breathDurationSec);
  }, [audioOn]);

  useEffect(() => {
    if (audioOn) audioRef.current?.setBreathDuration(calm.breathDurationSec);
  }, [audioOn, calm.breathDurationSec]);

  useEffect(() => () => audioRef.current?.stop(), []);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -ny * 6, ry: nx * 9 });
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
      style={{
        display: 'grid',
        gridTemplateColumns: 'minmax(320px, 1.3fr) minmax(280px, 0.9fr)',
        gap: 20,
        alignItems: 'center',
        width: '100%',
        height: '100%',
        padding: '0 28px 0 0',
        position: 'relative',
        overflow: 'hidden',
        background: '#020b18',
      }}
    >
      <style>{`
        @keyframes bm-heartbeat {
          0%, 100% { transform: scale(1); opacity: 0.92; }
          18% { transform: scale(1.2); opacity: 1; }
          32% { transform: scale(1.04); opacity: 0.95; }
        }
        @keyframes bm-breathe {
          0%, 100% { transform: scale(0.92); opacity: 0.45; }
          50% { transform: scale(1.12); opacity: 0.9; }
        }
        @keyframes bm-halo {
          0%, 100% { opacity: 0.25; transform: scale(0.97); }
          50% { opacity: 0.72; transform: scale(1.05); }
        }
      `}</style>

      <MoonlitSkyCanvas breathDurationSec={calm.breathDurationSec} heartColor={calm.heartColor} />

      <BioMirrorScene
        heartColor={calm.heartColor}
        pulseDurationSec={calm.pulseDurationSec}
        breathDurationSec={calm.breathDurationSec}
        stillLocked={stillness.status === 'still'}
        smiling={snapshot.smiling}
        tilt={tilt}
      />

      <div
        style={{
          display: 'grid',
          gap: 12,
          maxWidth: 360,
          zIndex: 2,
          padding: 18,
          borderRadius: 14,
          background: 'rgba(6, 16, 28, 0.62)',
          backdropFilter: 'blur(12px)',
          border: '1px solid rgba(125, 211, 252, 0.18)',
        }}
      >
        <div>
          <span style={{ fontSize: 11, color: '#7dd3fc', letterSpacing: '0.07em', textTransform: 'uppercase' }}>
            Moonlit Calm · Bio-Mirror
          </span>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 2 }}>
            <strong className="mono" style={{ fontSize: 40, color: calm.heartColor }}>
              {calm.calmScore !== null ? calm.calmScore : '--'}
            </strong>
            <span style={{ fontSize: 15, color: '#f0f9ff', fontWeight: 600 }}>{calm.calmLabel}</span>
          </div>
          <div className="gate-bar" style={{ width: '100%', marginTop: 6 }}>
            <div
              className="gate-bar-fill"
              style={{ width: `${calm.calmScore ?? 0}%`, background: calm.heartColor }}
            />
          </div>
        </div>

        <PulseSparkline samples={bpmHistory} heartColor={calm.heartColor} />

        <div className="signal-table">
          <div className="signal-row">
            <span className="signal-label">Live pulse</span>
            <span className="signal-val" style={{ color: calm.heartColor }}>{bpmDisplay}</span>
          </div>
          <div className="signal-row">
            <span className="signal-label">Breath pace</span>
            <span className="signal-val">
              {snapshot.breathingRpm !== null ? `${breathDisplay} · ${calm.breathLabel}` : 'Warming up'}
            </span>
          </div>
          <div className="signal-row">
            <span className="signal-label">Stillness</span>
            <span className="signal-val">{stillness.status === 'still' ? 'Locked' : 'Warming up'}</span>
          </div>
          <div className="signal-row">
            <span className="signal-label">Expression</span>
            <span className="signal-val">{snapshot.smiling ? 'Smiling' : 'Neutral'}</span>
          </div>
        </div>

        <button
          type="button"
          className={audioOn ? 'btn-primary' : 'btn-ghost'}
          style={{ justifyContent: 'center', width: '100%' }}
          onClick={() => setAudioOn((v) => !v)}
        >
          {audioOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
          {audioOn ? 'Breath soundscape: On' : 'Enable breath soundscape'}
        </button>

        <p className="disclaimer" style={{ margin: 0 }}>
          Artistic wellness visualization driven by live SmartSpectra signals — not medical imaging
          or health advice. Graph stays in memory only.
        </p>
      </div>
    </div>
  );
}
