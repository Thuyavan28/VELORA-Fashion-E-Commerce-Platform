import { View } from 'react-native';
import { Screen, Empty, Loading, Message } from '../components/common/UI';
import { ProductGrid } from '../components/products/ProductGrid';
import { useHistory } from '../hooks/useCommerce';
import { useTheme } from '../context/ThemeContext';
export default function RecentlyViewed() {
  const query = useHistory();
  const { spacing } = useTheme();
  return (
    <Screen title="Recently viewed" back>
      {query.isPending ? (
        <Loading />
      ) : query.error ? (
        <Message error={query.error} />
      ) : query.data?.length ? (
        <View style={{ gap: spacing.md }}>
          <ProductGrid products={query.data} />
        </View>
      ) : (
        <Empty title="Your style story starts here" />
      )}
    </Screen>
  );
}
