import test from 'node:test';
import assert from 'node:assert/strict';
import {fontProjection,classifyWorkerMap,supplementalSummary,requireProjectionConsistency} from '../scripts/audit-final-evidence.mjs';
const h='a'.repeat(64);
const fixture=()=>({completeLicenseAudit:false,fontProjections:[],workerExternal:[]});
test('projection mismatch cannot be treated as matched',()=>{
  const r=fontProjection('Courier',{FontName:'Courier',CharMetrics:[{N:'synthetic',WX:1}],KernPairs:[]});
  assert.equal(r.length,1);assert.equal(r[0].match,false);assert.match(r[0].sha256,/^[a-f0-9]{64}$/);
});
test('mapping projection deterministic numeric ordering',()=>{
  const obj={win1252:{100:[2,'b'],50:[1,'a']},symbol:{},zapfdingbats:{}};
  const x=fontProjection('all-encodings',obj),y=fontProjection('all-encodings',{...obj,win1252:{50:[1,'a'],100:[2,'b']}});
  assert.deepEqual(x,y);assert.ok(x.every(r=>!r.match));
});
test('invalid glyph or mapping rejected',()=>{
  assert.throws(()=>fontProjection('Courier',{FontName:'Courier',CharMetrics:[{N:'x',WX:NaN}],KernPairs:[]}));
  assert.throws(()=>fontProjection('all-encodings',{win1252:{'01':[1,'x']},symbol:{},zapfdingbats:{}}));
  assert.throws(()=>fontProjection('unknown',{}));
});
test('worker categories and hashed-only source evidence',()=>{
  const rows=classifyWorkerMap({sources:['webpack://./src/core/test.js','webpack://./external/qcms/qcms.js','webpack://./external/brotli.js','webpack://./external/jbig2/jbig2.js','webpack://./external/openjpeg/openjpeg.js','webpack://./external/unknown.js'],sourcesContent:[null,'synthetic-q',null,'synthetic-j','synthetic-o','synthetic-x']});
  assert.deepEqual(rows.map(x=>x.category),['qcms','brotli','jbig2','openjpeg','unclassified']);
  assert.equal(rows[1].contentSha256,null);
  const s=supplementalSummary({...fixture(),workerExternal:rows});
  assert.equal(s.worker.found,5);assert.equal(s.worker.contentHashed,4);
  assert.ok(!JSON.stringify(s).includes('webpack://'));assert.ok(!JSON.stringify(s).includes('synthetic-q'));
});
test('duplicate worker source refused',()=>assert.throws(()=>classifyWorkerMap({sources:['external/qcms.js','external/qcms.js']})));
test('unrecognized and ambiguous path are not silently assigned',()=>{
  assert.deepEqual(classifyWorkerMap({sources:['external/qcms-brotli.js','external/qcms_fake.js','external/other.js']}).map(x=>x.category),['unclassified','qcms','unclassified']);
});
test('incomplete evidence stays OPEN and missing projections fail',()=>{
  const s=supplementalSummary(fixture());assert.equal(s.status,'R1_R3_OPEN');assert.equal(s.liberationSource,'NOT_VERIFIED');assert.equal(s.jszipReplay,'NOT_RUN');assert.equal(s.vulnerabilityCoverage,'INCOMPLETE');assert.throws(()=>requireProjectionConsistency(s));
});
test('bad projection metadata rejected',()=>{
  assert.throws(()=>supplementalSummary({...fixture(),fontProjections:[{name:'unexpected',sha256:h,match:true}]}));
  assert.throws(()=>supplementalSummary({...fixture(),fontProjections:[{name:'Courier',sha256:h,match:true},{name:'Courier',sha256:h,match:true}]}));
});
test('supplement never leaks untrusted extra fields',()=>{
  const s=supplementalSummary({...fixture(),workerExternal:[{category:'qcms',pathSha256:h,contentSha256:null,raw:'never-output'}]});
  assert.ok(!JSON.stringify(s).includes('never-output'));
});
test('consistency requires all measured comparisons and expected count',()=>{
  const s={afm:{expected:14,compared:14,matched:14},encodings:{expected:3,compared:3,matched:3},worker:{expected:6,found:6}};
  requireProjectionConsistency(s);
  assert.throws(()=>requireProjectionConsistency({...s,afm:{...s.afm,matched:13}}));
  assert.throws(()=>requireProjectionConsistency({...s,worker:{expected:6,found:5}}));
});
