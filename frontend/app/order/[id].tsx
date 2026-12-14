import { useState } from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Screen, AuthGate, T, Button, Field, Panel, Loading, Message } from '../../components/common/UI';
import { Sheet, notify } from '../../components/common/Feedback';
import { PriceSummary } from '../../components/cart/PriceSummary';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../stores/auth';
import { money } from '../../hooks/useCommerce';
import { api, queryClient, mutationHeaders } from '../../services/api';
import { downloadInvoice } from '../../services/invoice';
import type { Order } from '../../types';
export default function OrderDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { spacing, colors } = useTheme();
  const user = useAuth((s) => s.user);
  const query = useQuery<Order>({
    queryKey: ['order', id],
    enabled: !!user,
    queryFn: async () => (await api.get(`/orders/${id}`)).data.data,
  });
  const [reason, setReason] = useState('');
  const [error, setError] = useState<unknown>();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(undefined);
    try {
      await action();
      await query.refetch();
      await queryClient.invalidateQueries({ queryKey: ['orders'] });
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };
  const order = query.data;
  const [dialog, show] = useState(false);
  return (
    <Screen title="Order details" back>
      <AuthGate>
        {query.isPending ? (
          <Loading />
        ) : query.error ? (
          <Message error={query.error} retry={() => void query.refetch()} />
        ) : (
          order && (
            <>
              <Panel>
                <T variant="heading">{order.orderNumber}</T>
                <T>Order {order.orderStatus.replaceAll('_', ' ')}</T>
                {order.paymentInstrument && <T muted>{order.paymentInstrument === 'netbanking' ? 'Net banking' : order.paymentInstrument.toUpperCase()}</T>}
                <T muted>Payment: {order.paymentStatus.replaceAll('_', ' ')}</T>
                <T muted variant="caption">
                  Invoice: {order.invoiceNumber}
                </T>
                {order.razorpayPaymentId && (
                  <T muted variant="caption">
                    Payment reference: {order.razorpayPaymentId}
                  </T>
                )}
                {order.reconciliationReason && <T color={colors.warning}>{order.reconciliationReason}</T>}
              </Panel>
              {order.items.map((item) => (
                <View key={item._id} style={{ flexDirection: 'row', gap: spacing.lg }}>
                  <Image source={item.image} style={{ width: 80, height: 100 }} />
                  <View style={{ flex: 1 }}>
                    <T variant="product">{item.name}</T>
                    <T muted variant="caption">
                      {item.selectedSize} / {item.selectedColor} · Qty {item.quantity}
                    </T>
                    <T variant="price">{money(item.unitPrice)} each</T>
                  </View>
                </View>
              ))}
              <PriceSummary totals={order} />
              <Panel>
                <T variant="heading">Delivery address</T>
                <T>{order.shippingAddress.recipientName}</T>
                <T muted>
                  {[
                    order.shippingAddress.line1,
                    order.shippingAddress.line2,
                    order.shippingAddress.city,
                    order.shippingAddress.state,
                    order.shippingAddress.postalCode,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </T>
              </Panel>
              <Panel>
                <T variant="heading">Order timeline</T>
                {order.statusHistory.map((entry, i) => (
                  <View key={i}>
                    <T>{entry.status.replaceAll('_', ' ')}</T>
                    <T muted variant="caption">
                      {new Date(entry.at).toLocaleString()} · {entry.note === 'Verified Razorpay capture' ? 'Payment verified' : entry.note === 'Provider confirmed test refund' ? 'Refund confirmed' : entry.note}
                    </T>
                  </View>
                ))}
              </Panel>
              {error ? <Message error={error} /> : null}
              {message ? <Message text={message} /> : null}
              <Button
                title="Download invoice"
                secondary
                disabled={busy || !['paid', 'refunded', 'refund_pending'].includes(order.paymentStatus)}
                onPress={() => run(() => downloadInvoice(id, order.invoiceNumber))}
              />
              <Button
                title="Reorder available pieces"
                loading={busy}
                onPress={() =>
                  void run(async () => {
                    const { data } = await api.post(`/orders/${id}/reorder`, {}, mutationHeaders());
                    await queryClient.invalidateQueries({ queryKey: ['bag'] });
                    const warnings = [
                      ...data.data.unavailable.map((i: { name: string; reason: string }) => `${i.name}: ${i.reason}`),
                      ...(data.data.changedPrices || []).map((i: { name: string; previous: number; current: number }) =>
                        `${i.name} added at ${money(i.current)} (previously ${money(i.previous)})`),
                    ];
                    if (warnings.length) setMessage(warnings.join('. '));
                    else router.push('/(tabs)/bag');
                  })
                }
              />
              {(['pending_payment', 'confirmed', 'processing'].includes(order.orderStatus) ||
                order.orderStatus === 'delivered') && (
                <>
                  <Button
                    secondary
                    title={order.orderStatus === 'delivered' ? 'Request a return' : 'Cancel this order'}
                    onPress={() => show(true)}
                  />
                  <Sheet
                    open={dialog}
                    close={() => show(false)}
                    title={order.orderStatus === 'delivered' ? 'Request a return' : 'Cancel this order'}
                  >
                    <T>Order {order.orderNumber}</T>
                    <Field
                      maxLength={500}
                      label="Reason (at least 5 characters)"
                      value={reason}
                      onChangeText={setReason}
                      multiline
                    />
                    <Button
                      title={order.orderStatus === 'delivered' ? 'Request return' : 'Confirm cancellation'}
                      secondary
                      disabled={busy || reason.trim().length < 5}
                      onPress={() =>
                        void run(async () => {
                          await api.post(
                            `/orders/${id}/${order.orderStatus === 'delivered' ? 'return' : 'cancel'}`,
                            { reason },
                          );
                          show(false);
                          notify('Request recorded');
                          setReason('');
                        })
                      }
                    />
                    <T variant="caption" muted>
                      Returns are eligible within 14 days of delivery. Refunds are confirmed only after
                      provider processing.
                    </T>
                    {error ? <Message error={error} /> : null}
                  </Sheet>
                </>
              )}
            </>
          )
        )}
      </AuthGate>
    </Screen>
  );
}
