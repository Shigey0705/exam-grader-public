// Synthetic preflight only. No API, network, tag, release, upload or file writes.
import {readFileSync} from 'node:fs';
import {assertPublicationAllowed,validateLockedBytes} from './release-policy.mjs';
import {verifyNormalizedRun} from './release-evidence.mjs';
import {assertUnusedVersion,verifyCandidate,validVersion} from './release-manifest.mjs';
const check=ok=>{if(!ok)throw Error('Simulated preflight rejected');};
const exact=(o,keys)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const repository='Shigey0705/exam-grader-public';
export function verifyLockedBytes(bytes){
  try{return validateLockedBytes(bytes);}catch{check(false);}
}
function snapshot(s,source,version){
  check(exact(s,['kind','repository','visibility','mainSha','complete','tags','releases']));
  check(s.kind==='SIMULATED'&&s.repository===repository&&s.visibility==='public'&&s.mainSha===source&&s.complete===true);
  for(const a of [s.tags,s.releases])check(Array.isArray(a)&&Array.from(a).every(validVersion)&&new Set(a).size===a.length);
  assertUnusedVersion(version,[...s.tags,...s.releases]);
  return JSON.stringify([s.tags.slice().sort(),s.releases.slice().sort()]);
}
function validation(v,input){
  check(v?.kind==='SIMULATED');
  verifyNormalizedRun(v,input,'SIMULATED');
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
