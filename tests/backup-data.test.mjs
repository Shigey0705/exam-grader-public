import test from 'node:test';
import assert from 'node:assert/strict';
import {validateBackup,inspectBackupZip,backupExpectedPaths,backupAnswerPath} from '../src/backup-data.mjs';
const r={page:1,rect:[10,10,30,30],view:[0,0,200,160],rotation:0,userUnit:1};
const desc={name:'mock.pdf',size:100,pages:2,sha256:'a'.repeat(64)};
const make=()=>({schemaVersion:1,appVersion:'step9-v1',savedAt:'2026-12-11T00:00:00.000Z',exam:{name:'模擬',subject:'物理'},template:{schemaVersion:1,regions:{studentId:r,name:r,total:r},questions:[{id:'q-1',label:'問1',max:5,criterion:'知識・技能',rubric:'',regions:{answer:r,mark:r,model:r}}]},answers:[desc],model:{...desc,pages:1},students:[{doc:0,start:1,end:1,id:'001',name:''},{doc:0,start:2,end:2,id:'002',name:'架空'}],scores:[{'q-1':0},{}],history:[{student:0,q:'q-1',before:null,after:5},{student:0,q:'q-1',before:5,after:0}],position:{questionId:'q-1',studentIndex:1,hideName:true}});
test('history replay restores zero, ungraded and undo',()=>{const t=make(),b=validateBackup(t);assert.equal(b.get(0,'q-1'),0);assert.equal(b.get(1,'q-1'),null);assert.deepEqual(b.history(),t.history);b.undo();assert.equal(b.get(0,'q-1'),5);b.undo();assert.equal(b.get(0,'q-1'),null);});
test('reject invalid version, extra keys, score tampering and history mismatch',()=>{for(const change of [t=>t.schemaVersion=2,t=>t.extra=true,t=>t.scores[0]['q-1']=6,t=>t.history[1].before=4,t=>t.history[0].after='5',t=>t.scores[1]['q-1']=null,t=>t.history[1].q='unknown']){const t=structuredClone(make());change(t);assert.throws(()=>validateBackup(t));}});
test('reject page gaps, duplicated IDs, wrong position and missing descriptor',()=>{for(const change of [t=>t.students[1].start=1,t=>t.students[1].id=' 001 ',t=>t.students.pop(),t=>t.position.studentIndex=2,t=>t.position.questionId='q-2',t=>t.model.sha256='bad',t=>t.answers[0].size=200*1024*1024]){const t=structuredClone(make());change(t);assert.throws(()=>validateBackup(t));}});
test('fixed safe names and ZIP structural preflight',()=>{
  assert.deepEqual(backupExpectedPaths(make()),['grading.json','model.pdf','answer-001.pdf']);assert.equal(backupAnswerPath(119),'answer-120.pdf');
  function zip(names){
    const local=[],central=[];let offset=0;
    for(const name of names){
      const n=Buffer.from(name),payload=Buffer.from('x'),a=Buffer.alloc(30),b=Buffer.alloc(46);
      a.writeUInt32LE(0x04034b50);a.writeUInt32LE(1,18);a.writeUInt32LE(1,22);a.writeUInt16LE(n.length,26);
      b.writeUInt32LE(0x02014b50);b.writeUInt32LE(1,20);b.writeUInt32LE(1,24);b.writeUInt16LE(n.length,28);b.writeUInt32LE(offset,42);
      local.push(a,n,payload);central.push(b,n);offset+=a.length+n.length+1;
    }
    const c=Buffer.concat(central),e=Buffer.alloc(22);e.writeUInt32LE(0x06054b50);e.writeUInt16LE(names.length,8);e.writeUInt16LE(names.length,10);e.writeUInt32LE(c.length,12);e.writeUInt32LE(offset,16);
    return Buffer.concat([...local,c,e]);
  }
  const good=zip(['grading.json','model.pdf','answer-001.pdf']);
  assert.equal(inspectBackupZip(good).size,3);
  for(const names of [['grading.json','model.pdf','../answer-001.pdf'],['grading.json','model.pdf','model.pdf'],['grading.json','model.pdf','unknown.pdf']])assert.throws(()=>inspectBackupZip(zip(names)));
  const bad=Buffer.from(good);bad.writeUInt16LE(8,8);assert.throws(()=>inspectBackupZip(bad));
  assert.throws(()=>inspectBackupZip(good.subarray(0,good.length-1)));
});

test('v2 checkpoint validates translation and review, and accepts unequal contiguous splits',()=>{const t=structuredClone(make());t.schemaVersion=2;t.appVersion='step10-v2';for(const s of t.students)Object.assign(s,{dx:2,dy:-1,reviewed:true});assert.equal(validateBackup(t).get(0,'q-1'),0);t.answers[0].pages=3;t.students[1].end=3;assert.doesNotThrow(()=>validateBackup(t));for(const [key,v] of [['dx',51],['dy','1'],['reviewed',1]]){const bad=structuredClone(t);bad.students[0][key]=v;assert.throws(()=>validateBackup(bad));}});
