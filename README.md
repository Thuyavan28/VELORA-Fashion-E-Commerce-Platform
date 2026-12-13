# VELORA-Fashion-E-Commerce-Platform

**Discover your style.** A fashion-commerce monorepo with an Expo/TypeScript storefront and a JavaScript Express/MongoDB backend.

Built from scratch following the supplied training reference: authentication, five tabs (Home, Categories, Wishlist, Bag, Profile), product details, checkout and orders. Original source and screenshots were not supplied. The earlier empty-workspace blocker was superseded by the request to build from scratch.

**Implementation and verification status:** see [TASK_STATUS.md](TASK_STATUS.md). External services are not configured by default. No deployment URL or physical-device result is claimed.

## Stack

- Frontend: React Native, Expo Router, TypeScript, NativeWind, Zustand, React Query, Axios, React Hook Form, Zod, AsyncStorage, SecureStore, Reanimated, Expo Image, GSAP on web, Lucide, Socket.IO client. Outfit + Inter typography.
- Backend: Node.js, Express 5, JavaScript/CommonJS, Mongoose, MongoDB transactions, Socket.IO, JWT, bcrypt, Zod, Helmet, rate limits, PDFKit, Razorpay, Expo Server SDK, node-cron.
- Database: MongoDB Atlas in production; a replica-set MongoDB server for local integration tests.
- Payment: Razorpay **Test Mode only**. Checkout cannot create a payment without actual test credentials.

## Repository

```text
brand.json                 Shared public identity
backend/
  app.js, server.js         Express composition and persistent server
  config/                  Database, branding, providers
  models/                  Persistent schemas and indexes
  routes/                  Validated REST endpoints
  services/                Transactional shopping workflows
  middleware/              Authentication, authorization, validation, errors
  sockets/                 Private user/session rooms
  jobs/                    Reservations, reminders, push outbox/receipts
  scripts/                 Transactional catalogue seed and upgrade
  tests/                   Jest/Supertest integration tests
frontend/
  app/                     Expo Router screens
  components/              Shared controls, product cards, summaries
  config/, theme/          Identity and semantic design tokens
  stores/, context/        Authentication, guest bag, theme
  storage/                 Validated local storage and native credentials
  services/                HTTP and native/web adapters
  hooks/                   Queries and synchronization
  tests/                   Local history/storage verification
docs/                      API, architecture, evaluation report
```

Application source is TypeScript on the frontend and JavaScript on the backend. Node-loaded Metro, Babel, Tailwind, ESLint and Jest configuration files use `.js` for tool compatibility.

## Install and run

Use Node.js 24 LTS and npm. Run commands from `fashion-commerce`.

```sh
npm --prefix backend ci
npm --prefix frontend ci
```

Copy each `.env.example` to `.env` in the same directory. Configure values privately.

```sh
npm --prefix backend run seed
npm run backend
# Another terminal:
npm run frontend
```

Press `w` for web. For a physical device, run `npx expo start` and scan the QR code with Expo Go on the same Wi-Fi network. The native client derives the API host from the Metro developer host automatically; set `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_SOCKET_URL` explicitly if your network blocks port 5000 or you use a tunnel. `localhost` on a phone refers to the phone itself.

### Run on a phone

1. Connect the phone and computer to the same Wi-Fi. Campus or guest networks that isolate clients will not work; use a phone hotspot or USB instead.
2. Start the API so it listens on the LAN. `npm --prefix backend start` does this by default. Confirm that only the Atlas-backed API is listening on the configured port before using a phone.
3. Allow Node.js through Windows Defender Firewall on **Private** networks when prompted. From the phone browser, open `http://<computer-ip>:5000/health`; it should return `{"status":"ok"}`.
4. Start Metro with `cd frontend && npx expo start --lan` and scan the QR code with Expo Go (Android) or the Camera app (iOS).
5. If the phone cannot reach the API, create `frontend/.env` with `EXPO_PUBLIC_API_URL=http://<computer-ip>:5000/api/v1` and `EXPO_PUBLIC_SOCKET_URL=http://<computer-ip>:5000`, then restart Metro with `npx expo start --lan -c`.

**Expo Go limitation:** Expo Go does not contain the native Razorpay SDK. Browsing, authentication, addresses, bag, orders, themes and recommendations work, but tapping **Pay** shows an "install a development build" message. To test payments on a phone, build the development client: `npx expo run:android` with a connected Android device, or `npx eas-cli build --profile development --platform android` and install the APK. Then run `npx expo start --dev-client`. iOS development builds require macOS/Xcode or an EAS build with an Apple developer account. Remote push delivery also requires a development build with FCM/APNs credentials; it is not available in Expo Go.

