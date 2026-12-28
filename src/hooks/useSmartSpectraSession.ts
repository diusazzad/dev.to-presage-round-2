import { useCallback, useEffect, useRef, useState } from 'react';
import { SmartSpectraAdapter } from '../adapters/sdkAdapter';
import { createEmptySnapshot, mergeSnapshot } from '../domain/signalNormalizer';
import type { BioSnapshot } from '../shared/types';

interface UseSmartSpectraSessionOptions {
  onBeforeStart: () => void;
  onSessionError: (message: string) => void;
  onSessionStopped: () => void;
}

export function useSmartSpectraSession({
  onBeforeStart,
  onSessionError,
  onSessionStopped,
}: UseSmartSpectraSessionOptions) {
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraFps, setCameraFps] = useState<number | null>(null);
  const [packetCount, setPacketCount] = useState(0);
  const [telemetryEnabled, setTelemetryEnabled] = useState(false);
  const [validationHint, setValidationHint] = useState('Enable your camera to begin sensing.');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<BioSnapshot>(() => createEmptySnapshot());

  const videoRef = useRef<HTMLVideoElement>(null);
  const adapterRef = useRef<SmartSpectraAdapter | null>(null);
  const snapRef = useRef<BioSnapshot>(snapshot);
  const validationCodeRef = useRef<number | null>(null);
  const packetCountRef = useRef(0);
  const blinkTotalRef = useRef(0);
  const prevRawBlinkRef = useRef(false);
  const startingRef = useRef(false);

  const resetBlinkCount = useCallback(() => {
    blinkTotalRef.current = 0;
    prevRawBlinkRef.current = false;
  }, []);

  useEffect(() => {
    void window.cardiacEnv?.getTelemetryEnabled().then((val) => {
      setTelemetryEnabled(Boolean(val));
    });
  }, []);

  const stopCamera = useCallback(async () => {
    startingRef.current = false;
    const adapter = adapterRef.current;
    adapterRef.current = null;
    if (adapter) {
      await adapter.stopAndDestroy();
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    const empty = createEmptySnapshot();
    snapRef.current = empty;
    validationCodeRef.current = null;
    packetCountRef.current = 0;
    blinkTotalRef.current = 0;
    prevRawBlinkRef.current = false;
    setSnapshot(empty);
    setCameraActive(false);
    setCameraFps(null);
    setPacketCount(0);
    setErrorMessage(null);
    setValidationHint('Camera stopped and in-memory buffers cleared.');
    onSessionStopped();
  }, [onSessionStopped]);

  const startCamera = useCallback(async () => {
    if (startingRef.current || adapterRef.current) return;
    startingRef.current = true;
    onBeforeStart();
    setErrorMessage(null);
    setValidationHint('Warming up SmartSpectra SDK. Keep your face centered and well lit.');

    try {
      const apiKey = (await window.cardiacEnv?.getApiKey()) ?? '';
      const enableTelemetry = (await window.cardiacEnv?.getTelemetryEnabled()) ?? false;
      setTelemetryEnabled(enableTelemetry);
      if (!apiKey) {
        throw new Error('Missing SMARTSPECTRA_API_KEY in .env. Add your key and relaunch.');
      }

      const adapter = new SmartSpectraAdapter({
        apiKey,
        enableTelemetry,
        onStream: (stream, fps) => {
          setCameraActive(true);
          setCameraFps(fps);
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            void videoRef.current.play().catch(() => {});
          }
        },
        onMetrics: (incoming, count) => {
          const merged = mergeSnapshot(snapRef.current, incoming);
          snapRef.current = merged;
          packetCountRef.current = count;
          if (incoming.blinking && !prevRawBlinkRef.current) {
            blinkTotalRef.current += 1;
          }
          prevRawBlinkRef.current = incoming.blinking;
          setPacketCount(count);
        },
        onValidation: (code, hint) => {
          validationCodeRef.current = code;
          setValidationHint(hint);
        },
        onError: (msg) => {
          setErrorMessage(msg);
          setValidationHint('Check lighting, camera access, or API key, then retry.');
        },
      });
      adapterRef.current = adapter;
      await adapter.start();
    } catch (err) {
      adapterRef.current = null;
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      const msg = err instanceof Error ? err.message : 'Unable to start camera sensing.';
      setErrorMessage(msg);
      setCameraActive(false);
      onSessionError(msg);
    } finally {
      startingRef.current = false;
    }
  }, [onBeforeStart, onSessionError]);

  useEffect(() => {
    const syncStop = () => adapterRef.current?.stopTracksOnly();
    window.addEventListener('beforeunload', syncStop);
    return () => {
      window.removeEventListener('beforeunload', syncStop);
      syncStop();
    };
  }, []);

  return {
    videoRef,
    snapRef,
    validationCodeRef,
    packetCountRef,
    blinkTotalRef,
    resetBlinkCount,
    snapshot,
    setSnapshot,
    cameraActive,
    cameraFps,
    packetCount,
    telemetryEnabled,
    validationHint,
    setValidationHint,
    errorMessage,
    startCamera,
    stopCamera,
  };
}
