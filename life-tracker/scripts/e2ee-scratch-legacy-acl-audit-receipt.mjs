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


/**
 * Classify the *owner-shared text markers* of a completed, read-only Scratch
 * row/file permissions census. These strings are forgeable and are NOT proof
 * of root provenance, currently enforced ACL, old-client denial, a stable
 * snapshot or any E2EE activation prerequisite.
 *
 * Never ingest raw API responses, row/file metadata or arbitrary shell logs.
 */
const ROW_FILE_PREFIX='MOSAIC_E2EE_ROW_FILE_ACL_AUDIT_';
const ROW_FILE_FIXED=Object.freeze([
  'OWNER_EXACT_PRIVATE_MAIN_CI_SOURCE_READ_ONLY_PASS',
  'OWNER_ROOT_AND_INSTALLED_PIN_PASS',
  'ORIGINAL_SIGNED_V1_M2_AND_BACKUP_PASS',
  'INSTALLED_2_6_2_IMAGE_FINGERPRINT_AND_API_COUNT_1_PASS',
  'PUBLIC_API_VERSION_2_6_2_PASS',
  'SEVEN_BROWSER_CREATE_GRANTS_ABSENT_PASS',
  'ROW_FILE_ACL_METADATA_SCAN_BOUND_100_EACH_COMPLETE',
  'ROW_FILE_CENSUS_NOT_SERIALIZABLE_NOT_OLD_PWA_REPLAY',
  'PRIVILEGED_FUNCTION_MCP_DR_WRITERS_NOT_ASSESSED',
  'READ_ONLY_NO_E2EE_WRITER_FLOOR_OR_ACTIVATION',
  'OWNER_READ_ONLY_COMPLETE',
]);
const ROW_FILE_RESOURCES=Object.freeze([
  ...E2EE_LEGACY_FLOOR_PRIVATE_TABLES.map(tableId=>Object.freeze({
    kind:'table',id:tableId,marker:'TABLE_'+tableId.toUpperCase(),
  })),
  Object.freeze({kind:'bucket',id:'task_images',marker:'BUCKET_TASK_IMAGES'}),
]);
const ROW_FILE_DENY='Scratch row/file ACL markers incomplete or untrusted';
function refuseRowFile(){throw Error(ROW_FILE_DENY);}

/** A bounded aggregate report only; never a credential, attestation or release token. */
export function classifyOwnerSharedScratchRowFileAclAudit(lines){
  if(!Array.isArray(lines)||
     lines.length!==ROW_FILE_FIXED.length+ROW_FILE_RESOURCES.length||
     lines.some(line=>typeof line!=='string'||line.length>170||
       !/^MOSAIC_E2EE_ROW_FILE_ACL_AUDIT_[A-Z0-9_]+$/.test(line))||
     new Set(lines).size!==lines.length)refuseRowFile();
  const seen=new Set(lines);
  const expected=new Set(ROW_FILE_FIXED.map(code=>ROW_FILE_PREFIX+code));
  const observations=ROW_FILE_RESOURCES.map(resource=>{
    const prefix=ROW_FILE_PREFIX+resource.marker+'_TOTAL_';
    const candidates=lines.filter(line=>line.startsWith(prefix));
    if(candidates.length!==1)refuseRowFile();
    const match=/^TOTAL_(0|[1-9][0-9]*)_MUTABLE_(0|[1-9][0-9]*)_UNKNOWN_(0|[1-9][0-9]*)_PASS$/
      .exec(candidates[0].slice((ROW_FILE_PREFIX+resource.marker+'_').length));
    if(!match)refuseRowFile();
    const [total,mutable,unknown]=match.slice(1).map(Number);
    if(total>100||mutable>total||unknown>total)refuseRowFile();
    expected.add(candidates[0]);
    return Object.freeze({
      kind:resource.kind,id:resource.id,total,mutable,unknown,
    });
  });
  if(expected.size!==seen.size||[...seen].some(line=>!expected.has(line)))
    refuseRowFile();
  return Object.freeze({
    status:'OWNER_SHARED_ROW_FILE_MARKERS_ONLY_NOT_HOST_ATTESTED',
    projectId:'6b00671500279e901846',databaseId:'life_tracker',
    scannedResources:Object.freeze(observations),
    aggregateItems:observations.reduce((sum,x)=>sum+x.total,0),
    allSevenInventoriesEmpty:observations.every(x=>x.total===0),
    anyMutableAcl:observations.some(x=>x.mutable>0),
    anyUnknownAcl:observations.some(x=>x.unknown>0),
    nonSerializableSnapshot:true,
    oldPwaReplayAssessed:false,
    privilegedFunctionMcpDrAssessed:false,
    writerFloorVerified:false,
    activationAuthorized:false,
  });
}


