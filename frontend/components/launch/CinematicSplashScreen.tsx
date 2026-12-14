import { metrics } from '../../theme/metrics';
/**
 * VELORA launch film, 13 Dec 2026.
 *
 * One continuous eight-second cold launch in three movements: atmosphere, the
 * V lockup with a metallic fill and a single reflective sweep, then the
 * staggered wordmark and tagline holding before the frame lifts into Home.
 * Repeat launches inside the same session play the same film compressed.
 */
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { BRAND } from '../../config/brand';
import { useTheme } from '../../context/ThemeContext';
import { useTimeline } from './useTimeline';
import type { Scene } from './timeline';

// A thin V that nearly fills its 200 × 200 viewBox. At the sizes below the
// visible ribbon lands inside the requested 30–38% of a phone screen's width.
const V_RIBBON = 'M14 20 L100 180 L186 20 L150 20 L100 108 L50 20 Z';
const V_LENGTH = 640;
const clamp = Extrapolation.CLAMP;

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedRect = Animated.createAnimatedComponent(Rect);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

function phase(value: number, start: number, end: number) {
  'worklet';
  const x = Math.min(1, Math.max(0, (value - start) / (end - start)));
  return x * x * (3 - 2 * x);
}

function Particle({
  progress,
  index,
  width,
  height,
}: {
  progress: SharedValue<number>;
  index: number;
  width: number;
  height: number;
}) {
  const { colors } = useTheme();
  const left = (((index * 37 + 11) % 100) / 100) * width;
  const top = ((((index * 61 + 7) % 100) / 100) * height * 0.78) + height * 0.11;
  const size = 2 + (index % 3);
  const color = index % 3 === 0 ? colors.primary : index % 3 === 1 ? colors.accent : colors.secondary;
  const style = useAnimatedStyle(() => {
    const start = 0.02 + (index % 8) * 0.012;
    const appear = interpolate(progress.value, [start, start + 0.18], [0, 1], clamp);
    const lift = interpolate(progress.value, [0, 0.86], [0, -(12 + (index % 5) * 8)], clamp);
    return {
      opacity: appear * (0.28 + (index % 4) * 0.07),
      transform: [{ translateY: lift }, { scale: 0.6 + appear * 0.4 }],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left,
          top,
          width: size,
          height: size,
          borderRadius: size,
          backgroundColor: color,
        },
        style,
      ]}
    />
  );
}

function Backdrop({
  progress,
  width,
  height,
}: {
  progress: SharedValue<number>;
  width: number;
  height: number;
}) {
  const reduced = useReducedMotion();
  const { colors } = useTheme();
  const blue = useAnimatedProps(() => ({
    opacity: interpolate(progress.value, [0.01, 0.3], [0, 1], clamp),
  }));
  const orange = useAnimatedProps(() => ({
    opacity: interpolate(progress.value, [0.05, 0.36], [0, 1], clamp),
  }));

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="filmBlue" cx="18%" cy="14%" r="64%">
            <Stop offset="0" stopColor={colors.primary} stopOpacity="0.22" />
            <Stop offset="0.5" stopColor={colors.primary} stopOpacity="0.1" />
            <Stop offset="1" stopColor={colors.primary} stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="filmOrange" cx="84%" cy="86%" r="66%">
            <Stop offset="0" stopColor={colors.accent} stopOpacity="0.16" />
            <Stop offset="0.55" stopColor={colors.accent} stopOpacity="0.09" />
            <Stop offset="1" stopColor={colors.accent} stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="filmNeutral" cx="50%" cy="48%" r="44%">
            <Stop offset="0" stopColor={colors.secondary} stopOpacity="0.07" />
            <Stop offset="1" stopColor={colors.secondary} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x={0} y={0} width={width} height={height} fill="url(#filmNeutral)" />
        <AnimatedRect x={0} y={0} width={width} height={height} fill="url(#filmBlue)" animatedProps={blue} />
        <AnimatedRect x={0} y={0} width={width} height={height} fill="url(#filmOrange)" animatedProps={orange} />
      </Svg>
      {!reduced &&
        Array.from({ length: 14 }, (_, index) => (
          <Particle key={index} index={index} progress={progress} width={width} height={height} />
        ))}
    </View>
  );
}

