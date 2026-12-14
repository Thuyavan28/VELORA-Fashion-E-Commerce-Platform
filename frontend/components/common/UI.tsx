import { useSinglePress } from '../../hooks/useSinglePress';
import { metrics } from '../../theme/metrics';
import type { PropsWithChildren, ReactNode } from 'react';
import {
  Pressable,
  View,
  Text,
  TextInput,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  type TextInputProps,
  type ViewStyle,
  type StyleProp,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, usePathname } from 'expo-router';
import { ArrowLeft, ChevronRight, LockKeyhole, Minus, Plus } from 'lucide-react-native';
import Animated, {
  Easing,
  FadeIn,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../stores/auth';
import { errorMessage } from '../../services/api';
import { layout, pageGutter, pageSectionGap, type typography } from '../../theme';
import { animation } from '../../theme/animation';
import { PressableScale } from './PressableScale';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function T({
  children,
  variant = 'body',
  muted = false,
  color,
  style,
  numberOfLines,
}: PropsWithChildren<{
  variant?: keyof typeof typography;
  muted?: boolean;
  color?: string;
  style?: StyleProp<import('react-native').TextStyle>;
  numberOfLines?: number;
}>) {
  const theme = useTheme();
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[
        theme.typography[variant],
        { color: color || (muted ? theme.colors.secondary : theme.colors.text) },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

export function Button({
  title,
  onPress,
  disabled,
  loading,
  secondary,
  compact,
  icon,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  secondary?: boolean | 'payment' | 'neutral';
  compact?: boolean;
  icon?: ReactNode;
}) {
  const { colors, spacing, radius } = useTheme();
  const reduced = useReducedMotion();
  const press = useSharedValue(0);
  const { press: activate, blocked, busy } = useSinglePress(onPress, disabled || loading);
  const fill = blocked ? colors.buttonDisabled
    : secondary === 'neutral' ? colors.buttonNeutral
    : secondary === 'payment' ? colors.paymentAccent
    : secondary ? colors.buttonSecondary : colors.buttonPrimary;
  const animated = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - press.value * 0.03 }],
    backgroundColor: secondary || blocked
      ? fill
      : interpolateColor(press.value, [0, 1], [fill, colors.primaryPressed]),
  }));
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: blocked, busy: busy || loading }}
      disabled={blocked}
      onPress={activate}
      onPressIn={() => {
        if (!reduced && !blocked) press.set(withTiming(1, { duration: animation.duration.micro }));
      }}
      onPressOut={() => {
        if (!reduced) press.set(withSpring(0, animation.spring.settle));
      }}
      style={[
        {
          minHeight: compact ? 42 : 52,
          paddingHorizontal: compact ? spacing.md : spacing.lg,
          paddingVertical: compact ? spacing.sm : spacing.md,
          borderRadius: compact ? radius.sm : radius.md,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing.sm,
          backgroundColor: fill,
        },
        animated,
      ]}
    >
      {icon}
      <T
        variant="button"
        color={secondary === 'payment' && !blocked ? colors.onOrange : colors.onPrimary}
        style={{
          flexShrink: 1, textAlign: 'center', fontSize: compact ? metrics.font[14] : metrics.font[15],
          ...(secondary === 'payment' && !blocked ? {
            textShadowColor: colors.orangeLabelShadow, textShadowRadius: 2, textShadowOffset: { width: 0, height: 1 },
          } : {}),
        }}
      >
        {loading ? 'Please wait…' : title}
      </T>
    </AnimatedPressable>
  );
}

export function IconButton({
  label,
  children,
  onPress,
}: PropsWithChildren<{ label: string; onPress: () => void }>) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      scaleTo={0.86}
      style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}
    >
      {children}
    </PressableScale>
  );
}

export function Field({
  label,
  error,
  right,
  ...props
}: TextInputProps & { label: string; error?: string; right?: ReactNode }) {
  const { colors, spacing, radius, typography } = useTheme();
  return (
    <View style={{ gap: spacing.sm }}>
      <T variant="caption" style={{ fontWeight: '500', letterSpacing: 0.15 }}>
        {label}
      </T>
      <View style={{ justifyContent: 'center' }}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.secondary}
          selectionColor={colors.primary}
          cursorColor={colors.primary}
          {...props}
          style={[
            {
              ...typography.body,
              backgroundColor: colors.input,
              color: colors.text,
              paddingHorizontal: spacing.lg,
              paddingVertical: spacing.md,
              paddingRight: right ? 54 : spacing.lg,
              minHeight: 52,
              borderWidth: 1,
              borderColor: error ? colors.error : colors.border,
              borderRadius: radius.sm,
            },
            props.style,
          ]}
        />
        {right ? (
          <View style={{ position: 'absolute', right: 4, top: 0, bottom: 0, justifyContent: 'center' }}>
            {right}
          </View>
        ) : null}
      </View>
      {error && (
        <T variant="caption" color={colors.error}>
          {error}
        </T>
      )}
    </View>
  );
}

