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
import { newAlerts } from '../../services/inboxAlerts';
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
  const previous = useRef<Notice[] | undefined>(undefined);
  const current = useBanners((state) => state.queue[0]);
  const { revealed } = useLaunch();
  const { colors, radius, spacing } = useTheme();
  const reduced = useReducedMotion();
  const safe = useSafeAreaInsets();

  useEffect(() => () => { useBanners.setState({ queue: [] }); }, []);
  useEffect(() => {
    if (!inbox) return;
    const fresh = newAlerts(previous.current, inbox);
    previous.current = inbox;
    const read = new Set(inbox.filter((n) => n.readAt).map((n) => n._id));
    useBanners.setState(({ queue }) => ({
      queue: [
        ...queue.filter((b) => !read.has(b.id)),
        ...fresh.map((notice) => ({ id: notice._id, title: notice.title, notice })),
      ],
    }));
  }, [inbox]);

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
        <Icon size={20} color={accent} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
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
        <X size={18} color={colors.secondary} />
      </Pressable>
    </Animated.View>
  );
}
