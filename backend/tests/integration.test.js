jest.mock('../config/razorpay', () => ({ razorpay: jest.fn() }));
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const request = require('supertest');
const crypto = require('node:crypto');
const http = require('node:http');
const { io: clientSocket } = require('socket.io-client');
process.env.JWT_SECRET = 'test-access-secret-for-integration-only-123456';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-for-integration-only-12345';
process.env.RAZORPAY_WEBHOOK_SECRET = 'test-webhook-secret';
const { createApp } = require('../app');
const { configureSockets } = require('../sockets');
const User = require('../models/User');
const Product = require('../models/Product');
const Category = require('../models/Category');
const ProductActivity = require('../models/ProductActivity');
const Order = require('../models/Order');
const PaymentEvent = require('../models/PaymentEvent');
const Notification = require('../models/Notification');
const DeviceToken = require('../models/DeviceToken');
const Bag = require('../models/Bag');
const { mergeActivity } = require('../services/activityService');
const { createCheckout, processPayment, checkDecline, expireReservations, verifySignature } = require('../services/paymentService');
const { processNotifications, processReceipts, enqueue } = require('../services/notificationService');
const { abandonedCarts } = require('../jobs');
let repl, app, server, sockets, token, user, products, category, address;
const key = () => crypto.randomUUID();
const authed = (method, path) => request(app)[method](`/api/v1${path}`).set('Authorization', `Bearer ${token}`);
beforeAll(async () => {
  repl = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(repl.getUri());
  app = createApp(); server = http.createServer(app); sockets = configureSockets(server, ['http://localhost:8081']);
  await new Promise(resolve => server.listen(0, resolve));
  for (const model of Object.values(mongoose.models)) await model.init();
  const registered = await request(app).post('/api/v1/auth/register').send({ fullName: 'Test Shopper', email: 'shopper@example.com', password: 'correct-horse-1234' });
  expect(registered.status).toBe(200); token = registered.body.data.accessToken; user = registered.body.data.user;
  category = await Category.create({ name: 'Women', slug: 'women' });
  products = await Product.insertMany(Array.from({ length: 55 }, (_, i) => ({
    slug: `product-${i}`, name: `Linen shirt ${i}`, brand: 'Velora', category: category._id,
    price: 100000, originalPrice: 120000, images: ['https://example.com/item.jpg'],
    variants: [{ sku: `SKU-${i}-S`, size: 'S', color: 'Ink', stock: 20 }, { sku: `SKU-${i}-M`, size: 'M', color: 'Ink', stock: 20 }],
    popularity: i
  })));
  const response = await authed('post', '/addresses').send({ recipientName: 'Test Shopper', phone: '9876543210', line1: '123 Example Street', city: 'Pune', state: 'Maharashtra', postalCode: '411001', isDefault: true });
  expect(response.status).toBe(201); address = response.body.data;
});
afterAll(async () => { sockets?.close(); server?.close(); await mongoose.disconnect(); await repl?.stop(); });

