const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const { rateLimit } = require('express-rate-limit');
const mongoose = require('mongoose');
function createApp() {
  const app = express();
  const origins = (process.env.CORS_ORIGINS || 'http://localhost:8081').split(',').map(v => v.trim());
  app.disable('x-powered-by');
  if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: (origin, cb) => cb(null, !origin || origins.includes(origin)), credentials: true, exposedHeaders: ['Content-Disposition', 'Server-Timing'] }));
  app.use((req, res, next) => {
    const start = performance.now();
    res.on('finish', () => { if (performance.now() - start > 1000) console.warn(`Slow request ${req.method} ${req.path}: ${Math.round(performance.now() - start)}ms`); });
    // Origin checking protects cookie-authenticated mutations; native bearer clients do not send Origin.
    if (req.headers.origin && !origins.includes(req.headers.origin)) return res.status(403).json({ error: { message: 'Origin not allowed' } });
    next();
  });
  app.use(rateLimit({ windowMs: 60000, limit: 240, standardHeaders: 'draft-8', legacyHeaders: false }));
  app.post('/api/v1/payments/webhook', express.raw({ type: 'application/json', limit: '256kb' }), require('./routes/Paymentroutes').webhook);
  app.use(express.json({ limit: '100kb' }), cookieParser());
  app.use((req, res, next) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && (req.cookies.access || req.cookies.refresh) && !req.headers.origin && !req.headers.authorization) return res.status(403).json({ error: { message: 'Origin required for cookie-authenticated changes' } });
    next();
  });
  app.get('/health', (_req, res) => res.status(mongoose.connection.readyState === 1 ? 200 : 503).json({ status: mongoose.connection.readyState === 1 ? 'ok' : 'database_unavailable' }));
  const routes = { auth: 'User', products: 'Product', categories: 'Category', wishlist: 'Wishlist', bag: 'Bag', activity: 'Activity', preferences: 'Preference', orders: 'Order', payments: 'Payment', notifications: 'Notification', recommendations: 'Recommendation', addresses: 'Address', admin: 'Admin' };
  for (const [path, name] of Object.entries(routes)) app.use(`/api/v1/${path}`, require(`./routes/${name}routes`));
  app.use((_req, res) => res.status(404).json({ error: { message: 'Endpoint not found' } }));
  app.use(require('./middleware/errorHandler'));
  return app;
}
module.exports = { createApp };
