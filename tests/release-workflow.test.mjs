import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {verifyLockedBytes} from '../scripts/release-preflight.mjs';
import {assertPublicationAllowed} from '../scripts/release-policy.mjs';
const workflow=readFileSync(new URL('../.github/workflows/release-preflight-locked.yml',import.meta.url));
// Pin reviewed workflow bytes; a future workflow edit needs independent review and a new pin.
const expected='a1c75ca8d564bd4028ddf6c1a6f9a3410d29ff3be02db7f0ef6b51df1cb63e9c';
function verify(bytes){
  assert.equal(createHash('sha256').update(bytes).digest('hex'),expected,'Unreviewed workflow bytes');
}
test('reviewed locked workflow bytes',()=>verify(workflow));
test('tracked lock remains canonical and publication denied',()=>{
  assert.equal(verifyLockedBytes(readFileSync(new URL('../release/control.json',import.meta.url))),true);
  assert.throws(()=>assertPublicationAllowed(),/LOCKED/);
});
for(const [name,oldValue,newValue] of [
  ['automatic push','  workflow_dispatch:','  push:\n  workflow_dispatch:'],
  ['write permission','contents: read','contents: write'],
  ['confirmation default','default: false','default: true'],
  ['confirmation bypass','test "$CONFIRM_LOCKED_SIMULATION" = true','true'],
  ['private repo allowed','github.event.repository.private == false','true'],
  ['branch guard removed',"github.ref == 'refs/heads/main'",'true'],
  ['owner guard removed','github.actor == github.repository_owner','true'],
  ['triggering actor guard removed','github.triggering_actor == github.repository_owner','true'],
  ['retry allowed','github.run_attempt == 1','true'],
  ['paid runner','runs-on: ubuntu-latest','runs-on: ubuntu-latest-16-cores'],
  ['credential retention','persist-credentials: false','persist-credentials: true'],
  ['unpin checkout','actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683','actions/checkout@main'],
  ['artifact upload','      - name: Verify locked workflow and management tests','      - uses: actions/upload-artifact@v4\n      - name: Verify locked workflow and management tests'],
  ['skip tests','node --test tests/release-*.test.mjs','true'],
  ['increase timeout','timeout-minutes: 5','timeout-minutes: 60']
])test('reject workflow mutation: '+name,()=>{
  const original=workflow.toString('utf8');
  assert.ok(original.includes(oldValue));
  const changed=Buffer.from(original.replace(oldValue,newValue));
  assert.notDeepEqual(changed,workflow);
  assert.throws(()=>verify(changed),/Unreviewed workflow bytes/);
});
