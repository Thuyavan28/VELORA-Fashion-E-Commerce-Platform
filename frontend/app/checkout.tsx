import { useRef, useState } from 'react';
import { View, Switch, Pressable, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { Check, MapPin, Plus, QrCode, Truck } from 'lucide-react-native';
import { Screen, T, AuthGate, Button, Message, Loading, Panel, Eyebrow } from '../components/common/UI';
import { PriceSummary } from '../components/cart/PriceSummary';
import { useBag, money, selectionChanged } from '../hooks/useCommerce';
import { useAuth } from '../stores/auth';
import { useTheme } from '../context/ThemeContext';
import { api, requestKey, queryClient } from '../services/api';
import { Sheet } from '../components/common/Feedback';
import { CheckoutDismissed, PaymentDeclined } from '../services/checkout.types';
import { openCheckout } from '../services/checkout';
import { BRAND } from '../config/brand';
import type { Address, Order } from '../types';

export default function Checkout() {
  const user = useAuth((s) => s.user);
  const { colors, spacing, radius } = useTheme();
  const { width } = useWindowDimensions();
  const { addressId: preselected } = useLocalSearchParams<{ addressId?: string }>();
  const bag = useBag();
  const addresses = useQuery<Address[]>({
    queryKey: ['addresses', user?._id],
    enabled: !!user,
    queryFn: async () => (await api.get('/addresses')).data.data,
  });
  const [selectedAddress, setSelectedAddress] = useState('');
  const [acceptedQuote, setAccepted] = useState('');
  const accepted = !!acceptedQuote && acceptedQuote === bag.data?.quoteToken;
  const [confirmExit, setConfirmExit] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<unknown>();
  const [pendingOrder, setPendingOrder] = useState<Order>();
  const key = useRef(requestKey());
  const wide = width >= 900;
  const active = bag.data?.items.filter((i) => i.itemState === 'active') || [];
  const preselectedId = addresses.data?.some((a) => a._id === preselected) ? preselected : '';
  const chosen =
    addresses.data?.find((a) => a._id === selectedAddress)?._id ||
    preselectedId ||
    addresses.data?.find((a) => a.isDefault)?._id ||
    addresses.data?.[0]?._id ||
    '';
  const deliveryAddress = addresses.data?.find((a) => a._id === chosen);

  const pay = async () => {
    if (!user || !bag.data || processing) return;
    setConfirmExit(false);
    setProcessing(true);
    setError(undefined);
    let checkoutId: string | undefined;
    try {
      const { data } = await api.post(
        '/payments/create-order',
        { addressId: chosen, quoteToken: bag.data.quoteToken, acceptPriceChanges: accepted },
        { headers: { 'Idempotency-Key': key.current } },
      );
      const order: Order = data.data.order;
      checkoutId = order._id;
      setPendingOrder(order);
      const result = await openCheckout({
        key: data.data.keyId,
        order_id: order.razorpayOrderId,
        amount: order.totalAmount,
        currency: 'INR',
        name: BRAND.name,
        description: `Order ${order.orderNumber}`,
        prefill: { name: user.fullName, email: user.email, contact: deliveryAddress?.phone },
        theme: { color: colors.primary },
      });
      await api.post('/payments/verify', result);
      // A previous status check may still be cached as pending after a retry.
      void queryClient.invalidateQueries({ queryKey: ['order', order._id, 'status'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      void queryClient.invalidateQueries({ queryKey: ['bag'] });
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
      router.replace(`/payment-status?id=${order._id}`);
    } catch (e) {
      if (e instanceof CheckoutDismissed) {
        setConfirmExit(true);
        return;
      }
      if (e instanceof PaymentDeclined && checkoutId) {
        // The webhook can still deliver the same event if this request fails.
        void api.post(`/payments/${checkoutId}/check-decline`)
          .catch(() => undefined)
          .finally(() => queryClient.invalidateQueries({ queryKey: ['notifications'] }));
      }
      setError(e);
      await bag.refetch();
    } finally {
      setProcessing(false);
    }
  };

  return (
    <Screen title="Checkout" back>
      <AuthGate>
        <View style={{ gap: spacing.xs }}>
          <Eyebrow>Almost there</Eyebrow>
          <T variant="title" style={{ fontSize: 26, lineHeight: 32 }}>
            Review and pay
          </T>
          <T muted>Review your delivery address and items before paying.</T>
        </View>

        <Panel>
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: spacing.md,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <MapPin size={20} color={colors.link} />
              <T variant="heading">Delivery address</T>
            </View>
            {!!addresses.data?.length && (
              <Button
                title={addresses.data?.length ? 'Add or edit' : 'Add address'}
                compact
                secondary
                onPress={() => {
                  setSelectedAddress('');
                  router.push({
                    pathname: '/addresses',
                    params: { returnTo: 'checkout', add: addresses.data?.length ? 'no' : 'yes' },
                  });
                }}
                icon={<Plus size={16} color={colors.onPrimary} />}
              />
            )}
          </View>
          {addresses.isPending ? (
            <Loading />
          ) : addresses.error ? (
            <Message error={addresses.error} />
          ) : !addresses.data?.length ? (
            <View
              style={{
                gap: spacing.md,
                padding: spacing.lg,
                borderRadius: radius.sm,
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <T>No delivery address yet.</T>
              <T variant="caption" muted>
                Add one to continue. You will come straight back here.
              </T>
              <Button
                title="Add delivery address"
                onPress={() =>
                  router.push({
                    pathname: '/addresses',
                    params: { returnTo: 'checkout', add: addresses.data?.length ? 'no' : 'yes' },
                  })
                }
              />
            </View>
          ) : (
            <View style={{ gap: spacing.md }}>
              {addresses.data.map((address) => {
                const selected = chosen === address._id;
                return (
                  <Pressable
                    key={address._id}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    onPress={() => setSelectedAddress(address._id)}
                    style={({ pressed }) => ({
                      flexDirection: 'row',
                      alignItems: 'flex-start',
                      gap: spacing.md,
                      padding: spacing.lg,
                      borderRadius: radius.sm,
                      borderWidth: selected ? 1.5 : 1,
                      borderColor: selected ? colors.primary : colors.border,
                      backgroundColor: selected ? colors.tint : colors.surface,
                      opacity: pressed ? 0.85 : 1,
                    })}
                  >
                    <View
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 11,
                        borderWidth: 1.5,
                        borderColor: selected ? colors.primary : colors.border,
                        backgroundColor: selected ? colors.primary : 'transparent',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginTop: 1,
                      }}
                    >
                      {selected ? <Check size={13} color={colors.onPrimary} /> : null}
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: spacing.sm,
                        }}
                      >
                        <T style={{ fontFamily: 'Inter_600SemiBold' }}>{address.recipientName}</T>
                        {address.isDefault ? (
                          <T variant="caption" color={colors.link}>
                            Default
                          </T>
                        ) : null}
                      </View>
                      <T variant="caption" muted>
                        {[address.line1, address.line2, address.city, address.state, address.postalCode]
                          .filter(Boolean)
                          .join(', ')}
                      </T>
                      <T variant="caption" muted>
                        {address.phone}
                      </T>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </Panel>

        {bag.isPending ? (
          <Loading />
        ) : bag.error ? (
          <Message error={bag.error} />
        ) : bag.data ? (
          <View
            style={{ flexDirection: wide ? 'row' : 'column', alignItems: 'flex-start', gap: spacing.xxl }}
          >
            <View
              style={{ flex: wide ? 1.15 : undefined, width: wide ? undefined : '100%', gap: spacing.lg }}
            >
              <Panel>
                <View
                  style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm }}
                >
                  <Truck size={20} color={colors.link} />
                  <T variant="heading">Your pieces</T>
                  <T variant="caption" muted>
                    · {active.reduce((n, i) => n + i.quantity, 0)}{' '}
                    {active.reduce((n, i) => n + i.quantity, 0) === 1 ? 'item' : 'items'}
                  </T>
                </View>
                {active.map((item) => (
                  <View key={item._id} style={{ flexDirection: 'row', gap: spacing.md }}>
                    <Image
                      source={item.productId?.images?.[0]}
                      style={{
                        width: 64,
                        height: 84,
                        borderRadius: radius.sm,
                        backgroundColor: colors.surface,
                      }}
                      contentFit="cover"
                    />
                    <View style={{ flex: 1, gap: 2 }}>
                      <T variant="product" numberOfLines={2}>
                        {item.productId?.name || 'Unavailable product'}
                      </T>
                      <T variant="caption" muted>
                        {item.selectedSize} / {item.selectedColor} · Qty {item.quantity}
                      </T>
                      <T style={{ fontFamily: 'Inter_600SemiBold', marginTop: spacing.xs }}>
                        {money((item.productId?.price || 0) * item.quantity)}
                      </T>
                    </View>
                  </View>
                ))}
              </Panel>
              {bag.data.issues.map((issue, index) => (
                <View
                  key={`${issue.id}-${index}`}
                  style={{
                    padding: spacing.md,
                    borderRadius: radius.sm,
                    backgroundColor: colors.tint,
                    borderWidth: 1,
                    borderColor: colors.primary + '33',
                  }}
                >
                  <T variant="caption" color={colors.warning}>
                    {issue.message}
                  </T>
                </View>
              ))}
            </View>
            <View
              style={{ flex: wide ? 0.85 : undefined, width: wide ? undefined : '100%', gap: spacing.lg }}
            >
              <PriceSummary totals={bag.data.totals} />
              {active.some(selectionChanged) && (
                <>
                  <Message text="An item has new options. Confirm your size and colour in the bag." />
                  <Button title="Review bag" onPress={() => router.navigate('/bag')} />
                </>
              )}
              {bag.data.issues.some((i) => i.type === 'price') ? (
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}>
                  <Switch
                    trackColor={{ false: colors.border, true: colors.primary }}
                    thumbColor={colors.canvas}
                    accessibilityLabel="Accept updated prices"
                    value={accepted}
                    onValueChange={(v) => setAccepted(v ? bag.data?.quoteToken || '' : '')}
                  />
                  <T style={{ flex: 1 }}>I have reviewed and accept the updated prices.</T>
                </View>
              ) : null}
              {error ? <Message error={error} /> : null}
              {pendingOrder ? (
                <Button
                  title="Check this order’s payment status"
                  secondary
                  onPress={() => router.push(`/payment-status?id=${pendingOrder._id}`)}
                />
              ) : null}
              <View style={{ gap: spacing.sm }}>
                <Button
                  title={processing ? 'Processing payment…' : 'Pay securely'}
                  loading={processing}
                  disabled={
                    active.some(selectionChanged) ||
                    !active.length ||
                    !deliveryAddress ||
                    active.some((i) => !i.available) ||
                    (bag.data.issues.some((i) => i.type === 'price') && !accepted)
                  }
                  onPress={() => void pay()}
                />
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: spacing.xs,
                  }}
                >
                  <QrCode size={18} color={colors.primary} />
                  <T variant="caption" muted style={{ flexShrink: 1, textAlign: 'center' }}>
                    Select UPI / QR to show a code for another device.
                  </T>
                </View>
              </View>
              <T variant="caption" muted>
                Stock is reserved for 15 minutes after checkout starts. If payment is interrupted, you can
                check its status safely.
              </T>
            </View>
          </View>
        ) : null}
        <Sheet centered open={confirmExit} title="Leave checkout?" close={() => setConfirmExit(false)}>
          <T muted>
            Your items will stay in your bag. You can continue paying while your reservation is active.
          </T>
          <Button title="Continue payment" onPress={() => void pay()} />
          <Button
            title="Exit checkout"
            secondary
            onPress={() => {
              setConfirmExit(false);
              router.replace('/bag');
            }}
          />
        </Sheet>
      </AuthGate>
    </Screen>
  );
}
