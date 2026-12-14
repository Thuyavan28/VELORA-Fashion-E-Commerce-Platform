import { metrics } from '../theme/metrics';
import { useState } from 'react';
import { View, Switch, useWindowDimensions } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { router, useLocalSearchParams } from 'expo-router';
import { Check, MapPin, PencilLine, Plus, Trash2 } from 'lucide-react-native';
import {
  Screen,
  AuthGate,
  T,
  Field,
  Button,
  Message,
  Loading,
  Panel,
  Eyebrow,
} from '../components/common/UI';
import { api, queryClient } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../stores/auth';
import type { Address } from '../types';

const schema = z.object({
  recipientName: z.string().min(2, 'Enter the recipient’s name'),
  phone: z.string().regex(/^\+?\d{10,15}$/, 'Enter a valid phone number'),
  line1: z.string().min(5, 'Enter the street address'),
  line2: z.string(),
  city: z.string().min(2, 'Enter the city'),
  state: z.string().min(2, 'Enter the state'),
  postalCode: z.string().regex(/^\d{6}$/, 'Enter a six-digit postal code'),
  country: z.literal('IN'),
  isDefault: z.boolean(),
});
type Values = z.infer<typeof schema>;
const defaults: Values = {
  recipientName: '',
  phone: '',
  line1: '',
  line2: '',
  city: '',
  state: '',
  postalCode: '',
  country: 'IN',
  isDefault: false,
};

const payload = (a: Address): Values => ({
  recipientName: a.recipientName,
  phone: a.phone,
  line1: a.line1,
  line2: a.line2 || '',
  city: a.city,
  state: a.state,
  postalCode: a.postalCode,
  country: 'IN',
  isDefault: a.isDefault,
});

