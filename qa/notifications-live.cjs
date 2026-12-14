// No mocked browser API responses, admin access or broadcast messages.
// Run the real reminder job against an isolated shopper with a short QA eligibility window.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {chromium}=require('playwright'),dep=require('node:module').createRequire(path.resolve('backend/package.json'));
const site='https://velora-fashion.expo.app',base='https://velora-fashion-e-commerce-platform-psi.vercel.app/api/v1';
const {parsed}=dep('dotenv').config({path:'backend/.env',quiet:true});
const db=dep('mongoose'), uid=()=>crypto.randomBytes(14).toString('hex');
const rows=[],report=()=>fs.writeFileSync('test-results/notifications-live.json',JSON.stringify({site,base,time:new Date(),rows},null,2));
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const log=(test,ok,detail)=>{rows.push({test,ok,detail});report();console.log(test,ok,detail??'');if(!ok)throw Error(test)};
const request=async(token,url,method='GET',body)=>{
 const r=await fetch(base+url,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),'Content-Type':'application/json','Idempotency-Key':uid()},body:body&&JSON.stringify(body)});
 return {code:r.status,...(r.status===204?{}:await r.json())};
};
const account=async()=>{
 const email='velora-qa-'+uid()+'@example.com',password=uid();
 const r=await request(null,'/auth/register','POST',{email,password,fullName:'Notification QA'});
 if(!r.data?.accessToken)throw Error('Registration HTTP '+r.code);
 return {email,password,token:r.data.accessToken,id:r.data.user._id};
};
const button=(p,name)=>p.getByRole('button',{name,exact:true}).first();
const until=async fn=>{for(let i=0;i<50;i++){if(await fn())return true;await wait(400)}return false};
const ready=p=>p.waitForFunction(()=>Object.keys(localStorage).some(k=>k.startsWith('@app/notifications/seen/')));
const errors=[],sockets=[];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.QA_CHROME});
 let a,b;
 try{
 const build=fs.readdirSync('frontend/dist/_expo/static/js/web').find(s=>s.startsWith('__common-'));
 const goto=async(p,route)=>{
   for(let i=0;i<54;i++){
     const response=await p.goto(site+route+'?notificationCheck='+uid(),{waitUntil:'domcontentloaded'});
     if((await response.text()).includes(build)){ console.log('release matched',route);return; }
     await wait(2500);
   }
   throw Error('Waiting for release');
 };
 await db.connect(parsed.MONGODB_URI);
 const User=dep('./models/User'),Notice=dep('./models/Notification');
 a=await account();b=await account();
 const owner=new db.Types.ObjectId(a.id);
 if(!await User.exists({_id:owner,email:a.email}))throw Error('Database mismatch');
 const login=async width=>{
   const p=await browser.newPage({viewport:{width,height:880},reducedMotion:'reduce'});
   p.setDefaultTimeout(23000);
   p.on('pageerror',e=>errors.push(e.name));
   p.on('websocket',ws=>ws.on('framereceived',frame=>{if(String(frame.payload).includes('notification:'))sockets.push(width)}));
   await goto(p,'/login');
   await button(p,'Use device setting').click();
   await p.locator('input').nth(0).fill(a.email);
   await p.locator('input').nth(1).fill(a.password);
   await button(p,'Sign in').click();
   await p.waitForURL(site+'/');await ready(p);
   return p;
 };
 const [A,B]=await Promise.all([login(390),login(1366)]);
 const p=(await request(a.token,'/products?limit=40')).data.find(x=>x.variants[0].stock>=4);
 const add=async()=>{
   const added=await request(a.token,'/bag/items','POST',{productId:p._id,variantId:p.variants[0]._id,quantity:1});
   if(added.code>=300)throw Error('Add HTTP '+added.code);
 };
 process.env.ABANDONED_CART_HOURS='0.0003';
 const job=async()=>{await wait(1450);await dep('./jobs').abandonedCarts(owner)};
 const inbox=()=>request(a.token,'/notifications');
 const title='Still thinking it over?',toast=p=>button(p,'Dismiss notification');
 const count=async(p,n)=>button(p,n?'Notifications, '+n+' unread':'Notifications').isVisible();
 const counter=async(p,n)=>until(()=>count(p,n));
 const prefs=async p=>{await goto(p,'/settings/notifications');await p.getByLabel('Bag reminders',{exact:true}).first().waitFor()};
 const toggle=p=>p.getByLabel('Bag reminders',{exact:true}).first();
 const pref=async enabled=>(await request(a.token,'/notifications/preferences')).data.abandoned_cart===enabled;
 await Promise.all([prefs(A),prefs(B)]);
 await toggle(A).click();
 log('Mute stored',await until(()=>pref(false)));
 log('Preference synced to second session',await until(async()=>!await toggle(B).isChecked()));
 await add();await job();
 log('Muted job suppressed',await Notice.countDocuments({userId:owner,status:'suppressed'})===1&&(await inbox()).meta.unread===0);
 await toggle(A).click();log('Opt in',await until(()=>pref(true)));
 await Promise.all([goto(A,'/'),goto(B,'/')]);
 await Promise.all([button(A,'Notifications').waitFor(),button(B,'Notifications').waitFor()]);
 await add();await job();const start=Date.now();
 await Promise.all([toast(A).waitFor(),toast(B).waitFor()]);
 log('Automatic toast and badges',await count(A,1)&&await count(B,1),{ms:Date.now()-start,socketEvents:sockets.length});
 await dep('./jobs').abandonedCarts(owner);
 const list=await inbox(),first=list.data[0];
 log('Deduplication and timestamps',list.data.length===1&&!!first.createdAt&&first.category==='abandoned_cart'&&first.title===title);
 const other=await request(b.token,'/notifications/'+first._id+'/read','PATCH',{});
 await request(b.token,'/notifications/'+first._id,'DELETE');
 log('Account isolation',other.code===404&&(await request(b.token,'/notifications')).data.length===0&&(await inbox()).meta.unread===1);
 await button(A,'Notifications, 1 unread').click();
 await button(A,'View details').click();
 await A.waitForURL('**/bag');
 log('Inbox to bag and cross-session read',await counter(B,0)&&(await inbox()).meta.unread===0);
 await B.context().setOffline(true);
 await add();await job();
 log('Offline persistence', (await inbox()).meta.unread===1);
 await B.context().setOffline(false);
 log('Reconnect without page reload',await counter(B,1));
 await B.reload();await button(B,'Notifications, 1 unread').waitFor();
 log('Restart without duplicate toast',!await toast(B).isVisible());
 await button(B,'Notifications, 1 unread').click();
 await button(B,'Mark all as read').click();
 log('Mark all as read',await until(async()=>(await inbox()).meta.unread===0));
 await button(B,'Delete notification: '+title).click();await button(B,'Delete').click();
 log('Delete and persistent history',await until(async()=>(await inbox()).data.length===1));
 const saved=await Notice.find({userId:owner}).lean();
 log('Atlas audit',saved.length===3&&saved.some(r=>r.deletedAt)&&saved.some(r=>r.readAt),saved.map(r=>r.status));
 log('Web runtime errors',errors.length===0,errors);
 }catch(error){
    for(const c of browser.contexts()) for (const p of c.pages()){
      const excerpt=await p.locator('body').innerText({timeout:2000}).catch(()=>'');
      console.log(new URL(p.url()).pathname,excerpt.replace(/\S+@\S+/g,'[redacted]').slice(0,94),errors);
    }
    throw error;
 }finally{
 await browser.close();
 if(a){
 const items=(await request(a.token,'/bag')).data?.items||[];
 for(const row of items)await request(a.token,'/bag/items/'+row._id,'DELETE',{version:row.version});
 }
 for(const u of [a,b])if(u)await request(u.token,'/auth/logout','POST',{});
 await db.disconnect();
 }
})().catch(e=>{console.error(e.name,e.message.slice(0,230),e.stack?.split('\n').filter(l=>l.includes('notifications-live')).slice(-2));process.exitCode=1})
