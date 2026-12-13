const { Schema, model } = require('mongoose');
const schema = new Schema({
  userId: { type: Schema.Types.ObjectId, required: true },
  eventId: { type: String, required: true },
  category: String, title: String, message: String,
  relatedEntityId: String, entityType: { type: String, enum: ['order', 'product', 'bag'] },
  status: { type: String, enum: ['queued', 'submitted', 'accepted', 'failed', 'suppressed', 'in_app_only'], default: 'queued' },
  deliveries: [{ token: String, ticketId: String, submittedAt: Date, receiptAt: Date, lastAttemptAt: Date, status: String, error: String, attempts: { type: Number, default: 0 }, receiptChecked: Boolean,
    previousAttempts: [{ _id: false, ticketId: String, submittedAt: Date, receiptAt: Date, lastAttemptAt: Date, error: String }] }],
  attempts: { type: Number, default: 0 }, errorReason: String,
  nextAttemptAt: { type: Date, default: Date.now }, lockedUntil: Date, readAt: Date, deletedAt: Date
}, { timestamps: true });
schema.index({ userId: 1, eventId: 1 }, { unique: true });
schema.index({ userId: 1, createdAt: -1 });
schema.index({ status: 1, nextAttemptAt: 1 });
schema.index({ 'deliveries.status': 1, updatedAt: 1 });
module.exports = model('Notification', schema);
