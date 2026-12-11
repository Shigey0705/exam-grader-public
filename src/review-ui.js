// Review workflow, cooperative cancellation and explicit checkpoint state.
let checkpointDirty=false,checkpointGenerated=false,operationActive=false,operationCancelled=false,operationDeadline=0;
const gradePositions=new Map();
function checkpointStatus(){
  $('checkpoint-state').textContent=checkpointDirty?'保存未確認：変更があります。終了前にバックアップを生成し保存先を確認してください。':checkpointGenerated?'バックアップ生成済み。ダウンロード先への保存完了はご自身で確認してください。':'採点途中の保存は手動です。';
}
function markBackupDirty(){checkpointDirty=true;checkpointStatus();}
function beginOperation(){operationActive=true;operationCancelled=false;operationDeadline=performance.now()+180000;$('operation-panel').hidden=false;$('operation-cancel').disabled=false;}
function checkOperation(){if(operationActive&&operationCancelled)throw Error('処理を中止しました');if(operationActive&&performance.now()>operationDeadline)throw Error('処理時間の上限に達しました');}
function endOperation(){operationActive=false;operationCancelled=false;$('operation-panel').hidden=true;}
function refreshReviewControls(){
  $('split-plan').value=state.answers.map((_,doc)=>state.students.filter(s=>s.doc===doc).map(s=>s.end).join(',')).join('\n');
  const select=$('adjust-student'),previous=select.value;select.replaceChildren();
  for(const [i,s] of state.students.entries()){const o=el('option',(i+1)+'：'+(s.id||'未入力'));o.value=String(i);select.append(o);}
  if([...select.options].some(o=>o.value===previous))select.value=previous;
  showOffset();
}
function showOffset(){const s=state.students[Number($('adjust-student').value)];$('adjust-x').value=String(s?.dx??0);$('adjust-y').value=String(s?.dy??0);}
function updateReviewControls(){
  const allowed=state.ready&&!state.busy&&!scorebook.locked()&&state.answers.length>0;
  for(const id of ['split-plan','apply-split','adjust-student','adjust-x','adjust-y','apply-adjust'])$(id).disabled=!allowed;
}
function initReviewUI(){
  $('operation-cancel').onclick=()=>{operationCancelled=true;$('operation-cancel').disabled=true;};
  $('adjust-student').onchange=showOffset;
  $('apply-split').onclick=()=>{
    if(state.busy||scorebook.locked()||!state.answers.length)return;
    try{
      const next=partitionPages(state.answers,$('split-plan').value.trim().split(/\r?\n/));
      if(!confirm('ページ分割を変更します。対応が変わる行の学籍番号・氏名・補正を消去します。よろしいですか？'))return;
      for(const s of next){const old=state.students.find(p=>p.doc===s.doc&&p.start===s.start&&p.end===s.end);if(old)Object.assign(s,old,{reviewed:false});}
      state.students=next;if(roster)assignRosterInOrder();gradePositions.clear();lastGradeStudent=0;restoreGradeStudent=null;markBackupDirty();renderLists();
      status('import-status','ページ分割を修正しました。番号と範囲を再照合してください');
    }catch(e){status('import-status',e.message,true);}
  };
  $('apply-adjust').onclick=()=>{
    if(state.busy||scorebook.locked())return;
    try{
      const i=Number($('adjust-student').value),s=state.students[i],dx=Number($('adjust-x').value),dy=Number($('adjust-y').value);
      if(!s||!$('adjust-x').value||!$('adjust-y').value||!Number.isFinite(dx)||!Number.isFinite(dy)||Math.abs(dx)>50||Math.abs(dy)>50)throw Error('補正値は±50以内');
      for(const x of templateRegions(template))if(x.scope==='answer'&&x.region)offsetRegion(x.region,{dx,dy});
      Object.assign(s,{dx,dy,reviewed:false});markBackupDirty();renderLists();status('import-status','位置補正を登録しました。採点設定で再照合してください');
    }catch(e){status('import-status',e.message,true);}
  };
  $('crop-close').onclick=()=>$('crop-dialog').close();
  $('crop-dialog').addEventListener('close',()=>{
    // A close event can arrive after the dialog has opened with a new crop.
    if(!$('crop-dialog').open)clearGradeZoom();
  });
}
