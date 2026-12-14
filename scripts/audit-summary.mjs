import assert from 'node:assert/strict';
import {summarizeModules} from './audit-jszip-modules.mjs';
import {summarizeFontData} from './audit-font-data.mjs';
import {supplementalSummary,requireProjectionConsistency} from './audit-final-evidence.mjs';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const specs=['@pdf-lib/standard-fonts@1.0.0','@pdf-lib/upng@1.0.1','pako@1.0.10','pako@1.0.11','tslib@1.11.1','pako@1.0.5','lie@3.3.0','immediate@3.0.6','setimmediate@1.0.5'];
const paths=['pdfjs-dist/build/pdf.mjs','pdfjs-dist/build/pdf.worker.mjs','pdf-lib/dist/pdf-lib.min.js','jszip/dist/jszip.min.js'];
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const count=v=>Number.isSafeInteger(v)&&v>=0&&v<=100000;
export function safeSummary(r){
  assert.ok(r&&r.completeLicenseAudit===false&&hex(r.htmlSha256));
  const u=r.upstreamAssets,p=r.provenance;
  assert.ok(u&&u.matched===185&&u.cmaps===168&&u.fonts===14&&u.notices===3);
  assert.ok(p&&p.completeLicenseAudit===false&&p.jszipTagMatch===true&&p.jszipTagBlob==='ff4cfd5e8fdc49176c2d1d409afa897f40be01f4');
  assert.ok(Array.isArray(p.records)&&p.records.length===specs.length&&Array.isArray(p.sourceMatches)&&count(p.sourceMatches.length));
  const candidates=specs.map(spec=>{
    const rows=p.records.filter(x=>x.spec===spec);assert.equal(rows.length,1);
    const a=rows[0];assert.ok(hex(a.tarSha256)&&Array.isArray(a.notices)&&count(a.notices.length));
    assert.ok(a.notices.every(n=>hex(n.sha256)));
    const matches=p.sourceMatches.filter(x=>x.spec===spec);
    assert.ok(matches.every(x=>typeof x.exact==='boolean'));
    return {spec,tarSha256:a.tarSha256,noticeCount:a.notices.length,compared:matches.length,exact:matches.filter(x=>x.exact).length};
  });
  assert.equal(candidates.reduce((n,x)=>n+x.compared,0),p.sourceMatches.length);
  assert.ok(Array.isArray(r.maps)&&r.maps.length===paths.length);
  const maps=paths.map(path=>{
    const rows=r.maps.filter(x=>x.path===path);assert.equal(rows.length,1);
    const m=rows[0];
    if(m.status==='missing; unresolved'){assert.ok(m.sources===undefined);return {path,present:false};}
    assert.ok(Array.isArray(m.sources)&&count(m.sources.length)&&m.count===m.sources.length&&Array.isArray(m.external)&&count(m.external.length)&&m.external.length<=m.sources.length);
    return {path,present:true,sourceCount:m.sources.length,externalCount:m.external.length};
  });
  const jszipModules=summarizeModules(p.jszipModules);
  const fontData=summarizeFontData(p.fontData);
  return {schemaVersion:3,fontData,status:'R1_OPEN',htmlSha256:r.htmlSha256,upstream:{matched:185,cmaps:168,fonts:14,notices:3},jszipTagMatch:true,jszipModules,candidates,maps};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{const report=JSON.parse(readFileSync('dist/bundle-inventory.json','utf8'));
    console.log('R1_SAFE_SUMMARY '+JSON.stringify(safeSummary(report)));
    const supplement=supplementalSummary(report.supplement);
    console.log('R1_R3_SUPPLEMENT '+JSON.stringify(supplement));
    requireProjectionConsistency(supplement);
  }
  catch{console.error('R1 summary validation failed');process.exitCode=1;}
}
