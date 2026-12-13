const { Schema, model } = require('mongoose');
module.exports = model('PaymentEvent', new Schema({
  eventId: { type: String, required: true, unique: true },
  eventType: String, orderId: Schema.Types.ObjectId, paymentId: String,
  status: String, audit: { amount: Number, currency: String, providerStatus: String }
}, { timestamps: true }));
