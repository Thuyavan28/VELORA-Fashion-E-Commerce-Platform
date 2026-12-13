const { Schema, model } = require('mongoose');
module.exports = model('DeviceToken', new Schema({
  userId: { type: Schema.Types.ObjectId, index: true },
  token: { type: String, required: true, unique: true },
  encryptedToken: { type: String, select: false },
  platform: String, deviceIdentifier: String,
  sessionId: String,
  isActive: { type: Boolean, default: true }, lastActiveAt: Date
}, { timestamps: true }));
