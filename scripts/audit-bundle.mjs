// Exact inventory of the bytes inside the generated HTML; source maps are evidence, not a complete SBOM.
import {readFileSync,readdirSync,existsSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const root=process.argv[2];
const html=readFileSync('dist/index.html','utf8');
const start=html.indexOf('const embedded = '),end=html.indexOf(';\n',start);
assert.ok(start>=0&&end>start);
const payload=JSON.parse(html.slice(start+'const embedded = '.length,end));
const sha=b=>createHash('sha256').update(b).digest('hex');
const inventory=[];
function check(path,base64){
  const actual=Buffer.from(base64,'base64'),original=readFileSync(join(root,path));
  assert.ok(actual.equals(original),'embedded bytes differ '+path);
  inventory.push({path,bytes:actual.length,sha256:sha(actual)});
}
const bundles={'pdfjs-dist/build/pdf.mjs':payload.pdfjs,'pdfjs-dist/build/pdf.worker.mjs':payload.worker,'pdf-lib/dist/pdf-lib.min.js':payload.pdflib,'jszip/dist/jszip.min.js':payload.jszip};
for(const [path,b64] of Object.entries(bundles))check(path,b64);
for(const [path,b64] of Object.entries(payload.assets))check('pdfjs-dist/'+path,b64);
const notices=['pdfjs-dist/LICENSE','pdf-lib/LICENSE.md','jszip/LICENSE.markdown'];
for(const dir of ['cmaps','standard_fonts'])for(const n of readdirSync(join(root,'pdfjs-dist',dir)))if(/^(license|notice|copying)/i.test(n))notices.push('pdfjs-dist/'+dir+'/'+n);
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
for(const p of notices){const bytes=readFileSync(join(root,p));assert.ok(html.includes(escape(bytes.toString('utf8'))),'missing notice '+p);inventory.push({path:p,bytes:bytes.length,sha256:sha(bytes),notice:true});}
const extraNotices=[['licenses/pdfjs-external-notices.txt','licenses/pdfjs-external-notices.txt'],['audit-candidate-notices.txt',join(root,'audit-candidate-notices.txt')]];
for(const [path,file] of extraNotices){const bytes=readFileSync(file);assert.ok(html.includes(escape(bytes.toString('utf8'))),'missing supplemental notice '+path);inventory.push({path,bytes:bytes.length,sha256:sha(bytes),notice:true});}
const provenance=JSON.parse(readFileSync(join(root,'license-candidates-report.json'),'utf8'));
const packages=['pdfjs-dist','pdf-lib','jszip'].map(name=>{const p=JSON.parse(readFileSync(join(root,name,'package.json'),'utf8'));return {name,version:p.version,license:p.license,dependencies:p.dependencies||{},optionalDependencies:p.optionalDependencies||{}};});
const maps=[];
for(const path of Object.keys(bundles)){
  const mapPath=join(root,path+'.map');
  if(!existsSync(mapPath)){maps.push({path,status:'missing; unresolved'});continue;}
  const m=JSON.parse(readFileSync(mapPath,'utf8'));
  const sources=m.sources||[],external=sources.filter(s=>/node_modules|vendor|third_party|external|pako|upng|tslib|standard.font/i.test(s));
  maps.push({path,count:sources.length,external});
}
const report={htmlSha256:sha(Buffer.from(html)),inventory,packages,maps,provenance,completeLicenseAudit:false};
writeFileSync('dist/bundle-inventory.json',JSON.stringify(report,null,2)+'\n');
for(const x of inventory)console.log('BUNDLE',x.path,x.bytes,x.sha256);
console.log('PACKAGE METADATA',JSON.stringify(packages));
for(const m of maps)console.log('MAP EVIDENCE',JSON.stringify(m));
console.log('Bundle inventory: PASS; exact embedded files='+Object.keys(bundles).length+' assets='+Object.keys(payload.assets).length+' notices='+String(notices.length+extraNotices.length)+'; dependency provenance and legal review remain OPEN');
