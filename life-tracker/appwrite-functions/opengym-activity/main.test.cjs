'use strict';const {test}=require('node:test'),a=require('node:assert/strict'),run=require('./main');
const env={APPWRITE_FUNCTION_PROJECT_ID:'6ae94a2100014d01f5ed',APPWRITE_FUNCTION_API_ENDPOINT:'https://129-221-244-67.sslip.io/v1',
 MOSAIC_OPENGYM_PREVIEW_ENABLED:'true',OPENGYM_ORIGIN:'https://gym.synthetic-tailnet.ts.net:8444',
 OPENGYM_PILOT_USER_ID:'owner',OPENGYM_PILOT_PROFILE_ID:'profile',OPENGYM_READ_TOKEN:'ogt_abcdefghijklmnopqrstuvwxyz0123456789ABCDEFG'};
const w={id:'w-01',d:'2026-11-29',name:'Push',start:1795942800000,end:1795946400000,
 entries:[{sets:[{done:true,w:100,r:10},{done:false}]}],notes:'PRIVATE',bw:80,media:['PRIVATE_IMAGE']};
async function execute(body={action:'day',day:'2026-11-29'},options={}){
 const calls=[],response={};
 const fetchImpl=async(url,cfg)=>{calls.push({url:String(url),cfg});const n=calls.length,
 value=n===1?{$id:'owner'}:n===2?{user:{id:'profile'},token:{scopes:{workouts:'view',plans:'off'}}}:n===3?{rev:4}:{rev:4,state:{workouts:[w]}};
 return {ok:true,status:200,headers:{get:()=>null},text:async()=>JSON.stringify(value)};};
 await run({req:{headers:{'x-appwrite-user-id':'owner','x-appwrite-user-jwt':'synthetic-jwt',...options.headers},bodyJson:body},
 res:{json:(v,c,h)=>{response.body=v;response.code=c;response.headers=h;return v;}}},{env:{...env,...options.env},fetchImpl:options.fetchImpl||fetchImpl});
 return {...response,calls};
}
test('only explicit valid local day and fixed tailnet https origin',()=>{
 a.equal(run._test.dayOK('2026-02-30'),false);a.equal(run._test.dayOK('2026-11-29'),true);
 for(const u of ['http://gym.synthetic-tailnet.ts.net:8444','https://gym.synthetic-tailnet.ts.net:8443',
 'https://gym.synthetic-tailnet.ts.net.evil.com:8444','https://localhost:8444','https://gym.synthetic-tailnet.ts.net:8444/x',
 'https://user:pass@gym.synthetic-tailnet.ts.net:8444'])a.equal(run._test.originOK(u),null,u);
 a.equal(run._test.originOK(env.OPENGYM_ORIGIN),env.OPENGYM_ORIGIN);
});
test('reject disabled, Production, E2EE Scratch and foreign owner with zero network',async()=>{
 for(const overrides of [{env:{MOSAIC_OPENGYM_PREVIEW_ENABLED:'false'}},
 {env:{APPWRITE_FUNCTION_PROJECT_ID:'6ae9599c002ab812f9c3'}},
 {env:{APPWRITE_FUNCTION_PROJECT_ID:'6b00671500279e901846'}},
 {headers:{'x-appwrite-user-id':'foreign'}},{headers:{'x-appwrite-user-jwt':''}}]){
 const r=await execute(undefined,overrides);a.ok([403,503].includes(r.code));a.equal(r.calls.length,0);}
});
test('Appwrite JWT identity mismatch and untrusted endpoint are rejected',async()=>{
 const bad=await execute(undefined,{env:{APPWRITE_FUNCTION_API_ENDPOINT:'https://evil.tld/v1'}});
 a.equal(bad.calls.length,0);a.equal(bad.code,503);
 const r=await execute(undefined,{fetchImpl:async()=>({ok:true,status:200,headers:{get:()=>null},text:async()=>JSON.stringify({$id:'foreign'})})});
 a.equal(r.code,403);
});
test('read-only API and sanitized output never leak private workout data',async()=>{
 const r=await execute();a.equal(r.code,200);a.equal(r.calls.length,4);
 a.deepEqual(r.calls.slice(1).map(x=>x.url),['https://gym.synthetic-tailnet.ts.net:8444/api/token/me',
 'https://gym.synthetic-tailnet.ts.net:8444/api/token/data/rev','https://gym.synthetic-tailnet.ts.net:8444/api/token/data']);
 a.deepEqual(r.body.items,[{id:'w-01',day:'2026-11-29',title:'Push',durationSeconds:3600,exerciseCount:1,completedSets:1}]);
 for(const secret of ['PRIVATE','ogt_','profile','100','bw'])a.equal(JSON.stringify(r.body).includes(secret),false,secret);
 a.ok(r.calls.every(x=>x.cfg.method==='GET'&&x.cfg.redirect==='error'));
 a.equal(r.headers['Cache-Control'],'private, no-store');
});
test('wrong scope or upstream account fails before workout data request',async()=>{
 for(const scopes of [{workouts:'apply'},{workouts:'view',bodyweight:'view'},{plans:'view'}]){
 let n=0;const r=await execute(undefined,{fetchImpl:async()=>{
 const v=++n===1?{$id:'owner'}:{user:{id:'profile'},token:{scopes}};
 return {ok:true,status:200,headers:{get:()=>null},text:async()=>JSON.stringify(v)};}});
 a.equal(r.code,424);a.equal(n,2);}
});
test('invalid input and unsafe provider origin never expose token',async()=>{
 for(const body of [{action:'write',day:'2026-11-29'},{action:'day',day:'2026-02-30'},
 {action:'day',day:'2026-11-29',url:'http://evil.tld'}]){
 const r=await execute(body);a.equal(r.code,400);a.equal(r.calls.length,1);}
 for(const changed of [{OPENGYM_ORIGIN:'https://127.0.0.1:8444'},{OPENGYM_READ_TOKEN:'unscoped'}]){
 const r=await execute(undefined,{env:changed});a.equal(r.code,503);a.equal(r.calls.length,1);}
});
test('reject shifted revision and invalid exercise set structures',async()=>{
 let n=0;const r=await execute(undefined,{fetchImpl:async()=>{
 const v=++n===1?{$id:'owner'}:n===2?{user:{id:'profile'},token:{scopes:{workouts:'view'}}}:
 n===3?{rev:1}:{rev:2,state:{workouts:[w]}};
 return {ok:true,status:200,headers:{get:()=>null},text:async()=>JSON.stringify(v)};}});
 a.equal(r.code,502);a.throws(()=>run._test.row({...w,entries:[{sets:'PRIVATE'}]},w.d));
 a.throws(()=>run._test.row({...w,id:'../unsafe'},w.d));
});
test('401 429 500 redact provider body and keep status distinct',async()=>{
 for(const [http,expected] of [[401,424],[429,429],[500,502]]){
 let n=0;const r=await execute(undefined,{fetchImpl:async()=>++n===1?
 {ok:true,status:200,headers:{get:()=>null},text:async()=>JSON.stringify({$id:'owner'})}:
 {ok:false,status:http,headers:{get:()=>null},text:async()=> 'PRIVATE_STACKTRACE'}});
 a.equal(r.code,expected);a.equal(JSON.stringify(r.body).includes('PRIVATE_STACKTRACE'),false);}
});

