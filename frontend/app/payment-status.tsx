import { metrics } from '../theme/metrics';
import { useLocalSearchParams, router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import Animated, { ZoomIn, useReducedMotion } from 'react-native-reanimated';
import { CheckCircle2, Clock3 } from 'lucide-react-native';
import { Screen, T, Button, Panel, Loading, Message, AuthGate } from '../components/common/UI';
import { api } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../stores/auth';
export default function PaymentStatus() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const user = useAuth((s) => s.user);
  const query = useQuery<{ paymentStatus: string; orderStatus: string; reconciliationReason?: string }>({
    queryKey: ['order', id, 'status'],
    enabled: !!user && !!id,
    queryFn: async () => (await api.get(`/payments/${id}/status`)).data.data,
  });
  const reduced = useReducedMotion();
  if (!id)
    return (
      <Screen title="Payment status" back>
        <Message text="Select an order to check its payment." />
        <Button title="My orders" onPress={() => router.replace('/orders')} />
      </Screen>
    );
  const paid = query.data?.paymentStatus === 'paid';
  return (
    <Screen title="Payment status" back>
      <AuthGate>
        {query.isPending ? (
          <Loading />
        ) : query.error ? (
          <Message error={query.error} retry={() => void query.refetch()} />
        ) : (
          <Panel>
            {paid ? (
              <Animated.View
                entering={reduced ? undefined : ZoomIn.springify().damping(14).duration(460)}
                style={{
                  width: 72,
                  height: 72,
                  borderRadius: 36,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: colors.success + '18',
                }}
              >
                <CheckCircle2 size={metrics.icon[42]} color={colors.success} />
              </Animated.View>
            ) : (
              <Clock3 size={metrics.icon[48]} color={colors.warning} />
            )}
            <T variant="title">
              {paid ? 'Your order is confirmed' : `Payment ${query.data?.paymentStatus.replaceAll('_', ' ')}`}
            </T>
            <T muted>
              {paid
                ? 'Your payment was verified by the server. Find your receipt and delivery updates in your order.'
                : 'This is the latest server status. If you completed payment, refresh to check for the verified provider update.'}
            </T>
            {query.data?.reconciliationReason && (
              <T color={colors.warning}>{query.data.reconciliationReason}</T>
            )}
            <Button title="View order" onPress={() => router.replace(`/order/${id}`)} />
            <Button title="Refresh status" secondary onPress={() => query.refetch()} />
            <Button title="Continue shopping" secondary onPress={() => router.replace('/')} />
          </Panel>
        )}
      </AuthGate>
    </Screen>
  );
}
