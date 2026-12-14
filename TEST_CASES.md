# VELORA test cases · 14 December 2026

Each task heading supplies the task number, feature, common prerequisites and implementation files for every row. All share the [test environment](TEST_PLAN.md). Evidence links point to the suite containing the ID or its grouped assertion. See [manual steps](SUBMISSION_CHECKLIST.md) for blocked cases.

## 1. Product activity

Anonymous preview, two sessions and a second shopper.

[activityService.js](backend/services/activityService.js) · [sync.ts](frontend/services/sync.ts) · [index.tsx](frontend/app/(tabs)/index.tsx)

| ID | Steps | Expected | Status | Observed | Evidence |
|---|---|---|---|---|---|
| RV-01 | Open a product and verify that it appears in Recently Viewed. | First result is the opened item | PASS | Product appeared on Device B without reload true | [browser.json](test-results/browser.json) |
| RV-02 | Open the same product multiple times and verify that duplicate records are not created. | One record per product | PASS | {"stored":50,"displayed":20,"first":"beauty-1"} | [api.json](test-results/api.json) |
| RV-03 | View 25 different products and verify that Recently Viewed displays only the latest 20 unique products. | Newest 20 only | PASS | {"count":20,"first":"casual-1","last":"accessories-3"} | [api.json](test-results/api.json) |
| RV-04 | Reopen an older product and verify that it moves to the most recent position. | Reopened product ranks first | PASS | {"stored":50,"displayed":20,"first":"beauty-1"} | [api.json](test-results/api.json) |
| RV-05 | Verify that the oldest entries are automatically removed from the 20-product recently viewed collection or projection. | Oldest five leave the projection | PASS | {"count":20,"first":"casual-1","last":"accessories-3"} | [api.json](test-results/api.json) |
| RV-06 | View products through an anonymous product-preview flow and verify that browsing activity is stored locally using AsyncStorage or its supported web equivalent. | Guest history survives locally | PASS | Preview stored locally, 1 row | [browser.json](test-results/browser.json) |
| RV-07 | Log into an existing account and verify that anonymous browsing history merges with server-side history without duplicates. | One merged row per ID | PASS | Retained on abort 1, merged 2 with original timestamp | [browser.json](test-results/browser.json) |
| RV-08 | Verify that merged history preserves the correct viewing timestamps and order. | Original timestamps determine order | PASS | Retained on abort 1, merged 2 with original timestamp | [browser.json](test-results/browser.json) |
| RV-09 | Log into the same account on two devices or independent browser sessions. View a product on Device A and verify that Device B updates automatically without manually refreshing. | B receives the new item automatically | PASS | Product appeared on Device B without reload true | [browser.json](test-results/browser.json) |
| RV-10 | Verify that Continue Shopping displays previously viewed but unpurchased products. | Unpurchased item has quick actions | PASS | Unpurchased quick action present | [browser.json](test-results/browser.json) |
| RV-11 | Complete a test purchase and verify that the purchased product is appropriately excluded from Continue Shopping. | Bought item disappears | PASS | Purchased item excluded from both lists | [journey.json](test-results/journey.json) |
| RV-12 | Test Add to Bag and Add to Wishlist actions directly from Continue Shopping. | Both actions persist | PASS | Wishlist plus add from Continue Shopping | [browser.json](test-results/browser.json) |
| RV-13 | Restart the frontend and backend and verify that authenticated browsing history remains available. | Server history survives restarts | PASS | Restored history after server and app restart | [browser.json](test-results/browser.json) |
| RV-14 | Verify that one user cannot access another user's browsing history. | Other account has its own list | PASS | Other account retains its three products | [api.json](test-results/api.json) |
| RV-15 | Simulate a failed history merge and verify that local records are not lost before successful synchronization. | Local row remains until success | PASS | Retained on abort 1, merged 2 with original timestamp | [browser.json](test-results/browser.json) |

## 2. Themes

Fresh browser, emulated OS, two accounts and isolated registry fixture.

[index.ts](frontend/theme/index.ts) · [ThemeContext.tsx](frontend/context/ThemeContext.tsx) · [theme.ts](frontend/stores/theme.ts) · [theme-registry.test.ts](frontend/tests/theme-registry.test.ts) · [storefront.test.ts](frontend/tests/storefront.test.ts)

