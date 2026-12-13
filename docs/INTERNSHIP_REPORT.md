# VELORA — Internship Project Report

**Project:** VELORA fashion-commerce storefront and API<br>
**Report date:** 12 December 2026; verification updated 13 December 2026<br>
**Build:** Monorepo under `fashion-commerce/`<br>
**Verification status:** Locally verified for application logic, web experience, the supplied Atlas database and Razorpay Test Mode order creation; completed live payments, native-device delivery and deployment verification remain externally blocked.

---

## 1. Executive summary

VELORA is a full-stack fashion-commerce application built from scratch for this internship project. It combines a React Native/Expo storefront written in TypeScript with a JavaScript Express/MongoDB API. The product experience includes the five requested tabs — Home, Categories, Wishlist, Bag and Profile — plus authentication, product discovery, filtering and sorting, product details, addresses, checkout, payment status, orders, invoices, returns, notifications, appearance settings, notification preferences and recently viewed items.

All six internship tasks were implemented:

1. Product activity tracking and Continue Shopping.
2. Theme personalization with local and server preference handling.
3. Notification delivery infrastructure with an outbox, preferences, tickets and receipts.
4. Orders, invoices, cancellation, returns and a genuine Razorpay Test Mode integration path.
5. A smart bag with variants, idempotent mutations, Save for Later and checkout quotes.
6. Personalized recommendations using activity, wishlist, favourites, purchase categories and popularity.

The 12 December baseline passed **17 of 17 backend tests** and **8 of 8 frontend tests**; after the 13 December launch and responsive work the current suites pass **21 of 21 backend tests** and **19 of 19 frontend tests**. Backend and frontend linting, TypeScript checking, Expo dependency validation and the production web export all passed. The storefront was exercised at 390 × 844, 768 × 1024 and 1440 × 900 CSS-pixel viewports, including the 8.3-second cinematic splash, authentication, address and checkout return flows. The supplied MongoDB Atlas database was verified live: the application database on an Atlas replica set, writable primary, with a transactional insert rolled back to zero residual documents. Razorpay Test Mode credentials were then configured; the API created a provider order whose amount, currency and receipt matched the bag, and the web checkout opened the hosted Razorpay Test Mode modal. No card payment was completed.

The important limitation is external verification. Razorpay Test Mode credentials are configured locally and provider order creation is verified, but no card payment was completed. No Expo/EAS project, FCM/APNs credentials, hosting account or physical devices were supplied. The MongoDB Atlas cluster was supplied and its connectivity and transaction support were verified, but no deployment was performed. Consequently, this report does **not** claim a completed payment, webhook delivery, a real push notification, a native build or a public deployment URL. Those items are explicitly marked as externally blocked.

## 2. Background and objectives

The internship brief called for a fashion e-commerce application that preserves a recognizable training-project structure while extending it with six functional modules. The required shopping surface was a mobile-style tab layout with Home, Categories, Wishlist, Bag and Profile. Authentication, product details, checkout and order history were expected supporting flows.

The technical objectives were equally specific: React Native, Expo, TypeScript, Expo Router and NativeWind on the client; Node.js, Express, Mongoose and MongoDB on the server; JWT authentication; secure storage; server-authoritative pricing and stock; transactional checkout; genuine Razorpay Test Mode integration; Expo push notifications; PDF invoices; and personalized recommendations.

The six tasks were not treated as isolated screens. Each was designed as a cross-cutting feature spanning data models, API contracts, background jobs, real-time events and frontend state:

- Activity needed retention and merge rules, not just a list of views.
- Themes needed a conflict policy between local storage and the server.
- Notifications needed durable scheduling and duplicate prevention.
- Orders needed immutable snapshots and a payment state machine.
- The bag needed concurrency control, idempotency and saved-item semantics.
- Recommendations needed an aggregation pipeline over real interaction data.

## 3. Workspace situation and approach

The supplied workspace contained no existing training project, source archive or screenshots. The original instruction expected an existing codebase to extend. That dependency was recorded as a blocker, then superseded by the request to build the application from scratch.

