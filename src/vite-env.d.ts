/// <reference types="vite/client" />

interface CardiacEnvBridge {
  getApiKey: () => Promise<string>;
  getTelemetryEnabled: () => Promise<boolean>;
}

declare global {
  interface Window {
    cardiacEnv?: CardiacEnvBridge;
  }
}

export {};
