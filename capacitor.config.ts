import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'et.pro.boutiquepos',
  appName: 'BoutiquePOS',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 0
    },
    LiveUpdate: {
      autoUpdateStrategy: 'background',
      autoBlockRolledBackBundles: true,
      autoDeleteBundles: true,
      readyTimeout: 10000
    }
  }
};

export default config;
