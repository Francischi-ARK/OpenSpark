import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.openspark.leanday',
  appName: '日减 LeanDay',
  webDir: 'dist',
  ios: {
    contentInset: 'automatic',
    preferredContentMode: 'mobile',
    backgroundColor: '#e8f3f1',
  },
  plugins: {
    LocalNotifications: {
      presentationOptions: ['sound', 'banner', 'list'],
    },
  },
}

export default config
