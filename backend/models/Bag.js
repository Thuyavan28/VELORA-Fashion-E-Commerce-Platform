const { Schema, model } = require('mongoose');
const schema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
  variantId: { type: Schema.Types.ObjectId, required: true },
  selectedSize: String,
  selectedColor: String,
  quantity: { type: Number, min: 1, max: 10, required: true },
  priceSnapshot: { type: Number, required: true },
  itemState: { type: String, enum: ['active', 'saved'], default: 'active' },
  version: { type: Number, default: 0 }
}, { timestamps: true });
schema.index({ userId: 1, productId: 1, variantId: 1 }, { unique: true });
schema.index({ itemState: 1, updatedAt: 1 });
module.exports = model('Bag', schema);
