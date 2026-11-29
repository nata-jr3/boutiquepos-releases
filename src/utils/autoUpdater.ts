/**
 * Silent Over-The-Air (OTA) Auto-Updater
 * - Android (Capacitor): Self-hosted LiveUpdate via GitHub Releases (`update-manifest.json` + `web-bundle.zip`)
 * - Windows Desktop (Tauri v2): Signed native NSIS updater via `@tauri-apps/plugin-updater` (`latest.json`)
 *
 * Offline-safe: fails silently with zero UI error popups when offline.
 * Preserves 100% of local IndexedDB (`boutique_pos_db`) and localStorage store data.
 */

import { isCapacitor, isTauri } from './platformBridge';

export const ANDROID_MANIFEST_URL =
  import.meta.env.VITE_ANDROID_OTA_MANIFEST_URL ||
  'https://github.com/nata-jr3/boutiquepos-releases/releases/latest/download/update-manifest.json';

interface UpdateManifest {
  version: string;
  bundleId?: string;
  url: string;
  checksum?: string;
  releasedAt?: string;
}

let updaterInitialized = false;

/**
 * Compare two semver strings (strips leading 'v', e.g. 'v1.0.2' > '1.0.0')
 */
export function isNewerVersion(remoteVersion: string, localVersion: string): boolean {
  const parse = (v: string) =>
    String(v || '0.0.0')
      .replace(/^v/i, '')
      .split('-')[0]
      .split('.')
      .map((n) => parseInt(n, 10) || 0);

  const r = parse(remoteVersion);
  const l = parse(localVersion);
  const len = Math.max(r.length, l.length);

  for (let i = 0; i < len; i++) {
    const rv = r[i] || 0;
    const lv = l[i] || 0;
    if (rv > lv) return true;
    if (rv < lv) return false;
  }
  return false;
}

/**
 * Show non-blocking Amharic/English toast banner both via App toast system
 * and DOM fallback if triggered while on QuickLock / AuthScreen.
 */
function showOtaToast(message: string) {
  if (typeof window === 'undefined') return;

  window.dispatchEvent(new CustomEvent('boutiquepos-ota-toast', { detail: { message } }));

  try {
    const existing = document.getElementById('boutiquepos-ota-banner');
    if (existing) existing.remove();

    const banner = document.createElement('div');
    banner.id = 'boutiquepos-ota-banner';
    banner.setAttribute(
      'style',
      'position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:9999;max-width:340px;width:92%;background:#1c1917;color:#ffffff;padding:10px 14px;border-radius:16px;font-family:sans-serif;font-size:12px;font-weight:700;box-shadow:0 10px 25px rgba(0,0,0,0.25);border:1px solid #44403c;text-align:center;'
    );
    banner.textContent = message;
    document.body.appendChild(banner);

    setTimeout(() => {
      try {
        banner.remove();
      } catch {}
    }, 6000);
  } catch {}
}

/**
 * Android Capacitor OTA live bundle check (self-hosted on GitHub Releases)
 */
async function runAndroidLiveUpdate() {
  try {
    const { LiveUpdate } = await import('@capawesome/capacitor-live-update');

    // 1. Immediately mark current bundle healthy so readyTimeout (10s) never triggers a false rollback
    await LiveUpdate.ready().catch(() => {});

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return;
    }

    // 2. Fetch static manifest from GitHub Releases (latest/download/update-manifest.json)
    const response = await fetch(`${ANDROID_MANIFEST_URL}?t=${Date.now()}`, {
      cache: 'no-store'
    });
    if (!response.ok) return;

    const manifest = (await response.json()) as UpdateManifest;
    if (!manifest?.version || !manifest?.url) return;

    const targetBundleId = String(manifest.bundleId || manifest.version).replace(/^v/i, '');

    // 3. Determine active version (current live bundle OR native APK versionName)
    const [currentBundleRes, versionNameRes, downloadedRes, blockedRes] = await Promise.all([
      LiveUpdate.getCurrentBundle().catch(() => ({ bundleId: null })),
      LiveUpdate.getVersionName().catch(() => ({ versionName: '1.0.0' })),
      LiveUpdate.getDownloadedBundles().catch(() => ({ bundleIds: [] })),
      LiveUpdate.getBlockedBundles().catch(() => ({ bundleIds: [] }))
    ]);

    const currentVersion = currentBundleRes?.bundleId || versionNameRes?.versionName || '1.0.0';
    const blockedList = blockedRes?.bundleIds || [];
    const downloadedList = downloadedRes?.bundleIds || [];

    if (blockedList.includes(targetBundleId)) {
      return;
    }

    if (!isNewerVersion(targetBundleId, currentVersion)) {
      return;
    }

    // 4. Download web-bundle.zip silently in background if not already cached locally
    if (!downloadedList.includes(targetBundleId)) {
      await LiveUpdate.downloadBundle({
        artifactType: 'zip',
        bundleId: targetBundleId,
        checksum: manifest.checksum || undefined,
        url: manifest.url
      });
    }

    // 5. Queue new bundle for next clean launch (IndexedDB boutique_pos_db remains untouched on https://localhost)
    await LiveUpdate.setNextBundle({ bundleId: targetBundleId });

    showOtaToast('🔄 አዲስ ማሻሻያ ተዘጋጅቷል! በሚቀጥለው አከፋፈት ስራ ይጀምራል። (Update downloaded & ready!)');
  } catch (err) {
    // Offline or no update manifest available yet -> fail silently
    console.debug('Android OTA silent check notice:', err);
  }
}

/**
 * Windows Desktop (Tauri v2) silent background update check & auto-relaunch
 */
async function runDesktopAutoUpdate() {
  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return;
    }

    const { check } = await import('@tauri-apps/plugin-updater');
    const { relaunch } = await import('@tauri-apps/plugin-process');

    const update = await check();
    if (!update) return;

    await update.downloadAndInstall();

    showOtaToast(
      '🔄 አዲስ ማሻሻያ ተጭኗል! አፑን እንደገና በመክፈት ይጠቀሙ (Update installed! Restarting...)'
    );

    setTimeout(() => {
      relaunch().catch(() => {});
    }, 1500);
  } catch (err) {
    // Offline or network drop -> fail silently without interrupting counter POS
    console.debug('Desktop OTA silent check notice:', err);
  }
}

/**
 * Root OTA bootstrapper called once on app startup
 */
export async function initAutoUpdater(): Promise<void> {
  if (updaterInitialized || typeof window === 'undefined') return;
  updaterInitialized = true;

  if (isCapacitor()) {
    await runAndroidLiveUpdate();
  } else if (isTauri()) {
    await runDesktopAutoUpdate();
  }
}
