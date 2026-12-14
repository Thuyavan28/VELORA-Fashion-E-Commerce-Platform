import { metrics } from '../../theme/metrics';
import { useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { AppState, View, Pressable, StyleSheet, PanResponder, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { ArrowUpRight } from 'lucide-react-native';
import { router, useIsFocused } from 'expo-router';

import Animated, { type SharedValue, useAnimatedStyle, useReducedMotion } from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';
import { useLaunch } from '../../context/LaunchContext';
import { pageContentWidth } from '../../theme';
import { T, Button } from '../common/UI';
import { useReveal } from './useReveal';
import type { Category } from '../../types';

const slides = [
  {
    name: 'Women',
    title: 'Power in red',
    detail: 'Sharp tailoring and bold silhouettes for after hours.',
    slug: 'women',
    cta: 'Shop women',
    image: require('../../assets/editorial/women.jpg'),
    top: 33,
  },
  {
    name: 'Men',
    title: 'Off the clock',
    detail: 'Relaxed shirts and clean lines, from work to weekend.',
    slug: 'men',
    cta: 'Shop men',
    image: require('../../assets/editorial/men.jpg'),
    top: 8,
  },
  {
    name: 'Ethnic wear',
    title: 'Woven stories',
    detail: 'Rich borders and intricate drapes for the festive season.',
    slug: 'ethnic',
    cta: 'Explore ethnic wear',
    image: require('../../assets/editorial/ethnic.jpg'),
    top: 10,
  },
  {
    name: 'Streetwear',
    title: 'City rhythm',
    detail: 'Roomy layers and easy tees for days on the move.',
    slug: 'casual',
    cta: 'Shop streetwear',
    image: require('../../assets/editorial/casual.jpg'),
    top: 5,
  },
  {
    name: 'New arrivals',
    title: 'Into winter',
    detail: 'Discover the latest layers and finishing touches.',
    slug: '',
    cta: 'Shop new arrivals',
    image: require('../../assets/editorial/season.jpg'),
    top: 39,
  },
];
function Enter({
  progress,
  delay,
  children,
}: PropsWithChildren<{ progress: SharedValue<number>; delay: number }>) {
  const st = useAnimatedStyle(() => {
    const t = 1 - Math.min(1, Math.max(0, (progress.value - delay) / 0.52));
    return { opacity: 1 - t * t, transform: [{ translateY: 20 * t * t * t }] };
  });
  return <Animated.View style={st}>{children}</Animated.View>;
}
export function Campaign({ categories }: { categories?: Category[] }) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= 800;
  const { revealed } = useLaunch();
  const focused = useIsFocused();
  const reduced = useReducedMotion();
  const [{ current, previous, dir }, set] = useState({ current: 0, previous: 0, dir: 1 });
  const [paused, pause] = useState(reduced);
  const [interacting, touch] = useState(false);
  const [hover, hovering] = useState(false);
  const [focus, focusWithin] = useState(false);
  const [active, setActive] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setActive(s === 'active'));
    return () => sub.remove();
  }, []);
  const move = (delta: number) =>
    set((s) => ({
      previous: s.current,
      current: (s.current + delta + slides.length) % slides.length,
      dir: Math.sign(delta),
    }));
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
        onPanResponderGrant: () => touch(true),
        onPanResponderTerminate: () => touch(false),
        onPanResponderRelease: (_, g) => {
          touch(false);
          if (Math.abs(g.dx) > 42) move(g.dx < 0 ? 1 : -1);
        },
      }),
    [],
  );
  const running = active && revealed && focused && !paused && !interacting && !hover && !focus;
  useEffect(() => {
    if (running) {
      const timer = setTimeout(() => move(1), 5100);
      return () => clearTimeout(timer);
    }
  }, [current, running]);
  const progress = useReveal(current, revealed);
  const distance = pageContentWidth(width);
  const cover = useAnimatedStyle(() => {
    const p = Math.min(1, progress.value / 0.8);
    const rem = 1 - p * p * (3 - 2 * p);
    return { opacity: 1 - rem * 0.75, transform: [{ translateX: distance * dir * rem }] };
  });
  const photo = useAnimatedStyle(() => {
    const p = Math.min(1, progress.value / 0.8);
    return {
      transform: [
        { translateX: -distance * dir * (1 - p * p * (3 - 2 * p)) * 0.85 },
        { scale: 1.06 - 0.06 * progress.value },
      ],
    };
  });
  const slide = slides[current];
  const category = categories?.find((c) => c.slug === slide.slug);
  const shop = () =>
    router.push(
      category
        ? '/category/' + category._id
        : slide.slug
          ? '/search?collection=' + slide.slug
          : '/search?sort=new',
    );
  const size = wide ? Math.min(62, width * 0.043) : width < 360 ? 31 : width < 500 ? 36 : 42;
  const height = wide
    ? Math.min(560, Math.max(410, distance * 0.42))
    : Math.min(465, Math.max(360, distance * 1.16));
  const scene = (i: number) => (
    <Image
      source={slides[i].image}
      style={StyleSheet.absoluteFill}
      contentFit="cover"
      draggable={false}
      contentPosition={{ top: (slides[i].top + '%') as `${number}%` }}
    />
  );
  return (
    <View
      nativeID="velora-campaign"
      {...pan.panHandlers}
      onTouchStart={() => touch(true)}
      onTouchEnd={() => touch(false)}
      onTouchCancel={() => touch(false)}
      onPointerEnter={(e) => {
        if (e.nativeEvent.pointerType === 'mouse') hovering(true);
      }}
      onPointerLeave={() => hovering(false)}
      style={{
        borderRadius: 14,
        overflow: 'hidden',
        backgroundColor: colors.surface,
        minHeight: height,
        justifyContent: wide ? 'center' : 'flex-end',
      }}
    >
      <Pressable
        style={StyleSheet.absoluteFill}
        accessibilityRole="button"
        accessibilityLabel={paused ? 'Resume campaigns' : 'Pause campaigns'}
        accessibilityHint="Swipe left or right to change collection"
        onFocus={() => focusWithin(true)}
        onBlur={() => focusWithin(false)}
        onPress={() => {
          pause(!paused);
          focusWithin(false);
        }}
      >
        {scene(previous)}
        <Animated.View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, cover]}>
          <Animated.View style={[StyleSheet.absoluteFill, photo]}>{scene(current)}</Animated.View>
        </Animated.View>
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: colors.ink, opacity: current === 3 || current === 4 ? 0.48 : 0.34 },
          ]}
        />
      </Pressable>
      <View
        pointerEvents="box-none"
        style={{
          paddingHorizontal: wide ? Math.min(68, width * 0.04) : width < 360 ? 18 : 22,
          paddingVertical: wide ? metrics.space[40] : metrics.space[24],
          gap: wide ? metrics.space[16] : metrics.space[9],
          maxWidth: wide ? Math.min(560, distance * 0.44) : 425,
        }}
      >
        <Enter progress={progress} delay={0.06}>
          <View style={{ flexDirection: 'row', gap: metrics.space[9], alignItems: 'center' }}>
            <View style={{ width: 24, height: 3, backgroundColor: colors.accent }} />
            <T
              variant="caption"
              color={colors.heroText}
              style={{ letterSpacing: 2, fontFamily: metrics.family.strong }}
            >
              {slide.name.toUpperCase()} / 0{current + 1}
            </T>
          </View>
        </Enter>
        <Enter progress={progress} delay={0.14}>
          <T
            color={colors.heroText}
            variant="display"
            style={{ fontSize: size, lineHeight: Math.ceil(size * 1.1), letterSpacing: -1 }}
          >
            {slide.title}
          </T>
        </Enter>
        <Enter progress={progress} delay={0.28}>
          <T
            color={colors.heroText}
            style={{
              fontSize: wide ? metrics.font[16] : metrics.font[14],
              lineHeight: wide ? metrics.leading[24] : metrics.leading[20],
              minHeight: wide ? 48 : 40,
              maxWidth: 370,
            }}
          >
            {slide.detail}
          </T>
        </Enter>
        <Enter progress={progress} delay={0.43}>
          <View style={{ alignSelf: 'flex-start', marginTop: metrics.space[5] }}>
            <Button
              compact={!wide}
              title={slide.cta}
              onPress={shop}
              icon={<ArrowUpRight size={metrics.icon[18]} color={colors.onPrimary} />}
            />
          </View>
        </Enter>
      </View>
    </View>
  );
}
