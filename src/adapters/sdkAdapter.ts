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
  private readonly opts: SmartSpectraAdapterOptions;

  constructor(opts: SmartSpectraAdapterOptions) {
    this.opts = opts;
  }

  async start(): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Camera access API is unavailable in this environment.');
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        width: { ideal: 640 },
        height: { ideal: 480 },
        frameRate: { ideal: 30, min: 15 },
      },
      audio: false,
    });
    this.stream = stream;

    try {
      const settings = stream.getVideoTracks()[0]?.getSettings();
      const fps = typeof settings?.frameRate === 'number' ? Math.round(settings.frameRate) : null;
      this.opts.onStream(stream, fps);
      let packetCount = 0;
      const sdk = new SmartSpectraSDK({
        apiKey: this.opts.apiKey,
        // Request only the metrics CardiacBeat actively uses to minimize CPU load and avoid kSustainedLowFrameRate.
        requestedMetrics: [
          MetricType.PULSE_RATE,
          MetricType.BREATHING_RATE,
          MetricType.CHEST_BREATHING,
          MetricType.BLINKING,
          MetricType.EXPRESSIONS,
        ],
        enableTelemetry: this.opts.enableTelemetry,
      });
      this.sdk = sdk;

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

      sdk.useMediaStream(stream);
      await sdk.start();
    } catch (err) {
      await this.stopAndDestroy();
      throw err;
    }
  }

  /** Synchronous track kill for `beforeunload` / React unmount safety. */
  stopTracksOnly(): void {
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
