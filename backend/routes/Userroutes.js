const router = require('express').Router();
const crypto = require('node:crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const { rateLimit } = require('express-rate-limit');
const User = require('../models/User');
const DeviceToken = require('../models/DeviceToken');
const { validate, id } = require('../middleware/validate');
const { auth } = require('../middleware/auth');
const { assert } = require('../utils/errors');
const { disconnectSession, emit } = require('../sockets');
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const credentials = z.object({ email: z.email().max(254).transform(v => v.toLowerCase().trim()), password: z.string().min(10).max(72) });
const publicUser = user => ({ _id: user._id, fullName: user.fullName, email: user.email, avatar: user.avatar, favouriteCategories: user.favouriteCategories, role: user.role });
const cookieOptions = () => ({ httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: process.env.COOKIE_SAME_SITE || 'lax', path: '/' });
function tokens(user, sid) {
  return {
    accessToken: jwt.sign({ sid }, process.env.JWT_SECRET, { subject: String(user._id), expiresIn: '15m', issuer: 'velora', audience: 'velora-client' }),
    refreshToken: jwt.sign({ sid, nonce: crypto.randomUUID() }, process.env.JWT_REFRESH_SECRET, { subject: String(user._id), expiresIn: '30d', issuer: 'velora', audience: 'velora-refresh' })
  };
}
function respond(req, res, user, pair) {
  if (req.headers['x-client-platform'] === 'web') {
    res.cookie('access', pair.accessToken, { ...cookieOptions(), maxAge: 900000 });
    res.cookie('refresh', pair.refreshToken, { ...cookieOptions(), maxAge: 30 * 86400000 });
    return res.json({ data: { user: publicUser(user) } });
  }
  res.json({ data: { user: publicUser(user), ...pair } });
}
async function startSession(req, res, user) {
  const sid = crypto.randomUUID();
  const pair = tokens(user, sid);
  await User.updateOne({ _id: user._id }, { $pull: { sessions: { expiresAt: { $lte: new Date() } } } });
  await User.updateOne({ _id: user._id }, { $push: { sessions: { $each: [{ id: sid, hash: hash(pair.refreshToken), expiresAt: new Date(Date.now() + 30 * 86400000) }], $slice: -10 } } });
  respond(req, res, user, pair);
}
router.use(rateLimit({ windowMs: 15 * 60000, limit: 60, standardHeaders: 'draft-8', legacyHeaders: false }));
router.post('/register', validate(credentials.extend({ fullName: z.string().trim().min(2).max(100) })), async (req, res) => {
  const user = await User.create({ fullName: req.body.fullName, email: req.body.email, passwordHash: await bcrypt.hash(req.body.password, 12) });
  await startSession(req, res, user);
});
router.post('/login', validate(credentials), async (req, res) => {
  const user = await User.findOne({ email: req.body.email }).select('+passwordHash');
  assert(user && await bcrypt.compare(req.body.password, user.passwordHash), 401, 'Email or password is incorrect');
  await startSession(req, res, user);
});
router.post('/refresh', validate(z.object({ refreshToken: z.string().max(2000).optional() })), async (req, res) => {
  const token = req.cookies.refresh || req.body.refreshToken;
  let payload;
  try { payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET, { algorithms: ['HS256'], issuer: 'velora', audience: 'velora-refresh' }); }
  catch { assert(false, 401, 'Please sign in again'); }
  const pair = tokens({ _id: payload.sub }, payload.sid);
  const user = await User.findOneAndUpdate({
    _id: payload.sub,
    sessions: { $elemMatch: { id: payload.sid, hash: hash(token), expiresAt: { $gt: new Date() } } }
  }, { $set: { 'sessions.$.hash': hash(pair.refreshToken) } }, { new: true });
  assert(user, 401, 'Refresh token has expired or already been used');
  respond(req, res, user, pair);
});
router.get('/me', auth, (req, res) => res.json({ data: publicUser(req.user) }));
router.patch('/me', auth, validate(z.object({ favouriteCategories: z.array(id).max(20) })), async (req, res) => {
  const user = await User.findByIdAndUpdate(req.user._id, { $set: req.body }, { new: true });
  emit(user._id, 'recommendations:invalidated');
  res.json({ data: publicUser(user) });
});
router.post('/logout', auth, async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $pull: { sessions: { id: req.sessionId } } });
  await DeviceToken.updateMany({ userId: req.user._id, sessionId: req.sessionId }, { isActive: false });
  disconnectSession(req.sessionId);
  res.clearCookie('access', cookieOptions()).clearCookie('refresh', cookieOptions()).json({ data: { loggedOut: true } });
});
module.exports = router;
