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
    userId ? Order.find({ userId, paymentStatus: { $in: ['paid', 'refund_pending', 'refunded'] }, createdAt: { $gte: new Date(Date.now() - Number(process.env.RECENT_PURCHASE_DAYS || 90) * 86400000) } }).select('items.productId items.category').lean() : [],
    userId ? User.findById(userId).select('favouriteCategories').lean() : null,
    productId ? Product.findById(productId).select('category').lean() : null
  ]);
  const ids = [...activity, ...wishlist].map(r => r.productId);
  const inputs = ids.length ? await Product.find({ _id: { $in: ids } }).select('category').lean() : [];
  const categoryById = new Map(inputs.map(p => [String(p._id), p.category]));
  const categoriesFor = rows => [...new Set(rows.map(r => categoryById.get(String(r.productId))?.toString()).filter(Boolean))].map(v => new mongoose.Types.ObjectId(v));
  const browsed = categoriesFor(activity);
  if (related) browsed.push(related.category);
  const wished = categoriesFor(wishlist);
  const purchased = [...new Set(orders.flatMap(o => o.items.map(i => String(i.productId))))].map(id => new mongoose.Types.ObjectId(id));
  const purchaseCategories = [...new Set(orders.flatMap(o => o.items.map(i => i.category).filter(Boolean).map(String)))].map(id => new mongoose.Types.ObjectId(id));
  const interest = (categories, weight) => ({ $cond: [{ $in: ['$category', categories] }, weight, 0] });
  const personalized = !!(browsed.length || wished.length || purchaseCategories.length || user?.favouriteCategories?.length);
  const available = { active: true, 'variants.stock': { $gt: 0 }, _id: { $nin: [...purchased, ...(productId ? [new mongoose.Types.ObjectId(productId)] : [])] } };
  // Use indexed top lists for each signal before scoring large product documents.
  const popular = { popularity: -1, salesCount: -1, _id: 1 };
  const selling = { salesCount: -1, popularity: -1, _id: 1 };
  const candidates = (sort, categories) => [
    { $match: categories ? { ...available, category: { $in: categories } } : available },
    { $sort: sort }, { $limit: limit * 2 }
  ];
  const lists = [candidates(selling)];
  const signals = [browsed, wished, user?.favouriteCategories || [], purchaseCategories];
  const groups = new Map();
  for (const id of signals.flat()) {
    const mask = signals.map(list => list.some(c => String(c) === String(id)) ? 1 : 0).join('');
    if (!groups.has(mask)) groups.set(mask, new Map());
    groups.get(mask).set(String(id), id);
  }
  for (const group of groups.values()) {
    const categories = [...group.values()];
    lists.push(candidates(popular, categories), candidates(selling, categories));
  }
  const data = await Product.aggregate([
    ...candidates(popular),
    ...lists.map(pipeline => ({ $unionWith: { coll: Product.collection.name, pipeline } })),
    { $group: { _id: '$_id', product: { $first: '$$ROOT' } } },
    { $replaceWith: '$product' },
    { $addFields: { recommendationScore: { $add: [
      interest(browsed, weights[0]), interest(wished, weights[1]), interest(user?.favouriteCategories || [], weights[2]),
      interest(purchaseCategories, weights[3]),
      { $multiply: [weights[4], { $divide: [{ $add: ['$popularity', '$salesCount'] }, { $add: [1, '$popularity', '$salesCount'] }] }] }
    ] } } },
    { $sort: { recommendationScore: -1, salesCount: -1, popularity: -1, _id: 1 } },
    { $limit: limit }, { $project: { __v: 0 } }
  ]);
  return { data, meta: { durationMs: Math.round((performance.now() - started) * 100) / 100, personalized } };
}
module.exports = { recommendations, weights };
