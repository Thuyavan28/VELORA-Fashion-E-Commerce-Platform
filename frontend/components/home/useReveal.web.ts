import { useLayoutEffect } from 'react';
import { gsap } from 'gsap';
import { useSharedValue, useReducedMotion } from 'react-native-reanimated';

/**
 * Web uses GSAP for the same 0 → 1 reveal so the hero stays in step with the
 * tab and splash clocks even when the browser throttles worklets.
 */
export function useReveal(key: number, enabled = true) {
  const reduced = useReducedMotion();
  const value = useSharedValue(0);
  useLayoutEffect(() => {
    if (!enabled) {
      value.set(0);
      return;
    }
    if (reduced) {
      value.set(1);
      return;
    }
    value.set(0);
    const frame = { progress: 0 };
    const tween = gsap.to(frame, {
      progress: 1,
      duration: 0.88,
      ease: 'none',
      onUpdate: () => {
        value.set(frame.progress);
      },
    });
    return () => {
      tween.kill();
    };
  }, [key, value, reduced, enabled]);
  return value;
}
