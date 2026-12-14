module.exports=async({dep,products,record,call,account})=>{
 const u=await account('performance'), p=products.find(p=>p.variants[0].stock>2);
 await call(u,'/activity/view','POST',{productId:p._id});
 let row=(await call(u,'/bag/items','POST',{productId:p._id,variantId:p.variants[0]._id,quantity:1})).data;
 const summary=[];
 for(const route of ['/products','/activity/recently-viewed','/recommendations','/bag/items','/orders']){
   let samples=[],errors=0;
   for(let i=0;i<12;i++){
     const edit=route==='/bag/items';
     const r=edit?await call(u,route+'/'+row._id,'PATCH',{version:row.version,quantity:i%2?1:2}):await call(u,route);
     if(r.status!==200)errors++;else if(edit)row=r.data;
     samples.push(r.ms);
   }
   samples.sort((a,b)=>a-b);
   summary.push({route,n:samples.length,errors,mean:Math.round(samples.reduce((a,b)=>a+b)/12),median:(samples[5]+samples[6])/2,p95:samples[11],samples});
 }
 record('RC-17 PERF',summary.every(s=>!s.errors),summary);
 const Product=dep('./models/Product');
 const plans=[];
 for(const sort of [{popularity:-1,salesCount:-1,_id:1},{salesCount:-1,popularity:-1,_id:1}]){
   const plan=await Product.find({active:true,'variants.stock':{$gt:0}}).sort(sort).limit(40).explain('executionStats');
   const stats=plan.executionStats;
   plans.push({examined:stats.totalDocsExamined,keys:stats.totalKeysExamined,returned:stats.nReturned,indexed:JSON.stringify(plan.queryPlanner.winningPlan).includes('IXSCAN')});
 }
 record('RC-18',plans.every(p=>p.indexed),plans);
};
