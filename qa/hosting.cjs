const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path');
const site=process.argv[2]||'http://localhost:8081',backend='https://velora-fashion-e-commerce-platform-psi.vercel.app';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.QA_CHROME});
 const results=[];
 try{
 const product=(await (await fetch(backend+'/api/v1/products?limit=1')).json()).data[0];
 for(const width of [390,1440]){
 const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
 const errors=[],api=[];
 page.on('console',m=>{if(/font|OTS parsing/i.test(m.text()))console.log(m.text().slice(0,200))});
 page.on('requestfailed',r=>{if(r.failure()?.errorText!=='net::ERR_ABORTED')console.log('failed',new URL(r.url()).pathname,r.failure()?.errorText)});
 page.on('pageerror',e=>errors.push(e.name));
 page.on('response',r=>{if(r.url().startsWith(backend+'/api/v1/'))api.push([new URL(r.url()).pathname,r.status()])});
 if(!process.argv[2])await page.route(site+'/**',async route=>{
   const url=new URL(route.request().url());
   const root=path.resolve('frontend/dist');
   const file=path.resolve(root,'.'+decodeURIComponent(url.pathname));
   if(file!==root&&!file.startsWith(root+path.sep))return route.abort();
   await route.fulfill({path:fs.existsSync(file)&&fs.statSync(file).isFile()?file:path.join(root,'index.html')});
 });
 for(const target of ['/','/login','/signup','/product/'+product._id]){
 const start=Date.now();
 const r=await page.goto(site+target,{waitUntil:'domcontentloaded'});
 const mode=width===390?'dark':'system';
 if(target==='/'){
   for(const name of ['Light mode','Dark mode','Use device setting'])await page.getByRole('button',{name,exact:true}).waitFor({timeout:20000});
   await page.getByRole('button',{name:mode==='dark'?'Dark mode':'Use device setting',exact:true}).click();
   await page.getByText('Choose your appearance').waitFor({state:'hidden'});
 }
 const productPage=target.startsWith('/product');
 const ready=await (productPage?page.getByRole('button',{name:'Sign in to shop'}).first():page.locator('input').first()).waitFor({timeout:35000}).then(()=>true,()=>false);
 if(target==='/login'&&ready){
   const sign=page.getByRole('button',{name:'Sign in',exact:true}).first();
   await sign.click({timeout:12000});
   if(!await sign.isDisabled())throw Error('Submit did not lock');
   await page.waitForTimeout(850);
   if(await sign.isDisabled())throw Error('Submit stayed locked after validation');
   console.log(width,'submit locked and recovered');
 }
 if(target==='/'){
   const fonts=await page.evaluate(async()=>{
     await document.fonts.ready;
     await Promise.allSettled([...document.fonts].map(font=>font.load()));
     return Array.from(document.fonts).filter(font=>/Inter_|Outfit_/.test(font.family)&&font.status==='loaded').map(font=>font.family);
   });
   console.log(width,'loaded fonts',fonts.length);
   if(fonts.length<6)throw Error('Missing web fonts '+fonts.join(','));
 }
 const ui=await page.evaluate(()=>({text:document.body.innerText.trim().length,overflow:document.documentElement.scrollWidth-innerWidth}));
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('@app/theme')));
 const ok=saved===mode&&!await page.getByText('Choose your appearance').isVisible()&&ready&&r.ok()&&ui.text>0&&ui.overflow<=1&&!errors.length&&(!productPage||api.some(([route,code])=>route.endsWith(product._id)&&code===200));
 results.push({width,target,status:r.status(),ok,ui,errors:[...errors],api:api.splice(0)});
 console.log(width,target,r.status(),ok,ui,errors,Date.now()-start,ready?'':(await page.locator('body').innerText()).slice(0,90));
 }
 await page.close();
 }
 fs.writeFileSync('test-results/'+(process.argv[2]?'expo-live':'expo-local')+'.json',JSON.stringify({site,backend,results},null,2));
 if(results.some(r=>!r.ok))process.exitCode=1;
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1})
