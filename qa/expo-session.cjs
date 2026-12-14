const {chromium}=require('playwright'),fs=require('node:fs'),crypto=require('node:crypto');
const origin='https://velora-fashion.expo.app',api='https://velora-fashion-e-commerce-platform-psi.vercel.app/api/v1';
(async()=>{
 const email='velora-qa-'+crypto.randomBytes(6).toString('hex')+'@example.com',password=crypto.randomBytes(20).toString('hex');
 const browser=await chromium.launch({executablePath:process.env.QA_CHROME});
 const pg=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 const records=[],calls=[],errors=[];
 const cdp=await pg.context().newCDPSession(pg);
 await cdp.send('Network.enable');
 cdp.on('Network.responseReceivedExtraInfo',e=>{for(const b of e.blockedCookies||[])errors.push(...b.blockedReasons)});
 const log=(name,pass,detail)=>{records.push({name,pass,detail});console.log(name,pass,detail);if(!pass)process.exitCode=1};
 const wait=ms=>pg.waitForTimeout(ms);
 const text=t=>pg.getByText(t,{exact:true}).first(),btn=t=>pg.getByRole('button',{name:t,exact:true}).first();
 const go=async p=>{await pg.goto(origin+p,{waitUntil:'domcontentloaded'});await wait(1900)};
 const read=route=>pg.evaluate(async url=>{const r=await fetch(url,{credentials:'include'});return r.ok?(await r.json()).data:null},api+route);
 pg.setDefaultTimeout(13000);
 pg.on('response',r=>{if(r.url().startsWith(api))calls.push([r.request().method(),new URL(r.url()).pathname.replace(/[a-f0-9]{24}/g,':id'),r.status()])});
 pg.on('pageerror',e=>errors.push(e.name));
 try{
 const p=(await (await fetch(api+'/products?limit=50')).json()).data.find(x=>x.variants.length===1&&x.variants[0].stock>0);
 await go('/product/'+p._id);
 await btn('Use device setting').click();
 await btn('Sign in to shop').waitFor();
 await wait(1200);
 await go('/signup');
 for(const [i,v] of ['VELORA QA',email,password].entries())await pg.locator('input').nth(i).fill(v);
 await btn('Create account').click();
 await pg.waitForURL(origin+'/');await wait(3500);
 const cookies=await pg.context().cookies(api);
 log('Signup',!!(await read('/auth/me')),cookies.map(c=>({secure:c.secure,sameSite:c.sameSite,httpOnly:c.httpOnly})));
 await pg.reload();await wait(2500);
 log('Session restored',!!(await read('/auth/me')),new URL(pg.url()).pathname);
 if(!await read('/auth/me'))return;
 const test=async(name,f)=>{try{await f()}catch(e){log(name,false,e.name+' '+new URL(pg.url()).pathname)}};
 await test('Activity',async()=>{
 const rows=await read('/activity/recently-viewed');
 log('Activity',rows.some(i=>i._id===p._id)&&await text('Continue shopping').isVisible(),{rows:rows.length});
 });
 await test('Recommendations',async()=>{
 const rec=await read('/recommendations');
 log('Recommendations',rec.length>0&&new Set(rec.map(x=>x._id)).size===rec.length&&await text('You may also like').isVisible(),{count:rec.length});
 });
 await test('Bag',async()=>{
 await btn('Quick view '+p.name).click();await btn('Add to bag').click();await wait(1600);
 await go('/bag');await btn('Save for later').click();await btn('Move to bag').click();await btn('Save for later').waitFor();
 const restored=(await read('/bag')).items.find(x=>x.itemState==='active');
 await pg.getByRole('button',{name:/^Remove( from bag)?$/}).first().click();await wait(1600);
 log('Bag',!!restored&&(await read('/bag')).items.length===0,'Add, save, restore, remove');
 });
 await test('Theme',async()=>{
 await go('/settings/appearance');await btn('Dark mode').click();await wait(1800);await pg.reload();await wait(2400);
 const pref=await read('/preferences');log('Theme',pref.theme==='dark'&&await pg.evaluate(()=>localStorage.getItem('@app/theme')==='"dark"'),pref.theme);
 });
 await test('Inbox',async()=>{await go('/notifications');await text('No unread notifications').waitFor();log('Inbox',Array.isArray(await read('/notifications')),'Empty test inbox')});
 await test('Orders',async()=>{await go('/orders');await text('No orders here yet').waitFor();log('Orders',Array.isArray(await read('/orders')),'Empty order history')});
 await go('/profile');await btn('Log out').click();await pg.waitForURL('**/login');log('Logout',!await read('/auth/me'),'Session cleared');
 await pg.locator('input').first().fill(email);
 await pg.locator('input').nth(1).fill(password);
 await btn('Sign in').click();await pg.waitForURL(origin+'/');await wait(1800);
 log('Login',!!await read('/auth/me'),'Existing test account');
 await go('/profile');await btn('Log out').click();await pg.waitForURL('**/login');
 }catch(e){log('Session',false,e.name+' '+new URL(pg.url()).pathname)}
 finally{
 fs.writeFileSync('test-results/expo-session.json',JSON.stringify({origin,api,records,calls,errors},null,2));await browser.close();
 }
})()