| ID | Steps | Expected | Status | Observed | Evidence |
|---|---|---|---|---|---|
| TH-01 | Clear application preferences and verify that the initial theme follows the device or browser appearance. | Fresh canvas matches OS | PASS | {"first":"rgb(0, 0, 0)","now":"rgb(255, 255, 255)"} | [extra.json](test-results/extra.json) |
| TH-02 | Change the theme from Light Mode to Dark Mode through Profile Settings. | Dark applies from profile | PASS | Profile selection persisted across reload in Atlas and browser | [browser.json](test-results/browser.json) |
| TH-03 | Verify that all screens and reusable components update immediately. | Visible web screens inherit new canvas | PASS | 306 web canvas samples across 17 routes, nine widths and two modes | [visual.json](test-results/visual.json) |
| TH-04 | Restart the application and verify that the selected theme persists through AsyncStorage. | Saved mode survives reload | PASS | Profile selection persisted across reload in Atlas and browser | [browser.json](test-results/browser.json) |
| TH-05 | Verify that the authenticated user's theme preference is stored in MongoDB. | Atlas stores the choice | PASS | Profile selection persisted across reload in Atlas and browser | [browser.json](test-results/browser.json) |
| TH-06 | Log into the same account on another device and verify that the saved theme is restored. | Second login restores it | PASS | Independent context restored dark preference | [browser.json](test-results/browser.json) |
| TH-07 | Change the theme on one device and verify backend synchronization and the documented cross-device update behaviour. | Open session updates automatically | PASS | Device B received light preference without reload | [browser.json](test-results/browser.json) |
| TH-08 | Test System Default mode and verify that device appearance changes are reflected correctly. | Follows changed OS mode | PASS | System setting. Canvas rgb(0, 0, 0) | [extra.json](test-results/extra.json) |
| TH-09 | Verify that the splash screen uses the correct theme without an incorrect white or black flash. | Dark launch stays dark | PASS | {"samples":["rgb(0, 0, 0)"],"blank":0,"count":90} | [extra.json](test-results/extra.json) |
| TH-10 | Inspect all screens for hardcoded theme-dependent colours, typography, spacing and icon values. | No flagged literal styles | PASS | {"screenAndComponentFiles":41,"flagged":[]} | [inspection.json](test-results/inspection.json) |
| TH-11 | Verify that centralized theme configuration can support future custom themes without extensive component changes. | Registry supports inheritance and overrides | PASS | Isolated third registry entry inherited dark tokens and overrode its link | [frontend-suite.txt](test-results/frontend-suite.txt) |
| TH-12 | Check text readability, colour contrast, touch targets and accessibility. | Legible labels and usable accessible controls | PASS | Three named 358 × 52 controls. Button contrast regression passed in both modes. Sample only. | [extra.json](test-results/extra.json) |
| TH-13 | Test theme behaviour during logout, account switching and failed network requests. | Offline changes stay private | PASS | {"pending":true,"restored":"rgb(0, 0, 0)"} | [extra.json](test-results/extra.json) |

## 3. Notifications

Mentor scope v2. Live web sessions, scheduled job, isolated event tests and native API contracts. OS presentation is unverified..

[notificationService.js](backend/services/notificationService.js) · [Notificationroutes.js](backend/routes/Notificationroutes.js) · [pushTokens.js](backend/services/pushTokens.js) · [notifications.ts](frontend/services/notifications.ts) · [integration.test.js](backend/tests/integration.test.js)

