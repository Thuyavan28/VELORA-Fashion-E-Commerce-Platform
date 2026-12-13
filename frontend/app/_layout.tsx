import '../global.css';
import { useLayoutEffect, useRef, useCallback, useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts, Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { Outfit_600SemiBold, Outfit_700Bold, Outfit_800ExtraBold } from '@expo-google-fonts/outfit';
import { DesktopHeader } from '../components/common/Navigation';
import { Toast } from '../components/common/Toast';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  useReducedMotion,
} from 'react-native-reanimated';
import { View } from 'react-native';
import { ThemeProvider, useTheme } from '../context/ThemeContext';
import { LaunchProvider } from '../context/LaunchContext';
import { useAuth } from '../stores/auth';
import { useThemeStore } from '../stores/theme';
import { useGuestBag } from '../stores/guestBag';
import { queryClient } from '../services/api';
import { useSync } from '../hooks/useSync';
import { takeLaunchMode } from '../services/launch';
import { T, Button } from '../components/common/UI';
import { CinematicSplashScreen } from '../components/launch/CinematicSplashScreen';
import type { SplashMode } from '../components/launch/timeline';

void SplashScreen.preventAutoHideAsync();

function Navigator() {
  const { colors, isDark, spacing } = useTheme();
  const previous = useRef(colors.background);
  const opacity = useSharedValue(0);
  const wash = useSharedValue(colors.background);
  const transition = useAnimatedStyle(() => ({ opacity: opacity.value, backgroundColor: wash.value }));
  const ownerId = useAuth((s) => s.user?._id);
  const signedIn = !!ownerId;
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    if (previous.current !== colors.background) {
      wash.set(previous.current);
      previous.current = colors.background;
      if (!reduced) {
        opacity.set(0.64);
        opacity.set(withTiming(0, { duration: 280 }));
      }
    }
  }, [colors.background, opacity, wash, reduced]);
  const { warning, clearWarning } = useSync();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {warning ? (
        <View style={{ backgroundColor: colors.surface, padding: spacing.md }}>
          <T variant="caption">{warning}</T>
          <Button title="Dismiss" secondary onPress={clearWarning} />
        </View>
      ) : null}
      {signedIn && <DesktopHeader />}
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: reduced ? 'none' : 'fade',
        }}
      >
        <Stack.Protected guard={signedIn}>
          {[
            '(tabs)',
            'addresses',
            'category/[id]',
            'checkout',
            'notifications',
            'order/[id]',
            'orders',
            'payment-status',
            'recently-viewed',
            'search',
            'settings/appearance',
            'settings/index',
            'settings/notifications',
            'settings/payments',
          ].map((name) => (
            <Stack.Screen key={name} name={name} />
          ))}
        </Stack.Protected>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="product/[id]" />
      </Stack>
      <Toast key={ownerId} />
      {!reduced && (
        <Animated.View
          pointerEvents="none"
          style={[{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }, transition]}
        />
      )}
    </View>
  );
}

export default function Root() {
  const authReady = useAuth((s) => s.ready);
  const themeReady = useThemeStore((s) => s.ready);
  const [mode, setMode] = useState<'full' | 'quick' | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [splashDone, setSplashDone] = useState(false);
  const [fonts, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Outfit_600SemiBold,
    Outfit_700Bold,
    Outfit_800ExtraBold,
  });

  useEffect(() => {
    void useAuth.getState().restore();
    void useThemeStore.getState().restore();
    void useGuestBag.getState().restore();
    void takeLaunchMode()
      .then(setMode)
      .catch(() => setMode('full'));
  }, []);

  // The native splash stays up until the brand fonts are available, so the
  // custom composition never flashes a fallback wordmark.
  const ready = themeReady && mode !== null && (fonts || !!fontError);
  const initialized = authReady && (fonts || !!fontError);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  const onReveal = useCallback(() => setRevealed(true), []);
  const onFinish = useCallback(() => setSplashDone(true), []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            {ready ? (
              <LaunchProvider revealed={revealed} mode={mode as SplashMode}>
                <View style={{ flex: 1 }}>
                  {initialized && <Navigator />}
                  {!splashDone ? (
                    <CinematicSplashScreen
                      mode={mode!}
                      ready={initialized && revealed}
                      onReveal={onReveal}
                      onFinish={onFinish}
                    />
                  ) : null}
                </View>
              </LaunchProvider>
            ) : null}
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
