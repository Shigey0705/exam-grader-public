import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {readFileSync} from 'node:fs';
const {chromium}=await import(pathToFileURL(resolve(process.argv[2],'playwright-core/index.mjs')));
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const context=await browser.newContext({offline:true,viewport:{width:1280,height:800}});
 const requests=[],errors=[];context.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});await context.route(/^https?:\/\//,r=>r.abort());
 const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));page.setDefaultTimeout(20000);
 await page.goto(pathToFileURL(resolve('dist/index.html')).href);
 assert.equal(await page.locator('#demo-start').isDisabled(),true);
 await page.locator('#synthetic').check();await page.waitForFunction(()=>!document.querySelector('#demo-files').disabled);
 const download=async selector=>{const [d]=await Promise.all([page.waitForEvent('download'),page.locator(selector).click()]);return d;};
 const inputs=await download('#demo-files');assert.equal(inputs.suggestedFilename(),'synthetic-inputs.zip');assert.ok(readFileSync(await inputs.path()).length>1000);
 await page.locator('#demo-start').click();await page.waitForFunction(()=>!document.querySelector('#panel-identity').hidden);
 assert.equal(await page.locator('#grade-list tr').count(),3);
 assert.equal(await page.locator('#grade-review-actions').isVisible(),true);
 // Explicit identical-layout entry uses the model as the shared source; no inference.
 await page.locator('#tab-setup').click();await page.locator('#same-layout').check();
 await page.waitForFunction(()=>document.querySelector('#preview-doc').value==='m'&&document.querySelector('#preview-status').textContent==='ページ 1 / 1'&&!document.querySelector('#preview-doc').disabled);
 await page.locator('#question-select').selectOption('q-1');await page.locator('#region-kind').selectOption('answer');
 await page.locator('#preview-fit').click();await page.locator('#preview-minus').click();await page.locator('#preview-minus').click();
 const canvas=page.locator('#pdf-preview');await canvas.scrollIntoViewIfNeeded();const box=await canvas.boundingBox();
 await page.mouse.move(box.x+box.width*45/595,box.y+box.height*142/842);await page.mouse.down();await page.mouse.move(box.x+box.width*380/595,box.y+box.height*302/842,{steps:4});await page.mouse.up();
 await page.locator('#region-save').click();assert.match(await page.locator('#template-status').innerText(),/更新しました/);
 await page.locator('#template-check').click();await page.waitForFunction(()=>document.querySelector('#template-verification').textContent.startsWith('形状照合済み'));
 await page.locator('#template-transfer summary').click();const shared=JSON.parse(readFileSync(await (await download('#template-save')).path()));await page.locator('#template-transfer summary').click();
 assert.deepEqual(shared.questions[0].regions.answer,shared.questions[0].regions.model);assert.ok(shared.questions[0].regions.answer.rect[0]>40&&shared.questions[0].regions.answer.rect[0]<50);
 await page.locator('#tab-grade').click();assert.equal(await page.locator('#grade-review-actions').isVisible(),true);
 for(let i=0;i<3;i++)await page.getByRole('checkbox',{name:'本人照合 '+(i+1),exact:true}).check();
 await page.locator('#grade-start').click();
 assert.equal(await page.locator('#grade-list .review-check').count(),0);
 // Pair mode intentionally hides the batch selection heading without deleting its text.
 const selectionHeading=page.locator('#grade-select-heading');
 assert.equal(await selectionHeading.textContent(),'選択');assert.equal(await selectionHeading.isHidden(),true);
 const row=i=>page.locator('#grade-list tr').nth(i);
 assert.equal(await page.locator('#grade-all-rows').isChecked(),false);
 assert.equal(await page.locator('#grade-previous-label').innerText(),'前の回答はありません');
 const stageReady=async id=>page.waitForFunction(id=>document.querySelector('#'+id+' .crop-slot')?.dataset.renderState==='ready',id);
 const stagesFit=async()=>page.evaluate(()=>{
  const a=['grade-previous','grade-current-label','grade-scroll','grade-next-answer'].map(id=>document.getElementById(id).getBoundingClientRect());
  const p=document.querySelector('.grade-table-panel').getBoundingClientRect();
  return a.every(r=>r.height>0&&r.top>=p.top-1&&r.bottom<=p.bottom+1)&&a.every((r,i)=>!i||r.top>=a[i-1].bottom-1)&&a[0].height>70&&a[3].height>70&&a[2].height>130;
 });
 assert.equal(await page.locator('#grade-previous').isVisible(),true);
 await stageReady('grade-next-image');assert.match(await page.locator('#grade-next-label').innerText(),/0002/);
 assert.ok(await stagesFit());
 await page.waitForFunction(()=>!document.querySelector('#desk-full').disabled);
 await page.locator('#desk-full').click();
 await page.waitForFunction(()=>document.querySelector('#grade-previous-image .crop-slot')?.dataset.renderState==='ready');
 assert.match(await page.locator('#grade-previous-label').innerText(),/0001.*5 \/ 5/);
 assert.ok(await page.locator('#grade-previous-image canvas').evaluate(c=>{const s=getComputedStyle(c);return s.outlineStyle==='solid'&&s.outlineWidth==='2px'&&s.outlineOffset==='-2px';}));
 assert.equal(await row(0).isVisible(),false);assert.equal(await row(1).isVisible(),true);
 await stageReady('grade-next-image');assert.match(await page.locator('#grade-next-label').innerText(),/0003/);
 assert.ok(await stagesFit());
 await page.setViewportSize({width:1240,height:760});assert.ok(await stagesFit());
 await page.setViewportSize({width:1280,height:800});
 await page.locator('#grade-next').click();assert.equal(await page.locator('#grade-previous-label').innerText(),'前の回答はありません');
 await page.locator('#grade-prev').click();
 await page.locator('#score-undo').click();assert.equal(await page.locator('#grade-previous-label').innerText(),'前の回答はありません');
 await page.locator('#score-redo').click();assert.match(await page.locator('#grade-previous-label').innerText(),/0001.*5 \/ 5/);
 // Repeated navigation, filter changes and the last-student boundary.
 await page.waitForFunction(()=>!document.querySelector('#desk-full').disabled);
 await page.locator('#desk-points').fill('2');await page.locator('#desk-partial').click();
 await stageReady('grade-previous-image');assert.match(await page.locator('#grade-previous-label').innerText(),/0002.*2 \/ 5/);
 assert.equal(await page.locator('#grade-next-label').innerText(),'次の回答はありません');
 assert.ok(await stagesFit());assert.equal(await row(2).isVisible(),true);
 await page.locator('#desk-prev').click();await stageReady('grade-next-image');assert.match(await page.locator('#grade-next-label').innerText(),/0003/);
 await page.locator('#grade-filter').selectOption('ungraded');await stageReady('grade-previous-image');
 assert.match(await page.locator('#grade-current-label').innerText(),/0003/);
 assert.match(await page.locator('#grade-previous-label').innerText(),/0002/);
 assert.equal(await page.locator('#grade-next-label').innerText(),'次の回答はありません');
 await page.locator('#grade-filter').selectOption('all');
 await page.locator('#grade-next').click();
 await page.locator('#grade-filter').selectOption('partial');
 assert.match(await page.locator('#grade-current-label').innerText(),/表示対象なし/);
 assert.equal(await page.locator('#grade-previous-label').innerText(),'前の回答はありません');
 assert.equal(await page.locator('#grade-next-label').innerText(),'次の回答はありません');assert.ok(await stagesFit());
 await page.locator('#grade-filter').selectOption('all');await page.locator('#grade-prev').click();
 await page.locator('#grade-all-rows').check();
 assert.equal(await page.locator('#grade-previous').isHidden(),true);assert.equal(await page.locator('#grade-next-answer').isHidden(),true);
 assert.equal(await selectionHeading.isVisible(),true);assert.equal(await selectionHeading.innerText(),'選択');
 for(let q=0;q<2;q++){
  await page.locator('#grade-question').selectOption('q-'+(q+1));
  for(let i=0;i<3;i++){
   if(i===q+1){
     if(q===0){await row(i).locator('input[type=number]').fill('2');await row(i).getByRole('button',{name:'△ 登録',exact:true}).click();}
     else await row(i).getByRole('button',{name:'× 0',exact:true}).click();
   }else await row(i).getByRole('button',{name:'○ 5',exact:true}).click();
  }
 }
 await row(2).focus();
 const [saved]=await Promise.all([page.waitForEvent('download'),page.keyboard.press('Control+s')]);
 const checkpoint=readFileSync(await saved.path());
 assert.match(saved.suggestedFilename(),/-完全バックアップ-\d{12}(?:-\d+)?\.zip$/);
 await page.locator('#tab-results').click();
 assert.match(await page.locator('#results-summary').innerText(),/3 \/ 3 人採点完了/);
 for(const [i,total] of [10,7,5].entries())assert.equal(await page.locator('#results-list tr').nth(i).locator('td').nth(2).innerText(),String(total));
 const csv=await download('#export-csv'),csvText=readFileSync(await csv.path(),'utf8');assert.ok(csvText.includes('"0001"')&&csvText.includes('"0003"'));
 const zip=await download('#export-zip');assert.match(zip.suggestedFilename(),/-採点済み答案-\d{12}(?:-\d+)?\.zip$/);
 await page.locator('#tab-exam').click();assert.equal(await page.locator('#demo-start').isDisabled(),true);
 const accept=d=>d.accept();page.on('dialog',accept);await page.reload();page.off('dialog',accept);
 await page.locator('#synthetic').check();await page.locator('#restore-zip').setInputFiles({name:'grading-backup.zip',mimeType:'application/zip',buffer:checkpoint});
 await page.locator('#restore-run-zip').click();await page.waitForFunction(()=>!document.querySelector('#panel-grade').hidden);
 assert.equal(await page.locator('#operation-panel').isHidden(),true);
 await stageReady('grade-previous-image');assert.match(await page.locator('#grade-current-label').innerText(),/0003/);
 assert.match(await page.locator('#grade-previous-label').innerText(),/0002/);
 assert.equal(await page.locator('#grade-next-label').innerText(),'次の回答はありません');assert.ok(await stagesFit());
 await page.locator('#tab-results').click();assert.match(await page.locator('#results-summary').innerText(),/3 \/ 3 人採点完了/);
 assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
 console.log('Built-in synthetic training: inputs ZIP, identity review, manual 6 scores, 10/7/5 totals, CSV, graded ZIP, Ctrl+S checkpoint ZIP, reload restore, no external HTTP: PASS');
}finally{await browser.close();}
