const router = require('express').Router();
const { z } = require('zod');
const Order = require('../models/Order');
const { auth } = require('../middleware/auth');
const { validate, id } = require('../middleware/validate');
const { assert } = require('../utils/errors');
const { pagination, meta } = require('../utils/pagination');
const { requestChange, transitions } = require('../services/orderService');
const { mutate, addItem } = require('../services/cartService');
const { invoice } = require('../services/invoiceService');
router.use(auth);
router.get('/', async (req, res) => {
  const f = pagination.extend({
    status: z.enum(Object.keys(transitions)).optional(), paymentMethod: z.enum(['razorpay', 'upi', 'card', 'wallet', 'netbanking']).optional(),
    from: z.iso.date().optional(), to: z.iso.date().optional(), sort: z.enum(['newest', 'oldest']).default('newest'),
    q: z.string().max(100).optional()
  }).parse(req.query);
  const where = { userId: req.user._id };
  if (f.status) where.orderStatus = f.status;
  if (f.paymentMethod) where[f.paymentMethod === 'razorpay' ? 'paymentMethod' : 'paymentInstrument'] = f.paymentMethod;
  if (f.from || f.to) where.createdAt = { ...(f.from && { $gte: new Date(f.from) }), ...(f.to && { $lt: new Date(new Date(f.to).getTime() + 86400000) }) };
  if (f.q) where.orderNumber = { $regex: f.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  const [data, total] = await Promise.all([Order.find(where).sort({ createdAt: f.sort === 'newest' ? -1 : 1, _id: 1 }).skip((f.page - 1) * f.limit).limit(f.limit).lean(), Order.countDocuments(where)]);
  res.json({ data, meta: meta(f.page, f.limit, total) });
});
router.get('/:id', async (req, res) => {
  const order = await Order.findOne({ _id: id.parse(req.params.id), userId: req.user._id }).lean();
  assert(order, 404, 'Order not found'); res.json({ data: order });
});
router.get('/:id/invoice', async (req, res) => {
  const order = await Order.findOne({ _id: id.parse(req.params.id), userId: req.user._id }).lean();
  assert(order, 404, 'Order not found'); assert(['paid', 'refunded', 'refund_pending'].includes(order.paymentStatus), 409, 'Invoice is available after payment');
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${order.invoiceNumber}.pdf"`);
  invoice(order, res);
});
router.post('/:id/reorder', async (req, res) => {
  const order = await Order.findOne({ _id: id.parse(req.params.id), userId: req.user._id }).lean();
  assert(order, 404, 'Order not found');
  res.json({ data: await mutate(req.user._id, req.get('Idempotency-Key'), { reorder: req.params.id }, async session => {
    const unavailable = [];
    const changedPrices = [];
    for (const item of order.items) {
      try {
        const added = await addItem(req.user._id, { productId: item.productId, variantId: item.variantId, quantity: item.quantity }, session);
        if (added.priceSnapshot !== item.unitPrice) changedPrices.push({
          name: item.name, previous: item.unitPrice, current: added.priceSnapshot
        });
      }
      catch (error) { if (error.status === 409) unavailable.push({ name: item.name, reason: error.message }); else throw error; }
    }
    return { unavailable, changedPrices, message: 'Available items added at current prices' };
  }) });
});
for (const [path, type] of [['cancel', 'cancel'], ['return', 'return']]) router.post(`/:id/${path}`, validate(z.object({ reason: z.string().trim().min(5).max(500) })), async (req, res) => {
  res.json({ data: await requestChange(req.user._id, id.parse(req.params.id), type, req.body.reason) });
});
module.exports = router;
