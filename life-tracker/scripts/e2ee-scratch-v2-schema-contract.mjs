/**
 * Isolated Oracle E2EE Scratch additive v2 schema execution contract.
 *
 * A deterministic, credentials-free list of exact typed Appwrite management
 * calls for offline review. This module NEVER sends HTTP or applies migrations.
 * A separately authorized, source/CI-pinned backend operator must read and
 * verify remote schema/permissions and async column/index readiness between
 * every write. Never register these tables in normal Preview/Production sync.
 */
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
const require=createRequire(import.meta.url);
const {OWNER_PRIVATE_V2_SCRATCH_TABLE:v2}=require(
  '../appwrite-functions/message-action/e2ee-owner-v2-schema.js');
const {SCRATCH_OWNER_ROOT_EPOCH_CLAIMS:claim}=require(
  '../appwrite-functions/message-action/e2ee-root-epoch-claim-schema.js');
const {SCHEMA_ONLY_ROOT_DEVICE_TABLES:devices}=require(
  '../appwrite-functions/message-action/e2ee-root-device-proof-schema.js');

const PROJECT='6b00671500279e901846',DATABASE='life_tracker';
const EXACT_IDS=Object.freeze([
  'private_owner_ciphertexts_v2','owner_root_epoch_claims_v2',
  'owner_root_signing_devices_v2','owner_root_device_proof_uses_v2',
]);
const TABLES=Object.freeze([v2,claim,...devices]);
const ID=/^[a-z][a-z0-9_]{0,35}$/;
const COLUMN_TYPES=Object.freeze({
  varchar:'create_varchar_column',integer:'create_integer_column',
  longtext:'create_longtext_column',boolean:'create_boolean_column',
});
const DENY='Isolated Scratch v2 additive schema contract blocked';

function denied(){throw Error(DENY);}
const exactKeys=(object,keys)=>object&&typeof object==='object'&&
  !Array.isArray(object)&&Object.keys(object).sort().join('|')===
  [...keys].sort().join('|');
const normalized=()=>TABLES.map((table,i)=>{
  const isActive=i===0;
  if(table.projectId!==PROJECT||table.id!==EXACT_IDS[i]||
     typeof table.name!=='string'||table.name.length<1||
     table.name.length>120||
     table.rowSecurity!==true||table.enabled!==isActive||
     !Array.isArray(table.permissions)||table.permissions.length!==0||
     !Array.isArray(table.columns)||!Array.isArray(table.indexes)||
     table.columns.length<1||table.columns.length>15||
     table.indexes.length>1)denied();
  const seen=new Set();
  const columns=table.columns.map(c=>{
    const keys=c.type==='varchar'?
      ['key','type','size','required']:
      ['key','type','required'];
    if(!exactKeys(c,keys)||!ID.test(c.key)||seen.has(c.key)||
       !(c.type in COLUMN_TYPES)||
       (c.required!==true&&
        !(table.id==='owner_root_signing_devices_v2'&&
          c.key==='revoked_at'&&c.required===false))||
       (c.type==='varchar'&&
        (!Number.isInteger(c.size)||c.size<1||c.size>255)))
      denied();
    seen.add(c.key);
    return Object.freeze({...c});
  });
  const indexes=table.indexes.map(index=>{
    if(!exactKeys(index,['key','type','attributes'])||
       !ID.test(index.key)||index.type!=='key'||
       !Array.isArray(index.attributes)||
       index.attributes.length<1||index.attributes.length>4||
       index.attributes.some(a=>!seen.has(a))||
       new Set(index.attributes).size!==index.attributes.length)
      denied();
    return Object.freeze({
      key:index.key,type:index.type,
      attributes:Object.freeze([...index.attributes]),
    });
  });
  return Object.freeze({
    id:table.id,name:table.name,enabled:table.enabled,
    rowSecurity:true,permissions:Object.freeze([]),
    columns:Object.freeze(columns),indexes:Object.freeze(indexes),
  });
});
/**
 * No network access and no implicit apply. Returns exact request fields
 * accepted by the root-owned typed Appwrite management interface.
 * Permissions=[] must be independently read back after create_table because
 * the typed manager deliberately does not accept a caller ACL parameter.
 */
export function reviewedScratchV2SchemaContract({
  projectId,databaseId=DATABASE,
}={}){
  if(projectId!==PROJECT||databaseId!==DATABASE)denied();
  const tables=normalized();
  if(tables.length!==4||
     tables.map(t=>t.id).join('|')!==EXACT_IDS.join('|')||
     tables.map(t=>t.columns.length).join('|')!=='12|8|7|6'||
     tables.map(t=>t.indexes.length).join('|')!=='1|1|0|0')
    denied();
  const steps=[];
  for(const table of tables){
    steps.push(Object.freeze({
      operation:'create_table',
      arguments:Object.freeze({
        database_id:DATABASE,tableId:table.id,name:table.name,
        enabled:table.enabled,rowSecurity:true,
      }),
      postcondition:'TABLE_EXISTS_MATCHES_EXACT_ACL_AND_ENABLED',
    }));
    for(const c of table.columns){
      steps.push(Object.freeze({
        operation:COLUMN_TYPES[c.type],
        arguments:Object.freeze({
          database_id:DATABASE,table_id:table.id,
          key:c.key,required:c.required,
          ...(c.type==='varchar'?{size:c.size}:{}),
        }),
        postcondition:'COLUMN_AVAILABLE_EXACT_TYPE_AND_SIZE',
      }));
    }
    for(const i of table.indexes){
      steps.push(Object.freeze({
        operation:'create_index',
        arguments:Object.freeze({
          database_id:DATABASE,table_id:table.id,
          key:i.key,type:i.type,
          attributes:Object.freeze([...i.attributes]),
        }),
        postcondition:'INDEX_AVAILABLE_EXACT_COLUMNS',
      }));
    }
  }
  if(steps.length!==39)denied();
  const canonical=JSON.stringify({projectId:PROJECT,databaseId:DATABASE,tables});
  const digest=createHash('sha256').update(canonical).digest('hex');
  return Object.freeze({
    status:'EXACT_ADDITIVE_SCHEMA_PLAN_ONLY_NO_WRITES',
    projectId:PROJECT,databaseId:DATABASE,
    schemaDigestSha256:digest,
    expectedTableCount:4,
    expectedColumnCount:33,
    expectedIndexCount:2,
    writesExecuted:0,
    functionActivated:false,
    tables:Object.freeze(tables),
    steps:Object.freeze(steps),
  });
}
