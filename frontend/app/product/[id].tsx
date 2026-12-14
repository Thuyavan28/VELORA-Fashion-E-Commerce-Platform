import { metrics } from '../../theme/metrics';
import { useEffect, useRef, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { Gallery, Purchase, Price } from '../../components/products/Purchase';
import { pageContentWidth } from '../../theme';
import { notify } from '../../components/common/Feedback';
import { useLocalSearchParams, router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Heart, Truck, ShieldCheck } from 'lucide-react-native';
import { Screen, T, Button, Loading, Message, Panel, Eyebrow } from '../../components/common/UI';
import { ProductRail } from '../../components/products/ProductRail';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../stores/auth';
import { api, queryClient } from '../../services/api';
import { useRecommendations, useWishlist } from '../../hooks/useCommerce';
import { recordGuestView } from '../../storage';
import type { Product } from '../../types';
export default function ProductDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const user = useAuth((s) => s.user);
  const product = useQuery<Product>({
    queryKey: ['product', id],
    queryFn: async () => (await api.get(`/products/${id}`)).data.data,
  });
  const recommendations = useRecommendations(id);
  const wishlist = useWishlist();
  const [error, setError] = useState<unknown>();
  const recorded = useRef('');
  useEffect(() => {
    if (!product.data || recorded.current === id) return;
    recorded.current = id;
    void (user ? api.post('/activity/view', { productId: id }) : recordGuestView(id))
      .then(() => {
        void queryClient.invalidateQueries({ queryKey: ['activity'] });
        void queryClient.invalidateQueries({ queryKey: ['recommendations'] });
      })
      .catch((e) => {
        recorded.current = '';
        setError(e);
      });
  }, [id, product.data, user]);
  const p = product.data;
  const saved = wishlist.data?.some((i) => i.productId?._id === id);
  const wide = width >= 800;
  const signIn = () => router.push({ pathname: '/(auth)/login', params: { returnTo: '/product/' + id } });
  return (
    <Screen title={user ? 'Product details' : 'Product preview'} back>
      {product.isPending ? (
        <Loading />
      ) : product.error ? (
        <Message error={product.error} retry={() => void product.refetch()} />
      ) : (
        p && (
          <>
            <View key={id} style={{ flexDirection: wide ? 'row' : 'column', gap: wide ? metrics.space[40] : metrics.space[20] }}>
              <Gallery
                product={p}
                width={wide ? Math.min(pageContentWidth(width) * 0.49, 615) : pageContentWidth(width)}
              />
              <View style={{ flex: wide ? 1 : undefined, gap: metrics.space[18], maxWidth: 610 }}>
                <Eyebrow>{p.brand}</Eyebrow>
                <T variant="display" style={{ fontSize: wide ? metrics.font[42] : metrics.font[30], lineHeight: wide ? metrics.leading[48] : metrics.leading[36] }}>
                  {p.name}
                </T>
                <Price product={p} />
                <T muted>{p.description}</T>
                {p.rating !== undefined && <T>Rating {p.rating} / 5</T>}
                {user ? (
                  <>
                    <Purchase product={p} />
                    <Button
                      secondary
                      title={saved ? 'Remove from wishlist' : 'Save to wishlist'}
                      icon={
                        <Heart size={metrics.icon[18]} color={colors.onPrimary} fill={saved ? colors.onPrimary : 'transparent'} />
                      }
                      onPress={() => {
                        void (
                          saved ? api.delete('/wishlist/' + id) : api.post('/wishlist', { productId: id })
                        )
                          .then(() => {
                            void queryClient.invalidateQueries({ queryKey: ['wishlist'] });
                            void queryClient.invalidateQueries({ queryKey: ['recommendations'] });
                            notify(saved ? 'Removed from wishlist' : 'Saved to wishlist');
                          })
                          .catch(setError);
                      }}
                    />
                  </>
                ) : (
                  <Button title="Sign in to shop" onPress={signIn} />
                )}
                {error ? <Message error={error} /> : null}
                <Panel>
                  <View style={{ flexDirection: 'row', gap: metrics.space[10] }}>
                    <Truck size={metrics.icon[20]} color={colors.link} />
                    <T variant="nav" style={{ flex: 1 }}>
                      Free delivery on orders of ₹1,999 or more.
                    </T>
                  </View>
                  <View style={{ flexDirection: 'row', gap: metrics.space[10] }}>
                    <ShieldCheck size={metrics.icon[20]} color={colors.link} />
                    <T variant="nav" style={{ flex: 1 }}>
                      Secure checkout
                    </T>
                  </View>
                  {p.demonstration && (
                    <T variant="caption" muted>
                      Photos show the featured colour.
                    </T>
                  )}
                </Panel>
              </View>
            </View>
            {user && (
              <ProductRail
                title="You may also like"
                products={recommendations.data}
                loading={recommendations.isPending}
                error={recommendations.error}
              />
            )}
          </>
        )
      )}
    </Screen>
  );
}
