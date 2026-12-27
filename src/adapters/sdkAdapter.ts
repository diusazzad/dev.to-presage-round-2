import {
  MetricType,
  SmartSpectraSDK,
  ValidationCode,
} from '@smartspectra/node-sdk/renderer';
import { decodeMetrics } from '@smartspectra/node-sdk/messages';
import { normalizeMetrics } from '../domain/signalNormalizer';
import type { BioSnapshot } from '../shared/types';

export interface SmartSpectraAdapterOptions {
  apiKey: string;
  enableTelemetry: boolean;
  onStream: (stream: MediaStream, fps: number | null) => void;
  onMetrics: (snapshot: BioSnapshot, packetCount: number) => void;
  onValidation: (code: number, hint: string) => void;
  onError: (message: string) => void;
}

const VALIDATION_MESSAGES: Record<number, string> = {
  [ValidationCode.kOk]: 'Signal locked — tracking live metrics.',
  [ValidationCode.kNoFaceFound]: 'Move into the camera frame so your face is visible.',
  [ValidationCode.kMultipleFacesFound]: 'Only one face should be in frame.',
  [ValidationCode.kFaceNotCentered]: 'Center your face inside the camera preview.',
  [ValidationCode.kTooDark]: 'Lighting is too dark — add front lighting.',
  [ValidationCode.kTooBright]: 'Lighting is too bright — reduce glare.',
  [ValidationCode.kChestNotVisible]: 'Angle the camera slightly down so your chest is visible.',
  [ValidationCode.kCameraTuning]: 'Camera exposure is stabilizing...',
  [ValidationCode.kFrameRateTooLow]: 'Frame rate is low — close heavy background apps.',
  [ValidationCode.kExcessiveMotion]: 'Hold slightly steadier for cleaner readings.',
  [ValidationCode.kFaceTooClose]: 'Move slightly back from the camera.',
  [ValidationCode.kFaceTooFar]: 'Move slightly closer to the camera.',
  [ValidationCode.kFaceTooHigh]: 'Lower your camera slightly.',
  [ValidationCode.kFaceTooLow]: 'Raise your camera slightly.',
  [ValidationCode.kFaceNotForward]: 'Face the camera straight ahead.',
};

/**
 * Isolated renderer adapter around `@smartspectra/node-sdk/renderer`.
 * Always acquires a host-owned MediaStream so Windows camera selection
 * avoids native `kInputUnavailable` facing errors.
 */
export class SmartSpectraAdapter {
  private sdk: SmartSpectraSDK | null = null;
  private stream: MediaStream | null = null;
  private nativeUnsubscribes: Array<() => void> = [];
  private usingNative = false;
  private readonly opts: SmartSpectraAdapterOptions;

  constructor(opts: SmartSpectraAdapterOptions) {
    this.opts = opts;
  }

