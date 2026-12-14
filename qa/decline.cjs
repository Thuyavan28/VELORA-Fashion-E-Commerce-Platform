module.exports=async({web,account,serve,products,call,record,wait,config,dep})=>{
 if(!config.RAZORPAY_KEY_ID?.startsWith('rzp_test_')||!config.RAZORPAY_KEY_SECRET)return record('OR-03','BLOCKED','Test credentials unavailable');
 const a=await account('sandbox'),p=products.find(p=>p.variants[0].stock>3);
 await call(a,'/addresses','POST',{recipientName:'QA Shopper',phone:'9000090000',line1:'Test Street 1',city:'Chennai',state:'Tamil Nadu',postalCode:'600001',isDefault:true});
 await call(a,'/bag/items','POST',{productId:p._id,variantId:p.variants[0]._id,quantity:2});
 const browser=await serve(),c=await browser.newContext({reducedMotion:'reduce'}),page=await c.newPage();
 const button=name=>page.getByRole('button',{name,exact:true}).first();
 page.setDefaultTimeout(20000);
 await page.goto(web+'/login');
 await button('Use device setting').click();
 await page.locator('input').nth(0).fill(a.email);
 await page.locator('input').nth(1).fill(a.password);
 await button('Sign in').click();
 await page.waitForURL(web+'/');
 await call(a,'/activity/view','POST',{productId:p._id});
 await page.goto(web+'/bag');
 await button('Proceed to checkout').click();
 await button('Pay securely').waitFor();
 const quote=(await call(a,'/bag')).data;
 record('OR-01 OR-02',quote.totals.totalAmount===p.price*2+(p.price*2<199900?9900:0),'Checkout opened at '+quote.totals.totalAmount+' paise');
 let created;
 page.on('response',async res=>{if(res.url().endsWith('payments/create-order'))created=res.status()});
 await button('Pay securely').click();
 await wait(9000);
 let f=page.frames().find(f=>f.url().startsWith('https://api.razorpay.com/'));
 if(!f)return record('OR-03','BLOCKED','Hosted frame unavailable. Create order HTTP '+created);
 await page.keyboard.press('Escape');
 await wait(1200);
 const cancel=f.getByText(/Yes, (exit|cancel)|^Cancel Payment$|^Exit$/i).first();
 if(await cancel.isVisible().catch(()=>false))await cancel.click({timeout:2500}).catch(()=>{});
 await wait(1000);
 if(await button('Continue payment').isVisible()){
 record('OR-05',true,'Dismissing hosted checkout opened VELORA confirmation');
 await button('Continue payment').click();await wait(6000);
 f=page.frames().find(f=>f.url().startsWith('https://api.razorpay.com/'));
 }else{console.log('dismiss state',await f.locator('body').innerText().then(t=>t.slice(-250)).catch(()=>''))}

 const text=f.getByText('Netbanking',{exact:true}).first();
 const inputs=f.locator('input:visible');

 for(let i=0;i<await inputs.count();i++){
   const input=inputs.nth(i),type=await input.getAttribute('type');
   if(type==='tel')await input.pressSequentially('9000090000',{delay:70});
   if(type==='email')await input.fill(a.email);
 }
 const next=f.getByText('Continue',{exact:true}).first();
 if(await next.isVisible())await next.click({timeout:3000}).catch(()=>{});
 await wait(1400);
 await text.click({timeout:6000}).catch(()=>{});
 await wait(1600);

 const bank=f.getByText(/^Canara Bank$/i).first();
 if(!await bank.isVisible())throw Error('Missing test bank');{
 await bank.click();await wait(3500);


 const popup=c.pages().at(-1);
 if(popup===page||!new URL(popup.url()).hostname.endsWith('.razorpay.com'))throw Error('Missing test popup');{
 const fail=popup.getByText('Failure',{exact:true}).first();
 await fail.click();await wait(13000);
 const order=await dep('./models/Order').findOne({userId:a.user._id});
 const attempts=await dep('./config/razorpay').razorpay().orders.fetchPayments(order.razorpayOrderId);
 const failed=attempts.items.some(t=>t.status==='failed');
 record('OR-04',failed&&order.paymentStatus!=='paid',{providerFailed:failed,state:order.paymentStatus});
 const rows=(await call(a,'/bag')).data.items;
 record('SC-19',failed&&rows.length===1&&rows[0].quantity===2,'Remaining quantity '+rows[0]?.quantity);
 }
 }
};
