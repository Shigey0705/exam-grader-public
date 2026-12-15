// Read-only, pure evidence binding for the two future authorization stages.
// Input records and API responses are not trusted merely because this check passes.
import {createHash} from 'node:crypto';
import {GATES,loadLockedControl,parseApprovalBytes,assertGenerationAllowed,assertPublicationAllowed} from './release-policy.mjs';
import {inventory,PAYLOAD_NAMES,SOURCE_PINS} from './release-package.mjs';
const repo='Shigey0705/exam-grader-public',owner='Shigey0705',url='https://github.com/'+repo;
const check=x=>{if(!x)throw Error('Release authorization evidence rejected');};
const exact=(o,ks)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const hex=(s,n)=>typeof s==='string'&&s.length===n&&/^[a-f0-9]+$/.test(s);
const sha=b=>createHash('sha256').update(b).digest('hex');
const blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const id=s=>typeof s==='string'&&/^[1-9][0-9]{0,15}$/.test(s)&&Number.isSafeInteger(Number(s));
const canonical=o=>Buffer.from(JSON.stringify(o,null,2)+'\n');
function parse(b,keys){check(Buffer.isBuffer(b)&&b.length>0&&b.length<=131072);let o;try{o=JSON.parse(b.toString('utf8'));}catch{check(false);}check(exact(o,keys)&&b.equals(canonical(o)));return o;}
function denied(fn){try{fn();}catch(e){check(e instanceof Error&&/LOCKED/.test(e.message));return;}check(false);}
// Require the record's exact bytes to occur in the owner-merged PR tree. Raw API proof
// must be obtained by a trusted read-only caller; these comparisons do not authenticate transport.
function ownerProof(bytes,reference,proof,path){
  const {pr,commit,headCommit,tree,mainSha}=proof;
  check(Number.isSafeInteger(pr?.number)&&pr.number>0&&reference===url+'/pull/'+pr.number&&pr.state==='closed'&&pr.merged===true&&pr.merged_by?.login===owner&&pr.base?.ref==='main'&&pr.base?.repo?.full_name===repo&&pr.head?.repo?.full_name===repo);
  check(hex(commit?.sha,40)&&commit.sha===pr.merge_commit_sha&&headCommit?.sha===pr.head.sha&&hex(commit.tree?.sha,40)&&commit.tree.sha===headCommit.tree?.sha&&commit.tree.sha===tree?.sha&&tree.truncated===false&&Array.isArray(tree.tree)&&commit.parents?.length===1&&commit.parents[0].sha===pr.base.sha&&hex(mainSha,40));
  const entries=tree.tree.filter(x=>x.path===path);check(entries.length===1&&entries[0].type==='blob'&&entries[0].mode==='100644'&&entries[0].sha===blob(bytes));
  return commit.sha;
}
function approval(o){return parseApprovalBytes(canonical(o));}
function checkAudit(a,receipt){
  check(receipt?.status==='EVIDENCE_CHECKED_BLOCKED'&&receipt.reason==='LOCKED'&&receipt.sourceCommit===a.sourceCommit&&receipt.htmlSha256===a.htmlSha256&&receipt.runId===a.validationRunId&&receipt.version===a.version&&Number.isSafeInteger(receipt.prNumber)&&receipt.prNumber>0);
}
// Generation record uses the already validated preview hash; it never contains a formal candidate hash.
export function checkGenerationRecord(bytes,proof,receipt,reviewDocs){
  loadLockedControl();const g=parse(bytes,['schemaVersion','purpose','approval','reviewSha256']);
  check(g.schemaVersion===1&&g.purpose==='GENERATE_CANDIDATE');const a=approval(g.approval);checkAudit(a,receipt);
  const refs=[...new Set(GATES.flatMap(k=>a.gates[k].evidence))];
  // Human decisions use commit-fixed documents, not mutable PR comments or run summaries.
  check(exact(g.reviewSha256,refs)&&exact(reviewDocs,refs));
  for(const ref of refs){const d=reviewDocs[ref];check(/^https:\/\/github\.com\/Shigey0705\/exam-grader-public\/blob\/[a-f0-9]{40}\/docs\/[A-Za-z0-9_-]+\.md$/.test(ref)&&Buffer.isBuffer(d)&&d.length>0&&d.length<=1024*1024&&hex(g.reviewSha256[ref],64)&&sha(d)===g.reviewSha256[ref]);}
  const commit=ownerProof(bytes,a.approval.reference,proof,'release/generation-approval.json');
  check(commit!==a.sourceCommit&&proof.mainSha===commit&&proof.pr.base.sha===a.sourceCommit);
  denied(assertGenerationAllowed);denied(assertPublicationAllowed);
  return Object.freeze({status:'GENERATION_EVIDENCE_CHECKED_BLOCKED',generationCommit:commit,recordSha256:sha(bytes),sourceCommit:a.sourceCommit,previewSha256:a.htmlSha256,validationRunId:a.validationRunId,version:a.version});
}
// Publication requires a different owner-merged record, an independently validated candidate
// run and the exact payload. The candidate receipt must be authenticated by the future caller.
export function checkPublicationRecord(bytes,proof,generationBytes,generationProof,auditReceipt,reviewDocs,candidate){
  loadLockedControl();const g=checkGenerationRecord(generationBytes,generationProof,auditReceipt,reviewDocs);
  const p=parse(bytes,['schemaVersion','purpose','generationCommit','generationRecordSha256','candidateRunId','payloadSha256','approval']);
  check(p.schemaVersion===1&&p.purpose==='PUBLISH_CANDIDATE'&&p.generationCommit===g.generationCommit&&p.generationRecordSha256===g.recordSha256&&id(p.candidateRunId));
  const a=approval(p.approval),ga=JSON.parse(generationBytes).approval;
  check(a.version===g.version&&a.sourceCommit===g.sourceCommit&&a.validationRunId===g.validationRunId&&a.approval.reference!==ga.approval.reference&&Date.parse(a.approval.approvedAt)>Date.parse(ga.approval.approvedAt));
  // Both stages bind to the same approved gates; changes require a new generation record.
  check(GATES.every(k=>canonical(a.gates[k]).equals(canonical(ga.gates[k]))));
  check(candidate?.status==='CANDIDATE_VERIFIED_NOT_PUBLISHED'&&candidate.runId===p.candidateRunId&&candidate.runId!==a.validationRunId&&candidate.sourceCommit===g.sourceCommit&&candidate.generationCommit===g.generationCommit&&candidate.generationRecordSha256===g.recordSha256&&candidate.htmlSha256===a.htmlSha256&&candidate.publicationAuthorized===false);
  check(exact(p.payloadSha256,PAYLOAD_NAMES)&&exact(candidate.payloadSha256,PAYLOAD_NAMES)&&PAYLOAD_NAMES.every(n=>hex(p.payloadSha256[n],64)&&p.payloadSha256[n]===candidate.payloadSha256[n]));
  check(p.payloadSha256['index.html']===a.htmlSha256&&Object.entries(SOURCE_PINS).every(([n,h])=>p.payloadSha256[n]===h));
  const commit=ownerProof(bytes,a.approval.reference,proof,'release/publication-approval.json');
  check(commit!==g.generationCommit&&commit!==g.sourceCommit&&proof.mainSha===commit&&proof.pr.base.sha===g.generationCommit);
  denied(assertPublicationAllowed);
  return Object.freeze({status:'PUBLICATION_EVIDENCE_CHECKED_BLOCKED',publicationCommit:commit,recordSha256:sha(bytes),sourceCommit:g.sourceCommit,htmlSha256:a.htmlSha256,version:a.version,payloadSha256:Object.freeze({...p.payloadSha256})});
}

// Actual bytes are checked against the approved record, never hashes supplied independently by a caller.
export function checkPublicationPayload(recordBytes,checked,files){
  loadLockedControl();
  check(checked?.status==='PUBLICATION_EVIDENCE_CHECKED_BLOCKED'&&Buffer.isBuffer(recordBytes)&&sha(recordBytes)===checked.recordSha256);
  const p=parse(recordBytes,['schemaVersion','purpose','generationCommit','generationRecordSha256','candidateRunId','payloadSha256','approval']);
  check(p.purpose==='PUBLISH_CANDIDATE'&&exact(p.payloadSha256,PAYLOAD_NAMES)&&exact(checked.payloadSha256,PAYLOAD_NAMES)&&PAYLOAD_NAMES.every(n=>p.payloadSha256[n]===checked.payloadSha256[n])&&Object.entries(SOURCE_PINS).every(([n,h])=>p.payloadSha256[n]===h));
  inventory(files,p.payloadSha256);denied(assertPublicationAllowed);
  return Object.freeze({status:'PAYLOAD_CHECKED_BLOCKED',recordSha256:checked.recordSha256});
}
