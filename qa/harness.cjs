const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),http=require('node:http'),{spawn}=require('node:child_process');
const root=path.resolve(__dirname,'..'), out=path.join(root,'test-results',process.env.VELORA_NOTIFY_QA==='1'?'notification-audit':''), visual=['extra','visual','decline','journey'].includes(process.argv[2]),port=visual?5318:process.argv[2]==='api'?5317:5316,api='http://localhost:'+port+'/api/v1', web=visual?'http://localhost:4318':'http://localhost:4316';
const dep=require('module').createRequire(path.join(root,'backend/package.json'));
const {parsed:env}=dep('dotenv').config({path:path.join(root,'backend/.env'),quiet:true});
const m=dep('mongoose'),rand=()=>crypto.randomBytes(24).toString('hex');
const db='velora_qa_'+crypto.randomBytes(7).toString('hex');
const mongo=new URL(env.MONGODB_URI);
if(mongo.protocol!=='mongodb+srv:'||!mongo.hostname.endsWith('.mongodb.net'))throw Error('Atlas required');
mongo.pathname='/'+db;
const config={...process.env,RAZORPAY_KEY_ID:env.RAZORPAY_KEY_ID||'',RAZORPAY_KEY_SECRET:env.RAZORPAY_KEY_SECRET||'',MONGODB_URI:mongo.href,PORT:String(port),HOST:'127.0.0.1',NODE_ENV:'development',CORS_ORIGINS:web,COOKIE_SAME_SITE:'lax',JWT_SECRET:rand(),JWT_REFRESH_SECRET:rand(),RAZORPAY_WEBHOOK_SECRET:rand(),DOTENV_CONFIG_QUIET:'true'};
if(config.RAZORPAY_KEY_ID&&!config.RAZORPAY_KEY_ID.startsWith('rzp_test_'))throw Error('Test mode only');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const events=[],elapsed=Date.now(),name=process.argv[2];
if(!['provider-hook','public-callbacks','qr-ui','qr','callbacks','guards','extra','api','cancel','decline','journey','browser','visual','payment','performance'].includes(name))throw Error('Choose QA suite');
fs.mkdirSync(out,{recursive:true});
function record(ids,ok,detail){
 const status=typeof ok==='string'?ok:ok?'PASS':'FAIL';
 events.push({ids,status,detail,ms:Date.now()-elapsed});
 console.log(ids,status,detail);
 fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify({started:new Date(elapsed),db,events},null,2));
}
let proc,site,browser,sandbox;
const stop=async()=>{if(proc&&proc.exitCode===null){proc.kill();if(proc.exitCode===null)await new Promise(r=>proc.once('exit',r))}};
async function start(){
 proc=spawn(process.execPath,['server.js'],{cwd:path.join(root,'backend'),env:config,windowsHide:true,stdio:'ignore'});
 for(let i=0;i<80;i++){await wait(450);if(proc.exitCode!==null)throw Error('API startup failed');try{if((await fetch(api.replace('/api/v1','/health'))).ok)return}catch{}}
 throw Error('API startup timed out');
}
async function serve(){
 const express=dep('express'),app=express(),dir=path.join(root,visual?'frontend/dist/qa-visual':'frontend/dist/qa-run');
 app.use(express.static(dir));app.use((req,res)=>res.sendFile(path.join(dir,'index.html')));
 site=http.createServer(app);await new Promise(r=>site.listen(visual?4318:4316,'127.0.0.1',r));
 const {chromium}=require('playwright');
 browser=await chromium.launch({headless:true,executablePath:process.env.QA_CHROME||undefined});
 return browser;
}
async function call(user,route,method='GET',body,extra={}){
 const t=performance.now();
 const res=await fetch(api+route,{method,headers:{'Content-Type':'application/json','Idempotency-Key':crypto.randomUUID(),...(user?{Authorization:'Bearer '+user.accessToken}:{}),...extra},body:body===undefined?undefined:JSON.stringify(body)});
 const raw=await res.arrayBuffer();
 const value=res.headers.get('content-type')?.includes('application/json')?JSON.parse(Buffer.from(raw).toString()):{pdf:Buffer.from(raw)};
 return {...value,status:res.status,ms:Math.round(performance.now()-t),headers:res.headers};
}
const account=async tag=>{
 const data={fullName:'QA Shopper',email:tag+'@example.com',password:rand()};
 const res=await call(null,'/auth/register','POST',data);
 if(!res.data)throw Error('Registration '+res.status);
 return {...res.data,...data};
};
(async()=>{
 if(name==='provider-hook'||process.env.VELORA_NOTIFY_QA==='1'){
   sandbox=await dep('mongodb-memory-server').MongoMemoryReplSet.create({replSet:{count:1,storageEngine:'wiredTiger'}});
   config.MONGODB_URI=sandbox.getUri(db);
 }
 await m.connect(config.MONGODB_URI,{serverSelectionTimeoutMS:15000});
 if(m.connection.name!==db||(await m.connection.db.listCollections().toArray()).length)throw Error('Refusing nonempty database');
 const Product=dep('./models/Product');
 await dep('./scripts/seed').seed();
 const products=await Product.find().sort({slug:1}).lean();
 if(products.length!==108)throw Error('Seed count');
 if(await fetch(api.replace('/api/v1','/health')).catch(()=>null))throw Error('Port occupied');
 await start();
 record('ENV',true,sandbox?'Isolated MongoDB replica, 108 products, Express health OK':'Fresh Atlas database, 108 products, Express health OK');
 await require('./'+name+'.cjs')({m,api,web,dep,record,wait,call,account,products,serve,stop,start,config,out,rand});
 if(!events.some(e=>e.ids!=='ENV')||events.some(e=>e.status!=='PASS'))process.exitCode=1;
})().catch(e=>{console.log('Stopped',e.name,e.code||'',e.stack?.split('\n').filter(l=>l.includes('qa'+path.sep)).slice(-3));process.exitCode=1})
.finally(async()=>{await browser?.close();site?.close();await stop();await m.disconnect();await sandbox?.stop();});
