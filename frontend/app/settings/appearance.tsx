import { useState } from 'react';
import { View } from 'react-native';
import { Sun, Moon, Monitor } from 'lucide-react-native';
import { Screen, T, Button, Message } from '../../components/common/UI';
import { useTheme } from '../../context/ThemeContext';
import { useThemeStore } from '../../stores/theme';
import { useAuth } from '../../stores/auth';

const choices = [
  ['light', 'Light mode', Sun],
  ['dark', 'Dark mode', Moon],
  ['system', 'Use device setting', Monitor],
] as const;

export default function Appearance() {
  const { colors, spacing } = useTheme();
  const mode = useThemeStore((s) => s.mode);
  const pending = useThemeStore((s) => s.pending);
  const user = useAuth((s) => s.user);
  const [error, setError] = useState<unknown>();

  return (
    <Screen title="Appearance" back centered>
      <View style={{ width: '100%', maxWidth: 440, alignSelf: 'center', gap: spacing.xl }}>
        <T muted style={{ textAlign: 'center' }}>
          Set the mood for your next discovery.
        </T>
        {choices.map(([value, title, Icon]) => (
          <Button
            key={value}
            title={title}
            secondary={mode !== value}
            icon={<Icon size={20} color={colors.onPrimary} />}
            onPress={() => {
              setError(undefined);
              void useThemeStore.getState().select(value, !!user).catch(setError);
            }}
          />
        ))}
        {pending && (
          <T color={colors.warning} style={{ textAlign: 'center' }}>
            Saved on this device. Server synchronization is pending.
          </T>
        )}
        {error ? <Message error={error} /> : null}
      </View>
    </Screen>
  );
}
