import { metrics } from '../../theme/metrics';
import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Bell, CircleAlert, CircleCheck, Tag, X } from 'lucide-react-native';
import Animated, { FadeInUp, FadeOutUp, useReducedMotion } from 'react-native-reanimated';
import { create } from 'zustand';
import { useInbox } from '../../hooks/useInbox';
import { useLaunch } from '../../context/LaunchContext';
import { useTheme } from '../../context/ThemeContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../../stores/auth';
import { showLocalNotification } from '../../services/notifications';
import { newAlerts, type AlertCursor } from '../../services/inboxAlerts';
import { api, queryClient } from '../../services/api';
import { animation } from '../../theme/animation';
import type { Notice } from '../../types';
import { T } from './UI';

type Banner = { id: string; title: string; notice?: Notice };
const useBanners = create<{ queue: Banner[] }>(() => ({ queue: [] }));
let nextId = 0;

export function notify(message: string) {
  const item = { title: message, id: 'local-' + ++nextId };
  // Repeated shopping actions can replace an earlier confirmation, never an inbox alert.
  useBanners.setState(({ queue }) => ({ queue: [...queue.filter((b) => b.notice), item] }));
}

function dismiss(id: string) {
  useBanners.setState(({ queue }) => ({ queue: queue.filter((b) => b.id !== id) }));
}

function openInbox(notice: Notice) {
  dismiss(notice._id);
  router.navigate('/notifications');
  void api.patch(`/notifications/${notice._id}/read`)
    .then(() => queryClient.invalidateQueries({ queryKey: ['notifications'] }))
    .catch(() => notify('Could not mark this notification as read.'));
}

export function Toast() {
  const inbox = useInbox(1, true).data?.data;
  const owner = useAuth(s => s.user?._id);
  const previous = useRef<AlertCursor[] | undefined>(undefined);
  const pending = useRef(Promise.resolve());
  const current = useBanners((state) => state.queue[0]);
  const { revealed } = useLaunch();
  const { colors, radius, spacing } = useTheme();
  const reduced = useReducedMotion();
  const safe = useSafeAreaInsets();

  useEffect(() => () => { useBanners.setState({ queue: [] }); }, []);
  useEffect(() => {
    if (!owner || !inbox) return;
    let active = true;
    const key = '@app/notifications/seen/' + owner;
    // Persist only identifiers and timestamps. A reconnect after a reload
    // can then alert on missed rows without replaying the entire inbox.
    pending.current = pending.current.then(async () => {
      if (!previous.current) {
        const raw = await AsyncStorage.getItem(key).catch(() => null);
        if (raw) {
          try {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.every(r => typeof r?._id === 'string' &&
                typeof r?.createdAt === 'string')) previous.current = parsed;
          } catch { /* Ignore invalid device cache. */ }
        }
      }
      if (!active || useAuth.getState().user?._id !== owner) return;
      const fresh = newAlerts(previous.current, inbox);
      const cursor = inbox.map(({ _id, createdAt }) => ({ _id, createdAt }));
      const unread = new Set(inbox.filter(n => !n.readAt).map(n => n._id));
      useBanners.setState(({ queue }) => ({
        queue: [
          ...queue.filter(b => !b.notice || unread.has(b.id)),
          ...fresh.map(notice => ({ id: notice._id, title: notice.title, notice })),
        ],
      }));
      previous.current = cursor;
      if (Platform.OS !== 'web') {
        for (const notice of fresh) void showLocalNotification(owner, notice).catch(() => {
          if (useAuth.getState().user?._id === owner) notify('Local alert unavailable. Check your inbox.');
        });
      }
      await AsyncStorage.setItem(key, JSON.stringify(cursor)).catch(() => {});
    });
    return () => { active = false; };
  }, [owner, inbox]);

  useEffect(() => {
    if (!current || !revealed) return;
    if (Platform.OS === 'ios') {
      AccessibilityInfo.announceForAccessibility([current.title, current.notice?.message].join('. '));
    }
    const timer = setTimeout(() => dismiss(current.id), current.notice ? 6000 : 3000);
    return () => clearTimeout(timer);
  }, [current, revealed]);

  if (!current || !revealed) return null;
  const { id, title, notice } = current;
  const category = notice?.category;
  const offer = category === 'promotion' || category === 'price_drop';
  const success = category === 'payment_success';
  const failure = category === 'payment_failure';
  const Icon = success ? CircleCheck : failure ? CircleAlert : offer ? Tag : Bell;
  const accent = success ? colors.success : failure ? colors.error : offer ? colors.accent : colors.primary;
  const content = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
      <View style={{ borderRadius: radius.pill, padding: spacing.sm, backgroundColor: accent + '1F' }}>
        <Icon size={metrics.icon[20]} color={accent} />
      </View>
      <View style={{ flex: 1, gap: metrics.space[3] }}>
        <T variant="product" color={colors.text} numberOfLines={2}>{title}</T>
        {notice && (
          <T variant="caption" color={colors.secondary} numberOfLines={3}>{notice.message}</T>
        )}
      </View>
    </View>
  );
  return (
    <Animated.View
      key={id}
      accessibilityLiveRegion="polite"
      entering={reduced ? undefined : FadeInUp.duration(animation.duration.standard)}
      exiting={reduced ? undefined : FadeOutUp.duration(animation.duration.press)}
      style={{
        position: 'absolute',
        top: safe.top + spacing.md,
        alignSelf: 'center',
        width: '94%',
        maxWidth: 460,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.border,
        paddingLeft: spacing.md,
        paddingVertical: spacing.sm,
        shadowColor: colors.ink,
        shadowOffset: { width: 0, height: 5 },
        shadowRadius: 14,
        shadowOpacity: 0.2,
        elevation: 10,
        zIndex: 100,
      }}
    >
      {notice ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={title + '. ' + notice.message}
          accessibilityHint="Opens your notifications"
          style={{ flex: 1, justifyContent: 'center', minHeight: 44 }}
          onPress={() => openInbox(notice)}
        >
          {content}
        </Pressable>
      ) : (
        <View style={{ flex: 1 }}>{content}</View>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss notification"
        onPress={() => dismiss(id)}
        style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
      >
        <X size={metrics.icon[18]} color={colors.secondary} />
      </Pressable>
    </Animated.View>
  );
}
