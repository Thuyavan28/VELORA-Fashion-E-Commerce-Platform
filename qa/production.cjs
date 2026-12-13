// Non-mutating smoke test. Private methods use no credentials or valid input.
const fs = require('node:fs');
const origin = 'https://velora-fashion-e-commerce-platform-psi.vercel.app';
const source = fs.readFileSync('backend/app.js','utf8');
const mounts = [...source.matchAll(/app\.use\('(\/api\/v1\/[^']+)', require\('\.\/routes\/([A-Za-z]+)'\)\)/g)];
const rows = [];
async function check(method,path,expected,headers={}) {
  const r = await fetch(origin+path, {method,headers,body:path==='/api/v1/auth/refresh'?'{}':undefined,redirect:'manual',signal:AbortSignal.timeout(25000)});
  const json=await r.json().catch(()=>null);
  const ok=r.status===expected && (method==='OPTIONS'? r.headers.get('access-control-allow-origin')===headers.Origin && r.headers.get('access-control-allow-credentials')==='true':!!json);
  const row={method,path,expected,actual:r.status,ok};
  if(Array.isArray(json?.data)) row.count=json.data.length;
  rows.push(row);
  console.log(method,path,r.status,ok?'PASS':'FAIL',row.count??'');
  return json;
}
(async()=>{
 await check('GET','/',200);
 const h=await check('GET','/health',200);
 if(h?.status!=='ok')throw Error('Not ready');
 const products=await check('GET','/api/v1/products',200);
 const categories=await check('GET','/api/v1/categories',200);
 const id=products.data[0]._id,category=categories.data[0]._id;
 const dummy='0'.repeat(24);
 for(const [,base,file] of mounts) {
  const router=require('../backend/routes/'+file);
  for(const {route} of router.stack.filter(l=>l.route)) {
   for(const verb of Object.keys(route.methods)) {
    const method=verb.toUpperCase();
    const open=['Productroutes','Categoryroutes','Recommendationroutes'].includes(file);
    const path=(base+route.path).replace(/\/$/,'').replace(/:\w+/,open?(file==='Categoryroutes'?category:id):dummy);
    if(['/api/v1/products','/api/v1/categories'].includes(path))continue;
    const noBody=['/api/v1/auth/login','/api/v1/auth/register'].includes(path);
    await check(method,path+(path.endsWith('/search')?'?q=shirt':''),open?200:noBody?400:401,method==='GET'?{}:{'Content-Type':'application/json'});
   }
  }
 }
 await check('POST','/api/v1/payments/webhook',400,{'Content-Type':'application/json'});
 await check('OPTIONS','/api/v1/auth/login',204,{Origin:'http://localhost:8081','Access-Control-Request-Method':'POST'});
 await check('GET','/api/v1/products',200,{Origin:'http://localhost:8081'});
 const report={origin,checked:new Date(),products:products.meta?.total,categories:categories.data.length,passed:rows.filter(x=>x.ok).length,total:rows.length,rows};
 fs.writeFileSync('test-results/production.json',JSON.stringify(report,null,2));
 console.log(report.passed,report.total,report.products,report.categories);
 if(report.passed!==report.total)process.exitCode=1;
})().catch(e=>{console.error(e.message);process.exitCode=1});
