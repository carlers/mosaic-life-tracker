'use strict';
/**
 * UNWIRED/DEFAULT OFF — proposed isolated Scratch signed owner-root rotation.
 * Requires trusted enrolled P-256 server-owned key directory and completed MFA.
 * Stages a deterministic epoch claim CREATE, deterministic signed nonce use
 * CREATE, and encrypted owner-root UPDATE in ONE TablesDB transaction.
 * Revocation linearization, old plaintext writers and multi-node serializability
 * are UNPROVEN. Do not enable or import this module into live dispatcher.
 */
const crypto=require('node:crypto');
const {Permission,Role}=require('node-appwrite');
const {planScratchOwnerRootEpochClaim}=require('./e2ee-root-epoch-claim-candidate');
const {SCRATCH_OWNER_ROOT_EPOCH_CLAIMS}=require('./e2ee-root-epoch-claim-schema');
const {SCHEMA_ONLY_ROOT_DEVICE_TABLES}=require('./e2ee-root-device-proof-schema');
const {verifyScratchDeviceSignature}=require('./e2ee-root-device-proof-candidate');
const PROJECT='6b00671500279e901846',DATABASE='life_tracker';
const CLAIM_TABLE=SCRATCH_OWNER_ROOT_EPOCH_CLAIMS.id;
const USE_TABLE=SCHEMA_ONLY_ROOT_DEVICE_TABLES[1].id;
const ROOT_TABLE='account_crypto_roots_v2';
const OWNER=/^[A-Za-z0-9][A-Za-z0-9._-]{0,254}$/;
const KID=/^k_[a-f0-9]{32}$/;
const ID=/^[A-Za-z0-9][A-Za-z0-9._-]{0,35}$/;
const SHA=/^[a-f0-9]{64}$/;
const ROOT_ALLOWED=new Set([
  '$id','$databaseId','$tableId','$createdAt','$updatedAt','$sequence',
  '$permissions','user_id','key_id','generation','envelope',
]);
const CLAIM_ALLOWED=new Set([
  '$id','$databaseId','$tableId','$createdAt','$updatedAt','$sequence',
  '$permissions',...SCRATCH_OWNER_ROOT_EPOCH_CLAIMS.columns.map(c=>c.key),
]);
const USE_ALLOWED=new Set([
  '$id','$databaseId','$tableId','$createdAt','$updatedAt','$sequence',
  '$permissions',...SCHEMA_ONLY_ROOT_DEVICE_TABLES[1].columns.map(c=>c.key),
]);
function deny(){throw Error('Signed owner root rotation unavailable or unverified.');}
function exact(obj,fields){
  return !!obj&&typeof obj==='object'&&!Array.isArray(obj)&&
    Object.getPrototypeOf(obj)===Object.prototype&&
    Object.keys(obj).length===fields.length&&
    fields.every(k=>Object.hasOwn(obj,k));
}
function b64(v,n){
  if(typeof v!=='string'||!/^[A-Za-z0-9_-]+$/.test(v))return false;
  const b=Buffer.from(v,'base64url');
  return b.length===n&&b.toString('base64url')===v;
}
function rootEnvelope(text,kid){
  if(typeof text!=='string'||text.length>1024)return false;
  let e;try{e=JSON.parse(text);}catch{return false;}
  return exact(e,['v','alg','kid','iv','ct'])&&
    e.v===1&&e.alg==='A256GCM'&&e.kid===kid&&KID.test(kid)&&
    b64(e.iv,12)&&b64(e.ct,48);
}
function rootId(owner){
  return 'kr_'+crypto.createHash('sha256')
    .update('mosaic-e2ee-owner-v2|'+owner).digest('hex').slice(0,32);
}
function allowKeys(row,allowed){
  return row&&typeof row==='object'&&!Array.isArray(row)&&
    Object.keys(row).every(k=>allowed.has(k));
}
function rootCheck(row,owner,generation,keyId,envelope){
  if(!allowKeys(row,ROOT_ALLOWED)||row.$id!==rootId(owner)||
     row.user_id!==owner||row.generation!==generation||
     row.key_id!==keyId||row.envelope!==envelope||
     !Array.isArray(row.$permissions)||row.$permissions.length!==1||
     row.$permissions[0]!==Permission.read(Role.user(owner))||
     !rootEnvelope(row.envelope,keyId))deny();
}
function useCheck(row,useId,owner,proof,claim,receipt){
  if(!allowKeys(row,USE_ALLOWED)||row.$id!==useId||
     !Array.isArray(row.$permissions)||row.$permissions.length!==0||
     row.owner_id!==owner||row.device_id!==receipt.deviceId||
     row.nonce!==proof.nonce||row.claim_id!==claim.claimId||
     row.operation_id!==claim.operationId||
     row.signed_message_sha256!==receipt.signedMessageSha256)deny();
}
function claimCheck(row,claim,oldHash,newHash){
  if(!allowKeys(row,CLAIM_ALLOWED)||row.$id!==claim.claimId||
     !Array.isArray(row.$permissions)||row.$permissions.length!==0||
     row.owner_id!==claim.ownerId||
     row.from_generation!==claim.expectedGeneration||
     row.to_generation!==claim.nextGeneration||
     row.expected_key_id!==claim.expectedKeyId||
     row.next_key_id!==claim.nextKeyId||
     row.operation_id!==claim.operationId||
     row.before_envelope_sha256!==oldHash||
     row.after_envelope_sha256!==newHash)deny();
}
function id(x){
  if(typeof x!=='string'||!ID.test(x))deny();return x;
}
/**
 * One of THREE independent required protections:
 * 1. cryptographic P256 signature from a trusted server-only key directory;
 * 2. durable same-transaction CREATE of owner+device+nonce use ID;
 * 3. existing owner+generation deterministic claim CREATE + root UPDATE.
 *
 * Synthetic receipt uses no root bytes; even all 3 checks cannot by themselves
 * fence old clients or give linearizable revocation across API nodes.
 */
