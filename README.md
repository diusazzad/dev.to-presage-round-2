# CardiacBeat — Moonlit Calm Bio-Mirror

> Built for the **DEV.to Presage SmartSpectra SDK Challenge: Round Two** (`#presagechallenge`)

A calm, contactless **60-second biofeedback mirror** powered by real live **`@smartspectra/node-sdk@3.5.0`** signals in Electron. Sit peacefully under a moonlit tree while your live pulse, breathing pace, stillness, blinks, and expression drive a serene visual scene — then receive an instant in-memory wellness summary when the camera automatically stops at `00:00`.

## Key Features

- **Strict Live Calibration Gate:** Verifies active SDK packets, centered face lighting, and live pulse lock before starting the **60-second countdown** (`01:00 → 00:00`).
- **Moonlit Calm Bio-Mirror:** High-resolution moonlit tree & seated silhouette with subtle 3D mouse-tilt parallax, a breathing lunar aura synced to live breathing rate, and a live pulsing heart glow on the chest.
- **Ambient Breath Soundscape:** Zero-asset Web Audio API filtered breeze synced to your breathing cycle (on by default; toggled via the top-right **Sound / Muted** button).
- **Live Color-Coded Telemetry:** Compact, transparent floating panel showing **Live pulse**, **Breath pace**, **Stillness**, **Blinks (counting)**, **Expression (analyzing)**, and a live **Pulse Trend Sparkline** (`teal` when locked, `coral` when warming up).
- **Auto Camera Off & Detailed 60s Report:** At `00:00`, the camera stops automatically and opens a clean wellness report showing start/end timestamps, final & peak calm rating, pulse trend graph, blink count, stillness time & %, expression profile, HRV (RMSSD) if locked, and practical reflection notes.
- **Side Fill-Light Rails:** Non-blocking `14vw` warm-white left/right ambient rails help illuminate dim indoor rooms without covering the scene.

## Consent and Data Handling

- **Explicit Pre-Camera Consent:** Two-step paginated `<dialog>` (`Privacy & Consent` → `How the 60s calm check works`) with an `Exit` option before any camera stream opens.
- **On-Device Processing:** Video frames are analyzed locally via `@smartspectra/node-sdk` and are never saved, recorded, or uploaded by CardiacBeat.
- **Zero Persistent Storage:** All rolling buffers, graphs, and reports live strictly in memory and are cleared when the session stops.
- **Telemetry Disabled by Default:** `ENABLE_SDK_TELEMETRY` defaults to `false`.
- **Auto-Stop Guarantee:** The camera automatically turns off at the end of every 60-second session, and a **Stop camera** button is always accessible.
- **Non-Medical Disclaimer:** CardiacBeat is an artistic wellness visualization and SDK demonstration only — not a medical device, diagnosis, or health advice.

## Setup & Commands

```bash
npm install
# Create .env with:
# SMARTSPECTRA_API_KEY=your_presage_api_key_here
# ENABLE_SDK_TELEMETRY=false

npm run build
npm start            # Clean run (DevTools OFF — recommended for demos)
npm run start:diag   # Diagnostic run (DevTools ON — for SDK debugging)
```

## Verification

```bash
npm run typecheck    # TypeScript check
npm test             # Headless Vitest unit suite
npm run build        # Vite production bundle
```

## Windows Camera Note

On Windows, Chromium `getUserMedia` can throttle some built-in webcams to low FPS. CardiacBeat uses SmartSpectra's native `useCamera(CameraSelection.default, { width: 640, height: 480, fps: 30 })` inside `electron/main.cjs` for steady `~26–30 pkt/sec` capture.

## License

MIT
