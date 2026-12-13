// Scoring controls; scorebook is in-memory only. The import session is locked on first edit.
let scorebook=createScorebook();
function scoreIdsReady(){
  const ids=state.students.map(s=>s.id.trim());
  return ids.length>0&&ids.every(Boolean)&&new Set(ids).size===ids.length;
}
function rowImagesReady(row){
  return gradeOpen&&!state.busy&&verified&&scoreIdsReady()&&(gradeReview||gradeModel?.state==='ready')&&row.slots.every(s=>s.state==='ready');
}
function scoreRowReady(row){return !gradeReview&&identityReady()&&rowImagesReady(row)&&!!state.students[row.index]?.reviewed&&!row.tr.hidden&&gradeRowPresented(row);}
function updateScoreLocks(){
  const locked=scorebook.locked();
  $('score-lock-note').hidden=!locked;
  for(const id of ['exam-name','subject'])$(id).disabled=locked||state.busy;
  for(const input of $('student-list').querySelectorAll('input,textarea,select'))input.disabled=locked||state.busy;
  if(locked){
    for(const id of ['answers','model','mode','pages-per','question-label','question-max','question-criterion','question-rubric','question-add','question-update','question-delete','question-up','question-down','region-kind','region-save','region-clear','template-load'])$(id).disabled=true;
  }
  $('score-reset').disabled=!locked||state.busy;
}
function syncScoreRow(row,q){
  if(!row.score)return;
  const score=scorebook.get(row.index,q.id),mark=grade(score,q.max).mark;
  row.score.mark.textContent=score===null?'未採点':mark+(score===0?'':' '+score+'点');
  row.score.mark.dataset.graded=String(score!==null);
  row.score.input.value=score!==null&&score>0&&score<q.max?String(score):'';
  row.score.input.setCustomValidity('');
}
function updateScoreControls(){
  if(!gradeOpen)return;
  const allConfirmed=identityReady();
  const reviewAvailable=!state.busy&&verified&&scoreIdsReady()&&(gradeReview||gradeModel?.state==='ready');
  const active=activeGradeRow(),listMode=gradeReview||$('grade-all-rows').checked;
  for(const row of gradeRows){
    const imageReady=reviewAvailable&&row.slots.every(s=>s.state==='ready')&&!row.tr.hidden&&(listMode||row===active);
    row.review.disabled=!imageReady||!gradeReview;
    if(!row.score)continue;
    const ready=allConfirmed&&imageReady&&!!state.students[row.index]?.reviewed&&scorebook.remaining()>0;
    row.batch.disabled=!ready||!listMode;if(row.batch.disabled)row.batch.checked=false;
    for(const control of row.score.controls)control.disabled=!ready||(control===row.score.clear&&scorebook.get(row.index,gradeQuestionId)===null);
  }
  const historyAllowed=!gradeReview&&!state.busy&&identityReady();
  $('score-undo').disabled=!historyAllowed||!scorebook.last();$('score-redo').disabled=!historyAllowed||!scorebook.nextRedo();updateBatchControls();updateGradeDesk();updateIdentityButtons();
}
function refreshScoreProgress(){
  const p=scorebook.progress(template.questions,state.students.length,gradeQuestionId);
  $('score-progress').max=p.count||1;$('score-progress').value=p.current;
  $('score-progress-text').textContent='この問題：'+p.current+' / '+p.count+' 人　全体：'+p.graded+' / '+p.total+' 箇所'+(scorebook.remaining()<1000?'／履歴残り '+scorebook.remaining()+' 件':'');
  const last=scorebook.last(),q=last&&template.questions.find(q=>q.id===last.q);
  $('score-undo').textContent=last?'取消（Ctrl+Z） '+(state.students[last.student]?.id||'仮番号 '+(last.student+1))+'・'+(q?.label||last.q):'直前の採点を取消（Ctrl+Z）';
  const next=scorebook.nextRedo(),rq=next&&template.questions.find(q=>q.id===next.q);
  $('score-redo').textContent=next?'やり直し（Ctrl+Y） '+(state.students[next.student]?.id||'仮番号 '+(next.student+1))+'・'+(rq?.label||next.q):'取消の取消（Ctrl+Y）';
  updateScoreControls();
}
function makeScoreControls(row,q,container){
  const mark=el('div');mark.className='score-mark';mark.setAttribute('aria-live','polite');
  const buttons=el('div');buttons.className='score-buttons';
  const full=el('button','○ '+q.max+'（Z）'),zero=el('button','× 0（X）'),clear=el('button','未採点に戻す');
  full.setAttribute('aria-label','○ '+q.max);zero.setAttribute('aria-label','× 0');
  const input=el('input');input.type='number';input.min='1';input.max=String(q.max-1);input.step='1';input.placeholder='部分点';input.setAttribute('aria-label','部分点 '+(row.index+1));
  const save=el('button','△ 登録');const controls=[full,zero,clear];
  if(q.max>1)controls.push(input,save);
  for(const control of controls)control.disabled=true;
  buttons.append(full,zero);
  if(q.max>1){const part=el('div');part.className='score-part';part.append(input,save);buttons.append(part);}
  buttons.append(clear);container.append(mark,buttons);
  row.score={mark,input,controls,clear};syncScoreRow(row,q);
  function apply(value){
    if(!scoreRowReady(row)||!gradeRows.includes(row)||q.id!==gradeQuestionId||!scorebook.remaining())return false;
    try{
      if(scorebook.set(row.index,q.id,value,template.questions,state.students.length)){
        markBackupDirty();syncScoreRow(row,q);updateControls();refreshScoreProgress();renderScoreResults();applyGradeFilter();
        gradeStatus('採点を更新しました。採点途中データは手動で保存してください。');
      }
      return true;
    }catch(e){gradeStatus(e.message,true);return false;}
  }
  row.score.apply=apply;
  const applyAndAdvance=value=>{if(apply(value)&&!$('grade-all-rows').checked)moveGradeStudent(row,1);};
  full.onclick=()=>applyAndAdvance(q.max);zero.onclick=()=>applyAndAdvance(0);clear.onclick=()=>apply(null);
  const partial=()=>{
    const n=Number(input.value);
    if(!input.value||!Number.isSafeInteger(n)||n<=0||n>=q.max){input.setCustomValidity('1〜'+(q.max-1)+'の整数を入力してください');input.reportValidity();return;}
    input.setCustomValidity('');applyAndAdvance(n);
  };
  input.oninput=()=>input.setCustomValidity('');save.onclick=partial;
  input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();partial();}};
}
function renderScoreResults(){
  const body=$('results-list'),head=$('results-head');body.replaceChildren();head.replaceChildren();
  const maxima=summarize(template.questions,{}),criteria=Object.keys(maxima.byCriterion);
  const header=(label,max=null)=>{const th=el('th',label);th.scope='col';if(max!==null)th.append(el('small','満点 '+max));head.append(th);};
  header('学籍番号');header('氏名');header('合計点',maxima.max);
  for(const name of criteria)header(name,maxima.byCriterion[name].max);
  for(const q of template.questions)header(q.label,q.max);
  for(const [i,s] of state.students.entries()){
    const r=summarize(template.questions,scorebook.scores(i)),tr=el('tr');
    const id=cell(tr,s.id||'未入力'),name=cell(tr,s.name||'—');id.title=id.textContent;name.title=name.textContent;
    cell(tr,r.complete?String(r.total):'未確定');
    for(const name of criteria){const c=r.byCriterion[name];cell(tr,c.graded===c.count?String(c.earned):'未確定');}
    for(const q of template.questions){const v=scorebook.get(i,q.id);cell(tr,v===null?'未採点':String(v));}
    body.append(tr);
  }
  $('results-table').classList.toggle('results-hide-names',$('results-hide-name').checked);
  const p=scorebook.progress(template.questions,state.students.length,gradeQuestionId);
  $('results-summary').textContent=state.students.length?p.complete+' / '+p.count+' 人採点完了・'+p.graded+' / '+p.total+' 箇所（手動保存方式）':'答案未取り込み';
  updateScoreLocks();refreshExportStudents();
}
function updateBatchControls(){
  const selected=gradeRows.filter(r=>r.batch?.checked&&scoreRowReady(r)),q=template.questions.find(q=>q.id===gradeQuestionId);
  const ready=!!q&&selected.length>0&&scorebook.remaining()>=selected.length;
  $('batch-full').disabled=!ready;$('batch-zero').disabled=!ready;$('batch-partial').disabled=!ready||q.max===1;$('batch-points').disabled=!q||q.max===1;
}
function bulkScore(kind){
  const q=template.questions.find(q=>q.id===gradeQuestionId),rows=gradeRows.filter(r=>r.batch.checked);
  if(!q||!rows.length||rows.some(r=>!scoreRowReady(r)))return;
  const value=kind==='full'?q.max:kind==='zero'?0:Number($('batch-points').value);
  if(kind==='partial'&&(!Number.isSafeInteger(value)||value<=0||value>=q.max)){gradeStatus('有効な部分点を入力してください',true);return;}
  if(!confirm(rows.length+' 人に '+value+' 点を登録します。既存得点も置換します。取消は1人ずつです。よろしいですか？'))return;
  try{
    const n=scorebook.setMany(rows.map(r=>({student:r.index,q:q.id,value})),template.questions,state.students.length);
    for(const r of rows){r.batch.checked=false;syncScoreRow(r,q);}
    if(n)markBackupDirty();updateControls();refreshScoreProgress();renderScoreResults();applyGradeFilter();gradeStatus(n+' 人の得点を変更しました');
  }catch(e){gradeStatus(e.message,true);}
}
function initScoreUI(){
  $('results-hide-name').onchange=()=>{$('results-table').classList.toggle('results-hide-names',$('results-hide-name').checked);};
  $('batch-full').onclick=()=>bulkScore('full');$('batch-zero').onclick=()=>bulkScore('zero');$('batch-partial').onclick=()=>bulkScore('partial');
  function applyHistory(redo){
    if(!gradeOpen||gradeReview||state.busy||!identityReady())return;
    let h;try{h=redo?scorebook.redo():scorebook.undo();}catch(e){gradeStatus(e.message,true);return;}
    if(!h)return;markBackupDirty();
    // Global undo may refer to another question; show it explicitly.
    if(h.q!==gradeQuestionId){captureGradePosition();gradeQuestionId=h.q;openGradeView();}
    else {const row=gradeRows.find(r=>r.index===h.student),q=template.questions.find(q=>q.id===h.q);if(row&&q)syncScoreRow(row,q);}
    updateControls();refreshScoreProgress();renderScoreResults();applyGradeFilter();gradeStatus((redo?'取り消した採点をやり直しました：':'直前の操作を取り消しました：')+state.students[h.student].id);
  }
  $('score-undo').onclick=()=>applyHistory(false);$('score-redo').onclick=()=>applyHistory(true);
  document.addEventListener('keydown',ev=>{
    if(!gradeOpen||gradeReview||state.busy||!ev.ctrlKey||ev.altKey||ev.metaKey||ev.shiftKey||ev.repeat||ev.isComposing||$('crop-dialog').open||ev.target?.closest?.('input,textarea,select,[contenteditable]'))return;
    const key=ev.key.toLowerCase();if(key!=='z'&&key!=='y')return;
    const button=$(key==='z'?'score-undo':'score-redo');if(button.disabled)return;ev.preventDefault();button.click();
  });
  $('score-reset').onclick=()=>{
    if(state.busy||!scorebook.locked()||!confirm('全生徒・全問題の得点と取消履歴を完全に消去します。取り消せません。よろしいですか？'))return;
    scorebook.reset();markBackupDirty();updateControls();renderScoreResults();status('results-status','すべての得点を消去し、設定のロックを解除しました');
  };
  window.addEventListener('beforeunload',e=>{if(checkpointDirty){e.preventDefault();e.returnValue='';}});
}
