// Manual, local checkpoint. No cloud/browser persistence. Restore commits only after validation.
let lastGradeStudent=0,restoreGradeStudent=null;
function captureGradePosition(){
  if(!gradeOpen||gradeReview)return;
  if($('grade-content').classList.contains('grade-pair-mode')){
    const row=activeGradeRow();
    if(row){lastGradeStudent=row.index;gradePositions.set(gradeQuestionId,row.index);}
    return;
  }
  const bounds=$('grade-scroll').getBoundingClientRect();
  const visible=r=>{
    if(r.tr.hidden)return false;
    const row=r.tr.getBoundingClientRect();
    return row.bottom>bounds.top+32&&row.top<bounds.bottom;
  };
  const focused=gradeRows.find(r=>r.tr===document.activeElement);
  const row=focused&&visible(focused)?focused:gradeRows.find(visible);
  if(row){
    if(lastGradeStudent!==row.index){
      markBackupDirty();lastGradeStudent=row.index;$('desk-points').value='';updateGradeDesk();
    }
    gradePositions.set(gradeQuestionId,row.index);
  }
}
function backupDescriptorOf(r){return {name:r.name,size:r.size,pages:r.doc.numPages,sha256:r.sha256};}
function makeBackup(){
  captureGradePosition();
  const data={schemaVersion:2,appVersion:'step10-v2',savedAt:new Date().toISOString(),
    exam:{name:$('exam-name').value,subject:$('subject').value},template:structuredClone(template),
    answers:state.answers.map(backupDescriptorOf),model:backupDescriptorOf(state.model),
    students:state.students.map(s=>({doc:s.doc,start:s.start,end:s.end,id:s.id,name:s.name||'',dx:s.dx??0,dy:s.dy??0,reviewed:!!s.reviewed})),
    ...(roster?{roster:structuredClone(roster)}:{}),scores:state.students.map((_,i)=>scorebook.scores(i)),history:scorebook.history(),
    position:{questionId:template.questions.some(q=>q.id===gradeQuestionId)?gradeQuestionId:template.questions[0].id,
      studentIndex:Math.min(state.students.length-1,Math.max(0,lastGradeStudent)),hideName:$('grade-hide-name').checked}};
  validateBackup(data);
  return data;
}
function backupReady(){return state.ready&&!state.busy&&$('synthetic').checked;}
function backupSaveReady(){return backupReady()&&verified&&rosterAssignmentsReady()&&!!state.model;}
function updateBackupControls(){
  for(const id of ['backup-json','backup-zip','backup-json-results','backup-zip-results'])$(id).disabled=!backupSaveReady();
  for(const id of ['restore-json','restore-answers','restore-model','restore-zip','restore-run-json','restore-run-zip'])$(id).disabled=!backupReady();
}
function backupStatus(message,error=false){
  for(const id of ['backup-status','backup-status-results','backup-status-grade'])status(id,message,error);
}
async function backupBytes(record){
  const bytes=new Uint8Array(await record.file.arrayBuffer());
  if(bytes.length!==record.size||await digestBytes(bytes)!==record.sha256)throw Error('元PDFのSHA-256不一致');
  return bytes;
}
async function saveBackup(kind){
  if(!backupSaveReady())return;
  beginOperation();state.busy=true;updateControls();backupStatus('バックアップ検証中');
  try{
    const data=makeBackup(),json=new TextEncoder().encode(JSON.stringify(data)+'\n');
    if(json.length>BACKUP_JSON_LIMIT)throw Error('JSON容量上限（16 MiB）');
    if(kind==='json'){
      for(const r of [...state.answers,state.model]){checkOperation();await backupBytes(r);}
      checkOperation();downloadExport(json,'grading.json','application/json');
    }else{
      await loadExportLibs();const zip=new zipLib();
      zip.file('grading.json',json);
      for(const [i,r] of state.answers.entries()){checkOperation();zip.file(backupAnswerPath(i),await backupBytes(r));}
      zip.file('model.pdf',await backupBytes(state.model));
      const bytes=await zip.generateAsync({type:'uint8array',compression:'STORE',streamFiles:false});
      const checked=await readBackupZip(bytes);
      if(await digestBytes(checked.json)!==await digestBytes(json))throw Error('ZIP内JSON照合失敗');
      for(const [i,d] of data.answers.entries())if(await digestBytes(checked.entries.get(backupAnswerPath(i)))!==d.sha256)throw Error('ZIP内答案照合失敗');
      if(await digestBytes(checked.entries.get('model.pdf'))!==data.model.sha256)throw Error('ZIP内模範解答照合失敗');
      checkOperation();downloadExport(bytes,'grading-backup.zip','application/zip');
    }
    checkpointDirty=false;checkpointGenerated=true;checkpointStatus();
    backupStatus('バックアップを生成・検証しました。ダウンロード先に保存されたことを確認してください。');
  }catch(e){backupStatus('保存失敗：'+String(e.message||e),true);}
  finally{endOperation();state.busy=false;updateControls();}
}
function parseBackupJson(bytes){
  if(bytes.length>BACKUP_JSON_LIMIT)throw Error('JSON容量上限（16 MiB）');
  const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  return {data,book:validateBackup(data)};
}
async function readBackupZip(bytes){
  const manifest=inspectBackupZip(bytes);
  await loadExportLibs();
  const zip=await zipLib.loadAsync(bytes,{checkCRC32:true}),entries=new Map();
  if(Object.keys(zip.files).length!==manifest.size)throw Error('ZIP内容数不一致');
  for(const [name,meta] of manifest){checkOperation();
    const entry=zip.file(name);
    if(!entry||entry.dir||entry.unsafeOriginalName!==name)throw Error('ZIPファイル名不一致');
    const payload=await entry.async('uint8array');
    if(payload.length!==meta.length)throw Error('ZIPサイズ不一致');
    entries.set(name,payload);
  }
  const json=entries.get('grading.json'),parsed=parseBackupJson(json);
  const expected=backupExpectedPaths(parsed.data);
  if(expected.length!==entries.size||expected.some(n=>!entries.has(n)))throw Error('ZIP内ファイル構成不一致');
  return {...parsed,json,entries};
}
async function matchBackupFiles(files,descriptors){
  if(files.length!==descriptors.length||files.reduce((n,f)=>n+f.size,0)>BACKUP_PDF_LIMIT)throw Error('元答案PDFの数・容量が一致しません');
  const pool=[];
  for(const f of files){checkOperation();pool.push({f,hash:await digestBytes(await f.arrayBuffer())});}
  return descriptors.map(d=>{
    const i=pool.findIndex(x=>x.hash===d.sha256&&x.f.size===d.size);
    if(i<0)throw Error('元答案PDFのSHA-256不一致');
    return pool.splice(i,1)[0].f;
  });
}
async function openBackupPdf(file,d){
  if(!file||file.size!==d.size||await digestBytes(await file.arrayBuffer())!==d.sha256)throw Error('元PDFのSHA-256不一致');
  const record=await openPdf(new File([file],d.name,{type:'application/pdf'}));
  if(record.sha256!==d.sha256||record.doc.numPages!==d.pages){await dispose([record]);throw Error('元PDFの識別情報不一致');}
  return record;
}
async function checkBackupGeometry(t,students,answers,model){
  checkMarkLayout(t);const cache=new Map();
  async function check(record,page,r){checkOperation();
    if(page<1||page>record.doc.numPages)throw Error('復元対象ページなし');
    const key=answers.indexOf(record)+':'+page;
    if(!cache.has(key)){const p=await record.doc.getPage(page);cache.set(key,geometryOf(p));p.cleanup();}
    if(!sameGeometry(r,cache.get(key)))throw Error('復元時のページ形状不一致');
  }
  for(const {region:r,scope} of templateRegions(t)){
    if(scope==='model')await check(model,r.page,r);
    else for(const s of students){const n=s.start+r.page-1;if(n>s.end)throw Error('復元対象ページなし');await check(answers[s.doc],n,offsetRegion(r,s));}
  }
}
async function restoreBackup(kind,syntheticZip=null){
  if(!backupReady())return;
  const jsonFile=$('restore-json').files[0],answerFiles=Array.from($('restore-answers').files),modelFile=$('restore-model').files[0],zipFile=syntheticZip??$('restore-zip').files[0];
  if(kind==='json'&&(!jsonFile||!answerFiles.length||!modelFile)||kind==='zip'&&!zipFile){backupStatus('復元用ファイルを選択してください',true);return;}
  if((state.answers.length||state.model||scorebook.locked()||template.questions.length||$('exam-name').value||$('subject').value)&&!confirm('検証に成功した場合、現在の考査・答案・得点・取消履歴を置き換えます。続けますか？'))return;
  beginOperation();state.busy=true;updateControls();backupStatus('復元データを検証中');
  const pending=[];let model=null,committed=false,swapped=false,old=null;
  try{
    let parsed,files,modelInput;
    if(kind==='json'){
      if(jsonFile.size>BACKUP_JSON_LIMIT)throw Error('JSON容量上限');
      parsed=parseBackupJson(new Uint8Array(await jsonFile.arrayBuffer()));
      if(answerFiles.reduce((n,f)=>n+f.size,modelFile.size)>BACKUP_PDF_LIMIT)throw Error('PDF容量上限');
      files=await matchBackupFiles(answerFiles,parsed.data.answers);modelInput=modelFile;
    }else{
      if(zipFile.size>BACKUP_ZIP_LIMIT)throw Error('ZIP容量上限');
      parsed=await readBackupZip(new Uint8Array(await zipFile.arrayBuffer()));
      files=parsed.data.answers.map((d,i)=>new File([parsed.entries.get(backupAnswerPath(i))],d.name,{type:'application/pdf'}));
      modelInput=new File([parsed.entries.get('model.pdf')],parsed.data.model.name,{type:'application/pdf'});
    }
    const {data,book}=parsed;
    for(const [i,d] of data.answers.entries()){checkOperation();backupStatus('元答案を照合中 '+(i+1)+' / '+data.answers.length);pending.push(await openBackupPdf(files[i],d));}
    checkOperation();model=await openBackupPdf(modelInput,data.model);
    const students=data.students.map(s=>({...s,dx:s.dx??0,dy:s.dy??0,reviewed:!!s.reviewed}));
    await checkBackupGeometry(data.template,students,pending,model);checkOperation();
    // All potentially failing input validation is complete; swap live state together.
    old={roster,answers:state.answers,model:state.model,students:state.students,template,book:scorebook,verified,verification:$('template-verification').textContent,exam:$('exam-name').value,subject:$('subject').value,mode:$('mode').value,per:$('pages-per').value,question:gradeQuestionId,last:lastGradeStudent,restore:restoreGradeStudent,hide:$('grade-hide-name').checked,filter:$('grade-filter').value,positions:new Map(gradePositions),dirty:checkpointDirty,generated:checkpointGenerated};
    stopGradeView();swapped=true;
    roster=data.roster??null;identityIndex=0;state.answers=pending;state.model=model;state.students=students;template=data.template;scorebook=book;
    $('exam-name').value=data.exam.name;$('subject').value=data.exam.subject;$('exam-heading').textContent=data.exam.name.trim()||'考査未設定';
    const combined=new Set(data.students.map(s=>s.doc)).size<data.students.length;
    $('mode').value=combined?'combined':'individual';$('pages-per').value=String(combined?data.students[0].end-data.students[0].start+1:1);
    gradePositions.clear();$('grade-filter').value='all';gradeQuestionId=data.position.questionId;lastGradeStudent=data.position.studentIndex;restoreGradeStudent=data.position.studentIndex;
    $('grade-hide-name').checked=data.position.hideName;$('grade-scroll').classList.toggle('hide-names',data.position.hideName);
    renderLists();refreshTemplate(gradeQuestionId);verified=true;$('template-verification').textContent='形状照合済み：'+state.students.length+' 人・模範解答（位置ずれや内容は未確認）';
    checkOperation();committed=true;checkpointDirty=false;checkpointGenerated=true;checkpointStatus();
    await dispose([...old.answers,...(old.model?[old.model]:[])]);
    for(const id of ['restore-json','restore-answers','restore-model','restore-zip'])$(id).value='';
    backupStatus('復元完了：PDF・得点・取消履歴・作業位置を照合しました。');
  }catch(e){
    if(!committed){
      let uiRestored=true;
      if(swapped&&old){
        roster=old.roster;state.answers=old.answers;state.model=old.model;state.students=old.students;template=old.template;scorebook=old.book;
        $('exam-name').value=old.exam;$('subject').value=old.subject;$('exam-heading').textContent=old.exam.trim()||'考査未設定';
        $('mode').value=old.mode;$('pages-per').value=old.per;gradeQuestionId=old.question;lastGradeStudent=old.last;restoreGradeStudent=old.restore;
        $('grade-hide-name').checked=old.hide;$('grade-scroll').classList.toggle('hide-names',old.hide);$('grade-filter').value=old.filter;
        gradePositions.clear();for(const [k,v] of old.positions)gradePositions.set(k,v);
        checkpointDirty=old.dirty;checkpointGenerated=old.generated;checkpointStatus();
        try{renderLists();refreshTemplate(gradeQuestionId);}catch{uiRestored=false;}
        verified=uiRestored&&old.verified;$('template-verification').textContent=uiRestored?old.verification:'復元失敗：画面の再描画に失敗。採点を停止します';
      }
      await dispose(pending);if(model)await dispose([model]);
      backupStatus('復元失敗：'+String(e.message||e)+(uiRestored?'（現在の採点状態は保持）':'（元データ保持・画面再描画失敗）'),true);
    }else backupStatus('復元後処理の失敗：'+String(e.message||e),true);
  }
  finally{endOperation();state.busy=false;updateControls();}
  if(committed){tab('grade');if($('backup-status').dataset.error!=='true')showTitleSuccess('復元完了');else showTitleSuccess('復元済み・後処理エラーは考査管理で確認');}
}
function initBackupUI(){
  for(const suffix of ['', '-results']){
    $('backup-json'+suffix).onclick=()=>void saveBackup('json');
    $('backup-zip'+suffix).onclick=()=>void saveBackup('zip');
  }
  $('restore-run-json').onclick=()=>void restoreBackup('json');$('restore-run-zip').onclick=()=>void restoreBackup('zip');
  $('grade-scroll').addEventListener('scroll',captureGradePosition);
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||!e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.key.toLowerCase()!=='s')return;
    e.preventDefault();
    if(e.repeat)return;
    if(backupSaveReady())void saveBackup('zip');
    else if(!state.busy)backupStatus('ZIPを保存するには全答案の形状照合と学籍番号の入力が必要です。',true);
  });
}
