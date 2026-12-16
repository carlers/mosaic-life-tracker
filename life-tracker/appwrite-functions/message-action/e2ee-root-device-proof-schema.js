'use strict';
/**
 * SCHEMA-ONLY exact isolated Scratch proposal. NOT installed, migrated,
 * registered, or exported to the live Function. A device public key MUST be
 * enrolled by an authenticated trusted account-root authorization protocol,
 * never by a request claiming its own identity/verified status.
 *
 * Both tables are server-only ACL with zero grants. Revocation and key
 * enrollment must conflict atomically with root rotations; serializing a
 * read before commit alone is not sufficient. A one-use row must be
 * atomically CREATEd with the root claim and root UPDATE in ONE transaction.
 */
const PROJECT='6b00671500279e901846';
const HIDDEN=Object.freeze([]);
const deviceColumns=Object.freeze([
  {key:'owner_id',type:'varchar',size:255,required:true},
  {key:'device_id',type:'varchar',size:64,required:true},
  {key:'p256_x',type:'varchar',size:43,required:true},
  {key:'p256_y',type:'varchar',size:43,required:true},
  {key:'status',type:'varchar',size:16,required:true},
  {key:'enrolled_generation',type:'integer',required:true},
  {key:'revoked_at',type:'varchar',size:32,required:false},
].map(Object.freeze));
const useColumns=Object.freeze([
  {key:'owner_id',type:'varchar',size:255,required:true},
  {key:'device_id',type:'varchar',size:64,required:true},
  {key:'nonce',type:'varchar',size:34,required:true},
  {key:'claim_id',type:'varchar',size:35,required:true},
  {key:'operation_id',type:'varchar',size:34,required:true},
  {key:'signed_message_sha256',type:'varchar',size:64,required:true},
].map(Object.freeze));
const SCHEMA_ONLY_ROOT_DEVICE_TABLES=Object.freeze([
  Object.freeze({
    projectId:PROJECT,id:'owner_root_signing_devices_v2',
    name:'E2EE Root Signing Devices (Unregistered Scratch Only)',
    permissions:HIDDEN,rowSecurity:true,enabled:false,
    columns:deviceColumns,indexes:Object.freeze([]),
    purpose:'trusted-owner-device-signing-key-registry',
  }),
  Object.freeze({
    projectId:PROJECT,id:'owner_root_device_proof_uses_v2',
    name:'E2EE Root Device Proof Uses (Unregistered Scratch Only)',
    permissions:HIDDEN,rowSecurity:true,enabled:false,
    columns:useColumns,indexes:Object.freeze([]),
    purpose:'atomic-one-use-with-unique-epoch-claim-and-root-update',
  }),
]);
module.exports={SCHEMA_ONLY_ROOT_DEVICE_TABLES};