The project was therefore created as a new monorepo with an explicit structure, documentation and verification tracker. The implementation did not copy another retailer's branding, scraping logic or proprietary design. Public demonstration photography is used only to illustrate catalogue layout; the source and licence notes are recorded in `docs/ASSETS.md`.

The workspace environment was Windows with Node.js v24.12.0 and npm 11.17.0. No git repository was initialized. Application screenshots referenced during verification were produced from the running local application; no image was fabricated or presented as a device or production result.

## 4. Scope and feature map

| Internship task | Main implementation | Main verification |
| --- | --- | --- |
| Task 1 — Activity | `ProductActivity` model, unique user/product index, transactional 50-record pruning, latest-20 API, guest history and merge key, Continue Shopping purchase exclusion, socket updates | Backend integration tests and frontend history/storage tests |
| Task 2 — Themes | Semantic light/dark/system tokens, AsyncStorage persistence, server `UserPreference` version, HTTP 409 conflict handling, socket theme events | Frontend preference tests, browser dark-mode reload, backend version-conflict test |
| Task 3 — Notifications | Device tokens, session ownership, category preferences, durable outbox, Expo tickets/receipts, bounded retries, invalid-token deactivation, reminders | Provider-double integration tests; real push externally blocked |
| Task 4 — Orders and payments | Immutable snapshots, server totals, state machine, pagination/filtering, PDFKit invoice, reorder, cancel/return, Razorpay create/verify/webhook, reconciliation | 17-test integration suite; live Razorpay externally blocked |
| Task 5 — Smart bag | Variant-aware rows, atomic quantities, idempotency keys, optimistic versions, Save for Later, guest merge, quote fingerprints, current price/stock checks | Backend concurrency/idempotency tests and browser bag checks |
| Task 6 — Recommendations | Weighted activity/wishlist/favourites/purchase-category/popularity scoring, cold start, aggregation, exclusions, timing metadata | Backend recommendation test and Home/related product UI |

The five primary tabs remain Home, Categories, Wishlist, Bag and Profile. Additional routes cover search, category products, product details, login, signup, checkout, payment status, orders, order details, addresses, notifications, notification preferences, appearance, recently viewed and settings.

## 5. Product and brand direction

VELORA was chosen as an original brand: “Discover your style.” The frontend and backend share the wordmark and tagline through `brand.json`. The light and dark interface colours are defined in `frontend/theme/palette.json`.

The interface uses generous spacing, Outfit and Inter, a white or black canvas and Azure Blue actions with Vermilion highlights. Five mobile tabs give way to a desktop header from 960 px.

The demonstration catalogue contains 108 products across nine categories. Prices are stored as integer paise. Popularity values and imagery are illustrative, not real sales claims. Category and product pages disclose that the catalogue is a demonstration and that payments use Razorpay Test Mode only.

## 6. Technology stack

**Frontend**

- React Native 0.88 and Expo SDK 58 with Expo Router 58.
- TypeScript 6, React 19 and React Native Web 0.21.
- NativeWind/Tailwind for layout utilities, with semantic design tokens in a custom theme context.
- Zustand for authentication, theme and guest-bag state.
- TanStack Query for server state, cache invalidation and optimistic workflows.
- Axios for HTTP; Socket.IO client for private real-time updates.
- React Hook Form and Zod for validated forms.
- AsyncStorage for guest/preferences; Expo SecureStore for native tokens.
- Expo Image, Lucide icons, Reanimated animations and Expo Notifications.

**Backend**

- Node.js 24 and Express 5 in CommonJS JavaScript.
- Mongoose 9 with MongoDB transactions, compound/unique indexes and aggregation.
- JWT access/refresh sessions, bcrypt password hashing and server-side session validation.
- Zod request validation, Helmet headers, explicit CORS origins and rate limits.
- Socket.IO with authenticated private user rooms.
- Razorpay Node SDK for Test Mode orders, verification, webhooks and refunds.
- Expo Server SDK for push tickets and receipts.
- node-cron for reservation expiry, reminder scheduling and notification outbox processing.
- PDFKit for order invoices.

**Testing and tooling**

