const router = require('express').Router();
const { z } = require('zod');
const UserPreference = require('../models/UserPreference');
const { auth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { transaction } = require('../utils/transaction');
const { assert } = require('../utils/errors');
const { emit } = require('../sockets');
router.use(auth);
router.get('/', async (req, res) => res.json({ data: await UserPreference.findOne({ userId: req.user._id }).lean() || { theme: 'system', version: 0 } }));
router.patch('/theme', validate(z.object({ theme: z.enum(UserPreference.schema.path('theme').enumValues), version: z.number().int().nonnegative() })), async (req, res) => {
  const preference = await transaction(req.user._id, async session => {
    const current = await UserPreference.findOne({ userId: req.user._id }).session(session);
    assert((current?.version || 0) === req.body.version, 409, 'Preference changed on another device. Refresh and try again.');
    return UserPreference.findOneAndUpdate({ userId: req.user._id }, { $set: { theme: req.body.theme }, $inc: { version: 1 } }, { upsert: true, new: true, session });
  });
  emit(req.user._id, 'theme:updated', preference.toObject());
  res.json({ data: preference });
});
module.exports = router;
