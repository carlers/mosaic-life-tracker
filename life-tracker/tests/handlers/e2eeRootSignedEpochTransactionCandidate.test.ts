import {afterEach,beforeEach,describe,it,expect,vi} from 'vitest';
import {createRequire} from 'node:module';
import {createScratchRootSigningDevice,signScratchRootRotation} from
  '../../src/lib/e2ee/rootDeviceProofCandidate';
const require=createRequire(import.meta.url);
const nodeCrypto=require('node:crypto') as typeof import('node:crypto');
const {prospectiveScratchSignedOwnerRootRotation}=require(
  '../../appwrite-functions/message-action/e2ee-root-signed-epoch-transaction-candidate.js'
) as {prospectiveScratchSignedOwnerRootRotation:(x:Record<string,unknown>)=>
  Promise<Record<string,unknown>>};
const {planScratchOwnerRootEpochClaim}=require(
  '../../appwrite-functions/message-action/e2ee-root-epoch-claim-candidate.js'
) as {planScratchOwnerRootEpochClaim:(...args:unknown[])=>Record<string,unknown>};
const {deviceSignatureBytes}=require(
  '../../appwrite-functions/message-action/e2ee-root-device-proof-candidate.js'
) as {deviceSignatureBytes:(t:unknown,p:unknown)=>Buffer};
const PROJECT='6b00671500279e901846',OWNER='synthetic_signed_owner',DEVICE='dv_trusted';
const OLD='k_'+'a'.repeat(32),MID='k_'+'b'.repeat(32),NEW='k_'+'c'.repeat(32);
const enc=(kid:string,ch='A')=>JSON.stringify({
  v:1,alg:'A256GCM',kid,iv:'A'.repeat(16),ct:ch.repeat(64),
});
const eOld=enc(OLD),eMid=enc(MID,'B'),eNew=enc(NEW,'C');
const ROOT_ID='kr_'+nodeCrypto.createHash('sha256')
  .update('mosaic-e2ee-owner-v2|'+OWNER).digest('hex').slice(0,32);
const proposal=(oldKey:string,newKey:string,op='o_'+'d'.repeat(32))=>({
  expectedKeyId:oldKey,nextKeyId:newKey,operationId:op,
});
const verify=vi.fn(async()=>true);
type Stage=Readonly<{kind:'claim'|'use'|'root';
  args:{databaseId:string;tableId:string;rowId:string;
    data:Record<string,unknown>;permissions?:string[];transactionId:string}}>;
