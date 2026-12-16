/**
 * SOURCE-ONLY E2EE Scratch legacy-plaintext writer floor / ACL cutover gate.
 *
 * This is a pure attestation evaluator. It does NOT mutate ACL, collect rows,
 * perform Appwrite HTTP calls, or activate encrypted epochs. A caller cannot
 * prove its own readiness: all evidence must come from an independently
 * installed, source-pinned trusted backend authority.
 *
 * Important: removing table CREATE does NOT revoke per-row UPDATE, and
 * removing bucket CREATE does NOT revoke per-file UPDATE. Current Mosaic
 * legacy table/bucket grants operate across all accounts, not per owner:
 * a selective owner cutover MUST preserve other users' compatible writers.
 */
import {MOSAIC_TABLES,MOSAIC_BUCKET,MOSAIC_DATABASE} from
  '../infrastructure/mosaic-backend.mjs';

const PROJECT='6b00671500279e901846',DATABASE='life_tracker';
const PRIVATE=Object.freeze([
  'tasks','categories','diary','bucket_list_items','bucket_task_links','settings',
]);
const SURFACES=Object.freeze([
  'legacy_browser_tablesdb_create',
  'legacy_browser_tablesdb_update',
  'legacy_browser_storage_create',
  'legacy_browser_storage_update',
  'legacy_function_cas',
  'legacy_function_owner_create',
  'legacy_function_todomate_import',
  'legacy_function_sharing_and_diary',
  'privileged_mcp_create_task',
  'dr_restore_plaintext',
  'offline_old_pwa_replay',
  'encrypted_owner_function_atomic_floor',
  'encrypted_media_ciphertext_verification',
  'non_encrypted_account_compatibility',
]);
const LEGACY_GRANT_RE=/^(create|update|delete|write)\("(any|guests|users|user:.+|team:.+|member:.+|role:.+)"\)$/;
function isRecord(x){
  return x!==null&&typeof x==='object'&&!Array.isArray(x)&&
    Object.getPrototypeOf(x)===Object.prototype;
}
function exact(x,keys){
  return isRecord(x)&&Object.keys(x).length===keys.length&&
    keys.every(k=>Object.hasOwn(x,k));
}
function acl(a){
  return Array.isArray(a)&&a.every(x=>typeof x==='string')&&
    new Set(a).size===a.length;
}
function safeCount(n){return Number.isSafeInteger(n)&&n>=0;}
function fail(code){throw Error('Legacy plaintext cutover NOT verified: '+code);}
function uniqueExact(arr,expected,idKey){
  if(!Array.isArray(arr)||arr.length!==expected.length||
     arr.some(x=>!isRecord(x)||typeof x[idKey]!=='string')||
     new Set(arr.map(x=>x[idKey])).size!==arr.length||
     arr.some(x=>!expected.includes(x[idKey])))fail('INVENTORY');
}
/**
 * Returns a deliberately named planning-only classification, NOT an activation
 * token. A pass means the supplied attestation, IF it came from a trusted
 * root operator, is internally self-consistent. Backend evidence authority,
 * user enrollment and actual encrypted sync are separate release gates.
 */
