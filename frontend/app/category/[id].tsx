import { useLocalSearchParams } from 'expo-router';
import { ProductListing } from '../../components/products/ProductListing';
export default function Category() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ProductListing category={id} />;
}
