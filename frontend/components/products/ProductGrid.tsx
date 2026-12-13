import { View, useWindowDimensions } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { gridCardWidth } from '../../theme';
import { ProductCard } from './ProductCard';
import type { Product } from '../../types';

/**
 * The same width calculation as the category and search grids keeps every
 * product edge on the same vertical rhythm at every breakpoint.
 */
export function ProductGrid({ products }: { products: Product[] }) {
  const { spacing } = useTheme();
  const { width } = useWindowDimensions();
  const gap = width >= 768 ? spacing.xl : spacing.lg;
  const cardWidth = gridCardWidth(width, gap);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>
      {products.map((product) => (
        <ProductCard key={product._id} product={product} width={cardWidth} />
      ))}
    </View>
  );
}
