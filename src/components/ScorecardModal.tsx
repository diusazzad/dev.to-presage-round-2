import { useEffect, useRef } from 'react';
import { RotateCcw, Square } from 'lucide-react';
import type { RunSummary } from '../shared/types';

interface ScorecardModalProps {
  summary: RunSummary | null;
  onReplay: () => void;
  onStopCamera: () => void;
}

export function ScorecardModal({ summary, onReplay, onStopCamera }: ScorecardModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (summary && !dialog.open) {
      dialog.showModal();
    } else if (!summary && dialog.open) {
      dialog.close();
    }
  }, [summary]);

  if (!summary) return null;

  const bpmRange =
    summary.minBpm !== null && summary.maxBpm !== null
      ? `${summary.minBpm}–${summary.maxBpm} bpm`
      : 'No locked samples';
  const pulseMissing = summary.minBpm === null || summary.maxBpm === null;
  const hrvMissing = summary.latestHrvRmssd === null;
  const missingBiometricsNote =
    pulseMissing && hrvMissing
      ? 'Pulse & HRV stayed unavailable because no steady face lock was captured. Try brighter front lighting, keep your face centered, and hold still during the run.'
      : hrvMissing
        ? 'Live pulse locked normally, but HRV (RMSSD) needed a longer steady face lock during this run.'
        : pulseMissing
          ? 'Live pulse range had no locked samples during this run. Keep your face centered and steady.'
          : null;

  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby="scorecard-title"
      onCancel={(e) => {
        e.preventDefault();
        onReplay();
      }}
    >
      <h2 id="scorecard-title">Run complete</h2>

      <div className="rank-display">
        <div>
          <span style={{ display: 'block', fontSize: 12, color: '#8e9ab0' }}>Final score</span>
          <strong className="mono" style={{ fontSize: 28 }}>
            {summary.score}
          </strong>
        </div>
        <div className="rank-letter">{summary.rank}</div>
      </div>

      <div className="stat-grid">
        <div className="stat-cell">
          <span>Accuracy</span>
          <strong>{summary.accuracyPct}%</strong>
        </div>
        <div className="stat-cell">
          <span>Max combo</span>
          <strong>{summary.maxCombo}</strong>
        </div>
        <div className="stat-cell">
          <span>Live pulse range</span>
          <strong>{bpmRange}</strong>
        </div>
        <div className="stat-cell">
          <span>HRV (RMSSD)</span>
          <strong>{summary.latestHrvRmssd !== null ? `${summary.latestHrvRmssd.toFixed(1)} ms` : 'Unavailable'}</strong>
        </div>
        <div className="stat-cell">
          <span>Slow-mo</span>
          <strong>{summary.slowMoActivations}</strong>
        </div>
        <div className="stat-cell">
          <span>Shield</span>
          <strong>{summary.shieldTriggers}</strong>
        </div>
        <div className="stat-cell">
          <span>Fever</span>
          <strong>{summary.feverActivations}</strong>
        </div>
        <div className="stat-cell">
          <span>Misses</span>
          <strong>{summary.missCount}</strong>
        </div>
      </div>

      {missingBiometricsNote && (
        <p className="disclaimer" style={{ color: '#f59e0b' }}>
          {missingBiometricsNote}
        </p>
      )}

      <p className="disclaimer">
        Metrics above reflect only live SmartSpectra packets captured during this run. No video or
        biometric history is stored on disk.
      </p>

      <div className="modal-actions">
        <button type="button" className="btn-ghost btn-danger" onClick={onStopCamera}>
          <Square size={14} />
          Stop camera
        </button>
        <button type="button" className="btn-primary" onClick={onReplay}>
          <RotateCcw size={15} />
          Play again
        </button>
      </div>
    </dialog>
  );
}
