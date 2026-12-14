# REST API

Base: `/api/v1`. JSON success: `{ "data": ... }`; lists additionally return `meta: { page, limit, total, pages }`. Errors: `{ "error": { "message": "...", "details": ... } }`.

Native clients send `Authorization: Bearer <accessToken>`. Web clients send credentials/cookies and `X-Client-Platform: web`. Cookie mutations require an allowed Origin. Authentication endpoints are rate limited.

Object IDs are 24 hexadecimal characters. Money is integer paise. Requests not matching schemas are rejected. Common statuses: 400 invalid input, 401 session invalid, 403 unauthorized, 404 missing/other-owner resource, 409 stale version or stock/price conflict, 503 provider unconfigured.

## Authentication

| Method/path | Body/result |
| --- | --- |
| POST `/auth/register` | `{ fullName, email, password }`, password 10–72 characters |
| POST `/auth/login` | `{ email, password }` |
| POST `/auth/refresh` | Native `{ refreshToken }`; web cookie. Rotates token |
| POST `/auth/logout` | Revokes current session/devices/sockets |
| GET `/auth/me` | Public user fields |
| PATCH `/auth/me` | `{ favouriteCategories: [categoryId] }` |

## Catalogue

- GET `/products` and `/products/search`: `q`, `category`, `brand`, `size`, `color`, `minPrice`, `maxPrice`, `minRating`, `available=true|false`, `sort=popular|price_asc|price_desc|new|rating|bestselling`, `page`, `limit`, optional comma-separated `ids` (maximum 50).
- GET `/products/:id`
- GET `/categories`: includes current active product counts.
- GET `/categories/:id/products`: same listing filters.

## Activity and preferences

- POST `/activity/view`: `{ productId }`; server viewing timestamp.
- POST `/activity/merge`: `{ records: [{ productId, viewedAt: ISO_datetime }] }`, up to 50. Latest timestamp wins; future timestamps are clamped.
- GET `/activity/recently-viewed`: latest 20.
- GET `/activity/continue-shopping`: excludes paid/refunding/refunded purchased products.
- GET `/preferences`: `{ theme, version }`.
- PATCH `/preferences/theme`: `{ theme: "light"|"dark"|"system", version }`; stale version returns 409.

## Wishlist

- GET `/wishlist`: populated current product plus initial price snapshot.
- POST `/wishlist`: `{ productId, priceDropEnabled?: boolean }`; safely adds or updates preference.
- DELETE `/wishlist/:productId`

## Bag

All bag mutations require `Idempotency-Key`, 8–100 alphanumeric/hyphen/underscore characters. Reuse the same key for a retry of the same body, not for a new action. Keys have 30-day retention.

- GET `/bag`, POST `/bag/validate`: current populated items, totals, issues and quote fingerprint.
- POST `/bag/items`: `{ productId, variantId, quantity, itemState? }`; adds quantity, maximum 10.
- PATCH `/bag/items/:id`: `{ version, quantity?, variantId? }`; validates ownership/current version.
- DELETE `/bag/items/:id` requires a JSON body with `{ version }`. A stale version returns 409.
- POST `/bag/items/:id/save`, `/restore`: `{ version }`.
- POST `/bag/merge`: `{ items: [{ productId, variantId, quantity, itemState? }] }`; returns unavailable-item warnings. Same key prevents repeated merge quantities.

## Addresses

- GET/POST `/addresses`
- PATCH/DELETE `/addresses/:id`
- POST/PATCH body: `{ recipientName, phone, line1, line2?, city, state, postalCode, country: "IN", isDefault }`.
- Setting a default clears earlier defaults in a transaction. Only Indian delivery addresses are supported in this version.

## Checkout and payments

