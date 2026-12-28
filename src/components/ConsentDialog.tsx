import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Camera, Eye, EyeOff, Lock, ShieldCheck, Smile, Wind } from 'lucide-react';

interface ConsentDialogProps {
  open: boolean;
  telemetryEnabled: boolean;
  onAccept: () => void;
  onDecline: () => void;
}

export function ConsentDialog({ open, telemetryEnabled, onAccept, onDecline }: ConsentDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState<0 | 1>(0);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setStep(0);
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
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
        <span style={{ fontSize: 12, color: '#94a3b8' }}>Step {step + 1} of 2</span>
        <div style={{ display: 'flex', gap: 6 }}>
          {[0, 1].map((idx) => (
            <span
              key={idx}
              style={{
                width: idx === step ? 18 : 6,
                height: 6,
                borderRadius: 99,
                background: idx === step ? '#2dd4bf' : 'rgba(142, 154, 176, 0.35)',
                transition: 'width 0.2s ease',
              }}
            />
          ))}
        </div>
      </div>

      {step === 0 ? (
        <>
          <h1 id="consent-title">Before the camera turns on</h1>
          <p>
            CardiacBeat reads live pulse, breathing, blink, and expression signals through the
            Presage SmartSpectra SDK to drive your 60-second calm check and wellness report.
          </p>

          <ul className="privacy-list">
            <li>
              <Lock size={16} color="#2dd4bf" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                <strong>On-device processing.</strong> Video frames are analyzed locally and are
                never saved, recorded, or uploaded by CardiacBeat.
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
            Entertainment and SDK demonstration only. CardiacBeat is not a medical device and does
            not diagnose, treat, or provide health advice.
          </p>

          <div className="modal-actions">
            <button type="button" className="btn-ghost" onClick={onDecline}>
              Exit
            </button>
            <button type="button" className="btn-primary" onClick={() => setStep(1)}>
              Next
              <ArrowRight size={15} />
            </button>
          </div>
        </>
      ) : (
        <>
          <h1 id="consent-title">How the 60s calm check works</h1>
          <p>
            Before your session begins, a quick live calibration verifies your face, lighting, and
            pulse lock so you can relax and watch your live signals calmly.
          </p>

          <ul className="privacy-list">
            <li>
              <Camera size={16} color="#2dd4bf" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                <strong>Sit comfortably &amp; face forward:</strong> Keep your face centered in
                even front light and your chest slightly visible.
              </span>
            </li>
            <li>
              <Wind size={16} color="#38bdf8" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                <strong>Breathe slowly:</strong> The moon aura and ambient soundscape gently follow
                your live breathing pace.
              </span>
            </li>
            <li>
              <Eye size={16} color="#2dd4bf" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                <strong>Live blink &amp; stillness tracking:</strong> Blink naturally while staying
                still — both are tracked for your 60-second summary.
              </span>
            </li>
            <li>
              <Smile size={16} color="#f59e0b" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                <strong>Auto camera off:</strong> At <span className="mono">00:00</span>, the
                camera stops automatically and shows your pulse trend graph &amp; wellness notes.
              </span>
            </li>
          </ul>

          <div className="modal-actions">
            <button type="button" className="btn-ghost" onClick={() => setStep(0)}>
              <ArrowLeft size={15} />
              Back
            </button>
            <button type="button" className="btn-primary" onClick={onAccept}>
              <Camera size={16} />
              Enable camera and begin
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
