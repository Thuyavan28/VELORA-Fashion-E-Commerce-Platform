const { legacyUpdate } = require('../scripts/seed');
const products = require('../product.json');
const categories = require('../category.json');
test('distinct merchandise, photos, descriptions, pricing and SKU inventory', () => {
  expect(products).toHaveLength(108);
  for (const field of ['name', 'description', 'slug'])
    expect(new Set(products.map((p) => p[field])).size).toBe(products.length);
  const photos = [
    ...categories.map((c) => c.image),
    ...products.flatMap((p) => p.images),
    ...Object.values(require('../../docs/editorial-images.json')),
  ];
  expect(new Set(photos.map((url) => new URL(url).pathname)).size).toBe(photos.length);
  const variants = products.flatMap((p) => p.variants);
  expect(new Set(variants.map((v) => v.sku)).size).toBe(variants.length);
  expect(variants.every((v) => v.color && v.size && Number.isInteger(v.stock) && v.stock >= 0)).toBe(true);
  expect(
    products.every(
      (p) =>
        p.price > 0 &&
        p.price <= p.originalPrice &&
        p.images.length &&
        p.variants.length &&
        categories.some((c) => c.slug === p.category),
    ),
  ).toBe(true);
});
test('upgrade preserves SKU identity, sold stock and merchant pricing and cannot repeat', () => {
  const next = products[0];
  const old = {
    ...next,
    price: 60000,
    description: 'Demonstration catalogue item. Photography is illustrative',
    variants: next.variants.map((v, i) => ({ ...v, _id: String(i), stock: 0 })),
  };
  const patch = legacyUpdate(old, next);
  expect(patch.price).toBeUndefined();
  expect(patch.variants).toEqual(old.variants);
  expect(legacyUpdate({ ...old, ...patch }, next)).toBeNull();
  expect(legacyUpdate({ ...old, demonstration: false }, next)).toBeNull();
});
