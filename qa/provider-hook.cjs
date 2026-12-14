// Isolated public HTTPS checks. Only the signed webhook for this QA order can pass.
const {spawn}=require('node:child_process'),crypto=require('node:crypto'),http=require('node:http');
module.exports=async({dep,config,web,api,account,products,call,serve,wait,record,rand})=>{
 if(!config.RAZORPAY_KEY_ID.startsWith('rzp_test_')||!config.RAZORPAY_KEY_SECRET) throw Error('Test keys required');
 const a=await account('webhook'),p=products.find(x=>x.variants[0].stock>3);
 const address=(await call(a,'/addresses','POST',{recipientName:'QA Shopper',phone:'9000090000',line1:'Test Street 1',city:'Chennai',state:'Tamil Nadu',postalCode:'600001',isDefault:true})).data;
 await call(a,'/bag/items','POST',{productId:p._id,variantId:p.variants[0]._id,quantity:2});
 const quote=(await call(a,'/bag')).data;
 const creation=(await call(a,'/payments/create-order','POST',{addressId:address._id,quoteToken:quote.quoteToken})); console.log('create order',creation.status);const {order,keyId}=creation.data;
 const orderId=order._id,Order=dep('./models/Order'),Event=dep('./models/PaymentEvent'),Product=dep('./models/Product'),Payment=dep('./models/Payment');
 const provider=new (dep('razorpay'))({key_id:keyId,key_secret:config.RAZORPAY_KEY_SECRET});
 const browser=await serve();
 async function attempt(success){
  const page=await browser.newPage();
  await page.route(web+'/test',r=>r.fulfill({contentType:'text/html',body:'<html><body></body></html>'}));
  await page.goto(web+'/test');
  await page.addScriptTag({url:'https://checkout.razorpay.com/v1/checkout.js'});
  await page.evaluate(opts=>new window.Razorpay({...opts,handler:()=>{},retry:{enabled:false}}).open(),{
    key:keyId,order_id:order.razorpayOrderId,amount:order.totalAmount,currency:'INR',name:'VELORA',prefill:{email:a.email,contact:'9000090000'},
    config:{display:{blocks:{methods:{name:'Test bank',instruments:[{method:'netbanking'}]}},sequence:['block.methods'],preferences:{show_default_blocks:false}}}});
  const frame=page.frameLocator('iframe.razorpay-checkout-frame');
  await frame.getByText(/^Netbanking$/i).first().click({timeout:12000}).catch(()=>{});
  const popup=page.context().waitForEvent('page',{timeout:30000}).catch(()=>null);
  await frame.getByText(/^Canara Bank$/i).first().click({timeout:15000});
  const tab=await popup;
  await tab?.waitForURL(u=>u.hostname.endsWith('.razorpay.com'),{timeout:15000});
  if(!tab || !new URL(tab.url()).hostname.endsWith('.razorpay.com'))throw Error('Missing test popup');
  await tab.getByText(success?'Success':'Failure',{exact:true}).click();
  for(let i=0;i<20;i++){
   await wait(1500);
   const entity=(await provider.orders.fetchPayments(order.razorpayOrderId)).items.find(x=>x.status===(success?'captured':'failed'));
   if(entity){await page.context().close();return entity;}
  }
  throw Error('Provider status unavailable');
 }
 let delivered;
 const path='/'+rand();
 const app=dep('express')();
 app.use((req,res,next)=>{res.on('finish',()=>console.log('Inbound',req.method,res.statusCode,!!req.get('x-razorpay-signature'),!!req.get('x-razorpay-event-id')));next()});
 app.post(path,dep('express').raw({type:'application/json',limit:'256kb'}),async(req,res)=>{
  try{
   if(JSON.parse(req.body).payload.payment.entity.order_id!==order.razorpayOrderId)return res.sendStatus(404);
   const r=await fetch(api+'/payments/webhook',{method:'POST',body:req.body,headers:{'Content-Type':'application/json','x-razorpay-signature':req.get('x-razorpay-signature')||'','x-razorpay-event-id':req.get('x-razorpay-event-id')||''}});
   const reply=await r.text();if(!r.ok)console.log('Handler',r.status,reply.includes('Invalid webhook signature'),reply.includes('Missing webhook event ID'));
   if(r.ok && req.get('x-razorpay-event-id') && JSON.parse(req.body).event==='payment.captured'){
     delivered={raw:req.body,signature:req.get('x-razorpay-signature'),id:req.get('x-razorpay-event-id')};
   }
   res.sendStatus(r.status);
  }catch{res.sendStatus(400)}
 });
 const proxy=http.createServer(app);
 await new Promise(ok=>proxy.listen(0,'127.0.0.1',ok));
 const child=spawn(process.env.QA_TUNNEL,['tunnel','--no-autoupdate','--protocol','http2','--url','http://127.0.0.1:'+proxy.address().port],{windowsHide:true,stdio:['ignore','ignore','pipe']});
 let origin;
 child.stderr.on('data',b=>{origin ||= b.toString().match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/)?.[0]});
 try {
  for(let i=0;i<40&&!origin;i++)await wait(500);
  if(!origin)throw Error('Tunnel unavailable');
  const url=origin+path;
  for(let i=0;i<12;i++){
   await wait(2000);
   if(await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(6000)}).then(r=>r.status===400,()=>false))break;
   if(i===11)throw Error('Tunnel not ready');
  }
  const options={url,secret:config.RAZORPAY_WEBHOOK_SECRET,events:{'payment.captured':true},active:true};
  let hook;
  try{
   try{
     const existing=(await provider.webhooks.all()).items.filter(x=>!x.active&&/^https:\/\/[a-z0-9-]+\.trycloudflare\.com\/[a-f0-9]{48}$/.test(x.url)&&x.events['payment.captured']&&Math.abs(Date.now()/1000-x.created_at)<1800);
     hook=existing.length===1?await provider.webhooks.edit(options,existing[0].id):await provider.webhooks.create(options);
   }
   catch(e){console.log('Registration',e.statusCode,e.error?.code,e.error?.field,e.error?.description?.replace(/https?:\S+|[a-z0-9]{25,}/ig,'[redacted]').slice(0,130));throw Error('Registration failed')}
   if(!hook.id||hook.url!==url)throw Error('Wrong registration');
   console.log('Test webhook registered');
   await wait(30000);
   const captured=await attempt(true);
   for(let i=0;i<60&&!delivered;i++)await wait(1500);
   if(!delivered){record('OR-09','BLOCKED','Payment captured, no accepted callback in 90 seconds');throw Error('No capture delivery')}
   const paymentId=JSON.parse(delivered.raw).payload.payment.entity.id;
   const mac=crypto.createHmac('sha256',config.RAZORPAY_WEBHOOK_SECRET).update(delivered.raw).digest('hex');
   const paid=(await Order.findById(orderId)).paymentStatus;
   record('OR-09',mac===delivered.signature&&paymentId===captured.id&&paid==='paid'&&!!await Event.exists({orderId,eventId:delivered.id}),{source:'Razorpay Test Mode HTTPS callback',rawBytes:delivered.raw.length,paid,signatureMatched:mac===delivered.signature});
   const replay=async raw=>{
     const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','x-razorpay-signature':delivered.signature,'x-razorpay-event-id':delivered.id},body:raw});
     await r.arrayBuffer();return r.status;
   };
   const original=delivered.raw;
   const invalid=await replay(Buffer.concat([original,Buffer.from(' ')]));
   record('OR-10',invalid===400,{invalid});
   const statuses=await Promise.all([replay(original),replay(original),replay(original)]);
   const stockDelta=p.variants[0].stock-(await Product.findById(p._id)).variants[0].stock;
   const payments=await Payment.countDocuments({orderId}),events=await Event.countDocuments({orderId}),orders=await Order.countDocuments({userId:a.user._id});
   record('OR-11',statuses.every(s=>s===200)&&payments===1&&events===1&&orders===1&&stockDelta===2,{statuses,payments,events,orders,stockDelta});
  }finally{
   const find=async()=> (await provider.webhooks.all({count:100})).items.find(item=>item.url===url);
   const own=await find();
   if(own){
    try{await provider.api.delete({url:'/webhooks/'+own.id})}
    catch{await provider.webhooks.edit({url,active:false,events:options.events},own.id)}
    const remaining=await find();
    record('cleanup',!remaining||!remaining.active,remaining?'disabled':'removed');
   }
  }
 }finally{child.kill();proxy.close()}
};
