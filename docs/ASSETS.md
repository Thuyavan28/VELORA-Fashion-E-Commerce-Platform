# VELORA demonstration catalogue

The catalogue contains 108 products with 131 distinct photographs, nine separate category images and six separate bundled editorial images. Stock photography illustrates the featured colour. Product names, brands, pricing and inventory are demonstration data. Alternate colours do not each have dedicated photographs.

- [Shopify Burst](https://www.shopify.com/stock-photos/fashion) provides fashion and product photographs. See [Shopify's usage guidance](https://help.shopify.com/en/manual/online-store/images/burst).
- [Pexels](https://www.pexels.com/license/) provides additional photography including Indian fashion. No model endorsement is implied.
- Exact source URLs appear in [product.json](../backend/product.json), [category.json](../backend/category.json) and [editorial-images.json](editorial-images.json). The editorial assets are bundled under `frontend/assets/editorial`. Product and category photos require access to their image hosts.
- Each selected source was downloaded and reviewed during curation. Additional angles are included only for selected items. Merchant-specific fabric, inventory and colour accuracy still require merchant photographs before a commercial launch.

## Seeding

Run `npm run seed` from `backend` with the intended replica set configured. The seed uses a MongoDB transaction and stable slugs. It inserts missing rows and upgrades the old demonstration descriptions and known category images. It preserves established SKU IDs and stock, keeps nonstandard prices and leaves historical orders and customer records untouched. Repeating the migration on the upgraded catalogue makes no changes. Existing bags with obsolete size or colour labels require the shopper to reselect the option.
