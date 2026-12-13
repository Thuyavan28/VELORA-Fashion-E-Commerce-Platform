import { checkoutOptions } from './checkoutOptions';
import {
  CheckoutDismissed,
  PaymentDeclined,
  type CheckoutOptions,
  type CheckoutResult,
} from './checkout.types';
type CheckoutInstance = {
  open(): void;
  on(event: string, handler: (event: { error?: { description?: string } }) => void): void;
};
declare global {
  interface Window {
    Razorpay?: new (
      options: ReturnType<typeof checkoutOptions> & {
        handler: (result: CheckoutResult) => void;
        modal: { confirm_close: false; ondismiss: () => void };
      },
    ) => CheckoutInstance;
  }
}
let scriptPromise: Promise<void> | undefined;
function loadScript() {
  if (window.Razorpay) return Promise.resolve();
  return (scriptPromise ||= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptPromise = undefined;
      script.remove();
      reject(new Error('Payment checkout could not load. Check your connection.'));
    };
    document.body.appendChild(script);
  }));
}
export async function openCheckout(options: CheckoutOptions): Promise<CheckoutResult> {
  const prepared = checkoutOptions(options);
  await loadScript();
  return new Promise((resolve, reject) => {
    if (!window.Razorpay) {
      reject(new Error('Checkout could not load.'));
      return;
    }
    const checkout = new window.Razorpay({
      ...prepared,
      handler: resolve,
      modal: { confirm_close: false, ondismiss: () => reject(new CheckoutDismissed()) },
    });
    checkout.on('payment.failed', () => reject(new PaymentDeclined()));
    checkout.open();
  });
}
