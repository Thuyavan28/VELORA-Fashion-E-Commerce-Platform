import { metrics } from '../../theme/metrics';
import { useRef, useState } from 'react';
import { FlatList, View, Pressable, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { ArrowLeft, ArrowRight } from 'lucide-react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';
import { gridCardWidth, pageContentWidth } from '../../theme';
import { ProductCard } from './ProductCard';
import { T, IconButton, Loading, Message } from '../common/UI';
import { money } from '../../hooks/useCommerce';
import type { Product } from '../../types';
export function ProductRail({
  title,
  products,
  loading,
  error,
  compact,
}: {
  title: string;
  products?: Product[];
  loading?: boolean;
  error?: unknown;
  compact?: boolean;
}) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const rail = useRef<FlatList<Product>>(null);
  const [offset, setOffset] = useState(0);
  const size = compact
    ? Math.min(pageContentWidth(width) * 0.86, 300)
    : width < 600
      ? width * 0.45
      : gridCardWidth(width, 16);
  const jump = (sign: number) =>
    rail.current?.scrollToOffset({ offset: Math.max(0, offset + sign * (size + 16)), animated: !reduced });
  if (!loading && !error && !products?.length) return null;
  return (
    <View style={{ gap: metrics.space[14] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <T variant="heading" style={{ flex: 1, fontSize: width < 375 ? metrics.font[21] : metrics.font[25] }}>
          {title}
        </T>
        {title === 'Recently viewed' && (
          <Pressable accessibilityRole="link" hitSlop={10} onPress={() => router.push('/recently-viewed')}>
            <T variant="nav" color={colors.link}>
              View all
            </T>
          </Pressable>
        )}
        {width >= 700 && (products?.length || 0) * (size + 16) - 16 > pageContentWidth(width) && (
          <>
            <IconButton label={'Previous ' + title} onPress={() => jump(-1)}>
              <ArrowLeft color={colors.text} size={metrics.icon[20]} />
            </IconButton>
            <IconButton label={'Next ' + title} onPress={() => jump(1)}>
              <ArrowRight color={colors.text} size={metrics.icon[20]} />
            </IconButton>
          </>
        )}
      </View>
      {loading ? (
        <Loading />
      ) : error ? (
        <Message error={error} />
      ) : (
        <FlatList
          horizontal
          ref={rail}
          data={products}
          keyExtractor={(p) => p._id}
          showsHorizontalScrollIndicator={false}
          onScroll={(e) => setOffset(e.nativeEvent.contentOffset.x)}
          scrollEventThrottle={100}
          ItemSeparatorComponent={() => <View style={{ width: 16 }} />}
          renderItem={({ item }) =>
            compact ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/product/' + item._id)}
                style={{
                  width: size,
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: colors.buttonSecondary,
                  borderRadius: 10,
                  gap: metrics.space[14],
                  padding: metrics.space[10],
                }}
              >
                <Image source={item.images[0]} style={{ width: 68, height: 90, borderRadius: 6 }} />
                <View style={{ flex: 1, gap: metrics.space[4] }}>
                  <T variant="caption" color={colors.onPrimary}>
                    {item.brand}
                  </T>
                  <T variant="product" color={colors.onPrimary} numberOfLines={2}>
                    {item.name}
                  </T>
                  <T variant="button" color={colors.onPrimary}>{money(item.price)}</T>
                </View>
              </Pressable>
            ) : (
              <ProductCard product={item} width={size} />
            )
          }
        />
      )}
    </View>
  );
}