function LogoV({ progress, size }: { progress: SharedValue<number>; size: number }) {
  const { colors } = useTheme();
  const shell = useAnimatedStyle(() => {
    const enter = interpolate(progress.value, [0, 0.14], [0, 1], clamp);
    const settle = interpolate(progress.value, [0.14, 0.52, 0.68], [0, 1.016, 1], clamp);
    return {
      opacity: enter,
      transform: [{ scale: 0.94 + settle * 0.06 }],
    };
  });
  const outline = useAnimatedProps(() => ({
    strokeDashoffset: V_LENGTH * (1 - interpolate(progress.value, [0.04, 0.32], [0, 1], clamp)),
    opacity: interpolate(progress.value, [0.02, 0.1], [0, 1], clamp),
  }));
  const fill = useAnimatedProps(() => ({
    opacity: interpolate(progress.value, [0.28, 0.42], [0, 1], clamp),
  }));
  const halo = useAnimatedProps(() => ({
    opacity: interpolate(progress.value, [0, 0.24, 0.86, 1], [0, 0.85, 0.85, 0.4], clamp),
  }));
  const sweep = useAnimatedProps(() => ({
    x: interpolate(progress.value, [0.43, 0.56], [-180, 290], clamp),
    opacity: interpolate(progress.value, [0.43, 0.46, 0.53, 0.56], [0, 0.5, 0.5, 0], clamp),
  }));

  return (
    <Animated.View style={[{ width: size, height: size }, shell]} testID="velora-v">
      <Svg width={size} height={size} viewBox="0 0 200 200">
        <Defs>
          <LinearGradient id="filmMetal" x1="0" y1="0" x2="0.85" y2="1">
            <Stop offset="0" stopColor={colors.canvas} />
            <Stop offset="0.24" stopColor={colors.primary} stopOpacity="0.35" />
            <Stop offset="0.48" stopColor={colors.primary} />
            <Stop offset="0.7" stopColor={colors.accent} stopOpacity="0.82" />
            <Stop offset="1" stopColor={colors.accent} />
          </LinearGradient>
          <LinearGradient id="filmEdge" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.primary} stopOpacity="0.9" />
            <Stop offset="0.55" stopColor={colors.accent} stopOpacity="0.75" />
            <Stop offset="1" stopColor={colors.primary} stopOpacity="0.9" />
          </LinearGradient>
          <RadialGradient id="filmHalo" cx="50%" cy="48%" r="52%">
            <Stop offset="0" stopColor={colors.primary} stopOpacity="0.3" />
            <Stop offset="0.58" stopColor={colors.accent} stopOpacity="0.16" />
            <Stop offset="1" stopColor={colors.accent} stopOpacity="0" />
          </RadialGradient>
          <ClipPath id="filmClip">
            <Path d={V_RIBBON} />
          </ClipPath>
        </Defs>
        <AnimatedCircle cx="100" cy="100" r="96" fill="url(#filmHalo)" animatedProps={halo} />
        <AnimatedPath d={V_RIBBON} fill="url(#filmMetal)" animatedProps={fill} />
        <G clipPath="url(#filmClip)">
          <AnimatedRect
            x={-180}
            y="-30"
            width="44"
            height="260"
            fill={colors.canvas}
            transform="rotate(-18 100 100)"
            animatedProps={sweep}
          />
        </G>
        <AnimatedPath
          d={V_RIBBON}
          fill="none"
          stroke="url(#filmEdge)"
          strokeWidth="3.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          strokeDasharray={`${V_LENGTH} ${V_LENGTH}`}
          animatedProps={outline}
        />
      </Svg>
    </Animated.View>
  );
}