| ID | Steps | Expected | Status | Observed | Evidence |
|---|---|---|---|---|---|
| PN-01 | Test local permission denial and authorized opt-in using native API mocks. | Denied access does not schedule alerts | PASS | Native API contract tests with mocked OS APIs and native bundle exports. No physical device claim. | [notification-audit/contracts.json](test-results/notification-audit/contracts.json) |
| PN-02 | Test Android and iOS local scheduling contracts for new backend rows. | Android channel and immediate iOS request, no push registration | PASS | Native API contract tests with mocked OS APIs and native bundle exports. No physical device claim. | [notification-audit/contracts.json](test-results/notification-audit/contracts.json) |
| PN-03 | Reload the connected browser with an unread notification. | Unread badge persists without duplicate toast | PASS | Restart without duplicate toast | [notifications-live.json](test-results/notifications-live.json) |
| PN-04 | Complete a Razorpay test payment and verify payment and order-confirmation notifications. | Both inbox events recorded | PASS | Order and payment inbox records generated in Atlas. Device delivery separate. | [journey.json](test-results/journey.json) |
| PN-05 | Update an order to Shipped, Out for Delivery and Delivered and verify the corresponding notifications. | Each fulfillment step generates the matching alert | PASS | ["back_in_stock","price_drop","promotion","delivered","out_for_delivery","processing","shipped"] | [notification-audit/api.json](test-results/notification-audit/api.json) |
| PN-06 | Reduce the price of a wishlisted test product and verify that a price-drop notification is generated. | One price alert | PASS | ["back_in_stock","price_drop","promotion","delivered","out_for_delivery","processing","shipped"] | [notification-audit/api.json](test-results/notification-audit/api.json) |
| PN-07 | Change an out-of-stock wishlisted product to in-stock and verify that a back-in-stock notification is generated. | One availability alert | PASS | ["back_in_stock","price_drop","promotion","delivered","out_for_delivery","processing","shipped"] | [notification-audit/api.json](test-results/notification-audit/api.json) |
| PN-08 | Trigger a promotional campaign for dedicated test accounts and verify delivery eligibility. | Eligible accounts receive campaign | PASS | "One eligible promotion, muted account suppressed, repeated event deduplicated" | [notification-audit/api.json](test-results/notification-audit/api.json) |
| PN-09 | Create an abandoned shopping cart and verify that the scheduled reminder is generated after the configured interval. | Aged bag receives one reminder | PASS | "48-hour fixture, two scheduled job calls, one eligible reminder" | [notification-audit/api.json](test-results/notification-audit/api.json) |
| PN-10 | Verify that purchased or empty carts do not receive abandoned-cart reminders. | No empty or paid reminder | PASS | "48-hour fixture, two scheduled job calls, one eligible reminder" | [notification-audit/api.json](test-results/notification-audit/api.json) |
| PN-11 | Disable an individual notification category and verify that notifications from that category are suppressed. | Muted offers stay out of inbox | PASS | "One eligible promotion, muted account suppressed, repeated event deduplicated" | [notification-audit/api.json](test-results/notification-audit/api.json) |
| PN-12 | Verify that notification preferences persist after application restart and login on another device. | Preference survives restart and second login | PASS | Muted preference retained after Express restart and independent login. Also verified on two live browser sessions. | [notification-audit/api.json](test-results/notification-audit/api.json) |
| PN-13 | Receive a new reminder on two connected web clients. | Toast and unread badges without refresh | PASS | Automatic toast and badges, Web runtime errors | [notifications-live.json](test-results/notifications-live.json) |
| PN-14 | Open the reminder from the notification centre on the deployed site. | Navigate to the bag and synchronize read state | PASS | Inbox to bag and cross-session read | [notifications-live.json](test-results/notifications-live.json) |
| PN-15 | Verify read/unread status and notification history. | Unread count clears | PASS | "Unread 6 to zero" | [notification-audit/api.json](test-results/notification-audit/api.json) |
| PN-16 | Disconnect a browser while a reminder is created, then reconnect. | Persist and synchronize without a reload | PASS | Offline persistence, Reconnect without page reload | [notifications-live.json](test-results/notifications-live.json) |
| PN-17 | Inspect scoped Atlas notification records and the visible history. | Category, timestamp, read state and processing status retained | PASS | Atlas audit, Deduplication and timestamps, Mark all as read, Delete and persistent history | [notifications-live.json](test-results/notifications-live.json) |
| PN-18 | Verify that repeated events do not generate unnecessary duplicate notifications. | Event replay yields one record | PASS | "One eligible promotion, muted account suppressed, repeated event deduplicated" | [notification-audit/api.json](test-results/notification-audit/api.json) |
| PN-19 | Verify that account logout or switching does not expose another user's notifications. | Former account no longer accessible | PASS | Logged out context inbox HTTP 401 | [browser.json](test-results/browser.json) |

