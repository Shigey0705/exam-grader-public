// Locked candidate metadata only. No network, publication or file writes.
import {createHash} from 'node:crypto';
import {loadLockedControl} from './release-policy.mjs';
const check=(ok)=>{if(!ok)throw Error('Invalid or mismatched release candidate');};
const match=(v,re)=>typeof v==='string'&&re.test(v);
const exact=(o,keys)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const utc=v=>match(v,/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v.replace('Z','.000Z');
export function validVersion(v){
  if(!match(v,/^v\d{4}\.\d{2}\.\d{2}\.[1-9][0-9]{0,5}$/))return false;
  const [y,m,d]=v.slice(1).split('.');
  return utc(`${y}-${m}-${d}T00:00:00Z`);
}
function versionSet(existing){
  check(Array.isArray(existing)&&Array.from(existing).every(validVersion));
  return new Set(existing);
}
export function nextVersion(nowUtc,existing){
  check(utc(nowUtc));
  const date=new Date(Date.parse(nowUtc)+9*3600000).toISOString().slice(0,10).replaceAll('-','.');
  const prefix=`v${date}.`;
  let max=0;
  for(const v of versionSet(existing))if(v.startsWith(prefix))max=Math.max(max,Number(v.slice(prefix.length)));
  const v=prefix+(max+1);check(validVersion(v));return v;
}
export function assertUnusedVersion(v,existing){
  check(validVersion(v)&&!versionSet(existing).has(v));return true;
}
export function sha256(bytes){
  check(Buffer.isBuffer(bytes));return createHash('sha256').update(bytes).digest('hex');
}
const dependencies=Object.freeze({'pdfjs-dist':'6.5.438','pdf-lib':'1.17.1','jszip':'3.10.1'});
export function buildCandidate(input,html,notices){
  loadLockedControl();
  check(exact(input,['version','sourceCommit','expectedHtmlSha256','validationRunId']));
  check(validVersion(input.version)&&match(input.sourceCommit,/^[a-f0-9]{40}$/)&&match(input.expectedHtmlSha256,/^[a-f0-9]{64}$/)&&match(input.validationRunId,/^[1-9][0-9]{0,19}$/));
  check(Buffer.isBuffer(html)&&html.length>0&&Buffer.isBuffer(notices)&&notices.length>0);
  const htmlSha256=sha256(html);check(htmlSha256===input.expectedHtmlSha256);
  const manifest={schemaVersion:2,status:'LOCKED_CANDIDATE',licenseAuditComplete:false,publicationAuthorized:false,version:input.version,sourceCommit:input.sourceCommit,htmlSha256,htmlBytes:html.length,validationRunId:input.validationRunId,dependencies:{...dependencies},noticesSha256:sha256(notices),noticesBytes:notices.length};
  manifest.files=[{name:'index.html',sha256:htmlSha256,bytes:html.length},{name:'THIRD_PARTY_NOTICES.txt',sha256:manifest.noticesSha256,bytes:notices.length}];
  manifest.pendingFiles=['LICENSE','corresponding-source-if-required'];
  const manifestBytes=Buffer.from(JSON.stringify(manifest,null,2)+'\n','utf8');
  const sums=Buffer.from(`${htmlSha256}  index.html\n${sha256(manifestBytes)}  manifest.json\n${manifest.noticesSha256}  THIRD_PARTY_NOTICES.txt\n`,'utf8');
  return {manifestBytes,sums};
}
export function verifyCandidate(input,html,notices,manifestBytes,sums){
  const expected=buildCandidate(input,html,notices);
  check(Buffer.isBuffer(manifestBytes)&&Buffer.isBuffer(sums)&&manifestBytes.equals(expected.manifestBytes)&&sums.equals(expected.sums));
  return true;
}
