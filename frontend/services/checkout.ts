import Constants from 'expo-constants';
import { checkoutOptions } from './checkoutOptions';
import {
  CheckoutDismissed,
  PaymentDeclined,
  type CheckoutOptions,
  type CheckoutResult,
} from './checkout.types';
export async function openCheckout(options: CheckoutOptions): Promise<CheckoutResult> {
  const prepared = checkoutOptions(options);
  if (Constants.appOwnership === 'expo')
    throw new Error('Open the installed VELORA app or use the website to complete checkout.');
  const Razorpay = (await import('react-native-razorpay')).default;
  try {
    const nativeOptions = { ...prepared, modal: { confirm_close: false } };
    return await Razorpay.open(nativeOptions);
  } catch (error) {
    const code = Number((error as { code?: number })?.code);
    if (code === 2) throw new CheckoutDismissed();
    if (code === 0 || code === 3) throw new PaymentDeclined();
    throw new Error('Payment interrupted. Check your order status before trying again.');
  }
}
