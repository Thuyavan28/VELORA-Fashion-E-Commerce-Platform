import { useEffect } from 'react';
import {
  useSharedValue,
  useReducedMotion,
  withTiming,
  cancelAnimation,
  Easing,
} from 'react-native-reanimated';

/**
 * One progress value drives the hero's entrance and its slide change. While
 * `enabled` is false the value waits at zero, so the composition is still
 * unseen when the splash lifts and then performs for the first time.
 */
export function useReveal(key: number, enabled = true) {
  const reduced = useReducedMotion();
  const value = useSharedValue(0);
  useEffect(() => {
    if (!enabled) {
      value.set(0);
      return;
    }
    if (reduced) {
      value.set(1);
      return;
    }
    value.set(0);
    value.set(withTiming(1, { duration: 880, easing: Easing.linear }));
    return () => cancelAnimation(value);
  }, [value, key, reduced, enabled]);
  return value;
}