- Jest and Supertest against `mongodb-memory-server` configured as a replica set.
- Jest with jsdom for frontend storage, preferences and guest-cart tests.
- Expo ESLint, TypeScript `--noEmit`, Expo Web export and `expo install --check`.
- Environment templates without private credentials; no secrets committed.

## 7. System architecture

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

The backend is a modular monolith rather than a distributed system. This is appropriate for an internship project: transactions remain straightforward, ownership boundaries are explicit, and deployment needs one persistent Node.js process. MongoDB is the source of truth; no Redis dependency is required.

Routes compose validation, authentication, controllers and service functions. Long-running or transactional work lives in services. Socket events are emitted only after commits. Scheduled jobs lease durable database rows rather than relying on in-memory timers, so restarts do not lose outstanding work.

The frontend separates screens, reusable components, query hooks, local stores and platform adapters. Web and native payment imports are split so the native Razorpay SDK is never bundled into the web experience. Local guest state is merged into the authenticated account once, guarded by a stable merge key.

## 8. Data model and integrity

The database design uses uniqueness and immutable snapshots to prevent common commerce errors.

| Collection | Important constraint or purpose |
| --- | --- |
| User | Unique normalized email; hidden bcrypt hash; hashed refresh sessions |
| Category | Unique slug; optional hierarchy |
| Product | Unique slug; embedded variants; integer prices; availability/popularity indexes |
| ProductActivity | Unique user/product; latest 50 retained; ordered user/time index |
| Bag | Unique user/product/variant; active or saved state; quantity, price snapshot and version |
| Wishlist | Unique user/product; price snapshot and price-drop preference |
| Order | Unique order/invoice/request identifiers; immutable item and address snapshots |
| Payment | Unique provider payment ID; amount, currency and state |
| PaymentEvent | Unique provider/verification event ID for idempotent webhooks |
| Mutation | User/key uniqueness with a 30-day TTL for safe retries |
| UserPreference | Unique user; authoritative theme and optimistic version |
| DeviceToken | Unique push token; current owner/session and active state |
| Notification | Unique user/event; processing state, history and per-token tickets |
| NotificationPreference | Per-user category map |
| Address | User-owned delivery address |
| ReturnRequest | Unique order/request type; validated request history |

Checkout does not trust client totals. It recalculates prices from current product/variant data, produces a quote fingerprint, and requires the client to review any changed total. Order items snapshot the name, variant, unit price, quantity and bag version at purchase time. That protects historical invoices even when catalogue prices later change.

A per-user mutation counter serializes user-local retention and cart updates. Stock is changed with conditional updates inside MongoDB transactions. The driver retries write conflicts, but the application also treats the last available unit as a deliberate failure case: two concurrent checkouts cannot both reserve it.

## 9. Authentication and security

Authentication supports two client models without weakening either:

- Native clients receive access and refresh tokens and store them in Expo SecureStore.
- Web clients receive HttpOnly cookies and send `X-Client-Platform: web`. No web token is written to localStorage or AsyncStorage.

Refresh tokens are hashed in the database, rotated atomically and associated with a session. Logging out revokes the session, disconnects its sockets and deactivates its device tokens. Account switching clears React Query caches so another user's private data cannot linger in memory.

Additional controls include:

- bcrypt password hashing with a hidden hash field.
- Zod schemas that whitelist accepted fields; clients cannot set roles, owners or server prices.
- Authenticated middleware that checks current session state, not just signature validity.
- Helmet security headers, safe error responses and no `x-powered-by`.
- Rate limiting for authentication endpoints.
- Explicit CORS origin allowlists and Origin checks for cookie-authenticated mutations.
- Ownership checks on orders, addresses, bags, invoices and payment status.
- Administrator-only product, fulfillment, refund and campaign routes; no public role-escalation endpoint.

The web cookie model requires careful production configuration. Same-site frontend/backend subdomains are recommended. Cross-site cookies need HTTPS and `SameSite=None; Secure`, and some browsers may still block them.

## 10. Task 1 — Product activity tracking

Product activity is stored once per user and product. Repeated views update the timestamp rather than creating duplicate rows. A transaction preserves the newest 50 records per user, while the API returns the latest 20 for display. Activity timestamps from guest merges are preserved; malformed or future values are clamped.

