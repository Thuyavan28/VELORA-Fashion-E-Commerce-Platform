const { Schema, model } = require('mongoose');
const schema = new Schema({
  userId: { type: Schema.Types.ObjectId, required: true },
  productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
  priceSnapshot: Number,
  priceDropEnabled: { type: Boolean, default: true }
}, { timestamps: true });
schema.index({ userId: 1, productId: 1 }, { unique: true });
module.exports = model('Wishlist', schema);
