import test from 'node:test';
import assert from 'node:assert/strict';
import {candidatePins,verifyCandidateDigest,verifyCandidateTarball} from '../scripts/audit-candidate-pins.mjs';
test('nine observed pins are unique valid SHA-256 values',()=>{
  assert.equal(Object.keys(candidatePins).length,9);
  assert.equal(new Set(Object.values(candidatePins)).size,9);
  assert.ok(Object.values(candidatePins).every(x=>/^[a-f0-9]{64}$/.test(x)));
  assert.ok(Object.isFrozen(candidatePins));
});
for(const [spec,digest] of Object.entries(candidatePins))test('fixed baseline '+spec,()=>{
  assert.equal(verifyCandidateDigest(spec,digest),true);
  const altered=(digest[0]==='a'?'b':'a')+digest.slice(1);
  assert.throws(()=>verifyCandidateDigest(spec,altered),/differs/);
});
test('unknown package rejected',()=>assert.throws(()=>verifyCandidateDigest('unknown@1.0.0','a'.repeat(64))));
test('prototype name rejected',()=>assert.throws(()=>verifyCandidateDigest('toString','a'.repeat(64))));
test('invalid digest rejected',()=>assert.throws(()=>verifyCandidateDigest('pako@1.0.5','secret')));
test('another package digest rejected',()=>assert.throws(()=>verifyCandidateDigest('pako@1.0.5',candidatePins['pako@1.0.10'])));
test('synthetic tarball bytes rejected',()=>assert.throws(()=>verifyCandidateTarball('pako@1.0.5',Buffer.from('synthetic')),/differs/));
test('empty tarball rejected',()=>assert.throws(()=>verifyCandidateTarball('pako@1.0.5',Buffer.alloc(0))));
test('non-buffer rejected',()=>assert.throws(()=>verifyCandidateTarball('pako@1.0.5','synthetic')));
