import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.rafic.alsalah',
  appName: 'رفيق الصلاة',
  webDir: 'dist',
  bundledWebRuntime: false,
  android: { allowMixedContent: false },
}

export default config
