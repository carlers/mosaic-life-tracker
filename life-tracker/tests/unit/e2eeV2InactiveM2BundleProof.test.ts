import {beforeEach,afterEach,describe,it,expect} from 'vitest';
import {mkdtempSync,mkdirSync,rmSync,readFileSync,writeFileSync,copyFileSync,renameSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {verifySignedM2InactiveV2Bundle} from
  '../../scripts/e2ee-v2-inactive-function-bundle-proof.mjs';

const signed=resolve(process.cwd(),'appwrite-functions/message-action');
const original=['main.js','e2ee-legacy-function-fence.js',
  'package.json','function.config.json'];
const candidates=[
  'e2ee-owner-v2-candidate.js','e2ee-owner-v2-policy.js',
  'e2ee-owner-v2-schema.js','e2ee-root-device-proof-candidate.js',
  'e2ee-root-device-proof-schema.js','e2ee-root-epoch-claim-candidate.js',
  'e2ee-root-epoch-claim-schema.js',
  'e2ee-root-epoch-transaction-candidate.js',
  'e2ee-root-signed-epoch-transaction-candidate.js',
];
const all=[...original,...candidates];
const denied='Signed M2 inactive v2 Function bundle blocked';
let temp='';
let dir='';
beforeEach(()=>{
  temp=mkdtempSync(join(tmpdir(),'mosaic-inactive-m2-scratch-'));
  dir=join(temp,'appwrite-functions/message-action');
  mkdirSync(dir,{recursive:true});
  for(const name of all)copyFileSync(join(signed,name),join(dir,name));
});
afterEach(()=>{if(temp)rmSync(temp,{recursive:true,force:true});temp='';});

describe('exact signed M2 dispatcher with nine v2 modules UNWIRED (no backend IO)',()=>{
  it('accepts the exact composite only as an offline source package, never as activation proof',()=>{
    const report=verifySignedM2InactiveV2Bundle({rootDir:temp});
    expect(report).toMatchObject({
      status:'SIGNED_M2_DISPATCHER_V2_MODULES_UNWIRED_SOURCE_ONLY',
      tableProject:'6b00671500279e901846',
      exactPinnedFiles:13,candidateModules:9,
      legacyM2BarrierPreserved:true,candidateDispatchWired:false,
      functionPackagePrepared:false,functionActivated:false,
      serverOwnerEpochAuthorityVerified:false,writerFloorVerified:false,
    });
    expect(Object.isFrozen(report)).toBe(true);
    expect(verifySignedM2InactiveV2Bundle({rootDir:temp})).toEqual(report);
    const originalMain=readFileSync(join(dir,'main.js'),'utf8');
    expect(originalMain).toContain('denyScratchLegacyAction(action)');
    expect(originalMain).toContain('denyScratchLegacyEvent()');
    expect(originalMain).toContain("require('./e2ee-legacy-function-fence')");
    for(const name of candidates)
      expect(originalMain).not.toContain(name.slice(0,-3));
    expect(readFileSync(join(dir,'e2ee-owner-v2-candidate.js'),'utf8'))
      .toContain("process.env.MOSAIC_E2EE_OWNER_V2_ENABLED!=='true'");
    expect(readFileSync(join(dir,
      'e2ee-root-signed-epoch-transaction-candidate.js'),'utf8'))
      .toContain("process.env.MOSAIC_E2EE_SIGNED_ROOT_CANDIDATE_ENABLED!=='true'");
  });
  it('rejects any changed, missing or injected candidate package module',()=>{
    for(const name of all){
      const p=join(dir,name);
      const before=readFileSync(p);
      writeFileSync(p,Buffer.concat([before,Buffer.from('\n// unexpected write\n')]));
      expect(()=>verifySignedM2InactiveV2Bundle({rootDir:temp}))
        .toThrow(denied);
      writeFileSync(p,before);
    }
    const p=join(dir,candidates[0]);
    rmSync(p);
    expect(()=>verifySignedM2InactiveV2Bundle({rootDir:temp}))
      .toThrow(denied);
  });
  it('refuses a symlink to valid byte-identical candidate code',()=>{
    const name='e2ee-owner-v2-candidate.js';
    const path=join(dir,name),backup=join(dir,'valid-candidate-backup');
    renameSync(path,backup);
    symlinkSync(backup,path);
    expect(()=>verifySignedM2InactiveV2Bundle({rootDir:temp}))
      .toThrow(denied);
  });

  it('rejects incomplete caller paths, old draft dispatcher or independent activation claims',()=>{
    for(const opt of [undefined,{}, {rootDir:''}, {rootDir:null},
      {rootDir:123},{rootDir:[]}]) {
      expect(()=>verifySignedM2InactiveV2Bundle(opt as any)).toThrow(denied);
    }
    const main=join(dir,'main.js');
    writeFileSync(main,readFileSync(main,'utf8')
      .replace('denyScratchLegacyAction(action)','true'));
    expect(()=>verifySignedM2InactiveV2Bundle({rootDir:temp})).toThrow(denied);
  });
});
