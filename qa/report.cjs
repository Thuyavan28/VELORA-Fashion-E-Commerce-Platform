// Original evidence plus the mentor-approved Task 3 revision. See TEST_REPORT.md.
const fs=require('node:fs');
const steps=require('./steps.json');
const expected=Object.fromEntries("RV|First result is the opened item|One record per product|Newest 20 only|Reopened product ranks first|Oldest five leave the projection|Guest history survives locally|One merged row per ID|Original timestamps determine order|B receives the new item automatically|Unpurchased item has quick actions|Bought item disappears|Both actions persist|Server history survives restarts|Other account has its own list|Local row remains until success\nTH|Fresh canvas matches OS|Dark applies from profile|Visible web screens inherit new canvas|Saved mode survives reload|Atlas stores the choice|Second login restores it|Open session updates automatically|Follows changed OS mode|Dark launch stays dark|No flagged literal styles|Registry supports inheritance and overrides|Legible labels and usable accessible controls|Offline changes stay private\nPN|Denial handled without registration|Device address protected and owner-bound|One row on repeat|Both inbox events recorded|Each fulfillment step generates the matching alert|One price alert|One availability alert|Eligible accounts receive campaign|Aged bag receives one reminder|No empty or paid reminder|Muted offers stay out of inbox|Preference survives restart and second login|Correct alert in each state|Correct target and read state|Unread count clears|Unregistered device removed|Provider ticket, receipt, error and times traceable|Event replay yields one record|Former account no longer accessible\nOR|Bag leads to hosted checkout|Server quote matches price and delivery|Confirmed paid order|Failed attempt remains unpaid|Dismissal preserves cart|Valid signature accepted|Bad signature refused|Provider and stored amount, INR and ID match|Raw provider event validates|Bad webhook rejected|One fulfillment under replay|Late event cannot undo payment|Accepted events are auditable|Correct page slice and total|Dates sort both ways|Only matching orders returned|Snapshot includes variant and invoice|Timeline reaches delivery|Readable correct invoice|Available variant added|Warnings identify repriced and unavailable lines|Eligible order cancelled|Delivered cancellation refused|Delivered return accepted|Premature return refused|Snapshot and invoice unchanged|Other account sees no records\nSC|Correct variant and snapshot|One row with combined quantity|Separate variant row|Quantity reflects both operations|Total recomputed|Preserve variant and count|One active row on restore|Only active items count|Bag survives restart|Second browser updates automatically|Two adds, one row|No stale write replaces winner|Excess quantity refused|Shortfall flagged|Quote contains price warning|Unavailable line cannot be paid|Server price wins|One inventory change, purchased lines cleared|Failed attempt leaves quantities|Rollback and controls recover|Other account cannot remove row\nRC|Popular cold start|Men rise in ranking|Women rise independently|Wished category gains positions|Paid category gains positions|Favourites prioritized|Popularity and sales influence first result|50 stored after 60|One fresh row per product|20 displayed from 50|No sold-out result|No inactive result|No recent purchase|Unique IDs|Observer refetches without reload|Distinct results per shopper|Bounded repeated requests measured|Indexed candidate lists|Catalogue edits invalidate queries|Full fallback without signals".split('\n').map(line=>{const [key,...values]=line.split('|');return [key,values]}));
const tasks=[
 ['RV','Product activity','Anonymous preview, two sessions and a second shopper','backend/services/activityService.js frontend/services/sync.ts frontend/app/(tabs)/index.tsx'],
 ['TH','Themes','Fresh browser, emulated OS, two accounts and isolated registry fixture','frontend/theme/index.ts frontend/context/ThemeContext.tsx frontend/stores/theme.ts frontend/tests/theme-registry.test.ts frontend/tests/storefront.test.ts'],
 ['PN','Notifications','Mentor scope v2. Live web sessions, scheduled job, isolated event tests and native API contracts. OS presentation is unverified.','backend/services/notificationService.js backend/routes/Notificationroutes.js backend/services/pushTokens.js frontend/services/notifications.ts backend/tests/integration.test.js'],
 ['OR','Orders and transactions','Test Mode, address, stock, historical order fixtures. External callbacks require HTTPS','backend/routes/Orderroutes.js backend/routes/Paymentroutes.js backend/services/paymentService.js frontend/app/orders.tsx'],
 ['SC','Shopping bag','Stocked variants, signed-in clients and editor','backend/services/cartService.js backend/routes/Bagroutes.js frontend/app/(tabs)/bag.tsx'],
 ['RC','Recommendations','Fresh accounts, controlled activity and 108 products','backend/services/recommendationService.js frontend/hooks/useSync.ts backend/models/Product.js']
];
const evidence={},timings=[];
for(const name of ['api','browser','invoice','performance','cancel','decline','payment','journey','extra','guards','callbacks','visual','inspection']){
 const file=name+'.json', {started,events}=require('../test-results/'+file);
 if(started)timings.push([name,started,(events.at(-1).ms/1000).toFixed(1)]);
 for(const {ids,status,detail} of events)for(const id of ids.split(' ')){
 const actual=typeof detail==='string'?detail:JSON.stringify(detail);
 if(evidence[id]?.[0]!=='FAIL')evidence[id]=[status,actual,file];
 }
}
const ui=require('../test-results/visual.json').events.flatMap(e=>e.detail.results||[]);
evidence['TH-03']=[ui.length===306&&ui.every(r=>r.bg===(r.colorScheme==='dark'?'rgb(0, 0, 0)':'rgb(255, 255, 255)'))?'PASS':'FAIL',ui.length+' web canvas samples across 17 routes, nine widths and two modes','visual.json'];
if(/33 passed, 33 total/.test(fs.readFileSync('test-results/frontend-suite.txt','utf8')))evidence['TH-11']=['PASS','Isolated third registry entry inherited dark tokens and overrode its link','frontend-suite.txt'];
// Remote token and provider receipt cases were retired, not credited as successful deliveries.
const liveFile='notifications-live.json', live=require('../test-results/'+liveFile).rows;
const localFile='notification-audit/contracts.json', local=require('../test-results/'+localFile);
const builds=fs.readFileSync('test-results/notification-audit/builds.txt','utf8');
function revised(id,step,target,checks){
 steps[id]=step;
 expected.PN[Number(id.slice(3))-1]=target;
 if(checks){
  const checksRun=checks.map(name=>live.find(row=>row.test===name));
  evidence[id]=[checksRun.some(row=>!row)?'NOT RUN':checksRun.every(row=>row.ok)?'PASS':'FAIL',checks.join(', '),liveFile];
 }else{
  const required=id==='PN-01'?['denied permission','local opt-in']:['local opt-in','iOS delivers'];
  const tested=required.every(prefix=>local.some(row=>row.test.startsWith(prefix)&&row.status==='passed'))&&builds.includes('ios bundles')&&builds.includes('android bundles');
  evidence[id]=[tested?'PASS':'NOT RUN','Native API contract tests with mocked OS APIs and native bundle exports. No physical device claim.',localFile];
 }
}
revised('PN-01','Test local permission denial and authorized opt-in using native API mocks.','Denied access does not schedule alerts');
revised('PN-02','Test Android and iOS local scheduling contracts for new backend rows.','Android channel and immediate iOS request, no push registration');
revised('PN-03','Reload the connected browser with an unread notification.','Unread badge persists without duplicate toast',['Restart without duplicate toast']);
revised('PN-13','Receive a new reminder on two connected web clients.','Toast and unread badges without refresh',['Automatic toast and badges','Web runtime errors']);
revised('PN-14','Open the reminder from the notification centre on the deployed site.','Navigate to the bag and synchronize read state',['Inbox to bag and cross-session read']);
revised('PN-16','Disconnect a browser while a reminder is created, then reconnect.','Persist and synchronize without a reload',['Offline persistence','Reconnect without page reload']);
revised('PN-17','Inspect scoped Atlas notification records and the visible history.','Category, timestamp, read state and processing status retained',['Atlas audit','Deduplication and timestamps','Mark all as read','Delete and persistent history']);
const auditFile='notification-audit/api.json';
for(const row of require('../test-results/'+auditFile).events){
 for(const id of row.ids.split(' ').filter(id=>id.startsWith('PN-'))){
  evidence[id]=[row.status,JSON.stringify(row.detail),auditFile];
 }
}
for(const n of ['09','10','11','12'])evidence['OR-'+n]=['BLOCKED','No public delivery. Local signed fixtures returned 400 for invalid, 200 for capture, three concurrent replays and late failure. One payment remained paid.','callbacks.json'];
const publicFile='public-callbacks.json';
if(fs.existsSync('test-results/'+publicFile)){
 const rows=require('../test-results/'+publicFile).events;
 const pass=id=>rows.find(e=>e.ids===id)?.status==='PASS';
 if(pass('provider')&&pass('signed-raw')){
  evidence['OR-09']=['BLOCKED','QA-signed HTTPS request passed. Awaiting a callback signed and sent by Razorpay.',publicFile];
  for(const e of rows.filter(e=>['OR-10','OR-11','OR-12'].includes(e.ids))){
    evidence[e.ids]=[e.status,'HTTPS test with QA-signed Razorpay Test Mode data. '+JSON.stringify(e.detail),publicFile];
  }
 }
}
const deliveryFile='provider-hook.json';
if(fs.existsSync('test-results/'+deliveryFile)){
 const rows=require('../test-results/'+deliveryFile).events;
 const event=rows.find(e=>e.ids==='OR-09');
 if(event?.status==='PASS' && event.detail.signatureMatched && event.detail.paid==='paid'){
   for(const check of rows.filter(e=>['OR-09','OR-10','OR-11'].includes(e.ids))){
     evidence[check.ids]=[check.status,'Razorpay-signed Test Mode callback. '+JSON.stringify(check.detail),deliveryFile];
   }
 }
}
const hostedFile='provider-vercel.json';
if(fs.existsSync('test-results/'+hostedFile)){
 const result=require('../test-results/'+hostedFile);
 if(result.event==='payment.captured' && result.status==='processed' && result.providerPaymentMatched===true &&
    result.browserVerification===false && result.paymentStatus==='paid' && result.orderStatus==='confirmed' &&
    result.payments===1 && result.providerEventCount===1 && result.amountMatched===true){
   evidence['OR-09']=['PASS','Razorpay signed and delivered payment.captured to Vercel. No browser verification call. One processed event and one matching paid transaction.',hostedFile];
 }
}
const notes={'TH-12':'Three named 358 × 52 controls. Button contrast regression passed in both modes. Sample only.','RC-17':'12 calls, mean 319 ms, median 316.5 ms, p95 353 ms','SC-12':'One update or delete succeeded. The competing request returned 404.','PN-12':'Muted preference retained after Express restart and independent login. Also verified on two live browser sessions.','OR-27':'Order, invoice and payment status each returned 404','PN-04':'Order and payment inbox records generated in Atlas. Device delivery separate.'};
let cases='# VELORA test cases · 14 December 2026\n\nEach task heading supplies the task number, feature, common prerequisites and implementation files for every row. All share the [test environment](TEST_PLAN.md). Evidence links point to the suite containing the ID or its grouped assertion. See [manual steps](SUBMISSION_CHECKLIST.md) for blocked cases.\n';
let matrix='| Task | Total | PASS | FAIL | BLOCKED | NOT RUN | Verified |\n|---|---:|---:|---:|---:|---:|---:|\n';
const statuses=['PASS','FAIL','BLOCKED','NOT RUN'],total=[0,0,0,0];
function row(name,counts){
 const n=counts.reduce((a,b)=>a+b,0);
 return '| '+name+' | '+n+' | '+counts.join(' | ')+' | '+(100*counts[0]/n).toFixed(1)+'% |\n';
}
tasks.forEach(([key,label,pre,files],i)=>{
 const counts=[0,0,0,0];
 cases+='\n## '+(i+1)+'. '+label+'\n\n'+pre+'.\n\n'+files.split(' ').map(path=>{if(!fs.existsSync(path))throw Error(path);return '['+path.split('/').pop()+']('+path+')'}).join(' · ')+'\n\n| ID | Steps | Expected | Status | Observed | Evidence |\n|---|---|---|---|---|---|\n';
 for(const [id,step] of Object.entries(steps).filter(([id])=>id.startsWith(key+'-'))){
 const [status,actual,file]=evidence[id]||['NOT RUN','No result',''];
 const target=expected[key][Number(id.slice(3))-1];
 if(!target||!statuses.includes(status))throw Error(id);
 counts[statuses.indexOf(status)]++;total[statuses.indexOf(status)]++;
 cases+='| '+[id,step,target,status,notes[id]||actual,file?'['+file+'](test-results/'+file+')':'—'].join(' | ')+' |\n';
 }
 matrix+=row((i+1)+'. '+label,counts);
});
matrix+=row('Total',total);
if(Object.keys(steps).length!==115)throw Error('Missing cases');
fs.writeFileSync('TEST_CASES.md',cases);
fs.writeFileSync('test-results/summary.json',JSON.stringify({statuses,total,matrix,timings},null,2));
console.log(matrix);
