import test from 'node:test';
import assert from 'node:assert/strict';
import {fontNames} from '../scripts/audit-font-data.mjs';
import {modulePins} from '../scripts/audit-jszip-modules.mjs';
import {safeSummary} from '../scripts/audit-summary.mjs';
const specs=['@pdf-lib/standard-fonts@1.0.0','@pdf-lib/upng@1.0.1','pako@1.0.10','pako@1.0.11','tslib@1.11.1','pako@1.0.5','lie@3.3.0','immediate@3.0.6','setimmediate@1.0.5'];
const paths=['pdfjs-dist/build/pdf.mjs','pdfjs-dist/build/pdf.worker.mjs','pdf-lib/dist/pdf-lib.min.js','jszip/dist/jszip.min.js'];
const fixture=()=>({completeLicenseAudit:false,htmlSha256:'a'.repeat(64),upstreamAssets:{matched:185,cmaps:168,fonts:14,notices:3},provenance:{completeLicenseAudit:false,jszipTagMatch:true,jszipTagBlob:'ff4cfd5e8fdc49176c2d1d409afa897f40be01f4',fontData:[...fontNames,'all-encodings'].map(name=>({name,found:false,embedded:false,notice:false})),jszipModules:modulePins.map(({id,spec})=>({id,spec,normalizedMatch:false})),records:specs.map(spec=>({spec,tarSha256:'b'.repeat(64),notices:[{sha256:'c'.repeat(64),path:'SYNTHETIC PRIVATE TEXT'}]})),sourceMatches:[{spec:specs[0],exact:true,source:'SYNTHETIC PRIVATE TEXT'},{spec:specs[0],exact:false}]},maps:paths.map((path,i)=>i===3?{path,status:'missing; unresolved'}:{path,count:1,sources:['SYNTHETIC PRIVATE TEXT'],external:[]}),private:'SYNTHETIC PRIVATE TEXT'});
test('allowlisted summary, counts, no raw fields',()=>{const s=safeSummary(fixture());assert.equal(s.status,'R1_OPEN');assert.equal(s.upstream.matched,185);assert.equal(s.candidates[0].exact,1);assert.equal(s.candidates[0].compared,2);assert.equal(s.maps[3].present,false);assert.ok(!JSON.stringify(s).includes('SYNTHETIC PRIVATE TEXT'));});
for(const [name,change] of [
 ['wrong digest',r=>r.htmlSha256='secret'],['not OPEN',r=>r.completeLicenseAudit=true],['partial assets',r=>r.upstreamAssets.matched=184],['bad JSZip',r=>r.provenance.jszipTagMatch=false],['missing candidate',r=>r.provenance.records.pop()],['duplicate candidate',r=>r.provenance.records[1]=r.provenance.records[0]],['unknown candidate',r=>r.provenance.records[0].spec='unknown'],['bad tar hash',r=>r.provenance.records[0].tarSha256='private'],['bad notice hash',r=>r.provenance.records[0].notices[0].sha256='private'],['unknown source spec',r=>r.provenance.sourceMatches[0].spec='other'],['invalid match status',r=>r.provenance.sourceMatches[0].exact='true'],['missing map',r=>r.maps.pop()],['map count mismatch',r=>r.maps[0].count=2],['unexpected map path',r=>r.maps[0].path='private'],['extra external counts',r=>r.maps[0].external=['x','y']]
])test(name+' rejected',()=>{const r=fixture();change(r);assert.throws(()=>safeSummary(r));});
test('missing notices remain visible as zero',()=>{const r=fixture();r.provenance.records[0].notices=[];assert.equal(safeSummary(r).candidates[0].noticeCount,0);});

test('JSZip module summary uses fixed identifiers and counts',()=>{const r=fixture();r.provenance.jszipModules[0].normalizedMatch=true;const s=safeSummary(r);assert.equal(s.schemaVersion,3);assert.equal(s.jszipModules.reduce((a,x)=>a+x.compared,0),19);assert.equal(s.jszipModules[0].normalizedMatches,1);});
test('missing JSZip module evidence rejected',()=>{const r=fixture();delete r.provenance.jszipModules;assert.throws(()=>safeSummary(r));});

test('font evidence summary is required',()=>{const r=fixture();delete r.provenance.fontData;assert.throws(()=>safeSummary(r));});
test('font evidence remains unresolved when missing',()=>assert.deepEqual(safeSummary(fixture()).fontData,{expected:15,found:0,embedded:0,fontNoticeMarkers:0}));
