import test from 'node:test';
import assert from 'node:assert/strict';
import {requiredSteps,normalizeEvidence,verifySnapshots,readOnlyEvidence} from '../scripts/release-evidence.mjs';
const repo='Shigey0705/exam-grader-public',owner='Shigey0705',source='a'.repeat(40),head='b'.repeat(40),base='c'.repeat(40),tree='d'.repeat(40),hash='e'.repeat(64);
const input={version:'v2026.12.14.1',sourceCommit:source,expectedHtmlSha256:hash,validationRunId:'1'};
const stamp='2026-12-14T00:00:00.0000000Z ',rep={full_name:repo,private:false},actor={login:owner},ok={status:'completed',conclusion:'success'};
function fixture(){
  const log=[stamp+'  ref: '+source,stamp+'  MERGED_SHA: '+source,stamp+'  BASE_SHA: '+base].join('\n');
  const off=[log,stamp+'R1_SAFE_SUMMARY '+JSON.stringify({schemaVersion:3,status:'R1_OPEN',htmlSha256:hash}),stamp+hash+'  dist/index.html',...['PDF','APP','DEMO'].map(x=>stamp+'SYNTHETIC_SUITE '+x+' PASS'),stamp+'Synthetic workload and independent checks passed.'].join('\n');
  return {run:{id:1,path:'.github/workflows/manual-validation.yml',event:'pull_request',...ok,run_attempt:1,repository:rep,head_repository:rep,actor,triggering_actor:actor,head_sha:head,head_branch:'fix/synthetic',pull_requests:[]},pr:{number:2,merged:true,state:'closed',merged_by:actor,base:{repo:rep,ref:'main',sha:base},head:{repo:rep,sha:head,ref:'fix/synthetic'},merge_commit_sha:source},commit:{sha:source,tree:{sha:tree},parents:[{sha:base}]},headCommit:{sha:head,tree:{sha:tree}},jobs:Object.entries(requiredSteps).map(([name,steps],i)=>({id:i+10,run_id:1,name,...ok,steps:steps.map((name,i)=>({name,number:i+1,...ok}))})),artifacts:[],logs:{foundation:log,'offline-browser':off}};
}
test('real-shaped evidence with empty PR association',()=>{const e=normalizeEvidence(input,fixture());assert.equal(e.sourceCommit,source);assert.equal(e.kind,'READ_ONLY_EVIDENCE');});
for(const [name,mutate] of [
 ['old trigger',f=>f.run.event='workflow_dispatch'],['wrong run',f=>f.run.id=4],['retry',f=>f.run.run_attempt=2],['other actor',f=>f.run.actor={login:'other'}],['fork',f=>f.pr.head.repo={full_name:'other/repo',private:false}],['wrong PR',f=>f.run.pull_requests=[{number:9}]],['wrong merger',f=>f.pr.merged_by={login:'other'}],['wrong head',f=>f.run.head_sha=source],['wrong parent',f=>f.commit.parents=[{sha:head}]],['two parents',f=>f.commit.parents.push({sha:head})],['tree mismatch',f=>f.headCommit.tree={sha:head}],['missing job',f=>f.jobs.pop()],['skipped step',f=>f.jobs[0].steps[0].conclusion='skipped'],['unknown step',f=>f.jobs[0].steps[0].name='unknown'],['wrong checkout',f=>f.logs.foundation=f.logs.foundation.replace(source,head)],['artifact',f=>f.artifacts.push({id:1})],['duplicate digest',f=>f.logs['offline-browser']+='\n'+stamp+hash+'  dist/index.html'],['wrong digest',f=>f.logs['offline-browser']=f.logs['offline-browser'].replace(hash+'  dist/index.html','f'.repeat(64)+'  dist/index.html')],['missing demo',f=>f.logs['offline-browser']=f.logs['offline-browser'].replace('DEMO PASS','DEMO FAIL')],['missing summary',f=>f.logs['offline-browser']=f.logs['offline-browser'].replace('R1_SAFE_SUMMARY','OTHER')],['bad base log',f=>f.logs.foundation=f.logs.foundation.replace(base,head)]
])test('reject '+name,()=>{const f=fixture();mutate(f);assert.throws(()=>normalizeEvidence(input,f));});
const snapshot=()=>({mainSha:source,tags:[],releases:[]});
test('snapshot complete matching',()=>assert.equal(verifySnapshots(input,snapshot(),snapshot()),true));
for(const [name,mutate] of [['collision',s=>s.releases.push(input.version)],['moved main',s=>s.mainSha=head],['duplicate tags',s=>s.tags=['v2026.12.13.1','v2026.12.13.1']],['changed list',s=>s.tags.push('v2026.12.13.1')]])test('snapshot '+name,()=>{const b=snapshot(),a=snapshot();mutate(a);assert.throws(()=>verifySnapshots(input,b,a));});
function transport({fail=false,redirect=false,badNext=false,wrongOwner=false}={}){
  const f=fixture(),calls=[],token='synthetic_read_only_token_12345';
  const fetchImpl=async(url,options)=>{
    calls.push({url,options});assert.equal(options.method,'GET');
    if(url.startsWith('https://logs.blob.core.windows.net/')){assert.equal(options.headers,undefined);return new Response(f.logs.foundation);}
    if(fail)return new Response('',{status:403});
    if(url==='https://api.github.com/user')return new Response(JSON.stringify({login:wrongOwner?'other':owner}));
    const p=url.split('/repos/'+repo)[1];
    if(p==='/actions/jobs/10/logs'&&redirect)return new Response(null,{status:302,headers:{location:'https://logs.blob.core.windows.net/synthetic'}});
    if(p==='/actions/jobs/10/logs')return new Response(f.logs.foundation);
    if(p==='/actions/jobs/11/logs')return new Response(f.logs['offline-browser']);
    if(badNext&&p.includes('/tags?'))return new Response('[]',{headers:{link:'<https://example.invalid/?page=2>; rel="next"'}});
    const result=p==='/branches/main'?{commit:{sha:source}}:p==='/actions/runs/1'?f.run:p==='/pulls/2'?f.pr:p==='/git/commits/'+source?f.commit:p==='/git/commits/'+head?f.headCommit:p.includes('/jobs?')?{total_count:2,jobs:f.jobs}:p.includes('/artifacts?')?{total_count:0,artifacts:[]}:p.includes('/tags?')||p.includes('/releases?')?[]:null;
    assert.notEqual(result,null);return new Response(JSON.stringify(result));
  };
  return {token,fetchImpl,calls};
}
test('GET-only mock and credential-free log redirect remain blocked',async()=>{const t=transport({redirect:true});const r=await readOnlyEvidence(input,2,t);assert.equal(r.status,'EVIDENCE_CHECKED_BLOCKED');assert.ok(t.calls.every(c=>c.options.method==='GET'));});
test('403 stops without retry',async()=>{const t=transport({fail:true});await assert.rejects(readOnlyEvidence(input,2,t));assert.equal(t.calls.length,1);});
test('wrong owner rejected',async()=>{const t=transport({wrongOwner:true});await assert.rejects(readOnlyEvidence(input,2,t));assert.equal(t.calls.length,1);});
test('foreign pagination rejected',async()=>{const t=transport({badNext:true});await assert.rejects(readOnlyEvidence(input,2,t));assert.ok(t.calls.every(c=>c.url.startsWith('https://api.github.com/')));});
