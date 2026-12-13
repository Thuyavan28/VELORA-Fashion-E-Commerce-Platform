const mongoose = require('mongoose');
const Product = require('../models/Product');
const ProductActivity = require('../models/ProductActivity');
const Wishlist = require('../models/Wishlist');
const Order = require('../models/Order');
const User = require('../models/User');
const configured = (process.env.RECOMMENDATION_WEIGHTS || '0.30,0.25,0.20,0.15,0.10').split(',').map(Number);
const weights = configured.length === 5 && configured.every(n => Number.isFinite(n) && n >= 0) ? configured : [0.3, 0.25, 0.2, 0.15, 0.1];
async function recommendations(userId, productId, limit = 20) {
  const started = performance.now();
  const [activity, wishlist, orders, user, related] = await Promise.all([
    userId ? ProductActivity.find({ userId }).sort({ viewedAt: -1 }).limit(50).select('productId').lean() : [],
    userId ? Wishlist.find({ userId }).limit(100).select('productId').lean() : [],
    userId ? Order.find({ userId, paymentStatus: { $in: ['paid', 'refund_pending', 'refunded'] }, createdAt: { $gte: new Date(Date.now() - Number(process.env.RECENT_PURCHASE_DAYS || 90) * 86400000) } }).sort({ createdAt: -1 }).limit(100).select('items.productId items.category').lean() : [],
    userId ? User.findById(userId).select('favouriteCategories').lean() : null,
    productId ? Product.findById(productId).select('category').lean() : null
  ]);
  const ids = [...activity, ...wishlist].map(r => r.productId);
  const inputs = await Product.find({ _id: { $in: ids } }).select('category').lean();
  const categoryById = new Map(inputs.map(p => [String(p._id), p.category]));
  const categoriesFor = rows => [...new Set(rows.map(r => categoryById.get(String(r.productId))?.toString()).filter(Boolean))].map(v => new mongoose.Types.ObjectId(v));
  const browsed = categoriesFor(activity);
  if (related) browsed.push(related.category);
  const wished = categoriesFor(wishlist);
  const purchased = orders.flatMap(o => o.items.map(i => i.productId));
  const purchaseCategories = orders.flatMap(o => o.items.map(i => i.category)).filter(Boolean);
  const interest = (categories, weight) => ({ $cond: [{ $in: ['$category', categories] }, weight, 0] });
  const data = await Product.aggregate([
    { $match: { active: true, 'variants.stock': { $gt: 0 }, _id: { $nin: [...purchased, ...(productId ? [new mongoose.Types.ObjectId(productId)] : [])] } } },
    { $addFields: { recommendationScore: { $add: [
      interest(browsed, weights[0]), interest(wished, weights[1]), interest(user?.favouriteCategories || [], weights[2]),
      interest(purchaseCategories, weights[3]),
      { $multiply: [weights[4], { $divide: [{ $add: ['$popularity', '$salesCount'] }, { $add: [1, '$popularity', '$salesCount'] }] }] }
    ] } } },
    { $sort: { recommendationScore: -1, salesCount: -1, popularity: -1, _id: 1 } },
    { $limit: limit }, { $project: { __v: 0 } }
  ]);
  return { data, meta: { durationMs: Math.round((performance.now() - started) * 100) / 100, personalized: !!(browsed.length || wished.length || purchaseCategories.length || user?.favouriteCategories?.length) } };
}
module.exports = { recommendations, weights };
