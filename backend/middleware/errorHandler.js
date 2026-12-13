module.exports = (err, req, res, _next) => {
  const status = err.status || (err.name === 'ZodError' || err.name === 'CastError' ? 400 : err.code === 11000 ? 409 : 500);
  if (status === 500) console.error('API error:', err.message);
  res.status(status).json({ error: { message: status === 500 ? 'Unable to complete request' : err.code === 11000 ? 'Record already exists' : err.message, ...(err.details ? { details: err.details } : {}) } });
};
