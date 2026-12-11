import test from 'node:test';
import assert from 'node:assert/strict';
import {buildGradeCSV,csvCell,exportFilename,regionOverlap,exportRegions} from '../src/export-data.mjs';
import {createScorebook} from '../src/scorebook.mjs';
const qs=[{id:'q-1',label:'問1',max:5,criterion:'知識・技能'},{id:'q-2',label:'問2',max:3,criterion:'思考・判断・表現'}];
test('CSV BOM, zero, incomplete and leading zero',()=>{const b=createScorebook();b.set(0,'q-1',0,qs,2);b.set(1,'q-1',5,qs,2);b.set(1,'q-2',2,qs,2);const s=buildGradeCSV(qs,[{id:'0001'},{id:'0002',name:'架空,名'}],b);assert.ok(s.startsWith('\ufeff'));assert.match(s,/"0001","","0","5","","3","","8","0","",""/);assert.match(s,/"0002","架空,名","5","5","2","3","7","8","5","2","student-002-0002.pdf"/);});
test('CSV quoting and injection protection',()=>{assert.equal(csvCell('a"b'),'"a""b"');for(const s of ['=1',' +1','\tbad','\u200b@X','-1'])assert.equal(csvCell(s),"\"'"+s+'"');assert.equal(csvCell(0),'"0"');});
test('safe unique filenames',()=>{assert.equal(exportFilename(0,'../x'),'student-001.pdf');assert.equal(exportFilename(1,'0001'),'student-002-0001.pdf');assert.notEqual(exportFilename(0,'0001'),exportFilename(1,'0001'));});
test('overlap only same page positive area',()=>{const a={page:1,rect:[0,0,10,10]};assert.equal(regionOverlap(a,{page:1,rect:[9,9,12,12]}),true);assert.equal(regionOverlap(a,{page:2,rect:[9,9,12,12]}),false);assert.equal(regionOverlap(a,{page:1,rect:[10,0,20,10]}),false);assert.throws(()=>exportRegions({regions:{total:a},questions:[{label:'問1',regions:{mark:a}}]}));});
