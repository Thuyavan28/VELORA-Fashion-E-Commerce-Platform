import { metrics } from '../../theme/metrics';
import { useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { ArrowRight, Bookmark, SlidersHorizontal, Trash2 } from 'lucide-react-native';
import Animated, { FadeOut, LinearTransition, useReducedMotion } from 'react-native-reanimated';
import {
  Screen,
  T,
  Button,
  Message,
  Empty,
  Loading,
  Panel,
  QtyStepper,
  Eyebrow,
} from '../../components/common/UI';
import { PressableScale } from '../../components/common/PressableScale';
import { PriceSummary } from '../../components/cart/PriceSummary';
import { useBag, money, selectionChanged } from '../../hooks/useCommerce';
import { useTheme } from '../../context/ThemeContext';

import { notify, Sheet } from '../../components/common/Feedback';
import { api, errorMessage, mutationHeaders, queryClient } from '../../services/api';
import type { BagItem } from '../../types';

function BagRow({ item }: { item: BagItem }) {
  const { width, fontScale } = useWindowDimensions();
  const wide = width >= 900;
  const showActionIcons = width >= 320 && fontScale <= 1.08;
  const { spacing, colors, radius } = useTheme();
  const reduced = useReducedMotion();
  const [showVariants, setShowVariants] = useState(false);
  const mutation = useMutation({
    mutationFn: async ({
      action,
      quantity,
      variantId,
    }: {
      action: 'remove' | 'save' | 'restore' | 'quantity' | 'variant';
      quantity?: number;
      variantId?: string;
    }) => {
      if (action === 'remove') await api.delete(`/bag/items/${item._id}`, { ...mutationHeaders(), data: { version: item.version } });
      else if (action === 'quantity' || action === 'variant')
        await api.patch(
          `/bag/items/${item._id}`,
          { quantity, variantId, version: item.version },
          mutationHeaders(),
        );
      else await api.post(`/bag/items/${item._id}/${action}`, { version: item.version }, mutationHeaders());
    },
    onSuccess: (_, { action }) =>
      notify(
        {
          save: 'Saved for later',
          restore: 'Moved to bag',
          remove: 'Removed from bag',
          variant: 'Selection updated',
          quantity: 'Quantity updated',
        }[action],
      ),
    onError: (error) => notify(errorMessage(error)),
    onSettled: async () => {
      setShowVariants(false);
      await queryClient.invalidateQueries({ queryKey: ['bag'] });
    },
  });

  // Only this row owns the pending action. Keep other controls and their
  // colours stable while the server returns the updated quote.
  const pending = mutation.isPending ? mutation.variables : undefined;
  const removing = pending?.action === 'remove';
  const update = (change: Parameters<typeof mutation.mutate>[0]) => {
    if (!pending) mutation.mutate(change);
  };
  return (
    <Animated.View
      layout={reduced ? undefined : LinearTransition.springify().damping(20).stiffness(200)}
      exiting={reduced ? undefined : FadeOut.duration(160)}
    >
      <Panel style={{ padding: wide ? metrics.space[20] : metrics.space[12] }}>
        <View style={{ flexDirection: 'row', gap: spacing.lg }}>
          <Image
            source={item.productId?.images?.[0]}
            style={{
              width: wide ? 114 : 78,
              height: wide ? 148 : 108,
              borderRadius: radius.sm,
              backgroundColor: colors.surface,
            }}
            contentFit="cover"
          />
          <View style={{ flex: 1, gap: spacing.xs }}>
            <T variant="product" numberOfLines={2}>
              {item.productId?.name || 'Product unavailable'}
            </T>
            <T muted variant="caption">
              {item.selectedSize} / {item.selectedColor}
            </T>
            <T variant="price" style={{ marginTop: spacing.xs }}>
              {money(item.productId?.price || item.priceSnapshot)}
            </T>
            {!item.available ? (
              <T color={colors.error} variant="caption">
                Stock changed. Adjust or remove this item.
              </T>
            ) : null}
            {selectionChanged(item) && (
              <T color={colors.warning} variant="caption">
                Options changed. Choose size and colour again.
              </T>
            )}
            {item.priceChanged ? (
              <T color={colors.warning} variant="caption">
                Price changed from {money(item.priceSnapshot)}. Review at checkout.
              </T>
            ) : null}
            {item.itemState === 'active' ? (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: spacing.sm,
                  marginTop: spacing.sm,
                }}
              >
                <QtyStepper
                  value={pending?.quantity ?? item.quantity}
                  max={Math.min(
                    10,
                    item.productId?.variants.find((v) => v._id === item.variantId)?.stock ?? 0,
                  )}
                  disabled={pending?.action === 'quantity'}
                  onDecrease={() => update({ action: 'quantity', quantity: item.quantity - 1 })}
                  onIncrease={() => update({ action: 'quantity', quantity: item.quantity + 1 })}
                />
                {width < 390 ? (
                  <PressableScale
                    accessibilityRole="button"
                    accessibilityLabel="Remove from bag"
                    disabled={!!pending}
                    style={{
                      width: 44,
                      height: 44,
                      alignItems: 'center',
                      justifyContent: 'center',
                      opacity: removing ? 0.5 : 1,
                    }}
                    onPress={() => update({ action: 'remove' })}
                  >
                    <Trash2 size={metrics.icon[18]} color={colors.error} />
                  </PressableScale>
                ) : (
                  <Button
                    title="Remove"
                    compact
                    secondary="neutral"
                    disabled={removing}
                    onPress={() => update({ action: 'remove' })}
                    icon={<Trash2 size={metrics.icon[15]} color={colors.onPrimary} />}
                  />
                )}
              </View>
            ) : (
              <T variant="caption" muted>
                Qty {item.quantity} Â· Saved for later
              </T>
            )}
          </View>
        </View>
        {item.itemState === 'saved' && (
          <Button
            title="Remove saved item"
            compact
            secondary="neutral"
            disabled={removing}
            onPress={() => update({ action: 'remove' })}
          />
        )}
        <View style={{ flexDirection: fontScale > 1.18 ? 'column' : 'row', gap: spacing.sm }}>
          {(item.itemState === 'active' ? (['save', 'variant'] as const) : (['restore'] as const)).map(
            (action) => {
              const label =
                action === 'variant' ? 'Size & colour' : action === 'save' ? 'Save for later' : 'Move to bag';
              const Icon =
                action === 'variant' ? SlidersHorizontal : action === 'save' ? Bookmark : ArrowRight;
              const foreground = action === 'restore' || pending?.action === 'save' && action === 'save'
                ? colors.onPrimary : colors.onOrange;
              return (
                <PressableScale
                  key={action}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  disabled={mutation.isPending}
                  onPress={() =>
                    action === 'variant' ? setShowVariants(true) : update({ action })
                  }
                  style={{
                    flexGrow: 1,
                    flexBasis: fontScale > 1.18 ? 'auto' : 0,
                    minHeight: 46,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: pending?.action === action && action !== 'variant'
                      ? colors.buttonDisabled
                      : action === 'restore' ? colors.buttonNeutral : colors.bagAction,
                    borderRadius: radius.md,
                    paddingVertical: metrics.space[8],
                    paddingHorizontal: metrics.space[5],
                    gap: metrics.space[6],
                  }}
                >
                  {showActionIcons && <Icon size={metrics.icon[17]} strokeWidth={2} color={foreground} />}
                  <T
                    variant="button"
                    color={foreground}
                    style={{
                      fontSize: width < 390 ? metrics.font[13] : metrics.font[14], flexShrink: 1, textAlign: 'center',
                      ...(action !== 'restore' && !pending ? {
                        textShadowColor: colors.orangeLabelShadow, textShadowRadius: 2, textShadowOffset: { width: 0, height: 1 },
                      } : {}),
                    }}
                  >
                    {label}
                  </T>
                </PressableScale>
              );
            },
          )}
        </View>

        {mutation.error ? <Message error={mutation.error} /> : null}
        <Sheet open={showVariants} title="Size & colour" close={() => setShowVariants(false)}>
          <T variant="caption" muted>
            Choose an available size and colour
          </T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {item.productId?.variants.map((v) => (
              <Button
                key={v._id}
                title={`${v.size} / ${v.color}`}
                compact
                secondary={v._id !== item.variantId && 'neutral'}
                disabled={v.stock < item.quantity || pending?.variantId === v._id}
                onPress={() => update({ action: 'variant', variantId: v._id })}
              />
            ))}
          </View>
        </Sheet>
      </Panel>
    </Animated.View>
  );
}

