import { useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Monitor, Moon, Sun } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { useThemeStore } from '../../stores/theme';
import { useAuth } from '../../stores/auth';
import { metrics } from '../../theme/metrics';
import { Button, Message, T } from '../common/UI';

const choices = [
  ['light', 'Light mode', Sun],
  ['dark', 'Dark mode', Moon],
  ['system', 'Use device setting', Monitor],
] as const;

export function AppearancePrompt() {
  const show = useThemeStore(s => s.needsChoice);
  const owner = useAuth(s => s.user?._id);
  const { colors, radius, spacing } = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  if (!show || owner) return null;
  return (
    <Modal transparent visible onRequestClose={() => {}} animationType="none">
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.overlay }}>
        <ScrollView contentContainerStyle={{
          flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.lg,
        }}>
          <View accessibilityViewIsModal style={{
            width: '100%', maxWidth: 400, padding: spacing.xl, backgroundColor: colors.surface,
            borderRadius: radius.lg, gap: spacing.md,
          }}>
            <T variant="heading">Choose your appearance</T>
            <T muted>Use your device’s theme or pick a mode. You can change it later in Profile.</T>
            {choices.map(([mode, label, Icon]) => (
              <Button
                key={mode}
                title={label}
                secondary={mode !== 'system'}
                icon={<Icon size={metrics.icon[20]} color={colors.onPrimary} />}
                disabled={busy}
                onPress={async () => {
                  setBusy(true);
                  try { await useThemeStore.getState().select(mode); }
                  catch (e) { setError(e); }
                  finally { setBusy(false); }
                }}
              />
            ))}
            {error ? <Message error={error} /> : null}
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
