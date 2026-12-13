// Local verification only. Ephemeral replica-set database, real routes, no payment/push fakes.
// Optional provider credentials (for example Razorpay Test Mode) come from .env; the database stays ephemeral.
require('dotenv').config();
const crypto = require('node:crypto');
const http = require('node:http');
const os = require('node:os');
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const { connectDatabase } = require('../config/database');
const { seed } = require('./seed');
const { createApp } = require('../app');
const { configureSockets } = require('../sockets');
async function main() {
  process.env.JWT_SECRET = crypto.randomBytes(48).toString('hex');
  process.env.JWT_REFRESH_SECRET = crypto.randomBytes(48).toString('hex');
  process.env.CORS_ORIGINS = 'http://localhost:8081,http://127.0.0.1:8081';
  const replica = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await connectDatabase(replica.getUri());
  await seed();
  for (const model of Object.values(require('mongoose').models)) await model.init();
  const server = http.createServer(createApp());
  const io = configureSockets(server, process.env.CORS_ORIGINS.split(','));
  const paymentMode = process.env.RAZORPAY_KEY_ID?.startsWith('rzp_test_') && process.env.RAZORPAY_KEY_SECRET ? 'Razorpay Test Mode' : 'payments unconfigured';
  server.listen(5000, process.env.PREVIEW_HOST || '0.0.0.0', () => {
    const lan = Object.values(os.networkInterfaces()).flat().find(i => i?.family === 'IPv4' && !i.internal)?.address;
    console.log(`Local verification API ready at http://localhost:5000. Database is ephemeral; ${paymentMode}; push delivery needs Expo credentials.`);
    if (lan) console.log(`Phone API: http://${lan}:5000/api/v1`);
  });
  const stop = () => { io.close(); server.close(async () => { await require('mongoose').disconnect(); await replica.stop(); process.exit(0); }); };
  process.once('SIGINT', stop); process.once('SIGTERM', stop);
}
main().catch(error => { console.error(error); process.exitCode = 1; });
