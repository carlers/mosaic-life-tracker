import {describe,expect,it} from 'vitest';
import {classifyOwnerSharedScratchAclAudit,
  classifyOwnerSharedScratchRowFileAclAudit,
  classifyOwnerSharedScratchSyntheticLegacyDenial} from
  '../../scripts/e2ee-scratch-legacy-acl-audit-receipt.mjs';
const P='MOSAIC_E2EE_ACL_AUDIT_';
const tableNames=[
  'TASKS','CATEGORIES','DIARY','BUCKET_LIST_ITEMS','BUCKET_TASK_LINKS','SETTINGS',
];
const base=[
  'OWNER_EXACT_PRIVATE_MAIN_CI_SOURCE_READ_ONLY_PASS',
  'OWNER_ROOT_AND_INSTALLED_PIN_PASS',
  'ORIGINAL_SIGNED_V1_M2_AND_BACKUP_PASS',
  'INSTALLED_2_6_2_IMAGE_FINGERPRINT_AND_API_COUNT_1_PASS',
  'PUBLIC_API_VERSION_2_6_2_PASS',
  ...tableNames.map(n=>'TABLE_'+n+'_BROWSER_CREATE_USERS_ABSENT_PASS'),
  'SIX_OWNER_TABLE_ACLS_READ_ONLY_PASS',
  'BUCKET_TASK_IMAGES_BROWSER_CREATE_USERS_ABSENT_PASS',
  'ROW_ACL_FILE_ACL_AND_OLD_PWA_REPLAY_NOT_ASSESSED',
  'PRIVILEGED_FUNCTION_MCP_AND_DR_WRITERS_NOT_ASSESSED',
  'EXACT_SCRATCH_TABLE_BUCKET_ACL_METADATA_READ_ONLY_COMPLETE',
  'BROWSER_CREATE_GRANTS_ABSENT_BUT_ROW_FILE_FLOOR_UNPROVEN',
  'OWNER_READ_ONLY_COMPLETE',
].map(x=>P+x);
function classified(lines:string[]){return classifyOwnerSharedScratchAclAudit(lines);}
describe('isolated Scratch owner-shared ACL transcript (SOURCE-ONLY parser)',()=>{
  it('records the seven owner-reported ABSENT grants and Git-versus-host difference without claiming a floor',()=>{
    const report=classified(base);
    expect(report).toMatchObject({
      status:'OWNER_SHARED_MARKERS_METADATA_ONLY_NOT_HOST_VERIFIED',
      projectId:'6b00671500279e901846',databaseId:'life_tracker',
      broadBrowserCreateGrantCount:0,
      gitSourceAndReportedHostDiffer:true,
      writerFloorVerified:false,activationAuthorized:false,
    });
    expect(report.tableCreateUsers).toHaveLength(6);
    expect(report.tableCreateUsers.every((x:{browserCreateUsersPresent:boolean})=>
      x.browserCreateUsersPresent===false)).toBe(true);
    expect(report.bucketCreateUsers.browserCreateUsersPresent).toBe(false);
    expect(report.limitations).toContain(
      'ROW_ACL_FILE_ACL_AND_OLD_PWA_REPLAY_NOT_ASSESSED');
    expect(report.limitations).toContain(
      'PRIVILEGED_FUNCTION_MCP_AND_DR_WRITERS_NOT_ASSESSED');
  });
  it('classifies a PRESENT browser grant without concealing incomplete writer closure',()=>{
    const x=[...base];
    x[x.findIndex(v=>v.includes('TABLE_TASKS_BROWSER_CREATE_USERS_ABSENT'))]=
      P+'TABLE_TASKS_BROWSER_CREATE_USERS_PRESENT_PASS';
    x[x.findIndex(v=>v.includes('BROWSER_CREATE_GRANTS_ABSENT_BUT'))]=
      P+'SOURCE_WRITER_FLOOR_BLOCKED_BY_LIVE_CREATE_GRANTS';
    const report=classified(x);
    expect(report).toMatchObject({
      broadBrowserCreateGrantCount:1,writerFloorVerified:false,
      activationAuthorized:false,
    });
    expect(report.gitSourceAndReportedHostDiffer).toBe(true);
  });
  it('rejects partial, duplicated, contradictory, foreign and malformed marker sets',()=>{
    const variants=[
      base.slice(1),[...base,base[0]],base.map(v=>v.replace('ORIGINAL_SIGNED_V1_M2_AND_BACKUP','PRODUCTION_ROOT')),
      base.map(v=>v.replace('OWNER_ROOT_AND_INSTALLED_PIN','FOREIGN_ROOT_PIN')),
      [...base,P+'TABLE_TASKS_BROWSER_CREATE_USERS_PRESENT_PASS'],
      [...base,P+'OWNER_BLOCKED_ROOT_PIN'],
      base.map(v=>v.replace('OWNER_READ_ONLY_COMPLETE','OWNER_READY_FOR_RELEASE')),
      base.map(v=>v.replace('PUBLIC_API_VERSION_2_6_2','PUBLIC_API_VERSION_2_5_0')),
      base.map(v=>v.replace('ROW_ACL_FILE_ACL_AND_OLD_PWA_REPLAY_NOT_ASSESSED',
        'ROW_ACL_FILE_ACL_AND_OLD_PWA_REPLAY_VERIFIED')),
      base.map(v=>v.replace('BROWSER_CREATE_GRANTS_ABSENT_BUT_ROW_FILE_FLOOR_UNPROVEN',
        'SOURCE_WRITER_FLOOR_BLOCKED_BY_LIVE_CREATE_GRANTS')),
      [...base,'MOSAIC_E2EE_ACL_AUDIT_SECRET=example'],
    ];
    for(const lines of variants)expect(()=>classified(lines)).toThrow('incomplete or untrusted');
    for(const input of [null,'PASS',{},[],undefined])
      expect(()=>classifyOwnerSharedScratchAclAudit(input)).toThrow();
  });
});


