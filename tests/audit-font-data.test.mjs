import test from 'node:test';
import assert from 'node:assert/strict';
import {deflateSync} from 'node:zlib';
import {fontNames,auditFontData,summarizeFontData} from '../scripts/audit-font-data.mjs';
const encode=obj=>Buffer.from(JSON.stringify(deflateSync(Buffer.from(JSON.stringify(obj),'latin1')).toString('base64')));
function fixture(){
  const files=new Map();
  for(const name of fontNames)files.set('es/'+name+'.compressed.json',encode({FontName:name,CharMetrics:[{WX:1}],Notice:'Copyright Adobe Systems synthetic'}));
  files.set('es/all-encodings.compressed.json',encode({symbol:{},zapfdingbats:{},win1252:{}}));
  return {files,bundle:[...files.values()].join(';'),read:p=>files.get(p)??null};
}
const run=f=>auditFontData(f.bundle,f.read);
test('all 15 synthetic payloads located and 14 notice markers',()=>assert.deepEqual(summarizeFontData(run(fixture())),{expected:15,found:15,embedded:15,fontNoticeMarkers:14}));
test('missing payload stays unresolved',()=>{const f=fixture();f.files.delete('es/Courier.compressed.json');assert.equal(summarizeFontData(run(f)).found,14);});
test('missing literal stays unresolved',()=>{const f=fixture();f.bundle='';assert.equal(summarizeFontData(run(f)).embedded,0);});
test('missing notice marker stays unresolved',()=>{const f=fixture();f.files.set('es/Courier.compressed.json',encode({FontName:'Courier',CharMetrics:[{}]}));assert.equal(summarizeFontData(run(f)).fontNoticeMarkers,13);});
test('inconsistent copies rejected',()=>{const f=fixture();f.files.set('lib/Courier.compressed.json',encode({FontName:'Courier',CharMetrics:[{}]}));assert.throws(()=>run(f),/disagree/);});
test('noncanonical base64 rejected',()=>{const f=fixture();f.files.set('es/Courier.compressed.json',Buffer.from('"invalid!"'));assert.throws(()=>run(f),/base64/);});
test('wrong font rejected',()=>{const f=fixture();f.files.set('es/Courier.compressed.json',encode({FontName:'Other',CharMetrics:[{}]}));assert.throws(()=>run(f),/identity/);});
test('missing encoding group rejected',()=>{const f=fixture();f.files.set('es/all-encodings.compressed.json',encode({symbol:{}}));assert.throws(()=>run(f),/groups/);});
test('inflation limit enforced',()=>{const f=fixture();f.files.set('es/Courier.compressed.json',encode({data:'x'.repeat(3*1024*1024)}));assert.throws(()=>run(f));});
test('duplicate summary row rejected',()=>{const r=run(fixture());r[1]=r[0];assert.throws(()=>summarizeFontData(r));});
test('inconsistent flags rejected',()=>{const r=run(fixture());r[0].found=false;assert.throws(()=>summarizeFontData(r));});
test('summary omits arbitrary raw fields',()=>{const r=run(fixture());r[0].raw='SYNTHETIC SECRET';assert.ok(!JSON.stringify(summarizeFontData(r)).includes('SECRET'));});
