# VELORA implementation and verification

Updated 13 December 2026. This report covers the existing Expo storefront, Express API and MongoDB Atlas catalogue. The integration tests run against an isolated replica set with provider doubles. The browser shopping checks used the Atlas-backed API.

## Mobile shopping and alerts update

[Bag and navigation](docs/previews/bag-mobile.jpg) · [Dark mode](docs/previews/bag-dark.jpg) · [Exit confirmation](docs/previews/checkout-exit.jpg) · [Notifications](docs/previews/notifications.jpg)

- The two main bag actions have equal widths and larger tap targets. Secondary buttons use vermilion in light mode and charcoal in dark mode. The tab bar uses a thin active line. The development refresh indicator sits above the tabs. Titles, navigation and product labels use heavier type.
- After a checkout dismissal, VELORA presents a centred confirmation. Continue payment reuses the current reservation key. A payment error remains distinct from dismissal. The storefront uses neutral checkout language. The hosted payment service controls its disclosures and the invoice still identifies a simulated purchase.
- On a supported phone, choose **Profile → Notification preferences → Enable phone notifications**. Existing permissions are reused at sign-in. Offers, price drops and payment outcomes use per-account settings. The bell and profile show unread totals even without a push token. The server checks the notification queue every five seconds. Verified payment events and reservation expiry are handled separately.
- This pass used a browser fixture for shopper data and checkout callbacks. The bag was checked at 320, 360, 375, 390, 430, 768 and 1280 pixels. Centring was measured at 320 × 660, 375 × 812, 768 × 920, 1280 × 800 and 670 × 320. The checks covered retry, decline feedback, opening the bell and clearing unread counts. A separate sandbox check opened the hosted payment form with no payment submission. The provider's complete closing flow and physical push delivery remain unverified.
- The API integration suite exercised offer delivery over an authenticated socket, read events, disabled preferences, duplicate failures and late failures after capture. Run the updated server code to use the new dispatch interval and read events. The native exports listed below predate this follow-up.

## Six internship requirements

| Task | Implementation and verification | Remaining checks |
| --- | --- | --- |
| 1. Activity and recently viewed | Signed-out visitors can open a public product URL. AsyncStorage keeps the newest timestamp per product, up to 50 unique records. After signup or login, the API merges history, displays the latest 20 and excludes purchases from Continue shopping. Tests cover retention, concurrent writes, corrupt storage, idempotent merging, pruning and private socket events. Chrome confirmed a preview appeared in the account history after signup. | A simultaneous session on two real devices remains untested. |
| 2. Theme and personalization | White and black surfaces, Azure Blue and Vermilion Orange actions, shared type, sizing and spacing. Device, light and dark preferences persist locally and sync with MongoDB. Tests cover default choice, server preference, offline updates and version conflicts. Chrome verified dark mode after reload and the return to system mode. | Confirm system appearance changes on native devices. |
| 3. Notifications | Expo tokens, per-user preferences, order, payment and shipping updates, price and stock alerts, promotions, abandoned-bag reminders and notification logs remain integrated. Tests exercise registration, suppression, invalid-token handling, tickets, receipts, retries and deduplication with a simulated provider. The notification centre and settings were inspected on web. | Real delivery, background display and opening a push require a configured EAS project, platform credentials and physical devices. |
| 4. Orders and transactions | Server pagination, filters, sorting, historical snapshots, PDF invoices, reordering, cancellation and return requests remain available. Integration coverage includes transactional checkout, duplicate capture, signed webhook replay, expiry, late capture, stock competition, invoices and post-purchase actions. Chrome opened Razorpay Test Mode and later displayed the expired order and failed payment state. | No payment details were submitted. A completed provider checkout, external webhook delivery, success screen with a genuine paid order, refunds and native payment remain unverified. |
| 5. Bag and Save for Later | Variant quantities, saved lines, price changes, stock checks, transactions, version conflicts, idempotent retries and socket updates are preserved. Tests cover competing writes and merge retries. Chrome exercised selection, wishlist, add, quantity, save, restore, delivery address and checkout. | Physical cross-device propagation remains unverified. |
| 6. Recommendations | The service combines the latest 50 unique views, wishlist, purchases, preferred categories and trending products. Aggregation, mutation and socket invalidation, availability and purchase exclusions remain in place. API tests exercise cold start, category ranking, availability, purchase exclusion and query timing. | Production-scale performance and live multi-device changes remain unmeasured. |

## Storefront and visual checks

