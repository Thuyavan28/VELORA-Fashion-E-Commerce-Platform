const { Schema, model } = require('mongoose');
const schema = new Schema({
  userId: Schema.Types.ObjectId, orderId: Schema.Types.ObjectId,
  requestType: { type: String, enum: ['cancel', 'return'] }, reason: String,
  status: { type: String, enum: ['requested', 'approved', 'rejected', 'completed'], default: 'requested' },
  history: [{ status: String, at: Date, note: String }]
}, { timestamps: true });
schema.index({ orderId: 1, requestType: 1 }, { unique: true });
module.exports = model('ReturnRequest', schema);
