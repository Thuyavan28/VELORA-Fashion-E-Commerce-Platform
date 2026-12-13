const mongoose = require('mongoose');
const User = require('../models/User');
async function transaction(userId, work) {
  return mongoose.connection.transaction(async session => {
    // A per-user write serializes activity retention and cart operations across processes.
    if (userId) await User.updateOne({ _id: userId }, { $inc: { mutationVersion: 1 } }, { session });
    return work(session);
  });
}
module.exports = { transaction };
