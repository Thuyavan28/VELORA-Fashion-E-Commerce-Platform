export class CheckoutDismissed extends Error {
  constructor() {
    super('Checkout closed.');
  }
}
export class PaymentDeclined extends Error {
  constructor() {
    super('Payment unsuccessful. Check your order status before trying again.');
  }
}
export interface CheckoutOptions {
  key: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  prefill: { name: string; email: string; contact?: string };
  theme: { color: string };
}
export interface CheckoutResult {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}