export default function Addresses() {
  const user = useAuth((s) => s.user);
  const { spacing, colors, radius } = useTheme();
  const { width } = useWindowDimensions();
  const { returnTo, add } = useLocalSearchParams<{ returnTo?: string; add?: string }>();
  const stackPairs = width >= 560;
  const query = useQuery<Address[]>({
    queryKey: ['addresses', user?._id],
    enabled: !!user,
    queryFn: async () => (await api.get('/addresses')).data.data,
  });
  const [editing, setEditing] = useState<string>();
  const [formOpen, setFormOpen] = useState(returnTo === 'checkout' && add === 'yes');
  const [confirmDelete, setConfirmDelete] = useState<string>();
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState<unknown>();
  const [message, setMessage] = useState('');
  const {
    control,
    reset,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: defaults });
  const showForm = formOpen || !!editing;

  const closeForm = () => {
    setEditing(undefined);
    setFormOpen(false);
    setConfirmDelete(undefined);
    reset({ ...defaults, isDefault: !query.data?.length });
  };

  const openNew = () => {
    setError(undefined);
    setMessage('');
    setEditing(undefined);
    reset({ ...defaults, isDefault: !query.data?.length });
    setFormOpen(true);
  };

  const openEdit = (address: Address) => {
    setError(undefined);
    setMessage('');
    setConfirmDelete(undefined);
    setEditing(address._id);
    reset(payload(address));
    setFormOpen(true);
  };

  const save = handleSubmit(async (values) => {
    try {
      setError(undefined);
      setMessage('');
      const response = editing
        ? await api.patch(`/addresses/${editing}`, values)
        : await api.post('/addresses', values);
      await queryClient.invalidateQueries({ queryKey: ['addresses'] });
      setEditing(undefined);
      setFormOpen(false);
      reset(defaults);
      if (returnTo === 'checkout') {
        router.dismissTo({ pathname: '/checkout', params: { addressId: response.data.data._id } });
        return;
      }
      setMessage(editing ? 'Address updated.' : 'Address added.');
    } catch (e) {
      setError(e);
    }
  });

  const setDefault = async (address: Address) => {
    setBusyId(address._id);
    setError(undefined);
    try {
      await api.patch(`/addresses/${address._id}`, { ...payload(address), isDefault: true });
      await queryClient.invalidateQueries({ queryKey: ['addresses'] });
      setMessage('Default delivery address updated.');
    } catch (e) {
      setError(e);
    } finally {
      setBusyId('');
    }
  };

  const remove = async (address: Address) => {
    setBusyId(address._id);
    setError(undefined);
    try {
      await api.delete(`/addresses/${address._id}`);
      await queryClient.invalidateQueries({ queryKey: ['addresses'] });
      setConfirmDelete(undefined);
      setMessage('Address removed.');
    } catch (e) {
      setError(e);
    } finally {
      setBusyId('');
    }
  };

  return (
    <Screen title="Your addresses" back>
      <AuthGate>
        {query.isPending ? (
          <Loading />
        ) : query.error ? (
          <Message error={query.error} retry={() => void query.refetch()} />
        ) : showForm ? (
          <>
            <View style={{ gap: spacing.xs }}>
              <Eyebrow>{editing ? 'Update destination' : 'New destination'}</Eyebrow>
              <T variant="title" style={{ fontSize: metrics.font[26], lineHeight: metrics.leading[32] }}>
                {editing ? 'Edit delivery address' : 'Where should it go?'}
              </T>
              <T muted>We use this only to deliver your order and keep checkout quick.</T>
            </View>

            <Panel style={{ gap: spacing.xl }}>
              <View style={{ gap: spacing.xs }}>
                <T variant="heading">Contact</T>
                <T variant="caption" muted>
                  Someone who can receive the delivery.
                </T>
              </View>
              <View style={{ flexDirection: stackPairs ? 'row' : 'column', gap: spacing.lg }}>
                <View style={{ flex: 1 }}>
                  <Controller
                    control={control}
                    name="recipientName"
                    render={({ field }) => (
                      <Field
                        label="Recipient name"
                        value={field.value}
                        onChangeText={field.onChange}
                        onBlur={field.onBlur}
                        error={errors.recipientName?.message}
                        autoComplete="name"
                        textContentType="name"
                      />
                    )}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Controller
                    control={control}
                    name="phone"
                    render={({ field }) => (
                      <Field
                        label="Phone number"
                        value={field.value}
                        onChangeText={field.onChange}
                        onBlur={field.onBlur}
                        error={errors.phone?.message}
                        keyboardType="phone-pad"
                        autoComplete="tel"
                        textContentType="telephoneNumber"
                        placeholder="+91 98765 43210"
                      />
                    )}
                  />
                </View>
              </View>

              <View style={{ height: 1, backgroundColor: colors.border }} />
              <View style={{ gap: spacing.xs }}>
                <T variant="heading">Address</T>
                <T variant="caption" muted>
                  Delivering within India.
                </T>
              </View>
              <Controller
                control={control}
                name="line1"
                render={({ field }) => (
                  <Field
                    label="Street address"
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    error={errors.line1?.message}
                    autoComplete="street-address"
                    textContentType="fullStreetAddress"
                    placeholder="House / building, street"
                  />
                )}
              />
              <Controller
                control={control}
                name="line2"
                render={({ field }) => (
                  <Field
                    label="Apartment, floor or landmark (optional)"
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    error={errors.line2?.message}
                    placeholder="Apartment, floor, landmark"
                  />
                )}
              />
              <View style={{ flexDirection: stackPairs ? 'row' : 'column', gap: spacing.lg }}>
                <View style={{ flex: 1 }}>
                  <Controller
                    control={control}
                    name="city"
                    render={({ field }) => (
                      <Field
                        label="City"
                        value={field.value}
                        onChangeText={field.onChange}
                        onBlur={field.onBlur}
                        error={errors.city?.message}
                        autoComplete="postal-address-locality"
                      />
                    )}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Controller
                    control={control}
                    name="state"
                    render={({ field }) => (
                      <Field
                        label="State"
                        value={field.value}
                        onChangeText={field.onChange}
                        onBlur={field.onBlur}
                        error={errors.state?.message}
                        autoComplete="postal-address-region"
                      />
                    )}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Controller
                    control={control}
                    name="postalCode"
                    render={({ field }) => (
                      <Field
                        label="Postal code"
                        value={field.value}
                        onChangeText={field.onChange}
                        onBlur={field.onBlur}
                        error={errors.postalCode?.message}
                        keyboardType="number-pad"
                        autoComplete="postal-code"
                        maxLength={6}
                      />
                    )}
                  />
                </View>
              </View>

              <Controller
                control={control}
                name="isDefault"
                render={({ field }) => (
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: spacing.md,
                      padding: spacing.md,
                      borderRadius: radius.sm,
                      backgroundColor: colors.surface,
                      borderWidth: 1,
                      borderColor: colors.border,
                    }}
                  >
                    <Switch
                      trackColor={{ false: colors.border, true: colors.primary }}
                      thumbColor={colors.canvas}
                      accessibilityLabel="Use as default address"
                      value={field.value}
                      onValueChange={field.onChange}
                    />
                    <View style={{ flex: 1 }}>
                      <T style={{ fontFamily: metrics.family.body }}>Make this my default address</T>
                      <T variant="caption" muted>
                        Checkout will select it automatically.
                      </T>
                    </View>
                  </View>
                )}
              />

              {error ? <Message error={error} /> : null}
              <View style={{ flexDirection: stackPairs ? 'row' : 'column', gap: spacing.md }}>
                <View style={{ flex: 1 }}>
                  <Button
                    title={editing ? 'Save changes' : 'Save address'}
                    loading={isSubmitting}
                    onPress={() => save()}
                    icon={<Check size={metrics.icon[18]} color={colors.onPrimary} />}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Button title="Cancel" secondary onPress={closeForm} />
                </View>
              </View>
            </Panel>
          </>
        ) : (
          <>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: spacing.lg,
              }}
            >
              <View style={{ flex: 1, gap: spacing.xs }}>
                <Eyebrow>Delivery details</Eyebrow>
                <T variant="title" style={{ fontSize: metrics.font[26], lineHeight: metrics.leading[32] }}>
                  Saved addresses
                </T>
                <T muted>
                  {query.data?.length
                    ? `${query.data.length} ${query.data.length === 1 ? 'destination' : 'destinations'} ready for checkout.`
                    : 'Add a destination to make checkout quicker.'}
                </T>
              </View>
              {query.data?.length ? (
                <Button
                  title="Add new"
                  compact
                  secondary
                  onPress={openNew}
                  icon={<Plus size={metrics.icon[17]} color={colors.onPrimary} />}
                />
              ) : null}
            </View>

            {message ? <Message text={message} /> : null}
            {error ? <Message error={error} /> : null}

            {!query.data?.length ? (
              <Panel style={{ alignItems: 'center', paddingVertical: spacing.section, gap: spacing.lg }}>
                <View
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: radius.pill,
                    backgroundColor: colors.tint,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <MapPin size={metrics.icon[28]} color={colors.link} />
                </View>
                <View style={{ alignItems: 'center', gap: spacing.xs }}>
                  <T variant="heading">A place for your pieces</T>
                  <T muted style={{ textAlign: 'center', maxWidth: 340 }}>
                    Add your delivery address once and reuse it at every checkout.
                  </T>
                </View>
                <Button
                  title="Add your first address"
                  onPress={openNew}
                  icon={<Plus size={metrics.icon[18]} color={colors.onPrimary} />}
                />
              </Panel>
            ) : (
              <View style={{ gap: spacing.lg }}>
                {query.data.map((address) => (
                  <Panel key={address._id}>
                    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}>
                      <View
                        style={{
                          width: 42,
                          height: 42,
                          borderRadius: radius.sm,
                          backgroundColor: colors.surface,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <MapPin size={metrics.icon[20]} color={address.isDefault ? colors.primary : colors.secondary} />
                      </View>
                      <View style={{ flex: 1, gap: spacing.xs }}>
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: spacing.sm,
                          }}
                        >
                          <T variant="heading" style={{ fontSize: metrics.font[19], lineHeight: metrics.leading[25] }}>
                            {address.recipientName}
                          </T>
                          {address.isDefault ? (
                            <View
                              style={{
                                backgroundColor: colors.tint,
                                borderWidth: 1,
                                borderColor: colors.link + '44',
                                borderRadius: radius.pill,
                                paddingHorizontal: spacing.sm,
                                paddingVertical: metrics.space[3],
                              }}
                            >
                              <T
                                variant="caption"
                                color={colors.link}
                                style={{ fontFamily: metrics.family.strong }}
                              >
                                Default
                              </T>
                            </View>
                          ) : null}
                        </View>
                        <T muted>
                          {[address.line1, address.line2, address.city, address.state, address.postalCode]
                            .filter(Boolean)
                            .join(', ')}
                        </T>
                        <T variant="caption" muted>
                          {address.phone} · India
                        </T>
                      </View>
                    </View>

                    {confirmDelete === address._id ? (
                      <View
                        style={{
                          gap: spacing.md,
                          padding: spacing.md,
                          borderRadius: radius.sm,
                          backgroundColor: colors.surface,
                          borderWidth: 1,
                          borderColor: colors.error + '55',
                        }}
                      >
                        <T>Remove this address?</T>
                        <View style={{ flexDirection: 'row', gap: spacing.md }}>
                          <View style={{ flex: 1 }}>
                            <Button
                              title="Remove"
                              loading={busyId === address._id}
                              onPress={() => remove(address)}
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Button title="Keep it" secondary onPress={() => setConfirmDelete(undefined)} />
                          </View>
                        </View>
                      </View>
                    ) : (
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                        <Button
                          title="Edit"
                          compact
                          secondary
                          onPress={() => openEdit(address)}
                          icon={<PencilLine size={metrics.icon[16]} color={colors.onPrimary} />}
                        />
                        {!address.isDefault ? (
                          <Button
                            title="Set as default"
                            compact
                            secondary
                            loading={busyId === address._id}
                            onPress={() => setDefault(address)}
                          />
                        ) : null}
                        <Button
                          title="Remove"
                          compact
                          secondary
                          onPress={() => setConfirmDelete(address._id)}
                          icon={<Trash2 size={metrics.icon[16]} color={colors.onPrimary} />}
                        />
                      </View>
                    )}
                  </Panel>
                ))}
              </View>
            )}

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <Check size={metrics.icon[15]} color={colors.success} />
              <T variant="caption" muted style={{ flex: 1 }}>
                Addresses are private to your account and never shown publicly.
              </T>
            </View>
          </>
        )}
      </AuthGate>
    </Screen>
  );
}
