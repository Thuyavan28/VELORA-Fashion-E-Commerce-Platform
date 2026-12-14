import { metrics } from '../../theme/metrics';
import { useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Bell, Palette } from 'lucide-react-native';
import { Screen, T, Button, Chip, Message, MenuRow, AuthGate } from '../../components/common/UI';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../stores/auth';
import { api, queryClient } from '../../services/api';
import { mergeGuestData } from '../../services/sync';
import type { Category } from '../../types';
export default function Settings() {
  const user = useAuth((s) => s.user);
  const { spacing, colors } = useTheme();
  const [error, setError] = useState<unknown>();
  const [message, setMessage] = useState('');
  const categories = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: async () => (await api.get('/categories')).data.data,
  });
  const toggle = async (id: string) => {
    const favourites = user?.favouriteCategories || [];
    const { data } = await api.patch('/auth/me', {
      favouriteCategories: favourites.includes(id) ? favourites.filter((v) => v !== id) : [...favourites, id],
    });
    useAuth.setState({ user: data.data });
    await queryClient.invalidateQueries({ queryKey: ['recommendations'] });
  };
  return (
    <Screen title="Settings" back>
      <MenuRow
        title="Appearance"
        icon={<Palette size={metrics.icon[20]} color={colors.link} />}
        onPress={() => router.push('/settings/appearance')}
      />
      <MenuRow
        title="Notification preferences"
        icon={<Bell size={metrics.icon[20]} color={colors.link} />}
        onPress={() => router.push('/settings/notifications')}
      />
      <AuthGate>
        <T variant="heading">Your favourite categories</T>
        <T muted>Choose what you love to make your recommendations more personal.</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {categories.data?.map((c) => (
            <Chip
              key={c._id}
              label={c.name}
              selected={!!user?.favouriteCategories.includes(c._id)}
              onPress={() => {
                void toggle(c._id).catch(setError);
              }}
            />
          ))}
        </View>
        <Button
          title="Sync browsing history"
          secondary
          onPress={() => {
            void mergeGuestData()
              .then((warnings) =>
                setMessage(
                  warnings.length
                    ? warnings.map((w) => w.message).join('. ')
                    : 'Browsing history is up to date.',
                ),
              )
              .catch(setError);
          }}
        />
      </AuthGate>
      {error ? <Message error={error} /> : null}
      {message ? <Message text={message} /> : null}
    </Screen>
  );
}
