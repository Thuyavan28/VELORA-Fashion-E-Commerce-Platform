import { metrics } from '../../theme/metrics';
import { useQuery } from '@tanstack/react-query';
import { View, Pressable, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Screen, T, Loading, Message, Field } from '../../components/common/UI';
import { useTheme } from '../../context/ThemeContext';
import { api } from '../../services/api';
import { gridCardWidth } from '../../theme';
import type { Category } from '../../types';
export default function Categories() {
  const { spacing, colors, radius } = useTheme();
  const { width } = useWindowDimensions();
  const [search, setSearch] = useState('');
  const query = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: async () => (await api.get('/categories')).data.data,
  });
  const cardWidth = gridCardWidth(width, spacing.lg);
  return (
    <Screen title="Explore collections">
      <View style={{ gap: spacing.sm }}>
        <T muted>Browse by collection or search for a category.</T>
        <Field
          label="Find a category"
          value={search}
          onChangeText={setSearch}
          placeholder="Search collections"
          returnKeyType="search"
        />
      </View>
      {query.isPending ? (
        <Loading />
      ) : query.error ? (
        <Message error={query.error} retry={() => void query.refetch()} />
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg }}>
          {query.data
            ?.filter((c) => c.name.toLowerCase().includes(search.toLowerCase()))
            .map((c) => (
              <Pressable
                accessibilityRole="button"
                key={c._id}
                onPress={() => router.push(`/category/${c._id}`)}
                style={({ pressed }) => ({
                  width: cardWidth,
                  borderRadius: radius.md,
                  overflow: 'hidden',
                  paddingBottom: spacing.md,
                  backgroundColor: pressed ? colors.primaryPressed : colors.collectionCard,
                })}
              >
                <Image
                  source={c.image}
                  style={{
                    width: cardWidth,
                    height: cardWidth * 1.08,
                    backgroundColor: colors.surface,
                  }}
                  contentFit="cover"
                />
                <T
                  variant="heading"
                  color={colors.onPrimary}
                  style={{ paddingHorizontal: spacing.md, marginTop: spacing.sm, fontSize: width < 500 ? metrics.font[17] : metrics.font[22] }}
                  numberOfLines={1}
                >
                  {c.name}
                </T>
                <T color={colors.onPrimary} variant="caption" style={{ paddingHorizontal: spacing.md }}>
                  {c.productCount} pieces
                </T>
              </Pressable>
            ))}
        </View>
      )}
    </Screen>
  );
}
