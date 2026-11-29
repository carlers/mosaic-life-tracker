'use strict';
// Synthetic, single-owner, read-only OpenGym broker. Never for Production.
const PROJECT='6ae94a2100014d01f5ed',ENDPOINT='https://129-221-244-67.sslip.io/v1';
function dayOK(s){if(typeof s!=='string'||!/^\d{4}-(0[1-9]|1[0-2])-([0-2]\d|3[01])$/.test(s))return false;
 const [y,m,d]=s.split('-').map(Number),t=new Date(Date.UTC(y,m-1,d));
 return t.getUTCFullYear()===y&&t.getUTCMonth()===m-1&&t.getUTCDate()===d;}
function originOK(s){try{const u=new URL(s),p=u.hostname.split('.');
 return u.protocol==='https:'&&u.port==='8444'&&!u.username&&!u.password&&u.pathname==='/'&&!u.search&&!u.hash
 &&p.length===4&&p[2]==='ts'&&p[3]==='net'&&p.slice(0,2).every(v=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(v))?u.origin:null;
 }catch{return null;}}
const respond=(res,status,payload)=>res.json(payload,status,{'Cache-Control':'private, no-store','Pragma':'no-cache','X-Content-Type-Options':'nosniff'});
async function read(url,headers,fetcher){
 const r=await fetcher(url,{method:'GET',headers,redirect:'error',signal:AbortSignal.timeout(5000)});
 if(r.status===401||r.status===403)throw Error('unauthorized');if(r.status===429)throw Error('rate');
 if(!r.ok)throw Error('upstream');
 const length=r.headers?.get?.('content-length');if(length&&Number(length)>384000)throw Error('size');
 let s;
 // Native fetch streams rather than reading an unbounded response into memory.
 if(r.body && typeof r.body.getReader==='function'){
  const reader=r.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
  const chunks=[];let bytes=0;
  try{
   for(;;){
    const part=await reader.read();
    if(part.done)break;
    if(!(part.value instanceof Uint8Array))throw Error('size');
    bytes+=part.value.byteLength;
    if(bytes>384000){await reader.cancel();throw Error('size');}
    chunks.push(decoder.decode(part.value,{stream:true}));
   }
   s=chunks.join('')+decoder.decode();
  }finally{reader.releaseLock();}
 }else{
  // Synthetic test stubs can supply text() without the native response stream.
  s=await r.text();
 }
 if(s.length>384000)throw Error('size');
 try{return JSON.parse(s);}catch{throw Error('json');}
}
function readonly(scopes){return scopes&&typeof scopes==='object'&&!Array.isArray(scopes)&&scopes.workouts==='view'
 &&Object.entries(scopes).every(([k,v])=>k==='workouts'?v==='view':v==='off');}
function row(v,day){if(!v||typeof v!=='object'||Array.isArray(v)
 ||typeof v.id!=='string'||!/^[A-Za-z0-9_-]{1,120}$/.test(v.id)||v.d!==day
 ||typeof v.name!=='string'||!v.name.trim()||v.name.length>200
 ||!Array.isArray(v.entries)||v.entries.length>80)throw Error('row');
 let done=0;
 for(const exercise of v.entries){if(!exercise||!Array.isArray(exercise.sets)||exercise.sets.length>100)throw Error('row');
  for(const set of exercise.sets){if(!set||typeof set!=='object'||Array.isArray(set))throw Error('row');if(set.done===true)done++;}}
 const ms=n=>Number.isSafeInteger(n)&&n>=0&&n<=4102444800000;
 const seconds=ms(v.start)&&ms(v.end)&&v.end>=v.start&&v.end-v.start<=86400000?Math.floor((v.end-v.start)/1000):null;
 return {id:v.id,day,title:v.name.trim(),durationSeconds:seconds,exerciseCount:v.entries.length,completedSets:done};
}
async function run({req,res},deps={}){
 const env=deps.env||process.env,fetcher=deps.fetchImpl||fetch;
 if(env.APPWRITE_FUNCTION_PROJECT_ID!==PROJECT||env.MOSAIC_OPENGYM_PREVIEW_ENABLED!=='true')
  return respond(res,503,{error:'OpenGym unavailable'});
 const uid=req.headers?.['x-appwrite-user-id'],jwt=req.headers?.['x-appwrite-user-jwt'];
 if(!uid||!jwt||!env.OPENGYM_PILOT_USER_ID||uid!==env.OPENGYM_PILOT_USER_ID)
  return respond(res,403,{error:'Forbidden'});
 if(env.APPWRITE_FUNCTION_API_ENDPOINT!==ENDPOINT)return respond(res,503,{error:'Identity service unavailable'});
 try{const account=await read(ENDPOINT+'/account',{'X-Appwrite-Project':PROJECT,'X-Appwrite-JWT':jwt},fetcher);
  if(account?.$id!==uid)return respond(res,403,{error:'Forbidden'});
 }catch{return respond(res,401,{error:'Authentication expired'});}
 const b=req.bodyJson;
 if(!b||typeof b!=='object'||Array.isArray(b)||Object.keys(b).some(k=>k!=='action'&&k!=='day')
  ||!(b.action==='day'?dayOK(b.day):b.action==='status'&&!Object.prototype.hasOwnProperty.call(b,'day')))
  return respond(res,400,{error:'Invalid request'});
 const origin=originOK(env.OPENGYM_ORIGIN),token=env.OPENGYM_READ_TOKEN;
 if(!origin||typeof token!=='string'||!/^ogt_[A-Za-z0-9_-]{43}$/.test(token)||!env.OPENGYM_PILOT_PROFILE_ID)
  return respond(res,503,{error:'OpenGym connection unavailable'});
 const headers={Authorization:'Bearer '+token,Accept:'application/json'};
 try{
  const info=await read(origin+'/api/token/me',headers,fetcher);
  if(info?.user?.id!==env.OPENGYM_PILOT_PROFILE_ID||!readonly(info?.token?.scopes))
   return respond(res,424,{error:'OpenGym requires Workouts See-only'});
  if(b.action==='status') return respond(res,200,{status:'connected',readOnly:true});
  const stamp=await read(origin+'/api/token/data/rev',headers,fetcher);
  const data=await read(origin+'/api/token/data',headers,fetcher);
  if(!Number.isSafeInteger(stamp?.rev)||stamp.rev<0||data?.rev!==stamp.rev
    ||!data.state||!Array.isArray(data.state.workouts)||data.state.workouts.length>3000)
    return respond(res,502,{error:'OpenGym data incompatible or changed'});
  const candidates=data.state.workouts.filter(x=>x&&x.d===b.day);
  if(candidates.length>100)return respond(res,502,{error:'Too many workouts'});
  const ids=new Set(),items=candidates.map(x=>{const v=row(x,b.day);
    if(ids.has(v.id))throw Error('row');ids.add(v.id);return v;});
  return respond(res,200,{day:b.day,rev:stamp.rev,items});
 }catch(e){const code=e instanceof Error?e.message:'';
  return respond(res,code==='unauthorized'?424:code==='rate'?429:502,{
   error:code==='unauthorized'?'Reconnect OpenGym':code==='rate'?'OpenGym rate limited':'OpenGym temporarily unavailable'
  });}
}
module.exports=run;
module.exports._test={dayOK,originOK,readonly,row};
