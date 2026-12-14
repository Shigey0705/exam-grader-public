// Supplemental evidence only. Never executes dependency code or grants clearance.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=value=>createHash('sha256').update(JSON.stringify(value),'utf8').digest('hex');
// Projection of the fixed standard-fonts upstream originals:
// 41a6440267de5456042c7bcbac5ec65065e2ef69.
// For AFM: ordered [glyph name,width] pairs and ordered [left,right,kern] triples.
// For mappings: Unicode numeric key order, [Unicode,encoded code,glyph name].
// Only fingerprints/counts are retained; no original data is copied here.
const afm=Object.freeze({
  Courier:['96d0d27497428da6fea63a1e78c02e3c511b3d72ffdf11a5825695416c3874eb',315,0],
  'Courier-Bold':['96d0d27497428da6fea63a1e78c02e3c511b3d72ffdf11a5825695416c3874eb',315,0],
  'Courier-Oblique':['96d0d27497428da6fea63a1e78c02e3c511b3d72ffdf11a5825695416c3874eb',315,0],
  'Courier-BoldOblique':['96d0d27497428da6fea63a1e78c02e3c511b3d72ffdf11a5825695416c3874eb',315,0],
  Helvetica:['9f9f300877fce4240975103e7046695d595b1eb8b2c81c6ff46ef4e8e7d59c7e',315,2705],
  'Helvetica-Bold':['61dc96aabaf8fce1a92a6c6c2f3d54c4a1d3f387f82876c985624bb8b8894a6d',315,2481],
  'Helvetica-Oblique':['9f9f300877fce4240975103e7046695d595b1eb8b2c81c6ff46ef4e8e7d59c7e',315,2705],
  'Helvetica-BoldOblique':['61dc96aabaf8fce1a92a6c6c2f3d54c4a1d3f387f82876c985624bb8b8894a6d',315,2481],
  'Times-Roman':['f05828e316548c942ecff7de09260f2694901f5cc6fb979942397fc81a08a8ac',315,2073],
  'Times-Bold':['aa320ed5b708d54d834932d49b13d48c5bbafb81f74c08fadb4e50046d6b3132',315,2242],
  'Times-Italic':['54d15463ba309ff3487f3f512fa86f7b197172268125dc36841a0d7e841df52a',315,2321],
  'Times-BoldItalic':['822b6575c224e3e190bcb4bf6df60312b18cac42bc4c55ffaaf604523808fda8',315,2038],
  Symbol:['4d0554cad426b3496e9ad4080a0b8d2b46473fe0a13f2163f7a6a3a5bb9ab190',190,0],
  ZapfDingbats:['c0230eb6daa6cf3054303e08676a9b4057bdbf768085a3c7d11ff8a5a68f63ef',202,0],
});
const enc=Object.freeze({
  win1252:['b58bf826b8eba0c2de3d872ff7040b0440fe95093c715f89fef38642c096a29f',218],
  symbol:['871caf2fd5e88e6e8c6c8256d9e5c45bc18dc01ef7130a2596cdb0fab13d4f0f',194],
  zapfdingbats:['962d762f02cdb2428bdfe570fe6524adc7ae293aad1716431dee4d5f0911a662',203],
});
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const glyph=v=>typeof v==='string'&&v.length>0&&v.length<=128;
const integer=v=>Number.isSafeInteger(v)&&v>=0&&v<=0x10ffff;
const groups=['win1252','symbol','zapfdingbats'];
export function fontProjection(name,obj){
  assert.ok(obj&&typeof obj==='object'&&!Array.isArray(obj));
  if(name==='all-encodings'){
    return groups.map(group=>{
      const o=obj[group];assert.ok(o&&typeof o==='object'&&!Array.isArray(o));
      const rows=Object.entries(o).map(([k,v])=>{
        assert.ok(/^(0|[1-9][0-9]*)$/.test(k)&&integer(Number(k))&&Array.isArray(v)&&v.length===2&&integer(v[0])&&v[0]<=255&&glyph(v[1]));
        return [Number(k),v[0],v[1]];
      }).sort((a,b)=>a[0]-b[0]);
      const digest=sha(rows),[pin,count]=enc[group];
      return {name:group,sha256:digest,match:digest===pin&&rows.length===count};
    });
  }
  assert.ok(Object.hasOwn(afm,name)&&obj.FontName===name&&Array.isArray(obj.CharMetrics)&&Array.isArray(obj.KernPairs));
  const widths=obj.CharMetrics.map(m=>{assert.ok(m&&glyph(m.N)&&Number.isFinite(m.WX));return [m.N,m.WX];});
  const kern=obj.KernPairs.map(v=>{assert.ok(Array.isArray(v)&&v.length===3&&glyph(v[0])&&glyph(v[1])&&Number.isFinite(v[2]));return v;});
  const digest=sha([widths,kern]),[pin,w,k]=afm[name];
  return [{name,sha256:digest,match:digest===pin&&widths.length===w&&kern.length===k}];
}
// Classify the exact same external-path predicate as audit-bundle.
// Path matches are hints, not proof of source origin or license.
// Emit fixed categories and hashes only; never raw paths or source text.
const external=/node_modules|vendor|third_party|external|pako|upng|tslib|standard.font/i;
const familyNames=['qcms','brotli','jbig2','openjpeg'];
export function classifyWorkerMap(map){
  assert.ok(map&&Array.isArray(map.sources)&&map.sources.length<=1000);
  const rows=[];
  map.sources.forEach((path,i)=>{
    assert.ok(typeof path==='string'&&path.length<=2048);
    if(!external.test(path))return;
    const normalized=path.replaceAll('\\','/').toLowerCase();
    const categories=familyNames.filter(c=>new RegExp('(?:^|[/_.-])'+c+'(?:$|[/_.-])').test(normalized));
    const content=map.sourcesContent?.[i];
    rows.push({category:categories.length===1?categories[0]:'unclassified',pathSha256:sha(path),contentSha256:typeof content==='string'?sha(content):null});
  });
  assert.ok(rows.length<=1000&&new Set(rows.map(x=>x.pathSha256)).size===rows.length);
  return rows;
}
const expectedNames=[...Object.keys(afm),...groups];
export function supplementalSummary(report){
  assert.ok(report&&report.completeLicenseAudit===false&&Array.isArray(report.fontProjections)&&Array.isArray(report.workerExternal));
  const rows=report.fontProjections;
  assert.ok(rows.length<=expectedNames.length&&new Set(rows.map(x=>x.name)).size===rows.length);
  assert.ok(rows.every(x=>expectedNames.includes(x.name)&&hex(x.sha256)&&typeof x.match==='boolean'));
  const checked=names=>({expected:names.length,compared:rows.filter(r=>names.includes(r.name)).length,matched:rows.filter(r=>names.includes(r.name)&&r.match).length});
  const worker=report.workerExternal;
  assert.ok(worker.length<=1000&&new Set(worker.map(x=>x.pathSha256)).size===worker.length);
  assert.ok(worker.every(x=>[...familyNames,'unclassified'].includes(x.category)&&hex(x.pathSha256)&&(x.contentSha256===null||hex(x.contentSha256))));
  return {schemaVersion:1,status:'R1_R3_OPEN',afm:checked(Object.keys(afm)),encodings:checked(groups),worker:{expected:6,found:worker.length,categories:Object.fromEntries([...familyNames,'unclassified'].map(k=>[k,worker.filter(x=>x.category===k).length])),contentHashed:worker.filter(x=>x.contentSha256!==null).length,rows:worker.map(x=>({category:x.category,pathSha256:x.pathSha256,contentSha256:x.contentSha256}))},liberationSource:'NOT_VERIFIED',jszipReplay:'NOT_RUN',vulnerabilityCoverage:'INCOMPLETE',independentReview:'PENDING'};
}
export function requireProjectionConsistency(s){
  assert.equal(s.afm.compared,s.afm.expected,'AFM projection missing');
  assert.equal(s.afm.matched,s.afm.expected,'AFM projection mismatch');
  assert.equal(s.encodings.compared,s.encodings.expected,'encoding projection missing');
  assert.equal(s.encodings.matched,s.encodings.expected,'encoding projection mismatch');
  assert.equal(s.worker.found,s.worker.expected,'worker external count changed');
  // Unclassified paths stay OPEN. The supplemental check is not legal clearance.
}
