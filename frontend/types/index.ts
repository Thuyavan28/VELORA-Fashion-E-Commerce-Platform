export interface Variant { _id: string; sku: string; size: string; color: string; stock: number }
export interface Product {
  _id: string; name: string; brand: string; description: string; category: string; images: string[];
  price: number; originalPrice: number; variants: Variant[]; active: boolean; rating?: number; demonstration?: boolean;
}
export interface Category { _id: string; name: string; slug: string; image: string; productCount: number }
export interface User { _id: string; fullName: string; email: string; role: string; favouriteCategories: string[] }
export interface BagItem {
  _id: string; productId: Product | null; variantId: string; selectedSize: string; selectedColor: string;
  quantity: number; priceSnapshot: number; itemState: 'active' | 'saved'; version: number; available: boolean; priceChanged: boolean;
}
export interface Totals { subtotal: number; discount: number; shippingCharge: number; tax: number; totalAmount: number }
export interface Quote { items: BagItem[]; totals: Totals; issues: { id: string; type: string; message: string }[]; quoteToken: string }
export interface Address { _id: string; recipientName: string; phone: string; line1: string; line2: string; city: string; state: string; postalCode: string; country: string; isDefault: boolean }
export interface OrderItem { _id: string; productId: string; name: string; image: string; quantity: number; unitPrice: number; originalPrice: number; selectedSize: string; selectedColor: string }
export interface Order extends Totals {
  _id: string; orderNumber: string; invoiceNumber: string; items: OrderItem[]; shippingAddress: Address;
  paymentInstrument?: string; paymentStatus: string; orderStatus: string; createdAt: string; razorpayOrderId: string; razorpayPaymentId?: string; reconciliationReason?: string;
  statusHistory: { status: string; at: string; note?: string }[];
}
export interface Notice { _id: string; category: string; title: string; message: string; createdAt: string; readAt?: string; entityType?: string; relatedEntityId?: string; status: string }
export interface Page<T> { data: T[]; meta: { page: number; pages: number; total: number; limit: number } }
