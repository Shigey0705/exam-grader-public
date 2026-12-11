import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
const {chromium}=await import(pathToFileURL(resolve(process.argv[2],'playwright-core/index.mjs')));
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
  const context=await browser.newContext({offline:true});
  const network=[],errors=[];
  await context.route(/^https?:\/\//,route=>{network.push(route.request().url());return route.abort();});
  context.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url());});
  const page=await context.newPage();
  page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(pathToFileURL(resolve('dist/pdf-spike.html')).href);
  await page.waitForFunction(()=>globalThis.probeReady||globalThis.probeResult,{},{timeout:30000});
  assert.equal(await page.evaluate(()=>globalThis.probeReady),true,await page.locator('#status').innerText());
  const bytes=await page.evaluate(()=>globalThis.makeSynthetic());
  await page.locator('#answer').setInputFiles({name:'synthetic.pdf',mimeType:'application/pdf',buffer:Buffer.from(bytes)});
  await page.waitForFunction(()=>globalThis.probeResult,{},{timeout:60000});
  const result=await page.evaluate(()=>globalThis.probeResult);
  console.log('PDF offline probe result:',JSON.stringify(result));
  assert.equal(result.ok,true,result.error);
  let japaneseFont='';
  try {
    const families=execFileSync('fc-list',[':lang=ja','family'],{encoding:'utf8'}).trim();
    if(families)japaneseFont=execFileSync('fc-match',['-f','%{family}',':lang=ja'],{encoding:'utf8'}).split(',')[0].trim();
  } catch {}
  const extended=await page.evaluate(font=>globalThis.runExtended(font),japaneseFont);
  assert.equal(extended.pages,120);
  console.log('Extended PDF probe:',JSON.stringify(extended));
  if(!japaneseFont)console.log('Japanese raster font unavailable; Japanese test not claimed');
  const canvas=page.locator('#preview');
  await canvas.scrollIntoViewIfNeeded();
  const box=await canvas.boundingBox();
  assert.ok(box);
  // Target PDF rectangle [40,420,180,520], using a CSS-scaled canvas.
  for(const reverse of [false,true]){
    const a={x:box.x+40/450*box.width,y:box.y+80/600*box.height};
    const b={x:box.x+180/450*box.width,y:box.y+180/600*box.height};
    const first=reverse?b:a,last=reverse?a:b;
    await page.mouse.move(first.x,first.y);await page.mouse.down();
    await page.mouse.move(last.x,last.y,{steps:5});await page.mouse.up();
    const rect=await page.evaluate(()=>globalThis.dragResult);
    assert.ok(rect&&rect.every((v,i)=>Math.abs(v-[40,420,180,520][i])<2),'drag coordinates '+JSON.stringify(rect));
  }
  console.log('Forward/reverse pointer drag: PASS');
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#save-pdf').click()]);
  assert.equal(download.suggestedFilename(),'synthetic-graded.pdf');
  const downloaded=readFileSync(await download.path());
  assert.equal(downloaded.length,extended.outputBytes);
  assert.equal(createHash('sha256').update(downloaded).digest('hex'),extended.sha256);
  console.log('PDF download SHA-256: PASS');
  assert.ok(japaneseFont,'Japanese test font required');
  const jp=await page.evaluate(()=>globalThis.runJapanese());
  assert.equal(jp.text,'物理');
  console.log('Japanese CID text probe:',JSON.stringify(jp));
  const actions=await page.evaluate(()=>globalThis.runActionProbe());
  console.log('PDF action probe:',JSON.stringify(actions));
  assert.deepEqual(network,[],'external requests');
  assert.deepEqual(errors,[],'page errors');
  console.log('External HTTP(S) requests: 0');
  // Online context, but intercept every external request before it can leave.
  const online=await browser.newContext({offline:false});
  const attempted=[];
  await online.route(/^https?:\/\//,r=>{attempted.push(r.request().url());return r.abort();});
  const testPage=await online.newPage();
  await testPage.goto(pathToFileURL(resolve('dist/pdf-spike.html')).href);
  await testPage.waitForFunction(()=>globalThis.probeReady||globalThis.probeResult);
  assert.equal(await testPage.evaluate(()=>globalThis.probeReady),true);
  const csp=await testPage.evaluate(async()=>{
    const violations=[];
    document.addEventListener('securitypolicyviolation',e=>violations.push(e.effectiveDirective));
    const blocked=await fetch('https://example.invalid/exam-grader-csp-test').then(()=>false,()=>true);
    const script=document.createElement('script');
    script.textContent='globalThis.__injected = true;';
    document.head.append(script);
    const external=document.createElement('script');
    const scriptBlocked=await new Promise(resolve=>{external.onerror=()=>resolve(true);external.onload=()=>resolve(false);external.src='https://example.invalid/blocked.js';document.head.append(external);});
    await new Promise(resolve=>setTimeout(resolve,100));
    return {blocked,scriptBlocked,injected:globalThis.__injected===true,violations};
  });
  assert.equal(csp.blocked,true);
  assert.equal(csp.scriptBlocked,true);
  assert.equal(csp.injected,false);
  assert.ok(csp.violations.includes('connect-src'));
  assert.ok(csp.violations.some(v=>v.startsWith('script-src')));
  assert.deepEqual(attempted,[],'CSP must prevent external requests before route');
  console.log('Online-context CSP probe:',JSON.stringify(csp));
  await online.close();
}finally{await browser.close();}
