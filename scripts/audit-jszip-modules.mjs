// Static comparison only; never evaluate the Browserify bundle or candidate code.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
export const modulePins=Object.freeze([
 [36,'immediate@3.0.6',['lib/browser.js']],[37,'lie@3.3.0',['lib/browser.js','lib/index.js']],
 ...['index.js','lib/deflate.js','lib/inflate.js','lib/utils/common.js','lib/utils/strings.js','lib/zlib/adler32.js','lib/zlib/constants.js','lib/zlib/crc32.js','lib/zlib/deflate.js','lib/zlib/gzheader.js','lib/zlib/inffast.js','lib/zlib/inflate.js','lib/zlib/inftrees.js','lib/zlib/messages.js','lib/zlib/trees.js','lib/zlib/zstream.js'].map((path,i)=>[38+i,'pako@1.0.5',[path]]),
 [54,'setimmediate@1.0.5',['setImmediate.js']]
].map(([id,spec,paths])=>Object.freeze({id,spec,paths:Object.freeze(paths)})));
export function splitModules(source){
  assert.equal(typeof source,'string');
  const start='return s})({1:[function(require,module,exports){\n';
  assert.equal(source.split(start).length,2,'unexpected bundle header');
  const rest=source.split(start)[1];
  const tail='\n},{}]},{},[10])(10)\n});';
  assert.ok(rest.trimEnd().endsWith(tail),'unexpected bundle tail');
  const parts=rest.trimEnd().slice(0,-tail.length).split(/\n\},(\{[^\n]*\})\],(\d+):\[function\(require,module,exports\)\{\n/g);
  assert.equal(parts.length,1+53*3,'unexpected module boundaries');
  const modules=new Map([[1,parts[0]]]);
  for(let i=1;i<parts.length;i+=3){
    const id=Number(parts[i+1]);assert.equal(id,modules.size+1,'unexpected module order');
    // Browserify emits an undefined stream external in module 16, not JSON.
    // Accept only this reviewed literal at this exact boundary. Never evaluate JS.
    const raw=parts[i], previous=id-1;
    if(previous===16)assert.equal(raw,'{"stream":undefined}','unexpected stream stub dependency');
    else {
      const deps=JSON.parse(raw);
      assert.ok(deps&&typeof deps==='object'&&!Array.isArray(deps),'invalid dependency map');
      assert.ok(Object.values(deps).every(n=>Number.isInteger(n)&&n>=1&&n<=54),'invalid dependency module ID');
    }
    modules.set(id,parts[i+2]);
  }
  return modules;
}
export function compareModules(source,readCandidate){
  const modules=splitModules(source);
  return modulePins.map(({id,spec,paths})=>{
    let body=modules.get(id).trim();
    const header='(function (global){\n';
    const footer='\n}).call(this,typeof global !== "undefined" ? global : typeof self !== "undefined" ? self : typeof window !== "undefined" ? window : {})';
    if([36,54].includes(id)&&body.startsWith(header)&&body.endsWith(footer))body=body.slice(header.length,-footer.length).trim();
    const matches=paths.filter(path=>{const original=readCandidate(spec,path);return Buffer.isBuffer(original)&&original.toString('utf8').trim()===body;});
    return {id,spec,normalizedMatch:matches.length===1};
  });
}
export function verifyTaggedJsZip(bytes){
  assert.ok(Buffer.isBuffer(bytes));
  const blob=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
  assert.equal(blob,'60fbb41a69199bb15368a5e6f78110b828ad99af','JSZip unminified tagged blob mismatch');
  return true;
}

export function summarizeModules(rows){
  assert.ok(Array.isArray(rows)&&rows.length===modulePins.length,'invalid JSZip module inventory');
  const specs=['immediate@3.0.6','lie@3.3.0','pako@1.0.5','setimmediate@1.0.5'];
  for(const pin of modulePins){
    const matched=rows.filter(r=>r.id===pin.id);
    assert.equal(matched.length,1,'missing or duplicate module');
    assert.ok(matched[0].spec===pin.spec&&typeof matched[0].normalizedMatch==='boolean','invalid module evidence');
  }
  return specs.map(spec=>{
    const items=rows.filter(r=>r.spec===spec);
    return {spec,compared:items.length,normalizedMatches:items.filter(r=>r.normalizedMatch).length};
  });
}