test('Vercel maintenance requires the cron secret and runs once across concurrent instances', async () => {
  const original = process.env.CRON_SECRET;
  const instance = createApp({ initialize: async () => {} });
  try {
    delete process.env.CRON_SECRET;
    await request(instance).get('/api/maintenance').expect(401);
    process.env.CRON_SECRET = key();
    await request(instance).get('/api/maintenance').set('Authorization', 'Bearer wrong').expect(401);
    const run = () => request(instance).get('/api/maintenance')
      .set('Authorization', 'Bearer ' + process.env.CRON_SECRET).expect(200);
    const results = await Promise.all([run(), run(), run()]);
    expect(results.filter(r => r.body.ran)).toHaveLength(1);
    await mongoose.connection.collection('job_leases').updateOne({ _id: 'maintenance' }, { $set: { until: new Date(0) } });
    expect((await run()).body.ran).toBe(true);
  } finally {
    if (original === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = original;
  }
});

test('invalid JSON never echoes submitted fragments', async () => {
  const result = await request(app).post('/api/v1/auth/register').type('json').send('{"email":"private-example" ');
  expect(result.status).toBe(400);
  expect(result.body).toEqual({ error: { message: 'Invalid JSON' } });
});

test('authentication, duplicate email, password privacy, invalid credentials and ownership', async () => {
  expect((await authed('get', '/auth/me')).body.data.passwordHash).toBeUndefined();
  expect((await request(app).post('/api/v1/auth/login').send({ email: 'shopper@example.com', password: 'wrong-password' })).status).toBe(401);
  expect((await request(app).post('/api/v1/auth/register').send({ fullName: 'Duplicate', email: 'shopper@example.com', password: 'correct-horse-1234' })).status).toBe(409);
  expect((await request(app).get('/api/v1/bag')).status).toBe(401);
  expect((await authed('patch', `/admin/products/${products[0]._id}`).send({ price: 1 })).status).toBe(403);
});
test('catalogue pagination, search, category/price/size filters, invalid ID', async () => {
  const list = await request(app).get('/api/v1/products?limit=10&page=2');
  expect(list.body.data).toHaveLength(10); expect(list.body.meta.total).toBe(55);
  const search = await request(app).get(`/api/v1/products/search?q=linen&category=${category._id}&size=S&maxPrice=110000`);
  expect(search.body.meta.total).toBe(55);
  expect((await request(app).get('/api/v1/products/invalid')).status).toBe(400);
  expect((await request(app).get('/api/v1/products?minPrice=-1')).status).toBe(400);
});
test('activity merge keeps latest timestamp, 50 unique records, latest 20 and repeated merge is safe', async () => {
  const records = products.map((p, i) => ({ productId: String(p._id), viewedAt: new Date(Date.now() - (55 - i) * 1000).toISOString() }));
  await mergeActivity(user._id, records);
  await mergeActivity(user._id, records.slice(5));
  expect(await ProductActivity.countDocuments({ userId: user._id })).toBe(50);
  let recent = await authed('get', '/activity/recently-viewed');
  expect(recent.body.data).toHaveLength(20);
  expect(recent.body.data[0]._id).toBe(String(products[54]._id));
  await authed('post', '/activity/view').send({ productId: String(products[10]._id) });
  recent = await authed('get', '/activity/recently-viewed');
  expect(recent.body.data[0]._id).toBe(String(products[10]._id));
  expect(new Set(recent.body.data.map(p => p._id)).size).toBe(20);
  await Product.updateOne({ _id: products[10]._id }, { active: false });
  expect((await authed('get', '/activity/recently-viewed')).body.data).toHaveLength(20);
  await Product.updateOne({ _id: products[10]._id }, { active: true });
});
test('theme version conflict and server restoration', async () => {
  expect((await authed('get', '/preferences')).body.data.theme).toBe('system');
  expect((await authed('patch', '/preferences/theme').send({ theme: 'dark', version: 0 })).status).toBe(200);
  expect((await authed('patch', '/preferences/theme').send({ theme: 'light', version: 0 })).status).toBe(409);
  expect((await authed('get', '/preferences')).body.data.theme).toBe('dark');
});
test('two authenticated sockets receive private activity changes; unauthenticated socket rejected', async () => {
  const url = `http://localhost:${server.address().port}`;
  const first = clientSocket(url, { auth: { token }, transports: ['websocket'] });
  const second = clientSocket(url, { auth: { token }, transports: ['websocket'] });
  try {
    await Promise.all([first, second].map(socket => new Promise((resolve, reject) => { socket.once('connect', resolve); socket.once('connect_error', reject); })));
    const updates = Promise.all([first, second].map(socket => new Promise(resolve => socket.once('activity:updated', resolve))));
    await authed('post', '/activity/view').send({ productId: String(products[11]._id) });
    await updates;
    const bad = clientSocket(url, { auth: { token: 'invalid' }, reconnection: false });
    await new Promise(resolve => bad.once('connect_error', () => { bad.disconnect(); resolve(); }));
  } finally { first.disconnect(); second.disconnect(); }
});
test('cart idempotency, variants, save/restore, optimistic version conflict, price/stock validation', async () => {
  const input = { productId: String(products[0]._id), variantId: String(products[0].variants[0]._id), quantity: 1 };
  const requestId = key();
  const first = await authed('post', '/bag/items').set('Idempotency-Key', requestId).send(input);
  expect(first.status).toBe(200);
  expect((await authed('post', '/bag/items').set('Idempotency-Key', requestId).send(input)).body.data.quantity).toBe(1);
  const added = await authed('post', '/bag/items').set('Idempotency-Key', key()).send(input);
  expect(added.body.data.quantity).toBe(2);
  await authed('post', '/bag/items').set('Idempotency-Key', key()).send({ ...input, variantId: String(products[0].variants[1]._id) });
  expect(await Bag.countDocuments({ userId: user._id })).toBe(2);
  const saved = await authed('post', `/bag/items/${added.body.data._id}/save`).set('Idempotency-Key', key()).send({ version: added.body.data.version });
  expect(saved.body.data.itemState).toBe('saved'); expect(saved.body.data.selectedSize).toBe('S');
  const quote = (await authed('post', '/bag/validate')).body.data;
  expect(quote.totals.subtotal).toBe(120000);
  await authed('post', `/bag/items/${saved.body.data._id}/restore`).set('Idempotency-Key', key()).send({ version: saved.body.data.version });
  expect((await authed('patch', `/bag/items/${saved.body.data._id}`).set('Idempotency-Key', key()).send({ quantity: 3, version: 0 })).status).toBe(409);
  await Product.updateOne({ _id: products[0]._id }, { price: 90000 });
  expect((await authed('post', '/bag/validate')).body.data.issues.some(i => i.type === 'price')).toBe(true);
  expect((await authed('post', '/bag/items').set('Idempotency-Key', key()).send({ ...input, quantity: 0 })).status).toBe(400);
});
test('concurrent additions serialize without duplicate rows and merge retry is safe', async () => {
  const input = { productId: String(products[1]._id), variantId: String(products[1].variants[0]._id), quantity: 1 };
  const responses = await Promise.all(Array.from({ length: 4 }, () => authed('post', '/bag/items').set('Idempotency-Key', key()).send(input)));
  expect(responses.every(r => r.status === 200)).toBe(true);
  expect((await Bag.findOne({ userId: user._id, productId: products[1]._id })).quantity).toBe(4);
  const mergeKey = key();
  await authed('post', '/bag/merge').set('Idempotency-Key', mergeKey).send({ items: [input] });
  await authed('post', '/bag/merge').set('Idempotency-Key', mergeKey).send({ items: [input] });
  expect((await Bag.findOne({ userId: user._id, productId: products[1]._id })).quantity).toBe(5);
});
let paidOrder;
test('transactional checkout, duplicate capture, totals, snapshots, stock and purchase exclusion', async () => {
  const quote = (await authed('post', '/bag/validate')).body.data;
  const provider = { orders: { create: jest.fn(async input => ({ ...input, id: 'order_test_1' })) } };
  const requestId = key();
  const checkout = await createCheckout(user._id, { addressId: address._id, quoteToken: quote.quoteToken, acceptPriceChanges: true }, requestId, provider);
  expect(checkout.totalAmount).toBe(quote.totals.totalAmount);
  await createCheckout(user._id, { addressId: address._id, quoteToken: quote.quoteToken }, requestId, provider);
  expect(provider.orders.create).toHaveBeenCalledTimes(1);
  const entity = { id: 'pay_test_1', method: 'upi', order_id: checkout.razorpayOrderId, amount: checkout.totalAmount, currency: 'INR', status: 'captured' };
  await expect(processPayment({ ...entity, amount: 1 }, 'bad-amount')).rejects.toThrow('mismatch');
  const declined = { ...entity, id:'declined-1', status:'failed' };
  provider.orders.fetchPayments = jest.fn(async () => ({ items: [declined] }));
  await expect(checkDecline(new mongoose.Types.ObjectId(), checkout._id, provider)).rejects.toThrow('Order not found');
  expect(provider.orders.fetchPayments).not.toHaveBeenCalled();
  provider.orders.fetchPayments.mockResolvedValueOnce({ items: [entity] });
  await checkDecline(user._id, checkout._id, provider);
  expect(await Notification.countDocuments({category:'payment_failure'})).toBe(0);
  await checkDecline(user._id, checkout._id, provider);
  expect(await Notification.countDocuments({eventId:'payment-failed:declined-1'})).toBe(1);
  await processPayment(declined, 'declined-hook', 'payment.failed');
  await processPayment(declined, 'declined-retry', 'payment.failed');
  expect(await Notification.countDocuments({eventId:'payment-failed:declined-1'})).toBe(1);
  expect((await Order.findById(checkout._id)).paymentStatus).toBe('pending');
  paidOrder = await processPayment(entity, 'capture-1');
  await processPayment(entity, 'capture-1'); await processPayment(entity, 'verify:pay_test_1');
  expect(await PaymentEvent.countDocuments({ paymentId: 'pay_test_1' })).toBe(2);
  expect(await Bag.countDocuments({ userId: user._id })).toBe(0);
  expect((await Product.findById(products[1]._id)).variants[0].stock).toBe(15);
  expect(await Notification.countDocuments({ userId: user._id, category: 'order_confirmation' })).toBe(1);
  expect(await Notification.countDocuments({ userId: user._id, category: 'payment_success' })).toBe(1);
  await processPayment({ ...entity, id:'stale-failure', status:'failed' }, 'late-decline', 'payment.failed');
  expect(await Notification.countDocuments({eventId:'payment-failed:stale-failure'})).toBe(0);
  await Product.updateOne({ _id: products[0]._id }, { price: 50000 });
  expect((await Order.findById(paidOrder._id)).items[0].unitPrice).not.toBe(50000);
  await mergeActivity(user._id, [{ productId: String(products[0]._id), viewedAt: new Date().toISOString() }]);
  const continuing = await authed('get', '/activity/continue-shopping');
  expect(continuing.body.data.some(p => p._id === String(products[0]._id))).toBe(false);
});
test('webhook raw-body signature, duplicate delivery and invalid payment verification', async () => {
  const event = { event: 'payment.captured', payload: { payment: { entity: { id: 'pay_test_1', order_id: 'order_test_1', amount: paidOrder.totalAmount, currency: 'INR', status: 'captured' } } } };
  const raw = JSON.stringify(event);
  const signature = crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET).update(raw).digest('hex');
  expect(verifySignature(raw, signature, process.env.RAZORPAY_WEBHOOK_SECRET)).toBe(true);
  expect((await request(app).post('/api/v1/payments/webhook').set('Content-Type', 'application/json').set('x-razorpay-signature', '0'.repeat(64)).send(raw)).status).toBe(400);
  for (let i = 0; i < 2; i++) expect((await request(app).post('/api/v1/payments/webhook').set('Content-Type', 'application/json').set('x-razorpay-signature', signature).set('x-razorpay-event-id', 'webhook-1').send(raw)).status).toBe(200);
  expect(await PaymentEvent.countDocuments({ eventId: 'webhook-1' })).toBe(1);
  const authorized = JSON.stringify({ event: 'payment.authorized', payload: { payment: { entity: { ...event.payload.payment.entity, status: 'authorized' } } } });
  const proof = crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET).update(authorized).digest('hex');
  for (let i = 0; i < 2; i++) await request(app).post('/api/v1/payments/webhook')
    .set('Content-Type', 'application/json').set('x-razorpay-signature', proof)
    .set('x-razorpay-event-id', 'auth-audit').send(authorized).expect(200);
  expect(await PaymentEvent.countDocuments({ eventType: 'payment.authorized' })).toBe(1);
  expect((await authed('post', '/payments/verify').send({ razorpay_order_id: 'order_test_1', razorpay_payment_id: 'pay_test_1', razorpay_signature: '0'.repeat(64) })).status).toBe(400);
});
test('order pagination, invoice PDF, reorder, cancellation and invalid return', async () => {
  const history = await authed('get', '/orders?limit=1&status=confirmed&paymentMethod=razorpay');
  expect(history.body.meta.total).toBe(1);
  expect((await authed('get', '/orders?paymentMethod=upi')).body.meta.total).toBe(1);
  expect((await authed('get', '/orders?paymentMethod=card')).body.meta.total).toBe(0);
  const pdf = await authed('get', `/orders/${paidOrder._id}/invoice`);
  expect(pdf.status).toBe(200); expect(pdf.headers['content-type']).toContain('application/pdf');
  expect(pdf.body.subarray(0, 4).toString()).toBe('%PDF');
  expect((await authed('post', `/orders/${paidOrder._id}/reorder`).set('Idempotency-Key', key())).status).toBe(200);
  expect((await authed('post', `/orders/${paidOrder._id}/return`).send({ reason: 'Wrong size selected' })).status).toBe(409);
  const cancel = await authed('post', `/orders/${paidOrder._id}/cancel`).send({ reason: 'Ordered wrong size' });
  expect(cancel.body.data.orderStatus).toBe('cancelled'); expect(cancel.body.data.paymentStatus).toBe('refund_pending');
  expect((await authed('post', `/orders/${paidOrder._id}/cancel`).send({ reason: 'Ordered wrong size' })).status).toBe(200);
});
test('inbox deletion is private, idempotent and prevents queued delivery or event replay', async () => {
  const payload = { category: 'promotion', title: 'Offer', message: 'New offer' };
  const before = (await authed('get', '/notifications')).body.meta.unread;
  const notice = await enqueue(user._id, 'offer:delete', payload);
  const other = await enqueue(new mongoose.Types.ObjectId(), 'offer:delete', payload);
  await enqueue(user._id, 'payment-expired:legacy', { ...payload, category: 'payment_failure' });
  expect((await authed('get', '/notifications')).body.meta.unread).toBe(before + 1);
  for (const row of [notice, notice, other]) {
    expect((await authed('delete', `/notifications/${row._id}`)).status).toBe(204);
  }
  expect((await Notification.findById(other._id)).deletedAt).toBeFalsy();
  await enqueue(user._id, 'offer:delete', payload);
  expect((await authed('get', '/notifications')).body.meta.unread).toBe(before);
  await processNotifications();
  expect((await Notification.findById(notice._id)).attempts).toBe(0);
});
test('reservation expiration restores stock; late captured payment enters reconciliation', async () => {
  const quote = (await authed('post', '/bag/validate')).body.data;
  const order = await createCheckout(user._id, { addressId: address._id, quoteToken: quote.quoteToken, acceptPriceChanges: true }, key(), { orders: { create: async input => ({ ...input, id: 'order_expired' }) } });
  await Order.updateOne({ _id: order._id }, { expiresAt: new Date(0) });
  await expireReservations();
  expect(await Notification.countDocuments({ relatedEntityId: String(order._id), category:'payment_failure', title:'Payment window closed' })).toBe(0);
  const late = await processPayment({ id: 'pay_late', order_id: 'order_expired', amount: order.totalAmount, currency: 'INR', status: 'captured' }, 'late');
  expect(late.paymentStatus).toBe('refund_pending'); expect(late.allocation).toBe('released');
});
test('recommendations: cold start, favourite categories, availability, purchased exclusion and timing', async () => {
  await Product.updateOne({ _id: products[54]._id }, { 'variants.$[].stock': 0 });
  const guest = await request(app).get('/api/v1/recommendations');
  expect(guest.body.data.length).toBeGreaterThan(0); expect(guest.body.meta.personalized).toBe(false);
  await authed('patch', '/auth/me').send({ favouriteCategories: [String(category._id)] });
  await Order.updateOne({ _id: paidOrder._id }, { paymentStatus: 'paid' });
  const response = await authed('get', '/recommendations');
  expect(response.body.meta.personalized).toBe(true);
  expect(response.body.data.every(p => p.variants.some(v => v.stock > 0))).toBe(true);
  expect(response.body.data.some(p => p._id === String(products[0]._id))).toBe(false);
  expect(new Set(response.body.data.map(p => p._id)).size).toBe(response.body.data.length);
  console.log(`Recommendation query: ${response.body.meta.durationMs}ms`);
});
test('notifications: registration, preference suppression, invalid token, receipt and duplicate prevention', async () => {
  const device = await authed('post', '/notifications/devices').send({ token: 'ExponentPushToken[test-device]', platform: 'android' });
  expect(device.status).toBe(200);
  await authed('post', '/notifications/devices').send({ token: 'ExponentPushToken[test-device]', platform: 'android' });
  expect(await DeviceToken.countDocuments()).toBe(1);
  expect((await authed('post', '/notifications/devices').send({ token: 'bad', platform: 'android' })).status).toBe(400);
  await authed('patch', '/notifications/preferences').send({ categories: { promotion: false } });
  await enqueue(user._id, 'promo-test', { category: 'promotion', title: 'Sale', message: 'New collection' });
  await enqueue(user._id, 'promo-test', { category: 'promotion', title: 'Sale', message: 'New collection' });
  await enqueue(user._id, 'receipt-test', { category: 'shipped', title: 'Shipped', message: 'On the way' });
  const client = {
    chunkPushNotifications: messages => [messages], sendPushNotificationsAsync: async messages => messages.map(() => ({ status: 'ok', id: 'ticket-1' })),
    chunkPushNotificationReceiptIds: ids => [ids], getPushNotificationReceiptsAsync: async () => ({ 'ticket-1': { status: 'error', details: { error: 'DeviceNotRegistered' } } })
  };
  await processNotifications(client);
  expect((await Notification.findOne({ eventId: 'promo-test' })).status).toBe('suppressed');
  const sent = await Notification.findOne({ eventId: 'receipt-test' });
  expect(sent.deliveries[0].token).toMatch(/^[a-f0-9]{64}$/);
  expect((await DeviceToken.findOne()).token).toBe(sent.deliveries[0].token);
  await authed('delete', '/notifications/' + sent._id);
  await Notification.updateMany({ status: 'submitted' }, { updatedAt: new Date(Date.now() - 20 * 60000) }, { timestamps: false });
  await processReceipts(client);
  const checked = await Notification.findById(sent._id);
  expect(checked.status).toBe('failed');
  expect(checked.deliveries[0].submittedAt).toBeInstanceOf(Date);
  expect(checked.deliveries[0].receiptAt).toBeInstanceOf(Date);
  expect(checked.deliveries[0].error).toBe('DeviceNotRegistered');
  expect(await DeviceToken.countDocuments()).toBe(0);
  expect(await Notification.countDocuments({ eventId: 'promo-test' })).toBe(1);
  expect((await authed('get','/notifications')).body.data.some(n => n.title === 'Sale')).toBe(false);
});
test('admin price drop/restock events and abandoned-cart reminder deduplication', async () => {
  await authed('post', '/wishlist').send({ productId: String(products[54]._id) });
  await User.updateOne({ _id: user._id }, { role: 'admin' });
  const changed = await authed('patch', `/admin/products/${products[54]._id}`).send({ price: 80000, variants: [{ variantId: String(products[54].variants[0]._id), stock: 5 }] });
  expect(changed.status).toBe(200);
  expect(await Notification.countDocuments({ category: 'price_drop' })).toBe(1);
  expect(await Notification.countDocuments({ category: 'back_in_stock' })).toBe(1);
  await Order.collection.updateMany({ userId: new mongoose.Types.ObjectId(user._id) }, { $set: { createdAt: new Date(0) } });
  await Bag.updateMany({ userId: user._id }, { updatedAt: new Date(Date.now() - 48 * 3600000) }, { timestamps: false });
  await abandonedCarts(); await abandonedCarts();
  expect(await Notification.countDocuments({ category: 'abandoned_cart' })).toBe(1);
});

