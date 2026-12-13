module.exports = (err, req, res, _next) => {
  const status = err.status || (err.name === 'ZodError' || err.name === 'CastError' ? 400 : err.code === 11000 ? 409 : 500);
  // Body parser errors can include a fragment of the submitted JSON.
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: { message: 'Invalid JSON' } });
  if (status === 500) console.error('API error:', req.method, req.route?.path || 'unknown route');
  res.status(status).json({ error: { message: status === 500 ? 'Unable to complete request' : err.code === 11000 ? 'Record already exists' : err.message, ...(err.details ? { details: err.details } : {}) } });
};
