// Read-only evidence. No publication, file writes, credential creation or retries.
import {validVersion,assertUnusedVersion} from './release-manifest.mjs';
import {loadLockedControl,assertPublicationAllowed} from './release-policy.mjs';
const repo='Shigey0705/exam-grader-public',owner='Shigey0705',workflow='.github/workflows/manual-validation.yml';
const checkout='Run actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683';
const prefix=['Set up job',checkout,'Verify merged commit and locked policy'],suffix=['Post '+checkout,'Complete job'];
export const requiredSteps=Object.freeze({
  foundation:Object.freeze([...prefix,'Check runtime and unit tests',...suffix]),
  'offline-browser':Object.freeze([...prefix,'Prepare fixed dependencies and validation tools','Build and audit without publishing files','PDF and browser regression','Synthetic workload and independent PDF verification','Remove generated files and temporary test logs',...suffix])
});
const check=v=>{if(!v)throw Error('Release evidence rejected');};
const hex=(v,n)=>typeof v==='string'&&v.length===n&&/^[a-f0-9]+$/.test(v);
const id=v=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0;
const idString=v=>typeof v==='string'&&/^[1-9][0-9]{0,15}$/.test(v)&&id(Number(v));
const exact=(o,ks)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const success=o=>o?.status==='completed'&&o.conclusion==='success';
const sameRepo=o=>o?.full_name===repo&&o.private===false;
function inputCheck(i){
  check(exact(i,['version','sourceCommit','expectedHtmlSha256','validationRunId'])&&validVersion(i.version)&&hex(i.sourceCommit,40)&&hex(i.expectedHtmlSha256,64)&&idString(i.validationRunId));
}
export function verifyNormalizedRun(v,input,kind){
  inputCheck(input);check(kind==='SIMULATED'||kind==='READ_ONLY_EVIDENCE');
  check(exact(v,['kind','repository','workflow','runId','sourceCommit','headSha','baseSha','prNumber','event','branch','actor','triggeringActor','mergedBy','attempt','status','conclusion','htmlSha256','artifacts','jobs']));
  check(v.kind===kind&&v.repository===repo&&v.workflow===workflow&&v.runId===input.validationRunId&&v.sourceCommit===input.sourceCommit&&hex(v.headSha,40)&&hex(v.baseSha,40)&&new Set([v.headSha,v.baseSha,v.sourceCommit]).size===3&&id(v.prNumber)&&v.event==='pull_request'&&v.branch==='main'&&v.actor===owner&&v.triggeringActor===owner&&v.mergedBy===owner&&v.attempt===1&&success(v)&&v.htmlSha256===input.expectedHtmlSha256&&v.artifacts===0);
  check(exact(v.jobs,Object.keys(requiredSteps)));
  for(const [name,steps] of Object.entries(requiredSteps)){
    const j=v.jobs[name];check(exact(j,['status','conclusion','steps'])&&success(j)&&exact(j.steps,steps)&&steps.every(s=>j.steps[s]==='success'));
  }
  return true;
}
const stamp='^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d+)?Z ';
function logValue(log,re){
  check(typeof log==='string'&&log.length<=8*1024*1024);
  const matches=log.split(/\r?\n/).map(l=>l.match(re)).filter(Boolean);
  check(matches.length===1);return matches[0][1];
}
function logSha(log,label){return logValue(log,new RegExp(stamp+'  '+label+': ([a-f0-9]{40})$'));}
function logPass(log,line){return logValue(log,new RegExp(stamp+'('+line+')$'));}
export function normalizeEvidence(input,{run,pr,commit,headCommit,jobs,artifacts,logs}){
  inputCheck(input);
  check(id(run?.id)&&String(run.id)===input.validationRunId&&run.path===workflow&&run.event==='pull_request'&&success(run)&&run.run_attempt===1&&sameRepo(run.repository)&&sameRepo(run.head_repository)&&run.actor?.login===owner&&run.triggering_actor?.login===owner);
  check(id(pr?.number)&&pr.merged===true&&pr.state==='closed'&&pr.merged_by?.login===owner&&sameRepo(pr.base?.repo)&&sameRepo(pr.head?.repo)&&pr.base.ref==='main'&&pr.merge_commit_sha===input.sourceCommit&&pr.head.sha===run.head_sha&&pr.head.ref===run.head_branch&&hex(pr.base.sha,40));
  check(Array.isArray(run.pull_requests)&&run.pull_requests.length<=1&&run.pull_requests.every(p=>p.number===pr.number));
  check(commit?.sha===input.sourceCommit&&headCommit?.sha===pr.head.sha&&hex(commit.tree?.sha,40)&&commit.tree.sha===headCommit.tree?.sha&&Array.isArray(commit.parents)&&commit.parents.length===1&&commit.parents[0].sha===pr.base.sha);
  check(Array.isArray(jobs)&&jobs.length===2&&new Set(jobs.map(j=>j.id)).size===2&&exact(logs,Object.keys(requiredSteps))&&Array.isArray(artifacts)&&artifacts.length===0);
  const norm={};
  for(const [name,steps] of Object.entries(requiredSteps)){
    const found=jobs.filter(j=>j.name===name);check(found.length===1);const j=found[0];
    check(id(j.id)&&j.run_id===run.id&&success(j)&&Array.isArray(j.steps)&&j.steps.length===steps.length);
    if(j.run_attempt!==undefined)check(j.run_attempt===1);
    if(j.head_sha!==undefined)check(j.head_sha===run.head_sha||j.head_sha===input.sourceCommit);
    check(j.steps.every((s,i)=>s.name===steps[i]&&success(s)&&id(s.number)&&(i===0||s.number>j.steps[i-1].number)));
    const log=logs[name];check(logSha(log,'ref')===input.sourceCommit&&logSha(log,'MERGED_SHA')===input.sourceCommit&&logSha(log,'BASE_SHA')===pr.base.sha);
    norm[name]={status:j.status,conclusion:j.conclusion,steps:Object.fromEntries(j.steps.map(s=>[s.name,s.conclusion]))};
  }
  const off=logs['offline-browser'],digest=logValue(off,new RegExp(stamp+'([a-f0-9]{64})  dist/index\\.html$'));
  const summary=JSON.parse(logValue(off,new RegExp(stamp+'R1_SAFE_SUMMARY (\\{[^\\r\\n]+\\})$')));
  check(summary.schemaVersion===3&&summary.status==='R1_OPEN'&&summary.htmlSha256===digest);
  for(const suite of ['PDF','APP','DEMO'])logPass(off,'SYNTHETIC_SUITE '+suite+' PASS');
  logPass(off,'Synthetic workload and independent checks passed\\.');
  const v={kind:'READ_ONLY_EVIDENCE',repository:repo,workflow,runId:String(run.id),sourceCommit:input.sourceCommit,headSha:pr.head.sha,baseSha:pr.base.sha,prNumber:pr.number,event:run.event,branch:pr.base.ref,actor:run.actor.login,triggeringActor:run.triggering_actor.login,mergedBy:pr.merged_by.login,attempt:run.run_attempt,status:run.status,conclusion:run.conclusion,htmlSha256:digest,artifacts:artifacts.length,jobs:norm};
  verifyNormalizedRun(v,input,'READ_ONLY_EVIDENCE');return v;
}
export function verifySnapshots(input,before,after){
  inputCheck(input);
  const norm=s=>{
    check(exact(s,['mainSha','tags','releases'])&&s.mainSha===input.sourceCommit);
    for(const a of [s.tags,s.releases])check(Array.isArray(a)&&a.every(validVersion)&&new Set(a).size===a.length);
    assertUnusedVersion(input.version,[...s.tags,...s.releases]);return JSON.stringify([s.tags.slice().sort(),s.releases.slice().sort()]);
  };
  check(norm(before)===norm(after));return true;
}
const origin='https://api.github.com',api=origin+'/repos/'+repo,limit=8*1024*1024;
async function readBody(res){
  const reader=res.body?.getReader();check(reader);let length=0;const chunks=[];
  try{for(;;){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;check(length<=limit);chunks.push(Buffer.from(value));}}
  finally{await reader.cancel().catch(()=>{});}
  return Buffer.concat(chunks).toString('utf8');
}
// Operator supplies an existing owner-readable credential; no token is stored.
// Caller must independently establish read-only permission and draft visibility.
export async function readOnlyEvidence(input,prNumber,{token,fetchImpl=globalThis.fetch}={}){
  loadLockedControl();inputCheck(input);check(id(prNumber)&&typeof token==='string'&&/^[A-Za-z0-9_]{20,512}$/.test(token)&&typeof fetchImpl==='function');
  const headers={Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'};
  async function get(path,log=false){
    check(path==='/user'||/^\/(?:branches\/main|pulls\/[1-9][0-9]*|git\/commits\/[a-f0-9]{40}|actions\/runs\/[1-9][0-9]*(?:\/(?:jobs|artifacts)\?per_page=100&page=[1-9][0-9]*)?|actions\/jobs\/[1-9][0-9]*\/logs|(?:tags|releases)\?per_page=100&page=[1-9][0-9]*)$/.test(path));
    const signal=AbortSignal.timeout(20000);
    let res=await fetchImpl((path==='/user'?origin:api)+path,{method:'GET',headers,redirect:'manual',signal});
    if(log&&res.status===302){
      const u=new URL(res.headers.get('location'));
      check(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&(/^[a-z0-9-]+\.blob\.core\.windows\.net$/.test(u.hostname)||/^[a-z0-9-]+\.actions-results\.githubusercontent\.com$/.test(u.hostname)));
      res=await fetchImpl(u.href,{method:'GET',redirect:'error',signal});
    }
    check(res.status===200);const body=await readBody(res);
    return {data:log?body:JSON.parse(body),link:res.headers.get('link')||''};
  }
  async function pages(path,key){
    const all=[];let total=null;
    for(let page=1;page<=20;page++){
      const {data,link}=await get(path+'?per_page=100&page='+page);
      const rows=key?data[key]:data;check(Array.isArray(rows)&&rows.length<=100);
      if(key){check(Number.isSafeInteger(data.total_count)&&data.total_count>=0);if(total===null)total=data.total_count;check(total===data.total_count);}
      all.push(...rows);
      const next=link.split(',').filter(x=>/;\s*rel="next"\s*$/.test(x));
      check(next.length<=1);
      if(!next.length){check(rows.length<100||(key&&total===all.length));if(key)check(all.length===total);return all;}
      const match=next[0].match(/<([^>]+)>/);check(match);const u=new URL(match[1]);
      check(u.origin===origin&&!u.username&&!u.password&&u.searchParams.get('page')===String(page+1)&&rows.length>0);
    }
    check(false);
  }
  async function snapshot(){
    const main=(await get('/branches/main')).data,tags=await pages('/tags'),releases=await pages('/releases');
    return {mainSha:main.commit?.sha,tags:tags.map(t=>t.name),releases:releases.map(x=>x.tag_name)};
  }
  check((await get('/user')).data.login===owner);
  const before=await snapshot();
  const run=(await get('/actions/runs/'+input.validationRunId)).data,pr=(await get('/pulls/'+prNumber)).data;
  check(pr.number===prNumber&&hex(pr?.head?.sha,40));
  const commit=(await get('/git/commits/'+input.sourceCommit)).data,headCommit=(await get('/git/commits/'+pr.head.sha)).data;
  const jobs=await pages('/actions/runs/'+input.validationRunId+'/jobs','jobs'),artifacts=await pages('/actions/runs/'+input.validationRunId+'/artifacts','artifacts');
  check(jobs.length===2&&jobs.every(j=>id(j.id)&&Object.hasOwn(requiredSteps,j.name))&&new Set(jobs.map(j=>j.name)).size===2);
  const logs={};for(const j of jobs)logs[j.name]=(await get('/actions/jobs/'+j.id+'/logs',true)).data;
  const evidence=normalizeEvidence(input,{run,pr,commit,headCommit,jobs,artifacts,logs});
  verifySnapshots(input,before,await snapshot());loadLockedControl();
  let denied=false;try{assertPublicationAllowed();}catch(e){denied=e.message==='Publication LOCKED: STEP 5-4 has no release authorization path';}check(denied);
  return Object.freeze({status:'EVIDENCE_CHECKED_BLOCKED',reason:'LOCKED',runId:evidence.runId,sourceCommit:evidence.sourceCommit,htmlSha256:evidence.htmlSha256,version:input.version,prNumber:evidence.prNumber});
}
