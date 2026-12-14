import { metrics } from '../theme/metrics';
import { useState } from 'react';
import { View, ScrollView } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react-native';
import {
  Screen,
  AuthGate,
  T,
  Button,
  Field,
  Panel,
  Loading,
  Message,
  Empty,
  Chip,
  Eyebrow,
} from '../components/common/UI';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../stores/auth';
import { useDebounce, money } from '../hooks/useCommerce';
import { api } from '../services/api';
import type { Order, Page } from '../types';

const STATUSES = [
  '',
  'pending_payment',
  'confirmed',
  'processing',
  'shipped',
  'out_for_delivery',
  'delivered',
  'cancelled',
  'return_requested',
  'returned',
  'refunded',
] as const;
const label = (value: string) => {
  if (!value) return 'All orders';
  const words = value.replaceAll('_', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export default function Orders() {
  const { spacing, colors, radius } = useTheme();
  const user = useAuth((s) => s.user);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const q = useDebounce(search);
  const [sort, setSort] = useState('newest');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [dates, setDates] = useState({ from: '', to: '' });
  const validInput =
    (!from || /^\d{4}-\d{2}-\d{2}$/.test(from)) &&
    (!to || /^\d{4}-\d{2}-\d{2}$/.test(to)) &&
    (!from || !to || from <= to);
  const validDates =
    (!dates.from || /^\d{4}-\d{2}-\d{2}$/.test(dates.from)) &&
    (!dates.to || /^\d{4}-\d{2}-\d{2}$/.test(dates.to));
  const query = useQuery<Page<Order>>({
    queryKey: ['orders', user?._id, page, status, q, sort, dates, paymentMethod],
    enabled: !!user,
    queryFn: async () =>
      (
        await api.get('/orders', {
          params: {
            page,
            limit: 10,
            status: status || undefined,
            q: q || undefined,
            sort,
            from: validDates ? dates.from || undefined : undefined,
            to: validDates ? dates.to || undefined : undefined,
            paymentMethod: paymentMethod || undefined,
          },
        })
      ).data,
  });
  const resetPage = () => setPage(1);

  return (
    <Screen title="My orders" back>
      <AuthGate>
        <View style={{ gap: spacing.xs }}>
          <Eyebrow>Order history</Eyebrow>
          <T muted>Track deliveries, reopen an order or find a past invoice.</T>
        </View>

        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <Field
                label="Search order number"
                value={search}
                onChangeText={(value) => {
                  setSearch(value);
                  resetPage();
                }}
                placeholder="e.g. VEL-2026-0001"
              />
            </View>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: spacing.sm, paddingRight: spacing.lg }}
          >
            {STATUSES.map((value) => (
              <Chip
                key={value || 'all'}
                label={label(value)}
                selected={status === value}
                onPress={() => {
                  setStatus(value);
                  resetPage();
                }}
              />
            ))}
          </ScrollView>
        </View>

        <Panel style={{ gap: spacing.lg }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <CalendarDays size={metrics.icon[18]} color={colors.link} />
            <T variant="heading" style={{ fontSize: metrics.font[19], lineHeight: metrics.leading[24] }}>
              Refine
            </T>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
            <View style={{ flex: 1, minWidth: 150 }}>
              <Field label="From (YYYY-MM-DD)" value={from} onChangeText={setFrom} placeholder="2026-01-01" />
            </View>
            <View style={{ flex: 1, minWidth: 150 }}>
              <Field label="To (YYYY-MM-DD)" value={to} onChangeText={setTo} placeholder="2026-12-31" />
            </View>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            <Chip
              label="Newest first"
              selected={sort === 'newest'}
              onPress={() => {
                setSort('newest');
                resetPage();
              }}
            />
            <Chip
              label="Oldest first"
              selected={sort === 'oldest'}
              onPress={() => {
                setSort('oldest');
                resetPage();
              }}
            />
            {Object.entries({ upi: 'UPI', card: 'Card', wallet: 'Wallet', netbanking: 'Net banking' }).map(([method, title]) => (
              <Chip key={method} label={title} selected={paymentMethod === method}
                onPress={() => {
                  setPaymentMethod(paymentMethod === method ? '' : method);
                  resetPage();
                }}
              />
            ))}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
            <View style={{ flex: 1, minWidth: 160 }}>
              <Button
                title="Apply dates"
                secondary
                disabled={!validInput}
                onPress={() => {
                  setDates({ from, to });
                  resetPage();
                }}
              />
            </View>
            <View style={{ flex: 1, minWidth: 160 }}>
              <Button
                title="Clear"
                secondary
                onPress={() => {
                  setFrom('');
                  setTo('');
                  setDates({ from: '', to: '' });
                  setPaymentMethod('');
                  setStatus('');
                  setSort('newest');
                  resetPage();
                }}
              />
            </View>
          </View>
          {!validInput ? (
            <T variant="caption" color={colors.error}>
              Use YYYY-MM-DD and put the earlier date first.
            </T>
          ) : null}
        </Panel>

        {query.isPending ? (
          <Loading />
        ) : query.error ? (
          <Message error={query.error} retry={() => void query.refetch()} />
        ) : !query.data?.data.length ? (
          <Empty title="No orders here yet" description="Your orders will appear here after checkout." />
        ) : (
          <View style={{ gap: spacing.lg }}>
            {query.data.data.map((order) => (
              <Panel key={order._id}>
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: spacing.sm,
                  }}
                >
                  <View style={{ gap: metrics.space[2] }}>
                    <T variant="product" style={{ fontFamily: metrics.family.strong }}>
                      {order.orderNumber}
                    </T>
                    <T muted variant="caption">
                      {new Date(order.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </T>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: spacing.xs }}>
                    <View
                      style={{
                        backgroundColor: colors.tint,
                        borderRadius: radius.pill,
                        paddingHorizontal: spacing.sm,
                        paddingVertical: metrics.space[4],
                      }}
                    >
                      <T
                        variant="caption"
                        color={colors.link}
                        style={{ fontFamily: metrics.family.strong, textTransform: 'capitalize' }}
                      >
                        {order.orderStatus.replaceAll('_', ' ')}
                      </T>
                    </View>
                    <T muted variant="caption">
                      Payment {order.paymentStatus.replaceAll('_', ' ')}
                    </T>
                  </View>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: spacing.sm }}
                >
                  {order.items.map((item) => (
                    <View key={item._id} style={{ width: 68 }}>
                      <Image
                        source={item.image}
                        style={{
                          width: 68,
                          height: 86,
                          borderRadius: radius.sm,
                          backgroundColor: colors.surface,
                        }}
                        contentFit="cover"
                      />
                      <T variant="caption" muted numberOfLines={1} style={{ marginTop: metrics.space[4] }}>
                        Qty {item.quantity}
                      </T>
                    </View>
                  ))}
                </ScrollView>

                <View
                  style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: spacing.md,
                    paddingTop: spacing.md,
                    borderTopWidth: 1,
                    borderColor: colors.border,
                  }}
                >
                  <View style={{ gap: metrics.space[2] }}>
                    <T variant="caption" muted>
                      {order.items.reduce((sum, item) => sum + item.quantity, 0)} pieces
                    </T>
                    <T variant="price">{money(order.totalAmount)}</T>
                  </View>
                  <Button
                    title="View order"
                    secondary
                    compact
                    onPress={() => router.push(`/order/${order._id}`)}
                    icon={<ChevronRight size={metrics.icon[16]} color={colors.onPrimary} />}
                  />
                </View>
              </Panel>
            ))}
          </View>
        )}

        {query.data ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: spacing.md,
              paddingTop: spacing.sm,
            }}
          >
            <Button
              title="Previous"
              secondary
              compact
              disabled={page === 1}
              onPress={() => setPage((p) => p - 1)}
              icon={<ChevronLeft size={metrics.icon[16]} color={colors.onPrimary} />}
            />
            <T muted variant="caption">
              Page {page} of {Math.max(1, query.data.meta.pages)} · {query.data.meta.total} orders
            </T>
            <Button
              title="Next"
              secondary
              compact
              disabled={page >= (query.data.meta.pages || 1)}
              onPress={() => setPage((p) => p + 1)}
            />
          </View>
        ) : null}
      </AuthGate>
    </Screen>
  );
}