test('refresh rotation, logout revocation and account ownership', async () => {
  const login = await request(app).post('/api/v1/auth/login').send({ email: 'shopper@example.com', password: 'correct-horse-1234' });
  const original = login.body.data;
  const refreshed = await request(app).post('/api/v1/auth/refresh').send({ refreshToken: original.refreshToken });
  expect(refreshed.status).toBe(200);
  expect((await request(app).post('/api/v1/auth/refresh').send({ refreshToken: original.refreshToken })).status).toBe(401);
  const other = await request(app).post('/api/v1/auth/register').send({ fullName: 'Another Shopper', email: 'another@example.com', password: 'another-password-1234' });
  expect((await request(app).get(`/api/v1/orders/${paidOrder._id}/invoice`).set('Authorization', `Bearer ${other.body.data.accessToken}`)).status).toBe(404);
  await request(app).post('/api/v1/auth/logout').set('Authorization', `Bearer ${refreshed.body.data.accessToken}`);
  expect((await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${refreshed.body.data.accessToken}`)).status).toBe(401);
});

test('fulfillment transitions, eligible return and duplicate received-return inventory protection', async () => {
  await Order.updateOne({ _id: paidOrder._id }, { orderStatus: 'confirmed', paymentStatus: 'paid', allocation: 'committed' });
  expect((await authed('patch', `/admin/orders/${paidOrder._id}/status`).send({ status: 'delivered' })).status).toBe(409);
  for (const status of ['processing', 'shipped', 'out_for_delivery', 'delivered']) {
    expect((await authed('patch', `/admin/orders/${paidOrder._id}/status`).send({ status })).status).toBe(200);
  }
  expect((await authed('post', `/orders/${paidOrder._id}/return`).send({ reason: 'The fit is not suitable' })).body.data.orderStatus).toBe('return_requested');
  expect((await authed('post', `/orders/${paidOrder._id}/return`).send({ reason: 'The fit is not suitable' })).status).toBe(200);
  expect((await authed('patch', `/admin/orders/${paidOrder._id}/status`).send({ status: 'returned' })).status).toBe(200);
  const before = (await Product.findById(products[1]._id)).variants[0].stock;
  expect((await authed('patch', `/admin/orders/${paidOrder._id}/status`).send({ status: 'returned' })).status).toBe(409);
  expect((await Product.findById(products[1]._id)).variants[0].stock).toBe(before);
});

test('two concurrent checkouts cannot oversell the last unit', async () => {
  const product = products[40];
  await Product.updateOne({ _id: product._id }, { 'variants.0.stock': 1 });
  const buyer = await User.findOne({ email: 'another@example.com' });
  const addr = await require('../models/Address').create({ ...address, _id: undefined, userId: buyer._id });
  await Bag.deleteMany({ userId: { $in: [user._id, buyer._id] } });
  for (const uid of [user._id, buyer._id]) await Bag.create({ userId: uid, productId: product._id, variantId: product.variants[0]._id, quantity: 1, priceSnapshot: product.price });
  const { quote } = require('../services/cartService');
  const first = await quote(user._id); const second = await quote(buyer._id);
  const provider = { orders: { create: async input => ({ ...input, id: `order_${key()}` }) } };
  const results = await Promise.allSettled([
    createCheckout(user._id, { addressId: address._id, quoteToken: first.quoteToken }, key(), provider),
    createCheckout(buyer._id, { addressId: String(addr._id), quoteToken: second.quoteToken }, key(), provider)
  ]);
  expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1);
  expect((await Product.findById(product._id)).variants[0].stock).toBe(0);
});
test('transactional catalogue upgrade keeps referenced documents and repeat seed is a no-op',async()=>{
 const { seed }=require('../scripts/seed');
 const legacy=await Product.create({slug:'women-1',name:'Old',description:'Demonstration catalogue item. Photography is illustrative',category:category._id,images:['old'],price:79900,originalPrice:119900,demonstration:true,variants:[{sku:'VL-1-M',size:'M',color:'Ink',stock:2}]});
 const oldVariant=legacy.variants[0]._id;
 await seed();
 const updated=await Product.findById(legacy._id);
 expect(updated.name).toBe('Moto jacket');
 expect(updated.variants.id(oldVariant).stock).toBe(2);
 expect(await seed()).toEqual({products:0,categories:0});
 expect(await Product.countDocuments({demonstration:true})).toBe(108);
});

test('a disabled category stays suppressed after re-enabling, including pending rows', async () => {
  const change = enabled => authed('patch', '/notifications/preferences').send({categories:{promotion:enabled}}).expect(200);
  const data = {category:'promotion',title:'Offer',message:'Sale'};
  await change(true);
  const pending = await enqueue(user._id,'queued-before-mute',data);
  await change(false);
  const muted = await enqueue(user._id,'during-mute',data);
  await change(true);
  await enqueue(user._id,'during-mute',data);
  expect(await Notification.countDocuments({_id:{$in:[pending.id,muted.id]},status:'suppressed'})).toBe(2);
  await authed('patch','/notifications/'+muted.id+'/read').expect(404);
});

test('new offers reach the private socket, unread counts and mark-read stay in sync', async () => {
  const socket = clientSocket(`http://localhost:${server.address().port}`, { auth: { token }, transports: ['websocket'] });
  try {
    await new Promise((resolve, reject) => {socket.once('connect',resolve);socket.once('connect_error',reject);});
    await authed('patch','/notifications/preferences').send({categories:{promotion:true}});
    await authed('patch','/notifications/read-all');
    const row = await enqueue(user._id,'offer-events',{category:'promotion', title:'New offer', message:'A new collection is on sale.'});
    const event = new Promise(resolve => socket.on('notification:created', notice => {
      if(notice.id === String(row._id)) resolve(notice);
    }));
    await processNotifications({chunkPushNotifications: () => []});
    expect((await event).category).toBe('promotion');
    const inbox = await authed('get','/notifications?limit=1');
    expect(inbox.body.meta.unread).toBe(1);
    expect(inbox.body.data[0].deliveries).toBeUndefined();
    const read = new Promise(resolve=>socket.once('notification:read',resolve));
    await authed('patch',`/notifications/${row._id}/read`);
    await read;
    expect((await authed('get','/notifications')).body.meta.unread).toBe(0);
  } finally { socket.disconnect(); }
});

test('a stale removal cannot drop a newer quantity and sold out rows contribute nothing', async () => {
  const input = { productId: products[15].id, variantId: products[15].variants[0].id, quantity: 1 };
  await Bag.deleteMany({ userId: user._id });
  const row = (await authed('post','/bag/items').set('Idempotency-Key',key()).send(input).expect(200)).body.data;
  const path = '/bag/items/' + row._id;
  const updated = (await authed('patch',path).set('Idempotency-Key',key()).send({quantity:3, version:row.version}).expect(200)).body.data;
  await authed('delete',path).set('Idempotency-Key',key()).send({version:row.version}).expect(409);
  await authed('delete',path).set('Idempotency-Key',key()).expect(400);
  await Product.updateOne({_id:input.productId},{'variants.0.stock':0});
  const quote = (await authed('get','/bag')).body.data;
  expect(quote.items[0].quantity).toBe(3);
  expect(quote.totals.totalAmount).toBe(0);
  expect(quote.issues[0].type).toBe('stock');
  await authed('delete',path).set('Idempotency-Key',key()).send({version:updated.version}).expect(200);
});
test('recent purchase exclusion spans more than 100 orders', async () => {
  const owner = new mongoose.Types.ObjectId();
  const target = products[12]._id;
  await Product.updateOne({_id:target},{popularity:100000,active:true});
  await Order.insertMany(Array.from({length:101},(_,i)=>({
    userId:owner, paymentStatus:'paid', createdAt:new Date(Date.now()-i*60000),
    requestKey:key(),invoiceNumber:key(),orderNumber:key(),items:[{productId:i===100?target:products[13]._id}]
  })));
  const result = await require('../services/recommendationService').recommendations(owner);
  expect(result.data.length).toBeGreaterThan(0);
  expect(result.data.some(p=>String(p._id)===String(target))).toBe(false);
});

test('refund reconciliation records one audit entry on replay', async () => {
  const payment = await require('../models/Payment').findOne({ razorpayPaymentId:'pay_test_1' });
  const refund = jest.fn(async () => ({id:'rfnd_test',status:'processed'}));
  require('../config/razorpay').razorpay.mockReturnValue({
    payments: { fetchMultipleRefund: async () => ({items:[]}), refund }
  });
  for (let i=0; i<2; i++) await authed('post','/admin/payments/' + payment.id + '/refund').send({}).expect(200);
  expect(refund).toHaveBeenCalledTimes(1);
  expect(await PaymentEvent.countDocuments({eventId:'refund:rfnd_test:processed'})).toBe(1);
});

test('legacy push addresses migrate once and stay out of delivery logs', async () => {
  const {migrateTokens,reveal} = require('../services/pushTokens');
  const token = 'ExponentPushToken[legacy-test]';
  const old = await DeviceToken.create({userId:user._id, token});
  const notice = await Notification.create({userId:user._id,eventId:'old-push',status:'accepted',deliveries:[{token,status:'accepted'}]});
  await migrateTokens();
  await migrateTokens();
  const protectedDevice = await DeviceToken.findById(old._id).select('+encryptedToken');
  expect(reveal(protectedDevice)).toBe(token);
  expect(protectedDevice.token).not.toBe(token);
  expect((await Notification.findById(notice._id)).deliveries[0].token).toBe(protectedDevice.token);
});

test('notification taps return only the active shopper’s stored destination', async () => {
  const data = { category: 'shipped', title: 'Sent', message: 'In transit',
    entityType: 'order', relatedEntityId: String(paidOrder._id) };
  const mine = await enqueue(user._id, 'own-tap', data);
  const other = await enqueue(new mongoose.Types.ObjectId(), 'foreign-tap', data);
  const tap = row => authed('patch', '/notifications/' + row.id + '/read');
  const result = await tap(mine).expect(200);
  expect(result.body.data).toEqual({read:true,entityType:'order',entityId:String(paidOrder._id)});
  await tap(other).expect(404);
  expect((await Notification.findById(other._id)).readAt).toBeFalsy();
  await authed('delete','/notifications/'+mine.id).expect(204);
  await tap(mine).expect(404);
});

test('receipt retry preserves the failed ticket and records the successful replacement separately', async () => {
  const owner = new mongoose.Types.ObjectId();
  await DeviceToken.create({userId:owner,...require('../services/pushTokens').protect('ExponentPushToken[retry-device]')});
  const row = await enqueue(owner, 'receipt-retry', {category:'shipped',title:'Shipped',message:'On the way'});
  let counter = 0;
  const provider = {
    chunkPushNotifications: list => list.length ? [list] : [],
    sendPushNotificationsAsync: async list => list.map(() => ({status:'ok',id:'attempt-'+(++counter)})),
    chunkPushNotificationReceiptIds: ids => [ids],
    getPushNotificationReceiptsAsync: async ids => Object.fromEntries(ids.map(id => [id,
      counter === first ? {status:'error',details:{error:'MessageRateExceeded'}} : {status:'ok'}]))
  };
  const age = () => Notification.updateOne({_id:row._id},{updatedAt:new Date(Date.now()-16*60000)},{timestamps:false});
  await processNotifications(provider);
  const first = counter;
  const original = (await Notification.findById(row._id)).deliveries[0].ticketId;
  await age();
  await processReceipts(provider);
  await Notification.updateOne({_id:row._id},{nextAttemptAt:new Date(0)});
  await processNotifications(provider);
  await age();
  await processReceipts(provider);
  const saved = await Notification.findById(row._id);
  const d = saved.deliveries[0];
  expect(saved.status).toBe('accepted');
  expect(d.attempts).toBe(2);
  expect(d.ticketId).not.toBe(original);
  expect(d.previousAttempts).toHaveLength(1);
  expect(d.previousAttempts[0].ticketId).toBe(original);
  expect(d.previousAttempts[0].error).toBe('MessageRateExceeded');
  expect(d.previousAttempts[0].receiptAt).toBeInstanceOf(Date);
  expect(d.receiptAt).toBeInstanceOf(Date);
  expect(d.error).toBeUndefined();
});
