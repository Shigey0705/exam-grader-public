const $=id=>document.getElementById(id);
const state={answers:[],students:[],model:null,busy:false,ready:false};
const tabs=['exam','import','setup','identity','grade','results'];
const gradeWorkspace=['grade-empty','grade-content','crop-dialog','grade-status','backup-status-grade'];
function tab(name){
  if(state.busy)return;
  if(name==='grade'&&!identityReady())name='identity';
  if(name!=='setup'&&!$('panel-setup').hidden)stopRangeMode();
  captureGradePosition();
  if(gradeOpen||!$('panel-grade').hidden||!$('panel-identity').hidden)stopGradeView();
  if(name==='identity'||name==='grade')for(const id of gradeWorkspace)$('panel-'+name).append($(id));
  for(const t of tabs){$('tab-'+t).setAttribute('aria-selected',String(t===name));$('panel-'+t).hidden=t!==name;}
  updateTitleError();
  if(name==='identity'||name==='grade')openGradeView({review:name==='identity'});
  if(name==='results')renderScoreResults();
  if(name==='setup'&&!preview)schedulePreview();
  else if(name!=='setup'){clearTimeout(previewTimer);previewTimer=null;previewPending=false;}
}
for(const t of tabs)$('tab-'+t).onclick=()=>tab(t);
$('to-import').onclick=()=>tab('import');$('to-setup').onclick=()=>tab('setup');
$('exam-name').oninput=()=>{$('exam-heading').textContent=$('exam-name').value.trim()||'考査未設定';markBackupDirty();};$('subject').oninput=markBackupDirty;
const titleErrors=new Map();
let noticeTimer=null;
function showTitleSuccess(message){
  const n=$('title-success');clearTimeout(noticeTimer);n.textContent=message;n.hidden=false;
  noticeTimer=setTimeout(()=>{n.hidden=true;},12000);
}
const fullscreenButton=$('fullscreen-toggle');
function syncFullscreen(){
  const active=!!document.fullscreenElement;
  fullscreenButton.textContent=active?'全画面解除':'全画面表示';
  fullscreenButton.setAttribute('aria-pressed',String(active));
}
fullscreenButton.addEventListener('click',async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else if(document.fullscreenEnabled)await document.documentElement.requestFullscreen();
    else throw Error('全画面APIを利用できません。F11を使用してください');
  }catch(e){status('fullscreen-status','全画面切替失敗：'+String(e.message||e),true);}
});
document.addEventListener('fullscreenchange',()=>{syncFullscreen();status('fullscreen-status','');});
syncFullscreen();
function updateTitleError(){
  const error=[...titleErrors.values()].reverse().find(e=>!e.closest('[role=tabpanel][hidden]'));
  const message=error?.textContent??'';
  const button=$('title-error');
  button.hidden=!message;button.textContent=message;
  if($('title-error-live').textContent!==message)$('title-error-live').textContent=message;
}
function status(id,message,error=false){
  const node=$(id);
  node.textContent=message;node.dataset.error=String(error);
  const cleared=titleErrors.delete(id);
  if(error)titleErrors.set(id,node);
  if(error||cleared)updateTitleError();
}
$('title-error').onclick=()=>{
  $('error-detail').textContent=$('title-error').textContent;
  $('error-dialog').showModal();
};
function el(tag,text){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;}
function cell(row,text){const td=el('td',text);row.append(td);return td;}
function updateControls(){
  const enabled=state.ready&&!state.busy&&$('synthetic').checked;
  $('roster-file').disabled=!enabled||scorebook.locked();
  $('student-sequence').disabled=!enabled||scorebook.locked()||!!roster||!state.students.length;
  for(const id of ['answers','model','mode'])$(id).disabled=!enabled;
  $('pages-per').disabled=!enabled||$('mode').value!=='combined';
  for(const id of ['preview-minus','preview-fit','preview-plus'])$(id).disabled=!enabled||!$('preview-doc').options.length;
  $('preview-doc').disabled=state.busy;$('preview-page').disabled=state.busy;
  $('synthetic').disabled=state.busy||state.answers.length>0||!!state.model;updateTemplateControls();updateScoreLocks();updateScoreControls();updateExportControls();updateBackupControls();updateReviewControls();updateDemoControls();
  for(const control of $('roster-list').querySelectorAll('input'))control.disabled=state.busy||scorebook.locked();
  updateGradeReviewCount();
  if(!state.busy&&!gradeOpen){
    if(!$('panel-identity').hidden)openGradeView({review:true});
    else if(!$('panel-grade').hidden){if(identityReady())openGradeView({review:false});else tab('identity');}
  }
  if(!state.busy&&previewPending)queuePreview();
}
function validateIds(){
  const ids=state.students.map(s=>s.id.trim()).filter(Boolean);
  const duplicates=new Set(ids.filter((v,i)=>ids.indexOf(v)!==i));
  for(const input of $('student-list').querySelectorAll('input')){
    const bad=duplicates.has(input.value.trim());
    input.setCustomValidity(bad?'学籍番号が重複しています':'');
    input.setAttribute('aria-invalid',String(bad));
  }
  return duplicates.size;
}
function renderLists({geometry=true}={}){
  if(gradeOpen)stopGradeView();
  $('student-list').replaceChildren();$('grade-list').replaceChildren();$('results-list').replaceChildren();
  for(const [i,s] of state.students.entries()){
    const tr=el('tr');cell(tr,String(i+1));cell(tr,state.answers[s.doc].name);const range=cell(tr,s.start+'–'+s.end);if(s.dx||s.dy)range.append(el('small',' 補正 '+(s.dx||0)+', '+(s.dy||0)));
    if(roster){cell(tr).append(rosterSelect(s,i));cell(tr,s.name);$('student-list').append(tr);continue;}
    const input=el('input');input.type='text';input.inputMode='numeric';input.maxLength=40;input.value=s.id;input.setAttribute('aria-label','学籍番号 '+(i+1));cell(tr).append(input);
    input.oninput=()=>{if(state.busy||scorebook.locked()){input.value=s.id;return;}const next=normalizeStudentDigits(input.value);if(!/^[0-9]{0,40}$/.test(next)){input.value=s.id;status('import-status','学籍番号は半角数字で入力してください',true);return;}input.value=next;if(s.id===next){const n=validateIds();status('import-status',n?'学籍番号が重複しています':'学籍番号を確認しました',!!n);return;}s.id=next;s.reviewed=false;markBackupDirty();const n=validateIds();status('import-status',n?'学籍番号が重複しています':'学籍番号を更新しました',!!n);updateBackupControls();updateGradeReviewCount();};
    const name=el('textarea');name.rows=1;name.maxLength=80;name.value=s.name||'';name.setAttribute('aria-label','氏名（CSV用） '+(i+1));cell(tr).append(name);
    name.oninput=()=>{if(scorebook.locked()){name.value=s.name||'';return;}s.name=name.value;s.reviewed=false;markBackupDirty();updateGradeReviewCount();};
    $('student-list').append(tr);
  }
  $('answer-summary').textContent=state.students.length?state.students.length+' 人分 / '+state.answers.reduce((n,x)=>n+x.doc.numPages,0)+' ページ':'未取り込み';
  $('model-summary').textContent=state.model?state.model.name+' / '+state.model.doc.numPages+' ページ':'未取り込み';
  renderScoreResults();
  if(!geometry){renderRoster();validateIds();refreshReviewControls();updateControls();return;}
  $('same-layout').checked=false;
  $('preview-doc').replaceChildren();
  const add=(v,label)=>{const o=el('option',label);o.value=v;$('preview-doc').append(o);};
  state.answers.forEach((x,i)=>add('a'+i,'答案 '+(i+1)+'：'+x.name));
  if(state.model)add('m','模範解答：'+state.model.name);
  $('preview-page').value='1';$('pdf-preview').width=0;$('pdf-preview').height=0;clearTemplatePreview();invalidateTemplate();
  status('preview-status','PDFとページを選択してください');renderRoster();validateIds();refreshReviewControls();updateControls();
}
function makeGroups(records,mode,per){
  const students=[];
  if(mode==='combined'&&(!Number.isInteger(per)||per<1||per>20))throw Error('1人あたりのページ数を1〜20で指定してください');
  records.forEach((record,doc)=>{
    const n=record.doc.numPages;
    if(mode==='combined'&&n%per!==0)throw Error('ページ数が割り切れません。既存の取り込みは保持します');
    const step=mode==='combined'?per:n;
    if(step>20)throw Error('1人あたり20ページ以内にしてください');
    for(let start=1;start<=n;start+=step)students.push({doc,start,end:start+step-1,id:'',name:'',dx:0,dy:0,reviewed:false});
  });
  if(students.length>120)throw Error('120人を超えています');
  return students;
}
function checkFiles(files,other){
  if(!files.length||files.length>limits.files)throw Error('ファイル数が範囲外です');
  if(files.reduce((n,f)=>n+f.size,0)+(other||0)>limits.bytes)throw Error('合計100 MiBを超えています');
}
$('synthetic').onchange=updateControls;
$('student-sequence').onclick=()=>{
  if(state.busy||scorebook.locked()||roster||!$('synthetic').checked||!state.students.length)return;
  try{
    const ids=planSequentialStudentIds(state.students.map(s=>s.id));
    if(!ids.some((id,i)=>id!==state.students[i].id))return;
    if(!confirm(ids.length+' 人分の連番を空欄に入力します。既存番号は保持します。よろしいですか？'))return;
    state.students.forEach((s,i)=>{if(s.id!==ids[i]){s.id=ids[i];s.reviewed=false;}});
    markBackupDirty();renderLists({geometry:false});status('import-status','連番を入力しました。本人照合を行ってください');
  }catch(e){status('import-status',e.message,true);}
};
$('mode').onchange=updateControls;
async function importAnswers(files){
  if(state.busy||scorebook.locked()||!$('synthetic').checked||!state.ready)return;
  beginOperation();state.busy=true;updateControls();const pending=[];
  try{
    checkFiles(files,state.model?.size);
    const mode=$('mode').value,per=Number($('pages-per').value);
    let pages=0;
    for(const file of files){checkOperation();status('import-status','答案を確認中 '+(pending.length+1)+' / '+files.length);const rec=await openPdf(file);pending.push(rec);pages+=rec.doc.numPages;if(pages+(state.model?.doc.numPages||0)>limits.pages)throw Error('合計ページ数が上限を超えています');}
    if(new Set(pending.map(r=>r.sha256)).size!==pending.length)throw Error('同一内容の答案PDFが重複しています');
    const groups=makeGroups(pending,mode,per);checkOperation();
    const previous=state.answers;state.answers=pending;state.students=groups;if(roster)assignRosterInOrder();gradePositions.clear();lastGradeStudent=0;restoreGradeStudent=null;markBackupDirty();renderLists();await dispose(previous);
    status('import-status','答案を取り込みました（仮の対応付けを確認してください）');
  }catch(e){await dispose(pending);status('import-status','取り込み失敗：'+String(e.message||e),true);}
  finally{endOperation();state.busy=false;updateControls();}
}
async function importModel(file){
  if(state.busy||scorebook.locked()||!$('synthetic').checked||!state.ready||!file)return;
  beginOperation();state.busy=true;updateControls();let pending;
  try{checkFiles([file],state.answers.reduce((n,x)=>n+x.size,0));pending=await openPdf(file);
    if(pending.doc.numPages+state.answers.reduce((n,x)=>n+x.doc.numPages,0)>limits.pages)throw Error('合計ページ数が上限を超えています');
    checkOperation();const previous=state.model;state.model=pending;state.students.forEach(s=>s.reviewed=false);markBackupDirty();renderLists();if(previous)await dispose([previous]);status('import-status','模範解答を取り込みました');
  }catch(e){if(pending)await dispose([pending]);status('import-status','取り込み失敗：'+String(e.message||e),true);}
  finally{endOperation();state.busy=false;updateControls();}
}
$('answers').onchange=()=>{const files=Array.from($('answers').files);$('answers').value='';if(files.length)void importAnswers(files);};
$('model').onchange=()=>{const file=$('model').files[0];$('model').value='';void importModel(file);};
let previewTimer=null,previewScale=100,previewPending=false;
function clearPage(){clearTemplatePreview();$('pdf-preview').width=0;$('pdf-preview').height=0;status('preview-status','表示待ち');}
function schedulePreview(){
  clearTimeout(previewTimer);previewTimer=null;clearPage();
  previewPending=!$('panel-setup').hidden&&!!$('preview-doc').options.length;
  queuePreview();
}
function queuePreview(){
  if(!previewPending||previewTimer!==null||state.busy||$('panel-setup').hidden)return;
  previewTimer=setTimeout(()=>{
    previewTimer=null;
    if(state.busy||$('panel-setup').hidden)return;
    previewPending=false;void showSelectedPage();
  },120);
}
function setPreviewScale(value){
  previewScale=Math.max(50,Math.min(200,value));
  $('pdf-preview').parentElement.style.setProperty('--preview-scale',String(previewScale/100));
  $('preview-scale').textContent=previewScale+'%';
  drawGrid();
}
$('preview-minus').onclick=()=>setPreviewScale(previewScale-25);
$('preview-plus').onclick=()=>setPreviewScale(previewScale+25);
$('preview-fit').onclick=()=>setPreviewScale(100);
$('preview-doc').onchange=()=>{$('preview-page').value='1';schedulePreview();};
$('preview-page').oninput=schedulePreview;
async function showSelectedPage(){
  if(state.busy)return;
  clearTemplatePreview();
  const key=$('preview-doc').value,record=key==='m'?state.model:state.answers[Number(key.slice(1))],n=Number($('preview-page').value);
  if(!record||!Number.isInteger(n)||n<1||n>record.doc.numPages){status('preview-status','ページ番号が範囲外です',true);return;}
  beginOperation();state.busy=true;updateControls();
  try{status('preview-status','表示中');const view=await previewPdf(record,n,$('pdf-preview'));checkOperation();setTemplatePreview(key,n,view);status('preview-status','ページ '+n+' / '+record.doc.numPages);}
  catch(e){$('pdf-preview').width=0;$('pdf-preview').height=0;status('preview-status','表示失敗：'+String(e.message||e),true);}
  finally{endOperation();state.busy=false;updateControls();}
}
try{await initPdf();state.ready=true;status('import-status','架空データ専用の確認にチェックして開始してください');}
catch(e){status('import-status','PDFエンジン起動失敗',true);}
initRosterUI();initTemplateUI();initGradeUI();initScoreUI();initExportUI();initBackupUI();initReviewUI();initDemoUI();renderLists();updateControls();
