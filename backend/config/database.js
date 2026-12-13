const mongoose = require('mongoose');

// One pool per warm Node process. Concurrent cold requests wait for the same
// topology check, including the interval after mongoose.connect has resolved.
let pending;
async function connectDatabase(uri = process.env.MONGODB_URI) {
  if (!uri) throw new Error('MONGODB_URI is required');
  if (pending) return pending;
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  pending = (async () => {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
      ...(process.env.VERCEL ? { maxPoolSize: 8, minPoolSize: 0, maxIdleTimeMS: 60000 } : {})
    });
    const hello = await mongoose.connection.db.admin().command({ hello: 1 });
    if (!hello.setName && hello.msg !== 'isdbgrid') throw new Error('MongoDB replica set or Atlas required for transactions');
    return mongoose.connection;
  })();
  try {
    return await pending;
  } catch (error) {
    await mongoose.disconnect().catch(() => {});
    throw error;
  } finally {
    pending = undefined;
  }
}
module.exports = { connectDatabase };
