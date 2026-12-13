import Constants from 'expo-constants';
import { Platform } from 'react-native';

// Expo Go and development builds expose the Metro host (usually the computer's
// LAN address). Reusing it lets a phone reach the API without hard-coding an IP.
function developmentHost() {
  if (Platform.OS === 'web') return 'localhost';
  const hostUri = Constants.expoConfig?.hostUri;
  return hostUri?.split(':')[0] || 'localhost';
}

export const API_URL = process.env.EXPO_PUBLIC_API_URL || `http://${developmentHost()}:5000/api/v1`;
export const SOCKET_URL = process.env.EXPO_PUBLIC_SOCKET_URL || `http://${developmentHost()}:5000`;
