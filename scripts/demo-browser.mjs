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
 await page.locator('#demo-start').click();await page.waitForFunction(()=>!document.querySelector('#panel-grade').hidden);
 assert.equal(await page.locator('#grade-list tr').count(),3);
 assert.equal(await page.locator('#grade-review-actions').isVisible(),true);
 for(let i=0;i<3;i++)await page.getByRole('checkbox',{name:'本人照合 '+(i+1),exact:true}).check();
 await page.locator('#grade-start').click();
 const row=i=>page.locator('#grade-list tr').nth(i);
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
 assert.equal(saved.suggestedFilename(),'grading-backup.zip');
 await page.locator('#tab-results').click();
 assert.match(await page.locator('#results-summary').innerText(),/3 \/ 3 人採点完了/);
 for(const [i,total] of [10,7,5].entries())assert.equal(await page.locator('#results-list tr').nth(i).locator('td').nth(2).innerText(),String(total));
 const csv=await download('#export-csv'),csvText=readFileSync(await csv.path(),'utf8');assert.ok(csvText.includes('"0001"')&&csvText.includes('"0003"'));
 const zip=await download('#export-zip');assert.equal(zip.suggestedFilename(),'graded-answers.zip');
 await page.locator('#tab-exam').click();assert.equal(await page.locator('#demo-start').isDisabled(),true);
 const accept=d=>d.accept();page.on('dialog',accept);await page.reload();page.off('dialog',accept);
 await page.locator('#synthetic').check();await page.locator('#restore-zip').setInputFiles({name:'grading-backup.zip',mimeType:'application/zip',buffer:checkpoint});
 await page.locator('#restore-run-zip').click();await page.waitForFunction(()=>!document.querySelector('#panel-grade').hidden);
 assert.equal(await page.locator('#operation-panel').isHidden(),true);
 await page.locator('#tab-results').click();assert.match(await page.locator('#results-summary').innerText(),/3 \/ 3 人採点完了/);
 assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
 console.log('Built-in synthetic training: inputs ZIP, identity review, manual 6 scores, 10/7/5 totals, CSV, graded ZIP, Ctrl+S checkpoint ZIP, reload restore, no external HTTP: PASS');
}finally{await browser.close();}
