# VELORA · Earlier implementation checks

See the [current QA report](../TEST_REPORT.md) for the subsequent Atlas and Razorpay Test Mode runs and remaining release blockers.

13 December 2026 · Local implementation and verification

**All six modules are implemented.** The checks used isolated MongoDB data, browser fixtures and simulated payment and push providers. Native bundle exports confirm that the app compiles for both platforms. Actual phone delivery, external payment processing and production load remain unverified.

## 1. Recently Viewed and Continue Shopping

Guest and signed-in history keep 50 unique records for recommendations and show the latest 20 active products. Deactivating one of the newest 20 now brings the next available product into view. Continue Shopping exposes wishlist and quick-add controls, with size and colour selection. Completing a purchase refreshes the list locally and through order updates on connected sessions.

Checked guest merge, repeat views, retention, two authenticated sockets, purchase exclusions and the 20-item backfill. In Chromium both quick actions sent the expected requests.

## 2. Themes and personalization

The shared [theme registry](../themes.json) supplies choices to the app and API. Pending offline selections survive restart and retry against the current server version for the correct account. The interface now uses shared typography, spacing and icon scales. The orange bag and checkout controls keep their fill and use black text for contrast.

Checked offline restart and switching between two accounts. Chromium showed blue collection labels in light mode and charcoal in dark mode at 360 and 1280 pixels.

## 3. Notifications

The API encrypts Expo addresses, stores fingerprints in delivery logs, removes invalid devices and rechecks ownership before sending a retry. Deleting an inbox item still allows submitted tickets to receive a final status. Deleted items cannot trigger new retries.

Tests cover migration and repeat migration, simulated provider receipts after deletion, notification preferences, stock and price alerts, campaign events and scheduled reminders. Review [push key setup](SETUP.md#push-address-storage) before deployment.

## 4. Orders and transactions

Order history filters by UPI, card, wallet or net banking. Historical orders without a recorded instrument remain in the full history. Signed provider events outside the capture and failure flow are recorded separately from fulfillment. Refunds update payment, order and audit records in one transaction, and repeating a successful refund returns the recorded result.

Checked filtering through the API and browser, signed event replay, authorization records, invoices, reorder, returns, cancellation and simulated refund replay.

## 5. Cart and Save for Later

Unavailable items remain visible with an alert but contribute nothing to totals or delivery fees. Removing an item requires the current version so an older screen cannot discard a newer quantity. Deploy both client and API together for the [updated delete contract](API.md).

Tests cover concurrent writes, stale deletes, versionless requests, sold-out totals, successful removal, variant preservation and checkout stock competition.

## 6. You May Also Like

The service checks purchases throughout the configured window, including orders beyond the first 100. Indexed popularity and sales lists narrow the products scored for each combination of customer interests. Guests skip the empty category lookup.

A 101-order regression test excluded the product purchased in the oldest order. A local 1,000-product fixture returned 20 available products per request. Across 20 warm calls per mode, median service time was about 9.6 ms for guests and 24.4 ms for personalized results. The respective 95th percentiles were 12.2 ms and 34.9 ms. Network time and production traffic were outside this measurement.

## Checks

- Backend · 26 tests across two suites and ESLint
- Frontend · 32 tests across five suites, TypeScript and ESLint
- Expo · Web, Android and iOS bundle exports
- Browser · Collection colour changes, navigation, wishlist, quick add and UPI filter
