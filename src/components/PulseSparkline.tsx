interface PulseSparklineProps {
  samples: number[];
  heartColor: string;
}

export function PulseSparkline({ samples, heartColor }: PulseSparklineProps) {
  const width = 300;
  const height = 76;
  const pad = 8;

  if (samples.length < 2) {
    return (
      <div
        style={{
          padding: '12px 14px',
          borderRadius: 10,
          background: 'rgba(10, 19, 32, 0.72)',
          border: '1px solid rgba(125, 211, 252, 0.16)',
          fontSize: 12,
          color: '#94a3b8',
          textAlign: 'center',
        }}
      >
        Live pulse curve appears once 2+ steady readings lock...
      </div>
    );
  }

  const minVal = Math.min(...samples);
  const maxVal = Math.max(...samples);
  const span = Math.max(4, maxVal - minVal);
  const stepX = (width - pad * 2) / Math.max(1, samples.length - 1);

  const coords = samples.map((v, i) => {
    const x = pad + i * stepX;
    const y = height - pad - ((v - minVal) / span) * (height - pad * 2);
    return { x, y };
  });

  const linePath = coords.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${height - pad} L${coords[0].x.toFixed(1)},${height - pad} Z`;
  const first = Math.round(samples[0]);
  const latest = Math.round(samples[samples.length - 1]);
  const delta = latest - first;
  const deltaLabel = delta === 0 ? 'Steady' : delta < 0 ? `${delta} bpm calmer` : `+${delta} bpm`;
  const lastPt = coords[coords.length - 1];

  return (
    <div
      style={{
        padding: '10px 12px',
        borderRadius: 10,
        background: 'rgba(10, 19, 32, 0.74)',
        border: '1px solid rgba(125, 211, 252, 0.2)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
        <span style={{ fontSize: 11, color: '#94a3b8', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
          Live Pulse Trend
        </span>
        <span className="mono" style={{ fontSize: 11, color: delta <= 0 ? '#2dd4bf' : '#f59e0b' }}>
          {first} → {latest} bpm ({deltaLabel})
        </span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" height={height} role="img" aria-label="Live pulse sparkline graph">
        <defs>
          <linearGradient id="mlSparkFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={heartColor} stopOpacity="0.38" />
            <stop offset="100%" stopColor={heartColor} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill="url(#mlSparkFill)" />
        <path d={linePath} fill="none" stroke={heartColor} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={lastPt.x} cy={lastPt.y} r="3.6" fill="#f0f9ff" stroke={heartColor} strokeWidth="1.8" />
      </svg>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, color: '#64748b' }} className="mono">
        <span>Low {Math.round(minVal)} bpm</span>
        <span>High {Math.round(maxVal)} bpm</span>
      </div>
    </div>
  );
}
