const { Schema, model } = require('mongoose');
const schema = new Schema({
  userId: { type: Schema.Types.ObjectId, required: true, index: true },
  recipientName: String, phone: String, line1: String, line2: String,
  city: String, state: String, postalCode: String,
  country: { type: String, default: 'IN' },
  isDefault: { type: Boolean, default: false }
}, { timestamps: true });
module.exports = model('Address', schema);
