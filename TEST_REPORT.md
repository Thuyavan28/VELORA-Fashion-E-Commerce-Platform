# VELORA QA report · 14 December 2026

## Task 3 · Mentor clarification · 14 December 2026

The accepted scope covers the connected web inbox and Expo local notifications. The [revised checklist](TEST_CASES.md#3-notifications) replaces the previous remote push criteria. PN-01 and PN-02 check the native permission and scheduling APIs. PN-03, PN-13, PN-14, PN-16 and PN-17 cover duplicate prevention, connected alerts, navigation, recovery and processing records. Historical token and receipt tests do not establish phone delivery.

| Channel | Result | Limit |
|---|---|---|
| [Expo Web](https://velora-fashion.expo.app) | [15 live checks passed](test-results/notifications-live.json) against the [Express API](https://velora-fashion-e-commerce-platform-psi.vercel.app/health) | Two independent Chromium sessions on one host, at widths of 390 and 1366 pixels |
| Android and iOS | [Local permission, scheduling and tap contracts](test-results/notification-audit/contracts.json) passed using mocked OS interfaces. Both [native bundles exported](test-results/notification-audit/builds.txt). | System presentation and physical taps were not observed on a phone |
| Remote background push | Outside the mentor-approved scope. No Firebase services added. | An app that is closed or suspended cannot fetch new events. The inbox catches up on reconnect. |

The app reads authenticated MongoDB records. Socket.IO signals changes and a five-second foreground refresh recovers missed events. Local notifications require opt-in under Profile → Notification preferences → Enable local notifications. The running app schedules alerts for newly observed unread records and stores a per-account cursor on the device. The first visit shows existing history without replaying it. A burst larger than the first 20 rows may require opening additional inbox pages. A stored processing status does not prove the user saw a system notification.

### Notification evidence

- The [live workflow](qa/notifications-live.cjs) used two browser sessions for one QA shopper and a separate account for ownership checks. The production site served Expo deployment 7xc5o3yy40. The backend ran revision e8e4d9e. No network responses were stubbed.
- The test added a real bag item through Express and invoked the backend reminder job for only that shopper. The QA process used a 1.08-second eligibility window. The production threshold and schedule were unchanged. A repeat invocation produced no duplicate. This tests the job logic separately from the wall-clock cron trigger.
- Both sessions displayed a toast and unread badge without a manual refresh. Both were visible 4.554 seconds after the job returned in this run. The clients also recorded two notification socket events. Polling remained enabled, so this measurement includes both mechanisms.
- Disabling bag reminders on one session updated the other. The muted event stayed suppressed after re-enabling. The second shopper could neither mark the first shopper’s alert read nor delete it. Opening View details landed in the bag, and read state synchronized.
- A browser disconnected during a new reminder. The backend stored it while offline. The unread count appeared on reconnect and survived a reload without another toast. Mark all as read and deletion persisted. Atlas contained one suppressed and two in-app-only records. No browser runtime errors were observed.
- The [isolated Express suite](test-results/notification-audit/api.json) exercised shipping progress, delivery, price drops, stock restoration, campaigns, preferences and scheduled reminder eligibility using a disposable MongoDB replica set. The [previous Test Mode transaction](test-results/payment.json) covers order confirmation and successful payment. The [decline test](test-results/decline.json) covers failed payment. No public campaign, catalogue change or new payment was used for this notification release.
- The latest runs passed 33 backend tests and 38 frontend tests, including eight alert and local-notification tests. The counts overlap the functional checklist and are separate from the 15 live assertions.

## Payment and notification checks · 14 December 2026

Razorpay Test Mode delivered a signed payment.captured event to the permanent Vercel endpoint. With browser verification skipped, Express verified the raw request and Atlas recorded one processed event and one matching payment. The order became paid and confirmed. Cancelling the QA order released stock and left the test refund pending. [Provider delivery evidence](test-results/provider-vercel.json)

The [public HTTPS tests](test-results/public-callbacks.json) used two real Test Mode payment attempts and a QA signing secret. A modified body returned 400. Three replays returned 200 with one payment, one order and a single deduction of two items. The earlier failure arrived last and the order stayed confirmed. The [deployed API](test-results/webhook-rejection.json) also rejected an invalid signature.

Backend commit c1d47d3 passed 32 tests. The production maintenance endpoint ran with authorization and rejected anonymous access. Vercel schedules daily maintenance. API reads can trigger additional runs subject to a one-minute database lease. Timing during idle periods can exceed one minute. Physical-device observation is tracked separately from remote push.

## Expo production update · 13 December 2026

[Public website](https://velora-fashion.expo.app) · [Expo deployment dashboard](https://expo.dev/projects/11b87cb7-2406-4afc-8fc8-8d35bc76ad3b/hosting/deployments) · [Selected API](https://velora-fashion-e-commerce-platform-psi.vercel.app/health)

This update supersedes earlier website availability checks. EAS deployed the local production export for @thuyavan17s-team/thuyavan17. The API allows the production Expo origin and localhost:8081. After correcting NODE_ENV and COOKIE_SAME_SITE, both web cookies were Secure and HttpOnly with SameSite=None. [Eight mobile and desktop route checks](test-results/expo-live.json), [ten Chromium account checks](test-results/expo-session.json) and [62 backend checks](test-results/production.json) passed. [Build and regression summary](test-results/expo-deployment.txt).

Guest history merged, dark mode persisted, the cart saved and restored a variant, and recommendations returned 20 distinct products. The inbox and order history loaded empty for the new account. QA registrations used generated addresses on example.com. No live purchases. See the December 14 notification evidence for subsequent inbox and job verification. The site was published from the working tree. Reproduce with the ignored frontend/.env.production and the local changes before exporting again.

## Backend deployment update · 13 December 2026

GitHub main advanced to 186e15c. Vercel automatically deployed the [backend](https://velora-fashion-e-commerce-platform-psi.vercel.app/health). This supersedes the earlier backend URL and revision checks below. [All 62 production checks](test-results/production.json) passed, including public data, localhost CORS, unauthorized access and invalid input. [Signed-in tests](test-results/vercel-adapter.json) used the Vercel entry point locally against isolated Atlas data. This historical check preceded the frontend and QA updates. The later notification release supersedes this snapshot for Task 3.

**Current scope** · Task 3 passes its revised functional checks. Task 4 passed its final provider delivery check in Test Mode.

| Task | Total | PASS | FAIL | BLOCKED | NOT RUN | Verified |
|---|---:|---:|---:|---:|---:|---:|
| 1. Product activity | 15 | 15 | 0 | 0 | 0 | 100.0% |
| 2. Themes | 13 | 13 | 0 | 0 | 0 | 100.0% |
| 3. Notifications | 19 | 19 | 0 | 0 | 0 | 100.0% |
| 4. Orders and transactions | 27 | 27 | 0 | 0 | 0 | 100.0% |
| 5. Shopping bag | 21 | 21 | 0 | 0 | 0 | 100.0% |
| 6. Recommendations | 20 | 20 | 0 | 0 | 0 | 100.0% |
| Total | 115 | 115 | 0 | 0 | 0 | 100.0% |

**Overall verified** 115 of 115 revised checklist items across the recorded runs. Payment checks used Test Mode.

[All cases](TEST_CASES.md) · [Plan and commands](TEST_PLAN.md) · [Bugs](BUG_REPORT.md) · [Task status](TASK_STATUS.md) · [Manual verification](SUBMISSION_CHECKLIST.md)

## Notification and order follow-up

[Regression run](test-results/push-order-regression.txt) passed 29 backend tests and 37 frontend tests with both linters and TypeScript. The [Android bundle export](test-results/android-export.txt) succeeded. A device installation remains unverified. New tests cover permission refusal, grant handling, notification taps during account changes and retention of unsuccessful push tickets on retry. Expo responses were simulated.

[Atlas callback run](test-results/callbacks.json) took 19.6 seconds. Express received a locally signed, formatted payload for an isolated Test Mode order. Invalid input returned 400. Three concurrent replays returned 200 with one payment, one capture event and one stock deduction of two units. A late failure raised no false alert. Opening the stored order destination returned 200 for the owner and 404 for another account.

See the December 14 follow-up for public webhook results.

## Initial automated regression

- [Backend](test-results/backend-suite.txt) passed 27 tests in 22.777 seconds across two Jest suites. Supertest, an isolated MongoDB replica set and simulated provider responses cover transactional edge cases and push receipts.
- [Frontend](test-results/frontend-suite.txt) passed 33 tests in 14.04 seconds across six Jest suites, including theme inheritance, button contrast, persistence, checkout and inbox handling.
- [TypeScript and both linters](test-results/static.txt) exited successfully. [Expo web production export](test-results/web-export.txt) bundled 3,954 modules in 21.438 seconds. No claim of a new native build.
- [Visual automation](test-results/visual.json) passed 306 canvas, route, text and overflow samples on 17 routes. Signup reached Home. Carousel text advanced and the pause control changed to Resume. No page exceptions or HTTP image errors recorded. [Extra checks](test-results/extra.json) included 90 dark launch samples and theme preference recovery across account switches.

## Running application and external integrations

Node 24.12.0 on Windows, actual Express, fresh Atlas SRV databases, Chromium and Playwright. Each harness starts and stops its own service. Test accounts and databases with the velora_qa_ prefix remain isolated for review. No customer cleanup or live transactions. Historical orders and an aged cart are deliberate fixtures. The test flow spans multiple runs and accounts.

- [API](test-results/api.json) and [independent browsers](test-results/browser.json) verified restart persistence, anonymous URL preview, aborted merge retention, retry, two-way application state, wishlist, bag synchronization and rollback. After 60 unique views Atlas retained 50 records and the display returned 20. Two logins adding the same variant concurrently produced one row with quantity two.
- [Browser journey](test-results/journey.json) moved through login, category, product, recent views, wishlist, bag, save and restore, hosted payment, confirmation, order history, [invoice](test-results/test-mode-order.pdf), reorder and cancellation. Some transitions used direct URLs. Signup and splash were checked separately. The INR 2,998 test order was paid and confirmed before cancellation. Stock decreased by two on capture. Both inbox events were present. The [declined attempt](test-results/decline.json) stayed pending and kept two units. [Dismissal](test-results/cancel.json) returned to the bag.
- [Payment and recommendations](test-results/payment.json) showed a second open browser changing from five different categories to five accessories after purchase, then five kids' items after wishlisting and five men's items after browsing. Purchased items were absent. Separate wishlist testing increased kids' results from 3 to 9. An invalid payment signature returned 400.
- Local webhook fixtures were signed with a QA-only secret and used the real loopback Express endpoint and Atlas. Invalid signature returned 400. Capture, replay and late failure each returned 200. One capture audit entry and one paid transaction remained, with no extra stock change. At that stage public delivery was pending. See the December 14 results above.
- Earlier remote token and receipt simulations are historical only. See Task 3 above for current evidence.

## Manual inspection

Reviewed selected mobile images, [tablet collections](test-results/collections-768-light.jpg), [desktop bag](test-results/bag-1440-dark.jpg), [dark splash](test-results/splash-dark.jpg) and [rendered invoice](test-results/invoice-preview.png). Collection labels were blue in light mode and neutral in dark mode. Save for later and Size & colour retained orange. Desktop totals reconciled to INR 1,598 after discount and delivery. [PDF extraction](test-results/invoice.json) matched the saved product, quantity, invoice number and INR 779 before and after repricing.

## Security and persistence

[API checks](test-results/api.json) covered invalid email, duplicate registration, incorrect password, foreign origin, invalid IDs and quantity, campaign authorization, refresh rotation, logout and cross-account access. Other shoppers received 404 for order, invoice and payment status. [Guard checks](test-results/guards.json) rejected an expired JWT, unauthorized stock and order edits, malformed JSON and excess session requests. The malformed-body regression checks that input fragments stay out of the response. Atlas persisted order snapshots, cart, history, wishlist and preferences through an Express restart.

[Inspection](test-results/inspection.json) compared five configured secret values against local source, available Git revisions, two QA exports and evidence. Zero matches. This exact-value search cannot exclude other credentials or establish production log safety. GitHub main was 4566508. README, setup guide and both environment examples exist. Reviewed changes and reports are local. No verified deployed URL pair was supplied or found.

## Performance

[Raw measurements and plans](test-results/performance.json) · elapsed HTTP milliseconds, 12 sequential samples each, zero errors in 60 requests. The order history timing used a new account. With 12 samples the nearest-rank p95 is the maximum.

| Route | Mean | Median | p95 |
|---|---:|---:|---:|
| Products | 110 | 86.5 | 243 |
| Recent views | 251 | 236.5 | 395 |
| Recommendations | 319 | 316.5 | 353 |
| Bag update | 632 | 619.5 | 794 |
| Order history | 156 | 152.5 | 184 |

Both popularity and sales candidate plans used index scans, examining 41 documents for 40 returns. The bag update was slowest. These are diagnostics for this machine and Atlas connection. Production capacity and full aggregate plans remain unverified.

## Run timing

Start times are UTC. Seconds run through the last recorded assertion, including seed and startup. Some suites overlapped.

| Suite | Started UTC | Seconds |
|---|---|---:|
| [api](test-results/api.json) | 14:11:18 | 89.9 |
| [browser](test-results/browser.json) | 14:19:20 | 77.3 |
| [performance](test-results/performance.json) | 14:08:14 | 36.5 |
| [cancel](test-results/cancel.json) | 14:21:47 | 40.0 |
| [decline](test-results/decline.json) | 14:20:00 | 59.6 |
| [payment](test-results/payment.json) | 14:26:15 | 73.2 |
| [journey](test-results/journey.json) | 14:21:20 | 88.5 |
| [extra](test-results/extra.json) | 14:28:22 | 44.8 |
| [guards](test-results/guards.json) | 14:28:31 | 16.3 |
| [visual](test-results/visual.json) | 14:29:14 | 167.6 |

## Limits outside the numbered matrix

The application checks sampled actual routes and controls. They did not exhaust every modal, error state, endpoint permutation, screen-reader interaction, animation frame or layout shift. The theme scan checks common literal patterns in 41 files. The catalogue had 131 distinct image paths and valid price ordering across 108 products. Exact semantic correspondence of every photo and all discount labels was not manually reviewed. No adversarial injection campaign, production traffic test or external security assessment was performed. Native checkout and physical local alert presentation remain separate checks. See the [checklist](SUBMISSION_CHECKLIST.md) before release.
