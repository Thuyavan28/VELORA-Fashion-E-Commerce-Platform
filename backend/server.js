require('dotenv').config();
const http = require('node:http');
const { connectDatabase } = require('./config/database');
const { createApp } = require('./app');
const { configureSockets } = require('./sockets');
const { startJobs } = require('./jobs');
async function start() {
  require('./config/validateEnvironment')();
  await connectDatabase();
  await require('./services/pushTokens').migrateTokens();
  const server = http.createServer(createApp());
  const io = configureSockets(server, (process.env.CORS_ORIGINS || 'http://localhost:8081').split(','));
  const job = startJobs();
  server.listen(process.env.PORT || 5000, process.env.HOST || undefined, () => console.log(`VELORA API listening on ${process.env.PORT || 5000}`));
  const stop = () => { job.stop(); io.close(); server.close(async () => { await require('mongoose').disconnect(); process.exit(0); }); };
  process.once('SIGTERM', stop); process.once('SIGINT', stop);
}
start().catch(error => { console.error('Startup failed:', error.message); process.exitCode = 1; });
