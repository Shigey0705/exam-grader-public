// Exact preview payload inventory. This is not a license-compliance decision.
import {readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
export const BUNDLES=Object.freeze({pdfjs:'pdfjs-dist/build/pdf.mjs',worker:'pdfjs-dist/build/pdf.worker.mjs',pdflib:'pdf-lib/dist/pdf-lib.min.js',jszip:'jszip/dist/jszip.min.js'});
const exact=(obj,keys)=>obj!==null&&typeof obj==='object'&&Object.getPrototypeOf(obj)===Object.prototype&&Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k));
export function expectedAssetPaths(root){
  const assets=[];
  for(const dir of ['cmaps','standard_fonts']){
    const entries=readdirSync(join(root,'pdfjs-dist',dir),{withFileTypes:true});
    const selected=entries.filter(e=>dir==='cmaps'?e.name.endsWith('.bcmap'):/\.(pfb|ttf|otf)$/i.test(e.name));
    assert.ok(selected.length>0,'empty asset category '+dir);
    for(const e of selected){
      assert.ok(e.isFile(),'non-regular asset '+dir+'/'+e.name);
      assets.push(dir+'/'+e.name);
    }
  }
  assert.ok(assets.includes('cmaps/UniJIS-UTF16-H.bcmap'),'missing Japanese CMap');
  return assets.sort();
}
export function auditPayload(root,payload){
  assert.ok(exact(payload,[...Object.keys(BUNDLES),'assets']),'unexpected or missing bundle keys');
  const assets=expectedAssetPaths(root);
  assert.ok(exact(payload.assets,assets),'unexpected or missing embedded assets');
  const inventory=[];
  const check=(path,encoded)=>{
    assert.equal(typeof encoded,'string','invalid embedded value '+path);
    const actual=Buffer.from(encoded,'base64');
    assert.ok(actual.length>0&&actual.toString('base64')===encoded,'invalid or noncanonical base64 '+path);
    const original=readFileSync(join(root,path));
    assert.ok(actual.equals(original),'embedded bytes differ '+path);
    inventory.push({path,bytes:actual.length,sha256:createHash('sha256').update(actual).digest('hex')});
  };
  for(const [key,path] of Object.entries(BUNDLES))check(path,payload[key]);
  for(const path of assets)check('pdfjs-dist/'+path,payload.assets[path]);
  return inventory;
}
