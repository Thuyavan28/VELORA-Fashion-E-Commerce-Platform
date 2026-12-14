import palette from './theme/palette.json';
import BRAND from '../brand.json';
export default {
  expo: {
    owner: 'thuyavan17s-team',
    name: BRAND.name, slug: 'thuyavan17', version: '1.0.0', scheme: BRAND.scheme,
    orientation: 'default', userInterfaceStyle: 'automatic',
    ios: { bundleIdentifier: 'com.velora.shopping', supportsTablet: true },
    android: {
      package: 'com.velora.shopping',
      ...(process.env.GOOGLE_SERVICES_JSON ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON } : {}),
    },
    web: { bundler: 'metro', output: 'single', name: BRAND.name },
    plugins: [
      'expo-router',
      'expo-secure-store',
      'expo-notifications',
      'expo-font',
      'expo-sharing',
      ['expo-splash-screen', { backgroundColor: palette.canvas, dark: { backgroundColor: palette.ink } }]
    ],
    extra: { eas: { projectId: '11b87cb7-2406-4afc-8fc8-8d35bc76ad3b' } }
  }
};