// Keep the entrance stable across query updates and avoid a second slide during navigation.
const screenEntrance = FadeIn.duration(animation.duration.quick).easing(
  Easing.bezier(...animation.easing.enter),
);

export function Screen({
  children,
  title,
  scroll = true,
  centered = false,
  back = false,
  right,
  animate = true,
}: PropsWithChildren<{
  title?: string;
  scroll?: boolean;
  centered?: boolean;
  back?: boolean;
  right?: ReactNode;
  animate?: boolean;
}>) {
  const { colors, spacing } = useTheme();
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const pathname = usePathname();
  const maxWidth = /^\/(settings|orders?|addresses|payment-status|notifications|profile)/.test(pathname)
    ? 920
    : layout.maxContentWidth;
  const gutter = pageGutter(width);
  const gap = pathname === '/' && width < 600 ? 22 : pageSectionGap(width);

  const content = (
    <Animated.View
      entering={reduced || !animate ? undefined : screenEntrance}
      style={{
        width: '100%',
        maxWidth,
        alignSelf: 'center',
        paddingHorizontal: gutter,
        paddingVertical: width >= 768 ? spacing.xxl : spacing.xl,
        gap,
        flex: scroll ? undefined : 1,
      }}
    >
      {children}
    </Animated.View>
  );
  return (
    <SafeAreaView
      edges={
        width >= 960
          ? ['left', 'right', 'bottom']
          : back
            ? ['top', 'left', 'right', 'bottom']
            : ['top', 'left', 'right']
      }
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      {title && (
        <View style={{ borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              width: '100%',
              maxWidth,
              alignSelf: 'center',
              paddingHorizontal: gutter,
              minHeight: 64,
            }}
          >
            {back && (
              <IconButton
                label="Back"
                onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
              >
                <ArrowLeft color={colors.text} size={metrics.icon[22]} />
              </IconButton>
            )}
            <T
              variant="heading"
              style={{ flex: 1, fontSize: width < 380 ? metrics.font[20] : metrics.font[24], marginLeft: back ? spacing.xs : 0 }}
            >
              {title}
            </T>
            {right}
          </View>
        </View>
      )}
      {scroll ? (
        <ScrollView
          nativeID="velora-page-scroll"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={
            centered ? { flexGrow: 1, justifyContent: 'center' } : { paddingBottom: spacing.section }
          }
        >
          {content}
        </ScrollView>
      ) : (
        content
      )}
    </SafeAreaView>
  );
}

