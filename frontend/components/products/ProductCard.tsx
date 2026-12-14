import { metrics } from '../../theme/metrics';
import { memo, useEffect, useRef, useState } from 'react';
import { View, Pressable } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Price, Purchase } from './Purchase';
import { Sheet } from '../common/Feedback';
import { Heart, ShoppingBag } from 'lucide-react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  useReducedMotion,
} from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';
import { animation } from '../../theme/animation';
import { useAuth } from '../../stores/auth';
import { useWishlist } from '../../hooks/useCommerce';
import { api, queryClient } from '../../services/api';
import { T, IconButton, Message, Button } from '../common/UI';
import type { Product } from '../../types';
export const ProductCard = memo(function ProductCard({
  product,
  width = 190,
}: {
  product: Product;
  width?: number;
}) {
  const { colors, radius } = useTheme();
  const user = useAuth((s) => s.user);
  const wishlist = useWishlist();
  const saved = wishlist.data?.some((i) => i.productId?._id === product._id);
  const [error, setError] = useState<unknown>();
  const [pending, setPending] = useState(false);
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const heart = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const press = useSharedValue(0);
  const shell = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - press.value * 0.02 }],
    opacity: 1 - press.value * 0.05,
  }));
  const image = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + press.value * 0.04 }],
  }));
  const toggle = async () => {
    if (!user) {
      router.push('/(auth)/login');
      return;
    }
    if (pending) return;
    setPending(true);
    setError(undefined);
    if (!reduced) {
      scale.set(0.78);
      scale.set(withTiming(1, { duration: 220 }));
    }
    try {
      if (saved) await api.delete(`/wishlist/${product._id}`);
      else await api.post('/wishlist', { productId: product._id });
      await queryClient.invalidateQueries({ queryKey: ['wishlist'] });
      await queryClient.invalidateQueries({ queryKey: ['recommendations'] });
    } catch (e) {
      setError(e);
    } finally {
      setPending(false);
    }
  };
  const available = product.variants.some((v) => v.stock > 0);
  const [quick, show] = useState(false);
  const [hover, setHover] = useState(false);
  // Avoid switching photos as the pointer crosses cards during scrolling.
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(hoverTimer.current), []);
  const view = () => {
    show(false);
    router.push('/product/' + product._id);
  };
  return (
    <Animated.View style={[{ width, gap: metrics.space[10] }, shell]}>
      <View style={{ borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.surface }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={'View ' + product.name}
          onPress={view}
          onHoverIn={() => {
            if (reduced || product.images.length < 2) return;
            clearTimeout(hoverTimer.current);
            hoverTimer.current = setTimeout(() => setHover(true), animation.duration.press);
          }}
          onHoverOut={() => {
            clearTimeout(hoverTimer.current);
            setHover(false);
          }}
          onPressIn={() => {
            if (!reduced) press.set(withTiming(1, { duration: animation.duration.micro }));
          }}
          onPressOut={() => {
            if (!reduced) press.set(withSpring(0, animation.spring.settle));
          }}
        >
          <View style={{ overflow: 'hidden' }}>
            <Animated.View style={image}>
              <Image
                source={product.images[hover && !reduced && product.images.length > 1 ? 1 : 0]}
                contentPosition={{ top: '32%' }}
                transition={reduced ? 0 : 260}
                style={{ width, height: width * 1.27 }}
              />
            </Animated.View>
          </View>
        </Pressable>
        <View
          style={{
            position: 'absolute',
            top: 6,
            right: 6,
            backgroundColor: colors.background,
            borderRadius: radius.pill,
          }}
        >
          <IconButton
            label={saved ? 'Remove from wishlist' : 'Add to wishlist'}
            onPress={() => toggle()}
          >
            <Animated.View style={heart}>
              <Heart
                size={metrics.icon[20]}
                color={saved ? colors.link : colors.text}
                fill={saved ? colors.primary : 'transparent'}
              />
            </Animated.View>
          </IconButton>
        </View>
        {available ? (
          <View
            style={{
              position: 'absolute',
              bottom: 6,
              right: 6,
              backgroundColor: colors.background,
              borderRadius: radius.pill,
            }}
          >
            <IconButton label={'Quick view ' + product.name} onPress={() => show(true)}>
              <ShoppingBag size={metrics.icon[19]} color={colors.text} />
            </IconButton>
          </View>
        ) : (
          <View
            style={{
              position: 'absolute',
              bottom: 8,
              left: 8,
              backgroundColor: colors.background,
              padding: metrics.space[4],
            }}
          >
            <T variant="caption">Out of stock</T>
          </View>
        )}
      </View>
      <Pressable accessibilityRole="link" onPress={view} style={{ gap: metrics.space[4] }}>
        <T
          variant="caption"
          numberOfLines={1}
          style={{ fontFamily: metrics.family.strong, letterSpacing: 0.6 }}
        >
          {product.brand.toUpperCase()}
        </T>
        <T variant="product" muted numberOfLines={2} style={{ height: 44, fontSize: width < 170 ? metrics.font[14] : metrics.font[15] }}>
          {product.name}
        </T>
        <View style={{ minHeight: 46 }}>
          <Price product={product} small />
        </View>
      </Pressable>
      {error ? <Message error={error} /> : null}
      <Sheet open={quick} title="Quick view" close={() => show(false)}>
        <View style={{ flexDirection: 'row', gap: metrics.space[16], alignItems: 'center' }}>
          <Image source={product.images[0]} style={{ width: 90, height: 118, borderRadius: 8 }} />
          <View style={{ flex: 1, gap: metrics.space[6] }}>
            <T variant="caption" muted>
              {product.brand}
            </T>
            <T variant="product">{product.name}</T>
            <Price product={product} small />
          </View>
        </View>
        <Purchase product={product} close={() => show(false)} />
        <Button secondary title="View full details" onPress={view} />
      </Sheet>
    </Animated.View>
  );
});
