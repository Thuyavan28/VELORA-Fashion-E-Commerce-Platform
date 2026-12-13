import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useInbox } from '../hooks/useInbox';
import { Screen, AuthGate, T, Button, Panel, Loading, Message } from '../components/common/UI';
import { useTheme } from '../context/ThemeContext';
import { Bell, CircleCheck, CircleAlert, Tag } from 'lucide-react-native';
import { api, queryClient } from '../services/api';
import type { Notice } from '../types';
export default function Notifications() {
  const { colors, spacing } = useTheme();
  const [page, setPage] = useState(1);
  const [error, setError] = useState<unknown>();
  const query = useInbox(page);
  const unread = query.data?.meta.unread ?? 0;
  const open = async (notice: Notice) => {
    await api.patch(`/notifications/${notice._id}/read`);
    await queryClient.invalidateQueries({ queryKey: ['notifications'] });
    if (notice.entityType === 'order' && notice.relatedEntityId)
      router.push(`/order/${notice.relatedEntityId}`);
    else if (notice.entityType === 'product' && notice.relatedEntityId)
      router.push(`/product/${notice.relatedEntityId}`);
    else if (notice.entityType === 'bag') router.push('/(tabs)/bag');
  };
  return (
    <Screen title="Notifications" back>
      <AuthGate>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
          <T variant="product" style={{ width: '100%' }}>
            {unread ? `${unread} unread` : 'No unread notifications'}
          </T>
          <Button
            compact
            title="Preferences"
            secondary
            onPress={() => router.push('/settings/notifications')}
          />
          <Button
            title="Mark all as read"
            compact
            disabled={!unread}
            secondary
            onPress={() => {
              void api
                .patch('/notifications/read-all')
                .then(() => queryClient.invalidateQueries({ queryKey: ['notifications'] }))
                .catch(setError);
            }}
          />
        </View>
        {query.isPending ? (
          <Loading />
        ) : query.error ? (
          <Message error={query.error} />
        ) : !query.data?.data.length ? (
          <Panel>
            <T variant="heading">Youâ€™re all caught up</T>
            <T muted>Your order updates and shopping alerts will appear here.</T>
          </Panel>
        ) : (
          query.data.data.map((n) => {
            const paid = n.category === 'payment_success',
              failed = n.category === 'payment_failure';
            const offer = ['promotion', 'price_drop'].includes(n.category);
            const Icon = paid ? CircleCheck : failed ? CircleAlert : offer ? Tag : Bell;
            const color = paid
              ? colors.success
              : failed
                ? colors.error
                : offer
                  ? colors.promotion
                  : colors.link;
            return (
              <Panel
                key={n._id}
                style={{ borderLeftWidth: n.readAt ? 0 : 3, borderLeftColor: colors.primary }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Icon size={22} color={color} />
                  <T variant="heading" style={{ flex: 1, fontSize: 20, lineHeight: 26 }}>
                    {n.title}
                  </T>
                  {!n.readAt && (
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary }} />
                  )}
                </View>
                <T>{n.message}</T>
                <T variant="caption" muted>
                  {new Date(n.createdAt).toLocaleString()}
                </T>
                <Button
                  title={n.entityType ? 'View details' : n.readAt ? 'Read' : 'Mark as read'}
                  secondary
                  disabled={!!n.readAt && !n.entityType}
                  onPress={() => {
                    void open(n).catch(setError);
                  }}
                />
              </Panel>
            );
          })
        )}
        {error ? <Message error={error} /> : null}
        {(query.data?.meta.pages ?? 0) > 1 && (
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <Button title="Previous" secondary disabled={page === 1} onPress={() => setPage((p) => p - 1)} />
            <Button
              title="Next"
              secondary
              disabled={page >= (query.data?.meta.pages || 1)}
              onPress={() => setPage((p) => p + 1)}
            />
          </View>
        )}
      </AuthGate>
    </Screen>
  );
}
