require('dotenv').config();
const http = require('node:http');
const { connectDatabase } = require('./config/database');
const { createApp } = require('./app');
const { configureSockets } = require('./sockets');
const { startJobs } = require('./jobs');
async function start() {
  for (const key of ['JWT_SECRET', 'JWT_REFRESH_SECRET']) if (!process.env[key] || process.env[key].length < 32) throw new Error(`${key} must contain at least 32 random characters`);
  if (process.env.JWT_SECRET === process.env.JWT_REFRESH_SECRET) throw new Error('JWT secrets must be different');
  if (process.env.RAZORPAY_KEY_ID && !process.env.RAZORPAY_KEY_ID.startsWith('rzp_test_')) throw new Error('Only Razorpay Test Mode is permitted');
  await connectDatabase();
  const server = http.createServer(createApp());
  const io = configureSockets(server, (process.env.CORS_ORIGINS || 'http://localhost:8081').split(','));
  const job = startJobs();
  server.listen(process.env.PORT || 5000, () => console.log(`VELORA API listening on ${process.env.PORT || 5000}`));
  const stop = () => { job.stop(); io.close(); server.close(async () => { await require('mongoose').disconnect(); process.exit(0); }); };
  process.once('SIGTERM', stop); process.once('SIGINT', stop);
}
start().catch(error => { console.error('Startup failed:', error.message); process.exitCode = 1; });
