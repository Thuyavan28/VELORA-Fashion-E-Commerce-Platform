declare module '*.css';
declare module 'react-native-razorpay' {
  const Razorpay: {
    open(options: import('../services/checkout.types').CheckoutOptions): Promise<import('../services/checkout.types').CheckoutResult>;
  };
  export default Razorpay;
}
