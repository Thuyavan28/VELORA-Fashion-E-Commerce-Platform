// Isolated signed fixtures through Express + Atlas. No public provider delivery.
const crypto = require('node:crypto');
module.exports = async ({ dep, products, account, record, api, config, rand, call }) => {
  const a = await account('callback'), b = await account('other');
  const Order = dep('./models/Order'), Payment = dep('./models/Payment');
  const Notice = dep('./models/Notification'), Event = dep('./models/PaymentEvent');
  const Product = dep('./models/Product');
  const p = products.find(x => x.variants[0].stock > 3);
  const item = { productId:p._id, variantId:p.variants[0]._id, quantity:2 };
  await call(a, '/bag/items', 'POST', item);
  const address = (await call(a, '/addresses', 'POST', {recipientName:'QA Shopper',phone:'9000090000',
    line1:'Test Street 1',city:'Chennai',state:'Tamil Nadu',postalCode:'600001',isDefault:true})).data;
  const quote = (await call(a, '/bag')).data;
  const {order} = (await call(a, '/payments/create-order', 'POST',
    {addressId:address._id,quoteToken:quote.quoteToken})).data;
  const orderId = order._id;
  function fixture(status) {
    const entity = {id:'qa_'+rand(), order_id:order.razorpayOrderId, amount:order.totalAmount,currency:'INR',status};
    const raw = JSON.stringify({event:'payment.'+status,payload:{payment:{entity}}},null,2)+'\n';
    const signature = crypto.createHmac('sha256',config.RAZORPAY_WEBHOOK_SECRET).update(raw).digest('hex');
    const eventId = 'fixture-'+rand();
    return async (body=raw) => {
      const res = await fetch(api+'/payments/webhook',{method:'POST',body,
        headers:{'Content-Type':'application/json','x-razorpay-signature':signature,'x-razorpay-event-id':eventId}});
      await res.arrayBuffer();
      return res.status;
    };
  }
  const capture = fixture('captured'), late = fixture('failed');
  const invalid = await capture('{}');
  record('LOCAL-OR-10',invalid===400 && await Event.countDocuments({orderId})===0 &&
    (await Order.findById(orderId)).paymentStatus==='pending',{invalid});
  const first = await capture();
  record('LOCAL-OR-09',first===200 && (await Order.findById(orderId)).paymentStatus==='paid',
    {first,source:'local pretty-printed signed fixture with trailing newline'});
  const repeats = await Promise.all([capture(),capture(),capture()]);
  const stockDelta = p.variants[0].stock-(await Product.findById(p._id)).variants[0].stock;
  const payments = await Payment.countDocuments({orderId}), events = await Event.countDocuments({orderId});
  const orders = await Order.countDocuments({userId:a.user._id});
  record('LOCAL-OR-11',repeats.every(s=>s===200)&&payments===1&&events===1&&orders===1&&stockDelta===2,
    {repeats,payments,events,orders,stockDelta});
  const failure = await late(), state = await Order.findById(orderId);
  const alerts = await Notice.countDocuments({userId:a.user._id,category:'payment_failure'});
  record('LOCAL-OR-12',failure===200 && state.paymentStatus==='paid' && state.orderStatus==='confirmed' &&
    !alerts && await Event.countDocuments({orderId})===2,{failure,state:state.paymentStatus,alerts});
  const n = await Notice.findOne({userId:a.user._id,category:'order_confirmation'});
  const mark = user => call(user,'/notifications/'+n.id+'/read','PATCH',{});
  const foreign = await mark(b), own = await mark(a);
  record('LOCAL-PN-14',foreign.status===404&&own.data.entityId===orderId&&own.data.entityType==='order',
    {foreign:foreign.status,own:own.status,correctOrder:own.data.entityId===orderId});
};
