import { computeCalmMetrics } from '../domain/calmScore';
import { evaluateStillness } from '../domain/stillnessTracker';
import type { BioSnapshot, PulseClockState } from '../shared/types';

interface BioMirrorProps {
  snapshot: BioSnapshot;
  clock: PulseClockState;
}

export function BioMirror({ snapshot, clock }: BioMirrorProps) {
  const stillness = evaluateStillness(snapshot.pulseBpm, snapshot.pulseConfidence, snapshot.talking);
  const calm = computeCalmMetrics(snapshot, clock, stillness);
  const bpmDisplay =
    snapshot.pulseBpm !== null
      ? `${Math.round(snapshot.pulseBpm)} bpm`
      : clock.locked
        ? `${Math.round(clock.activeBpm)} bpm`
        : 'Warming up';
  const breathDisplay = snapshot.breathingRpm !== null ? `${snapshot.breathingRpm.toFixed(1)} rpm` : 'Warming up';

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'minmax(260px, 1.1fr) minmax(240px, 0.9fr)',
        gap: 24,
        alignItems: 'center',
        width: '100%',
        height: '100%',
        padding: '28px 36px',
        background: 'radial-gradient(circle at 35% 45%, rgba(45, 212, 191, 0.08), #0c1118 65%)',
      }}
    >
      <style>{`
        @keyframes bm-heartbeat {
          0%, 100% { transform: scale(1); opacity: 0.9; }
          18% { transform: scale(1.16); opacity: 1; }
          32% { transform: scale(1.03); opacity: 0.94; }
        }
        @keyframes bm-breathe {
          0%, 100% { transform: scale(0.95); opacity: 0.52; }
          50% { transform: scale(1.07); opacity: 0.88; }
        }
        @keyframes bm-halo {
          0%, 100% { opacity: 0.35; }
          50% { opacity: 0.72; }
        }
      `}</style>

      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', position: 'relative' }}>
        <svg viewBox="0 0 260 360" width="260" height="360" role="img" aria-label="Translucent bio-mirror silhouette">
          <defs>
            <radialGradient id="bmHeartGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={calm.heartColor} stopOpacity="0.95" />
              <stop offset="65%" stopColor={calm.heartColor} stopOpacity="0.28" />
              <stop offset="100%" stopColor={calm.heartColor} stopOpacity="0" />
            </radialGradient>
            <linearGradient id="bmBodyGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#2dd4bf" stopOpacity="0.06" />
            </linearGradient>
          </defs>

          <circle
            cx="130"
            cy="64"
            r="54"
            fill="none"
            stroke={stillness.status === 'still' || snapshot.smiling ? '#2dd4bf' : '#38bdf8'}
            strokeWidth="1.5"
            strokeDasharray="4 6"
            style={{ animation: 'bm-halo 4s ease-in-out infinite' }}
          />

          <circle cx="130" cy="64" r="34" fill="url(#bmBodyGrad)" stroke="rgba(148, 163, 184, 0.35)" strokeWidth="1.5" />

          <path
            d="M84 114 C96 104, 164 104, 176 114 L198 205 C200 222, 184 236, 170 232 L166 320 L94 320 L90 232 C76 236, 60 222, 62 205 Z"
            fill="url(#bmBodyGrad)"
            stroke="rgba(148, 163, 184, 0.32)"
            strokeWidth="1.5"
          />

          <g
            style={{
              transformOrigin: '130px 186px',
              animation: `bm-breathe ${calm.breathDurationSec}s ease-in-out infinite`,
            }}
          >
            <ellipse cx="105" cy="186" rx="24" ry="42" fill="rgba(56, 189, 248, 0.18)" stroke="rgba(56, 189, 248, 0.65)" strokeWidth="1.5" />
            <ellipse cx="155" cy="186" rx="24" ry="42" fill="rgba(56, 189, 248, 0.18)" stroke="rgba(56, 189, 248, 0.65)" strokeWidth="1.5" />
          </g>

          <g stroke="rgba(148, 163, 184, 0.22)" strokeWidth="1.2" fill="none">
            <path d="M92 148 Q130 162 168 148" />
            <path d="M88 172 Q130 186 172 172" />
            <path d="M90 196 Q130 210 170 196" />
            <path d="M94 220 Q130 232 166 220" />
          </g>

          <g
            style={{
              transformOrigin: '138px 182px',
              animation: `bm-heartbeat ${calm.pulseDurationSec}s ease-in-out infinite`,
            }}
          >
            <circle cx="138" cy="182" r="34" fill="url(#bmHeartGlow)" />
            <path
              d="M138 197 C124 186, 120 174, 129 167 C134 163, 138 167, 138 171 C138 167, 142 163, 147 167 C156 174, 152 186, 138 197 Z"
              fill={calm.heartColor}
            />
          </g>
        </svg>
      </div>

      <div style={{ display: 'grid', gap: 14, maxWidth: 340 }}>
        <div>
          <span style={{ fontSize: 12, color: '#94a3b8', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
            Live Calm Rating
          </span>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 4 }}>
            <strong className="mono" style={{ fontSize: 42, color: calm.heartColor }}>
              {calm.calmScore !== null ? calm.calmScore : '--'}
            </strong>
            <span style={{ fontSize: 15, color: '#edf1f7', fontWeight: 600 }}>{calm.calmLabel}</span>
          </div>
          <div className="gate-bar" style={{ width: '100%', marginTop: 8 }}>
            <div
              className="gate-bar-fill"
              style={{
                width: `${calm.calmScore ?? 0}%`,
                background: calm.heartColor,
              }}
            />
          </div>
        </div>

        <div className="signal-table">
          <div className="signal-row">
            <span className="signal-label">Live pulse</span>
            <span className="signal-val" style={{ color: calm.heartColor }}>{bpmDisplay}</span>
          </div>
          <div className="signal-row">
            <span className="signal-label">Breath pace</span>
            <span className="signal-val">{snapshot.breathingRpm !== null ? `${breathDisplay} · ${calm.breathLabel}` : 'Warming up'}</span>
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

        <p className="disclaimer">
          Artistic wellness visualization driven by live SmartSpectra signals — not medical imaging
          or health advice. Sit calmly and breathe slowly to raise your calm rating.
        </p>
      </div>
    </div>
  );
}
