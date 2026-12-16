'use strict';
/**
 * UNWIRED isolated E2EE Scratch prototype — P-256 device signature VERIFY.
 * Never reads a key from an untrusted request. A trusted backend directory
 * must supply the enrolled public key and revoke state. Cryptographic proof
 * is NOT one-use until proofUseId is uniquely CREATEd in the same transaction
 * as owner-root epoch claim + root UPDATE. That schema is NOT installed.
 *
 * This module alone is NOT an MFA gate, enrollment authority, key root proof,
 * anti-replay journal, device revocation serialization or live Function.
 */
const crypto=require('node:crypto');
const PROJECT='6b00671500279e901846';
const PURPOSE='mosaic-e2ee/root-device-signature/v1';
const USE_DOMAIN='mosaic-e2ee/root-device-proof-use/v1';
const ALG='ECDSA-P256-SHA256-P1363';
const OWNER=/^[A-Za-z0-9][A-Za-z0-9._-]{0,254}$/;
const DEVICE=/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const CLAIM=/^ec_[a-f0-9]{32}$/;
const KEY=/^k_[a-f0-9]{32}$/;
const OP=/^o_[a-f0-9]{32}$/;
const HASH=/^[a-f0-9]{64}$/;
const NONCE=/^n_[a-f0-9]{32}$/;
const MAX_AGE=120000,FUTURE_SKEW=15000;
const TRANSCRIPT_FIELDS=Object.freeze([
  'projectId','ownerId','claimId','expectedGeneration','nextGeneration',
  'expectedKeyId','nextKeyId','operationId',
  'beforeEnvelopeSha256','afterEnvelopeSha256',
]);
const PROOF_FIELDS=Object.freeze([
  'v','alg','deviceId','nonce','issuedAt','expiresAt','signature',
]);
const RECORD_FIELDS=Object.freeze([
  'projectId','ownerId','deviceId','status','enrolledGeneration',
  'revokedAt','publicKey',
]);
function exact(o,fields){
  return o!==null&&typeof o==='object'&&!Array.isArray(o)&&
    Object.getPrototypeOf(o)===Object.prototype&&
    Object.keys(o).length===fields.length&&
    fields.every(k=>Object.hasOwn(o,k));
}
function b64url(s,length){
  if(typeof s!=='string'||!(/^[A-Za-z0-9_-]+$/).test(s)||
     s.length>200)return false;
  try{const b=Buffer.from(s,'base64url');
    return b.length===length&&b.toString('base64url')===s;}
  catch{return false;}
}
function canonicalTranscript(t){
  return exact(t,TRANSCRIPT_FIELDS)&&
    t.projectId===PROJECT&&typeof t.ownerId==='string'&&OWNER.test(t.ownerId)&&
    typeof t.claimId==='string'&&CLAIM.test(t.claimId)&&
    Number.isSafeInteger(t.expectedGeneration)&&t.expectedGeneration>=1&&
    t.expectedGeneration<2147483647&&
    t.nextGeneration===t.expectedGeneration+1&&
    typeof t.expectedKeyId==='string'&&KEY.test(t.expectedKeyId)&&
    typeof t.nextKeyId==='string'&&KEY.test(t.nextKeyId)&&
    typeof t.operationId==='string'&&OP.test(t.operationId)&&
    typeof t.beforeEnvelopeSha256==='string'&&HASH.test(t.beforeEnvelopeSha256)&&
    typeof t.afterEnvelopeSha256==='string'&&HASH.test(t.afterEnvelopeSha256)&&
    t.beforeEnvelopeSha256!==t.afterEnvelopeSha256;
}
function canonicalProof(p,now){
  return exact(p,PROOF_FIELDS)&&p.v===1&&p.alg===ALG&&
    typeof p.deviceId==='string'&&DEVICE.test(p.deviceId)&&
    typeof p.nonce==='string'&&NONCE.test(p.nonce)&&
    b64url(p.signature,64)&&Number.isSafeInteger(p.issuedAt)&&
    Number.isSafeInteger(p.expiresAt)&&
    p.issuedAt<=now+FUTURE_SKEW&&p.issuedAt>=now-MAX_AGE&&
    p.expiresAt>p.issuedAt&&p.expiresAt-p.issuedAt<=MAX_AGE&&
    p.expiresAt>=now;
}
function canonicalPublicKey(k){
  return exact(k,['kty','crv','x','y'])&&k.kty==='EC'&&k.crv==='P-256'&&
    b64url(k.x,32)&&b64url(k.y,32);
}
function canonicalRecord(d,t,p){
  return exact(d,RECORD_FIELDS)&&d.projectId===PROJECT&&
    d.ownerId===t.ownerId&&d.deviceId===p.deviceId&&
    d.status==='active'&&d.revokedAt===null&&
    Number.isSafeInteger(d.enrolledGeneration)&&d.enrolledGeneration>=1&&
    d.enrolledGeneration<=t.expectedGeneration&&
    canonicalPublicKey(d.publicKey);
}
/** The byte-exact signature message is canonical JSON, NOT a caller-supplied hash. */
function deviceSignatureBytes(t,p){
  if(!canonicalTranscript(t)||!exact(p,PROOF_FIELDS))throw Error('Invalid root proof transcript');
  return Buffer.from(JSON.stringify([
    PURPOSE,t.projectId,t.ownerId,t.claimId,t.expectedGeneration,
    t.nextGeneration,t.expectedKeyId,t.nextKeyId,t.operationId,
    t.beforeEnvelopeSha256,t.afterEnvelopeSha256,
    p.deviceId,p.nonce,p.issuedAt,p.expiresAt,
  ]),'utf8');
}
function proofUseId(t,p){
  return 'up_'+crypto.createHash('sha256').update(JSON.stringify([
    USE_DOMAIN,t.projectId,t.ownerId,p.deviceId,p.nonce,
  ])).digest('hex').slice(0,32);
}
/**
 * Exact trusted-server callback must project the authenticated, server-ONLY
 * enrolled key directory row. Do not wire an RPC that accepts a client key.
 * Returns an attested signature receipt only; a future backend MUST atomically
 * CREATE receipt.proofUseId in a private unique-ID journal with root mutation.
 * Never return true as if this alone conferred one-use or revocation safety.
 */
