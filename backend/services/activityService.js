const ProductActivity = require('../models/ProductActivity');
const Product = require('../models/Product');
const Order = require('../models/Order');
const { transaction } = require('../utils/transaction');
const { emit } = require('../sockets');
async function mergeActivity(userId, records) {
  await transaction(userId, async session => {
    const valid = await Product.find({ _id: { $in: records.map(r => r.productId) }, active: true }).select('_id').session(session).lean();
    const allowed = new Set(valid.map(p => String(p._id)));
    const now = Date.now();
    const ops = records.filter(r => allowed.has(r.productId)).map(r => ({
      updateOne: {
        filter: { userId, productId: r.productId },
        update: { $max: { viewedAt: new Date(Math.min(now, new Date(r.viewedAt).getTime())) }, $setOnInsert: { userId, productId: r.productId } },
        upsert: true
      }
    }));
    if (ops.length) await ProductActivity.bulkWrite(ops, { session });
    const excess = await ProductActivity.find({ userId }).sort({ viewedAt: -1, _id: -1 }).skip(50).select('_id').session(session).lean();
    if (excess.length) await ProductActivity.deleteMany({ _id: { $in: excess.map(r => r._id) } }, { session });
  });
  emit(userId, 'activity:updated'); emit(userId, 'recommendations:invalidated');
}
async function recent(userId, excludePurchased = false) {
  let excluded = [];
  if (excludePurchased) excluded = await Order.distinct('items.productId', { userId, paymentStatus: { $in: ['paid', 'refund_pending', 'refunded'] } });
  const records = await ProductActivity.find({ userId, productId: { $nin: excluded } }).sort({ viewedAt: -1, _id: -1 }).limit(50).populate('productId').lean();
  return records.filter(r => r.productId?.active).slice(0, 20).map(r => ({ ...r.productId, viewedAt: r.viewedAt }));
}
module.exports = { mergeActivity, recent };
