const router = require('express').Router();
const { z } = require('zod');
const Notification = require('../models/Notification');
const NotificationPreference = require('../models/NotificationPreference');
const { protect } = require('../services/pushTokens');
const DeviceToken = require('../models/DeviceToken');
const { Expo } = require('../config/expo');
const { categories, visibleNotification } = require('../services/notificationService');
const { emit } = require('../sockets');
const { auth } = require('../middleware/auth');
const { validate, id } = require('../middleware/validate');
const { pagination, meta } = require('../utils/pagination');
router.use(auth);
router.get('/preferences', async (req, res) => {
  const row = await NotificationPreference.findOne({ userId: req.user._id });
  res.json({ data: Object.fromEntries(categories.map(c => [c, row?.categories.get(c) !== false])) });
});
router.patch('/preferences', validate(z.object({ categories: z.partialRecord(z.enum(categories), z.boolean()) })), async (req, res) => {
  const set = Object.fromEntries(Object.entries(req.body.categories).map(([key, value]) => [`categories.${key}`, value]));
  await NotificationPreference.updateOne({ userId: req.user._id }, { $set: set }, { upsert: true });
  const disabled = Object.keys(req.body.categories).filter(c => !req.body.categories[c]);
  if (disabled.length) await Notification.updateMany(
    { userId: req.user._id, category: { $in: disabled }, status: 'queued' },
    { $set: { status: 'suppressed' } }
  );
  emit(req.user._id, 'notification:preferences');
  res.json({ data: { saved: true } });
});
router.post('/devices', validate(z.object({
  token: z.string().refine(Expo.isExpoPushToken, 'Invalid Expo push token'), platform: z.enum(['ios', 'android']),
  deviceIdentifier: z.string().max(200).optional()
})), async (req, res) => {
  const protectedToken = protect(req.body.token);
  const device = await DeviceToken.findOneAndUpdate({ token: protectedToken.token }, {
    $set: { ...req.body, ...protectedToken, userId: req.user._id, sessionId: req.sessionId, isActive: true, lastActiveAt: new Date() }
  }, { upsert: true, new: true });
  res.json({ data: { _id: device._id } });
});
router.delete('/devices/:id', async (req, res) => {
  await DeviceToken.updateOne({ _id: id.parse(req.params.id), userId: req.user._id }, { isActive: false });
  res.json({ data: { removed: true } });
});
router.patch('/read-all', async (req, res) => {
  await Notification.updateMany({ userId: req.user._id, readAt: null }, { readAt: new Date() });
  emit(req.user._id, 'notification:read');
  res.json({ data: { read: true } });
});
router.get('/', async (req, res) => {
  const { page, limit } = pagination.parse(req.query);
  const preferences = await NotificationPreference.findOne({ userId: req.user._id });
  const muted = categories.filter(category => preferences?.categories.get(category) === false);
  const where = { ...visibleNotification, userId: req.user._id, status: { $ne: 'suppressed' },
    $or: [{ status: { $ne: 'queued' } }, { category: { $nin: muted } }] };
  const [data, total, unread] = await Promise.all([
    Notification.find(where).select('category title message relatedEntityId entityType status createdAt readAt').sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Notification.countDocuments(where), Notification.countDocuments({ ...where, readAt: null })
  ]);
  res.json({ data, meta: { ...meta(page, limit, total), unread } });
});
router.delete('/:id', async (req, res) => {
  const result = await Notification.updateOne(
    { _id: id.parse(req.params.id), userId: req.user._id, deletedAt: null },
    { $set: { deletedAt: new Date() } }
  );
  if (result.modifiedCount) emit(req.user._id, 'notification:deleted');
  res.status(204).end();
});
router.patch('/:id/read', async (req, res) => {
  const row = await Notification.findOneAndUpdate({
    ...visibleNotification, _id: id.parse(req.params.id), userId: req.user._id, status: { $ne: 'suppressed' }
  }, { readAt: new Date() }, { new: true }).select('entityType relatedEntityId').lean();
  if (!row) return res.status(404).json({ error: { message: 'Notification unavailable' } });
  emit(req.user._id, 'notification:read');
  res.json({ data: { read: true, entityType: row.entityType, entityId: row.relatedEntityId } });
});
module.exports = router;
