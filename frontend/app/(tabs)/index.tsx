import { metrics } from '../../theme/metrics';
import { View, Pressable, ScrollView, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Screen, T, Message, Loading } from '../../components/common/UI';
import { MobileHeader } from '../../components/common/Navigation';
import { Campaign } from '../../components/home/Campaign';
import { HomeScreenTransition as Reveal } from '../../components/home/HomeScreenTransition';
import { ProductRail } from '../../components/products/ProductRail';
import { ProductGrid } from '../../components/products/ProductGrid';
import { useTheme } from '../../context/ThemeContext';
import { gridColumns, pageContentWidth } from '../../theme';
import { useProducts, useRecommendations, useHistory } from '../../hooks/useCommerce';
import { api } from '../../services/api';
import type { Category, Product } from '../../types';

export default function Home() {
  const { colors, spacing } = useTheme();
  const { width } = useWindowDimensions();
  const featured = useProducts({ limit: 12, sort: 'popular', available: true });
  const arrivals = useProducts({ limit: 24, sort: 'new', available: true });
  const best = useProducts({ limit: 24, sort: 'bestselling', available: true });
  const recommendations = useRecommendations();
  const history = useHistory();
  const continuing = useHistory(true);
  const categories = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: async () => (await api.get('/categories')).data.data,
  });
  const size =
    width >= 960 ? Math.min(132, (pageContentWidth(width) - 8 * 12) / 9 - 0.5) : width < 500 ? 82 : 98;
  const used = new Set<string>();
  function fresh(list?: Product[], n = 10) {
    const rows = list?.filter((p) => !used.has(p._id)).slice(0, n);
    rows?.forEach((p) => used.add(p._id));
    return rows;
  }
  const recent = continuing.data?.slice(0, 5);
  recent?.forEach((p) => used.add(p._id));
  const trending = fresh(featured.data?.data, 8),
    personal = fresh(recommendations.data),
    latest = fresh(arrivals.data?.data, gridColumns(width) * 2);
  const sellers = fresh(best.data?.data, 8);
  return (
    <Screen animate={false}>
      {width < 960 && <MobileHeader />}
      <Campaign categories={categories.data} />
      <Reveal delay={60}>
        <View style={{ gap: metrics.space[18] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <T variant="heading" style={{ fontSize: width < 375 ? metrics.font[21] : metrics.font[25] }}>
              Shop by category
            </T>
            <Pressable onPress={() => router.navigate('/categories')} accessibilityRole="link" hitSlop={10}>
              <T variant="nav" color={colors.link}>
                View all
              </T>
            </Pressable>
          </View>
          {categories.isPending ? (
            <Loading />
          ) : categories.error ? (
            <Message error={categories.error} retry={() => void categories.refetch()} />
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ flexGrow: 1, gap: metrics.space[12], justifyContent: 'space-between' }}
            >
              {categories.data?.map((c) => (
                <Pressable
                  key={c._id}
                  accessibilityRole="button"
                  onPress={() => router.push('/category/' + c._id)}
                  style={({ pressed }) => ({
                    width: size,
                    gap: metrics.space[8],
                    alignItems: 'center',
                    transform: [{ scale: pressed ? 0.97 : 1 }],
                  })}
                >
                  <Image
                    source={c.image}
                    contentPosition={{ top: c.slug === 'kids' ? '0%' : '28%' }}
                    style={{
                      width: size,
                      height: size,
                      borderRadius: size / 2,
                      backgroundColor: colors.surface,
                    }}
                  />
                  <T
                    variant="nav"
                    color={colors.onPrimary}
                    style={{
                      textAlign: 'center',
                      width: size,
                      paddingVertical: metrics.space[4],
                      backgroundColor: colors.buttonSecondary,
                      borderRadius: 14,
                      overflow: 'hidden',
                      fontSize: size < 95 ? metrics.font[12] : metrics.font[14],
                    }}
                  >
                    {c.name}
                  </T>
                </Pressable>
              ))}
            </ScrollView>
          )}
        </View>
      </Reveal>
      <ProductRail
        title="Continue shopping"
        products={recent}
        loading={continuing.isPending}
        error={continuing.error}
      />
      <Reveal delay={130}>
        <ProductRail
          title="Trending now"
          products={trending}
          loading={featured.isPending}
          error={featured.error}
        />
      </Reveal>
      <ProductRail
        title="You may also like"
        products={personal}
        loading={recommendations.isPending}
        error={recommendations.error}
      />
      <View style={{ gap: metrics.space[20], paddingTop: spacing.xxl, borderTopWidth: 1, borderColor: colors.border }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T variant="title">New arrivals</T>
          <Pressable accessibilityRole="link" hitSlop={10} onPress={() => router.push('/search?sort=new')}>
            <T variant="nav" color={colors.link}>
              View all
            </T>
          </Pressable>
        </View>
        {arrivals.isPending ? (
          <Loading />
        ) : arrivals.error ? (
          <Message error={arrivals.error} />
        ) : (
          <ProductGrid products={latest || []} />
        )}
      </View>
      <ProductRail title="Best sellers" products={sellers} error={best.error} loading={best.isPending} />
      <ProductRail title="Recently viewed" products={history.data} error={history.error} compact />
    </Screen>
  );
}
