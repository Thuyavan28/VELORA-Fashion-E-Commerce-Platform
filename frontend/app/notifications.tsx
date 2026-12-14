import { metrics } from '../theme/metrics';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { Sheet } from '../components/common/Feedback';
import { router } from 'expo-router';
import { useInbox } from '../hooks/useInbox';
import { Screen, AuthGate, T, Button, Panel, Loading, Message } from '../components/common/UI';
import { useTheme } from '../context/ThemeContext';
import { Bell, CircleCheck, CircleAlert, Tag, X } from 'lucide-react-native';
import { api, queryClient } from '../services/api';
import type { Notice } from '../types';
export default function Notifications() {
  const { colors, spacing } = useTheme();
  const [page, setPage] = useState(1);
  const [error, setError] = useState<unknown>();
  const query = useInbox(page);
  const [selected, setSelected] = useState<Notice>();
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<unknown>();
  const cancel = () => {
    if (!deleting) {
      setSelected(undefined);
      setDeleteError(undefined);
    }
  };
  const remove = async () => {
    if (!selected || deleting) return;
    setDeleting(true);
    setDeleteError(undefined);
    try {
      await api.delete(`/notifications/${selected._id}`);
      if (page > 1 && query.data?.data.length === 1) setPage(page - 1);
      setSelected(undefined);
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
    } catch (err) {
      setDeleteError(err);
    } finally {
      setDeleting(false);
    }
  };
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
            secondary="neutral"
            onPress={() => router.push('/settings/notifications')}
          />
          <Button
            title="Mark all as read"
            compact
            disabled={!unread}
            secondary="neutral"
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
            <T variant="heading">You’re all caught up</T>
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
              <Pressable
                key={n._id}
                accessible={false}
                delayLongPress={500}
                onTouchEnd={(event) => {
                  // Mobile browsers may send a second click to the dialog under the finger.
                  if (Platform.OS === 'web' && selected?._id === n._id) event.preventDefault();
                }}
                onLongPress={() => setSelected(n)}
              >
                <Panel
                  style={{ borderLeftWidth: n.readAt ? 0 : 3, borderLeftColor: colors.primary }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: metrics.space[10] }}>
                    <Icon size={metrics.icon[22]} color={color} />
                    <T variant="heading" style={{ flex: 1, fontSize: metrics.font[20], lineHeight: metrics.leading[26] }}>
                      {n.title}
                    </T>
                    {!n.readAt && (
                      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary }} />
                    )}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Delete notification: ${n.title}`}
                      onPress={() => setSelected(n)}
                      style={({ pressed }) => ({
                        width: 44, height: 44, marginRight: -10, marginVertical: -6,
                        alignItems: 'center', justifyContent: 'center',
                        borderRadius: 22, backgroundColor: pressed ? colors.input : 'transparent',
                      })}
                    >
                      <X size={metrics.icon[20]} color={colors.muted} />
                    </Pressable>
                  </View>
                  <T>{n.message}</T>
                  <T variant="caption" muted>
                    {new Date(n.createdAt).toLocaleString()}
                  </T>
                  <Button
                    title={n.entityType ? 'View details' : n.readAt ? 'Read' : 'Mark as read'}
                    secondary="neutral"
                    disabled={!!n.readAt && !n.entityType}
                    onPress={() => {
                      void open(n).catch(setError);
                    }}
                  />
                </Panel>
              </Pressable>
            );
          })
        )}
        {error ? <Message error={error} /> : null}
        {(query.data?.meta.pages ?? 0) > 1 && (
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <Button title="Previous" secondary="neutral" disabled={page === 1} onPress={() => setPage((p) => p - 1)} />
            <Button
              title="Next"
              secondary="neutral"
              disabled={page >= (query.data?.meta.pages || 1)}
              onPress={() => setPage((p) => p + 1)}
            />
          </View>
        )}
        <Sheet centered open={!!selected} title="Delete notification?" close={cancel}>
          <T muted numberOfLines={2}>{selected?.title}</T>
          {deleteError ? <Message error={deleteError} /> : null}
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <View style={{ flex: 1 }}>
              <Button secondary="neutral" title="Cancel" disabled={deleting} onPress={cancel} />
            </View>
            <View style={{ flex: 1 }}>
              <Button title="Delete" loading={deleting} onPress={() => remove()} />
            </View>
          </View>
        </Sheet>
      </AuthGate>
    </Screen>
  );
}
