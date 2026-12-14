# Submission checklist · 14 December 2026

## Task 3 · Mentor clarification · 14 December 2026

The accepted scope covers the connected web inbox and Expo local notifications. The [revised checklist](TEST_CASES.md#3-notifications) replaces the previous remote push criteria. PN-01 and PN-02 check the native permission and scheduling APIs. PN-03, PN-13, PN-14, PN-16 and PN-17 cover duplicate prevention, connected alerts, navigation, recovery and processing records. Historical token and receipt tests do not establish phone delivery.

| Channel | Result | Limit |
|---|---|---|
| [Expo Web](https://velora-fashion.expo.app) | [15 live checks passed](test-results/notifications-live.json) against the [Express API](https://velora-fashion-e-commerce-platform-psi.vercel.app/health) | Two independent Chromium sessions on one host, at widths of 390 and 1366 pixels |
| Android and iOS | [Local permission, scheduling and tap contracts](test-results/notification-audit/contracts.json) passed using mocked OS interfaces. Both [native bundles exported](test-results/notification-audit/builds.txt). | System presentation and physical taps were not observed on a phone |
| Remote background push | Outside the mentor-approved scope. No Firebase services added. | An app that is closed or suspended cannot fetch new events. The inbox catches up on reconnect. |

The app reads authenticated MongoDB records. Socket.IO signals changes and a five-second foreground refresh recovers missed events. Local notifications require opt-in under Profile → Notification preferences → Enable local notifications. The running app schedules alerts for newly observed unread records and stores a per-account cursor on the device. The first visit shows existing history without replaying it. A burst larger than the first 20 rows may require opening additional inbox pages. A stored processing status does not prove the user saw a system notification.

## Payment and notification checks · 14 December 2026

[Vercel delivery](test-results/provider-vercel.json) confirmed one Razorpay Test Mode payment from the signed webhook alone.

The [public HTTPS tests](test-results/public-callbacks.json) used two real Test Mode payment attempts and a QA signing secret. A modified body returned 400. Three replays returned 200 with one payment, one order and a single deduction of two items. The earlier failure arrived last and the order stayed confirmed. The [deployed API](test-results/webhook-rejection.json) also rejected an invalid signature.

Backend commit c1d47d3 passed 32 tests. The production maintenance endpoint ran with authorization and rejected anonymous access. Vercel schedules daily maintenance. API reads can trigger additional runs subject to a one-minute database lease. Timing during idle periods can exceed one minute. Physical-device observation is tracked separately from remote push.

## Expo production update · 13 December 2026

[Public website](https://velora-fashion.expo.app) · [Expo deployment dashboard](https://expo.dev/projects/11b87cb7-2406-4afc-8fc8-8d35bc76ad3b/hosting/deployments) · [Selected API](https://velora-fashion-e-commerce-platform-psi.vercel.app/health)

This update supersedes earlier website availability checks. EAS deployed the local production export for @thuyavan17s-team/thuyavan17. The API allows the production Expo origin and localhost:8081. After correcting NODE_ENV and COOKIE_SAME_SITE, both web cookies were Secure and HttpOnly with SameSite=None. [Eight mobile and desktop route checks](test-results/expo-live.json), [ten Chromium account checks](test-results/expo-session.json) and [62 backend checks](test-results/production.json) passed. [Build and regression summary](test-results/expo-deployment.txt).

Guest history merged, dark mode persisted, the cart saved and restored a variant, and recommendations returned 20 distinct products. The inbox and order history loaded empty for the new account. QA registrations used generated addresses on example.com. No live purchases. See the December 14 notification evidence for subsequent inbox and job verification. The site was published from the working tree. Reproduce with the ignored frontend/.env.production and the local changes before exporting again.

## Backend deployment update · 13 December 2026

GitHub main advanced to 186e15c. Vercel automatically deployed the [backend](https://velora-fashion-e-commerce-platform-psi.vercel.app/health). This supersedes the earlier backend URL and revision checks below. [All 62 production checks](test-results/production.json) passed, including public data, localhost CORS, unauthorized access and invalid input. [Signed-in tests](test-results/vercel-adapter.json) used the Vercel entry point locally against isolated Atlas data. This historical check preceded the frontend and QA updates. The later notification release supersedes this snapshot for Task 3.

**Current scope** · Task 3 passes its revised functional checks. OR-09 passed on Vercel in Test Mode.

- [x] PASS · Local Express and Atlas integration, two independent Chromium sessions, account isolation and authenticated persistence.
- [x] PASS · Browser payment success, failure, dismissal, invoice, reorder and cancellation using Test Mode.
- [x] PASS · Local callback fixtures, API guards, unit and integration regression, lint, type checks and web export.
- [x] PASS · README, setup and deployment guide, frontend and backend environment examples present.
- [x] PASS · Mentor-approved notification checks. Device observation remains separate.
- [x] PASS · Razorpay provider signature OR-09.
- [x] Verified · Public signature rejection, concurrent replay and out-of-order payment events OR-10 through OR-12.
- [x] Application changes and selected verification evidence included in this revision.
- [x] PASS · Expo and Express notification workflows tested on the production URLs.
- [ ] NOT RUN · Exhaustive control, screen-reader, image-content, layout-shift and endpoint coverage. See [limits](TEST_REPORT.md).
- [ ] Owner reviews results before the one-time submission. No submission performed.

See the December 14 follow-up for device and webhook results.

## Optional native observation

1. Use an Android or iOS build with Expo Notifications and an isolated test account. In Profile → Notification preferences, enable local alerts. Confirm denial leaves the inbox usable, then grant permission.
2. Keep the app active. Trigger an authorized event for that account and verify the inbox, system notification list and tap destination. Sign out and confirm the previous account’s notification cannot open private data.
3. Resume after an offline interval and check that unread rows synchronize. Remote push while terminated is outside scope.

## Public callback verification

1. Deploy the matching backend to an isolated HTTPS test environment using Test Mode keys and a dedicated server-only webhook secret. Register the exact endpoint ending in `/api/v1/payments/webhook` for payment.captured and payment.failed in the merchant Test Mode dashboard. The loopback QA runner uses its own ephemeral signing secret.
2. Use the hosted [Test Mode checkout](https://hdfcbank-collectnow-docs.razorpay.com/payments/payment-gateway/react-native-integration/standard/integration-steps-android/) and select Netbanking. Run one demo bank Success and one Failure. Record delivery times and HTTP outcomes in the dashboard. Match order, INR amount, audit state and inventory in the isolated database.
3. Confirm the original signed request succeeds, an invalid signature fixture is rejected without side effects and provider redelivery produces a single event and fulfillment. Use Test Mode redelivery of a prior failed attempt after later success on the same order where available. Verify paid status persists and stock stays unchanged. Keep any unavailable provider scenario blocked. Redact signatures, credentials and customer information.

## Repository and deployment

Review local changes, exclude private configuration and any sensitive artifacts, then publish the approved revision to GitHub. Compare the remote SHA with the tested revision. Follow [deployment instructions](docs/SETUP.md), verify both public URLs and record the deployed revision. Check HTTPS health, allowed origins, cookies after reload, hard refresh on a product route, Socket.IO sync in two browsers and persistent orders after API restart. Use dedicated test data and Test Mode only. Rerun the case set and update open gates before owner review.
