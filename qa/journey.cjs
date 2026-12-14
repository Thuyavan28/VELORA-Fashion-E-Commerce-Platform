module.exports=async({web,account,serve,products,call,record,wait,config,dep,out})=>{
 if(!config.RAZORPAY_KEY_ID?.startsWith('rzp_test_')||!config.RAZORPAY_KEY_SECRET)return record('OR-03','BLOCKED','Test credentials unavailable');
 const a=await account('sandbox'),p=products.find(p=>p.variants[0].stock>3);
 await call(a,'/addresses','POST',{recipientName:'QA Shopper',phone:'9000090000',line1:'Test Street 1',city:'Chennai',state:'Tamil Nadu',postalCode:'600001',isDefault:true});

 const browser=await serve(),c=await browser.newContext({reducedMotion:'reduce'}),page=await c.newPage();
 const button=name=>page.getByRole('button',{name,exact:true}).first();
 page.setDefaultTimeout(20000);
 await page.goto(web+'/login');
 await button('Use device setting').click();
 await page.locator('input').nth(0).fill(a.email);
 await page.locator('input').nth(1).fill(a.password);
 await button('Sign in').click();
 await page.waitForURL(web+'/');
 await page.goto(web+'/categories');
 await page.getByText('Accessories',{exact:true}).first().click();
 await button('View '+p.name).click();
 await button('Save to wishlist').waitFor();
 await wait(1100);
 await page.goto(web+'/recently-viewed');
 await button('Add to wishlist').click();
 await button('Remove from wishlist').waitFor();
 await page.goto(web+'/wishlist');await button('View options').click();
 await button('Increase quantity').click();
 await button('Add to bag').click();await wait(1800);
 await page.goto(web+'/bag');
 await button('Save for later').click();
 await button('Move to bag').click();
 await button('Proceed to checkout').click();
 await button('Pay securely').waitFor();
 const quote=(await call(a,'/bag')).data;
 record('OR-01 OR-02',quote.totals.totalAmount===p.price*2+(p.price*2<199900?9900:0),'Checkout opened at '+quote.totals.totalAmount+' paise');
 let created;
 page.on('response',async res=>{if(res.url().endsWith('payments/create-order'))created=res.status()});
 await button('Pay securely').click();
 await wait(9000);
 const f=page.frames().find(f=>f.url().startsWith('https://api.razorpay.com/'));
 if(!f)return record('OR-03','BLOCKED','Hosted frame unavailable. Create order HTTP '+created);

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
 const success=popup.getByText('Success',{exact:true}).first();
 await success.waitFor();{
 const verifies=[];
 page.on('response',r=>{if(r.url().endsWith('/payments/verify'))verifies.push(r.status())});
 await success.click();
 await page.waitForURL('**/payment-status*',{timeout:45000}).catch(()=>{});
 await wait(3000);


 const order=await dep('./models/Order').findOne({userId:a.user._id});
 const payment=await dep('./models/Payment').findOne({orderId:order._id});
 const notices=await dep('./models/Notification').find({userId:a.user._id});
 const inv=await dep('./models/Product').findById(p._id);
 const paid=order.paymentStatus==='paid'&&payment?.verified&&payment.amount===quote.totals.totalAmount&&payment.currency==='INR'&&payment.razorpayOrderId===order.razorpayOrderId;
 record('OR-03 OR-06 OR-08',paid,{checkout:created,order:order.orderStatus,payment:order.paymentStatus,total:order.totalAmount});
 if(paid){
 const cont=(await call(a,'/activity/continue-shopping')).data;
 const rec=(await call(a,'/recommendations')).data;
 record('RV-11 RC-13',![...rec,...cont].some(i=>i._id===String(p._id)),'Purchased item excluded from both lists');
 record('OR-13',await dep('./models/PaymentEvent').countDocuments({orderId:order._id})>0,'Verification audit record');
 }
 record('PN-04',['payment_success','order_confirmation'].every(t=>notices.some(n=>n.category===t)),notices.map(n=>n.category));
 record('SC-18',paid&&(await call(a,'/bag')).data.items.length===0&&inv.variants[0].stock===p.variants[0].stock-2,'Bag cleared and stock delta '+(p.variants[0].stock-inv.variants[0].stock));
 if(!paid)return;
 await button('View order').click();
 await button('Download invoice').waitFor();
 await page.goto(web+'/orders');await button('View order').click();
 const [download]=await Promise.all([page.waitForEvent('download'),button('Download invoice').click()]);
 await download.saveAs(require('path').join(out,'test-mode-order.pdf'));
 await button('Reorder available pieces').click();
 await page.waitForURL(web+'/bag');
 await button('Save for later').waitFor();
 await page.goto(web+'/orders');await button('View order').click();
 await button('Cancel this order').click();
 await page.locator('textarea').fill('QA cancellation');
 await button('Confirm cancellation').click();
 await wait(2500);
 const state=await dep('./models/Order').findById(order._id);
 record('JOURNEY',state.orderStatus==='cancelled'&&download.suggestedFilename().includes(order.invoiceNumber),'Category to invoice, reorder and cancellation '+state.orderStatus);
 }
 }
 }
};