function Letter({
  char,
  last,
  index,
  progress,
  fontSize,
  color,
}: {
  char: string;
  last: boolean;
  index: number;
  progress: SharedValue<number>;
  fontSize: number;
  color: string;
}) {
  const style = useAnimatedStyle(() => {
    const start = 0.58 + index * 0.018;
    const enter = interpolate(progress.value, [start, start + 0.085], [0, 1], clamp);
    return {
      opacity: enter,
      transform: [{ translateY: (1 - enter) * 30 }, { rotate: `${(1 - enter) * -3}deg` }],
    };
  });
  return (
    <Animated.Text
      accessible={false}
      style={[
        {
          color,
          fontFamily: metrics.family.display,
          fontSize,
          lineHeight: fontSize * 1.16,
          letterSpacing: 0,
          marginRight: last ? 0 : fontSize * 0.12,
        },
        style,
      ]}
    >
      {char}
    </Animated.Text>
  );
}

function BrandType({ progress }: { progress: SharedValue<number> }) {
  const { width, height } = useWindowDimensions();
  const { colors } = useTheme();
  const fontSize = Math.min(84, Math.max(30, Math.min(width * 0.108, height * 0.066)));
  const last = BRAND.name.length - 1;

  const tagline = useAnimatedStyle(() => {
    const enter = interpolate(progress.value, [0.7, 0.78], [0, 1], clamp);
    return { opacity: enter * 0.92, transform: [{ translateY: (1 - enter) * 10 }] };
  });
  const rule = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.63, 0.73], [0, 1], clamp),
    transform: [{ scaleX: interpolate(progress.value, [0.63, 0.75], [0, 1], clamp) }],
  }));

  return (
    <View style={{ alignItems: 'center' }} testID="velora-wordmark">
      <View accessibilityLabel={BRAND.name} style={{ flexDirection: 'row' }}>
        {Array.from(BRAND.name, (char, index) => (
          <Letter
            key={`${char}-${index}`}
            char={char}
            last={index === last}
            index={index}
            progress={progress}
            fontSize={fontSize}
            color={colors.text}
          />
        ))}
      </View>
      <Animated.View
        style={[
          { width: 44, height: 3, marginTop: metrics.space[18], borderRadius: 3, backgroundColor: colors.primary },
          rule,
        ]}
      />
      <Animated.Text
        style={[
          {
            marginTop: metrics.space[14],
            color: colors.secondary,
            fontFamily: metrics.family.body,
            fontSize: metrics.font[12],
            lineHeight: metrics.leading[18],
            letterSpacing: 2.1,
            textTransform: 'uppercase',
          },
          tagline,
        ]}
      >
        {BRAND.tagline}
      </Animated.Text>
    </View>
  );
}

/**
 * The navigator is already mounted beneath this surface, so Home starts its
 * entrance at SPLASH_REVEAL_AT and the film lifts away without a blank frame.
 * If session restore is slow the film holds its settled lockup instead of
 * showing an empty canvas, and every asset here is local so it cannot stall.
 */
export function CinematicSplashScreen({ mode, ready, onReveal, onFinish }: Scene) {
  const time = useTimeline({ mode, ready, onReveal, onFinish });
  const { width, height } = useWindowDimensions();
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const logoSize = Math.min(Math.max(width * 0.38, 128), 520, height * 0.44);

  const exit = useAnimatedStyle(() => {
    if (reduced) return { opacity: 1, transform: [] };
    const lift = phase(time.value, 0.86, 1);
    return {
      opacity: 1 - lift,
      transform: [{ translateY: -height * 0.08 * lift }, { scale: 1 - 0.012 * lift }],
    };
  });
  const lockup = useAnimatedStyle(() => {
    if (reduced) return { opacity: 1 };
    const settle = phase(time.value, 0.56, 0.72);
    return { transform: [{ translateY: -4 * settle }] };
  });

  return (
    <Animated.View
      accessibilityViewIsModal
      accessibilityLabel={BRAND.name}
      testID="velora-splash"
      style={[
        StyleSheet.absoluteFill,
        {
          zIndex: 1000,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.background,
          overflow: 'hidden',
        },
        exit,
      ]}
    >
      <Backdrop progress={time} width={width} height={height} />
      <Animated.View style={[{ alignItems: 'center', marginTop: -Math.min(56, height * 0.055) }, lockup]}>
        <LogoV progress={time} size={logoSize} />
        <View style={{ height: Math.max(20, height * 0.028) }} />
        <BrandType progress={time} />
      </Animated.View>
    </Animated.View>
  );
}