## 4. Orders and transactions

Test Mode, address, stock, historical order fixtures. External callbacks require HTTPS.

[Orderroutes.js](backend/routes/Orderroutes.js) · [Paymentroutes.js](backend/routes/Paymentroutes.js) · [paymentService.js](backend/services/paymentService.js) · [orders.tsx](frontend/app/orders.tsx)

| ID | Steps | Expected | Status | Observed | Evidence |
|---|---|---|---|---|---|
| OR-01 | Add products to the shopping bag and proceed to checkout. | Bag leads to hosted checkout | PASS | Checkout opened at 299800 paise | [journey.json](test-results/journey.json) |
| OR-02 | Verify that the backend calculates the correct payable amount using actual product prices and quantities. | Server quote matches price and delivery | PASS | Checkout opened at 299800 paise | [journey.json](test-results/journey.json) |
| OR-03 | Complete a successful Razorpay Test Mode payment using official test payment methods. | Confirmed paid order | PASS | {"checkout":200,"order":"confirmed","payment":"paid","total":299800} | [journey.json](test-results/journey.json) |
| OR-04 | Test failed payments and verify that orders are not incorrectly marked as paid. | Failed attempt remains unpaid | PASS | {"providerFailed":true,"state":"pending"} | [decline.json](test-results/decline.json) |
| OR-05 | Cancel the Razorpay checkout and verify that the application handles the cancellation correctly. | Dismissal preserves cart | PASS | Dismissal prompt true returned to /bag | [cancel.json](test-results/cancel.json) |
| OR-06 | Verify payment signature validation on the backend. | Valid signature accepted | PASS | {"checkout":200,"order":"confirmed","payment":"paid","total":299800} | [journey.json](test-results/journey.json) |
| OR-07 | Submit an invalid payment signature and verify that it is rejected. | Bad signature refused | PASS | Invalid test signature HTTP 400 | [payment.json](test-results/payment.json) |
| OR-08 | Verify that the payment amount, currency and order identifier match the backend-created payment order. | Provider and stored amount, INR and ID match | PASS | {"checkout":200,"order":"confirmed","payment":"paid","total":299800} | [journey.json](test-results/journey.json) |
| OR-09 | Verify Razorpay webhook signature validation using the original raw request body. | Raw provider event validates | PASS | Razorpay signed and delivered payment.captured to Vercel. No browser verification call. One processed event and one matching paid transaction. | [provider-vercel.json](test-results/provider-vercel.json) |
| OR-10 | Submit an invalid webhook signature and verify rejection. | Bad webhook rejected | PASS | HTTPS test with QA-signed Razorpay Test Mode data. {"invalid":400} | [public-callbacks.json](test-results/public-callbacks.json) |
| OR-11 | Replay the same valid test webhook multiple times and verify that duplicate payments, orders and stock deductions are prevented. | One fulfillment under replay | PASS | HTTPS test with QA-signed Razorpay Test Mode data. {"repeats":[200,200,200],"payments":1,"events":1,"orders":1,"stockDelta":2} | [public-callbacks.json](test-results/public-callbacks.json) |
| OR-12 | Test out-of-order payment events and verify that confirmed orders do not incorrectly return to an unpaid state. | Late event cannot undo payment | PASS | HTTPS test with QA-signed Razorpay Test Mode data. {"late":200,"state":"paid","order":"confirmed"} | [public-callbacks.json](test-results/public-callbacks.json) |
| OR-13 | Verify that all payment events are stored in MongoDB for auditing. | Accepted events are auditable | PASS | Verification audit record | [journey.json](test-results/journey.json) |
| OR-14 | Verify that order history uses server-side pagination. | Correct page slice and total | PASS | 12 seeded historical orders, page 2 QA-ORDER-5, oldest QA-ORDER-11, filtered 1 | [api.json](test-results/api.json) |
| OR-15 | Test sorting by newest, oldest and other supported options. | Dates sort both ways | PASS | 12 seeded historical orders, page 2 QA-ORDER-5, oldest QA-ORDER-11, filtered 1 | [api.json](test-results/api.json) |
| OR-16 | Test filtering by order status, payment method and date range. | Only matching orders returned | PASS | 12 seeded historical orders, page 2 QA-ORDER-5, oldest QA-ORDER-11, filtered 1 | [api.json](test-results/api.json) |
| OR-17 | Verify complete order details, product variants, quantities, historical prices, payment information, invoice number and delivery address. | Snapshot includes variant and invoice | PASS | Verified saved variant, INR amount, UPI, address, invoice | [api.json](test-results/api.json) |
| OR-18 | Verify the order delivery timeline and status transitions. | Timeline reaches delivery | PASS | All four fulfillment transitions | [api.json](test-results/api.json) |
| OR-19 | Download a PDF invoice and inspect its contents, totals, invoice number and product information. | Readable correct invoice | PASS | ["Breton crew tee","QA-INV-0","Total: INR 779.00","Qty 1","Both extracts match after repricing."] | [invoice.json](test-results/invoice.json) |
| OR-20 | Reorder a previously purchased order and verify that available products and variants are added correctly. | Available variant added | PASS | Reordered historical variant | [api.json](test-results/api.json) |
| OR-21 | Reorder products with changed prices or unavailable stock and verify proper warnings. | Warnings identify repriced and unavailable lines | PASS | Price warning and unavailable warning | [api.json](test-results/api.json) |
| OR-22 | Request cancellation for an eligible order and verify the backend status update. | Eligible order cancelled | PASS | Eligible cancellation recorded | [api.json](test-results/api.json) |
| OR-23 | Attempt to cancel an ineligible order and verify that the request is rejected. | Delivered cancellation refused | PASS | Delivered cancellation refused, return requested | [api.json](test-results/api.json) |
| OR-24 | Request a return for an eligible delivered order and verify the return workflow. | Delivered return accepted | PASS | Delivered cancellation refused, return requested | [api.json](test-results/api.json) |
| OR-25 | Attempt an invalid return and verify rejection. | Premature return refused | PASS | Return before delivery refused | [api.json](test-results/api.json) |
| OR-26 | Change a product's current price and verify that historical orders and invoices remain unchanged. | Snapshot and invoice unchanged | PASS | ["Breton crew tee","QA-INV-0","Total: INR 779.00","Qty 1","Both extracts match after repricing."] | [invoice.json](test-results/invoice.json) |
| OR-27 | Verify that users cannot access another user's orders, invoices or payment records. | Other account sees no records | PASS | Order, invoice and payment status each returned 404 | [api.json](test-results/api.json) |

