import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const bytes=readFileSync(new URL('../.github/workflows/manual-validation.yml',import.meta.url));
const expected='eab8d7998098ba1ef56dffd19e21e5431d002f1fe7f686bf666b2ea6866b4963';
const verify=b=>assert.equal(createHash('sha256').update(b).digest('hex'),expected,'Unreviewed integrated workflow bytes');
test('reviewed integrated workflow bytes',()=>verify(bytes));
for(const [name,from,to] of [
  ['direct push','  pull_request:\n','  push:\n  pull_request:\n'],
  ['manual trigger','  pull_request:\n','  workflow_dispatch:\n  pull_request:\n'],
  ['unmerged PR','github.event.pull_request.merged == true','true'],
  ['private repo','github.event.repository.private == false','true'],
  ['other branch',"github.event.pull_request.base.ref == 'main'",'true'],
  ['fork','github.event.pull_request.head.repo.full_name == github.repository','true'],
  ['non-owner actor','github.actor == github.repository_owner','true'],
  ['non-owner triggering actor','github.triggering_actor == github.repository_owner','true'],
  ['non-owner merger','github.event.pull_request.merged_by.login == github.repository_owner','true'],
  ['retry','github.run_attempt == 1','true'],
  ['write permission','contents: read','contents: write'],
  ['paid runner','runs-on: ubuntu-latest','runs-on: ubuntu-latest-16-cores'],
  ['mutable checkout','ref: ${{ github.event.pull_request.merge_commit_sha }}','ref: main'],
  ['credential retention','persist-credentials: false','persist-credentials: true'],
  ['skip parent check','test "$(git show -s --format=%P HEAD)" = "$BASE_SHA"','true'],
  ['skip lock check','if(!verifyLockedBytes(readFileSync("release/control.json")))process.exit(1)','void 0'],
  ['skip workload','node scripts/validation-browser.mjs','true'],
  ['allow failed foundation','needs: foundation','needs: []'],
  ['skip cleanup','if: always()','if: success()'],
  ['longer timeout','timeout-minutes: 10','timeout-minutes: 60'],
  ['artifact upload','      - name: PDF and browser regression','      - uses: actions/upload-artifact@v4\n      - name: PDF and browser regression']
])test('reject integrated workflow mutation: '+name,()=>{
  const source=bytes.toString('utf8');
  assert.ok(source.includes(from));
  const changed=Buffer.from(source.replace(from,()=>to));
  assert.notDeepEqual(changed,bytes);
  assert.throws(()=>verify(changed),/Unreviewed integrated workflow bytes/);
});
