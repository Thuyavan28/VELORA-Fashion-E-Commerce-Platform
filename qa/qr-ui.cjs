module.exports=async({web,account,serve,products,call,record,wait,config,dep,out})=>{
 if(!config.RAZORPAY_KEY_ID?.startsWith('rzp_test_')||!config.RAZORPAY_KEY_SECRET)return record('OR-03','BLOCKED','Test credentials unavailable');
 const a=await account('sandbox'),p=products.find(p=>p.variants[0].stock>3);
 await call(a,'/addresses','POST',{recipientName:'QA Shopper',phone:'9000090000',line1:'Test Street 1',city:'Chennai',state:'Tamil Nadu',postalCode:'600001',isDefault:true});
 await call(a,'/bag/items','POST',{productId:p._id,variantId:p.variants[0]._id,quantity:2});
 const browser=await serve(),c=await browser.newContext({viewport:{width:390,height:850},reducedMotion:'reduce'}),page=await c.newPage();
 const button=name=>page.getByRole('button',{name,exact:true}).first();
 page.setDefaultTimeout(20000);
 await page.goto(web+'/login');
 await button('Light mode').click();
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

 record('single',!(await button('Pay by UPI QR').count()),'No standalone QR button');
 const pay=button('Pay securely');
 const white=await pay.getByText('Pay securely').evaluate(el=>getComputedStyle(el).color);
 record('white',white==='rgb(255, 255, 255)',white);
 const requests=[];
 page.on('request',r=>{if(r.url().endsWith('/payments/create-order')&&r.method()==='POST')requests.push(1)});
 await pay.evaluate(el=>{ el.click(); el.click() });
 record('blocked',await pay.isDisabled(),'Payment blocked during processing');
 await wait(10000);
 const f=page.frames().find(f=>f.url().startsWith('https://api.razorpay.com/'));
 let body=await f?.locator('body').innerText();
 record('methods',/Cards?/i.test(body)&&/Netbanking|Net banking/i.test(body),'Razorpay offers cards and netbanking');
 record('initial',!!body?.includes('UPI / QR')||!!body?.includes('Scan the QR'),'QR method visible');
 if(!body?.includes('Scan the QR')){
   await f?.getByText(/UPI ?\/ ?QR|^UPI$|Show QR/i).first().click({timeout:3500}).catch(()=>{});
   await wait(4500);
   body=await f?.locator('body').innerText();
 }
 record('QR',requests.length===1&&!!body?.includes('UPI QR')&&body.includes('Scan the QR'),'Requests '+requests.length+', hosted QR instructions '+!!body?.includes('Scan the QR')+', status '+created);
 await c.close();
};