async function prospectiveScratchSignedOwnerRootRotation({
  db,ownerId,sessionJwt,verifySession,lookupEnrolledDevice,
  expectedGeneration,proposal,expectedEnvelope,nextEnvelope,proof,
}){
  if(process.env.APPWRITE_FUNCTION_PROJECT_ID!==PROJECT||
     process.env.MOSAIC_E2EE_SIGNED_ROOT_CANDIDATE_ENABLED!=='true'||
     typeof ownerId!=='string'||!OWNER.test(ownerId)||
     !db||['getRow','createTransaction','createRow','updateRow','updateTransaction']
       .some(k=>typeof db[k]!=='function')||
     typeof verifySession!=='function'||
     typeof lookupEnrolledDevice!=='function')deny();
  const owners=(process.env.MOSAIC_E2EE_SIGNED_ROOT_ALLOWED_OWNER_IDS||'')
    .split(',').map(s=>s.trim()).filter(Boolean);
  if(!owners.includes(ownerId)||await verifySession(ownerId,sessionJwt)!==true)deny();
  const claim=planScratchOwnerRootEpochClaim(
    {projectId:PROJECT,ownerId},expectedGeneration,proposal);
  if(!rootEnvelope(expectedEnvelope,claim.expectedKeyId)||
     !rootEnvelope(nextEnvelope,claim.nextKeyId))deny();
  const rootRow=await db.getRow({
    databaseId:DATABASE,tableId:ROOT_TABLE,rowId:rootId(ownerId),
  });
  rootCheck(rootRow,ownerId,expectedGeneration,claim.expectedKeyId,expectedEnvelope);
  const oldHash=crypto.createHash('sha256').update(expectedEnvelope).digest('hex');
  const newHash=crypto.createHash('sha256').update(nextEnvelope).digest('hex');
  if(!SHA.test(oldHash)||!SHA.test(newHash)||oldHash===newHash)deny();
  const transcript=Object.freeze({
    projectId:PROJECT,ownerId,claimId:claim.claimId,
    expectedGeneration:claim.expectedGeneration,
    nextGeneration:claim.nextGeneration,
    expectedKeyId:claim.expectedKeyId,nextKeyId:claim.nextKeyId,
    operationId:claim.operationId,
    beforeEnvelopeSha256:oldHash,afterEnvelopeSha256:newHash,
  });
  const receipt=await verifyScratchDeviceSignature(transcript,proof,lookupEnrolledDevice);
  if(receipt?.status!=='signature-verified-not-consumed'||
     receipt.ownerId!==ownerId||receipt.projectId!==PROJECT||
     receipt.claimId!==claim.claimId||receipt.operationId!==claim.operationId||
     !/^up_[a-f0-9]{32}$/.test(receipt.proofUseId))deny();
  const useId=receipt.proofUseId,consumed=Object.freeze({
    owner_id:ownerId,device_id:receipt.deviceId,nonce:proof.nonce,
    claim_id:claim.claimId,operation_id:claim.operationId,
    signed_message_sha256:receipt.signedMessageSha256,
  });
  if(await verifySession(ownerId,sessionJwt)!==true)deny();
  const tx=await db.createTransaction();
  const txId=id(tx?.$id);
  let commitStarted=false;
  try{
    await db.createRow({
      databaseId:DATABASE,tableId:CLAIM_TABLE,rowId:claim.claimId,
      data:{owner_id:ownerId,from_generation:claim.expectedGeneration,
        to_generation:claim.nextGeneration,
        expected_key_id:claim.expectedKeyId,next_key_id:claim.nextKeyId,
        operation_id:claim.operationId,
        before_envelope_sha256:oldHash,after_envelope_sha256:newHash},
      permissions:[],transactionId:txId,
    });
    // Unique owner+device+nonce row in the SAME transaction as claim/root.
    await db.createRow({
      databaseId:DATABASE,tableId:USE_TABLE,rowId:useId,data:consumed,
      permissions:[],transactionId:txId,
    });
    await db.updateRow({
      databaseId:DATABASE,tableId:ROOT_TABLE,rowId:rootId(ownerId),
      data:{user_id:ownerId,key_id:claim.nextKeyId,
        generation:claim.nextGeneration,envelope:nextEnvelope},
      permissions:[Permission.read(Role.user(ownerId))],
      transactionId:txId,
    });
    // This detects revoked keys at recheck, but does NOT linearize a
    // concurrent revocation committed between recheck and root commit.
    if(await verifySession(ownerId,sessionJwt)!==true)deny();
    const again=await verifyScratchDeviceSignature(
      transcript,proof,lookupEnrolledDevice);
    if(again?.status!=='signature-verified-not-consumed'||
       again.proofUseId!==useId||
       again.signedMessageSha256!==receipt.signedMessageSha256)deny();
    // A device-directory lookup can await remote I/O while MFA is revoked.
    // Recheck completed MFA AFTER that lookup, directly before commit.
    // This still cannot serialize revocation with a database commit.
    if(await verifySession(ownerId,sessionJwt)!==true)deny();
    commitStarted=true;
    const commit=await db.updateTransaction({
      transactionId:txId,commit:true,
    });
    if(commit?.status!=='committed')deny();
    const [newRoot,newClaim,usedProof]=await Promise.all([
      db.getRow({databaseId:DATABASE,tableId:ROOT_TABLE,rowId:rootId(ownerId)}),
      db.getRow({databaseId:DATABASE,tableId:CLAIM_TABLE,rowId:claim.claimId}),
      db.getRow({databaseId:DATABASE,tableId:USE_TABLE,rowId:useId}),
    ]);
    rootCheck(newRoot,ownerId,claim.nextGeneration,claim.nextKeyId,nextEnvelope);
    claimCheck(newClaim,claim,oldHash,newHash);
    useCheck(usedProof,useId,ownerId,proof,claim,receipt);
    return Object.freeze({
      status:'committed-three-row-readback',
      claimId:claim.claimId,proofUseId:useId,
      generation:claim.nextGeneration,
    });
  }catch{
    // Do not roll back a potentially committed transaction after a lost
    // receipt. Reconcile with exact claim/use/root IDs and operation ID first.
    if(!commitStarted)try{
      const rolled=await db.updateTransaction({transactionId:txId,rollback:true});
      if(rolled?.status!=='failed')deny();
    }catch{/* irrecoverable unknown stage: never acknowledge */}
    deny();
  }
}
module.exports={prospectiveScratchSignedOwnerRootRotation};
