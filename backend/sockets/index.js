const { Server } = require('socket.io');
const { resolveToken } = require('../middleware/auth');
let io;
function configureSockets(server, origins, initialize) {
  io = new Server(server, {
    cors: { origin: origins, credentials: true },
    allowRequest: (req, callback) => callback(null, !req.headers.origin || origins.includes(req.headers.origin))
  });
  io.use(async (socket, next) => {
    try {
      if (initialize) await initialize();
      const cookies = Object.fromEntries((socket.handshake.headers.cookie || '').split(';').filter(Boolean).map(v => v.trim().split('=')));
      const session = await resolveToken(socket.handshake.auth.token || cookies.access);
      socket.data = { userId: String(session.user._id), sessionId: session.sid, exp: session.exp };
      next();
    } catch { next(new Error('Authentication required')); }
  });
  io.on('connection', socket => {
    socket.join(`user:${socket.data.userId}`);
    socket.join(`session:${socket.data.sessionId}`);
    const expiry = setTimeout(() => socket.disconnect(true), Math.max(0, socket.data.exp * 1000 - Date.now()));
    socket.on('disconnect', () => clearTimeout(expiry));
  });
  return io;
}
const emit = (userId, event, data = {}) => io?.to(`user:${userId}`).emit(event, data);
const disconnectSession = sid => io?.in(`session:${sid}`).disconnectSockets(true);
// Broadcast only a cache invalidation. No user or order data leaves its room.
const catalogueChanged = () => io?.emit('catalogue:changed');
module.exports = { configureSockets, emit, disconnectSession, catalogueChanged };