The [visual system](docs/DESIGN.md) pairs Outfit and Inter with a white or black canvas, Azure Blue actions and Vermilion highlights. Sign in to shop. Signed-out visitors can open a direct product link to preview a piece and retain their recent history.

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
4. Run the seed explicitly. It inserts by stable slug and upgrades matching legacy demo rows. Existing IDs and stock are preserved. Review [migration notes](docs/ASSETS.md) first.
5. Start the server. Startup checks that transactions are supported.
6. Review/create schema indexes before production traffic. Do not use a standalone MongoDB instance for checkout.

The seed contains **108 demonstration products** and nine categories. No real customer reviews or sales are fabricated. Popularity values are demonstration metrics. The 131 product photos and nine category photos use separate URLs. See [image notes](docs/ASSETS.md).

## Six internship modules

1. **Activity:** one product/user activity record, `$max` timestamp merge, transaction-serialized latest-50 pruning, latest-20 display, guest AsyncStorage and purchase-excluding Continue Shopping.
2. **Themes:** light/dark/system tokens, immediate local switching, validated storage, server versions and private socket updates.
3. **Notifications:** device/session association, category preferences, durable outbox, tickets, receipts, retries, invalid-token deactivation, actual-event triggers and persistent reminder deduplication.
4. **Orders:** immutable snapshots, server-side history filters/pagination, invoices, reorder, cancellation/return state machine and real Razorpay adapters.
5. **Bag:** unique variants, integer quantities, atomic/idempotent writes, versions, Save for Later, guest merge, current-price/stock warnings and server quotes.
6. **Recommendations:** weighted category relevance from activity, wishlist, favourites and purchases plus popularity; aggregation-based ranking with stock and recent-purchase exclusions.

## Payment setup

1. Enable Razorpay Test Mode and create test keys.
2. Configure the three backend Razorpay variables.
3. Configure payment capture in the Razorpay dashboard. Authorized-but-not-captured payments are not treated as paid.
4. Add an HTTPS webhook at `/api/v1/payments/webhook` for `payment.captured` and `payment.failed`.
5. Tap **Pay securely** and choose **UPI / QR** to display the provider-generated code for the current order. **Netbanking**, **Cards** and **Wallet** remain available. For a browser test, choose a bank under **Netbanking** and select **Success** or **Failure** on the demo bank page. The integration requests QR only for UPI to avoid app shortcuts. [Real UPI Intent and QR payments require live mode](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/).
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

Configure Android FCM v1 credentials and iOS APNs credentials in your Expo/EAS project. Install the build on a physical device. Sign in, open **Profile → Notification preferences → Enable push on this device**. Test foreground, background, terminated-app taps and logout.

Native Razorpay requires a development/native build containing `react-native-razorpay`; Expo Go is not sufficient. Web imports a separate Checkout adapter and never loads the native SDK. Native compilation and device compatibility must be verified with your EAS project. iOS local compilation requires macOS/Xcode.

Notification status `submitted` means Expo returned a ticket; `accepted` means a successful receipt from the push service. Neither means the notification was displayed or read on a device. Network ambiguity can cause at-least-once push delivery; business events and in-app records are uniquely deduplicated.

## Deployment

- **Backend:** import `render.yaml` or configure a persistent Node.js service with `cd backend && npm ci` and `cd backend && npm start`. Use an always-on plan for sockets and minute-based jobs. One process is the supported deployment topology.
- **Frontend:** import the repository into Vercel, set root to `frontend`, enable access to files outside the root for shared `brand.json`, configure public environment values and use the supplied `vercel.json`.
- **Netlify:** equivalent build is `npm run build:web`, publish `dist`, and route unmatched application paths to `/index.html`.
- Set production origins exactly, configure HTTPS webhook URLs and verify `/health`.
- Keep hosting active through evaluation. No live URL is included until deployment has actually succeeded.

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

See [TASK_STATUS.md](TASK_STATUS.md) for actual executed results, outstanding device checks and known limitations. See [API](docs/API.md), [architecture](docs/ARCHITECTURE.md), [design system](docs/DESIGN.md), and [internship report](docs/INTERNSHIP_REPORT.md).
