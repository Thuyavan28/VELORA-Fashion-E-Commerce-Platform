const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const { rateLimit } = require('express-rate-limit');
const mongoose = require('mongoose');
function createApp({ initialize } = {}) {
  const app = express();
  let nextMaintenance = 0;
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
  if (initialize) app.use(async (req, res, next) => {
    try {
      await initialize();
    } catch (error) {
      console.error('API initialization failed', error.name, error.code);
      return res.status(503).json({ status: 'service_unavailable' });
    }
    if (req.method === 'GET' && req.path.startsWith('/api/v1/') && process.env.VERCEL === '1' &&
        process.env.CRON_SECRET && Date.now() >= nextMaintenance) {
      nextMaintenance = Date.now() + 60000;
      require('@vercel/functions').waitUntil(require('./jobs').runScheduled()
        .catch(() => console.error('Background maintenance failed')));
    }
    if (['POST', 'PATCH', 'DELETE'].includes(req.method)) {
      res.once('finish', () => {
        if (res.statusCode < 300) {
          const { waitUntil } = require('@vercel/functions');
          waitUntil(require('./services/notificationService').processNotifications()
            .catch(() => console.error('Notification dispatch failed')));
        }
      });
    }
    next();
  });
  app.get('/', (_req, res) => res.json({ service: 'VELORA API', health: '/health' }));
  if (initialize) app.get('/api/maintenance', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!process.env.CRON_SECRET || req.get('authorization') !== 'Bearer ' + process.env.CRON_SECRET)
      return res.sendStatus(401);
    res.json({ ran: await require('./jobs').runScheduled() });
  });
  app.post('/api/v1/payments/webhook', express.raw({ type: 'application/json', limit: '256kb' }), require('./routes/Paymentroutes').webhook);
  app.use(express.json({ limit: '100kb' }), cookieParser());
  app.use((req, res, next) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && (req.cookies.access || req.cookies.refresh) && !req.headers.origin && !req.headers.authorization) return res.status(403).json({ error: { message: 'Origin required for cookie-authenticated changes' } });
    next();
  });
  app.get('/health', (_req, res) => res.status(mongoose.connection.readyState === 1 ? 200 : 503).json({ status: mongoose.connection.readyState === 1 ? 'ok' : 'database_unavailable' }));
  app.use('/api/v1/auth', require('./routes/Userroutes'));
  app.use('/api/v1/products', require('./routes/Productroutes'));
  app.use('/api/v1/categories', require('./routes/Categoryroutes'));
  app.use('/api/v1/wishlist', require('./routes/Wishlistroutes'));
  app.use('/api/v1/bag', require('./routes/Bagroutes'));
  app.use('/api/v1/activity', require('./routes/Activityroutes'));
  app.use('/api/v1/preferences', require('./routes/Preferenceroutes'));
  app.use('/api/v1/orders', require('./routes/Orderroutes'));
  app.use('/api/v1/payments', require('./routes/Paymentroutes'));
  app.use('/api/v1/notifications', require('./routes/Notificationroutes'));
  app.use('/api/v1/recommendations', require('./routes/Recommendationroutes'));
  app.use('/api/v1/addresses', require('./routes/Addressroutes'));
  app.use('/api/v1/admin', require('./routes/Adminroutes'));
  app.use((_req, res) => res.status(404).json({ error: { message: 'Endpoint not found' } }));
  app.use(require('./middleware/errorHandler'));
  return app;
}
// Vercel owns the listener. Local development keeps its server and scheduled jobs.
function createVercelServer() {
  const { connectDatabase } = require('./config/database');
  const { configureSockets } = require('./sockets');
  const initialize = async () => {
    require('./config/validateEnvironment')();
    await connectDatabase();
  };
  const server = require('node:http').createServer(createApp({ initialize }));
  configureSockets(server, (process.env.CORS_ORIGINS || 'http://localhost:8081').split(',').map(s => s.trim()), initialize);
  return server;
}
module.exports = process.env.VERCEL === '1' ? createVercelServer() : createApp;
module.exports.createApp = createApp;
module.exports.createVercelServer = createVercelServer;
