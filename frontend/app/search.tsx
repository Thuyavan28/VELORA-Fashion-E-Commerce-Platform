import { useLocalSearchParams } from 'expo-router';
import { ProductListing } from '../components/products/ProductListing';
export default function Search() {
  const { sort, collection } = useLocalSearchParams<{ sort?: string; collection?: string }>();
  return <ProductListing key={sort || collection} collection={collection} initialSort={sort} />;
}
