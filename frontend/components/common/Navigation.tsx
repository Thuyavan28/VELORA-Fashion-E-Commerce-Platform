import { metrics } from '../../theme/metrics';
import { useEffect } from 'react';
import { View, Pressable, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, usePathname } from 'expo-router';
import { House, LayoutGrid, Heart, ShoppingBag, UserRound, Search, Bell } from 'lucide-react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  FadeInDown,
} from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';
import { useUnreadCount } from '../../hooks/useInbox';
import { useBag } from '../../hooks/useCommerce';
import { BRAND } from '../../config/brand';
import { layout, pageGutter, elevation } from '../../theme';
import { animation } from '../../theme/animation';
import { T, IconButton } from './UI';

const tabs = [
  ['Home', House, '/'],
  ['Categories', LayoutGrid, '/categories'],
  ['Wishlist', Heart, '/wishlist'],
  ['Bag', ShoppingBag, '/bag'],
  ['Profile', UserRound, '/profile'],
] as const;
function BagCount() {
  const bag = useBag();
  const count =
    bag.data?.items.reduce((n, row) => (row.itemState === 'active' ? n + row.quantity : n), 0) ?? 0;
  return <Count count={count} />;
}
function Count({ count }: { count: number }) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  return count ? (
    <Animated.View
      key={count}
      entering={reduced ? undefined : FadeInDown.duration(220)}
      style={{
        position: 'absolute',
        top: -7,
        right: -11,
        justifyContent: 'center',
        height: 18,
        backgroundColor: colors.badge,
        minWidth: 18,
        paddingHorizontal: metrics.space[3],
        borderRadius: 12,
        alignItems: 'center',
      }}
    >
      <T variant="caption" color={colors.onAccent} style={{ fontSize: metrics.font[11], fontWeight: '600' }}>
        {count > 99 ? '99+' : count}
      </T>
    </Animated.View>
  ) : null;
}
function Actions({ desktop = false }) {
  const { colors } = useTheme();
  const path = usePathname();
  const unread = useUnreadCount();
  const actions = desktop
    ? ([['Notifications', Bell, '/notifications'], ...tabs.slice(2)] as const)
    : ([['Notifications', Bell, '/notifications'], tabs[3]] as const);
  return (
    <View style={{ flexDirection: 'row' }}>
      {actions.map(([label, Icon, url]) => (
        <IconButton
          key={label}
          label={label === 'Notifications' && unread ? `Notifications, ${unread} unread` : label}
          onPress={() => router.navigate(url as never)}
        >
          <View>
            <Icon size={metrics.icon[22]} strokeWidth={1.8} color={path === url ? colors.link : colors.text} />
            {label === 'Notifications' && <Count count={unread} />}
            {label === 'Bag' && <BagCount />}
          </View>
        </IconButton>
      ))}
    </View>
  );
}
function SearchLink() {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="search"
      accessibilityLabel="Search products"
      onPress={() => router.push('/search')}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: 46,
        paddingHorizontal: metrics.space[16],
        gap: metrics.space[10],
        backgroundColor: pressed ? colors.tint : colors.input,
        borderRadius: 8,
      })}
    >
      <Search size={metrics.icon[19]} color={colors.link} />
      <T variant="nav" muted numberOfLines={1} style={{ flex: 1 }}>
        Search styles and brands
      </T>
    </Pressable>
  );
}
export function MobileHeader() {
  const { width } = useWindowDimensions();
  if (width >= 960) return null;
  return (
    <View style={{ gap: metrics.space[16] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View>
          <T variant="wordmark">{BRAND.name}</T>
          <T muted variant="caption">
            {BRAND.tagline}
          </T>
        </View>
        <Actions />
      </View>
      <SearchLink />
    </View>
  );
}
export function DesktopHeader() {
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const path = usePathname();
  if (width < 960) return null;
  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={{ borderBottomWidth: 1, borderColor: colors.border }}
    >
      <View
        style={{
          alignSelf: 'center',
          width: '100%',
          maxWidth: layout.maxContentWidth,
          paddingHorizontal: pageGutter(width),
          minHeight: 86,
          flexDirection: 'row',
          alignItems: 'center',
          gap: width < 1150 ? metrics.space[20] : metrics.space[38],
        }}
      >
        <Pressable accessibilityRole="link" onPress={() => router.navigate('/')}>
          <T variant="wordmark">{BRAND.name}</T>
        </Pressable>
        {([...tabs.slice(0, 2), ['New arrivals', null, '/search?sort=new']] as const).map(
          ([label, , url]) => (
            <Pressable
              key={label}
              accessibilityRole="link"
              onPress={() => router.navigate(url as never)}
              style={({ pressed }) => ({
                paddingVertical: metrics.space[12],
                borderBottomColor: path === url || pressed ? colors.primary : 'transparent',
                borderBottomWidth: 3,
              })}
            >
              <T variant="nav" color={path === url ? colors.link : colors.text}>
                {label}
              </T>
            </Pressable>
          ),
        )}
        <View style={{ flex: 1 }}>
          <SearchLink />
        </View>
        <Actions desktop />
      </View>
    </SafeAreaView>
  );
}
function Tab({ index, active, go }: { index: number; active: boolean; go: () => void }) {
  const [label, Icon] = tabs[index];
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const progress = useSharedValue(active ? 1 : 0);
  useEffect(() => {
    progress.set(reduced ? (active ? 1 : 0) : withSpring(active ? 1 : 0, animation.spring.settle));
  }, [active, progress, reduced]);
  const icon = useAnimatedStyle(() => ({
    transform: [{ translateY: -1 * progress.value }, { scale: 1 + 0.045 * progress.value }],
  }));

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      onPress={go}
      style={({ pressed }) => ({
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: metrics.space[3],
        opacity: pressed ? 0.64 : 1,
      })}
    >
      <Animated.View style={icon}>
        <Icon size={metrics.icon[23]} strokeWidth={active ? 2.3 : 1.85} color={active ? colors.link : colors.secondary} />
        {index === 3 && <BagCount />}
      </Animated.View>

      <T
        variant="nav"
        numberOfLines={1}
        color={active ? colors.link : colors.secondary}
        style={{
          fontFamily: active ? 'Inter_600SemiBold' : 'Inter_500Medium',
          fontSize: width < 370 ? metrics.font[11] : width < 500 ? metrics.font[12] : metrics.font[13],
          lineHeight: metrics.leading[17],
          letterSpacing: -0.18,
        }}
      >
        {label}
      </T>
    </Pressable>
  );
}
export function MobileTabs({ index, select }: { index: number; select: (i: number) => void }) {
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const safe = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const barWidth = Math.max(0, width - safe.left - safe.right);
  const tabWidth = barWidth / 5;
  const barLength = Math.min(42, tabWidth * 0.45);
  const x = useSharedValue(index);
  useEffect(() => {
    x.set(reduced ? index : withSpring(index, animation.spring.slide));
  }, [index, x, reduced]);
  const indicator = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value * tabWidth + (tabWidth - barLength) / 2 }],
  }));
  if (width >= 960) return null;
  return (
    <View
      style={[
        elevation.navigation,
        {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          paddingBottom: safe.bottom,
          paddingLeft: safe.left,
          paddingRight: safe.right,
        },
      ]}
    >
      <View style={{ flexDirection: 'row', minHeight: 64, paddingVertical: metrics.space[8] }}>
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              top: -1,
              left: 0,
              width: barLength,
              height: 3,
              borderRadius: 2,
              backgroundColor: colors.primary,
            },
            indicator,
          ]}
        />
        {tabs.map(([label], i) => (
          <Tab key={label} index={i} active={i === index} go={() => select(i)} />
        ))}
      </View>
    </View>
  );
}
