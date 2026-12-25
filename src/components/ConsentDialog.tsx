import { useEffect, useRef } from 'react';
import { Camera, EyeOff, Lock, ShieldCheck } from 'lucide-react';

interface ConsentDialogProps {
  open: boolean;
  telemetryEnabled: boolean;
  onAccept: () => void;
  onDecline: () => void;
}

export function ConsentDialog({ open, telemetryEnabled, onAccept, onDecline }: ConsentDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby="consent-title"
      onCancel={(e) => {
        e.preventDefault();
        onDecline();
      }}
    >
      <h1 id="consent-title">Before the camera turns on</h1>
      <p>
        CardiacBeat reads live pulse, breathing, blink, and expression signals through the
        Presage SmartSpectra SDK to drive the game beat and abilities.
      </p>

      <ul className="privacy-list">
        <li>
          <Lock size={16} color="#2dd4bf" style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            <strong>On-device processing.</strong> Video frames are analyzed locally and are never
            saved, recorded, or uploaded by CardiacBeat.
          </span>
        </li>
        <li>
          <EyeOff size={16} color="#38bdf8" style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            <strong>
              {telemetryEnabled ? 'SDK telemetry enabled by .env.' : 'No telemetry or storage.'}
            </strong>{' '}
            {telemetryEnabled
              ? 'ENABLE_SDK_TELEMETRY=true is active in your .env file. Set it to false to opt out.'
              : 'SDK usage telemetry is disabled and rolling buffers live only in memory until you click Stop camera.'}
          </span>
        </li>
        <li>
          <ShieldCheck size={16} color="#f59e0b" style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            <strong>API authentication only.</strong> The SDK checks your Presage API key online
            at session start to validate credits.
          </span>
        </li>
      </ul>

      <p className="disclaimer">
        Entertainment and SDK demonstration only. CardiacBeat is not a medical device and does not
        diagnose, treat, or provide health advice.
      </p>

      <div className="modal-actions">
        <button type="button" className="btn-ghost" onClick={onDecline}>
          Keep camera off
        </button>
        <button type="button" className="btn-primary" onClick={onAccept}>
          <Camera size={16} />
          Enable camera and play
        </button>
      </div>
    </dialog>
  );
}
