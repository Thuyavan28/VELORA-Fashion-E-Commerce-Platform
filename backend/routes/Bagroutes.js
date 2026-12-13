const router = require('express').Router();
const { z } = require('zod');
const Bag = require('../models/Bag');
const { auth } = require('../middleware/auth');
const { validate, id } = require('../middleware/validate');
const { assert } = require('../utils/errors');
const { mutate, addItem, quote, variantFor } = require('../services/cartService');
const item = z.object({ productId: id, variantId: id, quantity: z.number().int().min(1).max(10), itemState: z.enum(['active', 'saved']).optional() });
router.use(auth);
router.get('/', async (req, res) => res.json({ data: await quote(req.user._id) }));
router.post('/validate', async (req, res) => res.json({ data: await quote(req.user._id) }));
router.post('/items', validate(item), async (req, res) => {
  res.json({ data: await mutate(req.user._id, req.get('Idempotency-Key'), req.body, async session => (await addItem(req.user._id, req.body, session)).toObject()) });
});
router.post('/merge', validate(z.object({ items: z.array(item).max(50) })), async (req, res) => {
  res.json({ data: await mutate(req.user._id, req.get('Idempotency-Key'), req.body, async session => {
    const warnings = [];
    for (const input of req.body.items) {
      try { await addItem(req.user._id, input, session); }
      catch (e) { if (e.status === 409) warnings.push({ productId: input.productId, message: e.message }); else throw e; }
    }
    return { merged: true, warnings };
  }) });
});
router.patch('/items/:id', validate(z.object({ quantity: z.number().int().min(1).max(10).optional(), version: z.number().int().nonnegative(), variantId: id.optional() })), async (req, res) => {
  res.json({ data: await mutate(req.user._id, req.get('Idempotency-Key'), { id: id.parse(req.params.id), ...req.body }, async session => {
    const row = await Bag.findOne({ _id: req.params.id, userId: req.user._id }).session(session);
    assert(row, 404, 'Bag item not found');
    assert(row.version === req.body.version, 409, 'Bag changed. Refresh and try again.');
    const { product, variant } = await variantFor(row.productId, req.body.variantId || row.variantId, req.body.quantity || row.quantity, session);
    row.variantId = variant._id; row.selectedSize = variant.size; row.selectedColor = variant.color;
    row.quantity = req.body.quantity || row.quantity; row.priceSnapshot = product.price; row.version++;
    await row.save({ session });
    return row.toObject();
  }) });
});
for (const [action, itemState] of [['save', 'saved'], ['restore', 'active']]) {
  router.post(`/items/:id/${action}`, validate(z.object({ version: z.number().int().nonnegative() })), async (req, res) => {
    res.json({ data: await mutate(req.user._id, req.get('Idempotency-Key'), { id: id.parse(req.params.id), action, ...req.body }, async session => {
      const row = await Bag.findOne({ _id: req.params.id, userId: req.user._id }).session(session);
      assert(row, 404, 'Bag item not found');
      assert(row.version === req.body.version, 409, 'Bag changed. Refresh and try again.');
      if (action === 'restore') await variantFor(row.productId, row.variantId, row.quantity, session);
      row.itemState = itemState; row.version++; await row.save({ session });
      return row.toObject();
    }) });
  });
}
router.delete('/items/:id', validate(z.object({ version: z.number().int().nonnegative() })), async (req, res) => {
  res.json({ data: await mutate(req.user._id, req.get('Idempotency-Key'), { delete: id.parse(req.params.id), version: req.body.version }, async session => {
    const result = await Bag.deleteOne({ _id: req.params.id, userId: req.user._id, version: req.body.version }, { session });
    assert(result.deletedCount, 409, 'Bag changed. Review the item before removing it.');
    return { removed: true };
  }) });
});
module.exports = router;
