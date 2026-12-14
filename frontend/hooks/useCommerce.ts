import { useEffect, useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { api, mutationHeaders, queryClient } from '../services/api';
import { useAuth } from '../stores/auth';
import { useGuestBag } from '../stores/guestBag';
import { historySchema, readStorage, STORAGE_KEYS } from '../storage';
import type { Product, Quote, BagItem, Page } from '../types';
export const money = (paise: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(
    paise / 100,
  );
export function useDebounce(value: string, delay = 300) {
  const [result, setResult] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setResult(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return result;
}
export function useProducts(params: Record<string, unknown> = {}) {
  return useQuery({
    queryKey: ['products', params],
    queryFn: async () => (await api.get<Page<Product>>('/products', { params })).data,
  });
}
export function useRecommendations(productId?: string) {
  const user = useAuth((s) => s.user);
  return useQuery({
    queryKey: ['recommendations', user?._id, productId],
    queryFn: async () =>
      (
        await api.get<{ data: Product[] }>(
          productId ? `/recommendations/products/${productId}` : '/recommendations',
        )
      ).data.data,
  });
}
export function useHistory(continuing = false) {
  const user = useAuth((s) => s.user);
  return useQuery({
    queryKey: ['activity', user?._id, continuing],
    queryFn: async () => {
      if (user)
        return (
          await api.get<{ data: Product[] }>(
            `/activity/${continuing ? 'continue-shopping' : 'recently-viewed'}`,
          )
        ).data.data;
      const history = (await readStorage(STORAGE_KEYS.GUEST_HISTORY, historySchema, []));
      if (!history.length) return [];
      const { data } = await api.get<Page<Product>>('/products', {
        params: { ids: history.map((r) => r.productId).join(','), limit: 50 },
      });
      return history.flatMap((h) => data.data.filter((p) => p._id === h.productId)).slice(0, 20);
    },
  });
}
export function selectionChanged(item: BagItem) {
  const v = item.productId?.variants.find((x) => x._id === item.variantId);
  return !!v && (v.size !== item.selectedSize || v.color !== item.selectedColor);
}
export function useBag() {
  const user = useAuth((s) => s.user);
  const guestItems = useGuestBag((s) => s.items);
  return useQuery({
    queryKey: ['bag', user?._id, user ? null : guestItems],
    queryFn: async (): Promise<Quote> => {
      if (user) return (await api.get('/bag')).data.data;
      const products: Product[] = guestItems.length
        ? (
            await api.get<Page<Product>>('/products', {
              params: { ids: [...new Set(guestItems.map((i) => i.productId))].join(','), limit: 50 },
            })
          ).data.data
        : [];
      const items: BagItem[] = guestItems.map((i) => {
        const product = products.find((p) => p._id === i.productId);
        const variant = product?.variants.find((v) => v._id === i.variantId);
        return {
          ...i,
          _id: i.variantId,
          productId: product || null,
          selectedSize: variant?.size || '',
          selectedColor: variant?.color || '',
          version: 0,
          available: !!product?.active && !!variant && variant.stock >= i.quantity,
          priceChanged: product?.price !== i.priceSnapshot,
        };
      });
      const active = items.filter((i) => i.itemState === 'active');
      const subtotal = active.reduce((n, i) => n + (i.productId?.originalPrice || 0) * i.quantity, 0);
      const discounted = active.reduce((n, i) => n + (i.productId?.price || 0) * i.quantity, 0);
      const shippingCharge = active.length && discounted < 199900 ? 9900 : 0;
      return {
        items,
        totals: {
          subtotal,
          discount: subtotal - discounted,
          shippingCharge,
          tax: 0,
          totalAmount: discounted + shippingCharge,
        },
        issues: [],
        quoteToken: '',
      };
    },
  });
}
export function useAddToBag() {
  const user = useAuth((s) => s.user);
  return useMutation({
    mutationFn: async ({
      product,
      variantId,
      quantity = 1,
    }: {
      product: Product;
      variantId: string;
      quantity?: number;
    }) => {
      const variant = product.variants.find((v) => v._id === variantId);
      if (!variant || variant.stock < quantity) throw new Error('Select an available size');
      if (user)
        await api.post('/bag/items', { productId: product._id, variantId, quantity }, mutationHeaders());
      else throw new Error('Sign in to add items to your bag');
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['bag'] });
    },
  });
}
export function useWishlist() {
  const user = useAuth((s) => s.user);
  return useQuery<
    { _id: string; productId: Product | null; priceSnapshot: number; priceDropEnabled: boolean }[]
  >({
    queryKey: ['wishlist', user?._id],
    enabled: !!user,
    queryFn: async () => (await api.get('/wishlist')).data.data,
  });
}
