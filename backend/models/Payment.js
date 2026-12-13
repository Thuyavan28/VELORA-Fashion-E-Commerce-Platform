const { Schema, model } = require('mongoose');
module.exports = model('Payment', new Schema({
  userId: Schema.Types.ObjectId, orderId: { type: Schema.Types.ObjectId, required: true, index: true },
  razorpayOrderId: String,
  razorpayPaymentId: { type: String, required: true, unique: true },
  amount: Number, currency: String, status: String,
  verified: Boolean, refundId: String
}, { timestamps: true }));
