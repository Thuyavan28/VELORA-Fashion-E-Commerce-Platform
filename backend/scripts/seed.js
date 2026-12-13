require('dotenv').config();
const mongoose = require('mongoose');
const { connectDatabase } = require('../config/database');
const Category = require('../models/Category');
const Product = require('../models/Product');
const products = require('../product.json');
const categories = require('../category.json');
const oldImages = {
  women: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=900&auto=format&fit=crop&q=85',
  men: 'https://images.unsplash.com/photo-1516257984-b1b4d707412e?w=900&auto=format&fit=crop&q=85',
  kids: 'https://images.unsplash.com/photo-1519689680058-324335c77eba?w=900&auto=format&fit=crop&q=85',
  footwear: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=900&auto=format&fit=crop&q=85',
  accessories: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=900&auto=format&fit=crop&q=85',
  sportswear: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=900&auto=format&fit=crop&q=85',
  casual: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=900&auto=format&fit=crop&q=85',
  ethnic:
    'https://images.pexels.com/photos/11629757/pexels-photo-11629757.jpeg?auto=compress&cs=tinysrgb&w=900',
  beauty: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=900&auto=format&fit=crop&q=85',
};

// A legacy row is eligible once. Refuse to overwrite merchant rows, custom SKUs,
// repriced inventory, or a newer revision on subsequent deployments.
function legacyUpdate(existing, incoming) {
  if (
    !existing.demonstration ||
    !existing.description?.includes('Demonstration catalogue item. Photography is illustrative')
  )
    return null;
  const bySku = new Map(existing.variants.map((v) => [v.sku, v]));
  if (existing.variants.some((v) => !incoming.variants.some((n) => n.sku === v.sku)))
    throw new Error('Unexpected variant in ' + existing.slug);
  const variants = incoming.variants.map((v) => {
    const old = bySku.get(v.sku);
    return old ? { ...v, _id: old._id, stock: old.stock } : { ...v, _id: new mongoose.Types.ObjectId() };
  });
  const { name, brand, description, images, price, originalPrice } = incoming;
  const index = products.findIndex((p) => p.slug === incoming.slug);
  const legacyPrice = (799 + (index % 14) * 150) * 100;
  const pricing =
    existing.price === legacyPrice && existing.originalPrice === legacyPrice + 40000
      ? { price, originalPrice }
      : {};
  return { name, brand, description, images, variants, ...pricing };
}
async function seed() {
  await Promise.all([Product.init(), Category.init()]);
  const result = await mongoose.connection.transaction(async (session) => {
    const cats = await Category.find().session(session).lean();
    const ids = new Map(cats.map((c) => [c.slug, c._id]));
    const ops = [];
    for (const c of categories) {
      const old = cats.find((v) => v.slug === c.slug);
      if (!old) {
        const _id = new mongoose.Types.ObjectId();
        ids.set(c.slug, _id);
        ops.push({ insertOne: { document: { ...c, _id } } });
      } else if (old.image !== c.image && oldImages[c.slug] === old.image && old.name === c.name) {
        ops.push({
          updateOne: { filter: { _id: old._id, image: old.image }, update: { $set: { image: c.image } } },
        });
      }
    }
    if (ops.length) await Category.bulkWrite(ops, { session });
    const current = await Product.find({ slug: { $in: products.map((p) => p.slug) } })
      .session(session)
      .lean();
    const bySlug = new Map(current.map((p) => [p.slug, p]));
    const changes = [];
    for (const p of products) {
      const old = bySlug.get(p.slug);
      if (!old) changes.push({ insertOne: { document: { ...p, category: ids.get(p.category) } } });
      else {
        const patch = legacyUpdate(old, p);
        if (patch)
          changes.push({
            updateOne: { filter: { _id: old._id, demonstration: true }, update: { $set: patch } },
          });
      }
    }
    if (changes.length) await Product.bulkWrite(changes, { session });
    return { products: changes.length, categories: ops.length };
  });
  console.log('Catalogue changes', result);
  return result;
}
if (require.main === module)
  connectDatabase()
    .then(seed)
    .catch((e) => {
      console.error(e.message);
      process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
module.exports = { seed, legacyUpdate };
