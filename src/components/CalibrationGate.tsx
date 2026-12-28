import { CheckCircle2, Circle, AlertCircle } from 'lucide-react';
import { START_GATE_REQUIRED_MS } from '../domain/signalGate';
import { CalmWatchDial } from './CalmWatchDial';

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
      label: streamReady ? `SDK stream (${packetCount} pkts)` : 'SDK stream',
      passed: streamReady,
      action: 'Waiting for SmartSpectra packets.',
    },
    {
      id: 'face',
      label: 'Face centered & lit',
      passed: faceOk,
      action: validationHint || 'Center your face in steady light.',
    },
    {
      id: 'pulse',
      label: pulseReady ? `Pulse (${Math.round(pulseBpm)} bpm)` : 'Live pulse lock',
      passed: pulseReady,
      action: 'Hold still ~10s to stabilize.',
    },
    {
      id: 'breath',
      label: breathReady ? `Breath (${breathingRpm.toFixed(1)} rpm)` : 'Breath (optional)',
      passed: breathReady,
      action: 'Keep chest slightly visible.',
    },
  ];

  const gateSec = (readyProgressMs / 1000).toFixed(1);
  const reqSec = (START_GATE_REQUIRED_MS / 1000).toFixed(1);
  const gatePct = Math.min(100, (readyProgressMs / START_GATE_REQUIRED_MS) * 100);
  const nextBlocker = checks.find((c) => c.id !== 'breath' && !c.passed);

  return (
    <div
      className="arena-overlay"
      style={{
        inset: 'auto',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        width: 'min(320px, 86vw)',
        height: 'auto',
        padding: '16px 18px',
        borderRadius: 14,
        background: 'rgba(4, 14, 26, 0.78)',
        backdropFilter: 'blur(12px)',
        border: '1px solid rgba(125, 211, 252, 0.24)',
        boxShadow: '0 16px 40px rgba(2, 8, 20, 0.55)',
        zIndex: 10,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: 12, marginBottom: 10 }}>
        <div style={{ textAlign: 'left' }}>
          <div style={{ fontSize: 10, color: '#7dd3fc', letterSpacing: '0.07em', textTransform: 'uppercase' }}>
            Live Calibration
          </div>
          <h2 style={{ fontSize: 15.5, margin: '3px 0 4px' }}>Preparing 60s calm check</h2>
          <p style={{ fontSize: 11, margin: 0, color: '#cbd5e1', lineHeight: 1.35 }}>
            Hold steady <span className="mono">{reqSec}s</span> to start the 60s watch.
          </p>
        </div>
        <CalmWatchDial
          displaySeconds={readyProgressMs / 1000}
          progress={readyProgressMs / START_GATE_REQUIRED_MS}
          accentColor={nextBlocker ? '#f45b69' : '#2dd4bf'}
          size={66}
          unitLabel="LOCK"
        />
      </div>

      <ul
        style={{
          listStyle: 'none',
          padding: 0,
          margin: '0 0 10px',
          width: '100%',
          display: 'grid',
          gap: 6,
          textAlign: 'left',
        }}
      >
        {checks.map((check) => {
          const isOptional = check.id === 'breath';
          const borderColor = check.passed
            ? 'rgba(45, 212, 191, 0.4)'
            : isOptional
              ? 'rgba(142, 154, 176, 0.2)'
              : 'rgba(244, 91, 105, 0.35)';
          const bgColor = check.passed
            ? 'rgba(45, 212, 191, 0.1)'
            : isOptional
              ? 'rgba(255, 255, 255, 0.03)'
              : 'rgba(244, 91, 105, 0.08)';
          return (
            <li
              key={check.id}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 8,
                padding: '6px 9px',
                borderRadius: 8,
                background: bgColor,
                border: `1px solid ${borderColor}`,
                fontSize: 12,
              }}
            >
              {check.passed ? (
                <CheckCircle2 size={14} color="#2dd4bf" style={{ flexShrink: 0, marginTop: 2 }} />
              ) : isOptional ? (
                <Circle size={14} color="#8e9ab0" style={{ flexShrink: 0, marginTop: 2 }} />
              ) : (
                <AlertCircle size={14} color="#f45b69" style={{ flexShrink: 0, marginTop: 2 }} />
              )}
              <div>
                <div style={{ color: '#edf1f7', fontWeight: 600, fontSize: 11.5 }}>{check.label}</div>
                {!check.passed && (
                  <div style={{ color: '#94a3b8', fontSize: 10.5, marginTop: 1 }}>{check.action}</div>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <div
        className="gate-bar"
        style={{ width: '100%', height: 6 }}
        role="progressbar"
        aria-valuenow={Math.round(gatePct)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="gate-bar-fill"
          style={{ width: `${gatePct}%`, background: nextBlocker ? '#f45b69' : '#2dd4bf' }}
        />
      </div>
      <div style={{ fontSize: 10.5, color: '#94a3b8', marginTop: 6 }}>
        {nextBlocker ? (
          nextBlocker.action
        ) : (
          <span className="mono" style={{ color: '#2dd4bf' }}>
            Locked — starting {gateSec}s / {reqSec}s
          </span>
        )}
      </div>
    </div>
  );
}
