import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {createRequire} from 'node:module';
import {makeMockDb,type MockDb} from '../helpers/invoke-handler';
import {
  generateAccountRoot,generateKeyId,generateRevision,generateOpaqueRowId,
} from '../../src/lib/e2ee/coreCrypto';
import {
  sealV2PrivateOwnerDocument,SCRATCH_OWNER_V2_PROJECT,
} from '../../src/lib/e2ee/ownerPrivateV2Contract';
const require=createRequire(import.meta.url);
const {handleProspectiveOwnerV2Put}=require(
  '../../appwrite-functions/message-action/e2ee-owner-v2-candidate.js'
) as {handleProspectiveOwnerV2Put:(db:MockDb,ownerId:string,payload:unknown,
  jwt:string,verify:(id:string,jwt:string)=>Promise<boolean>)=>Promise<{
    status:number;body:Record<string,unknown>;
  }>};
const owner='synthetic_owner';
const rootId='kr_'+require('node:crypto').createHash('sha256')
  .update('mosaic-e2ee-owner-v2|'+owner).digest('hex').slice(0,32);
const doc={
  id:'private-local-id',userId:owner,isDeleted:false,title:'SECRET_TITLE',
  date:'2044-02-03',reminderTime:'14:37',visibility:'private',
  createdAt:'2026-11-26T02:00:00Z',updatedAt:'2026-11-26T02:00:00Z',
};
const verify=vi.fn(async()=>true);
async function candidate(){
  const root=generateAccountRoot(),c={
    projectId:SCRATCH_OWNER_V2_PROJECT,ownerId:owner,
    payloadDomain:'task' as const,rowId:generateOpaqueRowId(),
    keyId:generateKeyId(),revision:generateRevision(),
  };
  const record=await sealV2PrivateOwnerDocument(root,
    {projectId:c.projectId,ownerId:owner},c,'tasks',doc);
  const payload={operation:'put',record,opId:'o_'+'a'.repeat(32),
    expectedRevision:null,expectedGeneration:1};
  const storedRoot={$id:rootId,$permissions:[`read("user:${owner}")`],
    user_id:owner,key_id:c.keyId,generation:1,envelope:JSON.stringify({
    v:1,alg:'A256GCM',kid:c.keyId,iv:'AAAAAAAAAAAAAAAA',ct:'A'.repeat(64),
  })};
  return {c,record,payload,storedRoot};
}
function setupDb(storedRoot:unknown):MockDb{
  const db=makeMockDb();
  db.getRow.mockImplementation(async(args:{tableId:string,rowId:string})=>{
    if(args.tableId==='account_crypto_roots_v2'&&args.rowId===rootId)
      return storedRoot;
    throw Object.assign(new Error('not found'),{code:404});
  });
  return db;
}
describe('Scratch-only V2 prospective writer, not dispatched',()=>{
  beforeEach(()=>{
    vi.stubEnv('APPWRITE_FUNCTION_PROJECT_ID',SCRATCH_OWNER_V2_PROJECT);
    vi.stubEnv('MOSAIC_E2EE_OWNER_V2_ENABLED','true');
    vi.stubEnv('MOSAIC_E2EE_OWNER_V2_ALLOWED_OWNER_IDS',owner);
    verify.mockReset();verify.mockResolvedValue(true);
  });
  afterEach(()=>vi.unstubAllEnvs());
  it('fails closed unless project, opt-in, allowlist and completed MFA all match',async()=>{
    const {payload,storedRoot}=await candidate(),db=setupDb(storedRoot);
    for(const [name,val,code] of [
      ['MOSAIC_E2EE_OWNER_V2_ENABLED','false',404],
      ['APPWRITE_FUNCTION_PROJECT_ID','6ae9599c002ab812f9c3',404],
      ['MOSAIC_E2EE_OWNER_V2_ALLOWED_OWNER_IDS','other',403],
    ] as const){
      vi.stubEnv(name,val);
      expect((await handleProspectiveOwnerV2Put(db,owner,payload,'jwt',verify)).status).toBe(code);
      vi.stubEnv(name,name==='MOSAIC_E2EE_OWNER_V2_ENABLED'?'true':
        name==='APPWRITE_FUNCTION_PROJECT_ID'?SCRATCH_OWNER_V2_PROJECT:owner);
    }
    expect((await handleProspectiveOwnerV2Put(db,owner,payload,'jwt',
      async()=>false)).status).toBe(401);
    expect((await handleProspectiveOwnerV2Put(
      db,owner,payload,'jwt',undefined as unknown as typeof verify)).status).toBe(401);
    expect(db.createRow).not.toHaveBeenCalled();
    expect(db.updateRows).not.toHaveBeenCalled();
  });
  it('rejects every truthy non-boolean MFA result before any v2 write, read or scan',async()=>{
    const {payload,storedRoot,record}=await candidate();
    const db=setupDb(storedRoot);
    const candidateHandlers=require(
      '../../appwrite-functions/message-action/e2ee-owner-v2-candidate.js'
    ) as {
      handleProspectiveOwnerV2Get:(...args:unknown[])=>Promise<{status:number}>;
      handleProspectiveOwnerV2Scan:(...args:unknown[])=>Promise<{status:number}>;
    };
    const get={operation:'get',rowId:record.rowId,
      collection:'tasks',expectedKeyId:record.envelope.kid,
      expectedGeneration:1,expectedOpId:payload.opId};
    const scan={operation:'scan',collection:'tasks',limit:10,
      cursor:null,expectedKeyId:record.envelope.kid,expectedGeneration:1};
    for(const invalid of ['granted',1,{mfa:true},['valid'],new Boolean(true)]){
      const unsafe=vi.fn(async()=>invalid as unknown as boolean);
      expect((await handleProspectiveOwnerV2Put(db,owner,payload,'jwt',unsafe)).status)
        .toBe(401);
      expect((await candidateHandlers.handleProspectiveOwnerV2Get(
        db,owner,get,'jwt',unsafe)).status).toBe(401);
      expect((await candidateHandlers.handleProspectiveOwnerV2Scan(
        db,owner,scan,'jwt',unsafe)).status).toBe(401);
    }
    expect(db.createRow).not.toHaveBeenCalled();
    expect(db.updateRows).not.toHaveBeenCalled();
    expect(db.listRows).not.toHaveBeenCalled();
    expect(db.getRow).not.toHaveBeenCalled();
  });
  it('rejects truthy non-boolean MFA returned after the first root read',async()=>{
    const {payload,storedRoot}=await candidate(),db=setupDb(storedRoot);
    verify.mockReset().mockResolvedValueOnce(true)
      .mockResolvedValueOnce({valid:true} as unknown as boolean);
    const result=await handleProspectiveOwnerV2Put(db,owner,payload,'jwt',verify);
    expect(result.status).toBe(401);
    expect(verify).toHaveBeenCalledTimes(2);
    expect(db.createRow).not.toHaveBeenCalled();
    expect(db.updateRows).not.toHaveBeenCalled();
  });
  it('does not acknowledge a committed write after a truthy but invalid final MFA result',async()=>{
    const {payload,storedRoot}=await candidate(),db=setupDb(storedRoot);
    verify.mockReset().mockResolvedValueOnce(true)
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce('true' as unknown as boolean);
    const result=await handleProspectiveOwnerV2Put(db,owner,payload,'jwt',verify);
    expect(result.status).toBe(401);
    expect(db.createRow).toHaveBeenCalledOnce();
    // A DENIAL cannot retroactively undo a committed write.
    // This dormant candidate requires a reviewed atomic authorizer before enablement.
  });
  it('does not stage a create when MFA expires during the first root read',async()=>{
    const {payload,storedRoot}=await candidate(),db=setupDb(storedRoot);
    verify.mockReset().mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    const result=await handleProspectiveOwnerV2Put(db,owner,payload,'jwt',verify);
    expect(result.status).toBe(401);
    expect(verify).toHaveBeenCalledTimes(2);
    expect(db.createRow).not.toHaveBeenCalled();
    expect(db.updateRows).not.toHaveBeenCalled();
  });
  it('does not acknowledge already-committed create when the final MFA check fails',async()=>{
    const {payload,storedRoot}=await candidate(),db=setupDb(storedRoot);
    verify.mockReset().mockResolvedValueOnce(true)
      .mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    const result=await handleProspectiveOwnerV2Put(db,owner,payload,'jwt',verify);
    expect(result.status).toBe(401);
    expect(db.createRow).toHaveBeenCalledOnce();
    // The underlying mock write WAS staged. This is explicitly not atomic
    // authentication or a backend rollback / stable migration receipt.
    expect(db.updateRows).not.toHaveBeenCalled();
  });
  it('denies an idempotent retry if MFA is revoked before the duplicate receipt',async()=>{
    const {payload,storedRoot,record}=await candidate(),db=setupDb(storedRoot);
    const old=db.getRow.getMockImplementation()!;
    db.createRow.mockRejectedValueOnce(
      Object.assign(Error('conflict'),{code:409}));
    db.getRow.mockImplementation(async(args:{tableId:string;rowId:string})=>
      args.tableId==='private_owner_ciphertexts_v2'?{
        $id:record.rowId,$permissions:[`read("user:${owner}")`],
        user_id:owner,collection:'tasks',key_id:record.envelope.kid,
        key_generation:1,policy_version:2,revision:record.envelope.revision,
        op_id:payload.opId,deleted:false,
        envelope:JSON.stringify(record.envelope),
        routing_json:JSON.stringify(record.routing),
      }:old(args));
    verify.mockReset().mockResolvedValueOnce(true)
      .mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    const result=await handleProspectiveOwnerV2Put(db,owner,payload,'jwt',verify);
    expect(result.status).toBe(401);
    expect(db.updateRows).not.toHaveBeenCalled();
  });
  it('does not execute CAS update when MFA expires before the mutation',async()=>{
    const {payload,storedRoot,record}=await candidate(),db=setupDb(storedRoot);
    const old=db.getRow.getMockImplementation()!;
    db.getRow.mockImplementation(async(args:{tableId:string;rowId:string})=>
      args.tableId==='private_owner_ciphertexts_v2'?{
        $id:record.rowId,$permissions:[`read("user:${owner}")`],
        user_id:owner,collection:'tasks',key_id:record.envelope.kid,
        key_generation:1,policy_version:2,revision:record.envelope.revision,
        op_id:payload.opId,deleted:false,
        envelope:JSON.stringify(record.envelope),
        routing_json:JSON.stringify(record.routing),
      }:old(args));
    const update={...payload,expectedRevision:record.envelope.revision,
      opId:'o_'+'b'.repeat(32),record:{
        ...record,envelope:{...record.envelope,revision:generateRevision()},
      },
    };
    verify.mockReset().mockResolvedValueOnce(true)
      .mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    const result=await handleProspectiveOwnerV2Put(db,owner,update,'jwt',verify);
    expect(result.status).toBe(401);
    expect(db.updateRows).not.toHaveBeenCalled();
  });
  it('creates only authenticated v2 ciphertext and owner read ACL, no public date/visibility',async()=>{
    const {payload,storedRoot,record}=await candidate(),db=setupDb(storedRoot);
    const out=await handleProspectiveOwnerV2Put(db,owner,payload,'jwt',verify);
    expect(out).toMatchObject({status:200,body:{status:'created'}});
    expect(verify).toHaveBeenCalledWith(owner,'jwt');
    const written=db.createRow.mock.calls[0][0];
    expect(written.tableId).toBe('private_owner_ciphertexts_v2');
    expect(written.rowId).toBe(record.rowId);
    expect(written.permissions).toEqual(['read("user:synthetic_owner")']);
    expect(written.data).toMatchObject({
      policy_version:2,key_generation:1,
      collection:'tasks',key_id:record.envelope.kid,
      deleted:false,
    });
    const json=JSON.stringify(written);
    for(const secret of [doc.title,doc.id,doc.date,doc.reminderTime,
      '"visibility"'])expect(json).not.toContain(secret);
    expect(db.updateRows).not.toHaveBeenCalled();
  });
  it('denies tampered metadata, public/social, spoofed owner, malformed generations before any write',async()=>{
    const {payload,storedRoot,record}=await candidate(),db=setupDb(storedRoot);
    const variants=[
      {...payload,record:{...record,routing:{...record.routing,date:'2044-02-03'}}},
      {...payload,record:{...record,routing:{...record.routing,visibility:'private'}}},
      {...payload,record:{...record,published:{content:'public'}}},
      {...payload,record:{...record,schemaVersion:1}},
      {...payload,record:{...record,collection:'messages',domain:'chat-message'}},
      {...payload,record:{...record,ownerId:'other'}},
      {...payload,record:{...record,projectId:'6ae94a2100014d01f5ed'}},
      {...payload,expectedGeneration:0},
      {...payload,expectedRevision:'not-a-revision'},
      {...payload,operation:'list'},
      {...payload,unrecognized:'secret'},
    ];
    for(const variant of variants){
      const actual=await handleProspectiveOwnerV2Put(db,owner,variant,'jwt',verify);
      expect(actual.status).toBe(400);
    }
    expect(db.createRow).not.toHaveBeenCalled();
    expect(db.updateRows).not.toHaveBeenCalled();
  });
  it('denies wrong registered root epoch/key before create or mutation',async()=>{
    const {payload,storedRoot}=await candidate();
    for(const mismatched of [
      {...storedRoot,generation:2},
      {...storedRoot,key_id:'k_'+'f'.repeat(32)},
      {...storedRoot,user_id:'different'},
      {...storedRoot,$id:'wrong-root'},
      {...storedRoot,$permissions:[`read("user:${owner}")`,'read("any")']},
      {...storedRoot,envelope:'malformed'},
    ]){
      const db=setupDb(mismatched);
      expect((await handleProspectiveOwnerV2Put(db,owner,payload,'jwt',verify)).status).toBe(409);
      expect(db.createRow).not.toHaveBeenCalled();
    }
  });
  it('never acknowledges create after observed root rotation during the write',async()=>{
    const {payload,storedRoot}=await candidate(),db=setupDb(storedRoot);
    let generation=1;
    db.getRow.mockImplementation(async(args:{tableId:string})=>{
      if(args.tableId==='account_crypto_roots_v2')
        return {...storedRoot,generation};
      throw Object.assign(new Error('not found'),{code:404});
    });
    db.createRow.mockImplementation(async()=>{generation=2;return {};});
    const out=await handleProspectiveOwnerV2Put(db,owner,payload,'jwt',verify);
    expect(out.status).toBe(409);
    expect(db.createRow).toHaveBeenCalledOnce();
    // The mock write DID happen. A real root lock+transaction is still
    // mandatory; postchecks alone do NOT provide a safe release fence.
  });
  it('never acknowledges update after observed root rotation during the write',async()=>{
    const {payload,storedRoot,record}=await candidate(),db=setupDb(storedRoot);
    const stored={
      $id:record.rowId,$permissions:[`read("user:${owner}")`],
      user_id:owner,collection:'tasks',deleted:false,
      key_id:record.envelope.kid,key_generation:1,policy_version:2,
      revision:record.envelope.revision,op_id:payload.opId,
      envelope:JSON.stringify(record.envelope),
      routing_json:JSON.stringify(record.routing),
    };
    let generation=1;
    db.createRow.mockRejectedValue(Object.assign(new Error('conflict'),{code:409}));
    db.getRow.mockImplementation(async(args:{tableId:string})=>{
      if(args.tableId==='account_crypto_roots_v2')
        return {...storedRoot,generation};
      if(args.tableId==='private_owner_ciphertexts_v2')return stored;
      throw Object.assign(new Error('not found'),{code:404});
    });
    db.updateRows.mockImplementation(async()=>{
      generation=2;
      return {total:1};
    });
    const update={
      ...payload,expectedRevision:record.envelope.revision,
      opId:'o_'+'b'.repeat(32),
      record:{...record,envelope:{
        ...record.envelope,revision:generateRevision(),
      }},
    };
    expect((await handleProspectiveOwnerV2Put(
      db,owner,update,'jwt',verify)).status).toBe(409);
    expect(db.updateRows).toHaveBeenCalledOnce();
  });
  it('allows exact retry but not conflicting create, and updates only CAS-matching generation',async()=>{
    const {payload,storedRoot,record}=await candidate(),db=setupDb(storedRoot);
    const stored={
      $id:record.rowId,$permissions:[`read("user:${owner}")`],
      user_id:owner,collection:'tasks',deleted:false,
      key_id:record.envelope.kid,key_generation:1,policy_version:2,
      revision:record.envelope.revision,op_id:payload.opId,
      envelope:JSON.stringify(record.envelope),routing_json:JSON.stringify(record.routing),
    };
    db.createRow.mockRejectedValue(Object.assign(new Error('Conflict'),{code:409}));
    const get=db.getRow.getMockImplementation();
    db.getRow.mockImplementation(async(args:{tableId:string,rowId:string})=>
      args.tableId==='private_owner_ciphertexts_v2'?stored:get(args));
    expect((await handleProspectiveOwnerV2Put(db,owner,payload,'jwt',verify)).body)
      .toMatchObject({status:'duplicate'});
    const revision=generateRevision();
    const update={...payload,expectedRevision:record.envelope.revision,
      opId:'o_'+'b'.repeat(32),
      record:{...record,envelope:{...record.envelope,revision}}};
    expect((await handleProspectiveOwnerV2Put(db,owner,
      {...update,opId:payload.opId},'jwt',verify)).status).toBe(409);
    expect(db.updateRows).not.toHaveBeenCalled();
    db.getRow.mockImplementation(async(args:{tableId:string;rowId:string})=>
      args.tableId==='private_owner_ciphertexts_v2'?{...stored,$permissions:['read("any")']}:get(args));
    expect((await handleProspectiveOwnerV2Put(db,owner,update,'jwt',verify)).status).toBe(409);
    expect(db.updateRows).not.toHaveBeenCalled();
    db.getRow.mockImplementation(async(args:{tableId:string;rowId:string})=>
      args.tableId==='private_owner_ciphertexts_v2'?stored:get(args));
    // A row may have a valid AES-GCM envelope but forbidden extra plaintext
    // columns inserted by an older privileged writer. Refuse duplicate and
    // CAS on that row before any success / update call.
    for(const injected of [{plaintext_title:'LEAKED PRIVATE TASK'},
      {visibility:'private'},{reminder_time:'14:37'}]){
      db.getRow.mockImplementation(async(args:{tableId:string;rowId:string})=>
        args.tableId==='private_owner_ciphertexts_v2'?
          {...stored,...injected}:get(args));
      expect((await handleProspectiveOwnerV2Put(db,owner,payload,
        'jwt',verify)).status).toBe(409);
      expect((await handleProspectiveOwnerV2Put(db,owner,update,
        'jwt',verify)).status).toBe(409);
      expect(db.updateRows).not.toHaveBeenCalled();
    }
    db.getRow.mockImplementation(async(args:{tableId:string;rowId:string})=>
      args.tableId==='private_owner_ciphertexts_v2'?stored:get(args));
    db.updateRows.mockResolvedValue({total:1});
    expect((await handleProspectiveOwnerV2Put(db,owner,update,'jwt',verify)).body)
      .toMatchObject({status:'updated',revision});
    const query=db.updateRows.mock.calls[0][0].queries;
    expect(query).toContainEqual({op:'equal',key:'revision',value:record.envelope.revision});
    expect(query).toContainEqual({op:'equal',key:'key_generation',value:1});
    expect(query).toContainEqual({op:'equal',key:'policy_version',value:2});
    expect(query).toContainEqual({op:'equal',key:'user_id',value:owner});
    db.updateRows.mockResolvedValue({total:0});
    expect((await handleProspectiveOwnerV2Put(db,owner,update,'jwt',verify)).status).toBe(409);
    db.getRow.mockImplementation(async(args:{tableId:string,rowId:string})=>
      args.tableId==='private_owner_ciphertexts_v2'?{...stored,user_id:'foreign'}:get(args));
    expect((await handleProspectiveOwnerV2Put(db,owner,update,'jwt',verify)).status).toBe(404);
  });
});
