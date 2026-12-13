const cron = require('node-cron');
const Bag = require('../models/Bag');
const Order = require('../models/Order');
const { enqueue, processNotifications, processReceipts } = require('../services/notificationService');
const { expireReservations } = require('../services/paymentService');
async function abandonedCarts() {
  const before = new Date(Date.now() - Number(process.env.ABANDONED_CART_HOURS || 24) * 3600000);
  const carts = await Bag.aggregate([
    { $match: { itemState: 'active' } },
    { $group: { _id: '$userId', lastUpdated: { $max: '$updatedAt' }, count: { $sum: '$quantity' } } },
    { $match: { lastUpdated: { $lte: before } } }, { $limit: 500 }
  ]);
  for (const cart of carts) {
    if (await Order.exists({ userId: cart._id, paymentStatus: 'paid', createdAt: { $gte: cart.lastUpdated } })) continue;
    await enqueue(cart._id, `cart:${cart.lastUpdated.toISOString()}`, {
      category: 'abandoned_cart', title: 'Still thinking it over?', message: 'Your bag is waiting. Check current prices and availability.', entityType: 'bag'
    });
  }
}
function startJobs() {
  const schedule = (interval, run) => cron.schedule(interval, async () => {
    try { await run(); }
    catch (error) { console.error('Job failed:', error.message); }
  }, { noOverlap: true });
  const dispatch = schedule('*/5 * * * * *', processNotifications);
  const maintenance = schedule('* * * * *', async () => {
    await expireReservations();
    await abandonedCarts();
    await processReceipts();
  });
  return { stop() { dispatch.stop(); maintenance.stop(); } };
}
module.exports = { abandonedCarts, startJobs };
