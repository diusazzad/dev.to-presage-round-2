'use strict';

// Load official SmartSpectra renderer IPC bridge first.
require('@smartspectra/node-sdk/preload');

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('cardiacEnv', {
  getApiKey: () => ipcRenderer.invoke('cardiac:get-api-key'),
  getTelemetryEnabled: () => ipcRenderer.invoke('cardiac:get-telemetry-enabled'),
  startNativeSdk: () => ipcRenderer.invoke('cardiac:native-start'),
  stopNativeSdk: () => ipcRenderer.invoke('cardiac:native-stop'),
  onNativeMetrics: (cb) => {
    const listener = (_event, payload) => cb(payload);
    ipcRenderer.on('cardiac:sdk-metrics', listener);
    return () => ipcRenderer.removeListener('cardiac:sdk-metrics', listener);
  },
  onNativeValidation: (cb) => {
    const listener = (_event, payload) => cb(payload);
    ipcRenderer.on('cardiac:sdk-validation', listener);
    return () => ipcRenderer.removeListener('cardiac:sdk-validation', listener);
  },
  onNativeError: (cb) => {
    const listener = (_event, payload) => cb(payload);
    ipcRenderer.on('cardiac:sdk-error', listener);
    return () => ipcRenderer.removeListener('cardiac:sdk-error', listener);
  },
});