Visitors can open a product link before signing in. AsyncStorage records each preview and deduplicates views. The activity service merges the newest timestamps after sign-in. Shopping requires an account.

Authenticated devices receive private `activity:updated` socket events after a commit. The client invalidates the relevant query keys. Reconnecting refetches authoritative data rather than assuming the last socket message was delivered.

Continue Shopping is not simply “recently viewed.” It excludes products already purchased in qualifying order states, so the rail remains useful instead of recommending something the customer already owns. The backend integration test covers merge idempotency, the 50-record cap and latest-20 ordering; the frontend tests cover the 21-view display rule, repeat movement to the front, persistence, invalid JSON, write failure and concurrent guest views.

## 11. Task 2 — Themes and personalization

The theme system defines semantic tokens rather than scattered colors. Light, dark and system modes share the same component contract, and the app reacts to operating-system appearance changes while in system mode.

On first launch the default is system. A manual choice is written locally immediately, so switching remains instant and works offline. Authenticated preferences are stored on the server with an optimistic version.

The conflict policy is explicit:

- The server is authoritative after login or reconnect.
- A mutation carries the version the client last observed.
- A stale version returns HTTP 409 rather than silently overwriting a newer device preference.
- Offline choices remain usable locally and are marked as pending synchronization.
- Appearance displays three centred choices for light mode, dark mode and the device setting.
- An offline choice is not replayed automatically over a newer server preference.

Browser verification switched the app to dark mode and confirmed the choice survived a reload. Tests cover first-launch defaults, local persistence, server-preference precedence, offline pending state and version conflict. The theme socket event and native session transport are implemented; no physical-device cross-device test was performed.

## 12. Task 5 — Smart bag and wishlist

The bag is variant-aware. A product can appear more than once only when the selected variant differs. Each row stores quantity, a price snapshot, active/saved state and an optimistic version. Quantities are integers capped at 10. Product, variant and stock are revalidated server-side on every meaningful operation.

Every bag mutation requires an `Idempotency-Key`. Reusing the same key for the same request returns the original result instead of adding quantity twice. A different action needs a new key. Keys expire after 30 days. Optimistic versions reject stale edits made from another device with HTTP 409.

Save for Later moves an item out of the active bag while preserving its variant and quantity. Saved items are excluded from checkout totals. Restoring an item checks that it is still available and that its price is current. A checkout quote is fingerprinted; if price or availability changed since review, the customer must explicitly accept the new total.

The store retains its legacy bag import for returning users. Only signed-in shoppers can add new items or check out. Bag updates synchronize via private Socket.IO events.

Wishlist rows are unique per user and product. The API returns the current product with an initial price snapshot. Price-drop notification preference is stored per item. Wishlist mutations invalidate recommendation queries because saved interest is a recommendation input.

The integration suite covers duplicate and distinct variants, idempotency, save/restore, version conflict, price/stock validation, concurrent additions, merge retry and checkout exclusion. Browser checks confirmed add-to-bag, quantity display, save-for-later and the empty saved state.

## 13. Task 4 — Orders and payments

The order state machine is:

```text
pending_payment → confirmed → processing → shipped → out_for_delivery
→ delivered → return_requested → returned → refunded
```

Unpaid reservations can expire and become cancelled. Cancellation is allowed before shipment. Customer returns are limited to a configurable window after delivery. Every transition is validated on the server; the client cannot post an arbitrary status.

Order history supports indexed pagination, date/status/payment-method filters, newest/oldest sorting and order-number search. Details and invoices are ownership-protected. PDFKit generates the invoice only for paid, refunding or refunded orders. Reorder revalidates current price, variant and stock, adds only available items at current prices and reports unavailable lines. Reorder is idempotent.

The Razorpay flow is not a client-side “success” shortcut:

