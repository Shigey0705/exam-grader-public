import test from 'node:test';
import assert from 'node:assert/strict';
import {modulePins,splitModules,compareModules,verifyTaggedJsZip,summarizeModules} from '../scripts/audit-jszip-modules.mjs';
const fixture=()=> 'return s})({1:[function(require,module,exports){\n'+Array.from({length:54},(_,i)=>'synthetic '+(i+1)).join('PLACEHOLDER')+'\n},{}]},{},[10])(10)\n});';
function bundle(){let i=1;return fixture().replaceAll('PLACEHOLDER',()=> '\n},'+(i===16?' {\"stream\":undefined}'.trim():'{}')+'],'+(++i)+':[function(require,module,exports){\n');}
const read=(spec,path)=>{const p=modulePins.find(x=>x.spec===spec&&x.paths[0]===path);return p?Buffer.from('synthetic '+p.id):null;};
test('54 module boundaries and 19 candidate modules',()=>{assert.equal(splitModules(bundle()).size,54);assert.equal(modulePins.length,19);assert.equal(compareModules(bundle(),read).filter(x=>x.normalizedMatch).length,19);});
test('missing module rejected',()=>assert.throws(()=>splitModules(bundle().replace('\n},{}],2:[function(require,module,exports){\n',''))));
test('wrong module order rejected',()=>assert.throws(()=>splitModules(bundle().replace('],2:[','],3:['))));
test('wrong header rejected',()=>assert.throws(()=>splitModules(bundle().replace('return s','return x'))));
test('wrong tail rejected',()=>assert.throws(()=>splitModules(bundle()+'x')));
test('wrong dependency map rejected',()=>assert.throws(()=>splitModules(bundle().replace('\n},{}],2:', '\n},{bad}],2:'))));
test('changed module does not match',()=>assert.equal(compareModules(bundle().replace('synthetic 38','changed'),read).filter(x=>x.normalizedMatch).length,18));
test('missing candidate remains unresolved',()=>assert.equal(compareModules(bundle(),()=>null).filter(x=>x.normalizedMatch).length,0));
test('ambiguous candidate remains unresolved',()=>assert.equal(compareModules(bundle(),(s,p)=>s==='lie@3.3.0'?Buffer.from('synthetic 37'):read(s,p)).find(x=>x.id===37).normalizedMatch,false));
test('unreviewed bundle rejected',()=>assert.throws(()=>verifyTaggedJsZip(Buffer.from(bundle()))));

test('reviewed undefined stream stub accepted',()=>assert.equal(splitModules(bundle()).size,54));
test('undefined elsewhere rejected',()=>assert.throws(()=>splitModules(bundle().replace('},{}],2:','},{"stream":undefined}],2:'))));
test('stream stub cannot be replaced',()=>assert.throws(()=>splitModules(bundle().replace('{"stream":undefined}','{"stream":1}'))));
test('executable expression rejected',()=>assert.throws(()=>splitModules(bundle().replace('{"stream":undefined}','{"stream":globalThis}'))));
test('noninteger dependency rejected',()=>assert.throws(()=>splitModules(bundle().replace('},{}],2:','},{"x":1.5}],2:'))));
test('out of range dependency rejected',()=>assert.throws(()=>splitModules(bundle().replace('},{}],2:','},{"x":55}],2:'))));

test('safe module summary preserves counts and omits raw fields',()=>{const rows=compareModules(bundle(),read);rows[0].private='SYNTHETIC SECRET';const summary=summarizeModules(rows);assert.equal(summary.reduce((a,r)=>a+r.normalizedMatches,0),19);assert.ok(!JSON.stringify(summary).includes('SYNTHETIC SECRET'));});
test('duplicate module rejected in summary',()=>{const r=compareModules(bundle(),read);r[1]=r[0];assert.throws(()=>summarizeModules(r));});
test('wrong module spec rejected in summary',()=>{const r=compareModules(bundle(),read);r[0].spec='unknown';assert.throws(()=>summarizeModules(r));});
test('nonboolean module result rejected in summary',()=>{const r=compareModules(bundle(),read);r[0].normalizedMatch='true';assert.throws(()=>summarizeModules(r));});
