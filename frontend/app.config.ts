import palette from './theme/palette.json';
import BRAND from '../brand.json';
export default {
  expo: {
    name: BRAND.name, slug: BRAND.slug, version: '1.0.0', scheme: BRAND.scheme,
    orientation: 'default', userInterfaceStyle: 'automatic',
    ios: { bundleIdentifier: 'com.velora.shopping', supportsTablet: true },
    android: { package: 'com.velora.shopping' },
    web: { bundler: 'metro', output: 'single', name: BRAND.name },
    plugins: [
      'expo-router',
      'expo-secure-store',
      'expo-notifications',
      'expo-font',
      'expo-sharing',
      ['expo-splash-screen', { backgroundColor: palette.canvas, dark: { backgroundColor: palette.ink } }]
    ],
    extra: { eas: { projectId: process.env.EXPO_PUBLIC_EAS_PROJECT_ID } }
  }
};