1. The server calculates authoritative totals in integer paise and validates the cart quote.
2. Stock is reserved transactionally; the pending order is durable before the provider is called.
3. Razorpay creates a Test Mode order using server credentials.
4. The client completes Checkout through the official web or native adapter.
5. The server verifies the signature and fetches the actual provider payment.
6. Capture state, amount, currency, order and ownership must all match.
7. A transaction finalizes the order, inventory, payment record, bag removal and notification outbox.
8. Duplicate verification and webhook events are idempotent.
9. Provider calls happen outside the database transaction; ambiguous creation is reconciled rather than blindly retried.
10. Reservation expiry restores stock. A late capture is flagged for reconciliation/refund instead of overselling.

Webhook verification uses the original raw request body and a separate webhook secret. Event IDs are unique. Invalid signatures and replayed events do not fulfill an order. Admin refunds reconcile existing provider refunds before initiating a full Test Mode refund, and are marked complete only when the provider reports the refund processed.

Local integration tests cover transactional checkout, totals, snapshots, duplicate capture, invalid signatures, webhook replay, invoice PDF, reorder, cancellation, invalid returns, reservation expiry, late capture reconciliation, concurrent last-unit checkout and fulfillment/return inventory protection. **No genuine Razorpay transaction has been run**, because test credentials and a configured webhook endpoint were not supplied.

## 14. Task 3 — Notifications

Notification support begins with device registration. A token is associated with the current user and session, with unique ownership and an active flag. Logout or account switching deactivates the old association. Invalid Expo tokens received in tickets are deactivated rather than retried forever.

Users can control notifications by category: order confirmation, payment success, payment failure, processing, shipped, out for delivery, delivered, price drop, back in stock, promotion and abandoned cart. Suppressed categories are still represented in history where appropriate, but are not sent.

Business events write durable outbox rows in the same transaction as the order or product change. A minute-based scheduler leases queued notifications, checks preferences, sends Expo messages, stores tickets and retrieves receipts later. Retries are bounded with exponential backoff. Unique user/event IDs prevent duplicate sends when a scheduler run repeats or a webhook arrives twice.

Abandoned-cart reminders include the cart's last-update timestamp in the event ID. Empty carts and carts later purchased are excluded. Repeated scheduler runs therefore cannot create duplicate reminders.

The integration test uses a provider double to verify registration, category suppression, invalid-token deactivation, ticket/receipt processing and duplicate prevention, including admin-triggered price-drop/restock events and reminder deduplication. This proves application behaviour, not real push delivery. Actual foreground/background/terminated-app delivery, permission prompts and tap deep links require an EAS project, FCM/APNs credentials and a physical development build.

## 15. Task 6 — Recommendations

Recommendations reuse data the application already owns: product activity, wishlist interest, favourite categories, purchase categories and availability/popularity. No paid inference service or duplicate browsing store is used.

The default scoring weights are:

- Browsing activity: 0.30
- Wishlist: 0.25
- Favourite categories: 0.20
- Purchase categories: 0.15
- Popularity: 0.10

The weights are configurable through `RECOMMENDATION_WEIGHTS`. The pipeline prepares one bounded activity query, one wishlist query, one purchase query, one preference query and a batched category lookup. A MongoDB aggregation then filters inactive/out-of-stock products, excludes recently purchased items, adds weighted category relevance and bounded popularity, sorts and limits candidates.

Cold start uses real trending/best-selling data rather than fabricated personalization. Related-product requests combine category relevance with the same user inputs. Responses include runtime milliseconds in metadata so query cost is visible. Relevant mutations invalidate recommendation queries, and the socket event `recommendations:invalidated` keeps other devices fresh.

The integration test covers cold start, favourite-category influence, availability filtering, purchased-product exclusion and timing. The Home screen presents “Recommended for you”; product details present related products.

## 16. Frontend experience

The storefront keeps the five requested tabs and extends them without losing the mobile-first structure. Screens include:

- Home with hero, category circles, trending, recommended, continue shopping, just arrived, recently viewed and best sellers.
- Categories and category product grids.
- Search with debounced text, filter and sort sheet, category filter, price range and ratings.
- Product details with image, variant/size selection, stock state, wishlist and add-to-bag.
- Bag with quantity controls, save for later, size change and order summary.
- Checkout with address selection, quote review and payment adapter.
- Payment status, orders, order details and invoice sharing.
- Wishlist, recently viewed, addresses and profile.
- Notifications, notification preferences, appearance and settings.

