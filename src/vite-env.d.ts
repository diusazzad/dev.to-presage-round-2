/// <reference types="vite/client" />

interface CardiacEnvBridge {
  getApiKey: () => Promise<string>;
  getTelemetryEnabled: () => Promise<boolean>;
  startNativeSdk?: () => Promise<{ ok: boolean; error?: string }>;
  stopNativeSdk?: () => Promise<{ ok: boolean }>;
  onNativeMetrics?: (cb: (payload: { decoded: unknown; timestampUs: number; packetCount: number }) => void) => () => void;
  onNativeValidation?: (cb: (payload: { code: number; hint: string }) => void) => () => void;
  onNativeError?: (cb: (payload: { code: number; message: string; retryable: boolean }) => void) => () => void;
}

declare global {
  interface Window {
    cardiacEnv?: CardiacEnvBridge;
  }
}

export {};
