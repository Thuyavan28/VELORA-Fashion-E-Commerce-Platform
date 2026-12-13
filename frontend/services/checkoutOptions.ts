import type { CheckoutOptions } from './checkout.types';

export function checkoutOptions(options: CheckoutOptions) {
  if (!options.key.startsWith('rzp_test_'))
    throw new Error('Payment is unavailable. Please try again later.');

  // Request the provider's order-bound QR without switching to an app
  // intent or a remembered PhonePe shortcut. Keep browser methods available.
  return {
    ...options,
    config: {
      display: {
        blocks: {
          methods: {
            name: 'Choose how to pay',
            instruments: [
              { method: 'upi', flows: ['qr'] },
              { method: 'netbanking' },
              { method: 'card' },
              { method: 'wallet' },
            ],
          },
        },
        sequence: ['block.methods'],
        preferences: { show_default_blocks: false },
      },
    },
    // VELORA handles retry using the existing order reservation.
    retry: { enabled: false as const },
  };
}
