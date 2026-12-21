/**
 * Unified Cross-Platform Native Bridge (Web + Tauri v2 Windows + Capacitor Android)
 *
 * Isolates native runtime APIs safely so the exact same frontend bundle runs seamlessly
 * across mobile browsers, Capacitor Android APKs, and Tauri v2 Windows Desktop (.exe/.msi).
 */

import { Capacitor } from '@capacitor/core';

export function isTauri() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.__TAURI_INTERNALS__ || window.__TAURI__);
}

export function isCapacitor() {
  if (typeof window === 'undefined') return false;
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function isNativeApp() {
  return isTauri() || isCapacitor();
}

export function getPlatformType() {
  if (isTauri()) return 'windows-desktop';
  if (isCapacitor()) return 'android-app';
  return 'web';
}

export const CLOUD_API_ORIGIN = (
  import.meta?.env?.VITE_API_BASE_URL || 'https://boutiquepos.pro.et'
).replace(/\/+$/, '');

/**
 * Resolve API URL so native Capacitor/Tauri shells call production Vercel APIs
 * instead of localhost, while web deployments use same-origin /api/...
 */
export function getApiUrl(path = '/api') {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  if (typeof window === 'undefined') return cleanPath;
  if (isNativeApp()) {
    return `${CLOUD_API_ORIGIN}${cleanPath}`;
  }
  const host = window.location?.hostname || '';
  if (host === 'localhost' && window.location?.protocol !== 'http:' && window.location?.protocol !== 'https:') {
    return `${CLOUD_API_ORIGIN}${cleanPath}`;
  }
  return cleanPath;
}

/**
 * Retrieve persistent hardware identifier:
 * - Windows Desktop (Tauri v2): Machine UUID via Rust `get_machine_id` command + OS metadata
 * - Android APK (Capacitor): Hardware ANDROID_ID via `@capacitor/device`
 * - Legacy WebView Bridge: window.AndroidBridge.getDeviceId()
 */
export async function getNativeHardwareId() {
  if (typeof window === 'undefined') return null;

  // 1. Tauri v2 Windows Desktop Machine UUID
  if (isTauri()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const machineUuid = await invoke('get_machine_id');
      if (machineUuid && String(machineUuid).trim()) {
        return {
          id: String(machineUuid).trim(),
          source: 'TAURI_WINDOWS_MACHINE_UUID'
        };
      }
    } catch (err) {
      console.debug('Tauri get_machine_id notice:', err);
    }

    try {
      const osPlugin = await import('@tauri-apps/plugin-os');
      const [plat, archName, ver, host] = await Promise.all([
        Promise.resolve(osPlugin.platform()),
        Promise.resolve(osPlugin.arch()),
        Promise.resolve(osPlugin.version()),
        osPlugin.hostname().catch(() => 'win-pc')
      ]);
      return {
        id: `tauri_${plat}_${archName}_${ver}_${host}`,
        source: 'TAURI_OS_PLUGIN'
      };
    } catch (err) {
      console.debug('Tauri OS plugin fallback notice:', err);
    }
  }

  // 2. Capacitor Android Hardware ANDROID_ID
  if (isCapacitor()) {
    try {
      const { Device } = await import('@capacitor/device');
      const info = await Device.getId();
      if (info?.identifier && String(info.identifier).trim()) {
        return {
          id: String(info.identifier).trim(),
          source: 'CAPACITOR_ANDROID_ID'
        };
      }
    } catch (err) {
      console.debug('Capacitor Device.getId notice:', err);
    }
  }

  // 3. Legacy Android WebView JS Bridge
  if (
    window.AndroidBridge &&
    typeof window.AndroidBridge.getDeviceId === 'function'
  ) {
    try {
      const androidId = window.AndroidBridge.getDeviceId();
      if (androidId && String(androidId).trim()) {
        return {
          id: String(androidId).trim(),
          source: 'ANDROID_BRIDGE_ID'
        };
      }
    } catch (err) {
      console.debug('AndroidBridge fallback notice:', err);
    }
  }

  return null;
}

/**
 * Lock portrait orientation on mobile screens (< 768px) inside Capacitor Android
 */
