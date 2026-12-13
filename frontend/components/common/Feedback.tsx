import { type PropsWithChildren, useEffect, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  View,
  Platform,
  KeyboardAvoidingView,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  ZoomIn,
  FadeOutDown,
  ZoomOut,
  useReducedMotion,
} from 'react-native-reanimated';
import { T } from './UI';
import { useTheme } from '../../context/ThemeContext';

export { notify } from './Toast';

export function Sheet({
  open,
  title,
  close,
  children,
  centered = false,
}: PropsWithChildren<{ open: boolean; title: string; close: () => void; centered?: boolean }>) {
  const { colors, radius } = useTheme();
  const safe = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const wide = centered || width >= 768;
  const reduced = useReducedMotion();
  const [visible, setVisible] = useState(open);
  const control = useRef<React.ElementRef<typeof Pressable>>(null);
  // Adjust state during render so reopening a sheet never waits for an effect.
  if (open && !visible) setVisible(true);
  useEffect(() => {
    if (open || !visible) return;
    const timer = setTimeout(() => setVisible(false), reduced ? 0 : 180);
    return () => clearTimeout(timer);
  }, [open, reduced, visible]);
  if (!visible) return null;
  return (
    <Modal
      transparent
      visible
      onRequestClose={close}
      onShow={() => control.current?.focus()}
      animationType="none"
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{
          flex: 1,
          justifyContent: wide ? 'center' : 'flex-end',
          alignItems: 'center',
          paddingTop: centered ? safe.top : 0,
          paddingBottom: centered ? safe.bottom : 0,
        }}
      >
        {open && (
          <Animated.View
            entering={reduced ? undefined : FadeIn.duration(220)}
            exiting={reduced ? undefined : FadeOut.duration(160)}
            style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
          >
            <Pressable onPress={close} accessible={false} style={{ flex: 1 }} />
          </Animated.View>
        )}
        {open && (
          <Animated.View
            accessibilityViewIsModal
            onAccessibilityEscape={close}
            entering={reduced ? undefined : (wide ? ZoomIn : FadeInDown).duration(300)}
            exiting={reduced ? undefined : (wide ? ZoomOut : FadeOutDown).duration(160)}
            style={{
              width: '100%',
              maxWidth: centered ? Math.min(400, width - safe.left - safe.right - 32) : 530,
              maxHeight: '90%',
              backgroundColor: colors.surface,
              borderRadius: wide ? radius.lg : 0,
              borderTopLeftRadius: radius.lg,
              borderTopRightRadius: radius.lg,
              paddingHorizontal: 20,
              paddingBottom: wide ? 20 : Math.max(18, safe.bottom),
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10 }}>
              <T variant="heading" style={{ flex: 1 }}>
                {title}
              </T>
              <Pressable
                ref={control}
                accessibilityRole="button"
                accessibilityLabel="Close dialog"
                onPress={close}
                style={{ width: 44, height: 44, justifyContent: 'center', alignItems: 'center' }}
              >
                <X color={colors.text} />
              </Pressable>
            </View>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: 16, paddingBottom: 8 }}
            >
              {children}
            </ScrollView>
          </Animated.View>
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}
