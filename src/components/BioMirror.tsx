import { useEffect, useRef, useState } from 'react';
import { BreathAudioEngine } from '../audio/breathAudio';
import { computeCalmMetrics } from '../domain/calmScore';
import { evaluateStillness } from '../domain/stillnessTracker';
import type { BioSnapshot, PulseClockState } from '../shared/types';
import type { CalmSessionReport } from './CalmReportModal';
import { CalmWatchDial } from './CalmWatchDial';
import { PulseSparkline } from './PulseSparkline';

const SESSION_DURATION_SEC = 60;
const MAX_GRAPH_SAMPLES = 60;

interface BioMirrorProps {
  snapshot: BioSnapshot;
  clock: PulseClockState;
  muted: boolean;
  fillLightVisible: boolean;
  sessionActive: boolean;
  showPanel?: boolean;
  blinkTotalRef: React.MutableRefObject<number>;
  onSessionComplete: (report: CalmSessionReport) => void;
}

export function BioMirror({
  snapshot,
  clock,
  muted,
  fillLightVisible,
  sessionActive,
  showPanel = true,
  blinkTotalRef,
  onSessionComplete,
}: BioMirrorProps) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [elapsedSec, setElapsedSec] = useState(0);
  const [bpmHistory, setBpmHistory] = useState<number[]>([]);
  const [blinkCount, setBlinkCount] = useState(0);
  const [stillSecDisplay, setStillSecDisplay] = useState(0);

  const audioRef = useRef<BreathAudioEngine | null>(null);
  const lastSampleTsRef = useRef<number>(0);
  const completedRef = useRef(false);
  const blinkBaselineRef = useRef(0);
  const stillOkRef = useRef(false);
  const exprOkRef = useRef(false);
  const calmScoreRef = useRef<number | null>(null);
  const onCompleteRef = useRef(onSessionComplete);
  onCompleteRef.current = onSessionComplete;
  const statsRef = useRef({
    startedAtIso: '',
    bpmSamples: [] as number[],
    calmScores: [] as number[],
    breathSamples: [] as number[],
    blinkCount: 0,
    stillMs: 0,
    smilingMs: 0,
    totalMs: 0,
    latestHrvRmssd: null as number | null,
  });

  const stillness = evaluateStillness(snapshot.pulseBpm, snapshot.pulseConfidence, snapshot.talking);
  const calm = computeCalmMetrics(snapshot, clock, stillness);
  const activeBpm = snapshot.pulseBpm ?? (clock.locked ? clock.activeBpm : null);
  const pulseOk = activeBpm !== null;
  const breathOk = snapshot.breathingRpm !== null;
  const stillOk = stillness.status === 'still';
  const exprOk = snapshot.smiling;
  stillOkRef.current = stillOk;
  exprOkRef.current = exprOk;
  calmScoreRef.current = calm.calmScore;

  const bpmDisplay = pulseOk ? `${Math.round(activeBpm)} bpm` : 'Warming up';
  const breathDisplay = breathOk ? `${snapshot.breathingRpm!.toFixed(1)} rpm` : 'Warming up';

  // Reset counters when a new 60s session begins
  useEffect(() => {
    if (!sessionActive) {
      completedRef.current = false;
      return;
    }
    blinkBaselineRef.current = blinkTotalRef.current;
    statsRef.current = {
      startedAtIso: new Date().toISOString(),
      bpmSamples: [],
      calmScores: [],
      breathSamples: [],
      blinkCount: 0,
      stillMs: 0,
      smilingMs: 0,
      totalMs: 0,
      latestHrvRmssd: null,
    };
    setElapsedSec(0);
    setBpmHistory([]);
    setBlinkCount(0);
    setStillSecDisplay(0);
    lastSampleTsRef.current = 0;
  }, [sessionActive]);

  // Sync live blink count from raw ~30Hz SDK packets (never drops fast blinks)
  useEffect(() => {
    if (!sessionActive) return;
    const count = Math.max(0, blinkTotalRef.current - blinkBaselineRef.current);
    statsRef.current.blinkCount = count;
    setBlinkCount(count);
  }, [sessionActive, snapshot.timestampUs, blinkTotalRef]);

  // Record BPM, calm score, breath & HRV samples in memory
  useEffect(() => {
    if (snapshot.hrvRmssd !== null) {
      statsRef.current.latestHrvRmssd = snapshot.hrvRmssd;
    }
    if (activeBpm === null || snapshot.timestampUs === lastSampleTsRef.current) return;
    if (snapshot.timestampUs - lastSampleTsRef.current < 900_000 && lastSampleTsRef.current > 0) return;
    lastSampleTsRef.current = snapshot.timestampUs;

    setBpmHistory((prev) => [...prev.slice(-(MAX_GRAPH_SAMPLES - 1)), activeBpm]);
    if (sessionActive) {
      statsRef.current.bpmSamples.push(activeBpm);
      if (calm.calmScore !== null) statsRef.current.calmScores.push(calm.calmScore);
      if (snapshot.breathingRpm !== null) statsRef.current.breathSamples.push(snapshot.breathingRpm);
    }
  }, [activeBpm, snapshot.timestampUs, snapshot.breathingRpm, snapshot.hrvRmssd, calm.calmScore, sessionActive]);

  // 60s countdown + stillness/expression accumulation + reliable auto-complete
  useEffect(() => {
    if (!sessionActive) return;
    let lastTick = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dtMs = Math.min(500, now - lastTick);
      lastTick = now;
      statsRef.current.totalMs += dtMs;
      if (stillOkRef.current) {
        statsRef.current.stillMs += dtMs;
        setStillSecDisplay(Math.round(statsRef.current.stillMs / 1000));
      }
      if (exprOkRef.current) {
        statsRef.current.smilingMs += dtMs;
      }
      setElapsedSec((prev) => {
        const next = Math.min(SESSION_DURATION_SEC, prev + dtMs / 1000);
        if (next >= SESSION_DURATION_SEC && !completedRef.current) {
          completedRef.current = true;
          const s = statsRef.current;
          const avgBreath =
            s.breathSamples.length > 0
              ? s.breathSamples.reduce((a, b) => a + b, 0) / s.breathSamples.length
              : null;
          const smilingPct =
            s.totalMs > 0 ? Math.min(100, Math.round((s.smilingMs / s.totalMs) * 100)) : 0;
          const stillRatio = Math.min(1, s.stillMs / (SESSION_DURATION_SEC * 1000));
          const pulseLockRatio = Math.min(1, s.bpmSamples.length / 40);
          const breathBonus =
            avgBreath === null ? 0.5 : avgBreath <= 14 ? 1 : avgBreath <= 18 ? 0.7 : 0.45;
          const focusPct = Math.max(
            0,
            Math.min(100, Math.round((stillRatio * 0.6 + pulseLockRatio * 0.25 + breathBonus * 0.15) * 100)),
          );
          const finalBlinkCount = Math.max(0, blinkTotalRef.current - blinkBaselineRef.current);
          onCompleteRef.current({
            startedAtIso: s.startedAtIso || new Date(Date.now() - SESSION_DURATION_SEC * 1000).toISOString(),
            endedAtIso: new Date().toISOString(),
            durationSec: SESSION_DURATION_SEC,
            finalCalmScore: s.calmScores.at(-1) ?? calmScoreRef.current,
            peakCalmScore: s.calmScores.length > 0 ? Math.max(...s.calmScores) : calmScoreRef.current,
            bpmSamples: [...s.bpmSamples],
            startBpm: s.bpmSamples[0] ?? null,
            endBpm: s.bpmSamples.at(-1) ?? null,
            minBpm: s.bpmSamples.length > 0 ? Math.min(...s.bpmSamples) : null,
            maxBpm: s.bpmSamples.length > 0 ? Math.max(...s.bpmSamples) : null,
            avgBreathRpm: avgBreath,
            blinkCount: finalBlinkCount,
            stillSeconds: s.stillMs / 1000,
            focusPct,
            smilingPct,
            latestHrvRmssd: s.latestHrvRmssd,
          });
        }
        return next;
      });
    }, 250);
    return () => window.clearInterval(id);
  }, [sessionActive]);

  // Breath soundscape plays by default whenever topbar Sound is unmuted
  useEffect(() => {
    if (muted) {
      audioRef.current?.stop();
      return;
    }
    if (!audioRef.current) audioRef.current = new BreathAudioEngine();
    audioRef.current.start(calm.breathDurationSec);
  }, [muted]);

  useEffect(() => {
    if (!muted) audioRef.current?.setBreathDuration(calm.breathDurationSec);
  }, [muted, calm.breathDurationSec]);

  useEffect(() => () => audioRef.current?.stop(), []);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -ny * 4, ry: nx * 6 });
  };

  const indicatorColor = (ok: boolean) => (ok ? '#2dd4bf' : '#f45b69');
  const rightInset = fillLightVisible ? 'clamp(108px, 16vw, 232px)' : '28px';
  const remaining = Math.max(0, SESSION_DURATION_SEC - elapsedSec);
  const watchProgress = sessionActive ? remaining / SESSION_DURATION_SEC : 1;

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        background: '#020b18',
        perspective: 1000,
        display: 'flex',
        justifyContent: 'flex-end',
        alignItems: 'center',
        padding: `18px ${rightInset} 18px 24px`,
      }}
    >
      <style>{`
        @keyframes bm-heartbeat {
          0%, 100% { transform: translate(-50%, -50%) scale(1); opacity: 0.88; }
          18% { transform: translate(-50%, -50%) scale(1.24); opacity: 1; }
          32% { transform: translate(-50%, -50%) scale(1.04); opacity: 0.92; }
        }
        @keyframes bm-moon-breathe {
          0%, 100% { transform: translate(-50%, -50%) scale(0.96); opacity: 0.25; }
          50% { transform: translate(-50%, -50%) scale(1.1); opacity: 0.58; }
        }
      `}</style>

      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: -16,
          transformStyle: 'preserve-3d',
          transform: `scale(1.04) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          transition: 'transform 220ms ease-out',
          pointerEvents: 'none',
        }}
      >
        <img
          src="./moonlit-zen-backdrop.jpg"
          alt=""
          style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center center', display: 'block' }}
        />

        <div
          style={{
            position: 'absolute',
            left: '32%',
            top: '44%',
            width: '36vw',
            maxWidth: 440,
            aspectRatio: '1 / 1',
            borderRadius: '50%',
            background: breathOk
              ? 'radial-gradient(circle, rgba(45,212,191,0.38) 0%, rgba(56,189,248,0.12) 52%, transparent 72%)'
              : 'radial-gradient(circle, rgba(125,211,252,0.28) 0%, rgba(56,189,248,0.08) 52%, transparent 72%)',
            animation: `bm-moon-breathe ${calm.breathDurationSec}s ease-in-out infinite`,
          }}
        />

        <div
          style={{
            position: 'absolute',
            left: '25.8%',
            top: '76.5%',
            width: 28,
            height: 28,
            borderRadius: '50%',
            background: `radial-gradient(circle, ${indicatorColor(pulseOk)} 0%, rgba(56,189,248,0.22) 52%, transparent 75%)`,
            boxShadow: `0 0 18px ${indicatorColor(pulseOk)}`,
            animation: `bm-heartbeat ${calm.pulseDurationSec}s ease-in-out infinite`,
          }}
        />
      </div>

      {/* Compact, transparent floating Moonlit Calm panel */}
      {showPanel && (
      <div
        style={{
          display: 'grid',
          gap: 9,
          width: 'clamp(220px, 24vw, 290px)',
          position: 'relative',
          zIndex: 2,
          padding: 14,
          borderRadius: 14,
          background: 'rgba(4, 14, 26, 0.44)',
          backdropFilter: 'blur(10px)',
          border: '1px solid rgba(125, 211, 252, 0.18)',
          boxShadow: '0 14px 36px rgba(2, 8, 20, 0.35)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <div>
            <span style={{ fontSize: 10, color: '#7dd3fc', letterSpacing: '0.07em', textTransform: 'uppercase', display: 'block' }}>
              Moonlit Calm
            </span>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 7, marginTop: 2 }}>
              <strong className="mono" style={{ fontSize: 30, color: indicatorColor(pulseOk) }}>
                {calm.calmScore !== null ? calm.calmScore : '--'}
              </strong>
              <span style={{ fontSize: 12.5, color: '#f0f9ff', fontWeight: 600 }}>{calm.calmLabel}</span>
            </div>
          </div>
          <CalmWatchDial
            displaySeconds={remaining}
            progress={watchProgress}
            accentColor={sessionActive ? '#2dd4bf' : indicatorColor(pulseOk)}
            size={68}
            unitLabel={sessionActive ? 'SEC' : 'READY'}
          />
        </div>

        <div className="gate-bar" style={{ width: '100%', height: 5 }}>
          <div
            className="gate-bar-fill"
            style={{
              width: `${sessionActive ? (elapsedSec / SESSION_DURATION_SEC) * 100 : calm.calmScore ?? 0}%`,
              background: indicatorColor(pulseOk),
            }}
          />
        </div>

        <PulseSparkline samples={bpmHistory} heartColor={indicatorColor(pulseOk)} />

        <div style={{ display: 'grid', gap: 5, fontSize: 11.5 }}>
          {[
            { label: 'Live pulse', value: bpmDisplay, ok: pulseOk },
            { label: 'Breath pace', value: breathOk ? breathDisplay : 'Warming up', ok: breathOk },
            { label: 'Stillness', value: stillOk ? `${stillSecDisplay}s` : 'Warming up', ok: stillOk },
            { label: 'Blinks (counting)', value: `${blinkCount}`, ok: blinkCount > 0 },
            { label: 'Expression', value: exprOk ? 'Smiling' : sessionActive ? 'Analyzing' : 'Neutral', ok: exprOk },
          ].map((row) => (
            <div
              key={row.label}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '5px 8px',
                borderRadius: 7,
                background: row.ok ? 'rgba(45, 212, 191, 0.12)' : 'rgba(244, 91, 105, 0.08)',
                border: `1px solid ${row.ok ? 'rgba(45, 212, 191, 0.35)' : 'rgba(244, 91, 105, 0.28)'}`,
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#cbd5e1' }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    background: indicatorColor(row.ok),
                    boxShadow: `0 0 8px ${indicatorColor(row.ok)}`,
                  }}
                />
                {row.label}
              </span>
              <span className="mono" style={{ fontWeight: 600, color: indicatorColor(row.ok), fontSize: 11 }}>
                {row.value}
              </span>
            </div>
          ))}
        </div>

        <p style={{ margin: 0, fontSize: 10, color: '#94a3b8', lineHeight: 1.3 }}>
          Live SmartSpectra wellness view — not medical advice.
        </p>
      </div>
      )}
    </div>
  );
}
