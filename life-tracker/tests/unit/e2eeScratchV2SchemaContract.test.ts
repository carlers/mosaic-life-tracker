import {describe,expect,it} from 'vitest';
import {reviewedScratchV2SchemaContract} from
  '../../scripts/e2ee-scratch-v2-schema-contract.mjs';

const SCRATCH='6b00671500279e901846';
const otherProjects=['6ae94a2100014d01f5ed','6ae9599c002ab812f9c3',
  '6ae1bf2e00034572451b','',undefined,'appwrite-scratch'];

describe('source-pinned four-table Scratch v2 additive schema package (UNAPPLIED)',()=>{
  it('emits precisely four closed-permission tables, 33 columns and two indexes',()=>{
    const p=reviewedScratchV2SchemaContract({projectId:SCRATCH});
    expect(p).toMatchObject({
      status:'EXACT_ADDITIVE_SCHEMA_PLAN_ONLY_NO_WRITES',
      projectId:SCRATCH,databaseId:'life_tracker',
      expectedTableCount:4,expectedColumnCount:33,expectedIndexCount:2,
      writesExecuted:0,functionActivated:false,
    });
    expect(p.schemaDigestSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(p.tables.map((t:{id:string})=>t.id)).toEqual([
      'private_owner_ciphertexts_v2','owner_root_epoch_claims_v2',
      'owner_root_signing_devices_v2','owner_root_device_proof_uses_v2',
    ]);
    expect(p.tables.map((t:{enabled:boolean})=>t.enabled))
      .toEqual([true,false,false,false]);
    expect(p.tables.every((t:{rowSecurity:boolean;permissions:string[]})=>
      t.rowSecurity===true&&t.permissions.length===0)).toBe(true);
    expect(p.steps).toHaveLength(39);
    expect(p.steps.filter((s:{operation:string})=>
      s.operation==='create_table')).toHaveLength(4);
    expect(p.steps.filter((s:{operation:string})=>
      s.operation.startsWith('create_')&&
      s.operation.endsWith('_column'))).toHaveLength(33);
    expect(p.steps.filter((s:{operation:string})=>
      s.operation==='create_index')).toHaveLength(2);
    expect(p.steps[0]).toEqual({
      operation:'create_table',
      arguments:{
        database_id:'life_tracker',
        tableId:'private_owner_ciphertexts_v2',
        name:'Private Owner Ciphertexts V2 (Isolated Scratch Only)',
        enabled:true,rowSecurity:true,
      },
      postcondition:'TABLE_EXISTS_MATCHES_EXACT_ACL_AND_ENABLED',
    });
    for(const step of p.steps){
      expect(step).not.toHaveProperty('url');
      expect(step).not.toHaveProperty('project');
      expect(step).not.toHaveProperty('permissions');
      expect(step).not.toHaveProperty('keyValue');
      expect(step.arguments).not.toHaveProperty('permissions');
      expect(step.arguments).not.toHaveProperty('projectId');
      expect(step.arguments.database_id).toBe('life_tracker');
      expect(step.operation).toMatch(
        /^create_(table|varchar_column|integer_column|longtext_column|boolean_column|index)$/
      );
    }
    expect(p.steps[1]).toMatchObject({
      operation:'create_varchar_column',
      arguments:{table_id:'private_owner_ciphertexts_v2',
        key:'user_id',size:255,required:true},
    });
    const revoked=p.steps.find((s:{arguments:{key?:string}})=>
      s.arguments.key==='revoked_at');
    expect(revoked).toMatchObject({
      operation:'create_varchar_column',
      arguments:{table_id:'owner_root_signing_devices_v2',
        key:'revoked_at',size:32,required:false},
    });
    expect(p.steps.at(-1)).toMatchObject({
      operation:'create_varchar_column',
      arguments:{table_id:'owner_root_device_proof_uses_v2',
        key:'signed_message_sha256',size:64,required:true},
    });
  });

  it('has immutable, repeatable source-derived requests (no runtime network)',()=>{
    const a=reviewedScratchV2SchemaContract({projectId:SCRATCH});
    const b=reviewedScratchV2SchemaContract({
      projectId:SCRATCH,databaseId:'life_tracker',
    });
    expect(b.schemaDigestSha256).toEqual(a.schemaDigestSha256);
    expect(b.steps).toEqual(a.steps);
    expect(Object.isFrozen(a)).toBe(true);
    expect(Object.isFrozen(a.tables)).toBe(true);
    expect(Object.isFrozen(a.tables[0].columns[0])).toBe(true);
    expect(Object.isFrozen(a.steps)).toBe(true);
    expect(Object.isFrozen(a.steps[0])).toBe(true);
    expect(Object.isFrozen(a.steps[0].arguments)).toBe(true);
    const original=a.steps[0].arguments.tableId;
    expect(()=>Object.assign(a.steps[0].arguments,
      {tableId:'tasks'})).toThrow();
    expect(a.steps[0].arguments.tableId).toBe(original);
  });

  it('fails before proposing any operation for non-Scratch projects or other DBs',()=>{
    for(const projectId of otherProjects){
      expect(()=>reviewedScratchV2SchemaContract({projectId}))
        .toThrow('contract blocked');
    }
    for(const databaseId of ['other','','missing',null]){
      expect(()=>reviewedScratchV2SchemaContract({
        projectId:SCRATCH,databaseId,
      })).toThrow('contract blocked');
    }
    expect(()=>reviewedScratchV2SchemaContract()).toThrow('contract blocked');
  });
});