/**
 * Classification of a user-pasted, ONE-SHOT synthetic user-JWT direct CREATE
 * denial transcript. These are unsigned, forgeable strings, NOT a root
 * attestation, independent Appwrite readback, installed-PWA replay, or an
 * encrypted-owner authorization/activation token.
 *
 * Hardcoded marker vocabulary prevents success, unrecognized resources, error
 * bodies, credentials or row/file identifiers from being interpreted as proof.
 */
const SYNTHETIC_DENIAL_PREFIX='MOSAIC_E2EE_SYNTHETIC_LEGACY_DENIAL_';
const SYNTHETIC_DENIAL_FIXED=Object.freeze([
  'OWNER_EXACT_PRIVATE_MAIN_CI_SOURCE_SYNTHETIC_ONLY_PASS',
  'OWNER_ROOT_AND_INSTALLED_PIN_PASS',
  'ORIGINAL_SIGNED_V1_M2_AND_BACKUP_PASS',
  'INSTALLED_2_6_2_API_COUNT_1_PASS',
  'PUBLIC_API_VERSION_2_6_2_PASS',
  'SEVEN_GRANTS_CLOSED_AND_EMPTY_PASS',
  'EXISTING_MFA_SYNTHETIC_ADMIN_JWT_PASS',
  'SEVEN_JWT_CLIENT_CREATE_DENIALS_ZERO_RESIDUE_PASS',
  'NOT_AN_INSTALLED_PWA_OR_INTERACTIVE_MFA_TEST',
  'FUNCTION_MCP_DR_AND_PER_OWNER_EPOCH_NOT_TESTED',
  'NO_E2EE_WRITER_FLOOR_OR_ACTIVATION',
  'OWNER_SYNTHETIC_DENIAL_COMPLETE',
]);
const SYNTHETIC_DENIAL_RESOURCES=Object.freeze([
  ...E2EE_LEGACY_FLOOR_PRIVATE_TABLES.map(tableId=>
    'TABLE_'+tableId.toUpperCase()),
  'BUCKET_TASK_IMAGES',
]);
const SYNTHETIC_DENIAL_MARKERS=Object.freeze([
  ...SYNTHETIC_DENIAL_FIXED.map(s=>SYNTHETIC_DENIAL_PREFIX+s),
  ...SYNTHETIC_DENIAL_RESOURCES.map(s=>SYNTHETIC_DENIAL_PREFIX+
    s+'_CLIENT_CREATE_DENIED_ABSENT_PASS'),
]);
const SYNTHETIC_DENIAL_SET=new Set(SYNTHETIC_DENIAL_MARKERS);
const SYNTHETIC_DENIAL_ERROR='Scratch synthetic JWT markers incomplete or untrusted';

/** Never use this output as runtime security or release readiness evidence. */
export function classifyOwnerSharedScratchSyntheticLegacyDenial(lines){
  if(!Array.isArray(lines)||
     lines.length!==SYNTHETIC_DENIAL_MARKERS.length||
     lines.some(s=>typeof s!=='string'||s.length>170||
       !/^MOSAIC_E2EE_SYNTHETIC_LEGACY_DENIAL_[A-Z0-9_]+$/.test(s))||
     new Set(lines).size!==lines.length||
     lines.some(s=>!SYNTHETIC_DENIAL_SET.has(s)))
    throw Error(SYNTHETIC_DENIAL_ERROR);
  return Object.freeze({
    status:'OWNER_SHARED_SYNTHETIC_JWT_MARKERS_NOT_HOST_ATTESTED',
    projectId:'6b00671500279e901846',
    expectedResourceCount:7,
    scopedResources:Object.freeze([...E2EE_LEGACY_FLOOR_PRIVATE_TABLES,
      'task_images']),
    directCreateDenialsReported:7,
    zeroResidueReported:true,
    tokenKind:'ADMIN_ISSUED_SHORT_LIVED_USER_JWT',
    independentHostAttestationVerified:false,
    interactiveMfaLoginVerified:false,
    installedOldPwaReplayVerified:false,
    historicalUpdateDeleteVerified:false,
    privilegedFunctionMcpDrVerified:false,
    ownerEpochWriterFloorVerified:false,
    normalUnencryptedAccountCompatibilityVerified:false,
    writerFloorVerified:false,
    activationAuthorized:false,
  });
}
