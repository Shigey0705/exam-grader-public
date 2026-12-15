import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import {assertPublicationAllowed} from './release-policy.mjs';
import {releaseTemplate,releaseScript} from './release-package.mjs';

const root = process.argv[2];
const requestedMode=process.argv[3]??'spike';
const formal=requestedMode==='release';
// The existing unconditional guard runs before any dependency or output access.
if(formal){try{assertPublicationAllowed();}catch(e){throw Error('Formal release blocked; see docs/RELEASE_GATE.md',{cause:e});}}
const mode=formal?'preview':requestedMode;
if(!['spike','preview'].includes(mode))throw Error('Formal release blocked; see docs/RELEASE_GATE.md');
if (!root) throw new Error('package extraction directory required');
const read = (p) => readFileSync(join(root,p));
const pkg = (name,version) => {
  const p = JSON.parse(read(name+'/package.json'));
  if (p.version!==version) throw new Error('version mismatch '+name);
};
pkg('pdfjs-dist','6.5.438');
pkg('pdf-lib','1.17.1');
if(mode==='preview')pkg('jszip','3.10.1');
const b64 = p => read(p).toString('base64');
const assets = {};
const noticeFiles=['pdfjs-dist/LICENSE','pdf-lib/LICENSE.md'];
if(mode==='preview')noticeFiles.push('jszip/LICENSE.markdown');
for(const dir of ['cmaps','standard_fonts']){
  const names=readdirSync(join(root,'pdfjs-dist',dir)).sort();
  const notices=names.filter(n=>/^(license|notice|copying)/i.test(n));
  if(!notices.length)throw new Error('Missing asset license: '+dir);
  for(const n of notices)noticeFiles.push('pdfjs-dist/'+dir+'/'+n);
  for(const n of names.filter(n=>dir==='cmaps'?n.endsWith('.bcmap'):/\.(pfb|ttf|otf)$/i.test(n))){
    assets[dir+'/'+n]=b64('pdfjs-dist/'+dir+'/'+n);
  }
}
if(!assets['cmaps/UniJIS-UTF16-H.bcmap'])throw new Error('Missing Japanese CMap');
const externalNotices=readFileSync('licenses/pdfjs-external-notices.txt','utf8');
const candidateNoticePath=join(root,'audit-candidate-notices.txt');
const candidateNotices=mode==='preview'&&existsSync(candidateNoticePath)?readFileSync(candidateNoticePath,'utf8'):'Dependency candidate notices not included in this prototype; R1 remains OPEN.';
const fontDataNotices=readFileSync('licenses/standard-fonts-data-notices.txt','utf8');
const licenses=noticeFiles.map(p=>p+'\n'+read(p).toString('utf8')).join('\n\n')+'\n\n'+externalNotices+'\n\n'+fontDataNotices+'\n\n'+candidateNotices;
console.log('Embedded notices:',noticeFiles.join(', '),'asset count:',Object.keys(assets).length);
const probe = mode==='preview'?readFileSync('src/pdf-input.js','utf8')+'\n'+readFileSync('src/template.mjs','utf8')+'\n'+readFileSync('src/template-ui.js','utf8')+'\n'+readFileSync('src/grading.mjs','utf8')+'\n'+readFileSync('src/scorebook.mjs','utf8').replace("import {grade,summarize} from './grading.mjs';",'')+'\n'+readFileSync('src/score-ui.js','utf8')+'\n'+readFileSync('src/question-view.js','utf8')+'\n'+readFileSync('src/export-data.mjs','utf8').replace("import {grade,summarize} from './grading.mjs';",'')+'\n'+readFileSync('src/review.mjs','utf8').replace(/^import .*;\r?$/gm,'')+'\n'+readFileSync('src/pdf-decode-guard.mjs','utf8')+'\n'+readFileSync('src/pdf-export.js','utf8')+'\n'+readFileSync('src/export-ui.js','utf8')+'\n'+readFileSync('src/backup-data.mjs','utf8').replace(/^import .*;\r?$/gm,'')+'\n'+readFileSync('src/backup-ui.js','utf8')+'\n'+readFileSync('src/review-ui.js','utf8')+'\n'+readFileSync('src/demo-ui.js','utf8')+'\n'+readFileSync('src/roster.js','utf8')+'\n'+readFileSync('src/app.js','utf8'):readFileSync('spikes/pdf-probe.js','utf8')+'\n'+readFileSync('spikes/pdf-extended.js','utf8')+'\n'+readFileSync('spikes/pdf-japanese-security.js','utf8');
const payload = {
  pdfjs:b64('pdfjs-dist/build/pdf.mjs'),
  worker:b64('pdfjs-dist/build/pdf.worker.mjs'),
  pdflib:b64('pdf-lib/dist/pdf-lib.min.js'),...(mode==='preview'?{jszip:b64('jszip/dist/jszip.min.js')}:{}),assets
};
const script = 'const embedded = '+JSON.stringify(payload)+';\n'+(formal?releaseScript(probe):probe);
if (/<\/script/i.test(script)) throw new Error('script closing tag');
const hash = createHash('sha256').update(script).digest('base64');
const safe = s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const spikeHtml = '<!doctype html><html lang="ja"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'sha256-'+hash+'\' blob:; worker-src blob:; connect-src \'none\'; img-src blob: data:; font-src blob: data:; style-src \'unsafe-inline\'; object-src \'none\'; base-uri \'none\'; form-action \'none\'"><title>PDF spike</title><h1>PDF offline probe</h1><input id="answer" type="file" accept="application/pdf"><pre id="status">starting</pre><canvas id="preview"></canvas><button id="save-pdf" disabled>Save synthetic PDF</button><details><summary>Library and asset notices (prototype)</summary><pre>'+safe(licenses)+'</pre></details><script type="module">'+script+'</script></html>';
const csp="default-src 'none'; script-src 'sha256-"+hash+"' blob:; worker-src blob:; connect-src 'none'; img-src blob: data:; font-src blob: data:; style-src 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'none'";
const substitutions={CSP:csp,STYLE:readFileSync('src/app.css','utf8'),LICENSES:safe(licenses),SCRIPT:script};
if(/<\/style/i.test(substitutions.STYLE))throw Error('style closing tag');
const template=mode==='preview'?readFileSync('src/app.html','utf8'):'';
const html=mode==='preview'?(formal?releaseTemplate(template):template).replace(/@@(CSP|STYLE|LICENSES|SCRIPT)@@/g,(_,key)=>substitutions[key]):spikeHtml;
mkdirSync('dist',{recursive:true});
writeFileSync(mode==='preview'?'dist/index.html':'dist/pdf-spike.html',html);
console.log('single HTML bytes',Buffer.byteLength(html),'SHA-256',createHash('sha256').update(html).digest('hex'));
