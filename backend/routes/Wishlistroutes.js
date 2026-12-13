const router = require('express').Router();
const { z } = require('zod');
const Wishlist = require('../models/Wishlist');
const Product = require('../models/Product');
const { auth } = require('../middleware/auth');
const { validate, id } = require('../middleware/validate');
const { assert } = require('../utils/errors');
const { emit } = require('../sockets');
router.use(auth);
router.get('/', async (req, res) => res.json({ data: await Wishlist.find({ userId: req.user._id }).sort({ createdAt: -1 }).populate('productId').lean() }));
router.post('/', validate(z.object({ productId: id, priceDropEnabled: z.boolean().default(true) })), async (req, res) => {
  const product = await Product.findOne({ _id: req.body.productId, active: true });
  assert(product, 404, 'Product not found');
  const item = await Wishlist.findOneAndUpdate({ userId: req.user._id, productId: product._id }, { $set: { priceDropEnabled: req.body.priceDropEnabled }, $setOnInsert: { priceSnapshot: product.price } }, { upsert: true, new: true });
  emit(req.user._id, 'wishlist:updated'); emit(req.user._id, 'recommendations:invalidated');
  res.json({ data: item });
});
router.delete('/:productId', async (req, res) => {
  await Wishlist.deleteOne({ userId: req.user._id, productId: id.parse(req.params.productId) });
  emit(req.user._id, 'wishlist:updated'); emit(req.user._id, 'recommendations:invalidated');
  res.json({ data: { removed: true } });
});
module.exports = router;