export default function Bag() {
  const query = useBag();
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const { spacing, colors } = useTheme();
  const active = query.data?.items.filter((i) => i.itemState === 'active') || [];
  const saved = query.data?.items.filter((i) => i.itemState === 'saved') || [];

  return (
    <Screen title="Your shopping bag">
      {query.isPending ? (
        <Loading />
      ) : query.error ? (
        <Message error={query.error} retry={() => void query.refetch()} />
      ) : (
        <>
          <View style={{ flexDirection: wide ? 'row' : 'column', gap: metrics.space[24] }}>
            <View style={{ flex: wide ? 1 : undefined, gap: metrics.space[18] }}>
              {active.length ? (
                <>
                  <View style={{ gap: spacing.xs }}>
                    <Eyebrow>Your selection</Eyebrow>
                    <T variant="title" style={{ fontSize: metrics.font[26], lineHeight: metrics.leading[32] }}>
                      {active.reduce((n, i) => n + i.quantity, 0)}{' '}
                      {active.reduce((n, i) => n + i.quantity, 0) === 1 ? 'piece' : 'pieces'} in your bag
                    </T>
                  </View>
                  <View style={{ gap: spacing.lg }}>
                    {active.map((item) => <BagRow key={item._id} item={item} />)}
                  </View>
                </>
              ) : (
                <Empty
                  title="Your bag is waiting"
                  description="Start with the pieces you keep coming back to."
                />
              )}

            </View>
            {!!active.length && query.data ? (
              <View style={{ width: wide ? '36%' : '100%', gap: metrics.space[20] }}>
                <PriceSummary totals={query.data.totals} />
                <View style={{ gap: spacing.sm }}>
                  <Button
                    title="Proceed to checkout"
                    disabled={active.some((i) => !i.available || selectionChanged(i))}
                    onPress={() => router.push('/checkout')}
                    icon={<ArrowRight size={metrics.icon[18]} color={colors.onPrimary} />}
                  />
                  <Button
                    secondary="neutral"
                    compact
                    title="Continue exploring the collections"
                    onPress={() => router.push('/(tabs)/categories')}
                  />
                </View>
              </View>
            ) : null}
          </View>

          {!!saved.length ? (
            <View style={{ gap: spacing.lg, paddingTop: spacing.md }}>
              <View style={{ gap: spacing.xs }}>
                <T variant="heading">Saved for later</T>
                <T muted>
                  These pieces are not included in your total. Move them back whenever you are ready.
                </T>
              </View>
              {saved.map((item) => <BagRow key={item._id} item={item} />)}
            </View>
          ) : null}
        </>
      )}
    </Screen>
  );
}