export function Panel({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  const { colors, spacing, radius } = useTheme();
  return (
    <View
      style={[
        {
          padding: spacing.xl,
          gap: spacing.lg,
          backgroundColor: colors.surface,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: colors.border,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Eyebrow({ children, color }: PropsWithChildren<{ color?: string }>) {
  const { colors, typography } = useTheme();
  return (
    <Text
      style={[
        typography.caption,
        {
          color: color || colors.link,
          fontFamily: metrics.family.strong,
          letterSpacing: 2.2,
          textTransform: 'uppercase',
        },
      ]}
    >
      {children}
    </Text>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  disabled,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { colors, spacing, radius } = useTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      scaleTo={0.96}
      style={{
        minHeight: 44,
        justifyContent: 'center',
        paddingHorizontal: spacing.lg,
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: selected ? colors.primary : 'transparent',
        backgroundColor: disabled
          ? colors.buttonDisabled
          : selected
            ? colors.buttonPrimary
            : colors.buttonSecondary,
      }}
    >
      <T
        variant="caption"
        color={colors.onPrimary}
        style={{ textDecorationLine: disabled ? 'line-through' : 'none' }}
      >
        {label}
      </T>
    </PressableScale>
  );
}

export function QtyStepper({
  value,
  onDecrease,
  onIncrease,
  min = 1,
  max = 10,
  disabled,
}: {
  value: number;
  onDecrease: () => void;
  onIncrease: () => void;
  min?: number;
  max?: number;
  disabled?: boolean;
}) {
  const { colors, radius, spacing } = useTheme();
  const stepButton = (label: string, icon: ReactNode, action: () => void, blocked: boolean) => (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled || blocked}
      onPress={action}
      scaleTo={0.82}
      style={{
        width: 38,
        height: 38,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled || blocked ? 0.35 : 1,
      }}
    >
      {icon}
    </PressableScale>
  );
  return (
    <View
      accessibilityLabel={`Quantity ${value}`}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.pill,
        backgroundColor: colors.input,
        overflow: 'hidden',
      }}
    >
      {stepButton('Decrease quantity', <Minus size={metrics.icon[16]} color={colors.text} />, onDecrease, value <= min)}
      <T style={{ minWidth: spacing.xxl, textAlign: 'center', fontWeight: '600' }}>{value}</T>
      {stepButton('Increase quantity', <Plus size={metrics.icon[16]} color={colors.text} />, onIncrease, value >= max)}
    </View>
  );
}

export function SectionHeader({
  title,
  caption,
  action,
}: {
  title: string;
  caption?: string;
  action?: ReactNode;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        gap: metrics.space[16],
        minHeight: 44,
      }}
    >
      <View style={{ flex: 1, gap: metrics.space[4] }}>
        <T variant="heading">{title}</T>
        {caption ? (
          <T variant="caption" muted>
            {caption}
          </T>
        ) : null}
      </View>
      {action}
    </View>
  );
}

export function Message({ error, text, retry }: { error?: unknown; text?: string; retry?: () => void }) {
  const { colors, spacing } = useTheme();
  return (
    <View
      accessibilityRole="alert"
      style={{
        gap: spacing.md,
        padding: spacing.md,
        borderRadius: 12,
        backgroundColor: error ? colors.error + '12' : colors.surface,
      }}
    >
      <T color={error ? colors.error : colors.secondary}>{text || errorMessage(error)}</T>
      {retry && <Button title="Try again" secondary compact onPress={retry} />}
    </View>
  );
}

export function Loading() {
  const { colors, radius, spacing } = useTheme();
  return (
    <View accessibilityLabel="Loading" style={{ gap: spacing.md }}>
      {[1, 2, 3].map((i) => (
        <View
          key={i}
          style={{
            height: i === 1 ? 180 : 24,
            backgroundColor: colors.surface,
            borderRadius: radius.sm,
            width: i === 3 ? '60%' : '100%',
          }}
        />
      ))}
    </View>
  );
}

export function Empty({
  title,
  description = 'Explore the collections to find something you love.',
}: {
  title: string;
  description?: string;
}) {
  return (
    <Panel>
      <T variant="heading">{title}</T>
      <T muted>{description}</T>
      <Button title="Explore collections" onPress={() => router.push('/(tabs)/categories')} />
    </Panel>
  );
}

export function AuthGate({ children }: PropsWithChildren) {
  const user = useAuth((s) => s.user);
  const pathname = usePathname();
  const { colors, spacing, radius } = useTheme();
  return user ? (
    children
  ) : (
    <Panel style={{ alignItems: 'center', paddingVertical: spacing.section, gap: spacing.lg }}>
      <View
        style={{
          width: 60,
          height: 60,
          borderRadius: radius.pill,
          backgroundColor: colors.tint,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <LockKeyhole size={metrics.icon[26]} color={colors.link} />
      </View>
      <View style={{ alignItems: 'center', gap: spacing.xs, maxWidth: 380 }}>
        <Eyebrow>Your account</Eyebrow>
        <T variant="title" style={{ textAlign: 'center' }}>
          Sign in to continue
        </T>
        <T muted style={{ textAlign: 'center' }}>
          Your bag, wishlist and recent finds stay with you across every device.
        </T>
      </View>
      <Button
        title="Sign in or create an account"
        onPress={() => router.push({ pathname: '/(auth)/login', params: { returnTo: pathname } })}
      />
      <T variant="caption" muted style={{ textAlign: 'center' }}>
        Your details stay private. No payment information is stored.
      </T>
    </Panel>
  );
}

export function MenuRow({
  title,
  detail,
  icon,
  onPress,
  last,
}: {
  title: string;
  detail?: string;
  icon?: ReactNode;
  onPress: () => void;
  last?: boolean;
}) {
  const { colors, spacing, radius } = useTheme();
  return (
    <PressableScale
      accessibilityRole="link"
      onPress={onPress}
      scaleTo={0.995}
      style={{
        flexDirection: 'row',
        minHeight: 62,
        alignItems: 'center',
        gap: spacing.md,
        paddingVertical: spacing.sm,
        paddingHorizontal: spacing.md,
        backgroundColor: colors.menuSurface,
        borderRadius: last === undefined ? radius.md : 0,
        borderBottomWidth: last === false ? StyleSheet.hairlineWidth : 0,
        borderColor: colors.menuDivider,
      }}
    >
      {icon ? (
        <View
          style={{
            width: 38,
            height: 38,
            borderRadius: radius.sm,
            backgroundColor: colors.menuIconSurface,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {icon}
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <T color={colors.menuText}>{title}</T>
        {detail ? (
          <T variant="caption" color={colors.menuText}>
            {detail}
          </T>
        ) : null}
      </View>
      <ChevronRight size={metrics.icon[18]} color={colors.menuChevron} />
    </PressableScale>
  );
}
