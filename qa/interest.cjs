module.exports=async({a,p,web,browser,call,wait,record,config,dep})=>{
 const observer=await browser.newPage({reducedMotion:'reduce'});
 const responses=[];
 observer.on('response',async r=>{
 if(new URL(r.url()).pathname.endsWith('/recommendations')&&r.status()===200&&r.request().method()==='GET'){
 const json=await r.json().catch(()=>null);
 if(json?.data)responses.push(json.data.slice(0,5).map(i=>i.slug));
 }});
 await observer.goto(web+'/login');
 await observer.getByRole('button',{name:'Use device setting'}).click();
 await observer.locator('input').first().fill(a.email);
 await observer.locator('input').nth(1).fill(a.password);
 await observer.getByRole('button',{name:'Sign in',exact:true}).click();
 await observer.waitForURL(web+'/');await wait(4500);
 const before=responses.at(-1)||[];
 const at=responses.length;
 return async(order,payment,rec)=>{
 const after=rec.slice(0,5).map(i=>i.slug);
 record('RC-05',before.length===5&&before.some(x=>!x.startsWith('accessories-'))&&after.every(x=>x.startsWith('accessories-')),{before,after});
 const purchase=responses.slice(at).some(row=>row.join()===after.join());
 const auto=async(route,slug)=>{
 const product=await dep('./models/Product').findOne({slug});
 const from=responses.length;
 await call(a,route,'POST',{productId:product._id});
 for(let i=0;i<20;i++){await wait(300);if(responses.slice(from).some(row=>row[0].split('-')[0]===slug.split('-')[0]))return true}
 return false;
 };
 const wishlist=await auto('/wishlist','kids-1'),browse=await auto('/activity/view','men-1');
 record('RC-15',purchase&&wishlist&&browse,{purchase,wishlist,browse,responses});
 const bad=await call(a,'/payments/verify','POST',{razorpay_order_id:order.razorpayOrderId,razorpay_payment_id:payment.razorpayPaymentId,razorpay_signature:'0'.repeat(64)});
 record('OR-07',bad.status===400,'Invalid test signature HTTP '+bad.status);
 const send=async(status,valid=true)=>{
 const data={event:'payment.'+status,payload:{payment:{entity:{id:payment.razorpayPaymentId,order_id:payment.razorpayOrderId,amount:payment.amount,currency:payment.currency,status}}}};
 const sig=require('node:crypto').createHmac('sha256',config.RAZORPAY_WEBHOOK_SECRET).update(JSON.stringify(data)).digest('hex');
 return (await call(null,'/payments/webhook','POST',data,{'x-razorpay-signature':valid?sig:'0'.repeat(64),'x-razorpay-event-id':'local-'+status})).status;
 };
 const rejected=await send('captured',false),capture=await send('captured'),repeat=await send('captured'),late=await send('failed');
 const state=await dep('./models/Order').findById(order._id),stock=(await dep('./models/Product').findById(p._id)).variants[0].stock;
 const payments=await dep('./models/Payment').countDocuments({orderId:order._id}),audit=await dep('./models/PaymentEvent').countDocuments({eventId:'local-captured'});
 record('LOCAL-WEBHOOK',rejected===400&&capture===200&&repeat===200&&late===200&&state.paymentStatus==='paid'&&payments===1&&audit===1&&stock===p.variants[0].stock-2,{rejected,capture,repeat,late,paid:state.paymentStatus,payments,audit,stockDelta:p.variants[0].stock-stock});
 };
};
