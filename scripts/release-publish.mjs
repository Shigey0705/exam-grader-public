// Release transaction: no retry, deletion, overwrite or entry without a verified scoped authorization.
import {createHash} from 'node:crypto';
import {context,makeLivePackage,recheckPublication} from './release-live-auth.mjs';
import {PAYLOAD_NAMES} from './release-package.mjs';
const repo='Shigey0705/exam-grader-public',api='https://api.github.com/repos/'+repo,upload='https://uploads.github.com/repos/'+repo;
const check=v=>{if(!v)throw Error('Release transaction stopped');};
const sha=b=>createHash('sha256').update(b).digest('hex');
const id=v=>Number.isSafeInteger(v)&&v>0;
const names=[...PAYLOAD_NAMES,'manifest.json','SHA256SUMS.txt'];
function assetOK(row,name,b){return id(row?.id)&&row.name===name&&row.state==='uploaded'&&row.size===b.length&&row.digest==='sha256:'+sha(b);}
export function verifyAssets(assets,files){
  check(Array.isArray(assets)&&assets.length===names.length&&new Set(assets.map(a=>a.id)).size===names.length);
  for(const name of names){const rows=assets.filter(a=>a.name===name);check(rows.length===1&&Buffer.isBuffer(files[name])&&assetOK(rows[0],name,files[name]));}
  return true;
}
// Adapter operations are ordered, fail closed and never retried. The live adapter is private.
async function transaction(approval,files,ops){
  const {version,sourceCommit}=approval;
  await ops.preflight(version,sourceCommit);
  await ops.reserveTag(version,sourceCommit);
  const draft=await ops.createDraft(version,sourceCommit);
  check(id(draft?.id)&&draft.draft===true&&draft.tag_name===version&&Array.isArray(draft.assets)&&draft.assets.length===0);
  for(const name of names)check(assetOK(await ops.upload(draft.id,name,files[name]),name,files[name]));
  const before=await ops.getRelease(draft.id);
  check(before.id===draft.id&&before.draft===true&&before.tag_name===version&&verifyAssets(before.assets,files));
  await ops.verifyTag(version,sourceCommit);
  await ops.verifyAuthorization();
  const published=await ops.publish(draft.id);
  check(published.id===draft.id&&published.draft===false&&published.tag_name===version&&published.immutable===true&&verifyAssets(published.assets,files));
  await ops.verifyTag(version,sourceCommit);
  await ops.verifyDownloads(version,files);
  return {releaseId:draft.id,version,assetCount:names.length};
}
// This accepts only an in-memory synthetic package, never an actual transport or credential.
export async function simulateDraftTransaction(approval,files,{failAt=null}={}){
  check(names.every(n=>Buffer.isBuffer(files?.[n]))&&JSON.parse(files['manifest.json'].toString()).status==='SIMULATED_NOT_AUTHORIZED');
  const trace=[],assets=[];let draft;
  const stage=(name)=>{trace.push(name);if(name===failAt)throw Error('Synthetic stop: '+name);};
  const row=(name,b)=>({id:assets.length+1,name,state:'uploaded',size:b.length,digest:'sha256:'+sha(b)});
  const ops={preflight:async()=>stage('preflight'),reserveTag:async()=>stage('reserveTag'),createDraft:async(v)=>{stage('createDraft');draft={id:1,draft:true,tag_name:v,assets:[]};return {...draft};},upload:async(_id,n,b)=>{stage('upload:'+n);const r=row(n,b);assets.push(r);return r;},getRelease:async()=>{stage('verifyDraft');return {...draft,assets:assets.slice()};},verifyTag:async()=>stage('verifyTag'),verifyAuthorization:async()=>stage('verifyAuthorization'),publish:async()=>{stage('publish');return {...draft,draft:false,immutable:true,assets:assets.slice()};},verifyDownloads:async()=>stage('verifyDownloads')};
  try{const result=await transaction(approval,files,ops);return {status:'SIMULATED_NOT_AUTHORIZED',trace,result};}catch(e){return {status:'SIMULATED_STOPPED',trace,error:e.message};}
}
// Only a production-approved, authenticated run-scoped capability reaches the real API.
export async function publishRelease(input={},capability){
  const c=context(capability,'publish'),approval={version:c.g.version,sourceCommit:c.source},files=makeLivePackage(input,capability);
  const token=process.env.RELEASE_TOKEN,adminReadToken=process.env.RELEASE_ADMIN_READ_TOKEN||token;
  check(typeof token==='string'&&token.length>=20&&token.length<=512&&process.env.GITHUB_REPOSITORY===repo&&process.env.GITHUB_REF==='refs/heads/main'&&process.env.GITHUB_EVENT_NAME==='issue_comment'&&process.env.GITHUB_RUN_ATTEMPT==='1'&&process.env.GITHUB_ACTOR==='Shigey0705'&&process.env.GITHUB_TRIGGERING_ACTOR==='Shigey0705');
  check(typeof adminReadToken==='string'&&adminReadToken.length>=20&&adminReadToken.length<=512);
  async function request(method,url,body,type='application/json',expected=200,credential=token){
    if(method!=='GET')context(capability,'publish');
    const r=await fetch(url,{method,headers:{Authorization:'Bearer '+credential,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2026-03-10',...(body===undefined?{}:{'Content-Type':type})},body,redirect:'error',signal:AbortSignal.timeout(30000)});
    if(r.status!==expected){await r.body?.cancel();throw Error('Release API status '+r.status);}
    const reader=r.body?.getReader();check(reader);let bytes=0;const chunks=[];
    try{for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;check(bytes<=1024*1024);chunks.push(Buffer.from(value));}}finally{await reader.cancel().catch(()=>{});}
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  }
  const get=p=>request('GET',api+p);
  const immutable=()=>request('GET',api+'/immutable-releases',undefined,'application/json',200,adminReadToken);
  async function verifyDownloads(v,files){
    for(const n of names){
      const first='https://github.com/'+repo+'/releases/download/'+v+'/'+encodeURIComponent(n);
      let r=await fetch(first,{redirect:'manual',signal:AbortSignal.timeout(30000)});
      if([301,302,303,307,308].includes(r.status)){const u=new URL(r.headers.get('location')||'invalid',first);check(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&['release-assets.githubusercontent.com','objects.githubusercontent.com'].includes(u.hostname));await r.body?.cancel();r=await fetch(u.href,{redirect:'error',signal:AbortSignal.timeout(30000)});}
      check(r.status===200&&r.body);const h=createHash('sha256');let size=0;const reader=r.body.getReader();
      try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;check(size<=files[n].length);h.update(value);}}finally{await reader.cancel().catch(()=>{});}
      check(size===files[n].length&&h.digest('hex')===sha(files[n]));
    }
  }
  const post=(p,b)=>request('POST',api+p,JSON.stringify(b),'application/json',201);
  const verifyTag=async(v,s)=>{const r=await get('/git/ref/tags/'+v);check(r.ref==='refs/tags/'+v&&r.object?.type==='commit'&&r.object.sha===s);};
  const ops={
    preflight:async(v,s)=>{await recheckPublication(capability);const r=await get('');check(r.full_name===repo&&r.private===false);const imm=await immutable();check(imm.enabled===true);check((await get('/branches/main')).commit?.sha===c.source);check((await get('/git/commits/'+s)).sha===s);const list=await get('/releases?per_page=100');check(Array.isArray(list)&&list.length<100&&list.every(x=>x.tag_name!==v));},
    reserveTag:async(v,s)=>{const r=await post('/git/refs',{ref:'refs/tags/'+v,sha:s});check(r.ref==='refs/tags/'+v&&r.object?.sha===s);},
    createDraft:(v,s)=>post('/releases',{tag_name:v,target_commitish:s,name:v,draft:true,prerelease:false,body:'Approved offline grading application. See included notices and checksums.'}),
    upload:(i,n,b)=>request('POST',upload+'/releases/'+i+'/assets?name='+encodeURIComponent(n),b,'application/octet-stream',201),
    getRelease:i=>get('/releases/'+i),verifyTag,
    verifyAuthorization:async()=>{await recheckPublication(capability);check((await get('/branches/main')).commit?.sha===c.source);check((await immutable()).enabled===true);},
    publish:i=>request('PATCH',api+'/releases/'+i,JSON.stringify({draft:false,make_latest:'true'})),verifyDownloads
  };
  return transaction(approval,files,ops);
}
