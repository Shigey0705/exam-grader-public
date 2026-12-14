// CI only: collect notices and compare available source-map content with exact upstream-lock candidates.
// These are not installed or executed. SHA-1 entries are historical lock evidence, not modern trust anchors.
import {readFileSync,writeFileSync,mkdirSync,readdirSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {verifyCandidateTarball} from './audit-candidate-pins.mjs';
import {compareModules,verifyTaggedJsZip} from './audit-jszip-modules.mjs';
import {auditFontData} from './audit-font-data.mjs';
import {fontProjection} from './audit-final-evidence.mjs';
const root=process.argv[2];assert.ok(root);
const dir=join(root,'license-candidates');mkdirSync(dir,{recursive:true});
const pins=[
 ['@pdf-lib/standard-fonts','1.0.0','sha512-hU30BK9IUN/su0Mn9VdlVKsWBS6GyhVfqjwl1FjZN4TxP6cCw0jP2w7V3Hf5uX7M0AZJ16vey9yE0ny7Sa59ZA=='],
 ['@pdf-lib/upng','1.0.1','sha512-dQK2FUMQtowVP00mtIksrlZhdFXQZPC+taih1q4CvPZ5vqdxR/LKBaFg0oAfzd1GlHZXXSPdQfzQnt+ViGvEIQ=='],
 ['pako','1.0.10','sha512-0DTvPVU3ed8+HNXOu5Bs+o//Mbdj9VNQMUOe9oKCwh8l0GNwpTDMKCWbRjgtD291AWnkAgkqA/LOnQS8AmS1tw=='],
 ['pako','1.0.11','sha512-4hLB8Py4zZce5s4yd9XzopqwVv/yGNhV1Bl8NTmCq1763HeK2+EwVTv+leGeL13Dnh2wfbqowVPXCIO0z4taYw=='],
 ['tslib','1.11.1','sha512-aZW88SY8kQbU7gpV19lN24LtXh/yD4ZZg6qieAJDDg+YBsJcSmLGK9QpnUjAKVG/xefmvJGd1WUmfpT/g6AJGA=='],
 ['pako','1.0.5','sha1-0iBd/ludqK95fnwWPbTR+E5GALw='],
 ['lie','3.3.0','sha512-UaiMJzeWRlEujzAuw5LokY1L5ecNQYZKfmyZ9L7wDHb/p5etKaxXhohBcrw0EYby+G/NA52vRSN4N39dxHAIwQ=='],
 ['immediate','3.0.6','sha1-nbHb0Pr43m++D13V5Wu2BigN5ps='],
 ['setimmediate','1.0.5','sha1-KQy7Iy4waULX1+qbg3Mqt4VvgoU='],
];
const sha=b=>createHash('sha256').update(b).digest('hex');
const records=[],notices=['Third-party candidate notices — upstream tagged lockfile evidence, not a complete license determination.',
 'pdf-lib v1.17.1: https://github.com/Hopding/pdf-lib/blob/v1.17.1/yarn.lock',
 'JSZip v3.10.1: https://github.com/Stuk/jszip/blob/v3.10.1/package-lock.json'];
const locations=new Map();
for(const [name,version,pin] of pins){
 const spec=name+'@'+version,where=join(dir,name.replaceAll('/','-')+'-'+version);mkdirSync(where,{recursive:true});
 const m=JSON.parse(execFileSync('npm',['pack',spec,'--ignore-scripts','--json','--pack-destination',where],{encoding:'utf8',timeout:45000}))[0];
 assert.equal(m.name,name);assert.equal(m.version,version);assert.ok(!m.filename.includes('/')&&!m.filename.includes('\\'));
 const tar=join(where,m.filename),bytes=readFileSync(tar),alg=pin.split('-')[0];
 assert.equal(alg+'-'+createHash(alg).update(bytes).digest('base64'),pin,'upstream lock integrity mismatch '+spec);
 assert.equal('sha512-'+createHash('sha512').update(bytes).digest('base64'),m.integrity,'registry integrity mismatch '+spec);
 verifyCandidateTarball(spec,bytes);
 const rawEntries=execFileSync('tar',['-tzf',tar],{encoding:'utf8',timeout:10000}).trimEnd().split('\n').filter(Boolean);
 const roots=new Set(),memberNames=new Map();
 for(const raw of rawEntries){
   const normalized=raw.replace(/^\.\//,'').replace(/\/$/,'');
   if(normalized==='.'||normalized==='')continue;
   const parts=normalized.split('/');
   assert.ok(!raw.startsWith('/')&&!raw.includes('\\')&&!/[\x00-\x1f\x7f]/.test(raw)&&parts.every(p=>p&&p!=='.'&&p!=='..'),'unsafe archive member '+JSON.stringify(raw));
   roots.add(parts[0]);if(parts.length===1)continue;
   const relative=parts.slice(1).join('/');
   assert.ok(!memberNames.has(relative),'duplicate archive member '+relative);
   memberNames.set(relative,raw);
 }
 assert.equal(roots.size,1,'archive must have a single root');
 const entries=[...memberNames.keys()].map(p=>'package/'+p);
 const read=(path)=>{const member=memberNames.get(path);assert.ok(member,'missing member '+path);return execFileSync('tar',['-xOzf',tar,'--',member],{timeout:10000,maxBuffer:8*1024*1024});};
 locations.set(spec,{read,entries:new Set(entries)});
 const meta=JSON.parse(read('package.json').toString('utf8'));
 assert.equal(meta.name,name);assert.equal(meta.version,version);
 const found=entries.filter(n=>/\/(?:licen[cs]e|copying|notice|copyright)[^/]*$/i.test(n)&&!n.endsWith('/'));
 const item={spec,lockIntegrity:pin,tarSha256:sha(bytes),registryIntegrity:m.integrity,license:meta.license??null,notices:[]};
 notices.push('\n'+spec+' — '+JSON.stringify(meta.license??'unknown')+'\nLock integrity: '+pin+'\nPackage SHA-256: '+item.tarSha256);
 for(const path of found){const data=read(path.slice('package/'.length));item.notices.push({path,sha256:sha(data)});notices.push(path+'\n'+data.toString('utf8'));}
 if(!found.length)notices.push('NOTICE TEXT NOT FOUND — UNRESOLVED');
 records.push(item);
 console.log('LICENSE CANDIDATE',JSON.stringify(item));
}
const map=JSON.parse(readFileSync(join(root,'pdf-lib/dist/pdf-lib.min.js.map'),'utf8'));
const sourceMatches=[];
for(let i=0;i<map.sources.length;i++){
 const source=map.sources[i];let spec,path;
 const nested=source.match(/node_modules\/@pdf-lib\/(?:standard-fonts|upng)\/node_modules\/pako\/(.+)$/);
 if(nested){spec='pako@1.0.10';path=nested[1];}
 else{
  const match=source.match(/node_modules\/(@pdf-lib\/standard-fonts|@pdf-lib\/upng|pako|tslib)\/(.+)$/);
  if(!match)continue;
  const versions={'@pdf-lib/standard-fonts':'1.0.0','@pdf-lib/upng':'1.0.1',pako:'1.0.11',tslib:'1.11.1'};
  spec=match[1]+'@'+versions[match[1]];path=match[2];
 }
 const loc=locations.get(spec),candidate=loc?.entries.has('package/'+path)?loc.read(path):null;
 const actual=typeof map.sourcesContent?.[i]==='string'?Buffer.from(map.sourcesContent[i]):null;
 sourceMatches.push({source,spec,path,exact:Boolean(candidate&&actual&&candidate.equals(actual)),candidateSha256:candidate?sha(candidate):null,mapSha256:actual?sha(actual):null});
}
const jszip=readFileSync(join(root,'jszip/dist/jszip.min.js'));
const blob=createHash('sha1').update('blob '+jszip.length+'\0').update(jszip).digest('hex');
const jszipTagMatch=blob==='ff4cfd5e8fdc49176c2d1d409afa897f40be01f4';
const unminified=readFileSync(join(root,'jszip/dist/jszip.js'));
verifyTaggedJsZip(unminified);
const jszipModules=compareModules(unminified.toString('utf8'),(spec,path)=>{
  const loc=locations.get(spec);
  return loc?.entries.has('package/'+path)?loc.read(path):null;
});
const fontLoc=locations.get('@pdf-lib/standard-fonts@1.0.0');
const fontProjections=[];
const fontData=auditFontData(readFileSync(join(root,'pdf-lib/dist/pdf-lib.min.js'),'utf8'),path=>fontLoc?.entries.has('package/'+path)?fontLoc.read(path):null,(name,obj)=>fontProjections.push(...fontProjection(name,obj)));
const report={records,sourceMatches,jszipTagBlob:blob,jszipTagMatch,jszipModules,fontData,fontProjections,completeLicenseAudit:false};
writeFileSync(join(root,'license-candidates-report.json'),JSON.stringify(report,null,2)+'\n');
writeFileSync(join(root,'audit-candidate-notices.txt'),notices.join('\n\n')+'\n');
console.log('PDF-LIB MAP EXACT MATCHES',sourceMatches.filter(m=>m.exact).length,'/',sourceMatches.length);
for(const m of sourceMatches.filter(m=>!m.exact))console.log('UNRESOLVED MAP SOURCE',JSON.stringify(m));
console.log('JSZIP TAG DIST BLOB MATCH',jszipTagMatch,blob);
console.log('LICENSE AUDIT REMAINS OPEN: source-map matching is not a reproducible-build or legal review.');
