const crypto = require('node:crypto');
const Order = require('../models/Order');
const Product = require('../models/Product');
const Bag = require('../models/Bag');
const Address = require('../models/Address');
const Payment = require('../models/Payment');
const Notification = require('../models/Notification');
const PaymentEvent = require('../models/PaymentEvent');
const { razorpay } = require('../config/razorpay');
const { quote } = require('./cartService');
const { transaction } = require('../utils/transaction');
const { assert } = require('../utils/errors');
const { enqueue } = require('./notificationService');
const { emit } = require('../sockets');
function verifySignature(message, signature, secret) {
  if (!secret || !/^[a-f0-9]{64}$/i.test(signature || '')) return false;
  const expected = crypto.createHmac('sha256', secret).update(message).digest();
  return crypto.timingSafeEqual(expected, Buffer.from(signature, 'hex'));
}
async function release(order, session) {
  if (order.allocation !== 'reserved') return;
  for (const item of order.items) await Product.updateOne({ _id: item.productId, 'variants._id': item.variantId }, { $inc: { 'variants.$.stock': item.quantity } }, { session });
  order.allocation = 'released';
}
async function createCheckout(userId, input, requestKey, provider = razorpay()) {
  assert(/^[\w-]{8,100}$/.test(requestKey || ''), 400, 'Idempotency-Key required');
  let created = false;
  const order = await transaction(userId, async session => {
    created = false;
    const existing = await Order.findOne({ userId, requestKey }).session(session);
    if (existing) return existing;
    const current = await quote(userId, session);
    const active = current.items.filter(i => i.itemState === 'active');
    assert(active.length, 400, 'Your bag is empty');
    assert(!current.issues.some(i => i.type === 'stock'), 409, 'Some products are unavailable', current);
    assert(input.quoteToken === current.quoteToken, 409, 'Your bag changed. Review the latest total.', current);
    assert(!current.issues.some(i => i.type === 'price') || input.acceptPriceChanges, 409, 'Confirm the updated prices before paying', current);
    const address = await Address.findOne({ _id: input.addressId, userId }).session(session).lean();
    assert(address, 400, 'Select a valid delivery address');
    for (const row of active) {
      const result = await Product.updateOne({
        _id: row.productId._id, active: true,
        variants: { $elemMatch: { _id: row.variantId, stock: { $gte: row.quantity } } }
      }, { $inc: { 'variants.$.stock': -row.quantity } }, { session });
      assert(result.modifiedCount, 409, 'Stock changed. Please review your bag.');
    }
    const number = `VL-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const [row] = await Order.create([{
      userId, requestKey, orderNumber: number, invoiceNumber: `INV-${number}`,
      items: active.map(i => ({
        productId: i.productId._id, variantId: i.variantId, bagId: i._id, bagVersion: i.version,
        name: i.productId.name, brand: i.productId.brand, category: i.productId.category, image: i.productId.images[0],
        selectedSize: i.selectedSize, selectedColor: i.selectedColor, quantity: i.quantity,
        unitPrice: i.productId.price, originalPrice: i.productId.originalPrice
      })),
      shippingAddress: address, ...current.totals,
      expiresAt: new Date(Date.now() + Number(process.env.RESERVATION_MINUTES || 15) * 60000),
      statusHistory: [{ status: 'pending_payment', at: new Date(), note: 'Stock reserved' }]
    }], { session });
    created = true; return row;
  });
  if (!created) {
    assert(order.razorpayOrderId && order.allocation === 'reserved' && order.expiresAt > new Date(), 409, 'Checkout is processing or expired. Refresh your orders before retrying.');
    return order;
  }
  try {
    const external = await provider.orders.create({ amount: order.totalAmount, currency: 'INR', receipt: order.orderNumber, notes: { internalOrderId: String(order._id) } });
    assert(external.id && external.amount === order.totalAmount && external.currency === 'INR', 502, 'Payment provider returned an unexpected order');
    order.razorpayOrderId = external.id; await order.save();
    return order;
  } catch (error) {
    // An ambiguous provider timeout remains pending until reservation expiry.
    // Never blindly create a second external order for the same idempotency key.
    await Order.updateOne({ _id: order._id }, { reconciliationReason: 'Provider order creation needs reconciliation; reservation will expire' });
    throw error;
  }
}
async function processPayment(entity, eventId, eventType = 'payment.captured') {
  const known = await Order.findOne({ razorpayOrderId: entity.order_id });
  assert(known, 404, 'Payment order not found');
  assert(entity.amount === known.totalAmount && entity.currency === 'INR', 400, 'Payment amount or currency mismatch');
  assert(['captured', 'failed'].includes(entity.status), 409, 'Payment is not yet captured');
  const result = await transaction(known.userId, async session => {
    const duplicate = await PaymentEvent.findOne({ eventId }).session(session);
    const order = await Order.findById(known._id).session(session);
    if (duplicate) return order;
    await PaymentEvent.create([{ eventId, eventType, orderId: order._id, paymentId: entity.id, status: 'processed', audit: { amount: entity.amount, currency: entity.currency, providerStatus: entity.status } }], { session });
    if (entity.status === 'failed') {
      if (order.paymentStatus !== 'pending' || order.allocation !== 'reserved') return order;
      await enqueue(order.userId, `payment-failed:${entity.id}`, { category: 'payment_failure', title: 'Payment unsuccessful', message: `Payment for ${order.orderNumber} was declined. You can try again while the reservation is active.`, entityType: 'order', relatedEntityId: String(order._id) }, session);
      return order; // A failed attempt must never undo a later successful capture.
    }
    const payment = await Payment.findOne({ razorpayPaymentId: entity.id }).session(session);
    if (payment) return order;
    await Payment.create([{ userId: order.userId, orderId: order._id, razorpayOrderId: entity.order_id, razorpayPaymentId: entity.id, amount: entity.amount, currency: entity.currency, status: 'captured', verified: true }], { session });
    if (order.expiresAt < new Date() && order.allocation === 'reserved') await release(order, session);
    if (order.paymentStatus === 'paid' || order.allocation !== 'reserved') {
      order.reconciliationReason = 'Captured payment after reservation release or duplicate capture; administrator must reconcile and refund';
      if (order.paymentStatus !== 'paid') { order.paymentStatus = 'refund_pending'; order.razorpayPaymentId = entity.id; }
      await order.save({ session });
      return order;
    }
    order.paymentStatus = 'paid'; order.orderStatus = 'confirmed'; order.allocation = 'committed'; order.razorpayPaymentId = entity.id;
    order.statusHistory.push({ status: 'confirmed', at: new Date(), note: 'Payment verified' });
    for (const item of order.items) {
      await Product.updateOne({ _id: item.productId }, { $inc: { salesCount: item.quantity } }, { session });
      // Do not erase additions/edits made on another device after checkout began.
      await Bag.deleteOne({ _id: item.bagId, userId: order.userId, version: item.bagVersion }, { session });
    }
    await order.save({ session });
    for (const category of ['payment_success', 'order_confirmation']) await enqueue(order.userId, `${category}:${order._id}`, {
      category, title: category === 'payment_success' ? 'Payment confirmed' : 'Your order is confirmed',
      message: category === 'payment_success'
        ? `We received your payment for ${order.orderNumber}. Your invoice is ready.`
        : `You can track ${order.orderNumber} in My orders.`, entityType: 'order', relatedEntityId: String(order._id)
    }, session);
    return order;
  });
  emit(result.userId, 'order:updated'); emit(result.userId, 'bag:updated'); emit(result.userId, 'recommendations:invalidated');
  return result;
}
// SDK failures are hints only. Only a provider-confirmed failed attempt on
// this shopper's reserved order can create a notification.
async function checkDecline(userId, orderId, provider = razorpay()) {
  const order = await Order.findOne({ _id: orderId, userId }).lean();
  assert(order, 404, 'Order not found');
  if (!order.razorpayOrderId || order.paymentStatus !== 'pending' || order.allocation !== 'reserved') return;
  const { items } = await provider.orders.fetchPayments(order.razorpayOrderId);
  const latest = items.filter(p => p.order_id === order.razorpayOrderId)
    .sort((a, b) => b.created_at - a.created_at)[0];
  if (latest?.status === 'failed' && latest.id) {
    await processPayment(latest, `decline:${latest.id}`, 'payment.failed');
  }
}
async function expireReservations() {
  const rows = await Order.find({ allocation: 'reserved', paymentStatus: 'pending', expiresAt: { $lt: new Date() } }).limit(100).lean();
  for (const row of rows) await transaction(row.userId, async session => {
    const order = await Order.findOne({ _id: row._id, allocation: 'reserved', paymentStatus: 'pending' }).session(session);
    if (!order) return;
    await release(order, session);
    order.orderStatus = 'cancelled'; order.paymentStatus = 'failed';
    order.statusHistory.push({ status: 'cancelled', at: new Date(), note: 'Payment reservation expired' });
    const previousFailure = await Notification.exists({userId:order.userId, category:'payment_failure', relatedEntityId:String(order._id)}).session(session);
    if (!previousFailure) await enqueue(order.userId, `payment-expired:${order._id}`, {
      category:'payment_failure', title:'Payment window closed',
      message:`The reservation for ${order.orderNumber} expired without payment confirmation. Check your order before trying again.`,
      entityType:'order', relatedEntityId:String(order._id)
    }, session);
    await order.save({ session });
  });
}
module.exports = { verifySignature, createCheckout, processPayment, checkDecline, expireReservations, release };
