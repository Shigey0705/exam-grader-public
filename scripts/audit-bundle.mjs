// Exact inventory of the bytes inside the generated HTML; source maps are evidence, not a complete SBOM.
import {readFileSync,readdirSync,existsSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {BUNDLES,auditPayload} from './audit-inventory.mjs';
import {verifyUpstreamAssets} from './audit-upstream-assets.mjs';
import {classifyWorkerMap} from './audit-final-evidence.mjs';
const root=process.argv[2];
const html=readFileSync('dist/index.html','utf8');
const start=html.indexOf('const embedded = '),end=html.indexOf(';\n',start);
assert.ok(start>=0&&end>start);
const payload=JSON.parse(html.slice(start+'const embedded = '.length,end));
const sha=b=>createHash('sha256').update(b).digest('hex');
const inventory=auditPayload(root,payload);
const bundles=Object.values(BUNDLES);
const notices=['pdfjs-dist/LICENSE','pdf-lib/LICENSE.md','jszip/LICENSE.markdown'];
for(const dir of ['cmaps','standard_fonts']){
  const found=readdirSync(join(root,'pdfjs-dist',dir)).sort().filter(n=>/^(license|notice|copying)/i.test(n));
  assert.ok(found.length>0,'missing asset notices '+dir);
  for(const n of found)notices.push('pdfjs-dist/'+dir+'/'+n);
}
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
for(const p of notices){const bytes=readFileSync(join(root,p));assert.ok(bytes.length>0&&html.includes(escape(bytes.toString('utf8'))),'missing or empty notice '+p);inventory.push({path:p,bytes:bytes.length,sha256:sha(bytes),notice:true});}
const extraNotices=[['licenses/standard-fonts-data-notices.txt','licenses/standard-fonts-data-notices.txt'],['licenses/pdfjs-external-notices.txt','licenses/pdfjs-external-notices.txt'],['audit-candidate-notices.txt',join(root,'audit-candidate-notices.txt')]];
for(const [path,file] of extraNotices){const bytes=readFileSync(file);assert.ok(bytes.length>0&&html.includes(escape(bytes.toString('utf8'))),'missing or empty supplemental notice '+path);inventory.push({path,bytes:bytes.length,sha256:sha(bytes),notice:true});}
const upstreamAssets=verifyUpstreamAssets(root,inventory,readFileSync('licenses/pdfjs-assets.tsv','utf8'));
console.log('UPSTREAM ASSET MATCH',JSON.stringify(upstreamAssets));
const provenance=JSON.parse(readFileSync(join(root,'license-candidates-report.json'),'utf8'));
const jszip=readFileSync(join(root,BUNDLES.jszip));
const jszipBlob=createHash('sha1').update('blob '+jszip.length+'\0').update(jszip).digest('hex');
assert.equal(jszipBlob,'ff4cfd5e8fdc49176c2d1d409afa897f40be01f4','JSZip upstream tagged blob mismatch');
assert.equal(provenance.jszipTagBlob,jszipBlob,'JSZip candidate report mismatch');
assert.equal(provenance.jszipTagMatch,true,'JSZip tag match not established');
const packages=['pdfjs-dist','pdf-lib','jszip'].map(name=>{const p=JSON.parse(readFileSync(join(root,name,'package.json'),'utf8'));return {name,version:p.version,license:p.license,dependencies:p.dependencies||{},optionalDependencies:p.optionalDependencies||{}};});
const maps=[];
let workerExternal=[];
for(const path of bundles){
  const mapPath=join(root,path+'.map');
  if(!existsSync(mapPath)){maps.push({path,status:'missing; unresolved'});continue;}
  const m=JSON.parse(readFileSync(mapPath,'utf8'));
  if(path==='pdfjs-dist/build/pdf.worker.mjs')workerExternal=classifyWorkerMap(m);
  const sources=m.sources;
  assert.ok(Array.isArray(sources)&&sources.every(s=>typeof s==='string'),'invalid source map '+path);
  const external=sources.filter(s=>/node_modules|vendor|third_party|external|pako|upng|tslib|standard.font/i.test(s));
  maps.push({path,count:sources.length,sources,external,status:'inventory only; provenance and licenses unresolved'});
}
const report={htmlSha256:sha(Buffer.from(html)),inventory,packages,maps,provenance,upstreamAssets,supplement:{fontProjections:provenance.fontProjections,workerExternal,completeLicenseAudit:false},completeLicenseAudit:false};
writeFileSync('dist/bundle-inventory.json',JSON.stringify(report,null,2)+'\n');
for(const x of inventory)console.log('BUNDLE',x.path,x.bytes,x.sha256);
console.log('PACKAGE METADATA',JSON.stringify(packages));
for(const m of maps)console.log('MAP EVIDENCE',JSON.stringify(m));
console.log('Bundle inventory: PASS; exact embedded files='+bundles.length+' assets='+Object.keys(payload.assets).length+' notices='+String(notices.length+extraNotices.length)+'; dependency provenance and legal review remain OPEN');
