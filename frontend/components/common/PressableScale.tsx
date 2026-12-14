import { useSinglePress } from '../../hooks/useSinglePress';
import type { PropsWithChildren } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { animation } from '../../theme/animation';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = PropsWithChildren<
  Omit<PressableProps, 'style'> & {
    style?: StyleProp<ViewStyle>;
    /** How far the control travels on press. Keep subtle for large surfaces. */
    scaleTo?: number;
  }
>;

/**
 * A Pressable with velocity-based scale feedback. Feedback starts on the
 * causing frame and settles on a spring, so every tappable surface shares the
 * same physical language. Reduced-motion users keep the plain Pressable.
 */
export function PressableScale({
  children,
  style,
  scaleTo = 0.97,
  onPressIn,
  onPressOut,
  disabled: unavailable,
  onPress,
  ...rest
}: Props) {
  const { press, blocked: disabled, busy } = useSinglePress(onPress, unavailable);
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      accessibilityState={{ ...rest.accessibilityState, disabled, busy: busy || rest.accessibilityState?.busy }}
      onPress={onPress ? press : undefined}
      onPressIn={(event) => {
        if (!reduced && !disabled) scale.set(withSpring(scaleTo, animation.spring.press));
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        if (!reduced) scale.set(withSpring(1, animation.spring.settle));
        onPressOut?.(event);
      }}
      style={[style, animatedStyle]}
    >
      {children}
    </AnimatedPressable>
  );
}
