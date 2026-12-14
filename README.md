<p align="center">
  <img src="docs/previews/velora.svg" width="100%" alt="VELORA · Discover your style. A tour of the home collection, product details and shopping bag alongside dark mode categories.">
</p>

<p align="center">
  <a href="#storefront">Storefront</a> &nbsp; · &nbsp;
  <a href="#run-locally">Run locally</a> &nbsp; · &nbsp;
  <a href="#inside-checkout">Inside checkout</a> &nbsp; · &nbsp;
  <a href="#verification">Verification</a> &nbsp; · &nbsp;
  <a href="docs/API.md">API</a>
</p>

# VELORA Fashion Commerce

VELORA is a fashion store for web, Android and iOS. Browse **108 demo products across nine collections**, select a size and colour, and follow an order from the bag to a downloadable invoice. One Expo app shares an Express API with a MongoDB replica set.

> **Demo checkout** uses Razorpay test keys only. You can explore the catalogue, wishlist and bag without payment credentials.

## Storefront

<p align="center">
  <a href="docs/previews/mobile.jpg"><img src="docs/previews/mobile.jpg" width="23%" alt="Home with the Power in red collection"></a>
  <a href="docs/previews/categories.jpg"><img src="docs/previews/categories.jpg" width="23%" alt="Category browsing in dark mode"></a>
  <a href="docs/previews/product.jpg"><img src="docs/previews/product.jpg" width="23%" alt="Meadow midi dress in Poppy and Ivory"></a>
  <a href="docs/previews/bag-mobile.jpg"><img src="docs/previews/bag-mobile.jpg" width="23%" alt="Bag with variant controls, discount and order total"></a>
</p>

These are captures of the web app at mobile widths using a sample account. The animated cover uses the same screens and respects reduced motion. Select any preview to see it at full size.

<details>
<summary><strong>See the desktop layout</strong></summary>

![Wide storefront with search, campaign photography and nine category shortcuts](docs/previews/desktop.jpg)

</details>

<details>
<summary><strong>Explore dark mode, checkout and notifications</strong></summary>

<p align="center">
  <img src="docs/previews/home-dark.jpg" width="23%" alt="Dark home screen">
  <img src="docs/previews/bag-dark.jpg" width="23%" alt="Dark bag with a single dress">
  <img src="docs/previews/payment-window.jpg" width="23%" alt="Test checkout with UPI and QR, netbanking, cards and wallet options">
  <img src="docs/previews/notifications.jpg" width="23%" alt="Notification inbox showing sample offers and payment outcomes">
</p>

</details>

| Shopper action | What happens |
| --- | --- |
| [Find a piece](backend/services/recommendationService.js) | Recommendations use recent views, wishlist items, purchases, favourite categories and popularity. Sold-out and recently purchased pieces are excluded. |
| [Revisit a product](backend/services/activityService.js) | Guest history merges on sign-in. The latest 20 distinct views appear in Recently viewed. |
| [Edit the bag](backend/services/cartService.js) | Each size and colour combination keeps its own quantity. Saved items stay out of the total. Checkout rechecks prices and availability. |
| [Follow an order](backend/services/orderService.js) | Order history preserves the original product details and prices. Shoppers can download invoices, reorder or request eligible cancellations and returns. |
| [Catch an update](frontend/services/inboxAlerts.ts) | Offers and payment updates appear in a top banner and the inbox. Dismissing a banner leaves the message unread. Tap × or long-press a card and confirm to remove it from the inbox. Phone push is optional. |

## Run locally

Use **Node.js 24** and npm. For a first look, the included preview server creates a temporary database and loads the catalogue for you.

### 1. Install both packages

```sh
git clone https://github.com/Thuyavan28/VELORA-Fashion-E-Commerce-Platform.git
cd VELORA-Fashion-E-Commerce-Platform
npm --prefix backend ci
npm --prefix frontend ci
```

### 2. Choose a server

**Temporary preview** · Run this from the repository root, then skip to step 3.

```sh
cd backend
node scripts/local-preview.js
```

The [preview server](backend/scripts/local-preview.js) generates session keys and starts a single-node MongoDB replica set on demand. The first run can take a few minutes while it downloads MongoDB. Data disappears when you stop the server. Scheduled jobs are disabled.

<details>
<summary><strong>Persistent setup with Atlas or a local replica set</strong></summary>

