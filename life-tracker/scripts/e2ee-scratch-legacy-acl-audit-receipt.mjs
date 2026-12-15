/**
 * Read-only interpretation of OWNER-SHARED Scratch ACL diagnostic markers.
 * The markers themselves are NOT signed evidence. A caller may fabricate
 * strings; this helper cannot authenticate the root runtime or authorize
 * an E2EE writer floor, migration, Function deployment or release.
 *
 * Do not parse arbitrary shell logs here. Supply ONLY the exact prefixed
 * MOSAIC_E2EE_ACL_AUDIT_* marker lines (no credentials or row data).
 */
import {inspectExistingSourceLegacyGrants,
  E2EE_LEGACY_FLOOR_PRIVATE_TABLES} from
  './e2ee-legacy-plaintext-cutover-preflight.mjs';

const PREFIX='MOSAIC_E2EE_ACL_AUDIT_';
const FIXED=Object.freeze([
  'OWNER_EXACT_PRIVATE_MAIN_CI_SOURCE_READ_ONLY_PASS',
  'OWNER_ROOT_AND_INSTALLED_PIN_PASS',
  'ORIGINAL_SIGNED_V1_M2_AND_BACKUP_PASS',
  'INSTALLED_2_6_2_IMAGE_FINGERPRINT_AND_API_COUNT_1_PASS',
  'PUBLIC_API_VERSION_2_6_2_PASS',
  'SIX_OWNER_TABLE_ACLS_READ_ONLY_PASS',
  'ROW_ACL_FILE_ACL_AND_OLD_PWA_REPLAY_NOT_ASSESSED',
  'PRIVILEGED_FUNCTION_MCP_AND_DR_WRITERS_NOT_ASSESSED',
  'EXACT_SCRATCH_TABLE_BUCKET_ACL_METADATA_READ_ONLY_COMPLETE',
  'OWNER_READ_ONLY_COMPLETE',
]);
const UNASSESSED=Object.freeze([
  'ROW_ACL_FILE_ACL_AND_OLD_PWA_REPLAY_NOT_ASSESSED',
  'PRIVILEGED_FUNCTION_MCP_AND_DR_WRITERS_NOT_ASSESSED',
]);
const DENY='Scratch legacy ACL marker transcript incomplete or untrusted';
function refuse(){throw Error(DENY);}
function marker(code){return PREFIX+code;}
/** Parse and cross-check a bounded record; never claim proof of host identity. */
export function classifyOwnerSharedScratchAclAudit(lines){
  if(!Array.isArray(lines)||lines.length!==FIXED.length+
    E2EE_LEGACY_FLOOR_PRIVATE_TABLES.length+2||
     lines.some(line=>typeof line!=='string'||line.length>160||
       !/^MOSAIC_E2EE_ACL_AUDIT_[A-Z0-9_]+$/.test(line))||
     new Set(lines).size!==lines.length)refuse();
  const set=new Set(lines);
  if(FIXED.some(code=>!set.has(marker(code)))||
     [...set].some(x=>x.startsWith(marker('BLOCKED_'))||
       x.startsWith(marker('OWNER_BLOCKED_'))))refuse();
  const observed=[];
  for(const tableId of E2EE_LEGACY_FLOOR_PRIVATE_TABLES){
    const base='TABLE_'+tableId.toUpperCase()+'_BROWSER_CREATE_USERS_';
    const absent=set.has(marker(base+'ABSENT_PASS'));
    const present=set.has(marker(base+'PRESENT_PASS'));
    if(absent===present)refuse();
    observed.push(Object.freeze({tableId,browserCreateUsersPresent:present}));
  }
  const absent=set.has(marker('BUCKET_TASK_IMAGES_BROWSER_CREATE_USERS_ABSENT_PASS'));
  const present=set.has(marker('BUCKET_TASK_IMAGES_BROWSER_CREATE_USERS_PRESENT_PASS'));
  if(absent===present)refuse();
  const count=observed.filter(x=>x.browserCreateUsersPresent).length+Number(present);
  const conclusion=count===0?
    'BROWSER_CREATE_GRANTS_ABSENT_BUT_ROW_FILE_FLOOR_UNPROVEN':
    'SOURCE_WRITER_FLOOR_BLOCKED_BY_LIVE_CREATE_GRANTS';
  if(!set.has(marker(conclusion)))refuse();
  const expected=new Set([
    ...FIXED.map(marker),
    ...observed.map(x=>marker('TABLE_'+x.tableId.toUpperCase()+
      '_BROWSER_CREATE_USERS_'+(x.browserCreateUsersPresent?'PRESENT':'ABSENT')+'_PASS')),
    marker('BUCKET_TASK_IMAGES_BROWSER_CREATE_USERS_'+
      (present?'PRESENT':'ABSENT')+'_PASS'),
    marker(conclusion),
  ]);
  if(set.size!==expected.size||[...set].some(x=>!expected.has(x)))refuse();
  const source=inspectExistingSourceLegacyGrants();
  const sourceMismatch=observed.some(x=>{
    const src=source.tables.find(t=>t.tableId===x.tableId);
    return src.browserCreatePermittedInSource!==x.browserCreateUsersPresent;
  })||source.bucket.browserCreatePermittedInSource!==present;
  return Object.freeze({
    status:'OWNER_SHARED_MARKERS_METADATA_ONLY_NOT_HOST_VERIFIED',
    projectId:source.projectId,databaseId:source.databaseId,
    tableCreateUsers:Object.freeze(observed),
    bucketCreateUsers:Object.freeze({
      bucketId:source.bucket.bucketId,browserCreateUsersPresent:present,
    }),
    broadBrowserCreateGrantCount:count,
    gitSourceAndReportedHostDiffer:sourceMismatch,
    limitations:UNASSESSED,
    writerFloorVerified:false,
    activationAuthorized:false,
  });
}
