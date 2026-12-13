const { Schema, model } = require('mongoose');
const schema = new Schema({
  userId: { type: Schema.Types.ObjectId, required: true },
  productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
  viewedAt: { type: Date, required: true }
}, { timestamps: true });
schema.index({ userId: 1, productId: 1 }, { unique: true });
schema.index({ userId: 1, viewedAt: -1 });
module.exports = model('ProductActivity', schema);
