const { Schema, model } = require('mongoose');
module.exports = model('UserPreference', new Schema({
  userId: { type: Schema.Types.ObjectId, unique: true, required: true },
  theme: { type: String, enum: [...Object.keys(require('../../themes.json')), 'system'], default: 'system' },
  version: { type: Number, default: 0 }
}, { timestamps: true }));
