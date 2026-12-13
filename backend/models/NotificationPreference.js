const { Schema, model } = require('mongoose');
module.exports = model('NotificationPreference', new Schema({
  userId: { type: Schema.Types.ObjectId, required: true, unique: true },
  categories: { type: Map, of: Boolean, default: {} }
}, { timestamps: true }));