const ROW_FILE_P='MOSAIC_E2EE_ROW_FILE_ACL_AUDIT_';
const rowFileNames=[
  'TABLE_TASKS','TABLE_CATEGORIES','TABLE_DIARY',
  'TABLE_BUCKET_LIST_ITEMS','TABLE_BUCKET_TASK_LINKS',
  'TABLE_SETTINGS','BUCKET_TASK_IMAGES',
];
const rowFileFixed=[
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
].map(code=>ROW_FILE_P+code);
const emptyRowFile=[
  ...rowFileFixed,
  ...rowFileNames.map(name=>
    ROW_FILE_P+name+'_TOTAL_0_MUTABLE_0_UNKNOWN_0_PASS'),
];

describe('owner-shared Scratch row/file permissions markers (NO activation authority)',()=>{
  it('classifies exactly seven EMPTY read-only inventories without inferring a writer floor',()=>{
    const result=classifyOwnerSharedScratchRowFileAclAudit(emptyRowFile);
    expect(result).toMatchObject({
      status:'OWNER_SHARED_ROW_FILE_MARKERS_ONLY_NOT_HOST_ATTESTED',
      projectId:'6b00671500279e901846',databaseId:'life_tracker',
      aggregateItems:0,allSevenInventoriesEmpty:true,
      anyMutableAcl:false,anyUnknownAcl:false,
      nonSerializableSnapshot:true,
      oldPwaReplayAssessed:false,privilegedFunctionMcpDrAssessed:false,
      writerFloorVerified:false,activationAuthorized:false,
    });
    expect(result.scannedResources).toHaveLength(7);
    expect(result.scannedResources.map((x:{id:string})=>x.id))
      .toEqual([...tableNames.map(x=>x.toLowerCase()),'task_images']);
    expect(Object.isFrozen(result.scannedResources)).toBe(true);
    expect(Object.isFrozen(result.scannedResources[0])).toBe(true);
  });
  it('counts nonempty, mutable and unknown metadata but still blocks readiness',()=>{
    const candidate=emptyRowFile.map(line=>
      line===ROW_FILE_P+'TABLE_TASKS_TOTAL_0_MUTABLE_0_UNKNOWN_0_PASS'?
        ROW_FILE_P+'TABLE_TASKS_TOTAL_3_MUTABLE_1_UNKNOWN_2_PASS':
      line===ROW_FILE_P+'BUCKET_TASK_IMAGES_TOTAL_0_MUTABLE_0_UNKNOWN_0_PASS'?
        ROW_FILE_P+'BUCKET_TASK_IMAGES_TOTAL_100_MUTABLE_100_UNKNOWN_0_PASS':
        line);
    const r=classifyOwnerSharedScratchRowFileAclAudit(candidate);
    expect(r).toMatchObject({
      aggregateItems:103,allSevenInventoriesEmpty:false,
      anyMutableAcl:true,anyUnknownAcl:true,
      writerFloorVerified:false,activationAuthorized:false,
    });
  });
  it('rejects incomplete, contradictory, forged and over-budget markers',()=>{
    const t=ROW_FILE_P+'TABLE_TASKS_TOTAL_0_MUTABLE_0_UNKNOWN_0_PASS';
    const replace=(value:string)=>emptyRowFile.map(x=>x===t?value:x);
    const invalid=[
      emptyRowFile.slice(1),
      [...emptyRowFile,emptyRowFile[0]],
      [...emptyRowFile,ROW_FILE_P+'BLOCKED_READONLY_ROW_FILE_PAGES_READ_HTTP'],
      replace(ROW_FILE_P+'TABLE_TASKS_TOTAL_101_MUTABLE_0_UNKNOWN_0_PASS'),
      replace(ROW_FILE_P+'TABLE_TASKS_TOTAL_3_MUTABLE_4_UNKNOWN_0_PASS'),
      replace(ROW_FILE_P+'TABLE_TASKS_TOTAL_3_MUTABLE_0_UNKNOWN_4_PASS'),
      replace(ROW_FILE_P+'TABLE_TASKS_TOTAL_03_MUTABLE_0_UNKNOWN_0_PASS'),
      replace(ROW_FILE_P+'TABLE_TASKS_TOTAL_-1_MUTABLE_0_UNKNOWN_0_PASS'),
      replace(ROW_FILE_P+'TABLE_TASKS_TOTAL_1_MUTABLE_0_UNKNOWN_0_READY'),
      replace(ROW_FILE_P+'TABLE_TASKS_TOTAL_0_MUTABLE_0_UNKNOWN_0_PASS_SECRET'),
      emptyRowFile.map(x=>x.replace('PRIVILEGED_FUNCTION_MCP_DR_WRITERS_NOT_ASSESSED',
        'PRIVILEGED_FUNCTION_MCP_DR_WRITERS_VERIFIED')),
      emptyRowFile.map(x=>x.replace('ROW_FILE_CENSUS_NOT_SERIALIZABLE',
        'ROW_FILE_CENSUS_SERIALIZABLE')),
      emptyRowFile.map(x=>x.replace('NO_E2EE_WRITER_FLOOR_OR_ACTIVATION',
        'E2EE_WRITER_FLOOR_AND_ACTIVATION_READY')),
      emptyRowFile.map(x=>x.replace('INSTALLED_2_6_2','INSTALLED_2_5_0')),
      emptyRowFile.map(x=>x.replace('OWNER_READ_ONLY_COMPLETE',
        'OWNER_WRITE_ACTIVATED')),
      [...emptyRowFile,'MOSAIC_E2EE_ROW_FILE_ACL_AUDIT_SECRET=key'],
    ];
    for(const lines of invalid)
      expect(()=>classifyOwnerSharedScratchRowFileAclAudit(lines))
        .toThrow('incomplete or untrusted');
    for(const input of [null,{},'success',undefined,[]])
      expect(()=>classifyOwnerSharedScratchRowFileAclAudit(input))
        .toThrow('incomplete or untrusted');
    const reordered=[...emptyRowFile].reverse();
    expect(classifyOwnerSharedScratchRowFileAclAudit(reordered))
      .toMatchObject({allSevenInventoriesEmpty:true,activationAuthorized:false});
  });
});


