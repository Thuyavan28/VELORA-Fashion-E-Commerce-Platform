import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Notice } from '../types';
import { Platform } from 'react-native';
import { router } from 'expo-router';
import { api, queryClient } from './api';
import { useAuth } from '../stores/auth';
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    // The foreground toast shows the saved inbox item. Keep the OS history
    // without stacking an extra system banner over it.
    shouldShowBanner: false,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});
const enabledKey = (owner: string) => '@app/notifications/local/' + owner;

export async function enableLocalNotifications() {
  const owner = useAuth.getState().user?._id;
  if (!owner) return;
  if (Platform.OS === 'android')
    await Notifications.setNotificationChannelAsync('shopping', {
      name: 'Shopping updates', importance: Notifications.AndroidImportance.HIGH, sound: 'default',
    });
  let permission = await Notifications.getPermissionsAsync();
  if (permission.status !== 'granted' && permission.canAskAgain !== false)
    permission = await Notifications.requestPermissionsAsync();
  if (permission.status !== 'granted')
    throw new Error('Notification permission was not granted. You can change it in device settings.');
  if (useAuth.getState().user?._id === owner) await AsyncStorage.setItem(enabledKey(owner), 'yes');
}

// Only alerts newly observed in the authenticated inbox can reach the OS.
export async function showLocalNotification(owner: string, notice: Notice) {
  if (notice.readAt || notice.status === 'suppressed' ||
      await AsyncStorage.getItem(enabledKey(owner)) !== 'yes') return;
  if ((await Notifications.getPermissionsAsync()).status !== 'granted' ||
      useAuth.getState().user?._id !== owner) return;
  await Notifications.scheduleNotificationAsync({
    identifier: notice._id,
    content: {
      title: notice.title, body: notice.message, sound: 'default',
      data: { notificationId: notice._id },
    },
    trigger: Platform.OS === 'android' ? { channelId: 'shopping' } : null,
  });
}
function navigate(data: Record<string, unknown>) {
  const id = typeof data.entityId === 'string' && /^[0-9a-f]{24}$/i.test(data.entityId) ? data.entityId : null;
  if (data.entityType === 'product' && id) router.push(`/product/${id}`);
  else if (data.entityType === 'order' && id) router.push(`/order/${id}`);
  else if (data.entityType === 'bag') router.push('/(tabs)/bag');
  else router.push('/notifications');
}
export function listenNotifications() {
  let active = true;
  const owner = useAuth.getState().user?._id;
  const opened = new Set<string>();
  const receive = Notifications.addNotificationReceivedListener(() => {
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
  });
  function open(response: Notifications.NotificationResponse | null) {
    if (!active || !owner || !response) return;
    const { identifier, content } = response.notification.request;
    if (opened.has(identifier)) return;
    opened.add(identifier);
    void Notifications.clearLastNotificationResponseAsync().catch(() => {});
    const id = content.data?.notificationId;
    if (typeof id !== 'string' || !/^[0-9a-f]{24}$/i.test(id)) return;
    // The OS can retain a previous shopper's alert after sign-out.
    const current = () => active && useAuth.getState().user?._id === owner;
    if (!current()) return;
    void api.patch('/notifications/' + id + '/read').then(({ data }) => {
      if (!current()) return;
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      navigate(data.data);
    }).catch(() => {
      if (current()) router.push('/notifications');
    });
  }
  const listener = Notifications.addNotificationResponseReceivedListener(open);
  void Notifications.getLastNotificationResponseAsync()
    .then(open)
    .catch(() => {});
  return () => {
    active = false;
    receive.remove();
    listener.remove();
  };
}