export function evaluateScratchLegacyWriterFloor(attestation){
  if(!exact(attestation,['projectId','databaseId','bucketId','schema',
    'tableGrants','bucketGrants','writerDenials','ownerMigration',
    'attestationSource'])||
     attestation.projectId!==PROJECT||
     attestation.databaseId!==DATABASE||
     attestation.bucketId!==MOSAIC_BUCKET.id||
     attestation.schema!=='e2ee-old-writer-floor-v1')fail('ENVIRONMENT');
  // NEVER treat a caller-supplied "trusted":true as proof of an independent
  // real root audit. Require a fixed source-pin tuple, but do not attest it.
  const src=attestation.attestationSource;
  if(!exact(src,['gitSha','installedOperatorSha','projectId','syntheticOnly'])||
     !/^[a-f0-9]{40}$/.test(src.gitSha)||
     !/^[a-f0-9]{40}$/.test(src.installedOperatorSha)||
     src.projectId!==PROJECT||src.syntheticOnly!==true)fail('SOURCE');
  const tables=attestation.tableGrants;
  uniqueExact(tables,PRIVATE,'tableId');
  for(const table of tables){
    if(!exact(table,['tableId','enabled','rowSecurity','permissions',
      'totalOwnerRows','scannedOwnerRows','remainingLegacyMutableOwnerRows',
      'remainingUnknownOwnerRows']))fail('TABLE_SHAPE');
    if(table.enabled!==true||table.rowSecurity!==true||
       !acl(table.permissions)||
       table.permissions.some(p=>LEGACY_GRANT_RE.test(p))||
       !safeCount(table.totalOwnerRows)||
       !safeCount(table.scannedOwnerRows)||
       !safeCount(table.remainingLegacyMutableOwnerRows)||
       !safeCount(table.remainingUnknownOwnerRows)||
       table.scannedOwnerRows!==table.totalOwnerRows||
       table.remainingLegacyMutableOwnerRows!==0||
       table.remainingUnknownOwnerRows!==0)fail('LEGACY_TABLE_MUTATION');
    // Even non-matching custom grants are not reviewed as safe. The entire
    // table ACL must be empty for a server-only legacy write floor.
    if(table.permissions.length!==0)fail('UNREVIEWED_TABLE_GRANT');
  }
  const bucket=attestation.bucketGrants;
  if(!exact(bucket,['bucketId','enabled','fileSecurity','permissions',
    'totalFiles','scannedFiles','remainingLegacyMutableFiles','remainingUnknownFiles'])||
     bucket.bucketId!==MOSAIC_BUCKET.id||bucket.enabled!==true||
     bucket.fileSecurity!==true||!acl(bucket.permissions)||
     bucket.permissions.length!==0||!safeCount(bucket.totalFiles)||
     !safeCount(bucket.scannedFiles)||!safeCount(bucket.remainingLegacyMutableFiles)||
     !safeCount(bucket.remainingUnknownFiles)||bucket.totalFiles!==bucket.scannedFiles||
     bucket.remainingLegacyMutableFiles!==0||
     bucket.remainingUnknownFiles!==0)fail('LEGACY_BUCKET_MUTATION');
  const writer=attestation.writerDenials;
  if(!isRecord(writer)||Object.keys(writer).length!==SURFACES.length||
     !SURFACES.every(k=>Object.hasOwn(writer,k)&&writer[k]===true))fail('WRITER_PATH');
  const mig=attestation.ownerMigration;
  if(!exact(mig,['ownerId','generation','ciphertextReadbackVerified',
    'backupRescueVerified','unsentLegacyEditsPreserved','floorActivatedAtomically',
    'recoveryKeyVerified','legacyClientDeniedAfterCutover'])||
     typeof mig.ownerId!=='string'||! /^[A-Za-z0-9][A-Za-z0-9._-]{0,254}$/.test(mig.ownerId)||
     !Number.isSafeInteger(mig.generation)||mig.generation<1||
     !Object.keys(mig).filter(k=>k!=='ownerId'&&k!=='generation')
       .every(k=>mig[k]===true))fail('OWNER_MIGRATION');
  return Object.freeze({
    status:'SOURCE_MODEL_PASS_NOT_HOSTED_OR_AUTHORIZED',
    projectId:PROJECT,
    ownerId:mig.ownerId,
    checkedTables:PRIVATE.length,
    bucketId:MOSAIC_BUCKET.id,
    checkedPaths:SURFACES.length,
    instructions:'Independently verify signed host/row/media evidence before any E2EE activation.',
  });
}
/**
 * Read-only inventory of existing *Git-defined* grants. No runtime evidence.
 * A developer cannot claim a ready floor by calling this function.
 */
export function inspectExistingSourceLegacyGrants(){
  if(MOSAIC_DATABASE.id!==DATABASE)fail('SOURCE_DATABASE');
  const result=PRIVATE.map(tableId=>{
    const table=MOSAIC_TABLES.find(x=>x.id===tableId);
    if(!table||!acl(table.permissions))fail('MISSING_SOURCE_TABLE');
    return Object.freeze({
      tableId,permissions:Object.freeze([...table.permissions]),
      browserCreatePermittedInSource:table.permissions.includes('create("users")'),
      historicalRowAclReadback:'NOT_INSPECTED',
    });
  });
  return Object.freeze({
    projectId:PROJECT,databaseId:DATABASE,
    tables:Object.freeze(result),
    bucket:Object.freeze({
      bucketId:MOSAIC_BUCKET.id,
      permissions:Object.freeze([...MOSAIC_BUCKET.permissions]),
      browserCreatePermittedInSource:MOSAIC_BUCKET.permissions.includes('create("users")'),
      historicalFileAclReadback:'NOT_INSPECTED',
    }),
    activationReady:false,
    evidence:'GIT_SCHEMA_ONLY',
  });
}
export const E2EE_LEGACY_FLOOR_PRIVATE_TABLES=PRIVATE;
export const E2EE_LEGACY_FLOOR_PATHS=SURFACES;
