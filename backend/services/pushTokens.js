const crypto = require('node:crypto');
const DeviceToken = require('../models/DeviceToken');
const Notification = require('../models/Notification');

// Separate the stable lookup fingerprint from the recoverable delivery address.
function key() {
  const secret = process.env.PUSH_TOKEN_SECRET || process.env.JWT_REFRESH_SECRET;
  if (!secret || secret.length < 32) throw new Error('Missing push encryption secret');
  return crypto.createHash('sha256').update('velora-push-v1:' + secret).digest();
}
function protect(token) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const encrypted = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
  return {
    token: crypto.createHash('sha256').update(token).digest('hex'),
    encryptedToken: Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64')
  };
}
function reveal(record) {
  const bytes = Buffer.from(record.encryptedToken, 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key(), bytes.subarray(0, 12));
  decipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString('utf8');
}
async function migrateTokens() {
  for await (const row of DeviceToken.find({ token: /^(Expo|Exponent)PushToken/ }).cursor()) {
    await DeviceToken.updateOne({ _id: row._id, token: row.token }, { $set: protect(row.token) });
  }
  for await (const row of Notification.find({ 'deliveries.token': /^(Expo|Exponent)PushToken/ }).cursor()) {
    for (const delivery of row.deliveries) {
      if (delivery.token?.includes('[')) delivery.token = protect(delivery.token).token;
    }
    await row.save({ timestamps: false });
  }
}
module.exports = { protect, reveal, migrateTokens };
