import {describe,it,expect,vi} from 'vitest';
import {createRequire} from 'node:module';
import {createScratchRootSigningDevice,signScratchRootRotation} from
  '../../src/lib/e2ee/rootDeviceProofCandidate';

const require=createRequire(import.meta.url);
const {
  verifyScratchDeviceSignature,deviceSignatureBytes,proofUseId,PURPOSE,ALG,
}=require('../../appwrite-functions/message-action/e2ee-root-device-proof-candidate.js')
  as {
    verifyScratchDeviceSignature:(t:unknown,p:unknown,
      lookup:unknown)=>Promise<null|Record<string,unknown>>;
    deviceSignatureBytes:(t:unknown,p:unknown)=>Buffer;
    proofUseId:(t:unknown,p:unknown)=>string;
    PURPOSE:string;ALG:string;
  };
const PROJECT='6b00671500279e901846';
const OWNER='synthetic-owner-a';
const DEVICE='dv_synthetic-device';
const transcript=()=>({
  projectId:PROJECT,ownerId:OWNER,claimId:'ec_'+'a'.repeat(32),
  expectedGeneration:4,nextGeneration:5,
  expectedKeyId:'k_'+'b'.repeat(32),nextKeyId:'k_'+'c'.repeat(32),
  operationId:'o_'+'d'.repeat(32),
  beforeEnvelopeSha256:'e'.repeat(64),afterEnvelopeSha256:'f'.repeat(64),
});
function enrolled(device:{deviceId:string;publicKey:unknown}){
  return {projectId:PROJECT,ownerId:OWNER,deviceId:device.deviceId,
    status:'active',enrolledGeneration:2,revokedAt:null,
    publicKey:device.publicKey};
}
describe('UNWIRED real WebCrypto P-256 signing and server key-directory verification',()=>{
  it('cross-checks WebCrypto nonextractable P-256 ECDSA signed bytes against Node verifier',async()=>{
    const device=await createScratchRootSigningDevice(DEVICE);
    expect(device.privateKey.extractable).toBe(false);
    await expect(crypto.subtle.exportKey('jwk',device.privateKey)).rejects.toThrow();
    const t=transcript(),proof=await signScratchRootRotation(t,device);
    expect(proof).toMatchObject({
      v:1,alg:'ECDSA-P256-SHA256-P1363',deviceId:DEVICE,
    });
    expect(proof.nonce).toMatch(/^n_[a-f0-9]{32}$/);
    expect(proof.signature).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(PURPOSE).toBe('mosaic-e2ee/root-device-signature/v1');
    expect(ALG).toBe(proof.alg);
    expect(deviceSignatureBytes(t,proof).toString('utf8')).toContain(PURPOSE);
    const lookup=vi.fn(async({projectId,ownerId,deviceId})=>{
      expect({projectId,ownerId,deviceId}).toEqual({
        projectId:PROJECT,ownerId:OWNER,deviceId:DEVICE});
      return enrolled(device);
    });
    const receipt=await verifyScratchDeviceSignature(t,proof,lookup);
    expect(receipt).toMatchObject({
      status:'signature-verified-not-consumed',
      projectId:PROJECT,ownerId:OWNER,deviceId:DEVICE,
      claimId:t.claimId,operationId:t.operationId,
    });
    expect(receipt?.proofUseId).toBe(proofUseId(t,proof));
    expect(receipt?.proofUseId).toMatch(/^up_[a-f0-9]{32}$/);
    expect(receipt?.signedMessageSha256).toMatch(/^[a-f0-9]{64}$/);
    expect(lookup).toHaveBeenCalledOnce();
    expect(JSON.stringify(receipt)).not.toContain(proof.signature);
    expect(JSON.stringify(receipt)).not.toContain(device.publicKey.x);
    expect(JSON.stringify(proof)).not.toContain('privateKey');
    expect(JSON.stringify(proof)).not.toContain('recoveryKey');
  });
  it('cryptographically rejects changed owner, claim, epochs, key ids, op and encrypted-root hashes',async()=>{
    const device=await createScratchRootSigningDevice(DEVICE);
    const t=transcript(),proof=await signScratchRootRotation(t,device);
    const lookup=vi.fn(async()=>enrolled(device));
    const changes=[
      {ownerId:'foreign_owner'},
      {projectId:'6ae9599c002ab812f9c3'},
      {claimId:'ec_'+'1'.repeat(32)},
      {expectedGeneration:3,nextGeneration:4},
      {expectedKeyId:'k_'+'1'.repeat(32)},
      {nextKeyId:'k_'+'1'.repeat(32)},
      {operationId:'o_'+'1'.repeat(32)},
      {beforeEnvelopeSha256:'1'.repeat(64)},
      {afterEnvelopeSha256:'1'.repeat(64)},
    ];
    for(const change of changes){
      await expect(verifyScratchDeviceSignature(
        {...t,...change},proof,lookup)).resolves.toBeNull();
    }
    expect(lookup).not.toHaveBeenCalledWith({
      projectId:'6ae9599c002ab812f9c3',
      ownerId:OWNER,deviceId:DEVICE,
    });
  });
  it('rejects stale/forward-dated proof, modified device/nonce/signature or client key injection',async()=>{
    const device=await createScratchRootSigningDevice(DEVICE);
    const t=transcript(),now=Date.now();
    const p=await signScratchRootRotation(t,device);
    const lookup=async()=>enrolled(device);
    for(const change of [
      {nonce:'n_'+'1'.repeat(32)},
      {deviceId:'foreign-device'},
      {signature:'A'.repeat(86)},
      {signature:'garbage'},
      {issuedAt:now-130000,expiresAt:now+1000},
      {issuedAt:now+20000,expiresAt:now+30000},
      {expiresAt:now-1},
      {expiresAt:now+300000},
      {alg:'RSA-SHA256'},
      {publicKey:device.publicKey},
      {rootBytes:'DO_NOT_ACCEPT'},
    ])expect(await verifyScratchDeviceSignature(t,{...p,...change},lookup)).toBeNull();
    const wrong=await createScratchRootSigningDevice('other-device');
    expect(await verifyScratchDeviceSignature(t,p,async()=>enrolled(wrong)))
      .toBeNull();
  });
  it('rejects swapped, revoked, inactive, future-enrolled, foreign and malformed enrolled directory records',async()=>{
    const device=await createScratchRootSigningDevice(DEVICE);
    const t=transcript(),p=await signScratchRootRotation(t,device);
    const good=enrolled(device);
    for(const bad of [
      {status:'pending'}, {status:'revoked'},
      {revokedAt:Date.now()}, {enrolledGeneration:5},
      {ownerId:'foreign'}, {projectId:'6ae94a2100014d01f5ed'},
      {deviceId:'different'},
      {publicKey:{...device.publicKey,crv:'P-384'}},
      {publicKey:{...device.publicKey,x:'A'.repeat(43)}},
      {publicKey:{...device.publicKey,x:'invalid'}},
      {publicKey:{kty:'RSA',crv:'P-256',x:'x',y:'y'}},
      {$permissions:['read("any")']},
    ]){
      expect(await verifyScratchDeviceSignature(t,p,
        async()=>({...good,...bad}))).toBeNull();
    }
    expect(await verifyScratchDeviceSignature(t,p,async()=>null)).toBeNull();
    expect(await verifyScratchDeviceSignature(t,p,async()=>{throw Error('remote');}))
      .toBeNull();
    expect(await verifyScratchDeviceSignature(t,p,undefined)).toBeNull();
  });
  it('seals request values across awaited directory read without trusting client mutations',async()=>{
    const device=await createScratchRootSigningDevice(DEVICE);
    const t=transcript(),p=await signScratchRootRotation(t,device);
    const mutT={...t},mutP={...p};
    const lookup=async()=>{
      mutT.ownerId='foreign-owner';
      mutP.nonce='n_'+'1'.repeat(32);
      return enrolled(device);
    };
    const r=await verifyScratchDeviceSignature(mutT,mutP,lookup);
    expect(r).toMatchObject({
      status:'signature-verified-not-consumed',
      ownerId:OWNER,
    });
  });
  it('keeps future device directory and proof-use journal server-only, disabled and unregistered',()=>{
    const {SCHEMA_ONLY_ROOT_DEVICE_TABLES}=require(
      '../../appwrite-functions/message-action/e2ee-root-device-proof-schema.js'
    ) as {SCHEMA_ONLY_ROOT_DEVICE_TABLES:Array<Record<string,unknown>>};
    expect(SCHEMA_ONLY_ROOT_DEVICE_TABLES).toHaveLength(2);
    expect(SCHEMA_ONLY_ROOT_DEVICE_TABLES.map(x=>x.id)).toEqual([
      'owner_root_signing_devices_v2','owner_root_device_proof_uses_v2',
    ]);
    for(const table of SCHEMA_ONLY_ROOT_DEVICE_TABLES){
      expect(table).toMatchObject({
        projectId:PROJECT,enabled:false,rowSecurity:true,permissions:[],
      });
      expect((table.columns as Array<Record<string,unknown>>).length)
        .toBeGreaterThan(5);
    }
    expect(SCHEMA_ONLY_ROOT_DEVICE_TABLES[1].purpose)
      .toBe('atomic-one-use-with-unique-epoch-claim-and-root-update');
  });
  it('a signature by itself does NOT enforce nonce one-time use; journal is separately required',async()=>{
    const device=await createScratchRootSigningDevice(DEVICE);
    const t=transcript(),p=await signScratchRootRotation(t,device);
    const trusted=async()=>enrolled(device);
    const first=await verifyScratchDeviceSignature(t,p,trusted);
    const second=await verifyScratchDeviceSignature(t,p,trusted);
    expect(first?.proofUseId).toBe(second?.proofUseId);
    // This deliberately demonstrates an unresolved backend requirement:
    // a durable unique-ID CREATE of proofUseId in the claim+root TX.
    expect(first?.status).toBe('signature-verified-not-consumed');
  });
});