async function verifyScratchDeviceSignature(t,p,lookupEnrolledDevice){
  // Clone to freeze adversarial request mutation across asynchronous lookup.
  let transcript,proof;
  try{
    if(!canonicalTranscript(t)||!canonicalProof(p,Date.now())||
       typeof lookupEnrolledDevice!=='function')return null;
    transcript=structuredClone(t);proof=structuredClone(p);
    Object.freeze(transcript);Object.freeze(proof);
    const record=await lookupEnrolledDevice({
      projectId:PROJECT,ownerId:transcript.ownerId,
      deviceId:proof.deviceId,
    });
    if(!canonicalProof(proof,Date.now())||
       !canonicalRecord(record,transcript,proof))return null;
    const key=crypto.createPublicKey({
      format:'jwk',key:{
        kty:'EC',crv:'P-256',x:record.publicKey.x,y:record.publicKey.y,
      },
    });
    if(key.asymmetricKeyType!=='ec'||
       key.asymmetricKeyDetails?.namedCurve!=='prime256v1')return null;
    const signed=deviceSignatureBytes(transcript,proof);
    if(!crypto.verify('sha256',signed,
      {key,dsaEncoding:'ieee-p1363'},Buffer.from(proof.signature,'base64url')))
      return null;
    // No unverified public key and no signature bytes reach the response.
    return Object.freeze({
      status:'signature-verified-not-consumed',
      projectId:PROJECT,ownerId:transcript.ownerId,
      deviceId:proof.deviceId,proofUseId:proofUseId(transcript,proof),
      operationId:transcript.operationId,claimId:transcript.claimId,
      signedMessageSha256:crypto.createHash('sha256').update(signed).digest('hex'),
    });
  }catch{
    return null;
  }
}
module.exports={
  verifyScratchDeviceSignature,deviceSignatureBytes,proofUseId,
  PURPOSE,ALG,
};
