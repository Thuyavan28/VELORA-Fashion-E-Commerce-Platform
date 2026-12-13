import { useReducedMotion } from 'react-native-reanimated';
import { Stack } from 'expo-router';
export default function AuthLayout() {
  return <Stack screenOptions={{ headerShown: false, animation: useReducedMotion() ? 'none' : 'fade' }} />;
}
