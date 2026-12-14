import { openCheckout } from '../services/checkout.web';
import { CheckoutDismissed, PaymentDeclined } from '../services/checkout.types';

const options = {
  key: 'rzp_test_fixture', order_id: 'order_fixture', amount: 123000, currency: 'INR',
  name: 'VELORA', description: 'Order VL-123',
  prefill: { name: 'Shopper', email: 'shopper@example.invalid' },
  theme: { color: '#329DD2' },
};
const captured = {
  razorpay_order_id: options.order_id,
  razorpay_payment_id: 'payment_fixture',
  razorpay_signature: 'signature_fixture',
};

function checkout(outcome: 'closed' | 'failed' | 'captured') {
  type Options = ConstructorParameters<NonNullable<Window['Razorpay']>>[0];
  class Provider {
    constructor(private config: Options) {}
    fail?: (event: object) => void;
    on(event: string, callback: (event: object) => void) {
      if (event === 'payment.failed') this.fail = callback;
    }
    open() {
      expect(this.config.order_id).toBe(options.order_id);
      const display = this.config.config.display;
      expect(display.preferences.show_default_blocks).toBe(false);
      expect(Object.keys(display.blocks)).toEqual(['methods']);
      expect(display.sequence).toEqual(['block.methods']);
      expect(display.blocks.methods.instruments).toEqual([
        { method: 'upi', flows: ['qr'] },
        { method: 'netbanking' },
        { method: 'card' },
        { method: 'wallet' },
      ]);
      expect(this.config.modal.confirm_close).toBe(false);
      expect(this.config.retry.enabled).toBe(false);
      if (outcome === 'failed') this.fail?.({});
      if (outcome === 'captured') this.config.handler(captured);
      // A later dismissal must never replace an earlier payment result.
      this.config.modal.ondismiss();
    }
  }
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { Razorpay: Provider } });
  return openCheckout(options);
}

afterEach(() => { Reflect.deleteProperty(globalThis, 'window'); });

test('closing checkout requests the VELORA exit dialog', async () => {
  await expect(checkout('closed')).rejects.toBeInstanceOf(CheckoutDismissed);
});
test('a decline followed by dismissal stays a failed attempt', async () => {
  await expect(checkout('failed')).rejects.toBeInstanceOf(PaymentDeclined);
});
test('a payment result goes to server verification even if a dismissal follows', async () => {
  await expect(checkout('captured')).resolves.toEqual(captured);
});

test('the payment adapter still rejects live keys', async () => {
  await expect(openCheckout({ ...options, key: 'rzp_live_fixture' })).rejects.toThrow('unavailable');
});
