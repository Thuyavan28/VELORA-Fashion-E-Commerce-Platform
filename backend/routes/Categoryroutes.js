const router = require('express').Router();
const Category = require('../models/Category');
const Product = require('../models/Product');
const { id } = require('../middleware/validate');
router.get('/', async (_req, res) => {
  const [categories, counts] = await Promise.all([
    Category.find({ active: true }).lean(),
    Product.aggregate([{ $match: { active: true } }, { $group: { _id: '$category', count: { $sum: 1 } } }])
  ]);
  res.json({ data: categories.map(c => ({ ...c, productCount: counts.find(n => String(n._id) === String(c._id))?.count || 0 })) });
});
router.get('/:id/products', async (req, res) => {
  const category = id.parse(req.params.id);
  // Express 5 query is a getter: delegate using a plain request object.
  await require('./Productroutes').listProducts({ query: { ...req.query, category } }, res);
});
module.exports = router;
