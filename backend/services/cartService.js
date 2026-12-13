const crypto = require('node:crypto');
const Bag = require('../models/Bag');
const Product = require('../models/Product');
const Mutation = require('../models/Mutation');
const { transaction } = require('../utils/transaction');
const { assert } = require('../utils/errors');
const { emit } = require('../sockets');
async function variantFor(productId, variantId, quantity, session) {
  const product = await Product.findOne({ _id: productId, active: true }).session(session || null);
  const variant = product?.variants.id(variantId);
  assert(product && variant, 409, 'Product or selected variant is unavailable');
  assert(variant.stock >= quantity, 409, 'Not enough stock for this quantity');
  return { product, variant };
}
async function mutate(userId, key, payload, work) {
  assert(key && /^[\w-]{8,100}$/.test(key), 400, 'A valid Idempotency-Key is required');
  const fingerprint = crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  const result = await transaction(userId, async session => {
    const previous = await Mutation.findOne({ userId, key }).session(session);
    if (previous) {
      assert(previous.fingerprint === fingerprint, 409, 'Idempotency key belongs to another request');
      return previous.result;
    }
    const result = await work(session);
    await Mutation.create([{ userId, key, fingerprint, result }], { session });
    return result;
  });
  emit(userId, 'bag:updated');
  return result;
}
async function addItem(userId, input, session) {
  const existing = await Bag.findOne({ userId, productId: input.productId, variantId: input.variantId }).session(session);
  const quantity = (existing?.quantity || 0) + input.quantity;
  assert(quantity <= 10, 409, 'Maximum quantity is 10 per variant');
  const { product, variant } = await variantFor(input.productId, input.variantId, quantity, session);
  return Bag.findOneAndUpdate({ userId, productId: product._id, variantId: variant._id }, {
    $set: { quantity, selectedSize: variant.size, selectedColor: variant.color, priceSnapshot: product.price, itemState: input.itemState || 'active' },
    $inc: { version: 1 }
  }, { upsert: true, new: true, session });
}
async function quote(userId, session) {
  const rows = await Bag.find({ userId }).sort({ createdAt: -1 }).populate('productId').session(session || null).lean();
  const issues = [];
  let subtotal = 0; let discount = 0;
  const items = rows.map(row => {
    const product = row.productId;
    const variant = product?.variants.find(v => String(v._id) === String(row.variantId));
    const available = !!product?.active && !!variant && variant.stock >= row.quantity;
    const priceChanged = !!product && product.price !== row.priceSnapshot;
    if (row.itemState === 'active') {
      if (!available) issues.push({ id: row._id, type: 'stock', message: 'Product or quantity unavailable' });
      if (priceChanged) issues.push({ id: row._id, type: 'price', message: 'Price changed', currentPrice: product.price });
      if (available) { subtotal += product.originalPrice * row.quantity; discount += (product.originalPrice - product.price) * row.quantity; }
    }
    return { ...row, available, priceChanged };
  });
  const active = items.filter(i => i.itemState === 'active');
  const shippingCharge = active.some(i => i.available) && subtotal - discount < 199900 ? 9900 : 0;
  const totals = { subtotal, discount, shippingCharge, tax: 0, totalAmount: subtotal - discount + shippingCharge };
  const quoteToken = crypto.createHash('sha256').update(JSON.stringify({ items: active.map(i => [String(i._id), i.version, i.quantity, i.productId?.price, i.available]), totals })).digest('hex');
  return { items, totals, issues, quoteToken };
}
module.exports = { variantFor, mutate, addItem, quote };
