// Fixed record and payload checks. These functions alone cannot grant authorization.
import {createHash} from 'node:crypto';
import {GATES} from './release-policy.mjs';
import {PAYLOAD_NAMES,SOURCE_PINS,releaseTemplate,releaseScript} from './release-package.mjs';
export const PREFIX='EXAM_GRADER_RELEASE_V1 ',REVIEW_PREFIX='EXAM_GRADER_REVIEW_V1 ',RECEIPT_PREFIX='RELEASE_CANDIDATE_V1 ';
export const check=(x,msg='evidence')=>{if(!x)throw Error('Release stopped: '+msg);};
export const sha=b=>createHash('sha256').update(b).digest('hex');
export const hex=(s,n)=>typeof s==='string'&&s.length===n&&/^[a-f0-9]+$/.test(s);
export const id=s=>typeof s==='string'&&/^[1-9][0-9]{0,15}$/.test(s)&&Number.isSafeInteger(Number(s));
export const exact=(o,ks)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
export const nonempty=(s,n=4000)=>typeof s==='string'&&s.trim().length>0&&s.length<=n;
const positive=n=>typeof n==='number'&&Number.isFinite(n)&&n>0;
function version(v){if(typeof v!=='string'||!/^v\d{4}\.\d{2}\.\d{2}\.[1-9]\d{0,5}$/.test(v))return false;const d=v.slice(1,11).replaceAll('.','-');try{return new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;}catch{return false;}}
export function parseRecord(body,marker){
  check(typeof body==='string'&&body.length<=16000&&body.startsWith(marker),'record marker');let r;try{r=JSON.parse(body.slice(marker.length));}catch{check(false,'record JSON');}check(body===marker+JSON.stringify(r),'noncanonical record');return r;
}
export function validateGeneration(g){
  check(exact(g,['stage','version','sourceCommit','validationRunId','previewSha256','reviewCommentId','reviewSha256','gates','windows','schoolConfirmed','independentReviewAccepted'])&&g.stage==='candidate'&&version(g.version)&&hex(g.sourceCommit,40)&&id(g.validationRunId)&&hex(g.previewSha256,64)&&id(g.reviewCommentId)&&hex(g.reviewSha256,64),'generation fields');
  check(exact(g.gates,GATES)&&GATES.every(k=>g.gates[k]==='APPROVED')&&g.schoolConfirmed===true&&g.independentReviewAccepted===true,'R1-R6 or independent review');
  const w=g.windows;check(exact(w,['os','chrome','restoreSeconds','outputSeconds','peakMiB','viewport','students','mouse','accepted'])&&nonempty(w.os,120)&&typeof w.chrome==='string'&&/^\d+\.\d+\.\d+\.\d+$/.test(w.chrome)&&positive(w.restoreSeconds)&&positive(w.outputSeconds)&&positive(w.peakMiB)&&typeof w.viewport==='string'&&/^\d{3,4}x\d{3,4}$/.test(w.viewport)&&w.students===120&&w.mouse===true&&w.accepted===true,'Windows acceptance');return g;
}
export function validateReview(r,g,author,owner){
  check(exact(r,['sourceCommit','previewSha256','kind','externalReportSha256','R1','R2','R3','licenseFindings','securityFindings','residualRisk'])&&r.sourceCommit===g.sourceCommit&&r.previewSha256===g.previewSha256&&['R1','R2','R3'].every(k=>r[k]==='PASS')&&nonempty(r.licenseFindings)&&nonempty(r.securityFindings)&&nonempty(r.residualRisk),'independent review');
  check((r.kind==='GITHUB_REVIEWER'&&author!==owner&&r.externalReportSha256===null)||(r.kind==='OWNER_ATTESTED_EXTERNAL'&&author===owner&&hex(r.externalReportSha256,64)),'review origin');return r;
}
export function validatePublication(p){
  check(exact(p,['stage','version','sourceCommit','generationCommentId','generationSha256','candidateRunId','receiptSha256','finalAccepted','immutableConfirmed'])&&p.stage==='publish'&&version(p.version)&&hex(p.sourceCommit,40)&&id(p.generationCommentId)&&hex(p.generationSha256,64)&&id(p.candidateRunId)&&hex(p.receiptSha256,64)&&p.finalAccepted===true&&p.immutableConfirmed===true,'publication fields');return p;
}
export function validateReceipt(r,g,commentId,bodyHash,runId){
  check(exact(r,['schemaVersion','status','sourceCommit','version','validationRunId','candidateRunId','generationCommentId','generationSha256','reviewSha256','payloadSha256','browser'])&&r.schemaVersion===1&&r.status==='CANDIDATE_VERIFIED_NOT_PUBLISHED'&&r.sourceCommit===g.sourceCommit&&r.version===g.version&&r.validationRunId===g.validationRunId&&r.candidateRunId===runId&&r.candidateRunId!==g.validationRunId&&r.generationCommentId===commentId&&r.generationSha256===bodyHash&&r.reviewSha256===g.reviewSha256&&r.browser==='PASS','candidate receipt');
  check(exact(r.payloadSha256,PAYLOAD_NAMES)&&PAYLOAD_NAMES.every(n=>hex(r.payloadSha256[n],64))&&Object.entries(SOURCE_PINS).every(([n,h])=>r.payloadSha256[n]===h)&&r.payloadSha256['index.html']!==g.previewSha256,'candidate payload pins');return r;
}
export function once(s,a,b){check(typeof s==='string'&&s.split(a).length===2,'fixed text anchor');return s.replace(a,b);}
const scriptStart='<script type="module">',scriptEnd='</script>';
// Deterministic transform of the exact audited preview; no grading logic is replaced.
export function transformPreview(bytes,expected){
  check(Buffer.isBuffer(bytes)&&bytes.length>0&&bytes.length<=32*1024*1024&&sha(bytes)===expected,'preview hash');
  const s=bytes.toString('utf8');check(Buffer.from(s).equals(bytes)&&s.split(scriptStart).length===2,'preview encoding');
  let [head,tail]=s.split(scriptStart);check(tail.split(scriptEnd).length===2,'script boundary');
  const [original,end]=tail.split(scriptEnd),script=releaseScript(original);
  check(!/<\/script/i.test(script),'script closing tag');
  const csp=x=>"'sha256-"+createHash('sha256').update(x).digest('base64')+"' blob:";
  head=once(releaseTemplate(head),csp(original),csp(script));
  head=once(head,'<title>採点管理 | 開発版</title>','<title>採点管理</title>');
  head=once(head,'ローカル検証用 / 採点済みPDF・CSV出力可／採点途中手動保存可・外部送信なし（本番安全性検証は未完了）','ローカル採点 / 採点済みPDF・CSV出力可／採点途中手動保存可・アプリによる外部送信なし');
  check(head.includes("connect-src 'none'")&&head.includes('id="synthetic"'),'offline policy');return Buffer.from(head+scriptStart+script+scriptEnd+end);
}
export function noticeText(html,report){
  const start='<summary>外部ライブラリのライセンス</summary><pre>',end='</pre></details>';
  check(html.split(start).length===2,'notice section');const tail=html.split(start)[1];check(tail.split(end).length===2,'notice section end');
  const raw=tail.split(end)[0].replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&');
  check(raw.length>0&&!raw.includes('NOTICE TEXT NOT FOUND')&&report.upstreamAssets?.matched===185&&Array.isArray(report.inventory)&&report.inventory.length>=185&&Array.isArray(report.packages)&&Array.isArray(report.provenance?.records)&&report.provenance.records.length===9,'notice inventory');
  return Buffer.from('Third-party license notices and fixed inventory\nLiberation corresponding source: the three accompanying archives.\n\n'+raw+'\n\n'+JSON.stringify({packages:report.packages,embeddedInventory:report.inventory,dependencyCandidates:report.provenance.records.map(x=>({spec:x.spec,tarSha256:x.tarSha256,notices:x.notices}))},null,2)+'\n');
}
