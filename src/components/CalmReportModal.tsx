import { useEffect, useRef } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { PulseSparkline } from './PulseSparkline';

export interface CalmSessionReport {
  startedAtIso: string;
  endedAtIso: string;
  durationSec: number;
  finalCalmScore: number | null;
  peakCalmScore: number | null;
  bpmSamples: number[];
  startBpm: number | null;
  endBpm: number | null;
  minBpm: number | null;
  maxBpm: number | null;
  avgBreathRpm: number | null;
  blinkCount: number;
  stillSeconds: number;
  focusPct: number;
  smilingPct: number;
  latestHrvRmssd: number | null;
}

interface CalmReportModalProps {
  report: CalmSessionReport | null;
  onNewSession: () => void;
  onClose: () => void;
}

function buildWellnessTips(report: CalmSessionReport): string[] {
  const tips: string[] = [];
  if (report.startBpm !== null && report.endBpm !== null) {
    const roundedDiff = Math.round(report.startBpm) - Math.round(report.endBpm);
    if (roundedDiff > 0) {
      tips.push(`Nice pace — your pulse eased by ${roundedDiff} bpm during the session.`);
    }
  }
  if (report.stillSeconds < 25) {
    tips.push('Try resting your elbows and keeping your head steady for a longer stillness lock.');
  } else {
    tips.push(`Steady posture for ${Math.round(report.stillSeconds)}s — great for clean optical signal capture.`);
  }
  if (report.avgBreathRpm !== null && report.avgBreathRpm > 15) {
    tips.push('For a calmer reading next round, try slowing your exhale (4s in, 6s out).');
  }
  if (report.latestHrvRmssd === null) {
    tips.push('HRV (RMSSD) needs a longer uninterrupted lock — brighter even front light helps.');
  }
  return tips.slice(0, 3);
}

export function CalmReportModal({ report, onNewSession, onClose }: CalmReportModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (report && !dialog.open) {
      dialog.showModal();
    } else if (!report && dialog.open) {
      dialog.close();
    }
  }, [report]);

  if (!report) return null;

  const delta =
    report.startBpm !== null && report.endBpm !== null ? Math.round(report.endBpm - report.startBpm) : null;
  const heartColor = delta !== null && delta <= 0 ? '#2dd4bf' : '#38bdf8';
  const stillPct = Math.min(100, Math.round((report.stillSeconds / Math.max(1, report.durationSec)) * 100));
  const tips = buildWellnessTips(report);
  const fmtTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    } catch {
      return iso;
    }
  };
  const expressionSummary =
    report.smilingPct >= 30
      ? `Positive / smiling (${report.smilingPct}%)`
      : report.smilingPct > 0
        ? `Mostly neutral, brief smiles (${report.smilingPct}%)`
        : 'Neutral & relaxed';

  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby="calm-report-title"
      style={{ maxWidth: 540, padding: '18px 20px' }}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div style={{ fontSize: 10.5, color: '#7dd3fc', letterSpacing: '0.07em', textTransform: 'uppercase' }}>
        60-Second Session Complete · Camera Stopped
      </div>
      <h2 id="calm-report-title" style={{ marginTop: 4, marginBottom: 4 }}>Moonlit Calm Report</h2>
      <div className="mono" style={{ fontSize: 11, color: '#94a3b8', marginBottom: 10 }}>
        {fmtTime(report.startedAtIso)} → {fmtTime(report.endedAtIso)} · {report.durationSec}s session
      </div>

      <div className="rank-display" style={{ marginBottom: 12 }}>
        <div>
          <span style={{ display: 'block', fontSize: 11.5, color: '#8e9ab0' }}>Calm rating (final / peak)</span>
          <strong className="mono" style={{ fontSize: 28, color: heartColor }}>
            {report.finalCalmScore ?? '--'}{' '}
            <span style={{ fontSize: 15, color: '#94a3b8' }}>/ {report.peakCalmScore ?? '--'}</span>
          </strong>
        </div>
        <div style={{ textAlign: 'right' }}>
          <span style={{ display: 'block', fontSize: 11.5, color: '#8e9ab0' }}>Pulse range</span>
          <strong className="mono" style={{ fontSize: 16, color: '#f0f9ff' }}>
            {report.minBpm !== null && report.maxBpm !== null
              ? `${Math.round(report.minBpm)}–${Math.round(report.maxBpm)} bpm`
              : 'No locked samples'}
          </strong>
        </div>
      </div>

      <div style={{ marginBottom: 12 }}>
        <PulseSparkline samples={report.bpmSamples} heartColor={heartColor} />
      </div>

      <div className="stat-grid">
        <div className="stat-cell">
          <span>Blinks counted</span>
          <strong>{report.blinkCount}</strong>
        </div>
        <div className="stat-cell">
          <span>Stillness time</span>
          <strong>
            {Math.round(report.stillSeconds)}s ({stillPct}%)
          </strong>
        </div>
        <div className="stat-cell">
          <span>Focus index (est.)</span>
          <strong>{report.focusPct}%</strong>
        </div>
        <div className="stat-cell">
          <span>Avg breath pace</span>
          <strong>{report.avgBreathRpm !== null ? `${report.avgBreathRpm.toFixed(1)} rpm` : 'Unavailable'}</strong>
        </div>
        <div className="stat-cell">
          <span>HRV (RMSSD)</span>
          <strong>{report.latestHrvRmssd !== null ? `${report.latestHrvRmssd.toFixed(1)} ms` : 'Unavailable'}</strong>
        </div>
        <div className="stat-cell" style={{ gridColumn: '1 / -1' }}>
          <span>Expression profile</span>
          <strong>{expressionSummary}</strong>
        </div>
      </div>

      <div
        style={{
          marginTop: 12,
          padding: '10px 12px',
          borderRadius: 10,
          background: 'rgba(45, 212, 191, 0.08)',
          border: '1px solid rgba(45, 212, 191, 0.25)',
          fontSize: 12,
          color: '#cbd5e1',
          lineHeight: 1.45,
        }}
      >
        <strong style={{ color: '#2dd4bf', display: 'block', marginBottom: 4 }}>Improvement notes</strong>
        <ul style={{ margin: 0, paddingLeft: 16, display: 'grid', gap: 3 }}>
          {tips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </div>

      <p className="disclaimer" style={{ marginTop: 10 }}>
        Camera automatically turned off at 00:00. Metrics reflect only live SmartSpectra packets
        captured in memory during this session — not medical advice.
      </p>

      <div className="modal-actions">
        <button type="button" className="btn-ghost" onClick={onClose}>
          <X size={14} />
          Close
        </button>
        <button type="button" className="btn-primary" onClick={onNewSession}>
          <RotateCcw size={15} />
          Start new 60s session
        </button>
      </div>
    </dialog>
  );
}