  async start(): Promise<void> {
    const env = window.cardiacEnv;
    if (env?.startNativeSdk && env.onNativeMetrics && env.onNativeValidation && env.onNativeError) {
      this.usingNative = true;
      this.nativeUnsubscribes = [
        env.onNativeValidation(({ code, hint }) => {
          const msg = VALIDATION_MESSAGES[code] ?? (hint || 'Checking signal quality...');
          this.opts.onValidation(code, msg);
        }),
        env.onNativeMetrics(({ decoded, timestampUs, packetCount }) => {
          const snap = normalizeMetrics(decoded, timestampUs);
          if (packetCount === 1 || packetCount % 30 === 0) {
            console.log(
              `[cardiacbeat/sdk] native #${packetCount} pulse=${snap.pulseBpm} (conf=${snap.pulseConfidence}) breath=${snap.breathingRpm} blink=${snap.blinking} smile=${snap.smiling}`,
            );
          }
          this.opts.onMetrics(snap, packetCount);
        }),
        env.onNativeError(({ code, message, retryable }) => {
          console.error(`[cardiacbeat/sdk] native error code=${code} retryable=${retryable}: ${message}`);
          this.opts.onError(retryable ? `${message} (retrying allowed)` : message);
        }),
      ];
      const res = await env.startNativeSdk();
      if (!res.ok) {
        await this.stopAndDestroy();
        throw new Error(res.error || 'Native SmartSpectra SDK failed to start.');
      }
      return;
    }

    try {
      let packetCount = 0;
      const sdk = new SmartSpectraSDK({
        apiKey: this.opts.apiKey,
        // API isolation test: PULSE_RATE only. Prefer Iriun/virtual phone camera if available.
        requestedMetrics: [MetricType.PULSE_RATE],
        enableTelemetry: this.opts.enableTelemetry,
      });
      this.sdk = sdk;

      // Chromium hides device labels until permission is granted at least once.
      if (navigator.mediaDevices?.getUserMedia) {
        const probe = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        for (const t of probe.getTracks()) t.stop();
      }
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = devices.filter((d) => d.kind === 'videoinput');
      console.log(
        '[cardiacbeat/sdk] cameras:',
        videoDevices.map((d) => d.label || d.deviceId),
      );
      const preferred = videoDevices.find((d) => /iriun|droidcam|camo/i.test(d.label));

      if (preferred && navigator.mediaDevices?.getUserMedia) {
        console.log(`[cardiacbeat/sdk] selecting preferred camera: ${preferred.label}`);
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            deviceId: { exact: preferred.deviceId },
            width: { ideal: 640 },
            height: { ideal: 480 },
            frameRate: { ideal: 30, min: 15 },
          },
          audio: false,
        });
        this.stream = stream;
        const settings = stream.getVideoTracks()[0]?.getSettings();
        const fps = typeof settings?.frameRate === 'number' ? Math.round(settings.frameRate) : null;
        console.log(
          `[cardiacbeat/sdk] preferred stream: ${settings?.width ?? '?'}x${settings?.height ?? '?'} @ ${fps ?? '?'}fps`,
        );
        this.opts.onStream(stream, fps);
        sdk.useMediaStream(stream);
      } else {
        sdk.on('streamAvailable', (stream) => {
          this.stream = stream;
          const settings = stream.getVideoTracks()[0]?.getSettings();
          const fps = typeof settings?.frameRate === 'number' ? Math.round(settings.frameRate) : null;
          console.log(
            `[cardiacbeat/sdk] streamAvailable: ${settings?.width ?? '?'}x${settings?.height ?? '?'} @ ${fps ?? '?'}fps`,
          );
          this.opts.onStream(stream, fps);
        });
      }

      sdk.on('validationStatus', (code, _ts, hint) => {
        const msg = VALIDATION_MESSAGES[code] ?? (hint || 'Checking signal quality...');
        console.log(`[cardiacbeat/sdk] validation code=${code}: ${msg}`);
        this.opts.onValidation(code, msg);
      });

      sdk.on('metrics', (buf, timestampUs) => {
        try {
          packetCount += 1;
          const decoded = decodeMetrics(buf);
          const snap = normalizeMetrics(decoded, timestampUs);
          if (packetCount === 1 || packetCount % 10 === 0) {
            console.log(
              `[cardiacbeat/sdk] metrics #${packetCount} pulse=${snap.pulseBpm} (conf=${snap.pulseConfidence}) breath=${snap.breathingRpm} blink=${snap.blinking} smile=${snap.smiling}`,
            );
          }
          this.opts.onMetrics(snap, packetCount);
        } catch (err) {
          this.opts.onError(err instanceof Error ? err.message : 'Metrics decode failed.');
        }
      });

      sdk.on('error', (code, message, retryable) => {
        console.error(`[cardiacbeat/sdk] error code=${code} retryable=${retryable}: ${message}`);
        this.opts.onError(retryable ? `${message} (retrying allowed)` : message);
      });

      await sdk.start();
    } catch (err) {
      await this.stopAndDestroy();
      throw err;
    }
  }

  /** Synchronous track kill for `beforeunload` / React unmount safety. */
  stopTracksOnly(): void {
    for (const unsub of this.nativeUnsubscribes) unsub();
    this.nativeUnsubscribes = [];
    if (this.usingNative) {
      this.usingNative = false;
      void window.cardiacEnv?.stopNativeSdk?.();
    }
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }
    if (this.sdk) {
      try {
        this.sdk.destroy();
      } catch {
        // Idempotent destroy safeguard.
      }
      this.sdk = null;
    }
  }

  async stopAndDestroy(): Promise<void> {
    for (const unsub of this.nativeUnsubscribes) unsub();
    this.nativeUnsubscribes = [];
    if (this.usingNative) {
      this.usingNative = false;
      await window.cardiacEnv?.stopNativeSdk?.();
    }
    const sdk = this.sdk;
    this.sdk = null;
    // Stop camera tracks immediately so the LED turns off without waiting on IPC drain.
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }
    if (sdk) {
      try {
        await sdk.stop();
      } catch {
        // Ignore teardown race errors if stream already ended.
      }
      try {
        sdk.destroy();
      } catch {
        // Idempotent destroy safeguard.
      }
    }
  }
}
