import { metrics } from '../../theme/metrics';
import { useState } from 'react';
import { View, Pressable } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ShoppingBag, Check } from 'lucide-react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';
import { useAddToBag, money } from '../../hooks/useCommerce';
import { T, Button, Message, Chip, QtyStepper } from '../common/UI';
import { Sheet, notify } from '../common/Feedback';
import type { Product } from '../../types';

export function Price({ product: p, small = false }: { product: Product; small?: boolean }) {
  const { colors } = useTheme();
  const off = p.originalPrice > p.price ? Math.round((1 - p.price / p.originalPrice) * 100) : 0;
  return (
    <View style={{ gap: metrics.space[4] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: metrics.space[7], flexWrap: 'wrap' }}>
        <T variant={small ? 'button' : 'title'}>{money(p.price)}</T>
        {off > 0 && (
          <T variant={small ? 'caption' : 'product'} muted style={{ textDecorationLine: 'line-through' }}>
            {money(p.originalPrice)}
          </T>
        )}
      </View>
      {off > 0 && (
        <T variant="caption" style={{ fontFamily: metrics.family.strong }} color={colors.promotion}>
          {off}% off
        </T>
      )}
    </View>
  );
}
export function Gallery({ product, width }: { product: Product; width: number }) {
  const { colors } = useTheme();
  const [index, set] = useState(0);
  const reduced = useReducedMotion();
  const [zoom, show] = useState(false);
  return (
    <View style={{ width, gap: metrics.space[12] }}>
      <Pressable accessibilityLabel="Enlarge photo" accessibilityRole="button" onPress={() => show(true)}>
        <Image
          source={product.images[index]}
          contentFit="cover"
          contentPosition={{ top: '30%' }}
          transition={reduced ? 0 : 320}
          style={{ width, height: width * 1.22, borderRadius: 10, backgroundColor: colors.surface }}
        />
      </Pressable>
      {product.images.length > 1 && (
        <View style={{ flexDirection: 'row', gap: metrics.space[10], flexWrap: 'wrap' }}>
          {product.images.map((image, i) => (
            <Pressable
              key={image}
              accessibilityLabel={'Show image ' + (i + 1)}
              accessibilityState={{ selected: index === i }}
              accessibilityRole="button"
              onPress={() => set(i)}
              style={{
                padding: metrics.space[3],
                borderColor: index === i ? colors.primary : colors.border,
                borderWidth: 2,
                borderRadius: 8,
              }}
            >
              <Image source={image} style={{ width: 55, height: 68, borderRadius: 4 }} />
            </Pressable>
          ))}
        </View>
      )}
      <Sheet open={zoom} close={() => show(false)} title={product.name}>
        <Image
          source={product.images[index]}
          contentFit="contain"
          style={{ width: '100%', aspectRatio: 0.78 }}
        />
      </Sheet>
    </View>
  );
}
export function Purchase({ product: p, close }: { product: Product; close?: () => void }) {
  const { colors } = useTheme();
  const add = useAddToBag();
  const [color, pick] = useState((p.variants.find((v) => v.stock) || p.variants[0])?.color);
  const [size, select] = useState('');
  const [quantity, setQty] = useState(1);
  const variants = p.variants.filter((v) => v.color === color);
  const selected = variants.length === 1 ? variants[0] : variants.find((v) => v.size === size);
  const max = Math.min(10, selected?.stock || 1);
  const available = p.variants.some((v) => v.stock > 0);
  return (
    <View style={{ gap: metrics.space[16] }}>
      <View style={{ gap: metrics.space[8] }}>
        <T variant="button">Colour</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: metrics.space[8] }}>
          {[...new Set(p.variants.map((v) => v.color))].map((c) => (
            <Chip
              key={c}
              selected={color === c}
              label={c}
              onPress={() => {
                pick(c);
                select('');
                setQty(1);
                add.reset();
              }}
            />
          ))}
        </View>
      </View>
      <View style={{ gap: metrics.space[8] }}>
        <T variant="button">Size</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: metrics.space[8] }}>
          {variants.map((v) => (
            <Chip
              key={v._id}
              selected={v === selected}
              disabled={!v.stock}
              label={v.size}
              onPress={() => {
                select(v.size);
                setQty(1);
                add.reset();
              }}
            />
          ))}
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: metrics.space[12] }}>
        <QtyStepper
          value={quantity}
          max={max}
          disabled={!selected || add.isPending}
          onDecrease={() => setQty(quantity - 1)}
          onIncrease={() => setQty(quantity + 1)}
        />
        <T
          variant="caption"
          style={{ flex: 1 }}
          color={!available || (selected && selected.stock < 4) ? colors.warning : colors.secondary}
        >
          {!available
            ? 'Currently sold out'
            : selected
              ? selected.stock + ' available'
              : 'Choose an available size'}
        </T>
      </View>
      <Button
        title={add.isSuccess ? 'Added to your bag' : 'Add to bag'}
        icon={
          add.isSuccess ? (
            <Check color={colors.onPrimary} size={metrics.icon[19]} />
          ) : (
            <ShoppingBag color={colors.onPrimary} size={metrics.icon[19]} />
          )
        }
        disabled={!selected || selected.stock < quantity}
        loading={add.isPending}
        onPress={() =>
          selected &&
          add.mutate(
            { product: p, variantId: selected._id, quantity },
            {
              onSuccess: () => {
                close?.();
                notify('Added to your bag');
              },
            },
          )
        }
      />
      {add.isSuccess && !close && (
        <Button
          title="View bag"
          secondary
          icon={<Check color={colors.onPrimary} size={metrics.icon[18]} />}
          onPress={() => router.navigate('/bag')}
        />
      )}
      {add.error ? <Message error={add.error} /> : null}
    </View>
  );
}
