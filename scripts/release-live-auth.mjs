// Live authorization is restricted to the owner-created GitHub run and verified API evidence.
// The repository's normal CLI, legacy policy, and control file remain LOCKED.
import {readFileSync} from 'node:fs';
import {loadLockedControl} from './release-policy.mjs';
import {PAYLOAD_NAMES,inventory} from './release-package.mjs';
import {PREFIX,check,sha,hex,id,nonempty,parseRecord,validateGeneration,validatePublication,validateReceipt} from './release-live-checks.mjs';
const repo='Shigey0705/exam-grader-public',owner='Shigey0705',api='https://api.github.com/repos/'+repo,workflow='.github/workflows/release-publish.yml';
const capabilities=new WeakMap();
function freeze(x){if(x&&typeof x==='object'){for(const v of Object.values(x))freeze(v);Object.freeze(x);}return x;}
export function context(cap,stage){
  const c=capabilities.get(cap);if(!c||c.stage!==stage)throw Error('Publication LOCKED: live authorization required');loadLockedControl();return c;
}
export async function responseBytes(res,limit){
  check(res.body,'missing response body');const rd=res.body.getReader(),chunks=[];let size=0;
  try{for(;;){const {done,value}=await rd.read();if(done)break;size+=value.byteLength;check(size<=limit,'response limit');chunks.push(Buffer.from(value));}}finally{await rd.cancel().catch(()=>{});}return Buffer.concat(chunks);
}
function token(){const t=process.env.RELEASE_TOKEN;check(typeof t==='string'&&t.length>=20&&t.length<=512,'credential unavailable');return t;}
async function get(path,{log=false,admin=false}={}){
  const credential=admin?(process.env.RELEASE_ADMIN_READ_TOKEN||token()):token(),signal=AbortSignal.timeout(30000);
  let r=await fetch(api+path,{headers:{Authorization:'Bearer '+credential,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2026-03-10'},redirect:'manual',signal});
  if(log&&r.status===302){const u=new URL(r.headers.get('location'));check(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&(/^[a-z0-9-]+\.blob\.core\.windows\.net$/.test(u.hostname)||/^[a-z0-9-]+\.actions-results\.githubusercontent\.com$/.test(u.hostname)),'log redirect');await r.body?.cancel();r=await fetch(u.href,{redirect:'error',signal});}
  check(r.status===200,'GitHub GET '+r.status);const b=await responseBytes(r,8*1024*1024);return log?b.toString('utf8'):JSON.parse(b.toString('utf8'));
}
const repoOK=r=>r?.full_name===repo&&r.private===false;
const successful=r=>r?.status==='completed'&&r.conclusion==='success';
// Public PR metadata is read independently of the job credential. Preserve every
// owner/merge/source/repository check; do not accept a partial or contradictory reply.
export function verifyMergedPR(pr,prNum,source){
  check(pr?.number===prNum,'merged PR number');
  check(pr.merged===true&&pr.state==='closed','merged PR state');
  check(pr.merged_by?.login===owner,'merged PR owner');
  check(pr.merge_commit_sha===source,'merged PR SHA');
  check(pr.base?.ref==='main','merged PR base');
  check(repoOK(pr.base?.repo),'merged PR base repository');
  check(repoOK(pr.head?.repo),'merged PR head repository');
  check(hex(pr.head.sha,40),'merged PR head SHA');
  return pr;
}
async function mergedPR(prNum,source){
  check(Number.isSafeInteger(prNum)&&prNum>0&&hex(source,40),'merged PR lookup');
  const res=await fetch(api+'/pulls/'+prNum,{headers:{Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},redirect:'error',signal:AbortSignal.timeout(30000)});
  check(res.status===200,'merged PR GET '+res.status);
  const pr=JSON.parse((await responseBytes(res,8*1024*1024)).toString('utf8'));
  return verifyMergedPR(pr,prNum,source);
}
async function listRun(runId,kind){
  const r=await get('/actions/runs/'+runId+'/'+kind+'?per_page=100&page=1');
  check(Array.isArray(r[kind])&&r.total_count===r[kind].length&&r[kind].length<100,'incomplete run list');return r[kind];
}
async function comment(commentId,prNum,login){
  check(id(commentId),'comment ID');const c=await get('/issues/comments/'+commentId);
  check(String(c.id)===commentId&&c.issue_url===api+'/issues/'+prNum&&c.created_at===c.updated_at&&c.user?.type==='User'&&nonempty(c.user.login,100)&&(!login||c.user.login===login),'comment author, edit or PR');return c;
}
async function mainIs(source){check((await get('/branches/main')).commit?.sha===source,'main moved');}
async function audit(g,pr){
  const {normalizeEvidence}=await import('./release-evidence.mjs');
  const run=await get('/actions/runs/'+g.validationRunId),commit=await get('/git/commits/'+g.sourceCommit),headCommit=await get('/git/commits/'+pr.head.sha),jobs=await listRun(g.validationRunId,'jobs'),artifacts=await listRun(g.validationRunId,'artifacts');
  check(jobs.length===2,'audit jobs');const logs={};for(const j of jobs){check(['foundation','offline-browser'].includes(j.name)&&Number.isSafeInteger(j.id),'audit job');logs[j.name]=await get('/actions/jobs/'+j.id+'/logs',{log:true});}
  return normalizeEvidence({version:g.version,sourceCommit:g.sourceCommit,expectedHtmlSha256:g.previewSha256,validationRunId:g.validationRunId},{run,pr,commit,headCommit,jobs,artifacts,logs});
}
async function production(runId){
  const history=await get('/actions/runs/'+runId+'/approvals');
  check(Array.isArray(history)&&history.length>0&&history.length<100,'production history');
  const rows=history.filter(x=>Array.isArray(x.environments)&&x.environments.some(e=>e.name==='production'));
  check(rows.length===1&&rows[0].state==='approved'&&rows[0].user?.login===owner,'production approval');
  check((await get('/immutable-releases',{admin:true})).enabled===true,'immutable disabled');
}
async function candidateReceipt(p,g,gc){
  const run=await get('/actions/runs/'+p.candidateRunId);
  check(String(run.id)===p.candidateRunId&&run.path===workflow&&run.event==='issue_comment'&&repoOK(run.repository)&&repoOK(run.head_repository)&&run.head_sha===g.sourceCommit&&run.actor?.login===owner&&run.triggering_actor?.login===owner&&run.run_attempt===1&&successful(run),'candidate run');
  const jobs=await listRun(p.candidateRunId,'jobs'),j=jobs.find(x=>x.name==='candidate');
  check(jobs.length>=1&&jobs.length<=2&&jobs.filter(x=>x.name==='candidate').length===1&&jobs.every(x=>x.name==='candidate'||(x.name==='publish'&&x.status==='completed'&&x.conclusion==='skipped'))&&successful(j)&&Number.isSafeInteger(j.id)&&Array.isArray(j.steps)&&j.steps.length===5&&j.steps.every(successful)&&j.steps.map(s=>s.name).join('|')===['Set up job','Run actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683','Execute authorized candidate','Post Run actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683','Complete job'].join('|')&&(await listRun(p.candidateRunId,'artifacts')).length===0,'candidate steps');
  const log=await get('/actions/jobs/'+j.id+'/logs',{log:true}),matches=log.split(/\r?\n/).map(l=>l.match(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z RELEASE_CANDIDATE_V1 (\{[^\r\n]+\})$/)).filter(Boolean);
  check(matches.length===1&&sha(Buffer.from(matches[0][1]))===p.receiptSha256,'candidate receipt digest');
  const r=JSON.parse(matches[0][1]);check(JSON.stringify(r)===matches[0][1],'candidate receipt bytes');return validateReceipt(r,g,String(gc.id),sha(Buffer.from(gc.body)),p.candidateRunId);
}
export async function authorize(stage){
  loadLockedControl();const e=JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH,'utf8')),runId=process.env.GITHUB_RUN_ID,source=process.env.GITHUB_SHA,prNum=e.issue?.number,commandId=String(e.comment?.id);
  check(['candidate','publish'].includes(stage)&&process.env.GITHUB_JOB===stage&&process.env.GITHUB_ACTIONS==='true'&&process.env.GITHUB_REPOSITORY===repo&&process.env.GITHUB_REF==='refs/heads/main'&&process.env.GITHUB_EVENT_NAME==='issue_comment'&&process.env.GITHUB_RUN_ATTEMPT==='1'&&process.env.GITHUB_ACTOR===owner&&process.env.GITHUB_TRIGGERING_ACTOR===owner&&id(runId)&&hex(source,40)&&Number.isSafeInteger(prNum)&&e.action==='created'&&repoOK(e.repository)&&e.issue?.pull_request&&e.sender?.login===owner&&e.comment?.user?.login===owner,'runner/event');
  const cmd=await comment(commandId,prNum,owner);check(cmd.body===e.comment.body&&cmd.created_at===e.comment.created_at,'event command changed');
  const r=parseRecord(cmd.body,PREFIX);check(r.stage===stage&&r.sourceCommit===source,'command scope');
  const current=await get('/actions/runs/'+runId);check(String(current.id)===runId&&current.path===workflow&&current.head_sha===source&&current.event==='issue_comment'&&current.run_attempt===1&&current.actor?.login===owner&&current.triggering_actor?.login===owner&&repoOK(current.repository)&&repoOK(current.head_repository)&&current.status==='in_progress','live run');
  await mainIs(source);const pr=await mergedPR(prNum,source);
  const gc=stage==='candidate'?cmd:await comment(validatePublication(r).generationCommentId,prNum,owner);
  const g=validateGeneration(parseRecord(gc.body,PREFIX));check(g.sourceCommit===source&&g.version===r.version,'generation source');
  await audit(g,pr);
  let receipt=null;if(stage==='publish'){check(String(gc.id)!==commandId&&sha(Buffer.from(gc.body))===r.generationSha256&&Date.parse(gc.created_at)<Date.parse(cmd.created_at),'separate approval');receipt=await candidateReceipt(r,g,gc);await production(runId);}
  await mainIs(source);const cap=Object.freeze({});
  capabilities.set(cap,freeze({stage,source,runId,prNum,commandId,commandBody:cmd.body,g,generationId:String(gc.id),generationBody:gc.body,receipt,publication:r}));return cap;
}
export async function recheckPublication(cap){
  const c=context(cap,'publish');await mainIs(c.source);check((await comment(c.commandId,c.prNum,owner)).body===c.commandBody&&(await comment(c.generationId,c.prNum,owner)).body===c.generationBody,'approval changed');await production(c.runId);
}
export async function recheckGeneration(cap){
  const c=context(cap,'candidate');await mainIs(c.source);check((await comment(c.generationId,c.prNum,owner)).body===c.generationBody,'generation evidence changed');
}
export function revoke(cap){capabilities.delete(cap);}
export function makeLivePackage(input,cap){
  const c=context(cap,'publish'),files=input.files,rows=inventory(files,c.receipt.payloadSha256);
  const manifest=Buffer.from(JSON.stringify({schemaVersion:5,status:'APPROVED_NOT_PUBLISHED',version:c.g.version,sourceCommit:c.source,validationRunId:c.g.validationRunId,candidateRunId:c.receipt.candidateRunId,generationCommentId:c.generationId,publicationCommentId:c.commandId,productionRunId:c.runId,acceptance:{kind:'OWNER_REPORTED',independentReviewAccepted:c.g.independentReviewAccepted,windowsAccepted:c.g.windowsAccepted,schoolConfirmed:c.g.schoolConfirmed},candidateReceiptSha256:c.publication.receiptSha256,gates:c.g.gates,files:rows},null,2)+'\n');
  const sums=Buffer.from([...rows,{name:'manifest.json',sha256:sha(manifest)}].map(x=>x.sha256+'  '+x.name).join('\n')+'\n');return {...Object.fromEntries(PAYLOAD_NAMES.map(n=>[n,Buffer.from(files[n])])),'manifest.json':manifest,'SHA256SUMS.txt':sums};
}
