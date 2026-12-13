import { useEffect } from 'react';
import {
  cancelAnimation,
  Easing,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { SPLASH_DURATION, SPLASH_REDUCED_DURATION, SPLASH_REVEAL_AT, type Scene } from './timeline';

/**
 * Drives the splash with one normalised clock (0 → 1). The reveal happens just
 * before the exit so Home is already running its entrance as the curtain lifts.
 * If Home is not ready, the film holds on its final lockup instead of showing
 * a blank frame.
 */
export function useTimeline({ mode, ready, onReveal, onFinish }: Scene) {
  const time = useSharedValue(0);
  const reduced = useReducedMotion();
  const total = SPLASH_DURATION[mode];

  useEffect(() => {
    if (reduced) {
      time.set(SPLASH_REVEAL_AT);
      onReveal();
      return;
    }
    time.set(
      withTiming(SPLASH_REVEAL_AT, { duration: total * SPLASH_REVEAL_AT, easing: Easing.linear }, (done) => {
        if (done) scheduleOnRN(onReveal);
      }),
    );
    return () => cancelAnimation(time);
  }, [time, total, reduced, onReveal]);

  useEffect(() => {
    if (!ready) return;
    if (reduced) {
      // Hold the settled lockup briefly, then let the mounted navigator take
      // over. This is a timed cut, not a permanently stuck splash.
      const timer = setTimeout(onFinish, SPLASH_REDUCED_DURATION);
      return () => clearTimeout(timer);
    }
    time.set(
      withTiming(
        1,
        { duration: total * (1 - SPLASH_REVEAL_AT), easing: Easing.inOut(Easing.cubic) },
        (done) => {
          if (done) scheduleOnRN(onFinish);
        },
      ),
    );
  }, [time, total, ready, reduced, onFinish]);

  return time;
}
