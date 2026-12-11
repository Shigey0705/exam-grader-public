import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {parseAssetPins,verifyUpstreamAssets} from '../scripts/audit-upstream-assets.mjs';
function fixture(t){
  const root=mkdtempSync(join(tmpdir(),'upstream-synthetic-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
  const groups={cmap:['cmaps/UniJIS-UTF16-H.bcmap',...Array.from({length:167},(_,i)=>'cmaps/C'+i+'.bcmap')],foxit:['A','B','C','D','E','F','G','H','I','J'].map(x=>'standard_fonts/Foxit'+x+'.pfb'),liberation:['Regular','Bold','Italic','BoldItalic'].map(x=>'standard_fonts/LiberationSans-'+x+'.ttf'),notice:['cmaps/LICENSE','standard_fonts/LICENSE_FOXIT','standard_fonts/LICENSE_LIBERATION']};
  const rows=[],inventory=[];
  for(const [category,paths] of Object.entries(groups))for(const path of paths){
    const bytes=Buffer.from('synthetic '+path),p=join(root,'pdfjs-dist',path);mkdirSync(dirname(p),{recursive:true});writeFileSync(p,bytes);
    rows.push([path,createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),String(bytes.length),category].join('\t'));
    inventory.push({path:'pdfjs-dist/'+path,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
  }
  return {root,rows,inventory};
}
const run=f=>verifyUpstreamAssets(f.root,f.inventory,f.rows.join('\n')+'\n');
test('185 assets and notices match',t=>assert.deepEqual(run(fixture(t)),{matched:185,cmaps:168,fonts:14,notices:3}));
for(const [name,change] of [
 ['missing pin',f=>f.rows.pop()],['duplicate pin',f=>f.rows[1]=f.rows[0]],['wrong category',f=>f.rows[0]=f.rows[0].replace(/cmap$/,'notice')],['bad hash',f=>f.rows[0]=f.rows[0].replace(/[a-f0-9]{40}/,'x')],['unsafe path',f=>f.rows[0]=f.rows[0].replace('cmaps/','../')],['missing Japanese pin',f=>f.rows[0]=f.rows[0].replace('UniJIS-UTF16-H','Other')],['missing inventory',f=>f.inventory.pop()],['duplicate inventory',f=>f.inventory[1]=f.inventory[0]],['extra path',f=>f.inventory[0].path='pdfjs-dist/cmaps/other.bcmap'],['size mismatch',f=>f.inventory[0].bytes++],['SHA256 mismatch',f=>f.inventory[0].sha256='a'.repeat(64)],['upstream blob mismatch',f=>f.rows[0]=f.rows[0].replace(/[a-f0-9]{40}/,'b'.repeat(40))],['upstream size mismatch',f=>{const p=f.rows[0].split('\t');p[2]=String(Number(p[2])+1);f.rows[0]=p.join('\t');}],['modified disk bytes',f=>writeFileSync(join(f.root,f.inventory[0].path),'different')]
])test(name+' rejected',t=>{const f=fixture(t);change(f);assert.throws(()=>run(f));});
test('invalid table newline rejected',()=>assert.throws(()=>parseAssetPins('x')));
