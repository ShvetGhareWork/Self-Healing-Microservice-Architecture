import { ExpoConfig, ConfigContext } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'MediCore Patient',
  slug: 'medicore-patient',
  version: '1.0.0',
  orientation: 'portrait',
  scheme: 'medicore-patient',
  userInterfaceStyle: 'light',
  ios: {
    supportsTablet: true,
  },
  android: {
    adaptiveIcon: {
      backgroundColor: '#E6F4FE',
    },
    predictiveBackGestureEnabled: false,
  },
  plugins: ['expo-router', 'expo-secure-store'],
  extra: {
    // Priority: process.env.EXPO_PUBLIC_API_BASE_URL -> default Android emulator fallback -> localhost
    apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL || 'http://10.0.2.2:8080',
  },
});
