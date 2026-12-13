module.exports = function validateEnvironment() {
  for (const key of ['JWT_SECRET', 'JWT_REFRESH_SECRET']) if (!process.env[key] || process.env[key].length < 32) throw new Error(`${key} must contain at least 32 random characters`);
  if (process.env.JWT_SECRET === process.env.JWT_REFRESH_SECRET) throw new Error('JWT secrets must be different');
  if (process.env.RAZORPAY_KEY_ID && !process.env.RAZORPAY_KEY_ID.startsWith('rzp_test_')) throw new Error('Only Razorpay Test Mode is permitted');
};