Loading, empty, error and guest states are handled explicitly. Product cards show stock, discount, brand, price and wishlist action. Forms use React Hook Form with Zod validation. Lists use FlatList, responsive columns and bounded pagination. Reanimated interactions are disabled or simplified when reduced motion is requested.

The responsive review covered nine widths from 320 to 1920 px using both colour schemes. See the current [verification log](../TASK_STATUS.md).

The 8.3-second cold launch draws a thin V, fills it with a white, blue and orange metal gradient, passes one reflective sweep and then staggers the Outfit wordmark and Inter tagline over a blue, orange and neutral atmosphere. Home is revealed at 86% and the film lifts away as the navigator enters underneath it. Repeat launches within 30 minutes run the same choreography in 2.8 seconds; reduced motion holds the settled lockup for 1.4 seconds without travel. A slow session restore holds the lockup rather than showing a blank screen, and tab changes never replay the film.

## 17. Testing and verification

The figures below describe the earlier 12 December baseline. See [TASK_STATUS.md](../TASK_STATUS.md) for the redesign results.

| Command | Result |
| --- | --- |
| Backend Jest integration suite (`node --experimental-vm-modules ... --runInBand`) | **17/17 passed**, 16.143 s |
| Backend `npm run lint` | Passed |
| Frontend `npm test -- --runInBand` | **8/8 passed**, 2 suites, 10.667 s |
| Frontend `npm run typecheck` | Passed |
| Frontend `npm run lint` | Passed |
| Frontend `npm run build:web` | Passed; 3938 modules, 45 assets, 29 web bundles, `dist` exported |
| `npx expo install --check` | Dependencies up to date |
| Backend production audit | 0 vulnerabilities |
| Frontend production audit | 7 moderate, 0 high, 0 critical |

The 17 backend tests cover authentication and privacy, catalogue search/filtering, activity retention and merge, theme version conflicts, private sockets, cart idempotency and concurrency, transactional checkout, webhook verification/replay, invoices, reorder, cancellation, returns, reservation expiry, late capture reconciliation, recommendations, notifications and reminders, refresh/logout security, fulfillment transitions and concurrent last-unit checkout.

The 8 frontend tests cover 21-view/latest-20 history, 50-record retention, timestamp rules, persistence, malformed JSON and storage failures, concurrent guest views, first-launch theme defaults, server preference precedence, offline pending theme changes, guest bag restoration and merge-key stability.

The web export uses Expo's production web pipeline. It exercises bundling and route generation but does not replace native compilation or device testing.

A separate live database check used the private `MONGODB_URI` from `backend/.env`. It confirmed the application database on an Atlas replica set, a writable primary and the expected application collections. A marker document was inserted inside a transaction, the transaction was aborted, residual count was zero, and the temporary collection was removed. The integration suite itself still uses `mongodb-memory-server` so tests stay hermetic.

The previous baseline used an ephemeral database during a connectivity issue. The redesign migration and shopping checks ran against the configured Atlas database.

**Audit detail:** the frontend’s seven moderate findings are `@expo/fingerprint`, `expo`, `minimatch`, `css-select`, `css-what`, `react-native-svg` and `lucide-react-native`. npm’s proposed fix downgrades Expo to SDK 52, which is incompatible with this build, so it was not applied. No high or critical vulnerabilities remain.

**Non-blocking warnings:** Mongoose prints deprecation warnings for `new: true` in `findOneAndUpdate`/`findOneAndReplace`. Behaviour is unaffected; the eventual cleanup is `returnDocument: 'after'`.

## 18. Deployment and operations

Deployment templates are included but no deployment has been performed:

- `render.yaml` describes a persistent Node.js backend. Sockets and minute-based jobs require an always-on process, not a request-only serverless function.
- `vercel.json` describes the Expo Web export with SPA route fallback.
- `eas.json` describes development and preview native build profiles.

Production requires:

