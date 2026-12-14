import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { io } from 'socket.io-client';
import { SOCKET_URL } from '../config/endpoints';
import { useAuth } from '../stores/auth';
import { useThemeStore } from '../stores/theme';
import { getCredentials } from '../storage/credentials';
import { api, queryClient, errorMessage } from '../services/api';
import { mergeGuestData } from '../services/sync';
import { listenNotifications } from '../services/notifications';
const offlineWarning = 'Reconnecting to live updates. Your inbox will refresh automatically.';

export function useSync() {
  const user = useAuth((s) => s.user);
  const [warning, setWarning] = useState('');
  useEffect(() => {
    if (!user) return;
    let alive = true;
    const socket = io(SOCKET_URL, {
      withCredentials: true,
      // Vercel can route successive polling requests to different instances.
      transports: ['websocket'],
      autoConnect: false,
      auth: async (callback) => callback({ token: (await getCredentials())?.accessToken }),
    });
    const refresh = () => {
      void queryClient.invalidateQueries();
      void useThemeStore
        .getState()
        .sync(user._id)
        .catch((e) => {
          if (alive) setWarning(errorMessage(e));
        });
    };
    const events: Record<string, string[]> = {
      'catalogue:changed': ['products', 'product', 'categories', 'activity', 'recommendations', 'bag', 'wishlist'],
      'activity:updated': ['activity'],
      'bag:updated': ['bag'],
      'wishlist:updated': ['wishlist'],
      'order:updated': ['orders', 'order', 'bag', 'notifications', 'activity'],
      'notification:read': ['notifications'],
      'notification:preferences': ['notification-preferences', 'notifications'],
      'notification:deleted': ['notifications'],
      'recommendations:invalidated': ['recommendations'],
    };
    for (const [event, keys] of Object.entries(events))
      socket.on(event, () =>
        keys.forEach((key) => {
          void queryClient.invalidateQueries({ queryKey: [key] });
        }),
      );
    // The authenticated inbox is shared by socket, local alerts and reconnect updates.
    socket.on('notification:created', () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    });
    socket.on('theme:updated', () => {
      void useThemeStore.getState().sync(user._id).catch(e => { if (alive) setWarning(errorMessage(e)); });
    });
    socket.on('connect', () => {
      setWarning((current) => current === offlineWarning ? '' : current);
      refresh();
    });
    socket.on('disconnect', (reason) => {
      if (reason === 'io server disconnect' && alive)
        void api
          .get('/auth/me')
          .then(() => {
            if (alive) socket.connect();
          })
          .catch(() => {
            setWarning('Your session expired. Please sign in again.');
          });
    });
    socket.on('connect_error', () => {
      if (alive) setWarning(offlineWarning);
    });
    void mergeGuestData()
      .then((warnings) => {
        if (alive && warnings.length) setWarning(warnings.map((w) => w.message).join('. '));
      })
      .catch((e) => {
        if (alive) setWarning(`Guest data is saved for retry. ${errorMessage(e)}`);
      });
    socket.connect();
    const state = AppState.addEventListener('change', (status) => {
      if (status === 'active') {
        socket.connect();
        refresh();
        void mergeGuestData().catch((e) => setWarning(errorMessage(e)));
      } else socket.disconnect();
    });
    const stopNotifications = listenNotifications();
    return () => {
      alive = false;
      socket.removeAllListeners();
      socket.disconnect();
      state.remove();
      stopNotifications();
      setWarning('');
    };
  }, [user?._id]);
  return { warning, clearWarning: () => setWarning('') };
}
