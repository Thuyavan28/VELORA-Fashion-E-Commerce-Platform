const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { assert } = require('../utils/errors');
async function resolveToken(token) {
  let payload;
  try { payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'], issuer: 'velora', audience: 'velora-client' }); }
  catch { assert(false, 401, 'Session expired. Please sign in again.'); }
  const user = await User.findOne({ _id: payload.sub, sessions: { $elemMatch: { id: payload.sid, expiresAt: { $gt: new Date() } } } });
  assert(user, 401, 'Session expired. Please sign in again.');
  return { user, sid: payload.sid, exp: payload.exp };
}
async function auth(req, _res, next) {
  const token = req.headers.authorization?.replace(/^Bearer /, '') || req.cookies?.access;
  const result = await resolveToken(token);
  req.user = result.user; req.sessionId = result.sid;
  next();
}
async function optionalAuth(req, res, next) {
  if (req.headers.authorization || req.cookies?.access) return auth(req, res, next);
  next();
}
const admin = (req, _res, next) => { assert(req.user.role === 'admin', 403, 'Administrator access required'); next(); };
module.exports = { auth, optionalAuth, admin, resolveToken };
