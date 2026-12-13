const router = require('express').Router();
const { z } = require('zod');
const Product = require('../models/Product');
const Wishlist = require('../models/Wishlist');
const Order = require('../models/Order');
const User = require('../models/User');
const Payment = require('../models/Payment');
const PaymentEvent = require('../models/PaymentEvent');
const ReturnRequest = require('../models/ReturnRequest');
const { auth, admin } = require('../middleware/auth');
const { validate, id } = require('../middleware/validate');
const { transaction } = require('../utils/transaction');
const { assert } = require('../utils/errors');
const { enqueue } = require('../services/notificationService');
const { updateStatus, transitions } = require('../services/orderService');
const { razorpay } = require('../config/razorpay');
const { emit, catalogueChanged } = require('../sockets');
router.use(auth, admin);
router.patch('/products/:id', validate(z.object({
  price: z.number().int().positive().optional(), originalPrice: z.number().int().positive().optional(),
  active: z.boolean().optional(), variants: z.array(z.object({ variantId: id, stock: z.number().int().nonnegative().max(100000) })).max(50).optional()
})), async (req, res) => {
  const result = await transaction(null, async session => {
    const product = await Product.findById(id.parse(req.params.id)).session(session);
    assert(product, 404, 'Product not found');
    const oldPrice = product.price; const oldStock = product.variants.reduce((n, v) => n + v.stock, 0);
    if (req.body.price !== undefined) product.price = req.body.price;
    if (req.body.originalPrice !== undefined) product.originalPrice = req.body.originalPrice;
    assert(product.originalPrice >= product.price, 400, 'Original price must be at least selling price');
    if (req.body.active !== undefined) product.active = req.body.active;
    for (const v of req.body.variants || []) {
      const variant = product.variants.id(v.variantId); assert(variant, 400, 'Unknown variant'); variant.stock = v.stock;
    }
    await product.save({ session });
    const restocked = oldStock === 0 && product.variants.some(v => v.stock > 0);
    const dropped = product.price < oldPrice;
    if (restocked || dropped) {
      const watchers = await Wishlist.find({ productId: product._id }).session(session).lean();
      for (const watcher of watchers) {
        for (const category of [...(restocked ? ['back_in_stock'] : []), ...(dropped && watcher.priceDropEnabled ? ['price_drop'] : [])]) {
          await enqueue(watcher.userId, `${product._id}:${product.updatedAt.toISOString()}:${category}`, {
            category, title: category === 'price_drop' ? 'A favourite, now for less' : 'Back in your size',
            message: `${product.name} ${category === 'price_drop' ? 'has a new lower price.' : 'is available again.'}`,
            entityType: 'product', relatedEntityId: String(product._id)
          }, session);
        }
      }
    }
    return product;
  });
  catalogueChanged();
  res.json({ data: result });
});
router.patch('/orders/:id/status', validate(z.object({ status: z.enum(Object.keys(transitions)), note: z.string().max(500).default('Fulfillment update') })), async (req, res) => {
  assert(!['cancelled', 'return_requested', 'refunded', 'confirmed', 'pending_payment'].includes(req.body.status), 400, 'Use the dedicated order or refund operation');
  const order = await Order.findById(id.parse(req.params.id)); assert(order, 404, 'Order not found');
  const result = await transaction(order.userId, async session => {
    const current = await Order.findById(order._id).session(session);
    if (req.body.status === 'returned') {
      for (const item of current.items) await Product.updateOne({ _id: item.productId, 'variants._id': item.variantId }, { $inc: { 'variants.$.stock': item.quantity } }, { session });
      current.allocation = 'released'; current.paymentStatus = 'refund_pending';
      await ReturnRequest.updateOne({ orderId: order._id, requestType: 'return' }, { $set: { status: 'approved' }, $push: { history: { status: 'approved', at: new Date(), note: req.body.note } } }, { session });
    }
    return updateStatus(current, req.body.status, session, req.body.note);
  });
  emit(order.userId, 'order:updated'); res.json({ data: result });
});
router.post('/payments/:id/refund', async (req, res) => {
  const payment = await Payment.findById(id.parse(req.params.id)); assert(payment, 404, 'Payment not found');
  const order = await Order.findById(payment.orderId);
  if (payment.status === 'refunded') return res.json({ data: payment });
  assert(order.paymentStatus === 'refund_pending' || order.reconciliationReason, 409, 'Payment is not eligible for refund');
  // Reconcile against the provider first, so retry after a lost response cannot create a second full refund.
  const refunds = await razorpay().payments.fetchMultipleRefund(payment.razorpayPaymentId, { count: 100 });
  let refund = payment.refundId ? await razorpay().refunds.fetch(payment.refundId) : refunds.items?.find(r => r.notes?.internalPaymentId === String(payment._id));
  if (!refund) refund = await razorpay().payments.refund(payment.razorpayPaymentId, { amount: payment.amount, notes: { internalPaymentId: String(payment._id) } });
  // A created refund is not necessarily processed. The administrator can retry reconciliation later.
  const updated = await transaction(order.userId, async session => {
    const record = await Payment.findById(payment._id).session(session);
    if (record.status === 'refunded') return record;
    await PaymentEvent.updateOne({ eventId: `refund:${refund.id}:${refund.status}` }, { $setOnInsert: {
      eventType: 'refund.' + refund.status, orderId: order._id, paymentId: payment.razorpayPaymentId,
      status: 'recorded', audit: { amount: payment.amount, currency: payment.currency, providerStatus: refund.status }
    } }, { upsert: true, session });
    record.refundId = refund.id;
    record.status = refund.status === 'processed' ? 'refunded' : 'refund_pending';
    await record.save({ session });
    if (record.status !== 'refunded') return record;
    const current = await Order.findById(order._id).session(session);
    if (current.razorpayPaymentId === payment.razorpayPaymentId) {
      current.paymentStatus = 'refunded'; current.orderStatus = 'refunded';
      current.statusHistory.push({ status: 'refunded', at: new Date(), note: 'Refund confirmed' });
      await current.save({ session });
      await ReturnRequest.updateMany({ orderId: current._id }, { status: 'completed' }, { session });
    }
    return record;
  });
  emit(order.userId, 'order:updated');
  res.json({ data: updated });
});
router.post('/campaigns', validate(z.object({ eventId: z.string().min(8).max(100), title: z.string().min(1).max(100), message: z.string().min(1).max(500) })), async (req, res) => {
  let queued = 0;
  for await (const user of User.find().select('_id').cursor()) {
    await enqueue(user._id, `campaign:${req.body.eventId}`, { category: 'promotion', title: req.body.title, message: req.body.message }); queued++;
  }
  res.json({ data: { queued } });
});
module.exports = router;
