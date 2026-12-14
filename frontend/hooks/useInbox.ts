import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../stores/auth';
import { api } from '../services/api';
import type { Notice, Page } from '../types';

type Inbox = Page<Notice> & { meta: { unread: number } };

export function useInbox(page = 1, watch = false) {
  const id = useAuth((s) => s.user?._id);
  return useQuery<Inbox>({
    queryKey: ['notifications', id, page],
    enabled: !!id,
    queryFn: async () => (await api.get('/notifications', { params: { page } })).data,
    // Socket and foreground events are the fast path. Recover missed events on reconnect.
    refetchInterval: watch || page > 1 ? 5000 : false,
    refetchOnReconnect: 'always',
    refetchIntervalInBackground: false,
  });
}

export function useUnreadCount() {
  return useInbox().data?.meta.unread ?? 0;
}
