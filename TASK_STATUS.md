# VELORA · Verification by requirement

## Task 3 · Mentor clarification · 14 December 2026

The accepted scope covers the connected web inbox and Expo local notifications. The [revised checklist](TEST_CASES.md#3-notifications) replaces the previous remote push criteria. PN-01 and PN-02 check the native permission and scheduling APIs. PN-03, PN-13, PN-14, PN-16 and PN-17 cover duplicate prevention, connected alerts, navigation, recovery and processing records. Historical token and receipt tests do not establish phone delivery.

| Channel | Result | Limit |
|---|---|---|
| [Expo Web](https://velora-fashion.expo.app) | [15 live checks passed](test-results/notifications-live.json) against the [Express API](https://velora-fashion-e-commerce-platform-psi.vercel.app/health) | Two independent Chromium sessions on one host, at widths of 390 and 1366 pixels |
| Android and iOS | [Local permission, scheduling and tap contracts](test-results/notification-audit/contracts.json) passed using mocked OS interfaces. Both [native bundles exported](test-results/notification-audit/builds.txt). | System presentation and physical taps were not observed on a phone |
| Remote background push | Outside the mentor-approved scope. No Firebase services added. | An app that is closed or suspended cannot fetch new events. The inbox catches up on reconnect. |

The app reads authenticated MongoDB records. Socket.IO signals changes and a five-second foreground refresh recovers missed events. Local notifications require opt-in under Profile → Notification preferences → Enable local notifications. The running app schedules alerts for newly observed unread records and stores a per-account cursor on the device. The first visit shows existing history without replaying it. A burst larger than the first 20 rows may require opening additional inbox pages. A stored processing status does not prove the user saw a system notification.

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

See the December 14 payment and notification results above.

The [case register](TEST_CASES.md) is the detailed requirement matrix. Each section lists its prerequisites and relevant source files. Percentages mean passed IDs divided by all IDs, including blockers.

| Module | Verified behavior | Open evidence |
|---|---|---|
| [1. Product activity](TEST_CASES.md#1-product-activity) | RV-01–05 ordering and uniqueness, RV-06–09 anonymous preview, merge and live sync, RV-10–12 Continue Shopping and purchase exclusion, RV-13–15 persistence, isolation and retry | Two independent browsers on the same host |
| [2. Themes](TEST_CASES.md#2-themes) | TH-01–09 OS and manual settings, restart, Atlas, second session and launch. TH-10–13 source scan, isolated custom registry, sampled accessibility and account recovery | Browser and token checks only. Native and full assistive-technology review remain separate |
| [3. Notifications](TEST_CASES.md#3-notifications) | Deployed inbox, preferences, reminder, recovery, isolation and navigation. Android and iOS API contract tests passed. | Physical OS presentation unverified. Remote push is outside scope. |
| [4. Orders and transactions](TEST_CASES.md#4-orders-and-transactions) | OR-01–08 hosted Test Mode checkout, failure, dismissal, signature and amount. OR-13–27 audit records, filters, snapshots, invoice, reorder, transitions, returns and ownership | [OR-09 passed on Vercel](test-results/provider-vercel.json) in Test Mode |
| [5. Shopping bag](TEST_CASES.md#5-shopping-bag) | SC-01–08 variant and save state, SC-09–12 persistence, concurrent writes and sync, SC-13–17 stock and pricing, SC-18–21 payment, recovery and ownership | Tested pairs of clients and small datasets |
| [6. Recommendations](TEST_CASES.md#6-recommendations) | RC-01–07 cold start and ranking signals, RC-08–10 retention, RC-11–16 eligibility, refresh and isolation, RC-17–20 timing, candidate indexes, invalidation and fallback | Timing limited to isolated data |

[Results and limitations](TEST_REPORT.md) · [Release gates](SUBMISSION_CHECKLIST.md) · [Earlier implementation notes](docs/SIX_TASK_AUDIT.md)
