const cron = require('node-cron');
const Bag = require('../models/Bag');
const Notification = require('../models/Notification');
const Order = require('../models/Order');
const { enqueue, processNotifications, processReceipts } = require('../services/notificationService');
const { expireReservations } = require('../services/paymentService');
async function abandonedCarts(owner) {
  const before = new Date(Date.now() - Number(process.env.ABANDONED_CART_HOURS || 24) * 3600000);
  const carts = await Bag.aggregate([
    { $match: { itemState: 'active', ...(owner ? { userId: owner } : {}) } },
    { $group: { _id: '$userId', lastUpdated: { $max: '$updatedAt' }, count: { $sum: '$quantity' } } },
    { $match: { lastUpdated: { $lte: before } } }
  ]).cursor({batchSize: 100});
  for await (const cart of carts) {
    const eventId = 'cart:' + cart.lastUpdated.toISOString();
    if (await Notification.exists({ userId: cart._id, eventId })) continue;
    if (await Order.exists({ userId: cart._id, paymentStatus: 'paid', createdAt: { $gte: cart.lastUpdated } })) continue;
    await enqueue(cart._id, eventId, {
      category: 'abandoned_cart', title: 'Still thinking it over?', message: 'Your bag is waiting. Check current prices and availability.', entityType: 'bag'
    });
  }
}
async function maintenance() {
  const results = await Promise.allSettled([expireReservations(), abandonedCarts(), processReceipts()]);
  if (results.some(r => r.status === 'rejected')) throw new Error('Maintenance did not finish');
}

// Vercel can run multiple instances at once. Claim the minute in Atlas
// before processing receipts or enqueuing reminders.
async function runScheduled() {
  const leases = Order.db.collection('job_leases');
  const now = new Date();
  try {
    await leases.updateOne({ _id: 'maintenance', until: { $lte: now } },
      { $set: { until: new Date(now.getTime() + 60000) } }, { upsert: true });
  } catch (error) {
    if (error.code === 11000) return false;
    throw error;
  }
  try {
    await maintenance();
  } finally {
    await processNotifications();
  }
  return true;
}
function startJobs() {
  const schedule = (interval, run) => cron.schedule(interval, async () => {
    try { await run(); }
    catch (error) { console.error('Job failed:', error.message); }
  }, { noOverlap: true });
  const dispatch = schedule('*/5 * * * * *', processNotifications);
  const upkeep = schedule('* * * * *', maintenance);
  return { stop() { dispatch.stop(); upkeep.stop(); } };
}
module.exports = { abandonedCarts, startJobs, runScheduled };
