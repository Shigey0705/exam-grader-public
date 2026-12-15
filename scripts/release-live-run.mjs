// Authorized build, no public artifact or secret in a build subprocess.
import {readFileSync,writeFileSync,existsSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {PAYLOAD_NAMES,SOURCE_PINS,inventory} from './release-package.mjs';
import {authorize,context,revoke,responseBytes,recheckGeneration} from './release-live-auth.mjs';
import {check,sha,once,transformPreview,noticeText,validateReceipt,RECEIPT_PREFIX} from './release-live-checks.mjs';
function document(name){
  let s=readFileSync(name,'utf8');
  if(name==='TERMS.md'){
    s=once(s,'（正式版向け準備文書）','');
    s=once(s,'状態：正式公開前。現行開発版は架空データ専用であり、正式版生成・統合HTML公開・実際の生徒データの使用は未承認。以下は正式公開の別途承認後に提供する公式配布物の利用案内であり、現時点の利用許可ではない。','公式配布物の利用案内。学校の許可と運用規定に従うこと。');
    s=once(s,'正式版の公開承認、外部依存の完全なライセンス確認、独立レビューは別途必要。発効済みの正式版利用規約ではない。','対応環境・受入証拠は配布記録を参照。');
    s=once(s,'無料で提供する予定。','無料で提供する。');
  }else if(name==='PRIVACY.md'){
    s=once(s,'（正式版向け準備文書）','');
    s=once(s,'状態：現行開発版は架空データ専用。実データ使用・正式配布を許可する文書ではない。','学校の利用許可と運用規定を前提とする。');
    s=once(s,'を端末内で処理する想定。','を端末内で処理する。');
    s=once(s,'正式公開前に最終版の実装・文言・運用条件を照合し、独立レビューを行う。','対応環境・受入証拠は配布記録を参照。');
  }else if(name==='SECURITY.md'){
    s=once(s,'正式配布前の架空データ専用開発版。R1〜R6はOPEN、公開LOCKED。正式版サポート対象・修正期限は未確定。初回正式版はWindows Chromeに限定する方針。','初回正式版のサポート対象はWindows Chrome。修正期限は保証しない。');
    s=once(s,'現在は公開・ロック解除を行わない。','各新バージョンは別途承認を要する。');
    s=once(s,'残る依存脆弱性評価・独立レビューは docs/PUBLICATION_READINESS.md を参照。','残存リスクと審査記録は配布記録を参照。');
  }return Buffer.from(s);
}
async function sourceFile(name){
  const r=await fetch('https://archive.linux.duke.edu/debian/pool/main/f/fonts-liberation/'+name,{redirect:'error',signal:AbortSignal.timeout(60000)});
  check(r.status===200,'corresponding source download');const b=await responseBytes(r,32*1024*1024);check(sha(b)===SOURCE_PINS[name],'corresponding source pin');return b;
}
function run(command,args){
  const env={...process.env,npm_config_fetch_retries:'0'};for(const k of Object.keys(env))if(/TOKEN|SECRET|PASSWORD|CREDENTIAL|AUTH/i.test(k))delete env[k];
  const r=spawnSync(command,args,{env,stdio:'ignore',timeout:240000});check(r.status===0,'fixed build/check '+args[0]);
}
async function build(root,c){
  run('bash',['scripts/prepare-pdf-spike.sh',root]);run('node',['scripts/license-candidates.mjs',root]);run('node',['scripts/pdf-spike-build.mjs',root,'preview']);run('node',['scripts/audit-bundle.mjs',root]);run('node',['scripts/audit-summary.mjs']);
  const preview=readFileSync('dist/index.html'),report=JSON.parse(readFileSync('dist/bundle-inventory.json','utf8'));check(report.htmlSha256===c.g.previewSha256,'inventory/preview hash');
  const html=transformPreview(preview,c.g.previewSha256),files={'index.html':html,LICENSE:readFileSync('LICENSE'),'THIRD_PARTY_NOTICES.txt':noticeText(preview.toString('utf8'),report)};
  for(const n of ['TERMS.md','PRIVACY.md','SECURITY.md'])files[n]=document(n);
  for(const n of Object.keys(SOURCE_PINS))files[n]=await sourceFile(n);
  const hashes=Object.fromEntries(PAYLOAD_NAMES.map(n=>[n,sha(files[n])]));inventory(files,hashes);
  return {files,hashes};
}
async function execute(stage){
  const cap=await authorize(stage),c=context(cap,stage);check(!existsSync('dist'),'unexpected existing dist');
  const root=mkdtempSync(join(process.env.RUNNER_TEMP,'exam-release-'));
  let receipt=null,result=null;
  try{
    const {files,hashes}=await build(root,c);
    if(stage==='candidate'){
      writeFileSync('dist/index.html',files['index.html']);run('node',['scripts/demo-browser.mjs',root]);await recheckGeneration(cap);
      receipt={schemaVersion:1,status:'CANDIDATE_VERIFIED_NOT_PUBLISHED',sourceCommit:c.source,version:c.g.version,validationRunId:c.g.validationRunId,candidateRunId:c.runId,generationCommentId:c.generationId,generationSha256:sha(Buffer.from(c.generationBody)),reviewSha256:c.g.reviewSha256,payloadSha256:hashes,browser:'PASS'};
      validateReceipt(receipt,c.g,c.generationId,receipt.generationSha256,c.runId);
    }else{
      check(PAYLOAD_NAMES.every(n=>hashes[n]===c.receipt.payloadSha256[n]),'rebuilt payload differs');
      const {publishRelease}=await import('./release-publish.mjs');result=await publishRelease({files},cap);
    }
  }finally{revoke(cap);rmSync(root,{recursive:true,force:true});rmSync('dist',{recursive:true,force:true});}
  if(receipt){console.log(RECEIPT_PREFIX+JSON.stringify(receipt));console.log('RELEASE_CANDIDATE_RECEIPT_SHA256 '+sha(Buffer.from(JSON.stringify(receipt))));}
  else console.log('RELEASE_PUBLISHED_VERIFIED '+JSON.stringify(result));
}
try{await execute(process.argv[2]);}catch(e){
  console.error(e instanceof Error&&/^Release stopped: [A-Za-z0-9 /_-]{1,90}$/.test(e.message)?e.message:'Release stopped; inspect safe stage results.');
  if(process.argv[2]==='publish')console.error('A failed publication may already have created a tag or draft or published a release. Do not retry.');
  process.exitCode=1;
}