1. A MongoDB Atlas replica set (transactions are mandatory).
2. Private `MONGODB_URI`, JWT secrets and Razorpay Test Mode credentials.
3. Exact CORS origins and HTTPS webhook URL.
4. Expo/EAS project, FCM v1 and APNs credentials for push.
5. A persistent host for the API and scheduler.
6. A frontend host with access to the shared `brand.json`.

The API performs startup validation and checks transaction support. Schema indexes are created before traffic. Jobs lease durable rows, so a restart does not lose reminders or notification work. The supported topology is one API process; Socket.IO horizontal fan-out is not implemented. Scaling out requires a verified adapter.

The supplied Atlas replica set is verified for connectivity and transactional rollback, but no hosting account or public URL was available, so no deployment success is claimed. Razorpay Test Mode is configured and provider order creation is verified; Expo push remains unconfigured.

## 19. Limitations, external blockers and risk register

| Item | Status | Required to close |
| --- | --- | --- |
| Razorpay Test Mode success/failure/dismissal | Test Mode keys configured; completion externally blocked | A human-run test checkout with a test card/UPI method; capture settings |
| Razorpay webhook delivery and refund | Externally blocked | Public HTTPS webhook URL configured with the supplied signing secret |
| Expo push foreground/background/tap delivery | Externally blocked | EAS project, FCM/APNs credentials, physical device build |
| Native Razorpay | Externally blocked | Native development build and device; Expo Go is insufficient |
| MongoDB Atlas | Verified earlier on 12 Dec; current IP now rejected | Add the current public IP to Atlas Network Access; production still needs private network access and monitoring |
| Public web/API deployment | Externally blocked | Hosting accounts and production environment values |
| Frontend audit | Residual risk | 7 moderate findings; safe fix likely requires a future Expo upgrade |
| Multi-instance sockets | Known limitation | Add and verify a Socket.IO adapter before scaling |
| Demonstration catalogue | Known limitation | Replace with merchant-owned photography and verified inventory |

No test double is ever used by application routes. Provider doubles exist only inside tests to exercise failure and idempotency branches. They do not prove that Razorpay or Expo accepted a real request.

Push statuses `submitted` and `accepted` mean a ticket or receipt was returned by the push service. They do not mean a person saw or opened a notification. Likewise, a browser payment callback is never treated as proof of payment; only server verification of a captured provider payment finalizes an order.

## 20. Learning outcomes, handover and conclusion

This project required more than screen building. The most valuable engineering lessons were:

- **Server authority:** prices, stock, totals, roles and payment state must be recalculated and verified on the server.
- **Transactions and idempotency:** retries, duplicate webhooks and concurrent taps are normal, not exceptional. Unique keys and conditional updates are part of the feature.
- **Durable background work:** notifications and reminders belong in an outbox with leases and retries, not in an in-memory timer.
- **Explicit conflict policies:** local-first theme switching is useful only when the server-wins and stale-version rules are defined and tested.
- **Honest verification:** a passing provider double is not a live payment. A web screenshot is not a native build. The status tracker and this report separate implemented, locally verified, externally verified and blocked work.
- **Security boundaries:** token storage differs by platform; ownership checks, field whitelisting, rate limits and safe errors are baseline requirements.

**Handover steps**

1. Install dependencies in `backend/` and `frontend/` with `npm ci`.
2. Copy each `.env.example` to `.env` and provide private values.
3. Use the supplied Atlas replica set (already connectivity/transaction checked) or create an equivalent one, then run the explicit seed.
4. Start the API and Expo Web; run the documented checks.
5. Configure Razorpay Test Mode and webhooks.
6. Create an EAS project, configure FCM/APNs, build for a physical device and verify push and native payments.
7. Deploy the API and web export, then record only URLs and results that actually work.

**Conclusion**

VELORA is a complete, locally verified implementation of the requested internship scope. It preserves the five-tab shopping structure, implements all six functional tasks, enforces server-side commerce integrity, and documents exactly what remains unverified. The codebase is ready for credential-backed provider testing and a native/device verification pass; it is not presented as a live production store until those external steps are completed.

---

**Related documents:** [README](../README.md) · [Task status](../TASK_STATUS.md) · [API](API.md) · [Architecture](ARCHITECTURE.md) · [Catalogue imagery](ASSETS.md)
