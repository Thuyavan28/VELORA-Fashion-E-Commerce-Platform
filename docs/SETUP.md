# VELORA setup and deployment

Start with the [local setup](../README.md#run-locally). This guide covers additional configuration, mobile builds, payment testing and hosting. Run commands from the repository root unless a section specifies another directory.

## Run on a phone

1. Connect the phone and computer to the same Wi-Fi. Campus or guest networks that isolate clients will not work; use a phone hotspot or USB instead.
2. Start the API so it listens on the LAN. `npm --prefix backend start` does this by default. Confirm that only the Atlas-backed API is listening on the configured port before using a phone.
3. Allow Node.js through Windows Defender Firewall on **Private** networks when prompted. From the phone browser, open `http://<computer-ip>:5000/health`; it should return `{"status":"ok"}`.
4. Start Metro with `cd frontend && npx expo start --lan` and scan the QR code with Expo Go (Android) or the Camera app (iOS).
5. If you copied the web configuration, remove the two localhost URL overrides so the app can detect the Metro host. If the phone still cannot reach the API, update `frontend/.env` with `EXPO_PUBLIC_API_URL=http://<computer-ip>:5000/api/v1` and `EXPO_PUBLIC_SOCKET_URL=http://<computer-ip>:5000`, then restart Metro with `npx expo start --lan -c`.

**Expo Go limitation:** Expo Go does not contain the native Razorpay SDK. Browsing, authentication, addresses, bag, orders, themes and recommendations work, but tapping **Pay** shows an "install a development build" message. To test payments on a phone, run the following commands from `frontend` to build the development client. Use `npx expo run:android` with a connected Android device, or `npx eas-cli build --profile development --platform android` and install the APK. Then run `npx expo start --dev-client`. iOS development builds require macOS/Xcode or an EAS build with an Apple developer account. Remote push delivery also requires a development build with FCM/APNs credentials; it is not available in Expo Go.

The [visual system](DESIGN.md) pairs Outfit and Inter with a white or black canvas, blue actions and vermilion checkout highlights. Sign in to shop. Signed-out visitors can open a direct product link to preview a piece and retain their recent history.

If dependency versions change, run `npx expo install --check` inside `frontend`. AsyncStorage is included; its Expo-compatible installation command is `npx expo install @react-native-async-storage/async-storage`.

## Environment

### Backend

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | Atlas connection string; never public |
| `JWT_SECRET`, `JWT_REFRESH_SECRET` | Different random secrets, at least 32 characters |
| `RAZORPAY_KEY_ID` | Must begin with `rzp_test_` |
| `RAZORPAY_KEY_SECRET` | Private Test Mode secret |
| `RAZORPAY_WEBHOOK_SECRET` | Private signing secret |
| `EXPO_ACCESS_TOKEN` | Expo enhanced push security credential, if enabled |
| `CORS_ORIGINS` | Comma-separated exact frontend origins |
| `COOKIE_SAME_SITE` | `lax` for same-site local development; `none` with HTTPS for cross-site hosting |
| `RESERVATION_MINUTES` | Default 15 |
| `RETURN_DAYS` | Default 14 |
| `ABANDONED_CART_HOURS` | Default 24 |
| `RECENT_PURCHASE_DAYS` | Default 90 |
| `RECOMMENDATION_WEIGHTS` | Five comma-separated nonnegative relevance weights |

Generate secrets locally, for example `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. Do not reuse example/test values.

### Frontend

`EXPO_PUBLIC_API_URL` includes `/api/v1`. `EXPO_PUBLIC_SOCKET_URL` is the backend origin. `EXPO_PUBLIC_EAS_PROJECT_ID` is your Expo project ID. A public Razorpay key may be configured, but the actual checkout uses the backend-returned Test Mode key. Never put private secrets in `EXPO_PUBLIC_*`.

## MongoDB Atlas

1. Create an Atlas cluster and a database user limited to the application database.
2. Restrict network access to backend outbound addresses where supported.
3. Put the SRV URI in the backend environment.
4. Run the seed explicitly. It inserts by stable slug and upgrades matching legacy demo rows. Existing IDs and stock are preserved. Review [migration notes](ASSETS.md) first.
5. Start the server. Startup checks that transactions are supported.
6. Review/create schema indexes before production traffic. Do not use a standalone MongoDB instance for checkout.

The seed contains **108 demonstration products** and nine categories. No real customer reviews or sales are fabricated. Popularity values are demonstration metrics. The 131 product photos and nine category photos use separate URLs. See [image notes](ASSETS.md).

## Shopping and account behaviour

1. **Activity:** one product/user activity record, `$max` timestamp merge, transaction-serialized latest-50 pruning, latest-20 display, guest AsyncStorage and purchase-excluding Continue Shopping.
2. **Themes:** light/dark/system tokens, immediate local switching, validated storage, server versions and private socket updates.
3. **Notifications:** device/session association, category preferences, durable outbox, tickets, receipts, retries, invalid-token removal, actual-event triggers and persistent reminder deduplication.
4. **Orders:** immutable snapshots, server-side history filters/pagination, invoices, reorder, cancellation/return state machine and real Razorpay adapters.
5. **Bag:** unique variants, integer quantities, atomic/idempotent writes, versions, Save for Later, guest merge, current-price/stock warnings and server quotes.
6. **Recommendations:** weighted category relevance from activity, wishlist, favourites and purchases plus popularity; aggregation-based ranking with stock and recent-purchase exclusions.

## Payment setup

1. Enable Razorpay Test Mode and create test keys.
2. Configure the three backend Razorpay variables.
3. Configure payment capture in the Razorpay dashboard. Authorized-but-not-captured payments are not treated as paid.
4. Add an HTTPS webhook at `/api/v1/payments/webhook` for `payment.captured` and `payment.failed`.
5. Tap **Pay securely** and choose **UPI / QR** when offered. The provider controls whether a code is available for the current order. **Netbanking**, **Cards** and **Wallet** remain available. For a browser test, choose a bank under **Netbanking** and select **Success** or **Failure** on the demo bank page. The web integration requests QR only for UPI to avoid app shortcuts. Available methods depend on the account and device. [Real UPI Intent and QR payments require live mode](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/).
6. Verify success, failure, dismissal, provider retries, invalid signatures and webhook replay in your account.

Money is integer paise. A quote fingerprint binds the reviewed cart to server-calculated totals. Stock is reserved transactionally before the provider order is created; saved items are excluded. Provider order creation is not blindly retried after an ambiguous timeout. Reservation expiry releases stock; a later capture becomes `refund_pending` with a reconciliation reason instead of silently overselling.

Payment capture, order state, sales metrics, cart removal and notification outbox updates share a transaction. Unique provider payment IDs and event IDs prevent duplicate fulfillment. Webhook verification uses the original raw request body. Frontend success alone never marks an order paid.

Administrator refund operations reconcile against provider refunds before requesting a full test refund. A refund is marked completed only when the provider reports `processed`. Payment reconciliation requires an administrator; see API documentation.

## Authentication and account switching

Native access/refresh tokens use SecureStore. Web tokens use HttpOnly cookies; no token is written to AsyncStorage/localStorage. Refresh tokens are hashed server-side, rotated atomically and bound to sessions. Logging out revokes the session, disconnects its sockets and deactivates its devices. Account changes clear React Query caches.

For reliable production web cookies, use frontend/backend subdomains of the same site where possible. Cross-site cookie blocking in some browsers can prevent cookie authentication even with `SameSite=None; Secure`.

## Theme conflict policy

The server wins on login and reconnect. Mutations carry the last observed version; stale versions return HTTP 409. Local selection remains usable offline; the UI labels failed synchronization as pending. The user can reselect an offline choice after reconnecting; it is not silently replayed over a newer device preference.

## Expo Notifications and native payments

While VELORA is open, new unread notifications appear at the top of the screen on web and mobile. Tap a banner to open the inbox and mark that item as read. Dismissing it keeps the item unread. The first inbox load is silent. Socket updates, payment verification and foreground push events refresh the same inbox, with a 30-second fallback while the app is active. Device push is optional for these in-app alerts.

```sh
cd frontend
npx eas-cli login
npx eas-cli init
npx eas-cli build --profile development --platform android
# Or an internally distributed APK:
npx eas-cli build --profile preview --platform android
```

For Android, set GOOGLE_SERVICES_JSON to the build-time file path of the Firebase Android configuration for com.velora.shopping. Keep the file out of Git and use an EAS file variable for remote builds. Set EXPO_PUBLIC_EAS_PROJECT_ID to the matching Expo project ID before building.

Configure Android FCM v1 credentials and iOS APNs credentials in your Expo/EAS project. Install the build on a physical device. Sign in, open **Profile → Notification preferences → Enable phone notifications**. Test foreground, background, terminated-app taps and logout.

Native Razorpay requires a development/native build containing `react-native-razorpay`; Expo Go is not sufficient. Web imports a separate Checkout adapter and never loads the native SDK. Native compilation and device compatibility must be verified with your EAS project. iOS local compilation requires macOS/Xcode.

Notification status `submitted` means Expo returned a ticket; `accepted` means a successful receipt from the push service. Neither means the notification was displayed or read on a device. Network ambiguity can cause at-least-once push delivery; business events and in-app records are uniquely deduplicated.

## Deployment

- **Backend:** import `render.yaml` or configure a persistent Node.js service with `cd backend && npm ci` and `cd backend && npm start`. Use an always-on plan for sockets and minute-based jobs. One process is the supported deployment topology.
- **Frontend:** import the repository into Vercel, set root to `frontend`, enable access to files outside the root for shared `brand.json`, configure public environment values and use the supplied `vercel.json`.
- **Netlify:** equivalent build is `npm run build:web`, publish `dist`, and route unmatched application paths to `/index.html`.
- Set production origins exactly, configure HTTPS webhook URLs and verify `/health`.
- Verify the deployed storefront can refresh a session and receive a socket update before sharing the URL.

## Tests and checks

```sh
npm --prefix backend test
npm --prefix backend run lint
npm --prefix frontend test
npm --prefix frontend run typecheck
npm --prefix frontend run lint
npm --prefix frontend run build:web
```

Backend tests download and launch a local MongoDB replica set. Test provider doubles exercise failure/idempotency branches without contacting Razorpay or Expo; they are never used by application routes. Genuine provider transactions remain a separate external verification gate.

## Push address storage

Set a stable random server-only `PUSH_TOKEN_SECRET` of at least 32 characters before first startup. When omitted the API derives a separate encryption key from the refresh secret. Changing the effective secret requires re-encryption with the old key or device re-registration. Keep the key separate from database backups.

API startup migrates legacy Expo addresses to AES-256-GCM ciphertext and SHA-256 lookup fingerprints. Delivery logs keep fingerprints. Deploy the API and app together because cart deletions now require the item version.

## Theme extensions

Add a named entry to the shared `themes.json` with a display label, a light or dark base and colour overrides. The API, storage validation and Appearance picker read the same list. Reserve `system` for automatic device appearance. Rebuild both clients and server after changing the registry.
