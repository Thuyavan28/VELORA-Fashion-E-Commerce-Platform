const Razorpay = require('razorpay');
let client;
function razorpay() {
  if (!process.env.RAZORPAY_KEY_ID?.startsWith('rzp_test_') || !process.env.RAZORPAY_KEY_SECRET) {
    const error = new Error('Online payments are temporarily unavailable.');
    error.status = 503;
    throw error;
  }
  return client ||= new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
}
module.exports = { razorpay };
