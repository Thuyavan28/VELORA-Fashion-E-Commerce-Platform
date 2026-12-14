module.exports=async({api,dep,call,account,record,config,products,rand})=>{
 const u=await account('qa-guard'),p=products[0];
 const token='ExponentPushToken['+rand()+']';
 const register=()=>call(u,'/notifications/devices','POST',{token,platform:'android'});
 const one=await register(),two=await register();
 const devices=await dep('./models/DeviceToken').find({userId:u.user._id}).select('+encryptedToken').lean();
 await call(u,'/notifications/devices/'+one.data._id,'DELETE');
 record('PN-03',one.data._id===two.data._id&&devices.length===1&&devices[0].encryptedToken&&!JSON.stringify(devices).includes(token),'Synthetic registration twice. One encrypted document, disabled after check');
 const expired=dep('jsonwebtoken').sign({sub:u.user._id},config.JWT_SECRET,{issuer:'velora',audience:'velora-client',expiresIn:-60});
 const codes=[(await call({accessToken:expired},'/bag')).status,(await call(u,'/admin/products/'+p._id,'PATCH',{price:p.price})).status,(await call(u,'/admin/orders/'+p._id+'/status','PATCH',{status:'shipped'})).status];
 record('ROLES',codes.join()==='401,403,403',codes);
 const malformed=await fetch(api+'/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"email":"private-example" '});
 const response=await malformed.text();
 record('JSON',malformed.status===400&&response.includes('Invalid JSON')&&!response.includes('private-example'),'Malformed body HTTP '+malformed.status);
 const urls=products.flatMap(p=>p.images.map(url=>url.split('?')[0]));
 record('CATALOGUE',new Set(urls).size===urls.length&&products.every(p=>p.price>0&&p.originalPrice>=p.price&&p.images.length),{items:products.length,photos:urls.length,distinct:new Set(urls).size});
 const prefs=await call(u,'/notifications/preferences','PATCH',{categories:{promotion:false}});
 const login=(await call(null,'/auth/login','POST',{email:u.email,password:u.password})).data;
 record('PN-12',prefs.status===200&&(await call(login,'/notifications/preferences')).data.promotion===false,'Separate login restored muted promotions');
 // Bound the check to a single auth window. Read a session endpoint without credentials.
 let status=0,n=0;
 while(n<61&&status!==429){status=(await call(null,'/auth/me')).status;n++}
 record('LIMIT',status===429,{requests:n,status});
};
