const router = require('express').Router();
const { z } = require('zod');
const Product = require('../models/Product');
const { id } = require('../middleware/validate');
const { pagination, meta } = require('../utils/pagination');
const { assert } = require('../utils/errors');
const filters = pagination.extend({
  q: z.string().max(100).optional(), category: id.optional(), brand: z.string().max(80).optional(),
  size: z.string().max(20).optional(), color: z.string().max(30).optional(),
  minPrice: z.coerce.number().int().nonnegative().optional(), maxPrice: z.coerce.number().int().nonnegative().optional(),
  minRating: z.coerce.number().min(0).max(5).optional(), available: z.enum(['true', 'false']).optional(),
  sort: z.enum(['popular', 'price_asc', 'price_desc', 'new', 'rating', 'bestselling']).default('popular'),
  ids: z.string().max(1300).optional()
});
async function listProducts(req, res) {
  const f = filters.parse(req.query);
  const where = { active: true };
  if (f.q) where.$text = { $search: f.q };
  if (f.ids) where._id = { $in: f.ids.split(',').slice(0, 50).map(v => id.parse(v)) };
  if (f.category) where.category = f.category;
  if (f.brand) where.brand = f.brand;
  if (f.minPrice !== undefined || f.maxPrice !== undefined) where.price = { ...(f.minPrice !== undefined && { $gte: f.minPrice }), ...(f.maxPrice !== undefined && { $lte: f.maxPrice }) };
  if (f.minRating) where.rating = { $gte: f.minRating };
  if (f.size || f.color || f.available) where.variants = { $elemMatch: {
    ...(f.size && { size: f.size }), ...(f.color && { color: f.color }),
    ...(f.available && { stock: f.available === 'true' ? { $gt: 0 } : 0 })
  } };
  const sorts = { popular: { popularity: -1 }, price_asc: { price: 1 }, price_desc: { price: -1 }, new: { createdAt: -1 }, rating: { rating: -1 }, bestselling: { salesCount: -1 } };
  const [data, total] = await Promise.all([
    Product.find(where).sort({ ...sorts[f.sort], _id: 1 }).skip((f.page - 1) * f.limit).limit(f.limit).lean(),
    Product.countDocuments(where)
  ]);
  res.json({ data, meta: meta(f.page, f.limit, total) });
}
router.get('/', listProducts);
router.get('/search', listProducts);
router.get('/:id', async (req, res) => {
  const product = await Product.findOne({ _id: id.parse(req.params.id), active: true }).lean();
  assert(product, 404, 'Product is no longer available');
  res.json({ data: product });
});
module.exports = router;
module.exports.listProducts = listProducts;
