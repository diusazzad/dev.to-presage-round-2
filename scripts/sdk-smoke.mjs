import fs from 'node:fs';
import {
  CameraSelection,
  MetricType,
  SmartSpectraLogLevel,
  SmartSpectraSDK,
  decodeMetrics,
} from '@smartspectra/node-sdk';

function loadApiKey() {
  if (process.env.SMARTSPECTRA_API_KEY?.trim()) {
    return process.env.SMARTSPECTRA_API_KEY.trim();
  }
  const envPaths = [
    'P:\\Hackathon\\dev.to\\presage-round-2\\.env',
    'P:\\Hackathon\\presage-challenge\\.env',
  ];
  for (const p of envPaths) {
    if (!fs.existsSync(p)) continue;
    const content = fs.readFileSync(p, 'utf8');
    const match = content.match(/^SMARTSPECTRA_API_KEY\s*=\s*(.+)$/m);
    if (match?.[1]) return match[1].trim().replace(/^["']|["']$/g, '');
  }
  return '';
}

const apiKey = loadApiKey();
if (!apiKey) {
  console.error('[smoke] Missing SMARTSPECTRA_API_KEY');
  process.exit(1);
}

console.log(`[smoke] SmartSpectra SDK v${SmartSpectraSDK.version}`);
const cameras = SmartSpectraSDK.availableCameras();
console.log('[smoke] Available cameras:', cameras);

const preferred = cameras.find((c) => /iriun|droidcam|camo/i.test(c.name ?? ''));
const selection = preferred ? CameraSelection.byId(preferred.id) : CameraSelection.default;
console.log('[smoke] Selected camera:', preferred ? `${preferred.name} (${preferred.id})` : 'default');

const sdk = new SmartSpectraSDK({
  apiKey,
  requestedMetrics: [
    MetricType.PULSE_RATE,
    MetricType.BREATHING_RATE,
    MetricType.CHEST_BREATHING,
    MetricType.BLINKING,
    MetricType.EXPRESSIONS,
  ],
  enableTelemetry: false,
  logLevel: SmartSpectraLogLevel.kWarning,
});

let packetCount = 0;
let lastValidationLog = 0;
sdk.on('validationStatus', (code, ts, hint) => {
  const now = Date.now();
  if (now - lastValidationLog >= 1000) {
    lastValidationLog = now;
    console.log(`[smoke] validation code=${code} hint=${hint}`);
  }
});

sdk.on('metrics', (buf, ts) => {
  packetCount += 1;
  const decoded = decodeMetrics(buf);
  const pulse = decoded.cardio?.pulseRate?.at(-1);
  const breath = decoded.breathing?.rate?.at(-1);
  const blink = decoded.face?.blinking?.at(-1);
  const expr = decoded.face?.expression?.at(-1);
  console.log(
    `[smoke] metrics #${packetCount} pulse=${pulse?.value ?? null}(conf=${pulse?.confidence ?? null},stable=${pulse?.stable ?? null}) breath=${breath?.value ?? null} blink=${blink?.detected ?? false} exprStable=${expr?.stable ?? false}`,
  );
});

sdk.on('error', (code, message, retryable) => {
  console.error(`[smoke] error code=${code} retryable=${retryable}: ${message}`);
});

sdk.useCamera(selection, { width: 640, height: 480, fps: 30 });
sdk.start();
console.log('[smoke] Running for 40s... sit back slightly so face + chest are visible.');

setTimeout(async () => {
  console.log(`[smoke] Done. Total packets received: ${packetCount}`);
  await sdk.stopAsync().catch(() => {});
  await sdk.destroy().catch(() => {});
  process.exit(0);
}, 40_000);
