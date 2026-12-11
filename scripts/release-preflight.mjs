// Synthetic preflight only. No API, network, tag, release, upload or file writes.
import {readFileSync} from 'node:fs';
import {assertPublicationAllowed,validateLockedControl} from './release-policy.mjs';
import {assertUnusedVersion,verifyCandidate,validVersion} from './release-manifest.mjs';
const check=ok=>{if(!ok)throw Error('Simulated preflight rejected');};
const exact=(o,keys)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const repository='Shigey0705/exam-grader-public';
const steps=Object.freeze({foundation:Object.freeze(['Check runtime and unit tests']),'offline-browser':Object.freeze(['Prepare fixed dependencies and validation tools','Build and audit without publishing files','PDF and browser regression','Synthetic workload and independent PDF verification','Remove generated files and temporary test logs'])});
export function verifyLockedBytes(bytes){
  const canonical=Buffer.from(JSON.stringify({schemaVersion:1,lock:'LOCKED',approval:null},null,2)+'\n','utf8');
  check(Buffer.isBuffer(bytes)&&bytes.equals(canonical));
  return validateLockedControl(JSON.parse(bytes.toString('utf8')));
}
function snapshot(s,source,version){
  check(exact(s,['kind','repository','visibility','mainSha','complete','tags','releases']));
  check(s.kind==='SIMULATED'&&s.repository===repository&&s.visibility==='public'&&s.mainSha===source&&s.complete===true);
  for(const a of [s.tags,s.releases])check(Array.isArray(a)&&Array.from(a).every(validVersion)&&new Set(a).size===a.length);
  assertUnusedVersion(version,[...s.tags,...s.releases]);
  return JSON.stringify([s.tags.slice().sort(),s.releases.slice().sort()]);
}
function validation(v,input){
  check(exact(v,['kind','repository','workflow','runId','sourceCommit','event','branch','actor','triggeringActor','attempt','status','conclusion','htmlSha256','artifacts','jobs']));
  check(v.kind==='SIMULATED'&&v.repository===repository&&v.workflow==='.github/workflows/manual-validation.yml'&&v.runId===input.validationRunId&&v.sourceCommit===input.sourceCommit&&v.event==='workflow_dispatch'&&v.branch==='main'&&v.actor==='Shigey0705'&&v.triggeringActor==='Shigey0705'&&v.attempt===1&&v.status==='completed'&&v.conclusion==='success'&&v.htmlSha256===input.expectedHtmlSha256&&v.artifacts===0);
  check(exact(v.jobs,Object.keys(steps)));
  for(const [name,required] of Object.entries(steps)){
    const job=v.jobs[name];
    check(exact(job,['status','conclusion','steps'])&&job.status==='completed'&&job.conclusion==='success'&&exact(job.steps,required)&&required.every(k=>job.steps[k]==='success'));
  }
}
export function simulateRelease({input,html,notices,manifestBytes,sums,run,before,after}){
  verifyLockedBytes(readFileSync(new URL('../release/control.json',import.meta.url)));
  verifyCandidate(input,html,notices,manifestBytes,sums);
  validation(run,input);
  check(snapshot(before,input.sourceCommit,input.version)===snapshot(after,input.sourceCommit,input.version));
  // Exercise the actual deny function. A future change that stops throwing must fail this simulation.
  let denied=false;
  try{assertPublicationAllowed();}catch(e){if(e instanceof Error&&e.message==='Publication LOCKED: STEP 5-4 has no release authorization path')denied=true;else throw e;}
  check(denied);
  return Object.freeze({status:'SIMULATION_BLOCKED',reason:'LOCKED',version:input.version,sourceCommit:input.sourceCommit,htmlSha256:input.expectedHtmlSha256,validationRunId:input.validationRunId});
}
