// STEP 5-4: pure structural checks only; no publication path exists.
import {readFileSync} from 'node:fs';
export const GATES=Object.freeze(['R1','R2','R3','R4','R5','R6']);
const fail=()=>{throw Error('Invalid release policy or approval metadata');};
const require=(ok)=>{if(!ok)fail();};
const exact=(obj,keys)=>obj!==null&&typeof obj==='object'&&!Array.isArray(obj)&&Object.getPrototypeOf(obj)===Object.prototype&&Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k));
const match=(v,re)=>typeof v==='string'&&re.test(v);
const ref=(v)=>match(v,/^https:\/\/github\.com\/Shigey0705\/exam-grader-public\/(?:pull\/[1-9][0-9]*|actions\/runs\/[1-9][0-9]*|blob\/[a-f0-9]{40}\/docs\/[A-Za-z0-9_-]+\.md)$/);
const utc=(v)=>match(v,/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v.replace('Z','.000Z');
function version(v){
  if(!match(v,/^v\d{4}\.\d{2}\.\d{2}\.[1-9][0-9]{0,5}$/))return false;
  const [y,m,d]=v.slice(1).split('.');
  return utc(`${y}-${m}-${d}T00:00:00Z`);
}
export function validateApproval(a){
  require(exact(a,['version','sourceCommit','htmlSha256','validationRunId','gates','approval']));
  require(version(a.version)&&match(a.sourceCommit,/^[a-f0-9]{40}$/)&&match(a.htmlSha256,/^[a-f0-9]{64}$/)&&match(a.validationRunId,/^[1-9][0-9]{0,19}$/));
  require(exact(a.gates,GATES));
  for(const id of GATES){
    const gate=a.gates[id];
    require(exact(gate,['status','evidence'])&&gate.status==='APPROVED'&&Array.isArray(gate.evidence)&&gate.evidence.length>=1&&gate.evidence.length<=20&&Array.from(gate.evidence).every(ref)&&new Set(gate.evidence).size===gate.evidence.length);
  }
  require(exact(a.approval,['approvedBy','approvedAt','reference'])&&a.approval.approvedBy==='Shigey0705'&&utc(a.approval.approvedAt)&&match(a.approval.reference,/^https:\/\/github\.com\/Shigey0705\/exam-grader-public\/pull\/[1-9][0-9]*$/));
  return true; // Shape only: never evidence of actual consent or authorization.
}
export function validateLockedControl(c){
  require(exact(c,['schemaVersion','lock','approval'])&&c.schemaVersion===1&&c.lock==='LOCKED'&&c.approval===null);
  return true;
}
export function validateLockedBytes(bytes){
  const expected=Buffer.from(JSON.stringify({schemaVersion:1,lock:'LOCKED',approval:null},null,2)+'\n');
  require(Buffer.isBuffer(bytes)&&bytes.equals(expected));
  return validateLockedControl(JSON.parse(bytes.toString('utf8')));
}
export function loadLockedControl(){
  return validateLockedBytes(readFileSync(new URL('../release/control.json',import.meta.url)));
}
// Canonical raw bytes reject duplicate keys, noncanonical encodings and unknown fields.
// Structural validation only; never grants authority to publish.
export function parseApprovalBytes(bytes){
  require(Buffer.isBuffer(bytes)&&bytes.length>0&&bytes.length<=65536);
  let a;
  try{a=JSON.parse(bytes.toString('utf8'));}catch{fail();}
  validateApproval(a);
  require(bytes.equals(Buffer.from(JSON.stringify(a,null,2)+'\n')));
  return a;
}
export function assertPublicationAllowed(){
  // Deliberately unconditional; cannot be bypassed by metadata or arguments.
  throw Error('Publication LOCKED: STEP 5-4 has no release authorization path');
}

// Separate generation entry; no approval record or environment can activate it yet.
export function assertGenerationAllowed(){
  throw Error('Generation LOCKED: no formal candidate authorization path');
}