- [Design and preview flow](docs/DESIGN.md) explains the palette, typography, motion, breakpoints and authentication. The requested colour shares guide interface emphasis. Photography is excluded from those proportions.
- The active launch film lives in `frontend/components/launch`. A thin V draws itself, fills with a white–pink–violet metal gradient, takes one reflective sweep, then the Outfit wordmark and Inter tagline stagger in over a pink, violet and neutral atmosphere. The cold launch runs 8.3 seconds with the Home reveal at 86% and a lift/fade exit; a repeat opening within 30 minutes runs 2.8 seconds. Reduced motion holds the settled lockup for 1.4 seconds with no travel. Chrome measured 8.30 s on a production cold load, 2.81 s on a repeat launch and 1.64 s with reduced motion; tab changes never replay it. The film uses local SVG and Reanimated only, so a slow session restore holds the lockup instead of blanking.
- Five campaigns use separate editorial photographs and collection links. Chrome checks included automatic advance, pause, manual navigation, the Women collection link, search sorting, filters, opening quick view, Escape dismissal and dark-mode persistence. Swipe and native safe areas still need device validation.
- The responsive sweep used Chrome at 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920 CSS pixels. Light and dark inspections covered authentication, Home, categories, listing, search, details, history, wishlist, bag, checkout, addresses, profile, notifications, settings, appearance, notification preferences, payment information, orders, order detail, failed payment and missing links. A category resize was rechecked after layout settled. The profile was adjusted for long email addresses. These were emulated viewports.
- Signed-out checkout redirects to login. Opening `/product/<active MongoDB product ID>` shows a read-only preview. The preview records anonymous activity. Signup returned to the item and the browser verified both local history removal and the merged server entry. Logging out returned to sign-in. Reopening the bag while signed out redirected to sign-in again.
- The implementation used the installed Design DNA, Motion Design and GSAP guidance and the composition guidance from Genjutsu Scene. The launch clock now uses the same Reanimated timeline on native and web; GSAP remains confined to the web Home-reveal helper. The optional frontend-design and UI-taste skills were unavailable.

[Launch](docs/previews/launch.jpg) · [Mobile Home](docs/previews/mobile.jpg) · [Desktop Home](docs/previews/desktop.jpg) · [Quick view](docs/previews/quick-view.jpg) · [Dark sign-in](docs/previews/sign-in.jpg)

## Catalogue and data

- [Photography and seed notes](docs/ASSETS.md) list sources and usage information. All 146 selected URLs downloaded successfully during curation. Their downloaded contents produced 146 distinct SHA-256 hashes. The 108 products have 131 photos, with additional views for 18 products. Nine category photos and six bundled editorial photos are separate.
- The transactional seed upgraded 108 existing Atlas products and nine categories after a catalogue backup. Post-migration checks compared IDs, stock and customer collection counts. Running the seed again produced zero updates. Existing orders and customer data were retained. Older bag entries with discontinued size or colour labels can require reselection.
- Product identities and pricing are demonstration data. The photos illustrate styles and featured colours. Merchant photos for every variant and angle were unavailable.
- Shopping verification created a synthetic QA account, an address and one ₹4,580 Razorpay Test Mode order for two dresses. The unpaid reservation expired and the order was cancelled. Those test records remain in the database.

## Commands and boundaries

| Directory | Command | Result |
| --- | --- | --- |
| backend | `npm test` | 21 passed across two suites |
| backend | `npm run lint` | Passed |
| frontend | `npm test` | 29 passed across five suites |
| frontend | `npm run typecheck` | Passed |
| frontend | `npm run lint -- --no-cache` | Passed |
| frontend | `npx expo install --check` | Dependencies up to date |
| frontend | `npm run build:web` | Web export passed |
| frontend | `npx expo export --platform all` | Web, Android and iOS exports passed |

- The web app runs at [localhost on port 8081](http://localhost:8081). On this machine a pre-existing local preview process also listened on IPv4 port 5000. Browser verification used localhost resolving to IPv6 for the Atlas API. Before testing a phone, ensure the configured LAN endpoint reaches the intended Atlas-backed server.
- Expo exports validate bundling. No Android or iOS binary was compiled or installed. No on-device frame rate, public deployment or physical-device result is claimed.
- Mongoose emitted deprecation warnings about the `new` option. The earlier dependency audit reported seven moderate frontend findings. This pass did not downgrade Expo. Multi-server Socket.IO fan-out still requires an adapter.
- A second local agent process rewrote the launch folder several times during the session. The final pass re-ran typecheck, lint, both Jest suites and the web export against the files now in `frontend/components/launch`, then re-measured the 8.3-second clock and the quick and reduced-motion paths in Chrome.