Use this option to retain accounts and orders between restarts and run scheduled jobs. A standalone MongoDB server cannot run the checkout transactions.


Copy [backend/.env.example](backend/.env.example) to `backend/.env` and [frontend/.env.example](frontend/.env.example) to `frontend/.env`. The following command works in PowerShell and Bash and skips existing files.

```sh
node -e "const fs=require('node:fs'); for(const dir of ['backend','frontend']) { const p=dir+'/.env'; if (fs.existsSync(p)) continue; fs.copyFileSync(p+'.example',p) }"
```

Set `MONGODB_URI` in `backend/.env`. Generate two distinct signing secrets locally and paste the output into the same file, replacing the empty entries.

```sh
node -e "for(const key of ['JWT_SECRET','JWT_REFRESH_SECRET']) console.log(key+'='+require('node:crypto').randomBytes(48).toString('hex'))"
```

Keep secrets on the server. Values prefixed with `EXPO_PUBLIC_` are visible to the client. The [configuration guide](docs/SETUP.md#environment) covers optional payment keys, push credentials and custom ports.

Run the [seed](docs/ASSETS.md#seeding) against your development database. It inserts missing products and updates matching legacy demo records.

```sh
npm --prefix backend run seed
npm run backend
```

</details>

Check [localhost:5000/health](http://localhost:5000/health). When MongoDB is connected, the API returns `{"status":"ok"}`.

### 3. Start the storefront

Open another terminal in the repository root.

```sh
npm --prefix frontend run web
```

Open [localhost:8081](http://localhost:8081), register an account and search for **Meadow midi dress**. Choose a size, add it to the bag and try **Save for later**. The item leaves the checkout total and remains available in the saved list.

For Android or iOS, use `npm run frontend` and follow the [device guide](docs/SETUP.md#run-on-a-phone). Native payments and remote push require a development build.

## Inside checkout

The API calculates amounts in integer paise. In the preview, the dress costs ₹2,499 before a ₹209 discount. The resulting ₹2,290 total travels to the payment provider as `229000` paise.

```mermaid
sequenceDiagram
    actor Shopper
    participant App as Expo storefront
    participant API as Express API
    participant DB as MongoDB
    participant Pay as Razorpay sandbox
    Shopper->>App: Review bag and confirm address
    App->>API: Submit quote and idempotency key
    API->>DB: Check prices and reserve stock
    API->>Pay: Create payment order
    Pay-->>App: Hosted payment options
    alt Verified capture
        Pay-->>API: Signed event
        API->>DB: Commit order, bag changes and notification
        API-->>App: Refresh order and inbox
    else No capture before expiry
        API->>DB: Release reserved stock
    end
```

The default reservation lasts **15 minutes**. A capture that arrives after stock is released enters refund reconciliation. Duplicate payment events cannot fulfil the order twice. See the [payment service](backend/services/paymentService.js) and [sandbox setup](docs/SETUP.md#payment-setup) for signature verification, retries and QR availability.

## Code map

| Area | Implementation |
| --- | --- |
| [Storefront](frontend/app) | Expo SDK 58, React Native 0.88, Expo Router, TypeScript, TanStack Query and Zustand |
| [Interface](frontend/components) | Outfit and Inter, NativeWind, Reanimated and web-specific GSAP transitions |
| [API](backend/app.js) | Express 5, Mongoose, Zod validation, rotating sessions and Socket.IO |
| [Background work](backend/jobs) | Reservation expiry, cart reminders, notification dispatch and push receipts |
| [Catalogue](docs/ASSETS.md) | Product data, photography credits and seed behaviour |

## Verification

Run these commands from the repository root.

```sh
npm test
npm run check
npm --prefix backend run lint
npm --prefix frontend run lint
npm run build:web
```

The test suite covers **26 backend tests and 32 frontend tests**. Backend tests start an isolated MongoDB replica set and use provider doubles. The first run may download a MongoDB binary. The web export goes to `frontend/dist`.

[QA report](TEST_REPORT.md), [case evidence](TEST_CASES.md) and [verification notes](TASK_STATUS.md) separate automated checks from device testing. Physical-device push delivery and native checkout still need verification with configured builds.

## Documentation

[Setup and deployment](docs/SETUP.md) · [Architecture](docs/ARCHITECTURE.md) · [API reference](docs/API.md) · [Design system](docs/DESIGN.md) · [Project report](docs/INTERNSHIP_REPORT.md)
