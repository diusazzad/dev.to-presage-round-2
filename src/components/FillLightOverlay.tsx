import { Sun, Square } from 'lucide-react';

interface FillLightOverlayProps {
  visible: boolean;
  reason: string;
  onStopCamera: () => void;
}

/**
 * Automatic 75% screen warm-white fill-light overlay to illuminate the player's
 * face when SmartSpectra reports missing face or low lighting.
 */
export function FillLightOverlay({ visible, reason, onStopCamera }: FillLightOverlayProps) {
  if (!visible) return null;

  return (
    <div className="fill-light-overlay" role="status" aria-live="polite">
      <div className="fill-light-rail left" aria-hidden="true" />
      <div className="fill-light-rail right" aria-hidden="true" />
      <div className="fill-light-card">
        <Sun size={16} color="#b45309" style={{ flexShrink: 0 }} />
        <strong>Fill-light on</strong>
        <p>{reason}</p>
        <button type="button" className="btn-light-stop" onClick={onStopCamera}>
          <Square size={11} />
          Stop camera
        </button>
      </div>
    </div>
  );
}
