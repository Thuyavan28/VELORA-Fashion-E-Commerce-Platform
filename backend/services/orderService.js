const Order = require('../models/Order');
const Product = require('../models/Product');
const ReturnRequest = require('../models/ReturnRequest');
const { transaction } = require('../utils/transaction');
const { assert } = require('../utils/errors');
const { release } = require('./paymentService');
const { enqueue } = require('./notificationService');
const { emit } = require('../sockets');
const transitions = {
  pending_payment: ['cancelled'], confirmed: ['processing', 'cancelled'], processing: ['shipped', 'cancelled'],
  shipped: ['out_for_delivery'], out_for_delivery: ['delivered'], delivered: ['return_requested'],
  return_requested: ['returned', 'delivered'], returned: ['refunded'], cancelled: ['refunded'], refunded: []
};
async function updateStatus(order, status, session, note) {
  assert(transitions[order.orderStatus]?.includes(status), 409, 'Invalid order status transition');
  order.orderStatus = status; order.statusHistory.push({ status, at: new Date(), note });
  if (['processing', 'shipped', 'out_for_delivery', 'delivered'].includes(status)) await enqueue(order.userId, `status:${order._id}:${status}`, {
    category: status, title: `Order ${status.replaceAll('_', ' ')}`, message: `An update for ${order.orderNumber}.`,
    entityType: 'order', relatedEntityId: String(order._id)
  }, session);
  return order.save({ session });
}
async function requestChange(userId, orderId, requestType, reason) {
  const result = await transaction(userId, async session => {
    const order = await Order.findOne({ _id: orderId, userId }).session(session);
    assert(order, 404, 'Order not found');
    const existing = await ReturnRequest.findOne({ orderId, requestType }).session(session);
    if (existing) return order;
    if (requestType === 'cancel') {
      assert(['pending_payment', 'confirmed', 'processing'].includes(order.orderStatus), 409, 'This order can no longer be cancelled');
      if (order.allocation === 'reserved') await release(order, session);
      else if (order.allocation === 'committed') {
        for (const item of order.items) await Product.updateOne({ _id: item.productId, 'variants._id': item.variantId }, { $inc: { 'variants.$.stock': item.quantity } }, { session });
        order.allocation = 'released';
      }
      if (order.paymentStatus === 'paid') order.paymentStatus = 'refund_pending';
      await updateStatus(order, 'cancelled', session, reason);
    } else {
      const delivered = order.statusHistory.findLast(s => s.status === 'delivered');
      assert(order.orderStatus === 'delivered' && delivered && Date.now() - delivered.at.getTime() <= Number(process.env.RETURN_DAYS || 14) * 86400000, 409, 'Return window is not available');
      await updateStatus(order, 'return_requested', session, reason);
    }
    await ReturnRequest.create([{ userId, orderId, requestType, reason, status: requestType === 'cancel' ? 'approved' : 'requested', history: [{ status: 'requested', at: new Date(), note: reason }] }], { session });
    return order;
  });
  emit(userId, 'order:updated'); return result;
}
module.exports = { transitions, updateStatus, requestChange };
