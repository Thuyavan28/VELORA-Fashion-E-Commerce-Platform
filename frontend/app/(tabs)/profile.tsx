import { metrics } from '../../theme/metrics';
import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import {
  Package,
  Heart,
  CreditCard,
  MapPin,
  History,
  Bell,
  Settings,
  Palette,
  LogOut,
  SlidersHorizontal,
  ArrowRight,
} from 'lucide-react-native';
import { Screen, T, Button, MenuRow, Message, Eyebrow } from '../../components/common/UI';
import { useUnreadCount } from '../../hooks/useInbox';
import { useAuth } from '../../stores/auth';
import { useTheme } from '../../context/ThemeContext';

export default function Profile() {
  const user = useAuth((s) => s.user);
  const { colors, spacing, radius } = useTheme();
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const unread = useUnreadCount();
  const groups = [
    {
      title: 'Orders & saved',
      links: [
        ['My orders', '/orders', Package],
        ['Wishlist', '/(tabs)/wishlist', Heart],
        ['Recently viewed', '/recently-viewed', History],
      ],
    },
    {
      title: 'Delivery & payment',
      links: [
        ['Addresses', '/addresses', MapPin],
        ['Payment information', '/settings/payments', CreditCard],
      ],
    },
    {
      title: 'Preferences',
      links: [
        ['Notifications', '/notifications', Bell],
        ['Notification preferences', '/settings/notifications', SlidersHorizontal],
        ['Appearance', '/settings/appearance', Palette],
        ['Settings', '/settings', Settings],
      ],
    },
  ] as const;

  return (
    <Screen title="Profile">
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.lg,
          padding: spacing.xl,
          borderRadius: radius.lg,
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: colors.border,
        }}
      >
        <View
          style={{
            width: 72,
            height: 72,
            borderRadius: radius.pill,
            backgroundColor: colors.tint,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 1,
            borderColor: colors.link + '33',
          }}
        >
          <T variant="title" color={colors.link}>
            {user
              ? user.fullName
                  .split(' ')
                  .map((s) => s[0])
                  .slice(0, 2)
                  .join('')
              : 'V'}
          </T>
        </View>
        <View style={{ flex: 1, gap: metrics.space[3] }}>
          <Eyebrow>{user ? 'Your account' : 'Welcome'}</Eyebrow>
          <T variant="heading">{user?.fullName || 'Welcome to VELORA'}</T>
          <T variant="caption" muted numberOfLines={2}>
            {user?.email || 'Sign in to keep your edit with you.'}
          </T>
        </View>
      </View>

      {!user ? (
        <Button
          title="Sign in or create an account"
          onPress={() => router.push({ pathname: '/(auth)/login', params: { returnTo: '/profile' } })}
          icon={<ArrowRight size={metrics.icon[18]} color={colors.onPrimary} />}
        />
      ) : null}

      <View style={{ gap: spacing.xl }}>
        {groups.map((group) => (
          <View key={group.title} style={{ gap: spacing.sm }}>
            <T
              variant="caption"
              muted
              style={{ letterSpacing: 1.6, textTransform: 'uppercase', fontFamily: metrics.family.strong }}
            >
              {group.title}
            </T>
            <View
              style={{
                borderRadius: radius.md,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.menuSurface,
                overflow: 'hidden',
              }}
            >
              {group.links.map(([title, path, Icon], index) => (
                <MenuRow
                  key={title}
                  title={title === 'Notifications' && unread ? `Notifications (${unread})` : title}
                  icon={<Icon color={colors.menuIcon} size={metrics.icon[20]} />}
                  last={index === group.links.length - 1}
                  onPress={() => router.push(path)}
                />
              ))}
            </View>
          </View>
        ))}
      </View>

      {error ? <Message error={error} /> : null}
      {user ? (
        <Button
          title="Log out"
          secondary
          loading={busy}
          icon={<LogOut color={colors.onPrimary} size={metrics.icon[20]} />}
          onPress={() => {
            setBusy(true);
            setError(undefined);
            void useAuth
              .getState()
              .logout()
              .catch(setError)
              .finally(() => setBusy(false));
          }}
        />
      ) : null}
      <T variant="caption" muted style={{ textAlign: 'center' }}>
        VELORA · Considered style, kept in sync.
      </T>
    </Screen>
  );
}
