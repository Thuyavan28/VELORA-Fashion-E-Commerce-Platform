const { Schema, model } = require('mongoose');
const schema = new Schema({
  fullName: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['customer', 'admin'], default: 'customer' },
  avatar: String,
  favouriteCategories: [{ type: Schema.Types.ObjectId, ref: 'Category' }],
  mutationVersion: { type: Number, default: 0 },
  sessions: { type: [{ id: String, hash: String, expiresAt: Date }], select: false }
}, { timestamps: true });
module.exports = model('User', schema);
