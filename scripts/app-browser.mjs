import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import {checkSyntheticPdf} from './check-synthetic-pdf.mjs';
const {chromium}=await import(pathToFileURL(resolve(process.argv[2],'playwright-core/index.mjs')));
// ASCII-only synthetic fixture; no real names or student data.
function fixture(n,{rotation=0,annotation=false,tail='',crop=null,userUnit=1}={}){
  const objects=['<< /Type /Catalog /Pages 2 0 R >>',''];
  const kids=[];
  for(let i=0;i<n;i++){
    const page=objects.length+1,stream=page+1;kids.push(page+' 0 R');
    objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 160] /Rotate '+rotation+(crop?' /CropBox ['+crop.join(' ')+']':'')+(userUnit!==1?' /UserUnit '+userUnit:'')+' /Resources << >> /Contents '+stream+' 0 R'+(annotation?' /Annots [<< /Type /Annot /Subtype /Link /Rect [10 10 20 20] /A << /S /URI /URI (https://example.invalid/) >> >>]':'')+' >>');
    const s='0 0 0 rg 20 30 50 50 re f'+(i%3===0?' 80 140 10 6 re f':'')+(i%3===1?' 100 70 10 10 re f':'')+tail;
    objects.push('<< /Length '+s.length+' >>\nstream\n'+s+'\nendstream');
  }
  objects[1]='<< /Type /Pages /Kids ['+kids.join(' ')+'] /Count '+n+' >>';
  let pdf='%PDF-'+(userUnit!==1?'1.7':'1.4')+'\n';const offsets=[0];for(const [i,obj] of objects.entries()){offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+obj+'\nendobj\n';}
  const x=pdf.length;pdf+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n';for(const o of offsets.slice(1))pdf+=String(o).padStart(10,'0')+' 00000 n \n';
  pdf+='trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+x+'\n%%EOF\n';
  return Buffer.from(pdf);
}
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
  const context=await browser.newContext({offline:true,viewport:{width:1280,height:800}});
  const requests=[],errors=[];context.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
  await context.route(/^https?:\/\//,r=>r.abort());
  const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(pathToFileURL(resolve('dist/index.html')).href);
  await page.locator('#exam-name').fill('模擬考査');await page.locator('#subject').fill('物理');
  assert.equal(await page.locator('#exam-heading').innerText(),'模擬考査');
  await page.locator('#to-import').click();assert.equal(await page.locator('#answers').isDisabled(),true);
  await page.locator('#tab-exam').click();await page.locator('#synthetic').check();await page.locator('#to-import').click();
  await page.waitForFunction(()=>!document.querySelector('#answers').disabled);
  const upload=async(id,files,expected)=>{
    await page.locator(id).setInputFiles(files);
    await page.waitForFunction(()=>!document.querySelector('#answers').disabled);
    // Check the completed operation, not the previous import's status.
    assert.ok((await page.locator('#import-status').textContent()).includes(expected),'completed import status mismatch');
  };
  const pdf=(name,n)=>({name,mimeType:'application/pdf',buffer:fixture(n)});
  assert.equal(await page.locator('#mode').inputValue(),'combined');
  await page.locator('#mode').selectOption('individual');
  await upload('#answers',[pdf('mock-a.pdf',2),pdf('mock-b.pdf',1)],'答案を取り込みました');
  assert.equal(await page.locator('#student-list tr').count(),2);
  assert.equal(await page.locator('#answer-summary').innerText(),'2 人分 / 3 ページ');
  await page.locator('#student-list input').nth(0).fill('００１');
  assert.equal(await page.locator('#student-list input').nth(0).inputValue(),'001');
  page.once('dialog',d=>d.accept());await page.locator('#student-sequence').click();
  assert.equal(await page.locator('#student-list input').nth(1).inputValue(),'002');
  await page.locator('#student-list input').nth(1).fill('001');
  await page.locator('#student-sequence').click();
  assert.match(await page.locator('#import-status').innerText(),/一致しません/);
  assert.equal(await page.locator('#student-list input').nth(1).getAttribute('aria-invalid'),'true');
  await page.locator('#student-list input').nth(1).fill('002');
  assert.equal(await page.locator('#student-list input').nth(0).getAttribute('aria-invalid'),'false');
  await upload('#model',[pdf('mock-key.pdf',1)],'模範解答を取り込みました');
  assert.equal(await page.locator('#student-list input').nth(0).inputValue(),'001');
  await page.locator('#mode').selectOption('combined');await page.locator('#pages-per').fill('2');
  await upload('#answers',[pdf('mock-invalid.pdf',3)],'取り込み失敗');
  assert.equal(await page.locator('#student-list input').nth(0).inputValue(),'001');
  await upload('#answers',[{name:'fake.pdf',mimeType:'application/pdf',buffer:Buffer.from('invalid')}],'取り込み失敗');
  assert.equal(await page.locator('#student-list tr').count(),2);
  await upload('#answers',[pdf('mock-combined.pdf',4)],'答案を取り込みました');
  assert.equal(await page.locator('#answer-summary').innerText(),'2 人分 / 4 ページ');
  assert.match(await page.locator('#student-list tr').nth(1).innerText(),/3–4/);
  await page.getByText('ページ分割の手動修正',{exact:true}).click();
  await page.locator('#split-plan').fill('2,3');await page.locator('#apply-split').click();
  assert.match(await page.locator('#import-status').innerText(),/最後のページ/);
  await page.locator('#split-plan').fill('1,4');page.once('dialog',d=>d.accept());await page.locator('#apply-split').click();
  assert.match(await page.locator('#student-list tr').nth(1).innerText(),/2–4/);
  await page.locator('#split-plan').fill('2,4');page.once('dialog',d=>d.accept());await page.locator('#apply-split').click();
  assert.match(await page.locator('#student-list tr').nth(1).innerText(),/3–4/);
  await upload('#answers',[pdf('mock-duplicate-a.pdf',4),pdf('mock-duplicate-b.pdf',4)],'取り込み失敗');
  assert.match(await page.locator('#import-status').innerText(),/重複/);
  await page.locator('#student-list input').nth(0).fill('0007');
  await page.locator('#student-list input').nth(1).fill('0008');
  await page.locator('#to-setup').click();await page.locator('#preview-doc').selectOption('m');
  await page.waitForFunction(()=>document.querySelector('#preview-status').textContent==='ページ 1 / 1');
  const pixel=await page.locator('#pdf-preview').evaluate(c=>Array.from(c.getContext('2d').getImageData(40,130,1,1).data));
  assert.ok(pixel[0]<30&&pixel[1]<30&&pixel[2]<30,'rendered fixture black area');
  await page.locator('#preview-page').fill('2');await page.waitForFunction(()=>document.querySelector('#preview-status').textContent.includes('範囲外'));
  assert.match(await page.locator('#preview-status').innerText(),/範囲外/);
  // STEP 5: template creation with real pointer events, including a page in student 2.
  await page.locator('#question-label').fill('問1');
  assert.equal(await page.locator('#question-max').inputValue(),'2');
  await page.locator('#question-max').fill('5');
  await page.locator('#question-criterion').selectOption('思考・判断・表現');
  await page.locator('#question-rubric').fill('立式3点・計算2点');
  await page.locator('#question-add').click();
  assert.match(await page.locator('#template-summary').innerText(),/1 問 \/ 5 点/);
  await page.locator('#question-label').fill('問2');await page.locator('#question-max').fill('3');
  await page.locator('#question-add').click();
  await page.locator('#question-up').click();
  assert.equal(await page.locator('#question-select option').nth(1).innerText(),'問2（3点）');
  await page.locator('#question-down').click();
  page.once('dialog',d=>d.accept());await page.locator('#question-delete').click();
  await page.locator('#question-select').selectOption('q-1');
  assert.equal(await page.locator('#question-rubric').inputValue(),'立式3点・計算2点');
  async function show(key,n){
    await page.locator('#preview-doc').selectOption(key);await page.locator('#preview-page').fill(String(n));
    await page.waitForFunction(n=>document.querySelector('#preview-status').textContent.startsWith('ページ '+n+' / '),n);
    await page.waitForFunction(()=>!document.querySelector('#preview-doc').disabled);
  }
  async function fitFixture(){
    await page.locator('#preview-fit').click();
    await page.locator('#preview-minus').click();
    await page.locator('#preview-minus').click();
  }
  async function swipe(x,y,X,Y,reverse=false){
    const c=page.locator('#pdf-preview');await c.scrollIntoViewIfNeeded();const b=await c.boundingBox();
    // Fit the page for full-page pointer fixtures. Separate zoom alignment checks below.
    const a={x:b.x+x*b.width,y:b.y+y*b.height},z={x:b.x+X*b.width,y:b.y+Y*b.height};
    const p=reverse?z:a,q=reverse?a:z;
    await page.mouse.move(p.x,p.y);await page.mouse.down();await page.mouse.move(q.x,q.y,{steps:4});await page.mouse.up();
  }
  async function drag(kind,x,y,X,Y,reverse=false,save=true){
    await page.locator('#region-kind').selectOption(kind);
    await fitFixture();await swipe(x,y,X,Y,reverse);
    if(save){await page.locator('#region-save').click();assert.match(await page.locator('#template-status').innerText(),/更新しました/);}
    else assert.equal(await page.locator('#region-save').isDisabled(),true);
  }
  await page.locator('#same-layout').click();assert.equal(await page.locator('#same-layout').isChecked(),false);assert.match(await page.locator('#template-status').innerText(),/ページ数が一致/);
  assert.equal(await page.locator('#auto-writing-regions').isChecked(),true);
  await page.locator('#auto-writing-regions').uncheck();
  await show('a0',3);
  await drag('studentId',.05,.05,.3,.15);
  await drag('name',.35,.05,.65,.15,true);
  await drag('total',.7,.05,.95,.2);
  await show('a0',4);
  await drag('answer',.1,.3,.7,.8,true);
  await drag('mark',.75,.3,.95,.65);
  await drag('model',.1,.2,.7,.8,false,false);
  await show('m',1);
  await drag('model',.1,.2,.8,.7);
  assert.match(await page.locator('#template-summary').innerText(),/範囲 6 \/ 6/);
  await page.locator('#template-check').click();
  await page.waitForFunction(()=>document.querySelector('#template-verification').textContent.startsWith('形状照合済み'));
  await page.locator('#template-transfer summary').click();
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#template-save').click()]);
  await page.locator('#template-transfer summary').click();
  assert.match(download.suggestedFilename(),/-採点設定-\d{12}(?:-\d+)?\.json$/);
  const data=readFileSync(await download.path()),t=JSON.parse(data);
  assert.deepEqual(Object.keys(t).sort(),['questions','regions','schemaVersion']);
  assert.equal(t.regions.name.page,1);assert.equal(t.questions[0].regions.answer.page,2);assert.equal(t.questions[0].regions.model.page,1);
  assert.ok(t.questions[0].regions.answer.rect.every((v,i)=>Math.abs(v-[20,32,140,112][i])<1.5));
  assert.equal(t.questions[0].max,5);assert.equal(t.questions[0].criterion,'思考・判断・表現');
  async function loadTemplate(buffer,expected){
    await page.locator('#template-transfer summary').click();
    await page.locator('#template-load').setInputFiles({name:'template.json',mimeType:'application/json',buffer});
    await page.waitForFunction(()=>!document.querySelector('#template-load').disabled);
    assert.ok((await page.locator('#template-status').textContent()).includes(expected),'completed template status mismatch');
    await page.locator('#template-transfer summary').click();
  }
  await loadTemplate(Buffer.from(JSON.stringify({...t,schemaVersion:99})),'読み込み失敗');
  assert.match(await page.locator('#template-verification').innerText(),/形状照合済み/);
  const bad=structuredClone(t);bad.questions[0].regions.answer.rotation=90;
  await loadTemplate(Buffer.from(JSON.stringify(bad)),'読み込みました');
  await page.locator('#template-check').click();
  await page.waitForFunction(()=>document.querySelector('#template-verification').textContent.startsWith('形状照合失敗'));
  await loadTemplate(data,'読み込みました');
  await page.locator('#template-check').click();
  await page.waitForFunction(()=>document.querySelector('#template-verification').textContent.startsWith('形状照合済み'));
  console.log('STEP 5 browser: metadata, ordering, 6 region drag, reverse drag, student-relative pages, wrong source refusal, geometry match/mismatch, JSON download/import, invalid schema retention: PASS');
  const draft=structuredClone(t),draftQuestion=draft.questions[0];
  draftQuestion.regions={answer:null,mark:null,model:null};
  draft.questions.push({...structuredClone(draftQuestion),id:'q-2',label:'問2'});
  await loadTemplate(Buffer.from(JSON.stringify(draft)),'読み込みました');
  await page.locator('#auto-writing-regions').check();
  await show('a0',4);await fitFixture();
  const canvasHash=()=>page.locator('#pdf-preview').evaluate(c=>c.toDataURL());
  const beforeGrid=await canvasHash();
  await page.locator('#pdf-grid').check();await page.locator('#grid-spacing').fill('10');
  await page.locator('#grid-snap').check();
  const grid=page.locator('#grid-overlay');
  assert.equal(await grid.isVisible(),true);
  assert.equal(await canvasHash(),beforeGrid);
  const pitch=()=>grid.evaluate(e=>parseFloat(e.style.backgroundSize));
  const originalPitch=await pitch();
  await page.locator('#preview-plus').click();
  assert.ok(Math.abs(await pitch()/originalPitch-1.5)<.02);
  await page.locator('#preview-minus').click();
  const saveTemplate=async()=>{
    await page.locator('#template-transfer summary').click();
    const [d]=await Promise.all([page.waitForEvent('download'),page.locator('#template-save').click()]);
    await page.locator('#template-transfer summary').click();
    return JSON.parse(readFileSync(await d.path()));
  };
  await page.locator('#question-select').selectOption('q-1');
  await page.locator('#region-kind').selectOption('answer');
  await page.locator('#region-start').click();
  assert.match(await page.locator('#region-mode').innerText(),/連続登録.*問1.*解答欄/);
  await swipe(.11,.24,.49,.45,true);
  assert.match(await page.locator('#region-mode').innerText(),/連続登録.*問2/);
  let one=(await saveTemplate()).questions[0].regions;
  assert.deepEqual(one.answer.rect.map(Math.round),[20,90,100,120]);
  assert.ok(one.mark.rect[0]>one.answer.rect[2]&&one.score.rect[0]>one.mark.rect[2]);
  await show('a0',3);
  assert.equal(await grid.isVisible(),true);
  await swipe(.76,.48,.96,.63);
  assert.match(await page.locator('#template-status').innerText(),/余白/);
  assert.match(await page.locator('#region-mode').innerText(),/個別登録.*問2.*○△×欄/);
  await page.locator('#region-undo').click();
  assert.equal((await saveTemplate()).questions[1].regions.answer,null);
  await page.locator('#region-start').click();
  await swipe(.12,.48,.47,.63);
  assert.equal(await page.locator('#region-stop').isHidden(),true);
  assert.match(await page.locator('#template-status').innerText(),/連続登録を終了/);
  // Move, resize, delete and redraw one field while retaining the other.
  await show('a0',4);
  await page.locator('#question-select').selectOption('q-1');
  await page.locator('#region-kind').selectOption('score');
  await page.locator('#grid-snap').uncheck();
  await page.locator('#region-edit').click();
  const [x,y,X,Y]=one.score.rect;
  await swipe((x+X)/400,1-(y+Y)/320,(x+X+16)/400,1-(y+Y)/320);
  const moved=(await saveTemplate()).questions[0].regions.score;
  assert.ok(moved.rect[0]>x+6);
  assert.ok(Math.abs((moved.rect[2]-moved.rect[0])-(X-x))<.01);
  await swipe((moved.rect[2]-1)/200,1-(moved.rect[1]+1)/160,(moved.rect[2]+7)/200,1-(moved.rect[1]+1)/160);
  assert.ok((await saveTemplate()).questions[0].regions.score.rect[2]>moved.rect[2]+6);
  await page.locator('#region-clear').click();
  assert.equal((await saveTemplate()).questions[0].regions.score,null);
  await drag('score',.72,.24,.87,.36);
  assert.deepEqual((await saveTemplate()).questions[0].regions.mark,one.mark);
  // A redraw of the answer preserves both already-set writing regions.
  const prior=(await saveTemplate()).questions[0].regions;
  await drag('answer',.12,.25,.44,.43);
  one=(await saveTemplate()).questions[0].regions;
  assert.deepEqual(one.mark,prior.mark);assert.deepEqual(one.score,prior.score);
  await show('m',1);
  assert.equal(await grid.isVisible(),true);
  await page.locator('#region-kind').selectOption('model');
  await page.locator('#region-start').click();await page.keyboard.press('Escape');
  assert.equal(await page.locator('#region-stop').isHidden(),true);
  await page.locator('#region-start').click();await page.locator('#region-stop').click();
  assert.equal(await page.locator('#region-stop').isHidden(),true);
  await page.locator('#region-start').click();
  await swipe(.1,.25,.55,.42);await swipe(.1,.55,.55,.72);
  assert.equal(await page.locator('#region-stop').isHidden(),true);
  assert.ok((await saveTemplate()).questions.every(q=>q.regions.model));
  await page.locator('#pdf-grid').uncheck();assert.equal(await grid.isHidden(),true);
  await page.locator('#pdf-grid').check();
  // The released shared-layout workflow can register both answer and model together.
  await page.locator('#tab-import').click();
  await upload('#model',[pdf('mock-shared-key.pdf',2)],'模範解答を取り込みました');
  await page.locator('#tab-setup').click();await show('m',1);
  await loadTemplate(Buffer.from(JSON.stringify(draft)),'読み込みました');
  await page.locator('#same-layout').check();await show('m',1);
  await page.locator('#question-select').selectOption('q-1');await page.locator('#region-kind').selectOption('answer');
  await page.locator('#region-start').click();
  await swipe(.11,.24,.49,.45);await swipe(.11,.52,.49,.75);
  const shared=(await saveTemplate()).questions;
  assert.equal(await page.locator('#region-stop').isHidden(),true);
  for(const q of shared){
    assert.ok(q.regions.answer&&q.regions.mark&&q.regions.score);
    assert.deepEqual(q.regions.answer,q.regions.model);
  }
  await page.locator('#tab-import').click();
  await upload('#model',[pdf('mock-key.pdf',1)],'模範解答を取り込みました');
  await page.locator('#tab-setup').click();await show('m',1);
  await loadTemplate(data,'読み込みました');
  console.log('Setup grid, snap, continuous registration, shared layout, editing and fallback: PASS');
  // STEP 6: distinct pixels verify student-relative page mapping and question changes.
  const t2=structuredClone(t),q2=structuredClone(t.questions[0]);
  q2.id='q-2';q2.label='問2';q2.max=3;q2.criterion='知識・技能';q2.rubric='計算3点';
  q2.regions.answer.page=1;q2.regions.answer.rect=[95,65,115,85];q2.regions.mark.page=1;
  q2.regions.mark.rect=[150,57,168,74];q2.regions.score={...q2.regions.mark,rect:[173,57,195,74]};
  q2.regions.model.rect=[20,30,70,80];t2.questions.push(q2);
  await loadTemplate(Buffer.from(JSON.stringify(t2)),'読み込みました');
  await page.locator('#tab-grade').click();
  assert.equal(await page.locator('#grade-content').isHidden(),true);
  await page.locator('#tab-setup').click();await page.locator('#template-check').click();
  await page.waitForFunction(()=>document.querySelector('#template-verification').textContent.startsWith('形状照合済み'));
  await page.locator('#tab-grade').click();assert.equal(await page.locator('#grade-list tr').count(),2);assert.match(await page.locator('#grade-list tr').first().innerText(),/0007/);
  async function ready(selector){
    await page.waitForFunction(s=>document.querySelector(s)?.dataset.renderState==='ready',selector);
  }
  async function blackAt(selector,x,y,region){
    return page.locator(selector+' canvas').evaluate((c,{x,y,region})=>{
      const [a,b,A,B]=region.rect;
      const p=c.getContext('2d').getImageData(Math.floor((x-a)/(A-a)*c.width),Math.floor((B-y)/(B-b)*c.height),1,1).data;
      return p[0]<50&&p[1]<50&&p[2]<50&&p[3]>200;
    },{x,y,region});
  }
  const scoreRow=i=>page.locator('#grade-list tr[data-student-index="'+i+'"]');
  const crop=(i,label)=>`#grade-list tr[data-student-index="${i}"] .crop-slot:has(canvas[aria-label="${label} ${i+1}"])`;
  const answer=i=>crop(i,'解答欄');
  const name=i=>crop(i,'氏名欄');
  const startScoring=async()=>{
    if(await page.locator('#grade-start').isVisible()){
      for(const box of await page.locator('#grade-list .review-check input').all()){
        if(!await box.isChecked()){await box.scrollIntoViewIfNeeded();await box.check();}
      }
      await page.locator('#grade-start').click();
    }
    if(await page.locator('#grade-all-rows').isVisible())await page.locator('#grade-all-rows').check();
  };
  const enterScoring=async()=>{await page.locator('#tab-grade').click();await startScoring();};
  assert.equal(await page.locator('#grade-review-actions').isVisible(),true);
  assert.equal(await page.locator('#grade-question').isHidden(),true);
  assert.equal(await page.locator(answer(0)).count(),0);
  assert.equal(await page.locator('#grade-model-image .crop-slot').count(),0);
  await ready(name(0));await ready(name(1));await ready(crop(0,'学籍番号欄'));
  const hasPdfFrame=selector=>page.locator(selector).evaluate(c=>{
    const s=getComputedStyle(c);return s.outlineStyle==='solid'&&s.outlineWidth==='2px'&&s.outlineOffset==='-2px';
  });
  assert.ok(await hasPdfFrame(name(0)+' canvas'));
  assert.ok(await hasPdfFrame(crop(0,'学籍番号欄')+' canvas'));
  assert.equal(await blackAt(name(0),85,143,t.regions.name),true);
  assert.equal(await blackAt(name(1),85,143,t.regions.name),false);
  assert.equal(await page.locator('#grade-start').isDisabled(),true);
  await startScoring();
  assert.equal(await page.locator('#grade-review-actions').isHidden(),true);
  await ready('#grade-model-image .crop-slot');await ready(answer(0));await ready(answer(1));
  assert.ok(await hasPdfFrame('#grade-model-image canvas'));
  assert.ok(await hasPdfFrame(answer(0)+' canvas'));
  assert.equal(await blackAt(answer(0),105,75,t.questions[0].regions.answer),true);
  assert.equal(await blackAt(answer(1),105,75,t.questions[0].regions.answer),false);
  assert.equal(await blackAt('#grade-model-image .crop-slot',45,55,t.questions[0].regions.model),true);
  await page.locator('#grade-next').click();await ready(answer(0));
  assert.match(await page.locator('#grade-meta').innerText(),/問2.*3点/);
  assert.equal(await blackAt(answer(0),105,75,q2.regions.answer),false);
  await page.locator('#grade-prev').click();await ready(answer(0));
  assert.equal(await blackAt(answer(0),105,75,t.questions[0].regions.answer),true);
  await page.locator('#grade-hide-name').check();assert.equal(await page.locator(name(0)).isHidden(),true);
  await page.locator('#grade-hide-name').uncheck();
  // STEP 7: score controls require the complete roster and rendered images.
  const confirmRow=async i=>{await page.getByRole('checkbox',{name:'本人照合 '+(i+1),exact:true}).check();};
  const full=(i,n)=>scoreRow(i).getByRole('button',{name:'○ '+n,exact:true});
  const zero=i=>scoreRow(i).getByRole('button',{name:'× 0',exact:true});
  const partial=i=>scoreRow(i).getByRole('button',{name:'△ 登録',exact:true});
  const mark=i=>scoreRow(i).locator('.score-mark');
  await page.locator('#tab-import').click();
  await page.locator('#student-list input').nth(1).fill('0007');
  await page.locator('#tab-grade').click();
  assert.equal(await page.locator('#grade-start').isDisabled(),true);
  await page.locator('#tab-import').click();
  await page.locator('#student-list input').nth(1).fill('0008');
  await page.locator('#student-list textarea').nth(0).fill('架空,名');
  await page.getByText('答案ごとの位置補正',{exact:true}).click();
  await page.locator('#adjust-student').selectOption('1');await page.locator('#adjust-x').fill('2');await page.locator('#adjust-y').fill('1');
  await page.locator('#apply-adjust').click();
  assert.match(await page.locator('#student-list tr').nth(1).innerText(),/補正 2, 1/);
  await page.locator('#tab-setup').click();await page.locator('#template-check').click();
  await page.waitForFunction(()=>document.querySelector('#template-verification').textContent.startsWith('形状照合済み'));
  await page.locator('#tab-grade').click();
  assert.equal(await page.locator('#grade-review-actions').isVisible(),true);
  await confirmRow(0);
  await scoreRow(0).focus();await page.keyboard.press('z');
  assert.equal(await page.locator('#grade-start').isDisabled(),true);
  assert.equal(await page.locator('#grade-question').isHidden(),true);
  await startScoring();
  assert.equal(await mark(0).innerText(),'未採点');
  await ready(answer(0));
  await page.getByRole('button',{name:'解答欄 1を拡大',exact:true}).click();
  await ready('#crop-large .crop-slot');
  assert.ok(await page.locator('#crop-large canvas').evaluate(c=>c.width)>await page.locator(answer(0)+' canvas').evaluate(c=>c.width));
  // Reopen in the same browser task, before the old dialog's close event fires.
  const reopenedBeforeClose=await scoreRow(0).evaluate(row=>{
    const dialog=document.querySelector('#crop-dialog');
    const closed=new Promise(resolve=>dialog.addEventListener('close',()=>resolve(dialog.open),{once:true}));
    document.querySelector('#crop-close').click();
    row.focus();
    row.dispatchEvent(new KeyboardEvent('keydown',{key:' ',code:'Space',bubbles:true,cancelable:true}));
    return closed;
  });
  assert.equal(reopenedBeforeClose,true);
  assert.equal(await page.locator('#crop-dialog').isVisible(),true);
  await ready('#crop-large .crop-slot');
  await page.keyboard.press('Space');
  assert.equal(await page.locator('#crop-dialog').isHidden(),true);
  const focusedStudent=()=>page.evaluate(()=>document.activeElement?.dataset.studentIndex);
  await page.keyboard.press('Enter');assert.equal(await focusedStudent(),'1');
  await page.keyboard.press('Shift+Enter');assert.equal(await focusedStudent(),'0');
  await page.keyboard.press('n');assert.match(await page.locator('#grade-meta').innerText(),/問2.*3点/);
  assert.equal(await focusedStudent(),'0');
  await page.keyboard.press('p');assert.match(await page.locator('#grade-meta').innerText(),/問1.*5点/);
  assert.equal(await focusedStudent(),'0');
  await page.getByRole('checkbox',{name:'選択 1',exact:true}).check();
  await page.getByRole('checkbox',{name:'選択 2',exact:true}).check();
  page.once('dialog',d=>d.accept());await page.locator('#batch-full').click();
  assert.equal(await mark(0).innerText(),'○ 5点');assert.equal(await mark(1).innerText(),'○ 5点');
  await page.locator('#score-undo').click();await page.locator('#score-undo').click();
  assert.equal(await mark(0).innerText(),'未採点');assert.equal(await mark(1).innerText(),'未採点');
  await scoreRow(0).focus();await page.keyboard.press('c');
  assert.equal(await mark(0).innerText(),'△ 3点');
  assert.equal(await focusedStudent(),'1');
  await scoreRow(0).focus();
  await page.keyboard.press('5');await page.keyboard.press('9');
  assert.equal(await mark(0).innerText(),'△ 3点');
  assert.equal(await focusedStudent(),'0');
  await page.keyboard.press('2');assert.equal(await mark(0).innerText(),'△ 2点');
  assert.equal(await focusedStudent(),'1');
  await page.locator('#score-undo').click();await page.locator('#score-undo').click();
  await scoreRow(0).focus();await page.keyboard.press('z');
  assert.equal(await mark(0).innerText(),'○ 5点');
  await full(0,5).click();assert.equal(await mark(0).innerText(),'○ 5点');
  await scoreRow(1).focus();await page.keyboard.press('x');
  assert.equal(await mark(1).innerText(),'×');
  await zero(1).click();assert.equal(await mark(1).innerText(),'×');
  console.log('Identity review, grading keyboard shortcuts, answer zoom toggle and score bounds: PASS');
  assert.match(await page.locator('#score-progress-text').innerText(),/2 \/ 2 人.*2 \/ 4 箇所/);
  await scoreRow(0).locator('input[type=number]').fill('6');await partial(0).click();
  assert.equal(await mark(0).innerText(),'○ 5点');
  await scoreRow(0).locator('input[type=number]').fill('2');await partial(0).click();
  assert.equal(await mark(0).innerText(),'△ 2点');
  await page.locator('#grade-filter').selectOption('partial');assert.equal(await scoreRow(1).isHidden(),true);await page.locator('#grade-filter').selectOption('all');
  await page.locator('#score-undo').click();assert.equal(await mark(0).innerText(),'○ 5点');
  await scoreRow(1).getByRole('button',{name:'未採点に戻す',exact:true}).click();assert.equal(await mark(1).innerText(),'未採点');
  await page.locator('#score-undo').click();assert.equal(await mark(1).innerText(),'×');
  await scoreRow(1).focus();await page.keyboard.press('Control+y');assert.equal(await mark(1).innerText(),'未採点');await page.keyboard.press('Control+z');assert.equal(await mark(1).innerText(),'×');
  await page.locator('#tab-results').click();
  assert.match(await page.locator('#results-list tr').first().innerText(),/未確定/);
  await page.locator('#tab-import').click();
  assert.equal(await page.locator('#answers').isDisabled(),true);
  assert.equal(await page.locator('#model').isDisabled(),true);
  assert.equal(await page.locator('#student-list input').first().isDisabled(),true);
  await page.locator('#tab-setup').click();
  assert.equal(await page.locator('#question-add').isDisabled(),true);
  assert.equal(await page.locator('#template-load').isDisabled(),true);
  await page.locator('#tab-grade').click();await page.locator('#grade-next').click();
  await full(0,3).click();
  await page.locator('#tab-results').click();
  assert.equal(await page.locator('#results-list tr').first().locator('td').nth(2).innerText(),'8');
  assert.match(await page.locator('#results-head').innerText(),/思考・判断・表現[\s\S]*満点 5/);
  assert.equal(await page.locator('#results-list tr').first().locator('td').nth(3).innerText(),'5');
  assert.match(await page.locator('#results-head').innerText(),/知識・技能[\s\S]*満点 3/);
  assert.equal(await page.locator('#results-list tr').first().locator('td').nth(4).innerText(),'3');
  assert.equal(await page.locator('#results-list tr').first().locator('td').nth(1).innerText(),'架空,名');
  assert.match(await page.locator('#results-list tr').nth(1).innerText(),/未確定/);
  // STEP 8: incomplete CSV and individual PDF of the completed student.
  assert.equal(await page.locator('#export-zip').isDisabled(),true);
  async function exportDownload(selector,name){
    let d;try{[d]=await Promise.all([page.waitForEvent('download',{timeout:15000}),page.locator(selector).click()]);}catch(e){throw Error('Download '+selector+' failed: '+await page.locator('#results-status').textContent()+' / '+await page.locator('#backup-status-results').textContent(),{cause:e});}
    const suffix={'grades.csv':/-成績一覧-\d{12}(?:-\d+)?\.csv$/,'grading.json':/-採点途中-\d{12}(?:-\d+)?\.json$/,'grading-backup.zip':/-完全バックアップ-\d{12}(?:-\d+)?\.zip$/,'graded-answers.zip':/-採点済み答案-\d{12}(?:-\d+)?\.zip$/}[name]??/-採点済み答案-(?:[A-Za-z0-9_-]+-)?\d{3}-\d{12}(?:-\d+)?\.pdf$/;
    assert.match(d.suggestedFilename(),suffix);return await d.path();
  }
  const csvIncomplete=readFileSync(await exportDownload('#export-csv','grades.csv'));
  assert.deepEqual([...csvIncomplete.subarray(0,3)],[239,187,191]);
  assert.match(csvIncomplete.toString(),/"0008","","0","5","","3","","8","0","",""/);
  await page.locator('#export-student').selectOption('0');
  const single=readFileSync(await exportDownload('#export-pdf','student-001-0007.pdf'));
  assert.equal(single.subarray(0,5).toString(),'%PDF-');
  // STEP 9: save incomplete grading and restore on a fresh page.
  const jsonBackup=readFileSync(await exportDownload('#backup-json-results','grading.json'));
  const zipBackup=readFileSync(await exportDownload('#backup-zip-results','grading-backup.zip'));
  const saved=JSON.parse(jsonBackup);
  assert.equal(saved.position.questionId,'q-2');assert.equal(saved.students[0].id,'0007');
  assert.equal(saved.students[0].name,'架空,名');assert.equal(saved.schemaVersion,2);assert.equal(saved.students[1].dx,2);assert.equal(saved.students[1].dy,1);assert.equal(saved.students[1].reviewed,true);assert.equal(saved.scores[1]['q-1'],0);
  assert.deepEqual(saved.template.questions[1].regions.score,q2.regions.score);
  assert.equal(Object.hasOwn(saved.scores[1],'q-2'),false);assert.ok(saved.history.length>0);
  assert.match(saved.answers[0].sha256,/^[a-f0-9]{64}$/);
  const zipInfo=execFileSync('python3',['-c',[
    'import zipfile,sys,hashlib,json',
    'with zipfile.ZipFile(sys.argv[1]) as z:',
    ' assert z.testzip() is None',
    ' assert set(z.namelist())=={"grading.json","model.pdf","answer-001.pdf"}',
    ' d=json.loads(z.read("grading.json"))',
    ' assert hashlib.sha256(z.read("answer-001.pdf")).hexdigest()==d["answers"][0]["sha256"]',
    ' assert hashlib.sha256(z.read("model.pdf")).hexdigest()==d["model"]["sha256"]',
    ' print("Backup ZIP independent hash check: PASS")'
  ].join('\n'),await exportDownload('#backup-zip-results','grading-backup.zip')],{encoding:'utf8'});
  console.log(zipInfo.trim());
  const acceptReload=d=>d.accept();page.on('dialog',acceptReload);await page.reload({waitUntil:'load'});page.off('dialog',acceptReload);await page.locator('#synthetic').check();
  const zipInput=buffer=>({name:'grading-backup.zip',mimeType:'application/zip',buffer});
  await page.locator('#restore-zip').setInputFiles(zipInput(zipBackup));await page.locator('#restore-run-zip').click();
  await page.waitForFunction(()=>document.querySelector('#backup-status').textContent.includes('復元完了'));
  await page.waitForFunction(()=>!document.querySelector('#panel-grade').hidden);
  assert.match(await page.locator('#grade-meta').innerText(),/問2/);
  await page.locator('#grade-all-rows').check();
  assert.equal(await mark(0).innerText(),'○ 3点');assert.equal(await mark(1).innerText(),'未採点');
  await page.locator('#tab-exam').click();
  const badBackup=structuredClone(saved);badBackup.history[0].before=2;
  const jsonInput=x=>({name:'grading.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(x))});
  await page.locator('#restore-json').setInputFiles(jsonInput(badBackup));
  await page.locator('#restore-answers').setInputFiles(pdf('renamed.pdf',4));
  await page.locator('#restore-model').setInputFiles(pdf('renamed-model.pdf',1));
  page.once('dialog',d=>d.accept());await page.locator('#restore-run-json').click();
  await page.waitForFunction(()=>document.querySelector('#backup-status').textContent.includes('復元失敗'));
  assert.match(await page.locator('#backup-status').innerText(),/現在の採点状態は保持/);
  await page.locator('#restore-json').setInputFiles(jsonInput(saved));
  await page.locator('#restore-answers').setInputFiles({name:'wrong.pdf',mimeType:'application/pdf',buffer:fixture(4,{rotation:90})});
  page.once('dialog',d=>d.accept());await page.locator('#restore-run-json').click();
  await page.waitForFunction(()=>document.querySelector('#backup-status').textContent.includes('SHA-256不一致'));
  await page.locator('#tab-results').click();assert.equal(await page.locator('#results-list tr').first().locator('td').nth(2).innerText(),'8');
  await page.locator('#tab-exam').click();
  const corrupted=Buffer.from(zipBackup);corrupted[40]^=1;
  await page.locator('#restore-zip').setInputFiles(zipInput(corrupted));
  page.once('dialog',d=>d.accept());await page.locator('#restore-run-zip').click();
  await page.waitForFunction(()=>document.querySelector('#backup-status').textContent.includes('復元失敗'));
  await page.locator('#restore-answers').setInputFiles(pdf('renamed.pdf',4));
  // Fault injection: one render failure after state swap; the prior session must survive.
  await page.evaluate(()=>{const node=document.getElementById('student-list'),original=node.replaceChildren;node.replaceChildren=function(){node.replaceChildren=original;throw Error('synthetic render failure');};});
  page.once('dialog',d=>d.accept());await page.locator('#restore-run-json').click();
  await page.waitForFunction(()=>document.querySelector('#backup-status').textContent.includes('synthetic render failure'));
  assert.match(await page.locator('#backup-status').innerText(),/現在の採点状態は保持/);
  await page.locator('#tab-results').click();assert.equal(await page.locator('#results-list tr').first().locator('td').nth(2).innerText(),'8');
  await page.locator('#tab-exam').click();
  page.once('dialog',d=>d.accept());await page.evaluate(()=>{document.getElementById('restore-run-json').click();document.getElementById('operation-cancel').click();});
  await page.waitForFunction(()=>document.querySelector('#backup-status').textContent.includes('処理を中止'));
  page.once('dialog',d=>d.accept());await page.locator('#restore-run-json').click();
  await page.waitForFunction(()=>document.querySelector('#backup-status').textContent.includes('復元完了'));
  await page.waitForFunction(()=>!document.querySelector('#panel-grade').hidden);
  assert.match(await page.locator('#grade-meta').innerText(),/問2/);
  await page.locator('#tab-import').click();assert.equal(await page.locator('#student-list input').first().inputValue(),'0007');
  assert.equal(await page.locator('#student-list textarea').first().inputValue(),'架空,名');
  assert.equal(await page.locator('#answers').isDisabled(),true);
  await page.locator('#tab-results').click();
  console.log('STEP 9 browser: JSON/ZIP checkpoint, reload, scores and question restored, history mismatch, wrong hash, corrupt ZIP, renamed original PDF, locked session: PASS');

  await page.locator('#tab-grade').click();await page.locator('#grade-prev').click();
  await page.locator('#score-undo').click();assert.match(await page.locator('#grade-meta').innerText(),/問2/);
  assert.equal(await mark(0).innerText(),'未採点');
  await full(0,3).click();await scoreRow(1).locator('input[type=number]').fill('1');await partial(1).click();
  await page.locator('#tab-results').click();
  assert.equal(await page.locator('#results-list tr').nth(1).locator('td').nth(2).innerText(),'1');
  assert.match(await page.locator('#results-summary').innerText(),/2 \/ 2 人採点完了/);
  assert.equal(await page.locator('#export-zip').isDisabled(),false);

  // Check actual geometry and clipping (including scroll ancestors), not hidden document overflow.
  async function desktopControls(ids){
    const result=await page.evaluate(ids=>{
      const bad=[];
      const fits=(a,b)=>a.top>=b.top-1&&a.left>=b.left-1&&a.bottom<=b.bottom+1&&a.right<=b.right+1;
      for(const id of ids){
        const node=document.getElementById(id),r=node.getBoundingClientRect();
        if(!r.width||!r.height||!fits(r,{left:0,top:0,right:innerWidth,bottom:innerHeight})){bad.push(id);continue;}
        const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
        if(!hit||!node.contains(hit)){bad.push(id+' obscured');continue;}
        for(let parent=node.parentElement;parent&&parent!==document.body;parent=parent.parentElement){
          const style=getComputedStyle(parent),b=parent.getBoundingClientRect();
          if((/(auto|scroll|hidden|clip)/.test(style.overflowY)&&(r.top<b.top-1||r.bottom>b.bottom+1))||
             (/(auto|scroll|hidden|clip)/.test(style.overflowX)&&(r.left<b.left-1||r.right>b.right+1))){bad.push(id+' clipped');break;}
        }
      }
      return {bad,docWidth:document.documentElement.scrollWidth,docHeight:document.documentElement.scrollHeight,width:innerWidth,height:innerHeight};
    },ids);
    assert.deepEqual(result.bad,[],'desktop controls out of view: '+result.bad.join(', '));
    assert.ok(result.docWidth<=result.width+1&&result.docHeight<=result.height+1,'desktop document overflows: '+JSON.stringify(result));
  }
  for(const [width,height] of [[1240,760],[1280,800],[1366,768],[1920,1080]]){
    await page.setViewportSize({width,height});
    await page.locator('#tab-exam').click();
    await desktopControls(['exam-name','subject','synthetic','to-import','demo-start','backup-json','backup-zip','restore-run-json','restore-run-zip']);
    await page.locator('#tab-import').click();
    await desktopControls(['mode','pages-per','answers','model','to-setup']);
    await page.locator('#tab-setup').click();
    await desktopControls(['preview-doc','preview-page','preview-minus','preview-fit','preview-plus','pdf-grid','grid-spacing','grid-snap','same-layout','auto-writing-regions','question-select','question-label','question-max','question-criterion','question-rubric','question-add','question-update','question-delete','region-kind','region-save','region-clear','region-edit','region-undo','region-start','template-check']);
    // The visual overlay must remain exactly aligned with the rendered canvas.
    await page.locator('#preview-doc').selectOption('m');
    await page.locator('#preview-page').fill('1');
    await page.waitForFunction(()=>document.querySelector('#preview-status').textContent.startsWith('ページ 1 / '));
    await page.waitForFunction(()=>!document.querySelector('#preview-doc').disabled);
    const aligned=await page.evaluate(()=>{
      const c=document.getElementById('pdf-preview'),a=c.getBoundingClientRect(),b=document.getElementById('range-overlay').getBoundingClientRect();
      return a.width>0&&a.height>0&&['left','top','width','height'].every(k=>Math.abs(a[k]-b[k])<1)&&Math.abs(a.width/a.height-c.width/c.height)<.01;
    });
    assert.ok(aligned,'preview overlay and aspect ratio');
    assert.ok(await hasPdfFrame('#pdf-preview'),'full-page PDF frame');
    await page.locator('#preview-fit').click();await page.locator('#preview-plus').click();
    assert.ok(await page.evaluate(()=>{const a=document.getElementById('pdf-preview').getBoundingClientRect(),b=document.getElementById('range-overlay').getBoundingClientRect();return ['left','top','width','height'].every(k=>Math.abs(a[k]-b[k])<1);}), 'zoom overlay alignment');assert.ok(await hasPdfFrame('#pdf-preview'),'zoomed PDF frame');await page.locator('#preview-fit').click();
    await page.locator('#tab-grade').click();
    await page.locator('#tab-identity').click();
    assert.equal(await page.locator('#panel-identity').isVisible(),true);
    await desktopControls(['roster-file','identity-edit','identity-prev','identity-match','identity-mismatch','grade-review-count','grade-start','grade-scroll']);
    await page.locator('#grade-start').click();
    await desktopControls(['desk-prev','desk-next','desk-full','desk-zero','desk-points','desk-partial','desk-save','desk-pdf','desk-zip','grade-prev','grade-next','grade-question','grade-count','score-progress','score-progress-text','score-undo','score-redo','grade-scroll']);
    const row=scoreRow(0);
    await row.focus();await ready(answer(0));
    const layout=await page.evaluate(()=>{
      const rect=id=>document.getElementById(id).getBoundingClientRect();
      const list=rect('grade-scroll'),desk=rect('grade-desk');
      return {sideBySide:list.right<=desk.left,deskFits:desk.bottom<=innerHeight,listHeight:list.height,
        pageFits:document.documentElement.scrollHeight<=innerHeight&&document.documentElement.scrollWidth<=innerWidth,
        tabsInHeader:document.getElementById('tabs').previousElementSibling?.tagName==='H1'};
    });
    assert.ok(layout.sideBySide&&layout.deskFits&&layout.pageFits&&layout.tabsInHeader);
    assert.ok(layout.listHeight>height*0.7);
    await page.locator('#desk-next').click();
    assert.match(await page.locator('#desk-student').innerText(),/0008/);
    await page.locator('#desk-prev').click();
    assert.match(await page.locator('#desk-student').innerText(),/0007/);
    assert.equal(await page.locator('#desk-full').isEnabled(),true);
    assert.equal(await page.locator('#desk-zip').isEnabled(),true);
    if(width===1366)await exportDownload('#desk-pdf','student-001-0007.pdf');
    await page.locator('#tab-results').click();
    await desktopControls(['results-summary','export-student','export-pdf','export-zip','export-csv','backup-json-results','backup-zip-results','score-reset']);
  }
  await page.setViewportSize({width:1280,height:800});
  console.log('PC layouts 1240×760, 1280×800, 1366×768 and 1920×1080, all tabs and docked navigation: PASS');
  const zipPath=await exportDownload('#export-zip','graded-answers.zip');
  const result=execFileSync('python3',['-c',[
    'import zipfile, csv, io, sys',
    'with zipfile.ZipFile(sys.argv[1]) as z:',
    ' assert z.testzip() is None',
    ' assert set(z.namelist()) == {"student-001-0007.pdf","student-002-0008.pdf","grades.csv"}',
    ' assert all(z.read(n).startswith(b"%PDF-") for n in z.namelist() if n.endswith(".pdf"))',
    ' r=list(csv.reader(io.StringIO(z.read("grades.csv").decode("utf-8-sig"))))',
    ' assert r[1][:2]==["0007","架空,名"] and r[2][0]=="0008"',
    ' assert r[1][6:10]==["8","8","5","3"] and r[2][6:10]==["1","8","0","1"]',
    ' print("Independent ZIP CRC, filenames, CSV cells: PASS")'
  ].join('\n'),zipPath],{encoding:'utf8'});
  console.log(result.trim());
  console.log('STEP 8 browser: incomplete CSV, individual PDF, complete ZIP, verified source and red marks: PASS');
  page.once('dialog',d=>d.dismiss());await page.locator('#score-reset').click();
  assert.match(await page.locator('#results-summary').innerText(),/2 \/ 2 人採点完了/);
  page.once('dialog',d=>d.accept());await page.locator('#score-reset').click();
  assert.match(await page.locator('#results-summary').innerText(),/0 \/ 2 人採点完了/);
  await page.locator('#tab-import').click();assert.equal(await page.locator('#answers').isDisabled(),false);
  console.log('STEP 7 browser: incomplete/duplicate roster gate, full/zero/partial, invalid score rejection, regrading, undo, clear, cross-question undo, totals, criterion scores, mutation locks, confirmed reset: PASS');
  // Only these fixed, synthetic labels can be emitted by the workflow on failure.
  const caseNames=new Set(['ROTATED','COMPOSITE','JAPANESE_SOURCE','JAPANESE','OUTSIDE','ANNOTATION','DARK_AVOID','DARK_BLOCK']);
  const phases=new Set(['BEGIN','IMPORT','TEMPLATE','GEOMETRY','GRADE','EXPORT','QPDF','QPDF_SOURCE','QPDF_OUTPUT','QPDF_JSON','QPDF_TIMEOUT','QPDF_TOOL','QPDF_XREF','QPDF_STREAM','QPDF_PAGE','QPDF_FILE','QPDF_WARNING','QPDF_ERROR','QPDF_UNKNOWN','QPDF_STRUCTURE','TEXT','FONT','RESET','PASS']);
  function diagnostic(name,phase){
    assert.ok(caseNames.has(name)&&phases.has(phase),'invalid diagnostic label');
    console.log('SYNTHETIC_CASE '+name+' '+phase);
  }
  async function singleCase(name,options,expectOutsideDifference=false){
    const source=options.buffer||fixture(2,options);
    if(options.independent){
      diagnostic(name,'QPDF_SOURCE');
      checkSyntheticPdf(source,phase=>diagnostic(name,phase));
    }
    diagnostic(name,'IMPORT');
    await page.locator('#tab-import').click();await page.locator('#pages-per').fill('2');
    await upload('#answers',[{name:'mock-case.pdf',mimeType:'application/pdf',buffer:source}],options.annotation?'取り込み失敗':'答案を取り込みました');
    if(options.annotation){assert.match(await page.locator('#import-status').innerText(),/危険なPDF要素|注釈/);diagnostic(name,'PASS');return;}
    diagnostic(name,'TEMPLATE');
    await page.locator('#student-list input').first().fill('0099');
    await page.locator('#tab-setup').click();
    const c=structuredClone(t2);
    // Keep the released combined-field geometry for existing PDF diagnostics.
    c.questions[1].regions.mark.rect=[...t.questions[0].regions.mark.rect];
    delete c.questions[1].regions.score;
    function applyGeometry(r){
      r.rotation=options.rotation||0;
      if(options.crop)r.view=[...options.crop];
      if(options.userUnit)r.userUnit=options.userUnit;
    }
    for(const r of Object.values(c.regions))applyGeometry(r);
    for(const q of c.questions)for(const k of ['answer','mark'])applyGeometry(q.regions[k]);
    await loadTemplate(Buffer.from(JSON.stringify(c)),'読み込みました');
    diagnostic(name,'GEOMETRY');
    await page.locator('#template-check').click();
    await page.waitForFunction(()=>{const s=document.querySelector('#template-verification').textContent;return s.startsWith('形状照合済み')||s.startsWith('形状照合失敗');});
    assert.ok((await page.locator('#template-verification').textContent()).startsWith('形状照合済み'),'completed geometry status mismatch');
    diagnostic(name,'GRADE');
    await page.locator('#tab-grade').click();
    if(await page.locator('#grade-review-actions').isHidden())await page.locator('#grade-review').click();
    await confirmRow(0);await startScoring();
    await page.locator('#grade-question').selectOption('q-1');await full(0,5).click();
    await page.locator('#grade-next').click();await full(0,3).click();
    await page.locator('#tab-results').click();await page.locator('#export-student').selectOption('0');
    diagnostic(name,'EXPORT');
    if(options.expectDark){
      let downloaded=false;const listen=()=>{downloaded=true;};page.on('download',listen);
      await page.locator('#export-pdf').click();
      await page.waitForFunction(()=>document.querySelector('#title-error').textContent.includes('記入欄内の既存濃色画素が変更されています'));
      await page.locator('#title-error').click();
      assert.match(await page.locator('#error-detail').innerText(),/仮番号 1.*採点欄.*画素/);
      await page.locator('#error-dialog button').click();
      assert.equal(downloaded,false);page.off('download',listen);
    }else if(expectOutsideDifference){
      let downloaded=false;const listen=()=>{downloaded=true;};page.on('download',listen);
      const headerBefore=await page.locator('header.top').boundingBox();
      await page.locator('#export-pdf').click();
      await page.waitForFunction(()=>document.querySelector('#title-error').textContent.includes('採点範囲外に描画差分があります'));
      assert.equal(await page.locator('#title-error').innerText(),'出力失敗：採点範囲外に描画差分があります');
      assert.deepEqual(await page.locator('header.top').boundingBox(),headerBefore);
      await page.locator('#title-error').click();
      assert.equal(await page.locator('#error-detail').innerText(),'出力失敗：採点範囲外に描画差分があります');
      await page.locator('#error-dialog button').click();
      await page.locator('#tab-import').click();
      assert.equal(await page.locator('#title-error').isHidden(),true);
      await page.locator('#tab-results').click();
      assert.equal(await page.locator('#title-error').isVisible(),true);
      assert.equal(downloaded,false);page.off('download',listen);
    }else{
      const path=await exportDownload('#export-pdf','student-001-0099.pdf');
      const bytes=readFileSync(path);
      assert.equal(bytes.subarray(0,5).toString(),'%PDF-');
      if(options.independent){
        diagnostic(name,'QPDF_OUTPUT');
        checkSyntheticPdf(bytes,phase=>diagnostic(name,phase),{structure:true});
        if(options.japanese){
          diagnostic(name,'TEXT');
          const text=execFileSync('pdftotext',[path,'-'],{encoding:'utf8',timeout:15000}).replace(/\s/g,'');
          assert.equal((text.match(/物理/g)||[]).length,2,'Japanese text must survive both pages');
          diagnostic(name,'FONT');
          const fonts=execFileSync('pdffonts',[path],{encoding:'utf8',timeout:15000});
          assert.ok(fonts.split('\n').some(l=>/NotoSansCJK/i.test(l)&&/\byes\s+(yes|no)\s+yes\s+\d+\s+\d+\s*$/.test(l)),'embedded Japanese Unicode font required in output');
        }
      }
    }
    diagnostic(name,'RESET');
    page.once('dialog',d=>d.accept());await page.locator('#score-reset').click();
    diagnostic(name,'PASS');
  }
  await singleCase('ROTATED',{rotation:90,tail:' 5 115 m 115 115 l'});
  await singleCase('COMPOSITE',{rotation:90,crop:[1,1,199,159],userUnit:2,independent:true});
  diagnostic('JAPANESE_SOURCE','BEGIN');
  // Chrome creates a synthetic two-page PDF using CI-only Noto CJK; no source font is distributed.
  const printPage=await context.newPage();
  let japanesePdf;
  try{
    await printPage.setContent('<!doctype html><meta charset="utf-8"><style>@page{size:200pt 160pt;margin:0}body{margin:0}section{box-sizing:border-box;width:200pt;height:160pt;padding:60pt 0 0 20pt;font:14pt "Noto Sans CJK JP";break-after:page}section:last-child{break-after:auto}</style><section lang="ja">物理</section><section lang="ja">物理</section>');
    await printPage.evaluate(()=>document.fonts.ready.then(()=>true));
    japanesePdf=await printPage.pdf({preferCSSPageSize:true,printBackground:true,tagged:false,outline:false});
  }finally{await printPage.close();}
  diagnostic('JAPANESE_SOURCE','TEXT');
  const sourceText=execFileSync('pdftotext',['-','-'],{input:japanesePdf,encoding:'utf8',timeout:15000}).replace(/\s/g,'');
  assert.equal((sourceText.match(/物理/g)||[]).length,2,'source Japanese fixture text');
  diagnostic('JAPANESE_SOURCE','FONT');
  const sourceFonts=execFileSync('pdffonts',['-'],{input:japanesePdf,encoding:'utf8',timeout:15000});
  assert.ok(sourceFonts.split('\n').some(l=>/NotoSansCJK/i.test(l)&&/\byes\s+(yes|no)\s+yes\s+\d+\s+\d+\s*$/.test(l)),'source embedded Japanese font');
  diagnostic('JAPANESE_SOURCE','GEOMETRY');
  const jpGeometry=await page.evaluate(async bytes=>{
    const doc=await globalThis.PDFLib.PDFDocument.load(Uint8Array.from(bytes),{updateMetadata:false});
    return doc.getPages().map(p=>{const r=p.getCropBox();return [r.x,r.y,r.x+r.width,r.y+r.height];});
  },Array.from(japanesePdf));
  assert.equal(jpGeometry.length,2);
  assert.deepEqual(jpGeometry[0],jpGeometry[1]);
  diagnostic('JAPANESE_SOURCE','PASS');
  await singleCase('JAPANESE',{buffer:japanesePdf,crop:jpGeometry[0],japanese:true,independent:true});
  await singleCase('OUTSIDE',{tail:' 1 0 0 1 -55 0 cm q'},true);
  // Same grading field, a narrow dark rule versus an entirely dark field.
  await singleCase('DARK_AVOID',{tail:' 0 0 0 rg 151 56 6 56 re f'});
  await singleCase('DARK_BLOCK',{tail:' 0 0 0 rg 150 56 40 56 re f',expectDark:true});
  await singleCase('ANNOTATION',{annotation:true});
  console.log('STEP 8 additional: rotated open path export, out-of-region changes refused, title bar error, active annotation refused: PASS');
  // Large synthetic roster: one page/student, all rows exist, only near rows rendered.
  await page.locator('#tab-import').click();await page.locator('#pages-per').fill('1');
  await upload('#answers',[pdf('mock-120.pdf',120)],'答案を取り込みました');
  await page.locator('#tab-grade').click();assert.equal(await page.locator('#grade-content').isHidden(),true);
  await page.locator('#tab-setup').click();
  const large=structuredClone(t2);
  for(const q of large.questions){q.regions.answer.page=1;q.regions.mark.page=1;}
  large.questions[1].regions.mark.rect=[145,10,165,39];
  large.questions[1].regions.score.rect=[171,10,195,39];
  await loadTemplate(Buffer.from(JSON.stringify(large)),'読み込みました');
  await page.locator('#template-check').click();await page.waitForFunction(()=>document.querySelector('#template-verification').textContent.startsWith('形状照合済み'));
  await page.locator('#tab-import').click();
  await page.locator('#student-list input').evaluateAll(inputs=>inputs.forEach((input,i)=>{input.value=String(i+1).padStart(4,'0');input.dispatchEvent(new Event('input',{bubbles:true}));}));
  await enterScoring();assert.equal(await page.locator('#grade-list tr').count(),120);
  await page.locator('#grade-question').selectOption('q-1');
  await ready(answer(0));await ready('#grade-model-image .crop-slot');
  assert.equal(await page.locator(answer(119)).getAttribute('data-render-state'),'idle');
  const modelTop=await page.locator('.model-fixed').evaluate(e=>e.getBoundingClientRect().top);
  await page.locator('#grade-scroll').evaluate(e=>e.scrollTop=e.scrollHeight);
  await ready(answer(119));
  assert.equal(await page.locator(answer(0)).getAttribute('data-render-state'),'idle');
  assert.equal(await page.locator(answer(0)+' canvas').evaluate(c=>c.width),0);
  const resident=await page.locator('#grade-list .crop-slot[data-render-state=ready]').count();
  assert.ok(resident<24,'bounded resident crop count '+resident);
  assert.equal(await page.locator('.model-fixed').evaluate(e=>e.getBoundingClientRect().top),modelTop);
  await page.locator('#grade-next').click();await page.locator('#grade-prev').click();await ready(answer(119));
  await page.locator('#tab-results').click();await enterScoring();await ready(answer(119));
  assert.match(await page.locator('#grade-meta').innerText(),/問1/);
  await page.locator('#tab-results').click();assert.equal(await page.locator('#grade-list tr').count(),0);
  await page.locator('#tab-import').click();await page.locator('#student-list input').nth(0).fill('');
  await page.locator('#student-list input').nth(0).fill('0007');
  console.log('STEP 6 browser: geometry gate, correct per-student name/answer pixels, model pixels, question switching, hide names, 120 rows, lazy rendering and eviction, fixed model, cancellation: PASS; resident crops='+resident);
  await page.locator('#tab-results').click();assert.match(await page.locator('#results-list tr').first().innerText(),/0007.*未確定/s);
  assert.equal(await page.getByRole('button',{name:'CSV',exact:true}).isDisabled(),true);
  // Save and restore a nonzero row position on a large synthetic roster.
  await page.locator('#tab-import').click();
  await page.locator('#student-list input').evaluateAll(inputs=>inputs.forEach((input,i)=>{input.value=String(i+1).padStart(4,'0');input.dispatchEvent(new Event('input',{bubbles:true}));}));
  await enterScoring();await page.locator('#grade-question').selectOption('q-2');
  await page.locator('#grade-hide-name').check();
  await page.locator('#grade-scroll').evaluate(e=>e.scrollTop=e.scrollHeight);
  await ready(answer(119));await page.locator('#tab-results').click();
  const largeBackup=readFileSync(await exportDownload('#backup-json-results','grading.json')),largeSaved=JSON.parse(largeBackup);
  assert.ok(largeSaved.position.studentIndex>110);assert.equal(largeSaved.position.questionId,'q-2');assert.equal(largeSaved.position.hideName,true);
  await page.locator('#tab-exam').click();
  await page.locator('#restore-json').setInputFiles(jsonInput(largeSaved));
  await page.locator('#restore-answers').setInputFiles(pdf('renamed-large.pdf',120));
  await page.locator('#restore-model').setInputFiles(pdf('renamed-key.pdf',1));
  page.once('dialog',d=>d.accept());await page.locator('#restore-run-json').click();
  await page.waitForFunction(()=>document.querySelector('#backup-status').textContent.includes('復元完了'));
  await startScoring();await ready(answer(119));
  assert.equal(await page.locator('#grade-question').inputValue(),'q-2');
  assert.equal(await page.locator('#grade-hide-name').isChecked(),true);
  assert.ok(await page.locator('#grade-scroll').evaluate(e=>e.scrollTop>1000));
  await page.locator('#tab-results').click();
  console.log('STEP 10-2: manual split, duplicate PDF, correction, review gate, zoom, filter, bulk, keyboard, rollback injection, cancel, position retention: PASS');
  console.log('STEP 9 position: 120-person checkpoint, nonzero row, selected question and hidden names restored: PASS');
  await page.setViewportSize({width:390,height:844});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'mobile overflow');
  page.on('dialog',acceptReload);await page.reload();page.off('dialog',acceptReload);await page.locator('#tab-import').click();assert.equal(await page.locator('#student-list tr').count(),0);
  await page.locator('#tab-exam').click();await page.locator('#synthetic').check();await page.locator('#demo-start').click();
  await page.locator('#grade-review-actions').waitFor({state:'visible'});
  await page.locator('#tab-identity').click();
  const rosterFile=async(name,buffer)=>{
    await page.locator('#roster-file').setInputFiles({name,mimeType:'application/octet-stream',buffer});
    await page.waitForFunction(()=>!document.querySelector('#roster-file').disabled);
  };
  for(const [csv,message] of [['0001,A\r\n0001,B','重複'],['0001,','空欄']]){
    await rosterFile('synthetic.csv',Buffer.from(csv));
    assert.match(await page.locator('#title-error').innerText(),new RegExp(message));
  }
  await rosterFile('synthetic.csv',Buffer.from('学籍番号,氏名\r\n0001,"架空,A"\r\n0002,架空B\r\n0003,架空C\r\n0004,架空D'));
  assert.match(await page.locator('#title-error').innerText(),/出席 4 人／答案 3 件/);
  await page.locator('#tab-grade').click();
  assert.equal(await page.locator('#grade-start').isDisabled(),true);
  await page.locator('#tab-identity').click();
  const workbook=execFileSync('python3',['-c',[
    'import zipfile,io,sys',
    'b=io.BytesIO()',
    'with zipfile.ZipFile(b,"w",compression=zipfile.ZIP_DEFLATED) as z:',
    ` z.writestr("xl/workbook.xml",'<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheet r:id="rId1"/></workbook>')`,
    ` z.writestr("xl/_rels/workbook.xml.rels",'<Relationships><Relationship Id="rId1" Type="/worksheet" Target="worksheets/sheet1.xml"/></Relationships>')`,
    ` z.writestr("xl/styles.xml",'<styleSheet><numFmt numFmtId="164" formatCode="0000"/><cellXfs><xf numFmtId="164"/></cellXfs></styleSheet>')`,
    ` z.writestr("xl/sharedStrings.xml", "<sst><si><t>架空A</t></si></sst>")`,
    ` z.writestr("xl/worksheets/sheet1.xml", "<worksheet>"+ "".join(f'<row r="{i}"><c r="A{i}"><v>{i}</v></c><c r="B{i}" t="inlineStr"><is><t>架空{i}</t></is></c></row>' for i in range(1,5)).replace('<c r="B1" t="inlineStr"><is><t>架空1</t></is></c>','<c r="B1" t="s"><v>0</v></c>')+"</worksheet>")`,
    'sys.stdout.buffer.write(b.getvalue())'
  ].join('\n')]);
  await rosterFile('synthetic.xlsx',workbook);
  await page.getByText('名簿と欠席設定',{exact:true}).click();
  await page.getByRole('checkbox',{name:/0002 .*欠席/}).check();
  await page.locator('#tab-import').click();
  const assignments=page.locator('#student-list select');
  const assigned=()=>assignments.evaluateAll(nodes=>nodes.map(n=>n.value));
  assert.deepEqual(await assigned(),['0001','0003','0004']);
  await assignments.first().selectOption('0004');
  assert.deepEqual(await assigned(),['0004','0003','0001']);
  await page.locator('#tab-grade').click();
  await page.locator('#identity-match').waitFor({state:'visible'});
  await page.waitForFunction(()=>!document.querySelector('#identity-match').disabled);
  await scoreRow(0).focus();await page.keyboard.press('z');
  await page.locator('#identity-prev').click();
  await scoreRow(0).focus();await page.keyboard.press('x');
  assert.equal(await page.locator('#panel-import').isVisible(),true);
  await page.locator('#tab-grade').click();
  assert.equal(await page.locator('#grade-start').isDisabled(),true);
  for(let i=0;i<3;i++)await page.locator('#identity-match').click();
  await page.locator('#grade-start').click();
  await ready(answer(0));
  await page.locator('#tab-exam').click();
  const rosterBackup=JSON.parse(readFileSync(await exportDownload('#backup-json','grading.json')));
  assert.deepEqual(rosterBackup.students.map(s=>s.id),['0004','0003','0001']);
  assert.equal(rosterBackup.roster.find(p=>p.id==='0002').absent,true);
  console.log('CSV/XLSX roster, leading zeroes, invalid rows, absence, swapping, identity gate and backup: PASS');
  assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
  console.log('STEP 4 browser: tabs, individual/combined PDF, invalid replacement, model, leading zero, duplicate ID, actual canvas pixels, disabled output, mobile layout, reload reset, zero HTTP(S): PASS');
}finally{await browser.close();}
