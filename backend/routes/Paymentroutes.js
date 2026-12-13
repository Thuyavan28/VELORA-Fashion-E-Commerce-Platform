const router = require('express').Router();
const { z } = require('zod');
const { auth } = require('../middleware/auth');
const { validate, id } = require('../middleware/validate');
const { assert } = require('../utils/errors');
const { razorpay } = require('../config/razorpay');
const Order = require('../models/Order');
const PaymentEvent = require('../models/PaymentEvent');
async function logEvent(eventId, event, status) {
  const entity = event.payload?.payment?.entity || event.payload?.refund?.entity || {};
  const order = entity.order_id
    ? await Order.findOne({ razorpayOrderId: entity.order_id }).select('_id').lean()
    : entity.payment_id ? await Order.findOne({ razorpayPaymentId: entity.payment_id }).select('_id').lean() : null;
  await PaymentEvent.updateOne({ eventId }, { $setOnInsert: {
    eventType: event.event, status, orderId: order?._id, paymentId: entity.payment_id || entity.id,
    audit: { amount: entity.amount, currency: entity.currency, providerStatus: entity.status }
  } }, { upsert: true });
}
const { createCheckout, processPayment, verifySignature, checkDecline } = require('../services/paymentService');
async function webhook(req, res) {
  assert(verifySignature(req.body, req.get('x-razorpay-signature'), process.env.RAZORPAY_WEBHOOK_SECRET), 400, 'Invalid webhook signature');
  let event;
  try { event = JSON.parse(req.body.toString()); } catch { assert(false, 400, 'Invalid webhook payload'); }
  const eventId = req.get('x-razorpay-event-id');
  assert(eventId && eventId.length <= 200, 400, 'Missing webhook event ID');
  if (['payment.captured', 'payment.failed'].includes(event.event)) {
    try {
      const entity = z.object({
        id: z.string(), method: z.string().max(40).optional(), order_id: z.string(),
        amount: z.number().int().nonnegative(), currency: z.literal('INR'),
        status: z.enum(['captured', 'failed'])
      }).parse(event.payload?.payment?.entity);
      assert(event.event === 'payment.' + entity.status, 400, 'Payment event status mismatch');
      await processPayment(entity, eventId, event.event);
    } catch (error) {
      // A failed attempt must not consume the event ID needed for a valid retry.
      await logEvent('rejected:' + eventId, event, 'rejected');
      throw error;
    }
  } else {
    await logEvent(eventId, event, 'received');
  }
  res.json({ data: { received: true } });
}
router.use(auth);
router.post('/create-order', validate(z.object({ addressId: id, quoteToken: z.string().length(64), acceptPriceChanges: z.boolean().default(false) })), async (req, res) => {
  const order = await createCheckout(req.user._id, req.body, req.get('Idempotency-Key'));
  res.json({ data: { order, keyId: process.env.RAZORPAY_KEY_ID } });
});
router.post('/verify', validate(z.object({ razorpay_order_id: z.string().max(100), razorpay_payment_id: z.string().max(100), razorpay_signature: z.string().length(64) })), async (req, res) => {
  const input = req.body;
  const order = await Order.findOne({ userId: req.user._id, razorpayOrderId: input.razorpay_order_id });
  assert(order, 404, 'Order not found');
  assert(verifySignature(`${input.razorpay_order_id}|${input.razorpay_payment_id}`, input.razorpay_signature, process.env.RAZORPAY_KEY_SECRET), 400, 'Invalid payment signature');
  const entity = await razorpay().payments.fetch(input.razorpay_payment_id);
  assert(entity.order_id === order.razorpayOrderId && entity.id === input.razorpay_payment_id, 400, 'Payment reference mismatch');
  res.json({ data: await processPayment(entity, `verify:${entity.id}`, 'payment.' + entity.status) });
});
router.post('/:id/check-decline', async (req, res) => {
  await checkDecline(req.user._id, id.parse(req.params.id));
  res.sendStatus(204);
});
router.get('/:id/status', async (req, res) => {
  const order = await Order.findOne({ _id: id.parse(req.params.id), userId: req.user._id }).select('paymentStatus orderStatus reconciliationReason').lean();
  assert(order, 404, 'Order not found'); res.json({ data: order });
});
module.exports = router;
module.exports.webhook = webhook;
