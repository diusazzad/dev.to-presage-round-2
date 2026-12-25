'use strict';

// Load official SmartSpectra renderer IPC bridge first.
require('@smartspectra/node-sdk/preload');

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('cardiacEnv', {
  getApiKey: () => ipcRenderer.invoke('cardiac:get-api-key'),
  getTelemetryEnabled: () => ipcRenderer.invoke('cardiac:get-telemetry-enabled'),
});
