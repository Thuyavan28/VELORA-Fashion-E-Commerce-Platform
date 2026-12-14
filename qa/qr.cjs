module.exports=async({web,account,serve,products,call,record,wait,config,out})=>{
 if(!config.RAZORPAY_KEY_ID.startsWith('rzp_test_'))throw Error();
 const a=await account('qr'),p=products.find(p=>p.variants[0].stock>3);
 const address=(await call(a,'/addresses','POST',{recipientName:'QA Shopper',phone:'9000090000',line1:'Test Street 1',city:'Chennai',state:'Tamil Nadu',postalCode:'600001',isDefault:true})).data;
 await call(a,'/bag/items','POST',{productId:p._id,variantId:p.variants[0]._id,quantity:2});
 const quote=(await call(a,'/bag')).data;
 const {order,keyId}= (await call(a,'/payments/create-order','POST',{addressId:address._id,quoteToken:quote.quoteToken})).data;
 const browser=await serve();
 await Promise.all([390,1280].map(async width=>{
 const page=await browser.newPage({viewport:{width,height:840},isMobile:width===390,hasTouch:width===390,...(width===390?{userAgent:'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Mobile Safari/537.36'}:{})});
 await page.route(web+'/test',route=>route.fulfill({contentType:'text/html',body:'<html><head><meta name="viewport" content="width=device-width"></head><body></body></html>'}));await page.goto(web+'/test');await page.addScriptTag({url:'https://checkout.razorpay.com/v1/checkout.js'});
 await page.evaluate(opts=>new window.Razorpay({...opts,handler:()=>{}}).open(),{key:keyId,order_id:order.razorpayOrderId,amount:order.totalAmount,currency:'INR',name:'VELORA',prefill:{contact:'9000090000',email:a.email},config:{display:{blocks:{qr:{name:'Scan QR code',instruments:[{method:'upi',flows:['qr']}]}},sequence:['block.qr'],preferences:{show_default_blocks:false}}}});
 await wait(8500);
 const f=page.frames().find(f=>f.url().startsWith('https://api.razorpay.com/'));
 await f?.getByText(/UPI ?\/ ?QR|^UPI$|Show QR/i).first().click({timeout:2500}).catch(()=>{});
 await wait(3000);
 await page.screenshot({path:require('path').join(out,'qr-'+width+'.jpg')});
 record('Provider-'+width,!!f,(await f?.locator('body').innerText())?.replace(/[\d ]{6,}/g,' ').slice(-430));
 }));
};
