interface BioMirrorSceneProps {
  heartColor: string;
  pulseDurationSec: number;
  breathDurationSec: number;
  stillLocked: boolean;
  smiling: boolean;
  tilt: { rx: number; ry: number };
}

/**
 * Moonlit silhouette tree with a seated person gazing upward.
 * Translucent glowing heart & lungs animate live with pulse and breathing rate.
 */
export function BioMirrorScene({
  heartColor,
  pulseDurationSec,
  breathDurationSec,
  stillLocked,
  smiling,
  tilt,
}: BioMirrorSceneProps) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-end',
        width: '100%',
        height: '100%',
        perspective: 900,
        position: 'relative',
        zIndex: 1,
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 560,
          transformStyle: 'preserve-3d',
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          transition: 'transform 180ms ease-out',
        }}
      >
        <svg
          viewBox="0 0 560 440"
          width="100%"
          height="100%"
          role="img"
          aria-label="Person sitting beneath a moonlit tree with glowing live pulse and breathing visualization"
          style={{ display: 'block', overflow: 'visible' }}
        >
          <defs>
            <radialGradient id="mlHeartGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={heartColor} stopOpacity="1" />
              <stop offset="55%" stopColor={heartColor} stopOpacity="0.4" />
              <stop offset="100%" stopColor={heartColor} stopOpacity="0" />
            </radialGradient>
            <radialGradient id="mlBreathHalo" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#7dd3fc" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Ground hill silhouette */}
          <path
            d="M-40 440 L-40 402 C35 390, 95 404, 165 398 C225 392, 265 384, 330 390 C395 396, 470 408, 600 396 L600 440 Z"
            fill="#02060c"
          />

          {/* Expressive bare tree silhouette framing the moon */}
          <g fill="none" stroke="#02060c" strokeLinecap="round" strokeLinejoin="round">
            <path d="M188 408 C194 342, 186 286, 178 232 C172 190, 166 154, 152 108" strokeWidth="22" />
            <path d="M178 238 C142 216, 104 202, 58 188" strokeWidth="10" />
            <path d="M118 208 C96 188, 80 172, 68 152" strokeWidth="5" />
            <path d="M98 200 C78 204, 60 202, 42 208" strokeWidth="3.5" />
            <path d="M176 218 C218 190, 266 168, 326 154" strokeWidth="9" />
            <path d="M244 182 C264 156, 286 138, 314 126" strokeWidth="4.5" />
            <path d="M276 166 C296 168, 318 164, 344 170" strokeWidth="3.2" />
            <path d="M168 168 C132 142, 98 124, 64 96" strokeWidth="7" />
            <path d="M118 134 C112 108, 104 86, 98 64" strokeWidth="3.5" />
            <path d="M164 148 C194 114, 224 88, 256 64" strokeWidth="6" />
            <path d="M206 104 C224 98, 244 96, 268 88" strokeWidth="3" />
            <path d="M152 108 C146 82, 138 56, 128 32" strokeWidth="5" />
            <path d="M152 108 C168 80, 178 54, 186 26" strokeWidth="4" />
            <path d="M178 274 C214 258, 252 246, 294 242" strokeWidth="6" />
            <path d="M236 254 C252 234, 266 222, 288 214" strokeWidth="3" />
            <path d="M188 300 C156 286, 126 276, 94 268" strokeWidth="5.5" />
          </g>

          {/* Subtle rim light on calm aura behind head */}
          <circle
            cx="284"
            cy="310"
            r="34"
            fill="none"
            stroke={stillLocked || smiling ? '#2dd4bf' : '#7dd3fc'}
            strokeWidth="1.4"
            strokeDasharray="3 6"
            style={{
              transformOrigin: '284px 310px',
              animation: `bm-halo ${breathDurationSec}s ease-in-out infinite`,
            }}
          />

          {/* Seated person silhouette gazing up at the moon */}
          <g fill="#02060c">
            <ellipse cx="282" cy="312" rx="14" ry="16" transform="rotate(-24 282 312)" />
            <path d="M272 325 C284 328, 290 340, 294 358 L334 378 C344 384, 344 398, 330 400 L256 398 C246 396, 244 382, 248 364 C252 344, 258 328, 272 325 Z" />
          </g>

          {/* Translucent breathing glow inside seated torso */}
          <ellipse
            cx="274"
            cy="356"
            rx="22"
            ry="24"
            fill="url(#mlBreathHalo)"
            style={{
              transformOrigin: '274px 356px',
              animation: `bm-breathe ${breathDurationSec}s ease-in-out infinite`,
            }}
          />

          {/* Glowing live heart synced to BPM */}
          <g
            style={{
              transformOrigin: '273px 354px',
              animation: `bm-heartbeat ${pulseDurationSec}s ease-in-out infinite`,
            }}
          >
            <circle cx="273" cy="354" r="24" fill="url(#mlHeartGlow)" />
            <path
              d="M273 364 C264 357, 261 349, 267 345 C270 342, 273 345, 273 348 C273 345, 276 342, 279 345 C285 349, 282 357, 273 364 Z"
              fill={heartColor}
            />
          </g>
        </svg>
      </div>
    </div>
  );
}
