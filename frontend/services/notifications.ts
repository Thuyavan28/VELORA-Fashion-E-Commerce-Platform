import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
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
export async function registerPush(prompt = true) {
  const owner = useAuth.getState().user?._id;
  if (!owner) return;
  if (!Device.isDevice || Constants.appOwnership === 'expo')
    throw new Error('Push registration requires a physical device and an Expo development build.');
  if (Platform.OS === 'android')
    await Notifications.setNotificationChannelAsync('shopping', {
      name: 'Shopping updates',
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
    });
  let permission = await Notifications.getPermissionsAsync();
  if (!prompt && permission.status !== 'granted') return;
  if (permission.status !== 'granted') permission = await Notifications.requestPermissionsAsync();
  if (permission.status !== 'granted')
    throw new Error('Notification permission was not granted. You can change it in device settings.');
  const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) throw new Error('Configure your EAS project ID to register this device.');
  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  if (useAuth.getState().user?._id !== owner) return;
  await api.post('/notifications/devices', { token, platform: Platform.OS });
}
function navigate(data: Record<string, unknown>) {
  if (typeof data.notificationId === 'string' && /^[0-9a-f]{24}$/i.test(data.notificationId)) {
    void api
      .patch(`/notifications/${data.notificationId}/read`)
      .then(() => queryClient.invalidateQueries({ queryKey: ['notifications'] }))
      .catch(() => {});
  }
  if (data.entityType === 'product' && typeof data.entityId === 'string')
    router.push(`/product/${data.entityId}`);
  else if (data.entityType === 'order' && typeof data.entityId === 'string')
    router.push(`/order/${data.entityId}`);
  else if (data.entityType === 'bag') router.push('/(tabs)/bag');
  else router.push('/notifications');
}
export function listenNotifications() {
  let active = true;
  let opened = '';
  const receive = Notifications.addNotificationReceivedListener(() => {
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
  });
  function open(response: Notifications.NotificationResponse | null) {
    if (!active || !response || opened === response.notification.request.identifier) return;
    opened = response.notification.request.identifier;
    navigate(response.notification.request.content.data || {});
    void Notifications.clearLastNotificationResponseAsync().catch(() => {});
  }
  const listener = Notifications.addNotificationResponseReceivedListener(open);
  void Notifications.getLastNotificationResponseAsync()
    .then(open)
    .catch(() => {});
  // Renew existing grants on login without displaying a permission prompt.
  const renew = () => {
    void registerPush(false).catch(() => {});
  };
  renew();
  const tokenListener = Notifications.addPushTokenListener(renew);
  return () => {
    active = false;
    receive.remove();
    listener.remove();
    tokenListener.remove();
  };
}
