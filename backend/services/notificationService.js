const Notification = require('../models/Notification');
const NotificationPreference = require('../models/NotificationPreference');
const DeviceToken = require('../models/DeviceToken');
const { expo, Expo } = require('../config/expo');
const { z } = require('zod');
const { emit } = require('../sockets');
const visibleNotification = { deletedAt: null };
const categories = ['order_confirmation', 'payment_success', 'payment_failure', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'price_drop', 'back_in_stock', 'promotion', 'abandoned_cart'];
const payload = z.object({
  category: z.enum(categories), title: z.string().min(1).max(100), message: z.string().min(1).max(500),
  relatedEntityId: z.string().max(100).optional(), entityType: z.enum(['order', 'product', 'bag']).optional()
});
async function enqueue(userId, eventId, input, session) {
  const data = payload.parse(input);
  // Unique outbox entry participates in the business transaction.
  return Notification.findOneAndUpdate({ userId, eventId }, { $setOnInsert: data }, { upsert: true, new: true, session });
}
async function processNotifications(client = expo) {
  for (let count = 0; count < 50; count++) {
    const now = new Date();
    const row = await Notification.findOneAndUpdate({
      ...visibleNotification, status: 'queued', nextAttemptAt: { $lte: now },
      $or: [{ lockedUntil: { $exists: false } }, { lockedUntil: { $lt: now } }]
    }, { lockedUntil: new Date(Date.now() + 120000), $inc: { attempts: 1 } }, { new: true });
    if (!row) break;
    try {
      const preference = await NotificationPreference.findOne({ userId: row.userId });
      if (preference?.categories.get(row.category) === false) { row.status = 'suppressed'; await row.save(); continue; }
      // Publish once, even if the push provider times out and retries.
      if (row.attempts === 1) {
        emit(row.userId, 'notification:created', {
          id: String(row._id), category: row.category, title: row.title
        });
      }
      if (!row.deliveries.length) {
        const devices = await DeviceToken.find({ userId: row.userId, isActive: true }).lean();
        row.deliveries = devices.filter(d => Expo.isExpoPushToken(d.token)).map(d => ({ token: d.token, status: 'queued', attempts: 0 }));
      }
      const pending = row.deliveries.filter(d => d.status === 'queued');
      if (!row.deliveries.length) row.status = 'in_app_only';
      for (const chunk of client.chunkPushNotifications(pending.map(d => ({
        to: d.token, title: row.title, body: row.message, sound: 'default', channelId: 'shopping', priority: 'high',
        data: { notificationId: String(row._id), entityId: row.relatedEntityId, entityType: row.entityType }
      })))) {
        const tickets = await client.sendPushNotificationsAsync(chunk);
        for (let i = 0; i < chunk.length; i++) {
          const delivery = row.deliveries.find(d => d.token === chunk[i].to);
          const ticket = tickets[i]; delivery.attempts++;
          if (ticket.status === 'ok') { delivery.status = 'submitted'; delivery.ticketId = ticket.id; }
          else {
            delivery.error = ticket.details?.error || ticket.message;
            if (ticket.details?.error === 'DeviceNotRegistered') {
              delivery.status = 'failed';
              await DeviceToken.updateOne({ token: delivery.token, userId: row.userId }, { isActive: false });
            } else delivery.status = delivery.attempts < 5 ? 'queued' : 'failed';
          }
        }
        // Save per chunk to avoid resending successful chunks after a later failure.
        await row.save();
      }
      if (row.deliveries.length) row.status = row.deliveries.some(d => d.status === 'queued') ? 'queued' : row.deliveries.some(d => d.status === 'submitted') ? 'submitted' : row.deliveries.some(d => d.status === 'accepted') ? 'accepted' : 'failed';
      row.nextAttemptAt = new Date(Date.now() + Math.min(3600000, 30000 * 2 ** row.attempts));
      row.lockedUntil = undefined;
      await row.save();
    } catch (error) {
      row.errorReason = error.message;
      row.status = row.attempts >= 5 ? 'failed' : 'queued';
      row.nextAttemptAt = new Date(Date.now() + 60000 * row.attempts);
      row.lockedUntil = undefined;
      await row.save();
    }
  }
}
async function processReceipts(client = expo) {
  const rows = await Notification.find({ ...visibleNotification, status: 'submitted', updatedAt: { $lt: new Date(Date.now() - 15 * 60000) } }).limit(100);
  for (const row of rows) {
    const pending = row.deliveries.filter(d => d.ticketId && !d.receiptChecked);
    for (const chunk of client.chunkPushNotificationReceiptIds(pending.map(d => d.ticketId))) {
      const receipts = await client.getPushNotificationReceiptsAsync(chunk);
      for (const delivery of pending) {
        const receipt = receipts[delivery.ticketId];
        if (!receipt) {
          if (Date.now() - row.createdAt.getTime() > 86400000) { delivery.status = 'failed'; delivery.error = 'Receipt unavailable after 24 hours'; delivery.receiptChecked = true; }
          continue;
        }
        delivery.receiptChecked = true;
        delivery.status = receipt.status === 'ok' ? 'accepted' : 'failed';
        if (receipt.status === 'error') {
          delivery.error = receipt.details?.error || receipt.message;
          if (receipt.details?.error === 'DeviceNotRegistered') await DeviceToken.updateOne({ token: delivery.token, userId: row.userId }, { isActive: false });
          else if (delivery.attempts < 5) { delivery.status = 'queued'; delivery.receiptChecked = false; delivery.ticketId = undefined; }
        }
      }
    }
    row.status = row.deliveries.some(d => d.status === 'queued') ? 'queued' : row.deliveries.some(d => d.status === 'submitted') ? 'submitted' : row.deliveries.some(d => d.status === 'accepted') ? 'accepted' : 'failed';
    row.nextAttemptAt = new Date(Date.now() + 60000);
    await row.save();
  }
}
module.exports = { visibleNotification, categories, enqueue, processNotifications, processReceipts };
