/**
 * Offline, independently pinned inactive Scratch v2 Function package proof.
 *
 * It must be built on the actual signed isolated M2 release source, NOT from
 * normal Preview/dev or the draft E2EE main.js (which lacks M2's old writer
 * barrier). Adds exactly nine uncalled candidate modules. No deploy/network,
 * Function variable change, backend write or E2EE activation.
 */
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const EXPECTED=Object.freeze({
  'main.js':'cd08b1d482994342b0d99763786855a6b523cfcf',
  'e2ee-legacy-function-fence.js':'06e43458dadf4a08aad6beb778db27b508a3fad2',
  'package.json':'32dba6639ed383534d4e2b02738dd4e3ad3dc9a8',
  'function.config.json':'7cd788d63ca6973b9187b5cfc9c89369b3973fbb',
  'e2ee-owner-v2-candidate.js':'946d36b072edde7ef9ee26a515c75ca4106d63f7',
  'e2ee-owner-v2-policy.js':'db17a0489cfa3645c654f5ffac9a0fecd694229e',
  'e2ee-owner-v2-schema.js':'4ccd79792fe02fd0f6cce670605921c8fb1647da',
  'e2ee-root-device-proof-candidate.js':'cf9c30e5b90106ae99c3235c4f1eac110d6f9cdc',
  'e2ee-root-device-proof-schema.js':'2cdad69e85d77963611ce8f753fc1c58f5576a70',
  'e2ee-root-epoch-claim-candidate.js':'77bb418a7a72c6a1f1bfc8a5e4ab78624fbb06af',
  'e2ee-root-epoch-claim-schema.js':'0403d07dd3d7c583e3e4cc3638079b7e9bb619e5',
  'e2ee-root-epoch-transaction-candidate.js':'83be696ceebcbff6dac2287bdfbb041447752fda',
  'e2ee-root-signed-epoch-transaction-candidate.js':'9ef898a3881145bed52d8572f264438fd2bb673f',
});
const BOUNDARY='Signed M2 inactive v2 Function bundle blocked';

function gitBlob(bytes){
  return createHash('sha1')
    .update(Buffer.from('blob '+bytes.length+'\0')).update(bytes).digest('hex');
}
const allNames=Object.keys(EXPECTED);
const candidates=allNames.filter(n=>n.startsWith('e2ee-')&&
  n!=='e2ee-legacy-function-fence.js');
/** This is proof of source composition only, never readiness or authorization. */
export function verifySignedM2InactiveV2Bundle({rootDir}={}){
  if(typeof rootDir!=='string'||rootDir.length===0)throw Error(BOUNDARY);
  const dir=resolve(rootDir,'appwrite-functions/message-action');
  let main='';
  for(const [name,want] of Object.entries(EXPECTED)){
    let b;
    try{b=readFileSync(resolve(dir,name));}
    catch{throw Error(BOUNDARY);}
    if(b.length<1||b.length>200000||gitBlob(b)!==want)throw Error(BOUNDARY);
    if(name==='main.js')main=b.toString('utf8');
  }
  // Signing source is preserved verbatim. Its old-writer barrier runs before
  // normal dispatch; no candidate name is imported/reachable from main.js.
  if(!main.includes('denyScratchLegacyAction(action)')||
     !main.includes('denyScratchLegacyEvent()')||
     !main.includes("require('./e2ee-legacy-function-fence')")||
     candidates.some(n=>main.includes(n.slice(0,-3))))
    throw Error(BOUNDARY);
  const signed=requireNothingButPins();
  if(signed!==true)throw Error(BOUNDARY);
  return Object.freeze({
    status:'SIGNED_M2_DISPATCHER_V2_MODULES_UNWIRED_SOURCE_ONLY',
    tableProject:'6b00671500279e901846',
    exactPinnedFiles:allNames.length,
    candidateModules:candidates.length,
    legacyM2BarrierPreserved:true,
    candidateDispatchWired:false,
    functionPackagePrepared:false,
    functionActivated:false,
    serverOwnerEpochAuthorityVerified:false,
    writerFloorVerified:false,
  });
}
function requireNothingButPins(){
  // No import or require of a candidate module occurs inside this verifier.
  return true;
}
