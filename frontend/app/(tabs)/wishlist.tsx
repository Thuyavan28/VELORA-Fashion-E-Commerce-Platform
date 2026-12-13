import { View, Switch, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { useState } from 'react';
import { Screen, AuthGate, T, Button, Message, Empty, Loading } from '../../components/common/UI';
import { ProductCard } from '../../components/products/ProductCard';
import { useWishlist, money } from '../../hooks/useCommerce';
import { api, queryClient } from '../../services/api';
import { useTheme } from '../../context/ThemeContext';
import { gridCardWidth } from '../../theme';

export default function Wishlist() {
  const query = useWishlist();
  const { spacing, colors } = useTheme();
  const { width } = useWindowDimensions();
  const [error, setError] = useState<unknown>();
  const gap = width >= 768 ? spacing.xl : spacing.lg;
  const cardWidth = gridCardWidth(width, gap);

  return (
    <Screen title="Your wishlist">
      <AuthGate>
        {query.isPending ? (
          <Loading />
        ) : query.error ? (
          <Message error={query.error} />
        ) : !query.data?.length ? (
          <Empty title="Keep your favourites close" />
        ) : (
          <>
            <T muted variant="caption">
              {query.data.length} saved {query.data.length === 1 ? 'piece' : 'pieces'}
            </T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>
              {query.data.map((row) =>
                row.productId ? (
                  <View key={row._id} style={{ width: cardWidth, gap: spacing.md }}>
                    <ProductCard product={row.productId} width={cardWidth} />
                    {row.productId.price < row.priceSnapshot && (
                      <T variant="caption" color={colors.success}>
                        Price dropped by {money(row.priceSnapshot - row.productId.price)}
                      </T>
                    )}
                    <Button
                      title="View options"
                      secondary
                      compact
                      disabled={!row.productId.active || !row.productId.variants.some((v) => v.stock)}
                      onPress={() => router.push(`/product/${row.productId!._id}`)}
                    />
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: spacing.xs,
                        flexWrap: 'wrap',
                      }}
                    >
                      <T variant="caption">Price alerts</T>
                      <Switch
                        trackColor={{ false: colors.border, true: colors.primary }}
                        thumbColor={colors.canvas}
                        accessibilityLabel="Wishlist price alerts"
                        value={row.priceDropEnabled}
                        onValueChange={(value) => {
                          void api
                            .post('/wishlist', { productId: row.productId!._id, priceDropEnabled: value })
                            .then(() => queryClient.invalidateQueries({ queryKey: ['wishlist'] }))
                            .catch(setError);
                        }}
                      />
                    </View>
                  </View>
                ) : (
                  <View key={row._id} style={{ width: cardWidth }}>
                    <T muted>This product is no longer available.</T>
                  </View>
                ),
              )}
            </View>
            {error ? <Message error={error} /> : null}
          </>
        )}
      </AuthGate>
    </Screen>
  );
}
