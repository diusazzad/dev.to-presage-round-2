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
      <div className="fill-light-card">
        <Sun size={22} color="#1f2937" />
        <strong>Screen fill-light active (75%)</strong>
        <p>{reason}</p>
        <button type="button" className="btn-light-stop" onClick={onStopCamera}>
          <Square size={12} />
          Stop camera
        </button>
      </div>
    </div>
  );
}