test('status checks identity and narrow permission without reading workout details',async()=>{
 const r=await execute({action:'status'});a.equal(r.code,200);
 a.deepEqual(r.body,{status:'connected',readOnly:true});
 a.equal(r.calls.length,2);
 a.ok(!JSON.stringify(r.body).includes('ogt_'));
 const invalid=await execute({action:'status',day:'2026-11-29'});
 a.equal(invalid.code,400);
 a.equal(invalid.calls.length,1);
});

test('rejects a streaming oversized provider response before buffering it in full',async()=>{
  let n=0,cancelled=false;
  const r=await execute(undefined,{fetchImpl:async()=>{
    if(++n===1)return {ok:true,status:200,headers:{get:()=>null},
      text:async()=>JSON.stringify({$id:'owner'})};
    const stream=new ReadableStream({
      start(controller){
        controller.enqueue(new Uint8Array(384001));
      },
      cancel(){cancelled=true;},
    });
    return {ok:true,status:200,headers:{get:()=>null},body:stream,
      text:async()=>{throw Error('unbounded text() must not be called');}};
  }});
  a.equal(r.code,502);
  a.equal(n,2);
  a.equal(cancelled,true);
  a.deepEqual(r.body,{error:'OpenGym temporarily unavailable'});
});

test('selected day, multiple sessions, empty and duplicate result sets stay isolated',async()=>{
 async function load(workouts){
  let n=0;
  return execute(undefined,{fetchImpl:async()=>{
   const value=++n===1?{$id:'owner'}:
    n===2?{user:{id:'profile'},token:{scopes:{workouts:'view'}}}:
    n===3?{rev:0}:{rev:0,state:{workouts}};
   return {ok:true,status:200,headers:{get:()=>null},text:async()=>JSON.stringify(value)};
  }});
 }
 const other={...w,id:'w-02',name:'Legs'};
 const nearby={...w,id:'w-03',d:'2026-11-30',name:'Private adjacent day'};
 const ok=await load([w,other,nearby]);
 a.equal(ok.code,200);a.equal(ok.body.rev,0);
 a.deepEqual(ok.body.items.map(x=>x.id),['w-01','w-02']);
 a.equal(JSON.stringify(ok.body).includes('Private adjacent day'),false);
 const cleared=await load([nearby]);
 a.equal(cleared.code,200);a.deepEqual(cleared.body.items,[]);
 const duplicate=await load([w,{...w,name:'Second copy'}]);
 a.equal(duplicate.code,502);
 a.deepEqual(duplicate.body,{error:'OpenGym temporarily unavailable'});
});
test('invalid duration never becomes a fabricated elapsed time',()=>{
 const clean=run._test.row({...w,start:'unknown',end:1795946400000},w.d);
 a.equal(clean.durationSeconds,null);
 a.equal(clean.completedSets,1);
});
