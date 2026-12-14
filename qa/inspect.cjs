const fs=require('fs'),path=require('path'),cp=require('child_process');
const vars=require('../backend/node_modules/dotenv').parse(fs.readFileSync('backend/.env'));
const values=Object.entries(vars).filter(([k,v])=>/SECRET|MONGODB_URI|EXPO_ACCESS_TOKEN/.test(k)&&v.length>=10).map(([,v])=>v);
const git=(...args)=>cp.execFileSync('git',args,{maxBuffer:80e6});
const matches=[];
function scan(name,data){
 if(values.some(value=>data.includes(value))) matches.push(name);
}
const tracked=git('ls-files','--cached','--others','--exclude-standard','-z').toString().split('\0').filter(Boolean);
for(const f of tracked)if(fs.existsSync(f))scan(f,fs.readFileSync(f));
const remote=git('ls-remote','origin','refs/heads/main').toString().trim().split(/\s/)[0];
const history=git('rev-list','--all').toString().trim().split('\n');
for(const hash of history)scan('revision '+hash,git('archive',hash));
for(const dir of ['frontend/dist/qa-native','frontend/dist/qa-run','frontend/dist/qa-visual','qa','test-results']){
 if(!fs.existsSync(dir))continue;
 for(const sub of fs.readdirSync(dir,{recursive:true})){
  const f=path.join(dir,sub);if(fs.statSync(f).isFile())scan(f,fs.readFileSync(f));
 }
}
const files=['frontend/app','frontend/components'].flatMap(dir=>fs.readdirSync(dir,{recursive:true}).filter(f=>f.endsWith('.tsx')).map(f=>path.join(dir,f)));
const literals=files.filter(f=>/size=\{\d+\}|gap: \d|fontSize: \d|#[0-9a-fA-F]{6}/.test(fs.readFileSync(f,'utf8')));
const events=[{ids:'SECRETS',status:matches.length?'FAIL':'PASS',detail:{checked:values.length,files:tracked.length,commits:history.length,matches}},
 {ids:'TH-10',status:literals.length?'FAIL':'PASS',detail:{screenAndComponentFiles:files.length,flagged:literals}},
 {ids:'GITHUB',status:remote!==git('rev-parse','HEAD').toString().trim()||git('status','--porcelain').length?'FAIL':'PASS',detail:{remote,workingChanges:git('status','--porcelain').toString().split('\n').filter(Boolean).length}}];
fs.writeFileSync('test-results/inspection.json',JSON.stringify({events},null,2));
console.log(events);
