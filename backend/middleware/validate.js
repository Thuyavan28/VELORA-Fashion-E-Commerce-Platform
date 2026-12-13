const { z } = require('zod');
const id = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier');
const validate = schema => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) return res.status(400).json({ error: { message: 'Invalid input', details: result.error.flatten() } });
  req.body = result.data;
  next();
};
module.exports = { validate, id };
