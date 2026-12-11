import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {BUNDLES,expectedAssetPaths,auditPayload} from '../scripts/audit-inventory.mjs';
const files=['cmaps/UniJIS-UTF16-H.bcmap','cmaps/Other.bcmap','standard_fonts/A.pfb','standard_fonts/B.ttf','standard_fonts/C.OTF'];
function fixture(t){
  const root=mkdtempSync(join(tmpdir(),'synthetic-inventory-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const put=(path,value)=>{const p=join(root,path);mkdirSync(dirname(p),{recursive:true});writeFileSync(p,value);return Buffer.from(value).toString('base64');};
  const payload=Object.fromEntries(Object.entries(BUNDLES).map(([k,p])=>[k,put(p,'synthetic '+p)]));
  payload.assets=Object.fromEntries(files.map(p=>[p,put('pdfjs-dist/'+p,'synthetic '+p)]));
  put('pdfjs-dist/cmaps/LICENSE','synthetic license');
  put('pdfjs-dist/standard_fonts/README','synthetic readme');
  return {root,payload,put};
}
test('all expected files, exact bytes and digest',t=>{const {root,payload}=fixture(t);assert.deepEqual(expectedAssetPaths(root),files.slice().sort());const inventory=auditPayload(root,payload);assert.equal(inventory.length,9);for(const item of inventory){const b=Buffer.from('synthetic '+(item.path.startsWith('pdfjs-dist/cmaps/')||item.path.startsWith('pdfjs-dist/standard_fonts/')?item.path.slice('pdfjs-dist/'.length):item.path));assert.equal(item.bytes,b.length);assert.equal(item.sha256,createHash('sha256').update(b).digest('hex'));}});
for(const [name,mutate] of [
  ['missing bundle',f=>delete f.payload.worker],['extra bundle',f=>f.payload.extra='eA=='],['missing assets',f=>delete f.payload.assets],['empty assets',f=>f.payload.assets={}],['missing CMap',f=>delete f.payload.assets['cmaps/Other.bcmap']],['missing font',f=>delete f.payload.assets['standard_fonts/A.pfb']],['extra asset',f=>f.payload.assets['cmaps/Unexpected.bcmap']='eA=='],['path traversal',f=>f.payload.assets['../outside']='eA=='],['embedded bytes changed',f=>f.payload.pdfjs='eA=='],['asset bytes changed',f=>f.payload.assets['cmaps/Other.bcmap']='eA=='],['noncanonical base64',f=>f.payload.pdfjs+='\n'],['empty base64',f=>f.payload.pdfjs=''],['nonstring value',f=>f.payload.pdfjs=123],['missing Japanese original',f=>rmSync(join(f.root,'pdfjs-dist/cmaps/UniJIS-UTF16-H.bcmap'))],['empty original category',f=>{for(const p of files.filter(p=>p.startsWith('standard_fonts/')))rmSync(join(f.root,'pdfjs-dist',p));}],['unexpected original asset',f=>f.put('pdfjs-dist/standard_fonts/Extra.ttf','synthetic extra')],['nonregular original asset',f=>{const p=join(f.root,'pdfjs-dist/standard_fonts/A.pfb');rmSync(p);symlinkSync('B.ttf',p);}],['missing original bundle',f=>rmSync(join(f.root,BUNDLES.worker))]
])test(name+' rejected',t=>{const f=fixture(t);mutate(f);assert.throws(()=>auditPayload(f.root,f.payload));});
