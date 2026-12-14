module.exports=async({web,account,serve,products,call,record,wait,dep})=>{
 const browser=await serve(),a=await account('first'),b=await account('second');
 const page=await browser.newPage({colorScheme:'dark',viewport:{width:390,height:844}});
 const btn=name=>page.getByRole('button',{name,exact:true}).first();
 const bg=()=>page.evaluate(()=>document.elementsFromPoint(10,100).map(el=>getComputedStyle(el).backgroundColor).find(v=>['rgb(0, 0, 0)','rgb(255, 255, 255)'].includes(v))||'none');
 const dark='rgb(0, 0, 0)',light='rgb(255, 255, 255)';
 const login=async u=>{
 await page.locator('input').first().fill(u.email);
 await page.locator('input').nth(1).fill(u.password);
 await btn('Sign in').click();await page.waitForURL(web+'/');await wait(1500);
 };
 await page.goto(web+'/login',{waitUntil:'domcontentloaded'});
 const samples=[];
 for(let i=0;i<90;i++){samples.push(await bg());await wait(100)}
 await btn('Use device setting').click();
 await btn('Sign in').waitFor();
 const first=await bg();
 record('TH-09',samples.every(s=>s===dark),{samples:[...new Set(samples)],blank:samples.filter(s=>s==='none').length,count:samples.length});
 await page.emulateMedia({colorScheme:'light',reducedMotion:'reduce'});await wait(1000);
 record('TH-01',first===dark&&await bg()===light,{first,now:await bg()});
 await login(a);await page.goto(web+'/settings/appearance');await btn('Use device setting').click();await wait(800);
 await page.emulateMedia({colorScheme:'dark'});await wait(1000);
 record('TH-08',await bg()===dark&&(await call(a,'/preferences')).data.theme==='system','System setting. Canvas '+await bg());
 const bounds=await Promise.all(['Light mode','Dark mode','Use device setting'].map(async name=>({name,...await btn(name).boundingBox()})));
 record('TH-12',bounds.every(b=>b.width>=44&&b.height>=44),bounds);
 await page.route('**/preferences/theme',r=>r.abort());
 await btn('Light mode').click();await wait(1700);
 const pending=await page.getByText(/synchronization is pending/).isVisible()&&await bg()===light;
 await page.unroute('**/preferences/theme');
 await page.goto(web+'/profile');await btn('Log out').click();await page.waitForURL('**/login');
 await login(b);const restored=await bg();
 record('TH-13',pending&&restored===dark&&(await call(b,'/preferences')).data.theme==='system',{pending,restored});
 const second=(await call(null,'/auth/login','POST',{email:a.email,password:a.password})).data;
 const p=products.find(x=>x.variants[0].stock>4);
 const requests=await Promise.all([a,second].map(user=>call(user,'/bag/items','POST',{productId:p._id,variantId:p.variants[0]._id,quantity:1})));
 const rows=await dep('./models/Bag').find({userId:a.user._id});
 record('SC-11',rows.length===1&&rows[0].quantity===2,{responses:requests.map(x=>x.status),rows:rows.length,quantity:rows[0]?.quantity});
};
