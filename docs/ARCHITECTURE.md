# Architecture

```text
Expo Router screens
  ├─ Zustand: auth, theme, guest bag
  ├─ React Query / Axios ─────────── REST /api/v1
  ├─ SecureStore / HttpOnly cookies     │
  ├─ AsyncStorage guest/preferences     ▼
  └─ authenticated Socket.IO ───── Express modular monolith
                                     ├─ Mongoose / Atlas replica set
                                     ├─ Razorpay Test Mode
                                     └─ durable notification outbox → Expo push
```

## Data boundaries

| Collection | Important constraints |
| --- | --- |
| User | Unique normalized email; hidden bcrypt hash and hashed refresh sessions |
| Category | Unique slug; optional parent |
| Product | Unique slug; embedded variants; integer paise; category/availability and popularity indexes |
| ProductActivity | Unique user/product; user/time index; latest 50 retained |
| Bag | Unique user/product/variant; active/saved; quantity/price/version |
| Wishlist | Unique user/product; price snapshot and alert preference |
| Order | Unique order/invoice/request/provider identifiers; immutable item/address snapshots |
| Payment | Unique provider payment ID |
| PaymentEvent | Unique provider or verification event ID |
| Mutation | User/key uniqueness and 30-day TTL for safe cart retries |
| UserPreference | Unique user; theme and optimistic version |
| DeviceToken | Unique token; current owner/session and active state |
| Notification | Unique user/event; processing and history indexes; per-token tickets |
| NotificationPreference | Unique user with category map |
| Address | User-owned address documents |
| ReturnRequest | Unique order/request type; request history |

## Transactions and concurrency

A per-user mutation counter serializes user-local history retention and cart mutations across requests. Product stock uses conditional updates inside checkout transactions; conflicts across users are retried by the MongoDB driver.

External provider calls are outside MongoDB transactions. Pending orders are durable before Razorpay is called. Unknown provider outcomes are explicit reconciliation cases. Stock is deducted during reservation, never again during capture; release restores it once.

Order item snapshots store the bag version at checkout. Successful capture removes only matching bag versions, preserving newer edits made on another device.

## Event delivery

Socket events are emitted after commits into private user rooms. The client invalidates targeted query keys; reconnect invalidates authoritative server queries. Session rooms allow logout to terminate that session's sockets. Access-token expiry disconnects the socket and triggers authenticated reconnection.

Notifications are written as outbox rows in the order transaction. A minute-based scheduler leases queued rows, checks category preferences, sends messages, records tickets and later retrieves receipts. Exponential retries are bounded. Receipt success is push-service acceptance, not proof of physical-device display.

Abandoned-cart event IDs include the user's cart last-update timestamp. Empty and subsequently purchased carts are excluded. Notification uniqueness makes repeated scheduler runs safe.

## Recommendation scoring

One bounded activity query, wishlist query, purchase query, user preference query and batched product-category query prepare relevance inputs. MongoDB aggregation filters active/in-stock candidates and recent purchases, adds weighted category matches and bounded popularity, sorts and limits results.

Defaults: browsing .30, wishlist .25, favourites .20, purchase categories .15, popularity .10. Runtime milliseconds are returned in metadata. No paid inference service or duplicated browsing-history collection is used.

## Security boundaries

Request schemas whitelist data; API prices/roles/owners cannot be set through customer inputs. Admin endpoints require a server-side role. Authentication checks current session state on every protected request. Origin checks cover cookie-authenticated mutations. CORS is an explicit allowlist. Safe errors hide internal traces.

## Deployment topology

One persistent Node.js instance is supported. MongoDB is the source of truth; no Redis is required. Horizontal Socket.IO fan-out is not implemented, so do not scale the API to multiple instances without adding and verifying an appropriate adapter. Use an always-on process for jobs rather than a request-only serverless function.