- POST `/payments/create-order`, Idempotency-Key required: `{ addressId, quoteToken, acceptPriceChanges }`. Returns `{ order, keyId }`.
- POST `/payments/verify`: Razorpay `{ razorpay_order_id, razorpay_payment_id, razorpay_signature }`. Fetches the actual provider payment before fulfillment.
- POST `/payments/webhook`: raw JSON, `x-razorpay-signature`, `x-razorpay-event-id`. Subscribed capture/failure events are processed idempotently.
- GET `/payments/:id/status`: **internal order ID**, ownership protected.
- POST `/payments/:id/check-decline` checks the signed-in shopper's reserved order using its internal order ID. Only a provider-confirmed failure creates a decline notification. Repeated checks and webhooks share the same notification ID for that attempt. Returns 204 without changing fulfillment.

The provider filter includes historical orders. Instrument filters require a method reported by the provider. Verified events outside the capture and failure flow are logged without changing fulfillment.

Provider failure/dismissal is not a paid order. Payment verification requires capture, matching amount/currency/order and valid signature. Ambiguous provider creation times out into reconciliation rather than duplicate order creation.

## Orders

- GET `/orders`: `page`, `limit`, `status`, `paymentMethod=upi|card|wallet|netbanking|razorpay`, `from=YYYY-MM-DD`, `to=YYYY-MM-DD`, `sort=newest|oldest`, `q` order-number search.
- GET `/orders/:id`
- GET `/orders/:id/invoice`: PDF attachment, only paid/refunding/refunded own orders.
- POST `/orders/:id/reorder`: Idempotency-Key required; available items added at current prices, unavailable list returned.
- POST `/orders/:id/cancel`, `/return`: `{ reason }`, 5–500 characters.

States: `pending_payment → confirmed → processing → shipped → out_for_delivery → delivered → return_requested → returned → refunded`. Cancellation is allowed before shipment. Expired unpaid reservations are cancelled. Customer return requests are limited to the configured delivered-date window.

## Notifications

- GET `/notifications`: paginated history with unread count.
- PATCH `/notifications/read-all`
- PATCH `/notifications/:id/read`
- DELETE `/notifications/:id` removes a notice from the signed-in shopper’s inbox and pending delivery queue. Returns 204.
- POST `/notifications/devices`: `{ token, platform: "android"|"ios", deviceIdentifier? }`.
- DELETE `/notifications/devices/:id`
- GET `/notifications/preferences`
- PATCH `/notifications/preferences`: `{ categories: { [category]: boolean } }`.

Categories: `order_confirmation`, `payment_success`, `payment_failure`, `processing`, `shipped`, `out_for_delivery`, `delivered`, `price_drop`, `back_in_stock`, `promotion`, `abandoned_cart`.

## Recommendations

- GET `/recommendations`: optional authentication, bounded personalized/cold-start results and timing.
- GET `/recommendations/trending`
- GET `/recommendations/products/:id`: related category relevance plus user inputs.

## Administrator operations

Promote a trusted registered account using a controlled Atlas/mongosh administration session, e.g. `db.users.updateOne({email: "YOUR_ADMIN_EMAIL"}, {$set: {role: "admin"}})`. No public role-escalation endpoint exists.

- PATCH `/admin/products/:id`: `{ price?, originalPrice?, active?, variants?: [{ variantId, stock }] }`. Stock is currently available inventory; reserved quantities are already excluded. Triggers actual wishlist price/restock events.
- PATCH `/admin/orders/:id/status`: `{ status, note? }` for eligible fulfillment transitions and received returns.
- POST `/admin/payments/:id/refund`: Payment document ID. Reconciles existing provider refunds and initiates eligible full Test Mode refunds.
- POST `/admin/campaigns`: `{ eventId, title, message }`; stable eventId prevents duplicate in-app campaign records.

Use authenticated REST tools for administration. No customer-visible admin controls are exposed.

## Socket events

Authenticate with native `auth.token` or web HttpOnly cookie. Server assigns private rooms; clients cannot choose another user's room.

`activity:updated`, `bag:updated`, `wishlist:updated`, `theme:updated`, `order:updated`, `notification:created`, `notification:read`, `notification:deleted`, `recommendations:invalidated`.
