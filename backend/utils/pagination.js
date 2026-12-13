const { z } = require('zod');
const pagination = z.object({
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20)
});
const meta = (page, limit, total) => ({ page, limit, total, pages: Math.ceil(total / limit) });
module.exports = { pagination, meta };
