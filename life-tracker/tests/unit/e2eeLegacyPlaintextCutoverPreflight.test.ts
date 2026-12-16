import {describe,expect,it} from 'vitest';
import {
  evaluateScratchLegacyWriterFloor,inspectExistingSourceLegacyGrants,
  E2EE_LEGACY_FLOOR_PRIVATE_TABLES,E2EE_LEGACY_FLOOR_PATHS,
} from '../../scripts/e2ee-legacy-plaintext-cutover-preflight.mjs';

const PROJECT='6b00671500279e901846';
function frozenEvidence(){
  const tables=E2EE_LEGACY_FLOOR_PRIVATE_TABLES.map(tableId=>({
    tableId,enabled:true,rowSecurity:true,permissions:[],
    totalOwnerRows:3,scannedOwnerRows:3,
    remainingLegacyMutableOwnerRows:0,remainingUnknownOwnerRows:0,
  }));
  return {
    schema:'e2ee-old-writer-floor-v1',
    projectId:PROJECT,databaseId:'life_tracker',bucketId:'task_images',
    tableGrants:tables,
    bucketGrants:{
      bucketId:'task_images',enabled:true,fileSecurity:true,permissions:[],
      totalFiles:2,scannedFiles:2,
      remainingLegacyMutableFiles:0,remainingUnknownFiles:0,
    },
    writerDenials:Object.fromEntries(E2EE_LEGACY_FLOOR_PATHS.map(k=>[k,true])),
    ownerMigration:{
      ownerId:'synthetic_only_migrated_owner',generation:5,
      ciphertextReadbackVerified:true,backupRescueVerified:true,
      unsentLegacyEditsPreserved:true,floorActivatedAtomically:true,
      recoveryKeyVerified:true,legacyClientDeniedAfterCutover:true,
    },
    attestationSource:{
      gitSha:'a'.repeat(40),installedOperatorSha:'b'.repeat(40),
      projectId:PROJECT,syntheticOnly:true,
    },
  };
}
function clone(x:ReturnType<typeof frozenEvidence>){
  return structuredClone(x);
}
describe('E2EE old-client server-authoritative write-floor PREVIEW, source only',()=>{
  it('exposes current source grants: all six private tables and shared image bucket permit old browser writes',()=>{
    const existing=inspectExistingSourceLegacyGrants();
    expect(existing).toMatchObject({
      projectId:PROJECT,databaseId:'life_tracker',
      activationReady:false,evidence:'GIT_SCHEMA_ONLY',
    });
    expect(existing.tables).toHaveLength(6);
    expect(existing.tables.map((x:{tableId:string})=>x.tableId))
      .toEqual([...E2EE_LEGACY_FLOOR_PRIVATE_TABLES]);
    for(const x of existing.tables){
      expect(x.permissions).toContain('create("users")');
      expect(x.browserCreatePermittedInSource).toBe(true);
      expect(x.historicalRowAclReadback).toBe('NOT_INSPECTED');
    }
    expect(existing.bucket).toMatchObject({
      bucketId:'task_images',browserCreatePermittedInSource:true,
      historicalFileAclReadback:'NOT_INSPECTED',
    });
    expect(existing.bucket.permissions).toContain('create("users")');
    expect(E2EE_LEGACY_FLOOR_PATHS).toContain('privileged_mcp_create_task');
    expect(E2EE_LEGACY_FLOOR_PATHS).toContain('dr_restore_plaintext');
    expect(E2EE_LEGACY_FLOOR_PATHS).toContain('offline_old_pwa_replay');
  });
  it('may classify a COMPLETE SYNTHETIC model but never grants release authorization',()=>{
    const result=evaluateScratchLegacyWriterFloor(frozenEvidence());
    expect(result).toMatchObject({
      status:'SOURCE_MODEL_PASS_NOT_HOSTED_OR_AUTHORIZED',
      projectId:PROJECT,ownerId:'synthetic_only_migrated_owner',
      checkedTables:6,bucketId:'task_images',
      checkedPaths:E2EE_LEGACY_FLOOR_PATHS.length,
    });
    expect(JSON.stringify(result)).not.toContain('activationReady');
  });
  it('refuses missing, extra or wrongly scoped private tables and foreign projects',()=>{
    for(const projectId of [
      '6ae94a2100014d01f5ed','6ae9599c002ab812f9c3',
    ]){
      const x=clone(frozenEvidence());x.projectId=projectId;
      expect(()=>evaluateScratchLegacyWriterFloor(x)).toThrow();
    }
    for(const wrong of [
      (x:ReturnType<typeof frozenEvidence>)=>{x.databaseId='foreign';},
      (x:ReturnType<typeof frozenEvidence>)=>{x.bucketId='foreign';},
      (x:ReturnType<typeof frozenEvidence>)=>{x.tableGrants.pop();},
      (x:ReturnType<typeof frozenEvidence>)=>{
        x.tableGrants.push(structuredClone(x.tableGrants[0]));
      },
      (x:ReturnType<typeof frozenEvidence>)=>{
        x.tableGrants[0].tableId='messages';
      },
      (x:ReturnType<typeof frozenEvidence>)=>{
        x.attestationSource.projectId='6ae94a2100014d01f5ed';
      },
      (x:ReturnType<typeof frozenEvidence>)=>{
        x.attestationSource.gitSha='not a trusted sha';
      },
      (x:ReturnType<typeof frozenEvidence>)=>{
        x.attestationSource.syntheticOnly=false;
      },
    ]){
      const x=clone(frozenEvidence());wrong(x);
      expect(()=>evaluateScratchLegacyWriterFloor(x)).toThrow();
    }
  });
  it('refuses ANY legacy browser table CREATE grant and per-row UPDATE/DELETE residue',()=>{
    for(const value of [
      ['create("users")'],['write("users")'],
      ['update("user:synthetic_only_migrated_owner")'],['read("users")'],
    ]){
      const x=clone(frozenEvidence());
      x.tableGrants[0].permissions=value;
      expect(()=>evaluateScratchLegacyWriterFloor(x)).toThrow();
    }
    for(const patch of [
      {scannedOwnerRows:2},{remainingLegacyMutableOwnerRows:1},
      {remainingUnknownOwnerRows:1},{totalOwnerRows:-1},
      {rowSecurity:false},{enabled:false},
    ]){
      const x=clone(frozenEvidence());
      Object.assign(x.tableGrants[4],patch);
      expect(()=>evaluateScratchLegacyWriterFloor(x)).toThrow();
    }
  });
  it('refuses classic browser bucket create and residual per-file update grants',()=>{
    for(const permissions of [
      ['create("users")'],['update("users")'],
      ['read("users")'],['write("any")'],
    ]){
      const x=clone(frozenEvidence());
      x.bucketGrants.permissions=permissions;
      expect(()=>evaluateScratchLegacyWriterFloor(x)).toThrow();
    }
    for(const patch of [
      {scannedFiles:1},{remainingLegacyMutableFiles:1},
      {remainingUnknownFiles:1},{totalFiles:-1},
      {fileSecurity:false},{enabled:false},
    ]){
      const x=clone(frozenEvidence());Object.assign(x.bucketGrants,patch);
      expect(()=>evaluateScratchLegacyWriterFloor(x)).toThrow();
    }
  });
  it('refuses any absent, false, spoofed or unknown privileged old-writer path',()=>{
    for(const path of E2EE_LEGACY_FLOOR_PATHS){
      for(const v of [false,'true',1,null]){
        const x=clone(frozenEvidence());
        Object.assign(x.writerDenials,{[path]:v});
        expect(()=>evaluateScratchLegacyWriterFloor(x)).toThrow();
      }
      const y=clone(frozenEvidence());
      delete (y.writerDenials as Record<string,unknown>)[path];
      expect(()=>evaluateScratchLegacyWriterFloor(y)).toThrow();
    }
    const x=clone(frozenEvidence());
    Object.assign(x.writerDenials,{unreviewed_backdoor:true});
    expect(()=>evaluateScratchLegacyWriterFloor(x)).toThrow();
  });
  it('refuses unsafe migration, lost offline edits, unverified backup, missing floor and recovery',()=>{
    for(const path of [
      'ciphertextReadbackVerified','backupRescueVerified',
      'unsentLegacyEditsPreserved','floorActivatedAtomically',
      'recoveryKeyVerified','legacyClientDeniedAfterCutover',
    ]){
      const x=clone(frozenEvidence());
      Object.assign(x.ownerMigration,{[path]:false});
      expect(()=>evaluateScratchLegacyWriterFloor(x)).toThrow();
    }
    for(const generation of [0,-1,1.2,NaN]){
      const x=clone(frozenEvidence());x.ownerMigration.generation=generation;
      expect(()=>evaluateScratchLegacyWriterFloor(x)).toThrow();
    }
  });
  it('rejects untrusted metadata and ambiguous evidence without reading private user rows',()=>{
    for(const input of [
      null,{},[],undefined,{trusted:true},'pass',
      {...frozenEvidence(),attestationSource:null},
      {...frozenEvidence(),tableGrants:'ok'},
      {...frozenEvidence(),ownerMigration:[]},
    ]){
      expect(()=>evaluateScratchLegacyWriterFloor(input)).toThrow();
    }
    const x=clone(frozenEvidence());
    Object.assign(x,{secrets:'NEVER_INGEST',rootBytes:'NEVER_INGEST'});
    expect(()=>evaluateScratchLegacyWriterFloor(x)).toThrow();
    const inventory=inspectExistingSourceLegacyGrants();
    expect(JSON.stringify(inventory)).not.toContain('synthetic_only_migrated_owner');
  });
});
