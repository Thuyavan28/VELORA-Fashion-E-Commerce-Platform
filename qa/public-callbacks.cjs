// Isolated public HTTPS checks. Only the signed webhook for this QA order can pass.
const {spawn}=require('node:child_process'),crypto=require('node:crypto'),http=require('node:http');
module.exports=async({dep,config,web,api,account,products,call,serve,wait,record,rand})=>{
 if(!config.RAZORPAY_KEY_ID.startsWith('rzp_test_')||!config.RAZORPAY_KEY_SECRET) throw Error('Test keys required');
 const a=await account('webhook'),p=products.find(x=>x.variants[0].stock>3);
 const address=(await call(a,'/addresses','POST',{recipientName:'QA Shopper',phone:'9000090000',line1:'Test Street 1',city:'Chennai',state:'Tamil Nadu',postalCode:'600001',isDefault:true})).data;
 await call(a,'/bag/items','POST',{productId:p._id,variantId:p.variants[0]._id,quantity:2});
 const quote=(await call(a,'/bag')).data;
 const {order,keyId}=(await call(a,'/payments/create-order','POST',{addressId:address._id,quoteToken:quote.quoteToken})).data;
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
 const failed=await attempt(false),captured=await attempt(true);
 record('provider',failed.order_id===captured.order_id&&failed.id!==captured.id,'Two actual Test Mode attempts verified via provider API');
 const path='/'+rand();
 const app=dep('express')();
 app.post(path,dep('express').raw({type:'application/json',limit:'256kb'}),async(req,res)=>{
  try{
   if(JSON.parse(req.body).payload.payment.entity.order_id!==order.razorpayOrderId)return res.sendStatus(404);
   const r=await fetch(api+'/payments/webhook',{method:'POST',body:req.body,headers:{'Content-Type':'application/json','x-razorpay-signature':req.get('x-razorpay-signature')||'','x-razorpay-event-id':req.get('x-razorpay-event-id')||''}});
   await r.arrayBuffer();res.sendStatus(r.status);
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
  function signed({id:paymentId,order_id,amount,currency,status,method}){
   const entity={id:paymentId,order_id,amount,currency,status,method};
   const raw=JSON.stringify({event:'payment.'+entity.status,payload:{payment:{entity}}},null,2)+'\n';
   const signature=crypto.createHmac('sha256',config.RAZORPAY_WEBHOOK_SECRET).update(raw).digest('hex'),id='qa-'+rand();
   return async(tamper=false)=>{
    const r=await fetch(origin+path,{method:'POST',body:tamper?raw+' ':raw,signal:AbortSignal.timeout(16000),headers:{'Content-Type':'application/json','x-razorpay-signature':signature,'x-razorpay-event-id':id}});
    await r.arrayBuffer();return r.status;
   };
  }
  const capture=signed(captured),failure=signed(failed);
  let invalid;
  for(let i=0;i<12&&invalid!==400;i++){await wait(2000);invalid=await capture(true).catch(()=>0)}
  record('OR-10',invalid===400&&(await Order.findById(orderId)).paymentStatus==='pending'&&!await Event.countDocuments({orderId}),{invalid});
  const first=await capture();
  record('signed-raw',first===200&&(await Order.findById(orderId)).paymentStatus==='paid',{first,source:'Public HTTPS, QA-signed body with Razorpay API entity. No provider delivery.'});
  const repeats=await Promise.all([capture(),capture(),capture()]);
  const stockDelta=p.variants[0].stock-(await Product.findById(p._id)).variants[0].stock;
  const payments=await Payment.countDocuments({orderId}),events=await Event.countDocuments({orderId}),orders=await Order.countDocuments({userId:a.user._id});
  record('OR-11',first===200&&repeats.every(s=>s===200)&&payments===1&&events===1&&orders===1&&stockDelta===2,{repeats,payments,events,orders,stockDelta});
  const late=await failure(),state=await Order.findById(orderId);
  record('OR-12',late===200&&state.paymentStatus==='paid'&&state.orderStatus==='confirmed'&&await Event.countDocuments({orderId})===2&&await Payment.countDocuments({orderId})===1,{late,state:state.paymentStatus,order:state.orderStatus});
 }finally{child.kill();proxy.close()}
};
