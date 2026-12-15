import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {GATES,loadLockedControl,assertGenerationAllowed,assertPublicationAllowed} from '../scripts/release-policy.mjs';
import {PAYLOAD_NAMES,SOURCE_PINS} from '../scripts/release-package.mjs';
import {PREFIX,parseRecord,validateGeneration,validatePublication,validateReceipt,transformPreview,sha} from '../scripts/release-live-checks.mjs';
import {context,makeLivePackage,verifyMergedPR} from '../scripts/release-live-auth.mjs';
const hash='a'.repeat(64),source='b'.repeat(40),h='c'.repeat(64);
function gen(){return {stage:'candidate',version:'v2026.12.15.1',sourceCommit:source,validationRunId:'10',previewSha256:hash,gates:Object.fromEntries(GATES.map(k=>[k,'APPROVED'])),windowsAccepted:true,schoolConfirmed:true,independentReviewAccepted:true};}
function pub(){return {stage:'publish',version:'v2026.12.15.1',sourceCommit:source,generationCommentId:'12',generationSha256:h,candidateRunId:'13',receiptSha256:h,finalAccepted:true,immutableConfirmed:true};}
test('ordinary entries and forged capability remain locked',()=>{assert.equal(loadLockedControl(),true);assert.throws(assertGenerationAllowed,/LOCKED/);assert.throws(assertPublicationAllowed,/LOCKED/);assert.throws(()=>context({},'publish'),/LOCKED/);assert.throws(()=>makeLivePackage({},{}),/LOCKED/);});
test('canonical command accepts only exact JSON bytes',()=>{const g=gen();assert.deepEqual(parseRecord(PREFIX+JSON.stringify(g),PREFIX),g);assert.throws(()=>parseRecord(PREFIX+'{"stage":"candidate","stage":"candidate"}',PREFIX));});
test('generation shape accepts complete synthetic record',()=>assert.equal(validateGeneration(gen()).stage,'candidate'));
for(const [name,mutate] of [['open gate',g=>g.gates.R1='OPEN'],['missing Windows acceptance',g=>delete g.windowsAccepted],['Windows not accepted',g=>g.windowsAccepted=false],['no independent review',g=>g.independentReviewAccepted=false],['wrong hash',g=>g.previewSha256='bad'],['bad date',g=>g.version='v2026.02.30.1']])test('reject '+name,()=>{const g=gen();mutate(g);assert.throws(()=>validateGeneration(g));});
test('publish record requires final and immutable acceptance',()=>{const p=pub();assert.equal(validatePublication(p),p);p.finalAccepted=false;assert.throws(()=>validatePublication(p));});
test('candidate receipt binds all payload pins and prior run',()=>{const g=gen(),r={schemaVersion:1,status:'CANDIDATE_VERIFIED_NOT_PUBLISHED',sourceCommit:source,version:g.version,validationRunId:g.validationRunId,candidateRunId:'13',generationCommentId:'12',generationSha256:h,payloadSha256:{...Object.fromEntries(PAYLOAD_NAMES.map(n=>[n,h])),...SOURCE_PINS},browser:'PASS'};assert.equal(validateReceipt(r,g,'12',h,'13'),r);r.payloadSha256[Object.keys(SOURCE_PINS)[0]]=h;assert.throws(()=>validateReceipt(r,g,'12',h,'13'));});
test('candidate text transform checks source digest and recomputes CSP without changing other code',()=>{const script='const x=42;\n架空データ専用の確認にチェックして開始してください\n架空データ専用の確認とPDFエンジンの起動が必要です。';const csp=createHash('sha256').update(script).digest('base64');const b=Buffer.from('<title>採点管理 | 開発版</title><meta content="script-src \'sha256-'+csp+'\' blob:; connect-src \'none\'"><span title="正式配布前。実際の生徒データは使用禁止">架空データ専用</span><input id="synthetic">架空の検証用PDFだけを使用します 上の架空データ確認にチェックしてください ローカル検証用 / 採点済みPDF・CSV出力可／採点途中手動保存可・外部送信なし（本番安全性検証は未完了）<script type="module">'+script+'</script>');const out=transformPreview(b,sha(b)).toString();assert.ok(out.includes('const x=42;'));assert.ok(out.includes("connect-src 'none'"));assert.ok(!out.includes(csp));const s=out.split('<script type="module">')[1].split('</script>')[0];assert.ok(out.includes(createHash('sha256').update(s).digest('base64')));assert.throws(()=>transformPreview(b,h));});

test('owner-reported acceptance does not require report or performance measurements',()=>{const g=gen();assert.equal(validateGeneration(g),g);assert.ok(!Object.hasOwn(g,'reviewCommentId')&&!Object.hasOwn(g,'windows'));});

test('merged PR full REST record preserves owner and source checks',()=>{
  const repo={full_name:'Shigey0705/exam-grader-public',private:false};
  const pr={number:38,state:'closed',merged:true,merged_by:{login:'Shigey0705'},merge_commit_sha:source,base:{ref:'main',repo:{...repo}},head:{sha:'d'.repeat(40),repo:{...repo}}};
  assert.equal(verifyMergedPR(pr,38,source),pr);
  for(const [mutate,message] of [
    [p=>p.number=37,/number/],
    [p=>p.merged=false,/state/],
    [p=>p.state='open',/state/],
    [p=>delete p.merged_by,/owner/],
    [p=>p.merged_by.login='other',/owner/],
    [p=>p.merge_commit_sha='e'.repeat(40),/SHA/],
    [p=>p.base.ref='other',/base/],
    [p=>p.base.repo.private=true,/base repository/],
    [p=>p.head.repo.full_name='other/repo',/head repository/],
    [p=>delete p.head.repo,/head repository/],
    [p=>p.head.sha='bad',/head SHA/]
  ]){const x=structuredClone(pr);mutate(x);assert.throws(()=>verifyMergedPR(x,38,source),message);}
});
