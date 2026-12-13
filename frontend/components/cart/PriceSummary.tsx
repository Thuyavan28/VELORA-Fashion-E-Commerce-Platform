import { View } from 'react-native';
import { T, Panel } from '../common/UI';
import { useTheme } from '../../context/ThemeContext';
import { money } from '../../hooks/useCommerce';
import type { Totals } from '../../types';
export function PriceSummary({ totals }: { totals: Totals }) {
  const { colors, spacing } = useTheme();
  return (
    <Panel>
      <T variant="heading">Order summary</T>
      {[
        ['Subtotal', money(totals.subtotal)],
        ['Discount', `−${money(totals.discount)}`],
        ['Delivery', totals.shippingCharge ? money(totals.shippingCharge) : 'Free'],
        ['Additional tax', money(totals.tax)],
      ].map(([label, value]) => (
        <View key={label} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T muted>{label}</T>
          <T>{value}</T>
        </View>
      ))}
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          borderTopWidth: 1,
          borderColor: colors.border,
          paddingTop: spacing.lg,
        }}
      >
        <T variant="price">Total</T>
        <T variant="price">{money(totals.totalAmount)}</T>
      </View>
    </Panel>
  );
}
