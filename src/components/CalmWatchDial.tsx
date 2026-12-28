interface CalmWatchDialProps {
  /** Remaining or current seconds value shown inside the dial. */
  displaySeconds: number;
  /** Progress ratio in [0..1]. For countdown, 1 = full, 0 = empty. */
  progress: number;
  /** Accent color (teal when locked/active, coral when calibrating). */
  accentColor: string;
  /** Diameter in px (default 76). */
  size?: number;
  /** Optional tiny sub-label under the number (e.g. "SEC" or "LOCK"). */
  unitLabel?: string;
}

const TICKS = Array.from({ length: 60 }, (_, i) => i);

/**
 * Analog + digital precision watch dial with 60 tick marks,
 * sweeping second hand, and radial progress arc.
 */
export function CalmWatchDial({
  displaySeconds,
  progress,
  accentColor,
  size = 76,
  unitLabel = 'SEC',
}: CalmWatchDialProps) {
  const clamped = Math.max(0, Math.min(1, progress));
  const r = 42;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference * (1 - clamped);
  const handAngleDeg = clamped * 360;
  const labelText =
    unitLabel === 'LOCK'
      ? displaySeconds.toFixed(1)
      : String(Math.max(0, Math.ceil(displaySeconds))).padStart(2, '0');

  return (
    <div
      role="timer"
      aria-label={`${labelText} ${unitLabel.toLowerCase()}`}
      style={{
        width: size,
        height: size,
        position: 'relative',
        flexShrink: 0,
      }}
    >
      <svg viewBox="0 0 100 100" width={size} height={size} style={{ display: 'block' }}>
        <defs>
          <radialGradient id="cwFace" cx="50%" cy="40%" r="58%">
            <stop offset="0%" stopColor="rgba(18, 42, 66, 0.92)" />
            <stop offset="100%" stopColor="rgba(4, 14, 26, 0.96)" />
          </radialGradient>
        </defs>

        {/* Outer watch bezel */}
        <circle cx="50" cy="50" r="47.5" fill="url(#cwFace)" stroke="rgba(148, 163, 184, 0.35)" strokeWidth="2" />
        {/* Watch crown notch at 12 o'clock */}
        <rect x="46" y="0.5" width="8" height="3.5" rx="1.5" fill="rgba(148, 163, 184, 0.55)" />

        {/* 60 watch dial tick marks */}
        {TICKS.map((tick) => {
          const isMajor = tick % 5 === 0;
          const angle = tick * 6;
          return (
            <line
              key={tick}
              x1="50"
              y1={isMajor ? 6.5 : 8}
              x2="50"
              y2={isMajor ? 11.5 : 10.5}
              stroke={isMajor ? 'rgba(226, 232, 240, 0.65)' : 'rgba(148, 163, 184, 0.3)'}
              strokeWidth={isMajor ? 1.4 : 0.7}
              transform={`rotate(${angle} 50 50)`}
            />
          );
        })}

        {/* Track circle */}
        <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(148, 163, 184, 0.14)" strokeWidth="3.5" />

        {/* Radial progress arc */}
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={accentColor}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transform="rotate(-90 50 50)"
          style={{ transition: 'stroke-dashoffset 180ms linear' }}
        />

        {/* Sweeping analog second hand */}
        <g transform={`rotate(${handAngleDeg} 50 50)`} style={{ transition: 'transform 180ms linear' }}>
          <line x1="50" y1="50" x2="50" y2="14" stroke={accentColor} strokeWidth="1.5" strokeLinecap="round" opacity="0.72" />
          <circle cx="50" cy="14" r="2.6" fill="#f0f9ff" stroke={accentColor} strokeWidth="1.2" />
        </g>

        {/* Center digital readout */}
        <text
          x="50"
          y="50"
          textAnchor="middle"
          dominantBaseline="central"
          fill="#f0f9ff"
          fontSize="24"
          fontWeight="700"
          fontFamily='"JetBrains Mono", ui-monospace, monospace'
        >
          {labelText}
        </text>
        <text
          x="50"
          y="67"
          textAnchor="middle"
          dominantBaseline="central"
          fill={accentColor}
          fontSize="8.5"
          fontWeight="600"
          letterSpacing="0.12em"
          fontFamily='"Space Grotesk", system-ui, sans-serif'
        >
          {unitLabel}
        </text>
      </svg>
    </div>
  );
}
