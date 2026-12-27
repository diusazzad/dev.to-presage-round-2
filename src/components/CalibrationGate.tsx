import { CheckCircle2, Circle, AlertCircle } from 'lucide-react';
import { START_GATE_REQUIRED_MS } from '../domain/signalGate';

interface CalibrationGateProps {
  packetCount: number;
  faceOk: boolean;
  pulseBpm: number | null;
  breathingRpm: number | null;
  validationHint: string;
  readyProgressMs: number;
}

interface GateCheck {
  id: string;
  label: string;
  passed: boolean;
  action: string;
}

export function CalibrationGate({
  packetCount,
  faceOk,
  pulseBpm,
  breathingRpm,
  validationHint,
  readyProgressMs,
}: CalibrationGateProps) {
  const streamReady = packetCount > 0;
  const pulseReady = pulseBpm !== null;
  const breathReady = breathingRpm !== null;

  const checks: GateCheck[] = [
    {
      id: 'stream',
      label: streamReady ? `SDK stream live (${packetCount} pkts)` : 'SDK stream live',
      passed: streamReady,
      action: 'Waiting for SmartSpectra packets. Check camera access or internet connection.',
    },
    {
      id: 'face',
      label: 'Face centered & lit',
      passed: faceOk,
      action: validationHint || 'Center your face in front of steady lighting.',
    },
    {
      id: 'pulse',
      label: pulseReady ? `Pulse locked (${Math.round(pulseBpm)} bpm)` : 'Live pulse lock',
      passed: pulseReady,
      action: 'Hold your head still and face forward for ~10s so pulse stabilizes.',
    },
    {
      id: 'breath',
      label: breathReady ? `Breathing (${breathingRpm.toFixed(1)} rpm)` : 'Breathing signal (optional)',
      passed: breathReady,
      action: 'Angle the camera slightly down so your chest is visible.',
    },
  ];

  const gateSec = (readyProgressMs / 1000).toFixed(1);
  const reqSec = (START_GATE_REQUIRED_MS / 1000).toFixed(1);
  const gatePct = Math.min(100, (readyProgressMs / START_GATE_REQUIRED_MS) * 100);
  const nextBlocker = checks.find((c) => c.id !== 'breath' && !c.passed);

  return (
    <div className="arena-overlay" style={{ maxWidth: 460 }}>
      <h2>Live calibration check</h2>
      <p style={{ marginBottom: 14 }}>
        The game starts automatically once your live signal stays locked for{' '}
        <span className="mono">{reqSec}s</span> — so you can focus 100% on playing.
      </p>

      <ul
        style={{
          listStyle: 'none',
          padding: 0,
          margin: '0 0 14px',
          width: '100%',
          display: 'grid',
          gap: 8,
          textAlign: 'left',
        }}
      >
        {checks.map((check) => {
          const isOptional = check.id === 'breath';
          return (
            <li
              key={check.id}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 10,
                padding: '8px 12px',
                borderRadius: 8,
                background: check.passed ? 'rgba(45, 212, 191, 0.1)' : 'rgba(255, 255, 255, 0.04)',
                border: check.passed
                  ? '1px solid rgba(45, 212, 191, 0.35)'
                  : '1px solid rgba(142, 154, 176, 0.2)',
                fontSize: 13,
              }}
            >
              {check.passed ? (
                <CheckCircle2 size={16} color="#2dd4bf" style={{ flexShrink: 0, marginTop: 2 }} />
              ) : isOptional ? (
                <Circle size={16} color="#8e9ab0" style={{ flexShrink: 0, marginTop: 2 }} />
              ) : (
                <AlertCircle size={16} color="#f59e0b" style={{ flexShrink: 0, marginTop: 2 }} />
              )}
              <div>
                <div style={{ color: '#edf1f7', fontWeight: 600 }}>{check.label}</div>
                {!check.passed && (
                  <div style={{ color: '#94a3b8', fontSize: 12, marginTop: 2 }}>{check.action}</div>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <div
        className="gate-bar"
        role="progressbar"
        aria-valuenow={Math.round(gatePct)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="gate-bar-fill" style={{ width: `${gatePct}%` }} />
      </div>
      <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 8 }}>
        {nextBlocker ? (
          nextBlocker.action
        ) : (
          <span className="mono" style={{ color: '#2dd4bf' }}>
            All required checks passed — locking in {gateSec}s / {reqSec}s
          </span>
        )}
      </div>
    </div>
  );
}
