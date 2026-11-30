/**
 * Configurable Software Release URLs for BoutiquePOS Cloud Native Packages
 * Set VITE_ANDROID_APK_URL and VITE_WINDOWS_EXE_URL in .env or Vercel Environment Variables
 * to serve newer release binaries anytime without modifying application code.
 */

export const ANDROID_APK_URL = (
  import.meta.env.VITE_ANDROID_APK_URL ||
  'https://github.com/nata-jr3/boutiquepos-releases/releases/download/v1.0.3/BoutiquePOS-v1.0.3.apk'
).trim();

export const WINDOWS_EXE_URL = (
  import.meta.env.VITE_WINDOWS_EXE_URL ||
  'https://github.com/nata-jr3/boutiquepos-releases/releases/download/v1.0.3/BoutiquePOS-Setup-v1.0.3.exe'
).trim();

export const WINDOWS_MSI_URL = (import.meta.env.VITE_WINDOWS_MSI_URL || '').trim();

export const RELEASE_CONFIG = {
  version: import.meta.env.VITE_APP_RELEASE_VERSION || '1.0.3',
  android: {
    url: ANDROID_APK_URL,
    isConfigured: Boolean(ANDROID_APK_URL),
    filename: 'BoutiquePOS-v1.0.3.apk',
    minOs: 'Android 8.0+',
    sizeHint: '~7.9 MB'
  },
  windows: {
    url: WINDOWS_EXE_URL,
    msiUrl: WINDOWS_MSI_URL,
    isConfigured: Boolean(WINDOWS_EXE_URL),
    filename: 'BoutiquePOS-Setup-v1.0.3.exe',
    minOs: 'Windows 10 / 11 (64-bit)',
    sizeHint: '~3.8 MB'
  }
};
