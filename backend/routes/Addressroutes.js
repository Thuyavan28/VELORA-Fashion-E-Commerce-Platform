const router = require('express').Router();
const { z } = require('zod');
const Address = require('../models/Address');
const { auth } = require('../middleware/auth');
const { validate, id } = require('../middleware/validate');
const { transaction } = require('../utils/transaction');
const { assert } = require('../utils/errors');
const address = z.object({
  recipientName: z.string().trim().min(2).max(100), phone: z.string().regex(/^\+?[0-9]{10,15}$/),
  line1: z.string().trim().min(5).max(200), line2: z.string().max(200).default(''),
  city: z.string().trim().min(2).max(80), state: z.string().trim().min(2).max(80),
  postalCode: z.string().regex(/^\d{6}$/), country: z.literal('IN').default('IN'), isDefault: z.boolean().default(false)
});
router.use(auth);
router.get('/', async (req, res) => res.json({ data: await Address.find({ userId: req.user._id }).sort({ isDefault: -1 }).lean() }));
router.post('/', validate(address), async (req, res) => {
  const result = await transaction(req.user._id, async session => {
    if (req.body.isDefault) await Address.updateMany({ userId: req.user._id }, { isDefault: false }, { session });
    return (await Address.create([{ ...req.body, userId: req.user._id }], { session }))[0];
  });
  res.status(201).json({ data: result });
});
router.patch('/:id', validate(address), async (req, res) => {
  const result = await transaction(req.user._id, async session => {
    const row = await Address.findOne({ _id: id.parse(req.params.id), userId: req.user._id }).session(session);
    assert(row, 404, 'Address not found');
    if (req.body.isDefault) await Address.updateMany({ userId: req.user._id }, { isDefault: false }, { session });
    Object.assign(row, req.body); return row.save({ session });
  });
  res.json({ data: result });
});
router.delete('/:id', async (req, res) => {
  await Address.deleteOne({ _id: id.parse(req.params.id), userId: req.user._id });
  res.json({ data: { removed: true } });
});
module.exports = router;
