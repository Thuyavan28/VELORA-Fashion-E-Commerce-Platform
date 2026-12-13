const { Schema, model } = require('mongoose');
const schema = new Schema({
  userId: { type: Schema.Types.ObjectId, required: true },
  requestKey: { type: String, required: true },
  orderNumber: { type: String, unique: true, required: true },
  invoiceNumber: { type: String, unique: true, required: true },
  items: [{
    productId: Schema.Types.ObjectId, variantId: Schema.Types.ObjectId, bagId: Schema.Types.ObjectId,
    bagVersion: Number, name: String, brand: String, image: String, category: Schema.Types.ObjectId,
    selectedSize: String, selectedColor: String, quantity: Number, unitPrice: Number, originalPrice: Number
  }],
  shippingAddress: { recipientName: String, phone: String, line1: String, line2: String, city: String, state: String, postalCode: String, country: String },
  subtotal: Number, discount: Number, shippingCharge: Number, tax: Number, totalAmount: Number,
  paymentInstrument: String,
  paymentMethod: { type: String, default: 'razorpay' },
  paymentStatus: { type: String, enum: ['pending', 'paid', 'failed', 'refund_pending', 'refunded'], default: 'pending' },
  orderStatus: { type: String, enum: ['pending_payment', 'confirmed', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'cancelled', 'return_requested', 'returned', 'refunded'], default: 'pending_payment' },
  razorpayOrderId: { type: String, unique: true, sparse: true },
  razorpayPaymentId: String,
  allocation: { type: String, enum: ['reserved', 'committed', 'released'], default: 'reserved' },
  expiresAt: Date,
  reconciliationReason: String,
  statusHistory: [{ status: String, at: Date, note: String }]
}, { timestamps: true });
schema.index({ userId: 1, requestKey: 1 }, { unique: true });
schema.index({ userId: 1, createdAt: -1 });
schema.index({ userId: 1, orderStatus: 1, createdAt: -1 });
schema.index({ userId: 1, paymentStatus: 1, createdAt: -1 });
schema.index({ userId: 1, paymentInstrument: 1, createdAt: -1 });
schema.index({ allocation: 1, expiresAt: 1 });
module.exports = model('Order', schema);