## 5. Shopping bag

Stocked variants, signed-in clients and editor.

[cartService.js](backend/services/cartService.js) · [Bagroutes.js](backend/routes/Bagroutes.js) · [bag.tsx](frontend/app/(tabs)/bag.tsx)

| ID | Steps | Expected | Status | Observed | Evidence |
|---|---|---|---|---|---|
| SC-01 | Add a product with a selected size and colour to the shopping bag. | Correct variant and snapshot | PASS | Stored variant XS Striped server price 77900 | [api.json](test-results/api.json) |
| SC-02 | Add the same product variant again and verify that the quantity updates without creating duplicate entries. | One row with combined quantity | PASS | Concurrent additions, one row quantity 3 | [api.json](test-results/api.json) |
| SC-03 | Add the same product with a different size or colour and verify that it creates a distinct cart item. | Separate variant row | PASS | Separate variant row | [api.json](test-results/api.json) |
| SC-04 | Increase and decrease product quantities. | Quantity reflects both operations | PASS | 3 to 4 to 2 | [api.json](test-results/api.json) |
| SC-05 | Remove a product and verify that totals update correctly. | Total recomputed | PASS | Last active row removed | [api.json](test-results/api.json) |
| SC-06 | Move a product to Save for Later and verify that size, colour and quantity are preserved. | Preserve variant and count | PASS | Saved three units excluded from subtotal | [api.json](test-results/api.json) |
| SC-07 | Move the saved product back to the active bag and verify that duplicate items are not created. | One active row on restore | PASS | Restore preserves quantities | [api.json](test-results/api.json) |
| SC-08 | Verify that saved products do not contribute to checkout totals. | Only active items count | PASS | Saved three units excluded from subtotal | [api.json](test-results/api.json) |
| SC-09 | Restart the application and backend and verify that cart data persists in MongoDB. | Bag survives restart | PASS | Fresh login after Express restart retained cart, history, wishlist, dark theme and muted promotions | [api.json](test-results/api.json) |
| SC-10 | Log into the same account on two devices and verify real-time cart synchronization. | Second browser updates automatically | PASS | Second browser live bag true | [browser.json](test-results/browser.json) |
| SC-11 | Simultaneously add the same product variant from both devices and verify correct quantities without duplicates. | Two adds, one row | PASS | {"responses":[200,200],"rows":1,"quantity":2} | [extra.json](test-results/extra.json) |
| SC-12 | Simultaneously update and remove items and verify deterministic, consistent backend behaviour. | No stale write replaces winner | PASS | One update or delete succeeded. The competing request returned 404. | [api.json](test-results/api.json) |
| SC-13 | Attempt to add a quantity exceeding available stock and verify rejection. | Excess quantity refused | PASS | {"types":["stock","price"],"payable":0,"checkout":409} | [api.json](test-results/api.json) |
| SC-14 | Reduce product stock after adding it to the cart and verify that checkout detects the change. | Shortfall flagged | PASS | {"types":["stock","price"],"payable":0,"checkout":409} | [api.json](test-results/api.json) |
| SC-15 | Change a product price after adding it to the cart and verify that the user receives a price-change warning. | Quote contains price warning | PASS | {"types":["stock","price"],"payable":0,"checkout":409} | [api.json](test-results/api.json) |
| SC-16 | Mark a cart product as unavailable and verify that checkout prevents its purchase. | Unavailable line cannot be paid | PASS | {"types":["stock","price"],"payable":0,"checkout":409} | [api.json](test-results/api.json) |
| SC-17 | Modify frontend-generated prices or checkout totals and verify that the backend rejects or ignores manipulated values. | Server price wins | PASS | Stored variant XS Striped server price 77900 | [api.json](test-results/api.json) |
| SC-18 | Verify that successful payment updates inventory exactly once and removes only purchased cart items. | One inventory change, purchased lines cleared | PASS | Bag cleared and stock delta 2 | [journey.json](test-results/journey.json) |
| SC-19 | Verify that failed payments do not incorrectly clear the shopping bag. | Failed attempt leaves quantities | PASS | Remaining quantity 2 | [decline.json](test-results/decline.json) |
| SC-20 | Test network interruption and verify that optimistic UI updates recover correctly. | Rollback and controls recover | PASS | Interrupted quantity request, qty one, control enabled | [browser.json](test-results/browser.json) |
| SC-21 | Verify that one user cannot modify another user's shopping bag or saved items. | Other account cannot remove row | PASS | Other shopper delete 409 | [api.json](test-results/api.json) |

