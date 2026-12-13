const { Schema, model } = require('mongoose');
module.exports = model('Category', new Schema({
  name: { type: String, required: true },
  slug: { type: String, unique: true, required: true },
  image: String,
  parentCategory: { type: Schema.Types.ObjectId, ref: 'Category' },
  active: { type: Boolean, default: true }
}, { timestamps: true }));
