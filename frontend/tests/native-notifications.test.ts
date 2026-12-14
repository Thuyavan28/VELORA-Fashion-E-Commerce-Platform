// Native API contract tests. These do not establish physical OS delivery.
jest.mock('@react-native-async-storage/async-storage', () => ({
  setItem: jest.fn(async () => {}), getItem: jest.fn(async () => 'yes'),
}));
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(), AndroidImportance: { HIGH: 4 },
  setNotificationChannelAsync: jest.fn(), getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(), scheduleNotificationAsync: jest.fn(),
  addNotificationReceivedListener: jest.fn(() => ({remove:jest.fn()})),
  addNotificationResponseReceivedListener: jest.fn(() => ({remove:jest.fn()})),
  clearLastNotificationResponseAsync: jest.fn(async () => {}),
  getLastNotificationResponseAsync: jest.fn(async () => null),
}));
jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('../services/api', () => ({
  api: { patch: jest.fn(), post: jest.fn() }, queryClient: { invalidateQueries: jest.fn() }
}));
jest.mock('../stores/auth', () => ({ useAuth: { getState: jest.fn() } }));

import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { api, queryClient } from '../services/api';
import { useAuth } from '../stores/auth';
import { enableLocalNotifications, showLocalNotification, listenNotifications } from '../services/notifications';

const id = 'a'.repeat(24);
const tap = { notification: { request: { identifier: 'saved', content: { data: {
  notificationId: id, entityType: 'order', entityId: 'b'.repeat(24)
} } } } };
const tick = () => new Promise(resolve => setTimeout(resolve, 0));
beforeEach(() => {
  jest.clearAllMocks();
  (useAuth.getState as jest.Mock).mockReturnValue({user:{_id:'first'}});
  (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({status:'denied'});
});

test('denied permission keeps the inbox available and avoids scheduling', async () => {
  (Notifications.requestPermissionsAsync as jest.Mock).mockResolvedValue({status:'denied'});
  await expect(enableLocalNotifications()).rejects.toThrow('device settings');
  await showLocalNotification('first', notice);
  expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
});

const notice = { _id:id, title:'Order update', message:'On the way', category:'shipped',
  createdAt:new Date().toISOString(), status:'in_app_only' };
test('local opt-in schedules only a fresh, owned alert on the Android channel', async () => {
  (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({status:'granted'});
  await enableLocalNotifications();
  await showLocalNotification('first',notice);
  await showLocalNotification('second',notice);
  await showLocalNotification('first',{...notice, readAt:notice.createdAt});
  await showLocalNotification('first',{...notice, status:'suppressed'});
  expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith({
    identifier:id,content:{title:notice.title,body:notice.message,sound:'default',data:{notificationId:id}},
    trigger:{channelId:'shopping'},
  });
  expect(api.post).not.toHaveBeenCalled();
});

test('iOS delivers an immediate local request and does not need an Android channel', async () => {
  const device = Platform as {OS: string};
  device.OS = 'ios';
  try {
    (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({status:'granted'});
    await enableLocalNotifications();
    await showLocalNotification('first', notice);
    expect(Notifications.setNotificationChannelAsync).not.toHaveBeenCalled();
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith(expect.objectContaining({
      trigger:null, identifier:id,
    }));
  } finally { device.OS = 'android'; }
});

test('foreground receipt invalidates inbox and a cold-start tap opens its verified destination once', async () => {
  (Notifications.getLastNotificationResponseAsync as jest.Mock).mockResolvedValueOnce(tap);
  (api.patch as jest.Mock).mockResolvedValue({data:{data:{entityType:'product',entityId:id}}});
  const stop = listenNotifications();
  (Notifications.addNotificationReceivedListener as jest.Mock).mock.calls[0][0]();
  expect(queryClient.invalidateQueries).toHaveBeenCalledWith({queryKey:['notifications']});
  await tick();
  (Notifications.addNotificationResponseReceivedListener as jest.Mock).mock.calls[0][0](tap);
  await tick();
  expect(router.push).toHaveBeenCalledTimes(1);
  expect(router.push).toHaveBeenCalledWith('/product/'+id);
  expect(api.patch).toHaveBeenCalledTimes(1);
  stop();
});

test('account switch while resolving an order tap prevents opening the previous account’s order', async () => {
  (api.patch as jest.Mock).mockResolvedValue({data:{data:{entityType:'order',entityId:id}}});
  const stop = listenNotifications();
  (Notifications.addNotificationResponseReceivedListener as jest.Mock).mock.calls[0][0](tap);
  (useAuth.getState as jest.Mock).mockReturnValue({user:{_id:'second'}});
  await tick();
  expect(router.push).not.toHaveBeenCalled();
  stop();
});