## 6. Recommendations

Fresh accounts, controlled activity and 108 products.

[recommendationService.js](backend/services/recommendationService.js) · [useSync.ts](frontend/hooks/useSync.ts) · [Product.js](backend/models/Product.js)

| ID | Steps | Expected | Status | Observed | Evidence |
|---|---|---|---|---|---|
| RC-01 | Create a new account without browsing history and verify that popular or best-selling products are recommended. | Popular cold start | PASS | {"cold":["kids","accessories","sportswear","ethnic","beauty"]} | [api.json](test-results/api.json) |
| RC-02 | Browse several men's clothing products and verify that relevant men's fashion recommendations increase. | Men rise in ranking | PASS | {"before":["kids","accessories","sportswear","ethnic","beauty"],"after":["men","men","men","men","men"]} | [api.json](test-results/api.json) |
| RC-03 | Browse women's clothing products using another account and verify that its recommendations differ. | Women rise independently | PASS | {"before":["kids","accessories","sportswear","ethnic","beauty"],"after":["women","women","women","women","women"]} | [api.json](test-results/api.json) |
| RC-04 | Add products from a specific category to the wishlist and verify recommendation changes. | Wished category gains positions | PASS | {"kidsBefore":3,"kidsAfter":9} | [api.json](test-results/api.json) |
| RC-05 | Complete a test purchase and verify that purchase-related interests influence recommendations. | Paid category gains positions | PASS | {"before":["kids-6","accessories-11","sportswear-5","ethnic-10","beauty-4"],"after":["accessories-11","accessories-9","accessories-7","accessories-5","accessories-12"]} | [payment.json](test-results/payment.json) |
| RC-06 | Update favourite categories and verify that relevant products are prioritized. | Favourites prioritized | PASS | ["kids","kids","kids","kids","kids"] | [api.json](test-results/api.json) |
| RC-07 | Verify that trending and popular products influence recommendation ranking. | Popularity and sales influence first result | PASS | {"cold":["kids","accessories","sportswear","ethnic","beauty"]} | [api.json](test-results/api.json) |
| RC-08 | View 60 different products and verify that the browsing history retains only the latest 50 unique products. | 50 stored after 60 | PASS | {"stored":50,"displayed":20,"first":"beauty-1"} | [api.json](test-results/api.json) |
| RC-09 | Reopen previously viewed products and verify duplicate prevention and correct timestamp ordering. | One fresh row per product | PASS | {"stored":50,"displayed":20,"first":"beauty-1"} | [api.json](test-results/api.json) |
| RC-10 | Verify that the Recently Viewed section displays only the latest 20 products while the recommendation system can use the latest 50 browsing records. | 20 displayed from 50 | PASS | {"stored":50,"displayed":20,"first":"beauty-1"} | [api.json](test-results/api.json) |
| RC-11 | Mark a recommended product as out of stock and verify that it is excluded. | No sold-out result | PASS | Filtered two products. Unique count 20 | [api.json](test-results/api.json) |
| RC-12 | Mark a product as inactive and verify that it is excluded. | No inactive result | PASS | Filtered two products. Unique count 20 | [api.json](test-results/api.json) |
| RC-13 | Verify that recently purchased products are excluded according to the configured purchase-history period. | No recent purchase | PASS | Purchased item excluded from both lists | [journey.json](test-results/journey.json) |
| RC-14 | Verify that recommendations contain no duplicate products. | Unique IDs | PASS | Filtered two products. Unique count 20 | [api.json](test-results/api.json) |
| RC-15 | Verify that recommendations refresh automatically after relevant browsing, wishlist and purchase interactions. | Observer refetches without reload | PASS | {"purchase":true,"wishlist":true,"browse":true,"responses":[["kids-6","accessories-11","sportswear-5","ethnic-10","beauty-4"],["accessories-11","accessories-9","accessories-7","accessories-5","accessories-12"],["kids-6","kids-4","kids-2","kids-11","kids-9"],["men-10","men-8","men-6","men-4","men-2"],["men-10","men-8","men-6","men-4","men-2"],["men-10","men-8","men-6","men-4","men-2"],["men-10","men-8","men-6","men-4","men-2"]]} | [payment.json](test-results/payment.json) |
| RC-16 | Verify that recommendations are isolated between different user accounts. | Distinct results per shopper | PASS | {"before":["kids","accessories","sportswear","ethnic","beauty"],"after":["women","women","women","women","women"]} | [api.json](test-results/api.json) |
| RC-17 | Measure recommendation API response times under repeated requests. | Bounded repeated requests measured | PASS | 12 calls, mean 319 ms, median 316.5 ms, p95 353 ms | [performance.json](test-results/performance.json) |
| RC-18 | Inspect MongoDB query execution plans, indexes and unnecessary database calls. | Indexed candidate lists | PASS | [{"examined":41,"keys":41,"returned":40,"indexed":true},{"examined":41,"keys":41,"returned":40,"indexed":true}] | [performance.json](test-results/performance.json) |
| RC-19 | Verify that any recommendation cache is correctly invalidated after relevant product or user activity changes. | Catalogue edits invalidate queries | PASS | Authenticated Socket.IO catalogue invalidation true | [api.json](test-results/api.json) |
| RC-20 | Verify graceful fallback when personalized recommendation data is insufficient. | Full fallback without signals | PASS | {"cold":["kids","accessories","sportswear","ethnic","beauty"]} | [api.json](test-results/api.json) |
