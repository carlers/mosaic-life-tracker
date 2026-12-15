/**
 * UNWIRED isolated E2EE Scratch P-256 signature producer (NOT enrollment).
 * A nonextractable device-private signing key stays on the trusted device.
 * An actual release additionally needs independent enrolled-key trust, MFA,
 * server-side atomic one-use proof journal, and revocation serialization.
 * This source is not used by the live app or existing device approval flow.
 */
import {SCRATCH_OWNER_V2_PROJECT} from './ownerPrivateV2Contract';

const PURPOSE='mosaic-e2ee/root-device-signature/v1';
const ALG='ECDSA-P256-SHA256-P1363';
const ID=/^[A-Za-z0-9][A-Za-z0-9._-]{0,254}$/;
const DEVICE=/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const KID=/^k_[a-f0-9]{32}$/;
const OP=/^o_[a-f0-9]{32}$/;
const CLAIM=/^ec_[a-f0-9]{32}$/;
const HASH=/^[a-f0-9]{64}$/;
const NONCE=/^n_[a-f0-9]{32}$/;
type RootTranscript=Readonly<{
  projectId:string;ownerId:string;claimId:string;
  expectedGeneration:number;nextGeneration:number;
  expectedKeyId:string;nextKeyId:string;operationId:string;
  beforeEnvelopeSha256:string;afterEnvelopeSha256:string;
}>;
export type RootSigningDevice=Readonly<{
  deviceId:string;
  privateKey:CryptoKey;
  publicKey:Readonly<{kty:'EC';crv:'P-256';x:string;y:string}>;
}>;
export type SignedRootRotationProof=Readonly<{
  v:1;alg:typeof ALG;deviceId:string;nonce:string;
  issuedAt:number;expiresAt:number;signature:string;
}>;
function invalid():never{throw Error('E2EE root signing proof unavailable.');}
function exact(value:unknown,keys:readonly string[]):boolean{
  return !!value&&typeof value==='object'&&!Array.isArray(value)&&
    Object.getPrototypeOf(value)===Object.prototype&&
    Object.keys(value).length===keys.length&&
    keys.every(key=>Object.hasOwn(value,key));
}
function validTranscript(t:RootTranscript):boolean{
  return exact(t,['projectId','ownerId','claimId','expectedGeneration',
    'nextGeneration','expectedKeyId','nextKeyId','operationId',
    'beforeEnvelopeSha256','afterEnvelopeSha256'])&&
    t.projectId===SCRATCH_OWNER_V2_PROJECT&&ID.test(t.ownerId)&&
    CLAIM.test(t.claimId)&&Number.isSafeInteger(t.expectedGeneration)&&
    t.expectedGeneration>=1&&t.expectedGeneration<2147483647&&
    t.nextGeneration===t.expectedGeneration+1&&
    KID.test(t.expectedKeyId)&&KID.test(t.nextKeyId)&&OP.test(t.operationId)&&
    HASH.test(t.beforeEnvelopeSha256)&&HASH.test(t.afterEnvelopeSha256)&&
    t.beforeEnvelopeSha256!==t.afterEnvelopeSha256;
}
function signatureMessage(t:RootTranscript,p:SignedRootRotationProof):Uint8Array<ArrayBuffer>{
  return new TextEncoder().encode(JSON.stringify([
    PURPOSE,t.projectId,t.ownerId,t.claimId,t.expectedGeneration,
    t.nextGeneration,t.expectedKeyId,t.nextKeyId,t.operationId,
    t.beforeEnvelopeSha256,t.afterEnvelopeSha256,
    p.deviceId,p.nonce,p.issuedAt,p.expiresAt,
  ]));
}
function b64(bytes:Uint8Array<ArrayBuffer>):string{
  let binary='';
  for(const v of bytes)binary+=String.fromCharCode(v);
  return btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/g,'');
}
function nonce():string{
  const buf=new Uint8Array(16);crypto.getRandomValues(buf);
  return 'n_'+Array.from(buf,n=>n.toString(16).padStart(2,'0')).join('');
}
/** No private key material or root bytes leave this API. */
export async function createScratchRootSigningDevice(deviceId:string):Promise<RootSigningDevice>{
  if(!DEVICE.test(deviceId))invalid();
  const pair=await crypto.subtle.generateKey(
    {name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']);
  if(!pair||typeof pair!=='object'||!('privateKey' in pair)||
     pair.privateKey.extractable!==false||pair.privateKey.type!=='private'||
     pair.privateKey.algorithm.name!=='ECDSA')invalid();
  const jwk=await crypto.subtle.exportKey('jwk',pair.publicKey);
  if(jwk.kty!=='EC'||jwk.crv!=='P-256'||
     typeof jwk.x!=='string'||typeof jwk.y!=='string')invalid();
  return Object.freeze({
    deviceId,privateKey:pair.privateKey,
    publicKey:Object.freeze({kty:'EC' as const,crv:'P-256' as const,
      x:jwk.x,y:jwk.y}),
  });
}
/** Signs ONLY a well-formed server-authored transcript; user consent is external. */
export async function signScratchRootRotation(
  t:RootTranscript,device:RootSigningDevice,
  issuedAt=Date.now(),
):Promise<SignedRootRotationProof>{
  if(!validTranscript(t)||!device||!DEVICE.test(device.deviceId)||
     device.privateKey?.type!=='private'||
     device.privateKey.extractable!==false||
     device.privateKey.algorithm.name!=='ECDSA'||
     (device.privateKey.algorithm as EcKeyAlgorithm).namedCurve!=='P-256'||
     !Number.isSafeInteger(issuedAt))invalid();
  // Clone before the first await to avoid caller mutation during WebCrypto.
  let transcript:RootTranscript;
  try{transcript=structuredClone(t);}catch{invalid();}
  const proof:{v:1;alg:typeof ALG;deviceId:string;nonce:string;
    issuedAt:number;expiresAt:number;signature:string}={
    v:1,alg:ALG,deviceId:device.deviceId,nonce:nonce(),
    issuedAt,expiresAt:issuedAt+120000,signature:'',
  };
  if(!Number.isSafeInteger(proof.expiresAt)||!NONCE.test(proof.nonce))invalid();
  const sig=new Uint8Array(await crypto.subtle.sign(
    {name:'ECDSA',hash:'SHA-256'},device.privateKey,
    signatureMessage(transcript,proof)));
  if(sig.length!==64)invalid();
  proof.signature=b64(sig);
  return Object.freeze(proof);
}
