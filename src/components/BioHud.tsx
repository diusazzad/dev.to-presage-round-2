import type { RefObject } from 'react';
import { Eye, HeartPulse, Shield, Smile, Wind } from 'lucide-react';
import { evaluateStillness } from '../domain/stillnessTracker';
import type { BioMechanicsState, BioSnapshot, PulseClockState } from '../shared/types';

interface BioHudProps {
  videoRef: RefObject<HTMLVideoElement>;
  snapshot: BioSnapshot;
  clock: PulseClockState;
  bio: BioMechanicsState;
  validationHint: string;
  errorMessage: string | null;
  cameraActive: boolean;
  cameraFps: number | null;
  packetCount: number;
  onRetryCamera: () => void;
}

export function BioHud({
  videoRef,
  snapshot,
  clock,
  bio,
  validationHint,
  errorMessage,
  cameraActive,
  cameraFps,
  packetCount,
  onRetryCamera,
}: BioHudProps) {
  const pulseText =
    snapshot.pulseBpm !== null
      ? `${Math.round(snapshot.pulseBpm)} bpm (${Math.round(snapshot.pulseConfidence)}%)`
      : 'Warming up';
  const breathText = snapshot.breathingRpm !== null ? `${snapshot.breathingRpm.toFixed(1)} rpm` : 'Warming up';
  const blinkText = snapshot.blinking ? 'Triggered' : bio.shieldCooldownMs > 0 ? 'Cooling' : 'Ready';
  const smileText = bio.feverActive ? 'Fever' : snapshot.smiling ? 'Detected' : 'Idle';
  const stillness = evaluateStillness(snapshot.pulseBpm, snapshot.pulseConfidence, snapshot.talking);
  const stillnessLabel =
    stillness.status === 'still'
      ? `${stillness.bonusMultiplier}x locked`
      : stillness.status === 'warming'
        ? 'Warming up'
        : stillness.status.charAt(0).toUpperCase() + stillness.status.slice(1);
  const isTrackingLive = stillness.status === 'still' || clock.locked || snapshot.pulseBpm !== null;
  const pipStatusTitle =
    stillness.status === 'still'
      ? 'Locked'
      : isTrackingLive
        ? 'Tracking'
        : packetCount > 0
          ? 'Warming up'
          : 'Adjust frame';
  const nativeActive = !cameraActive && packetCount > 0;
  const pipLabel = cameraActive
    ? `${cameraFps ? `${cameraFps} fps` : 'Live'} · ${packetCount} pkts`
    : nativeActive
      ? `Native Live · ${packetCount} pkts`
      : 'Waiting for stream';
  const showActionableHint =
    validationHint &&
    validationHint !== 'Signal locked — tracking live metrics.' &&
    validationHint !== 'Enable your camera to begin sensing.';
  const pipStatusSub = showActionableHint
    ? validationHint
    : stillness.status === 'still'
      ? 'Steady biometric lock'
      : isTrackingLive
        ? 'Hold steady to lock'
        : 'Keep face centered & lit';

  return (
    <aside className="telemetry-rail" aria-label="Live sensor signals">
      <div className="pip-frame">
        <video ref={videoRef} className="pip-video" muted playsInline autoPlay />
        {nativeActive && (
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: '14% 28% 18%',
              borderRadius: '50%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 4,
              color: '#e2e8f0',
              fontSize: 10,
              lineHeight: 1.25,
              textAlign: 'center',
              padding: 10,
              pointerEvents: 'none',
            }}
          >
            <strong style={{ color: stillness.status === 'still' ? '#2dd4bf' : '#f59e0b', fontSize: 10 }}>
              {pipStatusTitle}
            </strong>
            <span>{pipStatusSub}</span>
          </div>
        )}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: '14% 28% 18%',
            borderRadius: '50%',
            border:
              stillness.status === 'still'
                ? '2px solid rgba(45, 212, 191, 0.85)'
                : '2px dashed rgba(245, 158, 11, 0.7)',
            pointerEvents: 'none',
          }}
        />
        <span className="pip-caption mono">{pipLabel}</span>
      </div>

      <div className="signal-table">
        <div className="signal-row">
          <span className="signal-label">
            <HeartPulse size={15} color="#f45b69" />
            Pulse
          </span>
          <span className="signal-val">{pulseText}</span>
        </div>

        <div className={`signal-row ${stillness.status === 'still' ? 'active-mint' : ''}`}>
          <span className="signal-label">
            <Shield size={15} color="#2dd4bf" />
            Stillness
          </span>
          <span className="signal-val">{stillnessLabel}</span>
        </div>

        <div className={`signal-row ${bio.slowMoActive ? 'active-cyan' : ''}`}>
          <span className="signal-label">
            <Wind size={15} color="#38bdf8" />
            Breathing
          </span>
          <span className="signal-val">{bio.slowMoActive ? 'Slow-mo' : breathText}</span>
        </div>

        <div className={`signal-row ${bio.shieldFlashMs > 0 ? 'active-mint' : ''}`}>
          <span className="signal-label">
            <Eye size={15} color="#2dd4bf" />
            Blink shield
          </span>
          <span className="signal-val">{blinkText}</span>
        </div>

        <div className={`signal-row ${bio.feverActive ? 'active-amber' : ''}`}>
          <span className="signal-label">
            <Smile size={15} color="#f59e0b" />
            Expression
          </span>
          <span className="signal-val">{smileText}</span>
        </div>

        <div className="signal-row">
          <span className="signal-label">
            <Shield size={15} color="#8e9ab0" />
            Beat clock
          </span>
          <span className="signal-val">{clock.locked ? `${Math.round(clock.activeBpm)} bpm` : 'Waiting'}</span>
        </div>
      </div>

      {errorMessage ? (
        <div className="hint-box hint-error" role="alert">
          <div>{errorMessage}</div>
          <button
            type="button"
            className="btn-ghost"
            style={{ marginTop: 8, width: '100%', justifyContent: 'center' }}
            onClick={onRetryCamera}
          >
            Retry camera
          </button>
        </div>
      ) : (
        <div className="hint-box">{validationHint}</div>
      )}

      <div className="key-legend">
        <div>
          Hit notes with <span className="keycap">A</span> <span className="keycap">S</span>{' '}
          <span className="keycap">D</span> or arrows.
        </div>
        <div>
          Blink or press <span className="keycap">Space</span> to parry nearby notes. Take slow
          breaths to earn Slow-Mo.
        </div>
      </div>
    </aside>
  );
}
