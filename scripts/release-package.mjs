// Pure package metadata and source transforms. No file writes, network or authorization.
import {createHash} from 'node:crypto';
import {assertPublicationAllowed,parseApprovalBytes} from './release-policy.mjs';
const check=v=>{if(!v)throw Error('Release package rejected');};
const hex=(v,n)=>typeof v==='string'&&v.length===n&&/^[a-f0-9]+$/.test(v);
const sha=b=>createHash('sha256').update(b).digest('hex');
export const SOURCE_PINS=Object.freeze({
  'fonts-liberation_1.07.4.orig.tar.gz':'ad98b7498dc2992f7f0868f79b65ce4a720a3acdb63ab3f1f1cb6881117a5406',
  'fonts-liberation_1.07.4-11.dsc':'c9cb6abc8b8ab1887d78f5fc1aef1fc06a220efbfa3424ca7e8bc379242654ba',
  'fonts-liberation_1.07.4-11.debian.tar.xz':'45ea32aab7eed82061493edbf5ef621d6fd7f074cb79ae45206014913ca5f313'
});
export const PAYLOAD_NAMES=Object.freeze(['index.html','LICENSE','THIRD_PARTY_NOTICES.txt',...Object.keys(SOURCE_PINS),'TERMS.md','PRIVACY.md','SECURITY.md']);
function exact(o,names){return o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===names.length&&names.every(n=>Object.hasOwn(o,n));}
export function inventory(files,expected){
  check(exact(files,PAYLOAD_NAMES)&&exact(expected,PAYLOAD_NAMES));
  return PAYLOAD_NAMES.map(name=>{const b=files[name];check(Buffer.isBuffer(b)&&b.length>0&&b.length<=32*1024*1024&&hex(expected[name],64)&&sha(b)===expected[name]);return {name,bytes:b.length,sha256:expected[name]};});
}
function assemble(files,expected,approval,approvalCommit,status){
  const rows=inventory(files,expected);
  check(hex(approvalCommit,40)&&approvalCommit!==approval.sourceCommit&&expected['index.html']===approval.htmlSha256);
  const manifest={schemaVersion:3,status,version:approval.version,sourceCommit:approval.sourceCommit,approvalCommit,validationRunId:approval.validationRunId,htmlSha256:approval.htmlSha256,approval:approval.approval,gates:approval.gates,dependencies:{'pdfjs-dist':'6.5.438','pdf-lib':'1.17.1','jszip':'3.10.1'},files:rows};
  const manifestBytes=Buffer.from(JSON.stringify(manifest,null,2)+'\n');
  const sums=Buffer.from([...rows,{name:'manifest.json',sha256:sha(manifestBytes)}].map(x=>x.sha256+'  '+x.name).join('\n')+'\n');
  return {...Object.fromEntries(PAYLOAD_NAMES.map(n=>[n,Buffer.from(files[n])])),'manifest.json':manifestBytes,'SHA256SUMS.txt':sums};
}
// No official package can be assembled until the separately approved authorization path exists.
export function prepareReleasePackage(input={}){
  assertPublicationAllowed(input);
  const {files,expected,approvalBytes,approvalCommit}=input;
  const approval=parseApprovalBytes(approvalBytes);
  for(const [name,pin] of Object.entries(SOURCE_PINS))check(expected?.[name]===pin);
  return assemble(files,expected,approval,approvalCommit,'APPROVED_NOT_PUBLISHED');
}
// Isolated synthetic test package; never a production asset or an authorization record.
export function simulatePackage({files,expected,approvalBytes,approvalCommit}){
  check(PAYLOAD_NAMES.every(n=>Buffer.isBuffer(files?.[n])&&files[n].toString('utf8')==='SYNTHETIC:'+n));
  return assemble(files,expected,parseApprovalBytes(approvalBytes),approvalCommit,'SIMULATED_NOT_AUTHORIZED');
}
function once(text,from,to){check(typeof text==='string'&&text.split(from).length===2);return text.replace(from,to);}
export function releaseTemplate(template){
  let t=once(template,'正式配布前。実際の生徒データは使用禁止">架空データ専用','学校の利用規定・保存先に従うこと">ローカル採点');
  t=once(t,'架空の検証用PDFだけを使用します','学校の利用許可・保存先を確認し、許可されたPDFだけを使用します');
  return once(t,'上の架空データ確認にチェックしてください','上の利用条件確認にチェックしてください');
}
export function releaseScript(script){
  let s=once(script,'架空データ専用の確認にチェックして開始してください','利用条件の確認にチェックして開始してください');
  return once(s,'架空データ専用の確認とPDFエンジンの起動が必要です。','利用条件の確認とPDFエンジンの起動が必要です。');
}
