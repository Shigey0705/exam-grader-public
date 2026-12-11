// Observed tarball SHA-256 from approved manual validation 48787266359.
// Complements upstream lock SRI; not an independent upstream signature or license proof.
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
export const candidatePins=Object.freeze({
  '@pdf-lib/standard-fonts@1.0.0':'8a6b3a914d6d928840b484aa247d12702fc7b5ef00130a914929a129a5423d36',
  '@pdf-lib/upng@1.0.1':'737ffe924e0e207173427b7fe30a610144c93b27a1c894ac006b6ff70fc84f6c',
  'pako@1.0.10':'226e4f109397e7f7e634d6124607a716b0bd9c95a41348910516ba60f36bf8ff',
  'pako@1.0.11':'0d4028dc0352a740c30cbfd772917f2744986d42bfa0b06ec7642bffe7ad3941',
  'tslib@1.11.1':'7095b4b5fe8fe827acbf6ebe53dc44129f887b56d1bf85ee99331729d36b2fed',
  'pako@1.0.5':'6d7efd8e218516a28d5521c8f20446045107486d93afc55eff9b7eb3042ef2be',
  'lie@3.3.0':'2db8461cd4a10e2fc3588c8c55da34d33465ff81cc19c72416bbcaec7ee6a36e',
  'immediate@3.0.6':'98c792f39650b00818c05dcc407902034dc4092f368596b37658d44f28739d11',
  'setimmediate@1.0.5':'5cb9fc22698364ed42c02d6aa3dc50ffeafa68452ae84699672e3dfd74922c9e'
});
export function verifyCandidateDigest(spec,digest){
  assert.ok(typeof spec==='string'&&Object.hasOwn(candidatePins,spec),'unknown candidate package');
  assert.ok(typeof digest==='string'&&/^[a-f0-9]{64}$/.test(digest),'invalid candidate SHA-256');
  assert.equal(digest,candidatePins[spec],'candidate SHA-256 differs from approved baseline');
  return true;
}
export function verifyCandidateTarball(spec,bytes){
  assert.ok(Buffer.isBuffer(bytes)&&bytes.length>0,'invalid candidate tarball');
  return verifyCandidateDigest(spec,createHash('sha256').update(bytes).digest('hex'));
}
