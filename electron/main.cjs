'use strict';

const fs = require('fs');
const path = require('path');
const { app, BrowserWindow, ipcMain, Menu, session } = require('electron');
const { bindSmartSpectraIpc } = require('@smartspectra/node-sdk/main');
const {
  CameraSelection,
  MetricType,
  SmartSpectraLogLevel,
  SmartSpectraSDK: NativeSmartSpectraSDK,
  decodeMetrics,
} = require('@smartspectra/node-sdk');

let mainWindow = null;
let nativeSdk = null;

function stripMatchingQuotes(value) {
  if (
    value.length >= 2 &&
    ((value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'")))
  ) {
    return value.slice(1, -1);
  }
  return value;
}

function loadDotEnv() {
  const envPath = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = stripMatchingQuotes(line.slice(eqIdx + 1).trim());
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

function isTrustedSender(event) {
  return Boolean(mainWindow && event.sender === mainWindow.webContents);
}

loadDotEnv();

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 760,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: '#0e1117',
    title: 'CardiacBeat',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: false,
      nodeIntegration: false,
    },
  });
  mainWindow = win;
  win.on('closed', () => {
    void stopNativeSdk();
    if (mainWindow === win) mainWindow = null;
  });

  bindSmartSpectraIpc(win);
  Menu.setApplicationMenu(null);

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event) => event.preventDefault());

  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));

  if (process.env.SMARTSPECTRA_DIAGNOSTICS === '1') {
    win.webContents.openDevTools({ mode: 'detach' });
  }
}

ipcMain.handle('cardiac:get-api-key', (event) => {
  if (!isTrustedSender(event)) return '';
  return process.env.SMARTSPECTRA_API_KEY || '';
});

ipcMain.handle('cardiac:get-telemetry-enabled', (event) => {
  if (!isTrustedSender(event)) return false;
  return process.env.ENABLE_SDK_TELEMETRY === 'true';
});

async function stopNativeSdk() {
  if (!nativeSdk) return;
  const sdk = nativeSdk;
  nativeSdk = null;
  await sdk.stopAsync().catch(() => {});
  await sdk.destroy().catch(() => {});
}

ipcMain.handle('cardiac:native-start', async (event) => {
  if (!isTrustedSender(event)) return { ok: false, error: 'Untrusted sender' };
  const apiKey = (process.env.SMARTSPECTRA_API_KEY || '').trim();
  if (!apiKey) return { ok: false, error: 'Missing SMARTSPECTRA_API_KEY' };

  await stopNativeSdk();
  try {
    const sdk = new NativeSmartSpectraSDK({
      apiKey,
      requestedMetrics: [
        MetricType.PULSE_RATE,
        MetricType.HRV,
        MetricType.BREATHING_RATE,
        MetricType.CHEST_BREATHING,
        MetricType.BLINKING,
        MetricType.EXPRESSIONS,
      ],
      enableTelemetry: process.env.ENABLE_SDK_TELEMETRY === 'true',
      logLevel: SmartSpectraLogLevel.kWarning,
    });
    nativeSdk = sdk;

    let packetCount = 0;
    sdk.on('validationStatus', (code, _ts, hint) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('cardiac:sdk-validation', { code, hint });
      }
    });

    sdk.on('metrics', (buf, timestampUs) => {
      packetCount += 1;
      try {
        const decoded = decodeMetrics(buf);
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('cardiac:sdk-metrics', { decoded, timestampUs, packetCount });
        }
      } catch (err) {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('cardiac:sdk-error', {
            code: -1,
            message: err instanceof Error ? err.message : 'Metrics decode failed.',
            retryable: false,
          });
        }
      }
    });

    sdk.on('error', (code, message, retryable) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('cardiac:sdk-error', { code, message, retryable });
      }
    });

    sdk.useCamera(CameraSelection.default, { width: 640, height: 480, fps: 30 });
    sdk.start();
    return { ok: true };
  } catch (err) {
    await stopNativeSdk();
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
});

ipcMain.handle('cardiac:native-stop', async (event) => {
  if (!isTrustedSender(event)) return { ok: false };
  await stopNativeSdk();
  return { ok: true };
});

app.whenReady().then(() => {
  const allowVideoOnly = (wc, permission, url, mediaTypes) => {
    const cameraOnly = Array.isArray(mediaTypes) && mediaTypes.length === 1 && mediaTypes[0] === 'video';
    return permission === 'media' && cameraOnly && url.startsWith('file://') && Boolean(wc);
  };

  session.defaultSession.setPermissionRequestHandler((wc, permission, callback, details) => {
    const url = (details && details.requestingUrl) || (wc && wc.getURL()) || '';
    callback(allowVideoOnly(wc, permission, url, details && details.mediaTypes));
  });

  session.defaultSession.setPermissionCheckHandler((wc, permission, requestingOrigin, details) => {
    if (permission !== 'media') return false;
    const isLocalFile = !requestingOrigin || requestingOrigin === 'file://' || requestingOrigin === 'null';
    const mediaType = details && details.mediaType;
    return isLocalFile && Boolean(wc) && (!mediaType || mediaType === 'video');
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
