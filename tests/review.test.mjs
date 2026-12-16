import test from 'node:test';
import assert from 'node:assert/strict';
import {offsetRegion,partitionPages,checkMarkLayout,gradeFilterMatches,suggestWritingRegions} from '../src/review.mjs';
import {createScorebook,SCORE_HISTORY_LIMIT} from '../src/scorebook.mjs';
const r=(rect,page=1,rotation=0)=>({page,rect,view:[0,0,200,160],rotation,userUnit:1});
test('manual split covers all pages exactly once and supports unequal lengths',()=>{const d=[{doc:{numPages:5}}];assert.deepEqual(partitionPages(d,['2,5']).map(s=>[s.start,s.end]),[[1,2],[3,5]]);for(const bad of ['2,2,5','2,4','2,6','2,,5'])assert.throws(()=>partitionPages(d,[bad]));});
test('bounded translation preserves geometry and rejects out-of-page range',()=>{const a=r([20,20,50,50]);assert.deepEqual(offsetRegion(a,{dx:3,dy:-4}).rect,[23,16,53,46]);assert.deepEqual(a.rect,[20,20,50,50]);assert.throws(()=>offsetRegion(a,{dx:51,dy:0}));assert.throws(()=>offsetRegion(a,{dx:-30,dy:0}));});
test('mark layout catches protected regions, overlapping marks and tiny rotated boxes',()=>{const t={regions:{studentId:r([10,140,40,155]),name:r([50,140,100,155]),total:r([140,130,190,155])},questions:[{label:'問1',max:10,regions:{answer:r([10,50,120,100]),mark:r([140,50,190,90])}}]};assert.doesNotThrow(()=>checkMarkLayout(t));for(const bad of [r([20,55,60,80]),r([140,135,180,150]),r([140,50,144,90],1,90)]){const x=structuredClone(t);x.questions[0].regions.mark=bad;assert.throws(()=>checkMarkLayout(x));}});
test('filter separates ungraded, zero, partial and full',()=>{assert.equal(gradeFilterMatches(null,5,'ungraded'),true);assert.equal(gradeFilterMatches(0,5,'ungraded'),false);assert.equal(gradeFilterMatches(2,5,'partial'),true);assert.equal(gradeFilterMatches(5,5,'partial'),false);});
test('history cap and atomic batch validation',()=>{const b=createScorebook(),qs=[{id:'q-1',max:5,criterion:'知識・技能'}];assert.throws(()=>b.setMany([{student:0,q:'q-1',value:2},{student:1,q:'q-1',value:6}],qs,2));assert.equal(b.get(0,'q-1'),null);assert.equal(b.setMany([{student:0,q:'q-1',value:2},{student:1,q:'q-1',value:0}],qs,2),2);assert.equal(b.undo().student,1);assert.equal(b.get(0,'q-1'),2);const capped=createScorebook();for(let i=0;i<SCORE_HISTORY_LIMIT;i++)capped.set(0,'q-1',i%2,qs,1);assert.throws(()=>capped.set(0,'q-1',2,qs,1));assert.equal(capped.get(0,'q-1'),1);assert.equal(capped.history().length,SCORE_HISTORY_LIMIT);});
test('右側に記入欄を配置し、重複・ページ外を拒否する',()=>{
  const viewport={
    scale:1,convertToPdfPoint:(x,y)=>[x,160-y],convertToViewportPoint:(x,y)=>[x,160-y],
  };
  const q={id:'q-1',label:'問1',max:10,regions:{answer:r([20,60,120,100]),mark:null,model:null}};
  const t={regions:{studentId:null,name:null,total:null},questions:[q]};
  const student={dx:2,dy:1};
  const split=suggestWritingRegions(t,q,viewport,student,[student]);
  assert.deepEqual(split.mark.rect,[124,82,142,100]);
  assert.deepEqual(split.score.rect,[146,82,168,100]);
  t.regions.total=r([145,80,175,100]);
  assert.throws(()=>suggestWritingRegions(t,q,viewport,student,[student]),/重複/);
  t.regions.total.page=2;
  assert.deepEqual(suggestWritingRegions(t,q,viewport,student,[student]),split);
  q.regions.answer=r([20,60,185,100]);
  assert.throws(()=>suggestWritingRegions(t,q,viewport,student,[student]),/余白/);
  q.regions.mark=split.mark;
  assert.deepEqual(suggestWritingRegions(t,q,viewport,student,[student]),{});
});
