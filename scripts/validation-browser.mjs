// STEP 10-3: synthetic A4 raster answer sheets, no real data, no network in browser.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {deflateSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
const {chromium}=await import(pathToFileURL(resolve(process.argv[2],'playwright-core/index.mjs')));
const tmp=mkdtempSync(join(tmpdir(),'exam-grader-synthetic-'));
const sha=b=>createHash('sha256').update(b).digest('hex');
const W=595,H=842,IW=2480,IH=3508;
const ascii=s=>Buffer.from(s,'ascii');
function serialize(objects,version='1.4'){
  const chunks=[ascii('%PDF-'+version+'\n')],offsets=[0];let pos=chunks[0].length;
  objects.forEach((obj,i)=>{offsets.push(pos);const b=Buffer.concat([ascii((i+1)+' 0 obj\n'),Buffer.isBuffer(obj)?obj:ascii(obj),ascii('\nendobj\n')]);chunks.push(b);pos+=b.length;});
  const table='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+pos+'\n%%EOF\n';
  return Buffer.concat([...chunks,ascii(table)]);
}
function stream(dict,b){return Buffer.concat([ascii('<< '+dict+' /Length '+b.length+' >>\nstream\n'),b,ascii('\nendstream')]);}
function sheet(count,first=1){
  const objects=['<< /Type /Catalog /Pages 2 0 R >>','', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'],kids=[];
  for(let i=0;i<count;i++){
    const id=String(first+i).padStart(4,'0'),page=objects.length+1,content=page+1,img=page+2;
    kids.push(page+' 0 R');
    objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+W+' '+H+'] /Resources << /Font << /F1 3 0 R >> /XObject << /Im1 '+img+' 0 R >> >> /Contents '+content+' 0 R >>');
    const ink=Buffer.alloc(IW*IH,255);
    // Sparse answer strokes, plus a unique seven-bit page identity pattern.
    for(let j=0;j<3;j++)for(let line=0;line<5;line++){
      const y=620+j*790+line*46,x=180+(i*26+line*22)%160,len=540+(i*14+line*62)%620;
      for(let k=0;k<4;k++)ink.fill(20,(y+k)*IW+x,(y+k)*IW+x+len);
    }
    for(let bit=0;bit<7;bit++)if((i+1)&(1<<bit))for(let k=0;k<12;k++)ink.fill(0,(520+k)*IW+180+bit*50,(520+k)*IW+210+bit*50);
    // Deterministic scan-like grayscale texture in a limited band, preserving empty grading boxes.
    let seed=(i+1)*2654435761>>>0;
    for(let y=200;y<440;y++)for(let x=60;x<1100;x++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;ink[y*IW+x]=225+(seed>>>27);}
    const operators='q '+W+' 0 0 '+H+' 0 0 cm /Im1 Do Q BT /F1 13 Tf 40 795 Td (ID '+id+') Tj ET BT /F1 13 Tf 190 795 Td (SYNTHETIC '+id+') Tj ET';
    objects.push(stream('',ascii(operators)));
    objects.push(stream('/Type /XObject /Subtype /Image /Width '+IW+' /Height '+IH+' /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode',deflateSync(ink,{level:3})));
  }
  objects[1]='<< /Type /Pages /Kids ['+kids.join(' ')+'] /Count '+count+' >>';
  return serialize(objects);
}
function invalidPdf({catalog='',page='',streamExtra='',image='',extraObjects=[],width=200,height=160,version='1.4'}={}){
  return serialize(['<< /Type /Catalog /Pages 2 0 R '+catalog+' >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+width+' '+height+'] /Resources << '+(image?'/XObject << /Im1 5 0 R >>':'')+' >> /Contents 4 0 R '+page+' >>',stream(streamExtra,ascii('0 0 0 rg 20 20 20 20 re f')), ...(image?[stream(image,ascii('x'))]:[]),...extraObjects],version);
}
// Tiny synthetic mask PDFs; oversized cases declare dimensions only, never allocate a large raster.
function maskPdf(kind,width=1,height=1){
  const hard=kind==='Mask';
  const dict='/Type /XObject /Subtype /Image /Width '+width+' /Height '+height+
    (hard?' /ImageMask true /BitsPerComponent 1':' /ColorSpace /DeviceGray /BitsPerComponent 8');
  return serialize([
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 160] /Resources << /XObject << /Im1 5 0 R >> >> /Contents 4 0 R >>',
    stream('',ascii('q 20 0 0 20 20 20 cm /Im1 Do Q')),
    stream('/Type /XObject /Subtype /Image /Width 1 /Height 1 /ColorSpace /DeviceRGB /BitsPerComponent 8 /'+kind+' 6 0 R',Buffer.from([0,0,0])),
    stream(dict,Buffer.from([hard?0:255]))
  ]);
}
function manySmallPages(count){
  const kids=Array.from({length:count},(_,i)=>(i+4)+' 0 R');
  return serialize(['<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids ['+kids.join(' ')+'] /Count '+count+' >>',
    stream('',ascii('0 0 0 rg 20 20 20 20 re f')),
    ...kids.map(()=> '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 160] /Resources << >> /Contents 3 0 R >>')]);
}
const r=rect=>({page:1,rect,view:[0,0,W,H],rotation:0,userUnit:1});
const qs=[{max:5,criterion:'知識・技能',y:580},{max:7,criterion:'思考・判断・表現',y:390},{max:8,criterion:'知識・技能',y:200}].map((q,i)=>({id:'q-'+(i+1),label:'問'+(i+1),max:q.max,criterion:q.criterion,rubric:'架空基準',regions:{answer:r([30,q.y,390,q.y+140]),mark:r([430,q.y+20,560,q.y+100]),model:r([30,q.y,390,q.y+140])}}));
const template={schemaVersion:1,regions:{studentId:r([30,775,170,820]),name:r([180,775,380,820]),total:r([430,775,560,820])},questions:qs};
const original=sheet(120),model=sheet(1,999);
const descriptor=(name,b,pages)=>({name,size:b.length,pages,sha256:sha(b)});
const students=Array.from({length:120},(_,i)=>({doc:0,start:i+1,end:i+1,id:String(i+1).padStart(4,'0'),name:'SYNTHETIC '+(i+1),dx:i%2?3:0,dy:i%2?-2:0,reviewed:true}));
const scores=students.map((_,i)=>Object.fromEntries(qs.map((q,j)=>[q.id,((i+j)%3===0?q.max:(i+j)%3===1?0:Math.floor(q.max/2))])));
const history=scores.flatMap((row,i)=>Object.entries(row).map(([q,after])=>({student:i,q,before:null,after})));
const checkpoint={schemaVersion:2,appVersion:'step10-v2',savedAt:'2026-12-11T00:00:00.000Z',exam:{name:'Synthetic validation',subject:'Physics'},template,answers:[descriptor('synthetic-a4.pdf',original,120)],model:descriptor('synthetic-key.pdf',model,1),students,scores,history,position:{questionId:'q-1',studentIndex:0,hideName:false}};
writeFileSync(join(tmp,'source.pdf'),original);writeFileSync(join(tmp,'expected.json'),JSON.stringify(checkpoint));
const file=(name,mimeType,buffer)=>({name,mimeType,buffer});
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
  const context=await browser.newContext({offline:true,viewport:{width:1280,height:800}});
  const requests=[],errors=[];context.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
  await context.route(/^https?:\/\//,r=>r.abort());
  const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));page.setDefaultTimeout(20000);
  await page.goto(pathToFileURL(resolve('dist/index.html')).href);await page.locator('#synthetic').check();
  await page.locator('#tab-import').click();
  const encryptedPath=join(tmp,'encrypted.pdf');writeFileSync(join(tmp,'small.pdf'),invalidPdf());
  execFileSync('qpdf',['--encrypt','synthetic-only','synthetic-owner','256','--',join(tmp,'small.pdf'),encryptedPath],{timeout:20000});
  const cases=[
    ['encrypted',readFileSync(encryptedPath)],
    ['missing-eof',invalidPdf().subarray(0,-12)],
    ['wrong-header',Buffer.from('synthetic non-PDF')],
    ['too-many-pages',manySmallPages(241)],
    ['oversize-user-unit',invalidPdf({page:'/UserUnit 100',version:'1.7'})],
    ['open-action',invalidPdf({catalog:'/OpenAction << /S /JavaScript /JS (void 0) >>'})],
    ['launch',invalidPdf({catalog:'/OpenAction << /S /Launch /F (synthetic.txt) >>'})],
    ['attachment',invalidPdf({catalog:'/Names << /EmbeddedFiles << /Names [] >> >>'})],
    ['form',invalidPdf({catalog:'/AcroForm << /Fields [] >>'})],
    ['external-stream',invalidPdf({streamExtra:'/F (synthetic.txt)'})],
    ['brotli-stream',invalidPdf({streamExtra:'/Filter /BrotliDecode'})],
    ['brotli-image',invalidPdf({image:'/Type /XObject /Subtype /Image /Width 1 /Height 1 /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter [/BrotliDecode]'})],
    ['oversize-smask',maskPdf('SMask',5000,5000)],
    ['oversize-mask',maskPdf('Mask',10001,1)],
    ['oversize-image',invalidPdf({image:'/Type /XObject /Subtype /Image /Width 5000 /Height 5000 /ColorSpace /DeviceGray /BitsPerComponent 8'})],
    ['jpx',invalidPdf({image:'/Type /XObject /Subtype /Image /Width 1 /Height 1 /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /JPXDecode'})],
    ['jbig2',invalidPdf({image:'/Type /XObject /Subtype /Image /Width 1 /Height 1 /ColorSpace /DeviceGray /BitsPerComponent 1 /Filter /JBIG2Decode'})],
    ['icc-based',invalidPdf({image:'/Type /XObject /Subtype /Image /Width 1 /Height 1 /ColorSpace [/ICCBased 6 0 R] /BitsPerComponent 8',extraObjects:[stream('/N 3 /Alternate /DeviceRGB',Buffer.alloc(132))]})],
    ['icc-output-intent',invalidPdf({catalog:'/OutputIntents [<< /Type /OutputIntent /S /GTS_PDFA1 /OutputConditionIdentifier (Synthetic) /DestOutputProfile 5 0 R >>]',extraObjects:[stream('/N 3 /Alternate /DeviceRGB',Buffer.alloc(132))]})],
    ['huge-page',invalidPdf({width:12000,height:160})]
  ];
  // Valid composite page geometry: import acceptance only, not output verification.
  await page.locator('#answers').setInputFiles(file('composite-geometry.pdf','application/pdf',invalidPdf({page:'/CropBox [10 20 180 140] /Rotate 90 /UserUnit 2',version:'1.7'})));
  await page.waitForFunction(()=>document.querySelector('#import-status').textContent.includes('答案を取り込みました')&&!document.querySelector('#answers').disabled);
  assert.equal(await page.locator('#student-list tr').count(),1);
  assert.match(await page.locator('#student-list tr').first().innerText(),/composite-geometry\.pdf/);
  for(const kind of ['SMask','Mask']){
    await page.locator('#answers').setInputFiles(file('small-'+kind+'.pdf','application/pdf',maskPdf(kind)));
    await page.waitForFunction(()=>document.querySelector('#import-status').textContent.includes('答案を取り込みました')&&!document.querySelector('#answers').disabled);
    assert.equal(await page.locator('#student-list tr').count(),1);
    await page.locator('#tab-setup').click();
    await page.locator('#preview-doc').selectOption('a0');
    await page.waitForFunction(()=>document.querySelector('#preview-status').textContent==='ページ 1 / 1');
    assert.ok(await page.locator('#pdf-preview').evaluate(c=>c.width>0&&c.height>0));
    await page.locator('#tab-import').click();
  }
  await page.locator('#answers').setInputFiles(file('baseline.pdf','application/pdf',invalidPdf()));
  await page.waitForFunction(()=>document.querySelector('#import-status').textContent.includes('答案を取り込みました')&&!document.querySelector('#answers').disabled);
  for(const [name,b] of cases){
    await page.locator('#answers').setInputFiles(file(name+'.pdf','application/pdf',b));
    await page.waitForFunction(()=>document.querySelector('#import-status').textContent.includes('取り込み失敗')&&!document.querySelector('#answers').disabled);
    assert.equal(await page.locator('#student-list tr').count(),1);
    assert.match(await page.locator('#student-list tr').first().innerText(),/baseline\.pdf/);
    if(name==='brotli-stream'||name==='brotli-image')assert.match(await page.locator('#import-status').innerText(),/BrotliDecode|未対応の画像形式/);
    if(name==='oversize-smask'||name==='oversize-mask')assert.match(await page.locator('#import-status').innerText(),/画像寸法が上限外/);
    if(name==='icc-based')assert.match(await page.locator('#import-status').innerText(),/ICCカラープロファイルは未対応/);
    if(name==='icc-output-intent')assert.match(await page.locator('#import-status').innerText(),/ICC出力インテントは未対応/);
    console.log('Rejected synthetic PDF:',name,await page.locator('#import-status').innerText());
  }
  await page.locator('#tab-exam').click();
  await page.locator('#restore-json').setInputFiles(file('grading.json','application/json',Buffer.from(JSON.stringify(checkpoint))));
  await page.locator('#restore-answers').setInputFiles(file('synthetic-a4.pdf','application/pdf',original));
  await page.locator('#restore-model').setInputFiles(file('synthetic-key.pdf','application/pdf',model));
  page.once('dialog',d=>d.accept());
  const t0=performance.now();await page.locator('#restore-run-json').click();
  await page.waitForFunction(()=>document.querySelector('#backup-status').textContent.includes('復元完了'),null,{timeout:60000});
  const restoreMs=Math.round(performance.now()-t0);
  await page.waitForFunction(()=>!document.querySelector('#panel-grade').hidden);
  assert.equal(await page.locator('#grade-list tr').count(),120);
  assert.equal(await page.locator('#grade-review-actions').isHidden(),true);
  await page.waitForFunction(()=>document.querySelector('#grade-list tr[data-student-index="0"] .crop-slot:has(canvas[aria-label="解答欄 1"])')?.dataset.renderState==='ready');
  await page.locator('#tab-results').click();
  assert.match(await page.locator('#results-summary').innerText(),/120 \/ 120 人採点完了/);
  assert.equal(await page.locator('#operation-panel').isHidden(),true);
  const t1=performance.now();
  const [download]=await Promise.all([page.waitForEvent('download',{timeout:180000}),page.locator('#export-zip').click()]);
  const zipMs=Math.round(performance.now()-t1);
  assert.match(download.suggestedFilename(),/-採点済み答案-\d{12}(?:-\d+)?\.zip$/);const zipPath=join(tmp,'graded.zip');await download.saveAs(zipPath);
  const heap=await page.evaluate(()=>performance.memory?{usedJSHeapSize:performance.memory.usedJSHeapSize,totalJSHeapSize:performance.memory.totalJSHeapSize}:null);
  assert.equal(await page.locator('#operation-panel').isHidden(),true);
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  assert.equal(sha(readFileSync(join(tmp,'source.pdf'))),checkpoint.answers[0].sha256);
  console.log('A4 synthetic workload:',JSON.stringify({students:120,questions:3,scoreEntries:360,raster:[IW,IH],sourceBytes:original.length,zipBytes:readFileSync(zipPath).length,restoreMs,zipMs,heapSample:heap,httpRequests:requests.length}));
  await browser.close();
  const verified=execFileSync('python3',['scripts/verify-a4.py',tmp],{encoding:'utf8',timeout:90000,maxBuffer:1024*1024});
  console.log(verified.trim());
}finally{await browser.close();rmSync(tmp,{recursive:true,force:true});}
