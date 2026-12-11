// Upstream Git blob evidence complements the fixed npm SHA-512; not a legal determination.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const categories=Object.freeze({cmap:168,foxit:10,liberation:4,notice:3});
function classify(path){
  if(/^cmaps\/[A-Za-z0-9_.-]+\.bcmap$/.test(path))return 'cmap';
  if(/^standard_fonts\/Foxit[A-Za-z]+\.pfb$/.test(path))return 'foxit';
  if(/^standard_fonts\/LiberationSans-(?:Regular|Bold|Italic|BoldItalic)\.ttf$/.test(path))return 'liberation';
  if(['cmaps/LICENSE','standard_fonts/LICENSE_FOXIT','standard_fonts/LICENSE_LIBERATION'].includes(path))return 'notice';
  throw Error('Unexpected upstream asset path');
}
export function parseAssetPins(text){
  assert.equal(typeof text,'string');
  assert.ok(text.endsWith('\n')&&!text.includes('\r'),'noncanonical asset table');
  const pins=new Map(),counts={cmap:0,foxit:0,liberation:0,notice:0};
  for(const line of text.slice(0,-1).split('\n')){
    const fields=line.split('\t');assert.equal(fields.length,4,'invalid asset row');
    const [path,blob,size,category]=fields;
    assert.equal(classify(path),category,'asset category mismatch');
    assert.ok(/^[a-f0-9]{40}$/.test(blob)&&/^[1-9][0-9]*$/.test(size)&&Number.isSafeInteger(Number(size)),'invalid asset pin');
    assert.ok(!pins.has(path),'duplicate asset pin');
    pins.set(path,{blob,size:Number(size),category});counts[category]++;
  }
  assert.deepEqual(counts,categories,'upstream asset category counts mismatch');
  assert.ok(pins.has('cmaps/UniJIS-UTF16-H.bcmap'),'missing Japanese CMap pin');
  return pins;
}
export function verifyUpstreamAssets(root,inventory,pinText){
  const pins=parseAssetPins(pinText);
  const selected=inventory.filter(x=>/^pdfjs-dist\/(?:cmaps|standard_fonts)\//.test(x.path));
  assert.equal(selected.length,pins.size,'upstream asset count mismatch');
  const seen=new Set();
  for(const item of selected){
    const path=item.path.slice('pdfjs-dist/'.length),pin=pins.get(path);
    assert.ok(pin&&!seen.has(path),'missing or duplicate upstream asset pin');seen.add(path);
    const bytes=readFileSync(join(root,'pdfjs-dist',path));
    assert.equal(bytes.length,pin.size,'upstream asset size mismatch '+path);
    assert.equal(item.bytes,bytes.length,'inventory size mismatch '+path);
    assert.equal(item.sha256,createHash('sha256').update(bytes).digest('hex'),'inventory SHA-256 mismatch '+path);
    const blob=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
    assert.equal(blob,pin.blob,'upstream Git blob mismatch '+path);
  }
  return {matched:seen.size,cmaps:168,fonts:14,notices:3};
}
