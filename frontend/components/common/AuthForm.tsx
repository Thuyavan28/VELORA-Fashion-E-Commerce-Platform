import { metrics } from '../../theme/metrics';
import { useState } from 'react';
import {
  View,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';

import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowUpRight, Eye, EyeOff } from 'lucide-react-native';
import { T, Field, Button, Message, IconButton } from './UI';
import { useTheme } from '../../context/ThemeContext';
import { BRAND } from '../../config/brand';
import { useAuth } from '../../stores/auth';

const schema = z.object({
  fullName: z.string().trim().max(100).optional(),
  email: z.string().trim().pipe(z.email('Enter a valid email')),
  password: z.string().min(10, 'Use at least 10 characters').max(72),
});
type Values = z.infer<typeof schema>;

export function AuthForm({ signup = false }: { signup?: boolean }) {
  const { spacing, colors } = useTheme();
  const { width } = useWindowDimensions();
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const wide = width >= 900;
  // Any same-origin path is a valid return target. Reject protocol-relative and
  // backslash forms so the redirect can never leave the app.
  const safeReturn =
    typeof returnTo === 'string' && /^\/(?!\/)/.test(returnTo) && !returnTo.includes('\\')
      ? returnTo
      : '/';
  const user = useAuth((s) => s.user);
  const reduced = useReducedMotion();
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<unknown>();
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError: setFieldError,
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { fullName: '', email: '', password: '' },
  });

  const submit = handleSubmit(async (values) => {
    if (signup && (values.fullName?.trim().length || 0) < 2) {
      setFieldError('fullName', { message: 'Enter your full name' });
      return;
    }
    try {
      setError(undefined);
      await useAuth.getState().signIn(signup ? 'register' : 'login', values);
    } catch (e) {
      setError(e);
    }
  });

  if (user) return <Redirect href={safeReturn as never} />;
  const switchMode = () =>
    router.replace({
      pathname: signup ? '/(auth)/login' : '/(auth)/signup',
      params: { returnTo: safeReturn },
    });

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={{ flex: 1, backgroundColor: colors.background, overflow: 'hidden' }}
    >
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
          <View style={{ flexGrow: 1, flexDirection: wide ? 'row' : 'column' }}>
            <View
              style={{
                width: wide ? '51%' : '100%',
                height: wide ? undefined : width < 380 ? 156 : 205,
                overflow: 'hidden',
                backgroundColor: colors.surface,
              }}
            >
              <Image
                source={require('../../assets/editorial/login.jpg')}
                contentPosition={{ top: '35%' }}
                style={{ position: 'absolute', width: '100%', height: '100%' }}
                contentFit="cover"
              />
              <View style={{ position: 'absolute', left: wide ? 52 : 22, top: wide ? 44 : 20 }}>
                <T variant="wordmark" color={colors.canvas}>
                  {BRAND.name}
                </T>
                <T variant="caption" color={colors.canvas}>
                  {BRAND.tagline}
                </T>
              </View>
            </View>
            <View
              style={{
                flexGrow: 1,
                flexBasis: wide ? 0 : undefined,
                justifyContent: 'center',
                alignItems: 'center',
                paddingHorizontal: wide ? metrics.space[48] : metrics.space[22],
                paddingVertical: wide ? metrics.space[52] : metrics.space[24],
              }}
            >
              <Animated.View
                entering={reduced ? undefined : FadeInDown.duration(440)}
                style={{ width: '100%', maxWidth: 430, gap: wide ? metrics.space[28] : metrics.space[18] }}
              >
                <View style={{ gap: metrics.space[8] }}>
                  <View style={{ width: 36, height: 4, backgroundColor: colors.accent }} />
                  <T variant="display" style={{ fontSize: wide ? metrics.font[46] : metrics.font[32], lineHeight: wide ? metrics.leading[54] : metrics.leading[40] }}>
                    {signup ? 'Create an account' : 'Welcome back'}
                  </T>
                  <T muted>
                    {signup
                      ? 'Keep your favourite looks, orders and bag in one place.'
                      : 'Sign in to pick up where you left off.'}
                  </T>
                </View>
                <View style={{ gap: spacing.lg }}>
                  {signup ? (
                    <Controller
                      control={control}
                      name="fullName"
                      render={({ field }) => (
                        <Field
                          label="Full name"
                          value={field.value}
                          onChangeText={field.onChange}
                          onBlur={field.onBlur}
                          error={errors.fullName?.message}
                          autoComplete="name"
                          textContentType="name"
                          returnKeyType="next"
                        />
                      )}
                    />
                  ) : null}
                  <Controller
                    control={control}
                    name="email"
                    render={({ field }) => (
                      <Field
                        label="Email address"
                        value={field.value}
                        onChangeText={field.onChange}
                        onBlur={field.onBlur}
                        error={errors.email?.message}
                        autoCapitalize="none"
                        autoComplete="email"
                        textContentType="emailAddress"
                        keyboardType="email-address"
                        returnKeyType="next"
                      />
                    )}
                  />
                  <View style={{ gap: spacing.xs }}>
                    <Controller
                      control={control}
                      name="password"
                      render={({ field }) => (
                        <Field
                          label="Password"
                          value={field.value}
                          onChangeText={field.onChange}
                          onBlur={field.onBlur}
                          error={errors.password?.message}
                          secureTextEntry={!visible}
                          autoCapitalize="none"
                          autoComplete={signup ? 'new-password' : 'current-password'}
                          textContentType={signup ? 'newPassword' : 'password'}
                          returnKeyType="done"
                          onSubmitEditing={() => void submit()}
                          right={
                            <IconButton
                              label={visible ? 'Hide password' : 'Show password'}
                              onPress={() => setVisible(!visible)}
                            >
                              {visible ? (
                                <EyeOff color={colors.secondary} size={metrics.icon[20]} />
                              ) : (
                                <Eye color={colors.secondary} size={metrics.icon[20]} />
                              )}
                            </IconButton>
                          }
                        />
                      )}
                    />
                    {signup ? (
                      <T variant="caption" muted>
                        Use 10–72 characters.
                      </T>
                    ) : null}
                  </View>
                  {error ? <Message error={error} /> : null}
                  <View style={{ gap: spacing.md, marginTop: spacing.xs }}>
                    <Button
                      title={signup ? 'Create account' : 'Sign in'}
                      loading={isSubmitting}
                      onPress={() => submit()}
                      icon={<ArrowUpRight size={metrics.icon[18]} color={colors.onPrimary} />}
                    />
                  </View>
                </View>

                <Pressable
                  accessibilityRole="link"
                  onPress={switchMode}
                  style={{
                    minHeight: 44,
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    gap: metrics.space[6],
                  }}
                >
                  <T variant="nav" muted>
                    {signup ? 'Already a member?' : 'New to VELORA?'}
                  </T>
                  <T variant="button" color={colors.link}>
                    {signup ? 'Sign in' : 'Create an account'}
                  </T>
                </Pressable>
              </Animated.View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
