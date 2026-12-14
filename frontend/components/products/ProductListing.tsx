import { metrics } from '../../theme/metrics';
import { useState } from 'react';
import { FlatList, View, useWindowDimensions } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { SlidersHorizontal } from 'lucide-react-native';
import { Sheet } from '../common/Feedback';
import { Screen, T, Field, Button, Chip, IconButton, Loading, Message, Empty } from '../common/UI';
import { useTheme } from '../../context/ThemeContext';
import { ProductCard } from './ProductCard';
import { useDebounce, useProducts } from '../../hooks/useCommerce';
import { api } from '../../services/api';
import { gridCardWidth, gridColumns } from '../../theme';
import type { Category } from '../../types';
export function ProductListing({
  category,
  collection,
  initialSort = 'popular',
}: {
  category?: string;
  collection?: string;
  initialSort?: string;
}) {
  const { colors, spacing } = useTheme();
  const { width } = useWindowDimensions();
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search);
  const [page, setPage] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sort, commitSort] = useState(initialSort);
  const [draftSort, setSort] = useState(initialSort);
  const [selectedCategory, setCategory] = useState(category || '');
  const [brand, setBrand] = useState('');
  const [size, setSize] = useState('');
  const [color, setColor] = useState('');
  const [min, setMin] = useState('');
  const [max, setMax] = useState('');
  const [rating, setRating] = useState('');
  const [available, setAvailable] = useState(false);
  const [applied, setApplied] = useState<Record<string, unknown>>({});
  const categories = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: async () => (await api.get('/categories')).data.data,
  });
  const categoryId = category || categories.data?.find((c) => c.slug === collection)?._id;
  const query = useProducts({
    ...applied,
    category: (applied.category ?? categoryId) || undefined,
    q: debounced || undefined,
    sort,
    page,
    limit: 20,
  });
  const columns = gridColumns(width);
  const priceValid =
    [min, max].every((v) => !v || (/^\d+(\.\d{1,2})?$/.test(v) && Number.isFinite(Number(v)))) &&
    (!min || !max || Number(min) <= Number(max));
  const ratingValid = !rating || (/^\d+(\.\d+)?$/.test(rating) && Number(rating) <= 5);
  const cardWidth = gridCardWidth(width, spacing.lg);
  return (
    <Screen
      title={
        categories.data?.find((c) => c._id === (applied.category ?? categoryId))?.name ||
        (sort === 'new' ? 'New arrivals' : 'Search')
      }
      back
      scroll={false}
      right={
        <IconButton
          label="Filter and sort"
          onPress={() => {
            setSort(sort);
            setCategory(String(applied.category ?? categoryId ?? ''));
            setBrand(String(applied.brand ?? ''));
            setSize(String(applied.size ?? ''));
            setColor(String(applied.color ?? ''));
            setRating(String(applied.minRating ?? ''));
            setAvailable(applied.available === 'true');
            setMin(applied.minPrice !== undefined ? String(Number(applied.minPrice) / 100) : '');
            setMax(applied.maxPrice !== undefined ? String(Number(applied.maxPrice) / 100) : '');
            setFiltersOpen(true);
          }}
        >
          <SlidersHorizontal color={colors.text} size={metrics.icon[22]} />
        </IconButton>
      }
    >
      <Field
        label="Search products"
        value={search}
        onChangeText={(value) => {
          setSearch(value);
          setPage(1);
        }}
        placeholder="Search by piece, brand or colour"
        returnKeyType="search"
      />
      {query.isPending ? (
        <Loading />
      ) : query.error ? (
        <Message error={query.error} retry={() => void query.refetch()} />
      ) : (
        <FlatList
          key={columns + '-' + page}
          data={query.data?.data}
          numColumns={columns}
          keyExtractor={(p) => p._id}
          columnWrapperStyle={{ gap: spacing.lg }}
          ItemSeparatorComponent={() => <View style={{ height: spacing.xxl }} />}
          renderItem={({ item }) => <ProductCard product={item} width={cardWidth} />}
          ListHeaderComponent={
            <T variant="caption" muted style={{ marginBottom: spacing.lg }}>
              {query.data?.meta.total} pieces
            </T>
          }
          ListEmptyComponent={
            <Empty title="No matching pieces" description="Try a different search or clear a filter." />
          }
          ListFooterComponent={
            <View style={{ paddingVertical: spacing.xxl, gap: spacing.lg }}>
              <T muted>
                Page {page} of {Math.max(1, query.data?.meta.pages || 1)}
              </T>
              <View style={{ flexDirection: 'row', gap: spacing.md }}>
                <Button
                  title="Previous"
                  secondary
                  disabled={page === 1}
                  onPress={() => setPage((p) => p - 1)}
                />
                <Button
                  title="Next"
                  secondary
                  disabled={page >= (query.data?.meta.pages || 1)}
                  onPress={() => setPage((p) => p + 1)}
                />
              </View>
            </View>
          }
        />
      )}
      <Sheet open={filtersOpen} title="Filter & sort" close={() => setFiltersOpen(false)}>
        <T variant="caption">Sort by</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {[
            ['popular', 'Popularity'],
            ['price_asc', 'Price: low to high'],
            ['price_desc', 'Price: high to low'],
            ['new', 'New arrivals'],
            ['rating', 'Ratings'],
          ].map(([value, label]) => (
            <Chip
              key={value}
              label={label}
              selected={draftSort === value}
              onPress={() => {
                setSort(value);
              }}
            />
          ))}
        </View>
        <T variant="caption">Category</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          <Chip label="All" selected={!selectedCategory} onPress={() => setCategory('')} />
          {categories.data?.map((c) => (
            <Chip
              key={c._id}
              label={c.name}
              selected={selectedCategory === c._id}
              onPress={() => setCategory(c._id)}
            />
          ))}
        </View>
        <Field
          label="Brand (exact name)"
          value={brand}
          onChangeText={setBrand}
          placeholder="e.g. Velora Studio"
        />
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <View style={{ flex: 1 }}>
            <Field
              label="Min price (₹)"
              value={min}
              onChangeText={setMin}
              keyboardType="numeric"
              placeholder="0"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Field
              label="Max price (₹)"
              value={max}
              onChangeText={setMax}
              keyboardType="numeric"
              placeholder="10,000"
            />
          </View>
        </View>
        <Field label="Size" value={size} onChangeText={setSize} placeholder="e.g. M" />
        <Field label="Colour" value={color} onChangeText={setColor} placeholder="e.g. Sand" />
        <Field
          label="Minimum rating (0–5)"
          value={rating}
          onChangeText={setRating}
          keyboardType="numeric"
          placeholder="e.g. 4"
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          <Chip label="In stock only" selected={available} onPress={() => setAvailable(!available)} />
        </View>
        {!priceValid && (
          <T variant="caption" color={colors.error}>
            Enter a valid price range, lowest price first.
          </T>
        )}
        {!ratingValid && (
          <T variant="caption" color={colors.error}>
            Enter a rating from 0 to 5.
          </T>
        )}
        <Button
          disabled={!priceValid || !ratingValid}
          title="Apply filters"
          onPress={() => {
            commitSort(draftSort);
            setApplied({
              category: selectedCategory,
              brand: brand || undefined,
              size: size || undefined,
              color: color || undefined,
              minPrice: min ? Math.round(Number(min) * 100) : undefined,
              maxPrice: max ? Math.round(Number(max) * 100) : undefined,
              minRating: rating || undefined,
              available: available ? 'true' : undefined,
            });
            setPage(1);
            setFiltersOpen(false);
          }}
        />
        <Button
          title="Clear filters"
          secondary
          onPress={() => {
            setBrand('');
            setSize('');
            setColor('');
            setMin('');
            setMax('');
            setRating('');
            setAvailable(false);
            commitSort(initialSort);
            setApplied({});
            setCategory(category || '');
            setPage(1);
            setFiltersOpen(false);
          }}
        />
      </Sheet>
    </Screen>
  );
}