const SYNTHETIC_P='MOSAIC_E2EE_SYNTHETIC_LEGACY_DENIAL_';
const syntheticFixed=[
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
].map(s=>SYNTHETIC_P+s);
const syntheticResources=[...tableNames.map(s=>'TABLE_'+s),
  'BUCKET_TASK_IMAGES'];
const syntheticMarkers=[
  ...syntheticFixed,
  ...syntheticResources.map(s=>SYNTHETIC_P+s+
    '_CLIENT_CREATE_DENIED_ABSENT_PASS'),
];

describe('owner-shared synthetic JWT direct-CREATE denial markers (not proof)',()=>{
  it('accepts the exact seven-denial zero-residue report without overclaiming a writer floor',()=>{
    const result=classifyOwnerSharedScratchSyntheticLegacyDenial(syntheticMarkers);
    expect(result).toMatchObject({
      status:'OWNER_SHARED_SYNTHETIC_JWT_MARKERS_NOT_HOST_ATTESTED',
      projectId:'6b00671500279e901846',
      expectedResourceCount:7,
      directCreateDenialsReported:7,zeroResidueReported:true,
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
    expect(result.scopedResources).toEqual([
      'tasks','categories','diary','bucket_list_items',
      'bucket_task_links','settings','task_images',
    ]);
    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.scopedResources)).toBe(true);
    expect(classifyOwnerSharedScratchSyntheticLegacyDenial([
      ...syntheticMarkers].reverse())).toEqual(result);
  });

  it('fails closed on any missing, forged, blocked or elevated claim',()=>{
    const first=syntheticMarkers[0];
    const replaced=(a:string,b:string)=>syntheticMarkers.map(s=>
      s===SYNTHETIC_P+a?SYNTHETIC_P+b:s);
    const wrong=[
      syntheticMarkers.slice(0,-1),
      [...syntheticMarkers,first],
      [...syntheticMarkers,SYNTHETIC_P+'OWNER_BLOCKED_ROOT_BLOCKED'],
      replaced('INSTALLED_2_6_2_API_COUNT_1_PASS',
        'INSTALLED_2_6_2_API_COUNT_2_PASS'),
      replaced('TABLE_TASKS_CLIENT_CREATE_DENIED_ABSENT_PASS',
        'TABLE_TASKS_CLIENT_CREATE_SUCCEEDED_PASS'),
      replaced('BUCKET_TASK_IMAGES_CLIENT_CREATE_DENIED_ABSENT_PASS',
        'BUCKET_PROFILE_IMAGES_CLIENT_CREATE_DENIED_ABSENT_PASS'),
      replaced('SEVEN_JWT_CLIENT_CREATE_DENIALS_ZERO_RESIDUE_PASS',
        'SEVEN_JWT_CLIENT_CREATE_DENIALS_ONE_RESIDUE_PASS'),
      replaced('NOT_AN_INSTALLED_PWA_OR_INTERACTIVE_MFA_TEST',
        'INSTALLED_PWA_AND_INTERACTIVE_MFA_VERIFIED'),
      replaced('FUNCTION_MCP_DR_AND_PER_OWNER_EPOCH_NOT_TESTED',
        'FUNCTION_MCP_DR_AND_PER_OWNER_EPOCH_VERIFIED'),
      replaced('NO_E2EE_WRITER_FLOOR_OR_ACTIVATION',
        'E2EE_WRITER_FLOOR_AND_ACTIVATION_READY'),
      [...syntheticMarkers,'MOSAIC_E2EE_SYNTHETIC_LEGACY_DENIAL_KEY=SECRET'],
      syntheticMarkers.map(s=>s.replace('OWNER_ROOT_AND_INSTALLED_PIN',
        'OWNER_FOREIGN_PRODUCTION_PIN')),
    ];
    for(const report of wrong)
      expect(()=>classifyOwnerSharedScratchSyntheticLegacyDenial(report))
        .toThrow('incomplete or untrusted');
    for(const bad of [null,{},undefined,'pass',[]])
      expect(()=>classifyOwnerSharedScratchSyntheticLegacyDenial(bad))
        .toThrow('incomplete or untrusted');
  });
});
