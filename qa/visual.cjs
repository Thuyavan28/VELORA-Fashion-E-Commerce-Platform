const path=require('path');
module.exports=async({web,api,account,serve,products,call,record,wait,out,rand,dep})=>{
 const browser=await serve(),ctx=await browser.newContext({viewport:{width:390,height:844},colorScheme:'dark',reducedMotion:'no-preference'});
 const page=await ctx.newPage(),p=products.find(p=>p.variants[0].stock>=3);
 page.setDefaultTimeout(20000);
 const errors=[],broken=new Set();
 page.on('pageerror',e=>errors.push(e.name));
 page.on('response',r=>{if(r.status()>=400&&r.request().resourceType()==='image')broken.add(new URL(r.url()).hostname)});
 const go=route=>page.goto(web+route,{waitUntil:'domcontentloaded'}),shot=name=>page.screenshot({path:path.join(out,name+'.jpg'),quality:80});
 await go('/signup');await wait(1900);await shot('splash-dark');
 await page.getByRole('button',{name:'Use device setting'}).click();
 const input=page.locator('input');
 await input.nth(0).fill('QA Tester');await input.nth(1).fill('visual@example.com');await input.nth(2).fill(rand());
 await page.getByRole('button',{name:'Create account'}).click();
 await page.waitForURL(web+'/');await wait(2200);
 record('SIGNUP',true,'Registered via form, navigated to home');
 const apiRequest=async (route,data)=>ctx.request.post(api+route,{headers:{Origin:web,'Idempotency-Key':rand()},data});
 await apiRequest('/addresses',{recipientName:'QA Tester',phone:'9000090000',line1:'Test Street 1',city:'Chennai',state:'Tamil Nadu',postalCode:'600001',isDefault:true});
 await apiRequest('/bag/items',{productId:p.id||String(p._id),variantId:String(p.variants[0]._id),quantity:1});
 await apiRequest('/wishlist',{productId:String(p._id)});
 const slide=async()=>page.locator('body').innerText().then(s=>s.split('Shop by category')[0].slice(-125));
 const first=await slide();await wait(5600);const second=await slide();
 const pause=page.getByLabel('Pause campaigns').first();
 await pause.click({timeout:4000}).catch(()=>{});
 record('CAROUSEL',first!==second&&await page.getByLabel('Resume campaigns').first().isVisible(),{first,second});
 await page.emulateMedia({reducedMotion:'reduce'});
 const pages={home:'/',collections:'/categories',grid:'/category/'+p.category,search:'/search',product:'/product/'+p._id,wishlist:'/wishlist',bag:'/bag',checkout:'/checkout',profile:'/profile',orders:'/orders',inbox:'/notifications',history:'/recently-viewed',settings:'/settings',appearance:'/settings/appearance',addresses:'/addresses',alerts:'/settings/notifications',payments:'/settings/payments'};
 for(const [name,route] of Object.entries(pages)){
   if(name!=='home'){await go(route);await wait(2700)}
   const results=[];
   for(const colorScheme of ['light','dark']){
    await page.emulateMedia({colorScheme});await wait(500);
    for(const width of [320,375,390,430,768,1024,1280,1440,1920]){
     await page.setViewportSize({width,height:width>700?960:844});await wait(190);
     const result=await page.evaluate(()=>{
       const bg=document.elementsFromPoint(10,100).map(el=>getComputedStyle(el).backgroundColor).find(v=>['rgb(0, 0, 0)','rgb(255, 255, 255)'].includes(v));
       const el=document.getElementById('velora-page-scroll');
       return {width:innerWidth,overflow:Math.max(document.documentElement.scrollWidth-innerWidth,(el?.scrollWidth||0)-(el?.clientWidth||0)),text:document.body.innerText.trim().length,bg};
     });
     results.push({...result,colorScheme});
     if([390,768,1440].includes(width)&&['home','collections','bag','product','checkout','profile','orders','inbox'].includes(name))await shot(name+'-'+width+'-'+colorScheme);
    }
   }
   record('UI-'+name,results.every(r=>r.overflow<=1&&r.text>5&&r.bg===(r.colorScheme==='dark'?'rgb(0, 0, 0)':'rgb(255, 255, 255)'))&&new URL(page.url()).pathname===route,{route:name,results});
 }
 record('UI-RUNTIME',errors.length===0&&broken.size===0,{errors,failedImageHosts:[...broken]});
};
