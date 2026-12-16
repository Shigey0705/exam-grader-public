import test from 'node:test';
import assert from 'node:assert/strict';
import {newTemplate,validateTemplate,validateRegion,templateRegions,sameGeometry,nextQuestionId,makeRegion,gridMetrics,snapGridPoint} from '../src/template.mjs';
const g={view:[20,30,220,190],rotation:90,userUnit:1};
const r={page:2,rect:[30,40,80,100],...g};
const q={id:'q-1',label:'問1',max:5,criterion:'知識・技能',rubric:'立式2点',regions:{answer:r,mark:null,model:null}};
const t=()=>({...newTemplate(),questions:[structuredClone(q)]});
test('空テンプレートとJSON往復',()=>{assert.deepEqual(validateTemplate(newTemplate()),newTemplate());assert.deepEqual(validateTemplate(JSON.parse(JSON.stringify(t()))),t());});
test('不明版・余分なフィールド・個人情報キー拒否',()=>{for(const v of [{...t(),schemaVersion:2},{...t(),students:[]},{...t(),regions:{...t().regions,extra:null}}])assert.throws(()=>validateTemplate(v));});
test('問題ID・問題番号の重複拒否',()=>{for(const qs of [[q,q],[q,{...q,id:'q-2'}],[q,{...q,label:'問2'}]])assert.throws(()=>validateTemplate({...t(),questions:qs}));});
test('不正配点・観点・長文拒否',()=>{for(const p of [{max:0},{max:1.2},{max:1001},{criterion:'不明'},{rubric:'x'.repeat(2001)}])assert.throws(()=>validateTemplate({...t(),questions:[{...q,...p}]}));});
test('範囲のページ外・ゼロ幅・非有限・回転拒否',()=>{for(const p of [{rect:[0,40,80,100]},{rect:[30,40,30,100]},{rect:[30,40,NaN,100]},{rotation:45},{page:0},{userUnit:0}])assert.throws(()=>validateRegion({...r,...p}));});
test('解答と模範解答のページ区別',()=>{assert.equal(templateRegions(t()).length,6);assert.equal(templateRegions(t()).find(x=>x.key==='q-1:model').scope,'model');});
test('ページ形状の一致と不一致',()=>{assert.equal(sameGeometry(r,g),true);assert.equal(sameGeometry(r,{...g,rotation:0}),false);assert.equal(sameGeometry(r,{...g,view:[0,30,220,190]}),false);});
test('逆方向ドラッグも同じPDF座標',()=>{const vp={convertToPdfPoint:(x,y)=>[x+20,190-y]};const a=makeRegion(vp,g,2,[10,90],[60,150]);const b=makeRegion(vp,g,2,[60,150],[10,90]);assert.deepEqual(a,b);assert.deepEqual(a,r);});
test('問題IDは一意',()=>assert.equal(nextQuestionId(t()),'q-2'));
test('個別の得点欄があるテンプレートも同じ版で読み込める',()=>{
  const split=t();
  split.questions[0].regions.score=r;
  assert.deepEqual(validateTemplate(JSON.parse(JSON.stringify(split))),split);
  assert.equal(templateRegions(split).find(x=>x.key==='q-1:score').scope,'answer');
  split.questions[0].regions.score={...r,rect:[0,0,10,10]};
  assert.throws(()=>validateTemplate(split));
});
test('回転、CropBox、UserUnit、拡大に追従するグリッドとスナップ',()=>{
  const geometry={...g,userUnit:2};
  for(const zoom of [1,1.5,2]){
    const scale=geometry.userUnit*zoom;
    const vp={
      convertToViewportPoint:(x,y)=>[(y-30)*scale,(x-20)*scale],
      convertToPdfPoint:(x,y)=>[20+y/scale,30+x/scale],
    };
    const grid=gridMetrics(vp,geometry,12);
    assert.equal(grid.dx,12*scale);assert.equal(grid.dy,12*scale);
    const a=snapGridPoint([13*scale,25*scale],grid);
    const b=snapGridPoint([159*scale,199*scale],grid);
    assert.deepEqual(makeRegion(vp,geometry,1,a,b).rect,[44,42,220,190]);
  }
});
