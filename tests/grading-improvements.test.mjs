import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createScorebook} from '../src/scorebook.mjs';
function load(path,names){
  const context=vm.createContext({});
  vm.runInContext(readFileSync(new URL('../src/'+path,import.meta.url),'utf8')+'\nthis.api={'+names.join(',')+'};',context);
  return context.api;
}
test('manual numeric ID sequence is atomic, exact, zero-padded and bounded',()=>{
  const {normalizeStudentDigits,planSequentialStudentIds}=load('roster.js',['normalizeStudentDigits','planSequentialStudentIds']);
  assert.equal(normalizeStudentDigits('００９９'),'0099');
  assert.deepEqual(Array.from(planSequentialStudentIds(['0099','','0101'])),['0099','0100','0101']);
  assert.throws(()=>planSequentialStudentIds(['0099','0099','']),/一致しません/);
  assert.throws(()=>planSequentialStudentIds(['9'.repeat(40),'']),/桁数上限/);
  assert.throws(()=>planSequentialStudentIds(['A1','']),/半角数字/);
});
test('reference history is same-question only and respects undo/redo',()=>{
  const b=createScorebook(),qs=[{id:'q1',max:2},{id:'q2',max:2}];
  b.set(0,'q1',2,qs,3);b.set(1,'q2',1,qs,3);
  assert.deepEqual(b.previousGrade(1,'q1'),{student:0,score:2});
  assert.equal(b.previousGrade(1,'q2'),null);
  b.set(1,'q1',0,qs,3);assert.deepEqual(b.previousGrade(2,'q1'),{student:1,score:0});
  b.undo();assert.deepEqual(b.previousGrade(2,'q1'),{student:0,score:2});
  b.redo();assert.deepEqual(b.previousGrade(2,'q1'),{student:1,score:0});
});
test('original dark-pixel and outside-region rejection remain fail-closed',()=>{
  const {verifyGradePixels}=load('pdf-export.js',['verifyGradePixels']);
  const w=12,h=12,a=new Uint8ClampedArray(w*h*4).fill(255),b=a.slice();
  const put=(arr,x,y,r,g,blue)=>arr.set([r,g,blue,255],(y*w+x)*4);
  const region=()=>({x:4,y:4,w:3,h:3,count:0,label:'採点欄 1'});
  put(a,5,5,0,0,0);put(b,5,5,230,0,0);put(a,6,5,99,255,255);put(b,6,5,230,0,0);
  assert.throws(()=>verifyGradePixels(a,b,w,h,[region()],1,2),/既存濃色画素.*仮番号 2.*2 ページ.*採点欄 1.*2 画素.*x=5 y=5/);
  const c=a.slice();put(c,0,0,230,0,0);
  assert.throws(()=>verifyGradePixels(a,c,w,h,[region()],0,1),/採点範囲外/);
  const d=a.slice(),r=region();put(d,4,4,230,0,0);
  verifyGradePixels(a,d,w,h,[r],0,1);assert.equal(r.count,1);
});

test('preflight moves into blank space only inside the original grading box',()=>{
  const {chooseGradeBox}=load('pdf-export.js',['chooseGradeBox']);
  const w=300,h=240,scale=1.5,box={x:110,y:25,w:80,h:40},font={widthOfTextAtSize:()=>.556};
  const pixels=new Uint8ClampedArray(w*h*4).fill(255);
  assert.equal(chooseGradeBox(box,'○','2',font,pixels,w,h,scale),box);
  const dark=(x0,y0,x1,y1)=>{for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)pixels.set([0,0,0,255],(y*w+x)*4);};
  dark(168,36,195,99);
  const shifted=chooseGradeBox(box,'○','2',font,pixels,w,h,scale);
  assert.notEqual(shifted,box);
  assert.ok(shifted.x>=box.x&&shifted.y>=box.y&&shifted.x+shifted.w<=box.x+box.w+1e-9&&shifted.y+shifted.h<=box.y+box.h+1e-9);
  dark(165,37,286,98);
  assert.equal(chooseGradeBox(box,'○','2',font,pixels,w,h,scale),box);
});