export async function lockMobilePortraitOrientation() {
  if (!isCapacitor() || typeof window === 'undefined') return;
  if (window.innerWidth >= 768) return;

  try {
    const { ScreenOrientation } = await import('@capacitor/screen-orientation');
    await ScreenOrientation.lock({ orientation: 'portrait' });
  } catch (err) {
    console.debug('ScreenOrientation portrait lock notice:', err);
  }
}

/**
 * Native Camera / Gallery intake via Capacitor Camera plugin on Android.
 * Returns a dataUrl string when handled natively, or null to let web file input handle it.
 */
export async function capturePhotoNative(mode = 'camera') {
  if (!isCapacitor()) return null;

  try {
    const { Camera, CameraResultType, CameraSource } = await import('@capacitor/camera');
    const photo = await Camera.getPhoto({
      quality: 80,
      allowEditing: false,
      resultType: CameraResultType.DataUrl,
      source: mode === 'camera' ? CameraSource.Camera : CameraSource.Photos,
      width: 1000,
      correctOrientation: true
    });
    return photo?.dataUrl || null;
  } catch (err) {
    // User cancelled or permission denied -> return null cleanly
    console.debug('Capacitor Camera notice:', err);
    return { cancelled: true };
  }
}

/**
 * Save backup file (.bpos / .json / .csv) natively on Android (Filesystem + Share / Documents)
 * or Windows Desktop (Tauri native Save dialog / download), falling back to web anchor download.
 */
export async function saveBackupFileNative({
  filename,
  content,
  mimeType = 'application/json'
}) {
  // 1. Capacitor Android: Save to Documents/Downloads & offer Share sheet
  if (isCapacitor()) {
    try {
      const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
      let savedResult = null;
      let savedDir = Directory.Documents;

      try {
        savedResult = await Filesystem.writeFile({
          path: `BoutiquePOS/${filename}`,
          data: content,
          directory: Directory.Documents,
          encoding: Encoding.UTF8,
          recursive: true
        });
      } catch {
        savedDir = Directory.Cache;
        savedResult = await Filesystem.writeFile({
          path: filename,
          data: content,
          directory: Directory.Cache,
          encoding: Encoding.UTF8,
          recursive: true
        });
      }

      // Open native Android Share Sheet so user can save to Downloads, Drive, or Telegram Saved Messages
      try {
        const { Share } = await import('@capacitor/share');
        const uriObj = await Filesystem.getUri({
          path: savedDir === Directory.Documents ? `BoutiquePOS/${filename}` : filename,
          directory: savedDir
        });
        await Share.share({
          title: 'BoutiquePOS Store Backup',
          text: `Store backup file: ${filename}`,
          url: uriObj.uri,
          dialogTitle: 'Save or Share Store Backup'
        });
      } catch (shareErr) {
        console.debug('Capacitor Share notice:', shareErr);
      }

      return {
        ok: true,
        location: savedDir === Directory.Documents ? `Documents/BoutiquePOS/${filename}` : filename,
        uri: savedResult?.uri
      };
    } catch (err) {
      console.debug('Capacitor Filesystem fallback to web download:', err);
    }
  }

  // 2. Tauri Desktop: Native OS Save Dialog + File Write
  if (isTauri()) {
    try {
      const { save } = await import('@tauri-apps/plugin-dialog');
      const { writeTextFile } = await import('@tauri-apps/plugin-fs');
      const ext = filename.split('.').pop() || 'bpos';
      const selectedPath = await save({
        defaultPath: filename,
        filters: [
          {
            name: 'BoutiquePOS Backup',
            extensions: [ext]
          }
        ]
      });

      if (selectedPath) {
        await writeTextFile(selectedPath, content);
        return { ok: true, location: selectedPath };
      }
      // If user closed native dialog, do not trigger fallback download
      return { ok: false, cancelled: true };
    } catch (err) {
      console.debug('Tauri save dialog fallback to WebView download:', err);
    }
  }

  // 3. Standard Web / Fallback Anchor Download
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute('href', url);
  downloadAnchor.setAttribute('download', filename);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return { ok: true, location: filename };
}
