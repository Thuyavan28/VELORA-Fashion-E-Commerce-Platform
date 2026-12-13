import { View } from 'react-native';
import Animated, { FadeIn, FadeInDown, useReducedMotion } from 'react-native-reanimated';
import type { PropsWithChildren } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { useLaunch } from '../../context/LaunchContext';

/**
 * Home sections stay mounted beneath the splash, then enter in a deliberate
 * order when the reveal begins. No blank frame is shown between the two.
 */
export function HomeScreenTransition({
  children,
  delay = 0,
  style,
}: PropsWithChildren<{ delay?: number; style?: StyleProp<ViewStyle> }>) {
  const { revealed } = useLaunch();
  const reduced = useReducedMotion();
  if (!revealed || reduced) return <View style={style}>{children}</View>;
  return (
    <Animated.View entering={FadeInDown.duration(500).delay(delay)} style={style}>
      {children}
    </Animated.View>
  );
}

export function HomeFade({
  children,
  delay = 0,
  style,
}: PropsWithChildren<{ delay?: number; style?: StyleProp<ViewStyle> }>) {
  const { revealed } = useLaunch();
  const reduced = useReducedMotion();
  if (!revealed || reduced) return <View style={style}>{children}</View>;
  return (
    <Animated.View entering={FadeIn.duration(360).delay(delay)} style={style}>
      {children}
    </Animated.View>
  );
}
