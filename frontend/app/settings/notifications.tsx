import { useState } from 'react';
import { View, Switch, Platform } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Screen, AuthGate, T, Button, Message, Loading } from '../../components/common/UI';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../stores/auth';
import { api, queryClient } from '../../services/api';
import { enableLocalNotifications } from '../../services/notifications';
const names: Record<string, string> = {
  payment_success: 'Successful payments',
  payment_failure: 'Unsuccessful payments',
  promotion: 'New offers',
  price_drop: 'Price drops',
  back_in_stock: 'Back in stock',
  order_confirmation: 'Order confirmations',
  shipped: 'Shipped orders',
  processing: 'Order processing',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered orders',
  abandoned_cart: 'Bag reminders',
};
export default function NotificationPreferences() {
  const user = useAuth((s) => s.user);
  const { spacing, colors } = useTheme();
  const [error, setError] = useState<unknown>();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const query = useQuery<Record<string, boolean>>({
    queryKey: ['notification-preferences', user?._id],
    enabled: !!user,
    refetchInterval: 5000,
    queryFn: async () => (await api.get('/notifications/preferences')).data.data,
  });
  return (
    <Screen title="Notification preferences" back>
      <AuthGate>
        <T muted>Choose the updates you want to hear about.</T>
        {Platform.OS === 'web' ? (
          <T variant="caption" muted>
            New alerts appear under the bell and sync when you reconnect.
          </T>
        ) : (
          <Button
            title="Enable local notifications"
            loading={busy}
            onPress={() => {
              setBusy(true);
              setError(undefined);
              void enableLocalNotifications()
                .then(() => setMessage('Local alerts are enabled while the app is running.'))
                .catch(setError)
                .finally(() => setBusy(false));
            }}
          />
        )}
        {query.isPending ? (
          <Loading />
        ) : query.error ? (
          <Message error={query.error} />
        ) : (
          Object.entries(query.data || {}).map(([category, value]) => (
            <View
              key={category}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: spacing.md,
                minHeight: 56,
                borderBottomWidth: 1,
                borderColor: colors.border,
              }}
            >
              <T style={{ flex: 1 }}>{names[category] ?? category.replaceAll('_', ' ')}</T>
              <Switch
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor={colors.canvas}
                accessibilityLabel={names[category] ?? category.replaceAll('_', ' ')}
                disabled={busy}
                value={value}
                onValueChange={(enabled) => {
                  setBusy(true);
                  setError(undefined);
                  void api
                    .patch('/notifications/preferences', { categories: { [category]: enabled } })
                    .then(() => queryClient.invalidateQueries({ queryKey: ['notification-preferences'] }))
                    .then(() => queryClient.invalidateQueries({ queryKey: ['notifications'] }))
                    .catch(setError)
                    .finally(() => setBusy(false));
                }}
              />
            </View>
          ))
        )}
        {error ? <Message error={error} /> : null}
        {message ? <Message text={message} /> : null}
      </AuthGate>
    </Screen>
  );
}
