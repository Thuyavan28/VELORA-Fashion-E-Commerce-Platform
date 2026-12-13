const { Schema, model } = require('mongoose');
const variant = new Schema({
  sku: { type: String, required: true },
  size: { type: String, required: true },
  color: { type: String, required: true },
  stock: { type: Number, min: 0, required: true }
});
const schema = new Schema({
  slug: { type: String, unique: true, required: true },
  name: { type: String, required: true },
  brand: String,
  description: String,
  category: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
  subcategory: String,
  images: [String],
  price: { type: Number, min: 0, required: true, validate: Number.isInteger },
  originalPrice: { type: Number, min: 0, required: true, validate: Number.isInteger },
  variants: [variant],
  active: { type: Boolean, default: true },
  popularity: { type: Number, default: 0 },
  salesCount: { type: Number, default: 0 },
  rating: { type: Number, min: 0, max: 5 },
  demonstration: { type: Boolean, default: false }
}, { timestamps: true });
schema.index({ category: 1, active: 1, 'variants.stock': 1 });
schema.index({ active: 1, popularity: -1 });
for (const sort of [{ popularity: -1, salesCount: -1 }, { salesCount: -1, popularity: -1 }]) {
  schema.index({ active: 1, ...sort, _id: 1 });
  schema.index({ active: 1, category: 1, ...sort, _id: 1 });
}
schema.index({ active: 1, price: 1 });
schema.index({ name: 'text', brand: 'text', description: 'text' });
module.exports = model('Product', schema);