function fakeDb(){
  let current:Record<string,unknown>={
    $id:ROOT_ID,$permissions:['read("user:'+OWNER+'")'],
    user_id:OWNER,generation:4,key_id:OLD,envelope:eOld,
  };
  const claims=new Map<string,Record<string,unknown>>();
  const uses=new Map<string,Record<string,unknown>>();
  const staged=new Map<string,Stage[]>(),events:string[]=[];
  let serial=0,indeterminate=false,poisonUse=false;
  const getRow=vi.fn(async(args:{tableId:string;rowId:string})=>{
    if(args.tableId==='account_crypto_roots_v2'&&args.rowId===ROOT_ID)
      return structuredClone(current);
    const map=args.tableId==='owner_root_epoch_claims_v2'?claims:
      args.tableId==='owner_root_device_proof_uses_v2'?uses:null;
    const row=map?.get(args.rowId);
    if(row)return structuredClone(row);
    throw Object.assign(Error('not found'),{code:404});
  });
  const createTransaction=vi.fn(async()=>{
    const tid='tx_'+(++serial);
    staged.set(tid,[]);events.push('begin');
    return {$id:tid};
  });
  const createRow=vi.fn(async(args:Stage['args'])=>{
    const rows=staged.get(args.transactionId);
    if(!rows)throw Error('unknown transaction');
    const kind=args.tableId==='owner_root_epoch_claims_v2'?'claim':
      args.tableId==='owner_root_device_proof_uses_v2'?'use':null;
    if(!kind)throw Error('unexpected table');
    rows.push({kind,args});events.push('stage-'+kind);
    return {};
  });
  const updateRow=vi.fn(async(args:Stage['args'])=>{
    const rows=staged.get(args.transactionId);
    if(!rows)throw Error('unknown transaction');
    rows.push({kind:'root',args});events.push('stage-root');
    return {};
  });
  const updateTransaction=vi.fn(async(args:{
    transactionId:string;commit?:boolean;rollback?:boolean;
  })=>{
    const rows=staged.get(args.transactionId);
    if(!rows)throw Error('transaction missing');
    if(args.rollback){staged.delete(args.transactionId);events.push('rollback');
      return {status:'failed'};
    }
    if(!args.commit||rows.length!==3||
       rows.map(r=>r.kind).join(',')!=='claim,use,root')
      throw Error('required three-stage atomic contract');
    const [claim,use,root]=rows.map(r=>r.args);
    if(claim.tableId!=='owner_root_epoch_claims_v2'||
       use.tableId!=='owner_root_device_proof_uses_v2'||
       root.tableId!=='account_crypto_roots_v2'||
       root.rowId!==ROOT_ID||
       [claim,use].some(r=>r.permissions?.length!==0)||
       root.permissions?.join()!=='read("user:'+OWNER+'")')
      throw Error('wrong table or ACL');
    if(claims.has(claim.rowId)||uses.has(use.rowId)||
       (poisonUse&&uses.size>0))
      throw Object.assign(Error('unique conflict'),{code:409});
    // Atomic all-or-none fake implementation: cache only commits all 3.
    claims.set(claim.rowId,{$id:claim.rowId,$permissions:[],...claim.data});
    uses.set(use.rowId,{$id:use.rowId,$permissions:[],...use.data});
    current={...current,...root.data};
    staged.delete(args.transactionId);
    events.push('commit');
    return {status:indeterminate?'pending':'committed'};
  });
  return {getRow,createTransaction,createRow,updateRow,updateTransaction,
    claims,uses,staged,events,root:()=>structuredClone(current),
    setRoot:(value:Record<string,unknown>)=>{current=value;},
    setIndeterminate:(v:boolean)=>{indeterminate=v;},
    setPoisonUse:(v:boolean)=>{poisonUse=v;},
  };
}
async function setup(){
  const device=await createScratchRootSigningDevice(DEVICE);
  const directory={projectId:PROJECT,ownerId:OWNER,deviceId:DEVICE,
    status:'active',revokedAt:null,enrolledGeneration:2,
    publicKey:device.publicKey};
  const lookup=vi.fn(async()=>directory);
  return {device,directory,lookup};
}
async function signed(device:Awaited<ReturnType<typeof createScratchRootSigningDevice>>,
  oldKey=OLD,newKey=MID,generation=4,old=eOld,next=eMid,
  op='o_'+'d'.repeat(32)){
  const p=proposal(oldKey,newKey,op);
  const claim=planScratchOwnerRootEpochClaim({
    projectId:PROJECT,ownerId:OWNER,
  },generation,p);
  const transcript={
    projectId:PROJECT,ownerId:OWNER,claimId:claim.claimId as string,
    expectedGeneration:generation,nextGeneration:generation+1,
    expectedKeyId:oldKey,nextKeyId:newKey,operationId:op,
    beforeEnvelopeSha256:nodeCrypto.createHash('sha256').update(old).digest('hex'),
    afterEnvelopeSha256:nodeCrypto.createHash('sha256').update(next).digest('hex'),
  };
  const proof=await signScratchRootRotation(transcript,device);
  return {p,proof,transcript};
}
async function run(db:ReturnType<typeof fakeDb>,
  lookup:(...args:unknown[])=>unknown,
  p:ReturnType<typeof proposal>,
  proof:unknown,generation=4,old=eOld,next=eMid){
  return prospectiveScratchSignedOwnerRootRotation({
    db,ownerId:OWNER,sessionJwt:'synthetic-mfa',verifySession:verify,
    lookupEnrolledDevice:lookup,expectedGeneration:generation,
    proposal:p,expectedEnvelope:old,nextEnvelope:next,proof,
  });
}
describe('UNWIRED signed Scratch owner epoch + proof-use + root atomic transaction candidate',()=>{
  beforeEach(()=>{
    vi.stubEnv('APPWRITE_FUNCTION_PROJECT_ID',PROJECT);
    vi.stubEnv('MOSAIC_E2EE_SIGNED_ROOT_CANDIDATE_ENABLED','true');
    vi.stubEnv('MOSAIC_E2EE_SIGNED_ROOT_ALLOWED_OWNER_IDS',OWNER);
    verify.mockReset();verify.mockResolvedValue(true);
  });
  afterEach(()=>vi.unstubAllEnvs());
  it('stages three private rows in one transaction and authenticates three durable readbacks',async()=>{
    const {device,lookup}=await setup(),db=fakeDb();
    const {p,proof}=await signed(device);
    const out=await run(db,lookup,p,proof);
    expect(out).toMatchObject({
      status:'committed-three-row-readback',generation:5,
    });
    expect(out.claimId).toMatch(/^ec_[a-f0-9]{32}$/);
    expect(out.proofUseId).toMatch(/^up_[a-f0-9]{32}$/);
    expect(db.events).toEqual([
      'begin','stage-claim','stage-use','stage-root','commit',
    ]);
    expect(db.claims.size).toBe(1);
    expect(db.uses.size).toBe(1);
    expect(db.root()).toMatchObject({key_id:MID,generation:5,envelope:eMid});
    expect(verify).toHaveBeenCalledTimes(4);
    expect(lookup).toHaveBeenCalledTimes(2);
    expect(db.createRow.mock.calls[0][0].transactionId).toBe('tx_1');
    expect(db.createRow.mock.calls[1][0].transactionId).toBe('tx_1');
    expect(db.updateRow.mock.calls[0][0].transactionId).toBe('tx_1');
    const calls=JSON.stringify([db.createRow.mock.calls,db.updateRow.mock.calls]);
    expect(calls).not.toContain(proof.signature);
    expect(calls).not.toContain('synthetic-mfa');
    expect(calls).not.toContain('privateKey');
  });
  it('refuses invalid project, owner allowlist, MFA and nonboolean source status before staging',async()=>{
    const {device,lookup}=await setup(),db=fakeDb();
    const {p,proof}=await signed(device);
    for(const [env,value] of [
      ['APPWRITE_FUNCTION_PROJECT_ID','6ae9599c002ab812f9c3'],
      ['APPWRITE_FUNCTION_PROJECT_ID','6ae94a2100014d01f5ed'],
      ['MOSAIC_E2EE_SIGNED_ROOT_CANDIDATE_ENABLED','false'],
      ['MOSAIC_E2EE_SIGNED_ROOT_ALLOWED_OWNER_IDS','someone_else'],
    ]){
      vi.stubEnv(env,value);
      await expect(run(db,lookup,p,proof)).rejects.toThrow('unavailable');
      vi.stubEnv(env,env==='APPWRITE_FUNCTION_PROJECT_ID'?PROJECT:
        env==='MOSAIC_E2EE_SIGNED_ROOT_CANDIDATE_ENABLED'?'true':OWNER);
    }
    for(const invalid of ['yes',1,{ok:true},false]){
      verify.mockReset().mockResolvedValue(invalid);
      await expect(run(db,lookup,p,proof)).rejects.toThrow('unavailable');
    }
    expect(db.createTransaction).not.toHaveBeenCalled();
    expect(db.createRow).not.toHaveBeenCalled();
  });
  it('denies tampered signed digest/owner/device, stale root and foreign ACL before any mutation',async()=>{
    const {device,lookup}=await setup(),db=fakeDb();
    const {p,proof}=await signed(device);
    for(const bad of [
      {...proof,nonce:'n_'+'f'.repeat(32)},
      {...proof,deviceId:'foreign-device'},
      {...proof,signature:'A'.repeat(86)},
      {...proof,expiresAt:Date.now()-1},
      {...proof,projectId:'6ae9599c002ab812f9c3'},
    ])await expect(run(db,lookup,p,bad)).rejects.toThrow('unavailable');
    const original=db.root();
    for(const change of [
      {generation:5},{key_id:NEW},{user_id:'other'},
      {$permissions:['read("any")']},{plaintext:'bad'},
    ]){
      db.setRoot({...original,...change});
      await expect(run(db,lookup,p,proof)).rejects.toThrow('unavailable');
      db.setRoot(original);
    }
    expect(db.createTransaction).not.toHaveBeenCalled();
  });
  it('revocation during staging rejects, rolls back all three operations and forbids commit',async()=>{
    const {device,directory}=await setup(),db=fakeDb();
    let calls=0;
    const lookup=vi.fn(async()=>{
      calls++;
      return calls===1?directory:{...directory,status:'revoked'};
    });
    const {p,proof}=await signed(device);
    await expect(run(db,lookup,p,proof)).rejects.toThrow('unavailable');
    expect(db.events).toEqual([
      'begin','stage-claim','stage-use','stage-root','rollback',
    ]);
    expect(db.root().generation).toBe(4);
    expect(db.claims.size).toBe(0);
    expect(db.uses.size).toBe(0);
    expect(db.updateTransaction).not.toHaveBeenCalledWith({
      transactionId:'tx_1',commit:true,
    });
  });
  it('refuses commit when MFA expires during the final asynchronous device lookup',async()=>{
    const {device,directory}=await setup(),db=fakeDb();
    let lookups=0;
    const lookup=vi.fn(async()=>{
      if(++lookups===2)verify.mockResolvedValue(false);
      return directory;
    });
    const {p,proof}=await signed(device);
    await expect(run(db,lookup,p,proof)).rejects.toThrow('unavailable');
    expect(lookups).toBe(2);
    expect(verify).toHaveBeenCalledTimes(4);
    expect(db.events).toEqual([
      'begin','stage-claim','stage-use','stage-root','rollback',
    ]);
    expect(db.claims.size).toBe(0);
    expect(db.uses.size).toBe(0);
    expect(db.root().generation).toBe(4);
    expect(db.updateTransaction).not.toHaveBeenCalledWith({
      transactionId:'tx_1',commit:true,
    });
  });
  it('a replayed signed nonce cannot authorize a distinct later epoch',async()=>{
    const {device,lookup}=await setup(),db=fakeDb();
    const one=await signed(device);
    const first=await run(db,lookup,one.p,one.proof);
    expect(first.status).toBe('committed-three-row-readback');
    const two=await signed(device,MID,NEW,5,eMid,eNew,'o_'+'e'.repeat(32));
    const replay={...two.proof,nonce:one.proof.nonce};
    // Sign the second, valid epoch transcript with the intentionally reused nonce.
    const bytes=deviceSignatureBytes(two.transcript,replay);
    const signature=Buffer.from(await crypto.subtle.sign({
      name:'ECDSA',hash:'SHA-256'},device.privateKey,
      new Uint8Array(bytes),
    )).toString('base64url');
    const exactReplay={...replay,signature};
    await expect(run(db,lookup,two.p,exactReplay,5,eMid,eNew))
      .rejects.toThrow('unavailable');
    expect(db.claims.size).toBe(1);
    expect(db.uses.size).toBe(1);
    expect(db.root().generation).toBe(5);
    expect(db.events.filter(s=>s==='commit')).toHaveLength(1);
  });
  it('rejects concurrent same-epoch claims by different valid signatures',async()=>{
    const {device,lookup}=await setup(),db=fakeDb();
    const {p,proof}=await signed(device);
    const other=await signed(device,OLD,MID,4,eOld,eMid,'o_'+'e'.repeat(32));
    const outcomes=await Promise.allSettled([
      run(db,lookup,p,proof),run(db,lookup,other.p,other.proof),
    ]);
    expect(outcomes.filter(x=>x.status==='fulfilled')).toHaveLength(1);
    expect(outcomes.filter(x=>x.status==='rejected')).toHaveLength(1);
    expect(db.claims.size).toBe(1);
    expect(db.uses.size).toBe(1);
    expect(db.root().generation).toBe(5);
  });
  it('does not acknowledge a lost commit receipt and never rolls back committed writes',async()=>{
    const {device,lookup}=await setup(),db=fakeDb();
    db.setIndeterminate(true);
    const {p,proof}=await signed(device);
    await expect(run(db,lookup,p,proof)).rejects.toThrow('unavailable');
    // Atomic backend may have committed even if receipt is lost.
    expect(db.root().generation).toBe(5);
    expect(db.claims.size).toBe(1);
    expect(db.uses.size).toBe(1);
    expect(db.events).not.toContain('rollback');
  });
});
