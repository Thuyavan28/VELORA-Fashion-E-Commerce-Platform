const router = require('express').Router();
const { z } = require('zod');
const { auth } = require('../middleware/auth');
const { validate, id } = require('../middleware/validate');
const { mergeActivity, recent } = require('../services/activityService');
router.use(auth);
router.post('/view', validate(z.object({ productId: id })), async (req, res) => {
  await mergeActivity(req.user._id, [{ ...req.body, viewedAt: new Date().toISOString() }]);
  res.json({ data: { recorded: true } });
});
router.post('/merge', validate(z.object({ records: z.array(z.object({ productId: id, viewedAt: z.iso.datetime() })).max(50) })), async (req, res) => {
  await mergeActivity(req.user._id, req.body.records);
  res.json({ data: await recent(req.user._id) });
});
router.get('/recently-viewed', async (req, res) => res.json({ data: await recent(req.user._id) }));
router.get('/continue-shopping', async (req, res) => res.json({ data: await recent(req.user._id, true) }));
module.exports = router;
