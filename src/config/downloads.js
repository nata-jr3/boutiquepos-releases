/**
 * Configurable Software Release URLs for BoutiquePOS Cloud Native Packages
 * Set VITE_ANDROID_APK_URL and VITE_WINDOWS_EXE_URL in .env or Vercel Environment Variables
 * to serve direct binary downloads anytime without modifying application code.
 */

export const ANDROID_APK_URL = (import.meta.env.VITE_ANDROID_APK_URL || '').trim();
export const WINDOWS_EXE_URL = (import.meta.env.VITE_WINDOWS_EXE_URL || '').trim();
export const WINDOWS_MSI_URL = (import.meta.env.VITE_WINDOWS_MSI_URL || '').trim();

export const RELEASE_CONFIG = {
  version: import.meta.env.VITE_APP_RELEASE_VERSION || '2.0.0',
  android: {
    url: ANDROID_APK_URL,
    isConfigured: Boolean(ANDROID_APK_URL),
    filename: 'BoutiquePOS-Android.apk',
    minOs: 'Android 8.0+',
    sizeHint: '~8 MB'
  },
  windows: {
    url: WINDOWS_EXE_URL,
    msiUrl: WINDOWS_MSI_URL,
    isConfigured: Boolean(WINDOWS_EXE_URL),
    filename: 'BoutiquePOS-Desktop-Setup.exe',
    minOs: 'Windows 10 / 11 (64-bit)',
    sizeHint: '~14 MB'
  }
};
