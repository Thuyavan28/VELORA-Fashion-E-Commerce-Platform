const { Schema, model } = require('mongoose');
const schema = new Schema({
  userId: Schema.Types.ObjectId, key: String, fingerprint: String,
  result: Schema.Types.Mixed,
  expiresAt: { type: Date, default: () => new Date(Date.now() + 30 * 86400000) }
}, { timestamps: true });
schema.index({ userId: 1, key: 1 }, { unique: true });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
module.exports = model('Mutation', schema);
