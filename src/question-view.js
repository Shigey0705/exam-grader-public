// Question view: serial, cancellable region rendering, no persistent storage.
let gradeEpoch=0,gradeObserver=null,gradeQueue=[],gradeRunning=false,gradeTask=null,gradeOpen=false;
let gradeQuestionId='',gradeRows=[],gradeModel=null,zoomSlot=null;
let gradeReview=false,identityIndex=0;
let previousGradeSlot=null,previousGradeKey='',nextGradeSlot=null,nextGradeKey='';
let gradePairMode=false,gradePairRow=null;
function gradeStatus(message,error=false){status('grade-status',message,error);}
function clearCrop(slot,refresh=true){
  slot.token++;slot.canvas.width=0;slot.canvas.height=0;slot.state='idle';slot.node.dataset.renderState='idle';slot.note.textContent='表示待ち';
  if(refresh)updateScoreControls();
}
function stopGradeView(){
  gradeEpoch++;gradeOpen=false;
  for(const slot of [previousGradeSlot,nextGradeSlot])if(slot){slot.wanted=false;clearCrop(slot,false);}
  previousGradeSlot=nextGradeSlot=null;previousGradeKey=nextGradeKey='';
  gradePairMode=false;gradePairRow=null;
  for(const name of ['previous','next']){
    $('grade-'+name+'-image').replaceChildren();$(name==='next'?'grade-next-answer':'grade-previous').hidden=true;
  }
  $('grade-current-label').hidden=true;$('grade-content').classList.remove('grade-pair-mode');
  if($('crop-dialog').open)$('crop-dialog').close();
  clearGradeZoom();
  gradeObserver?.disconnect();gradeObserver=null;gradeQueue=[];
  if(gradeTask)gradeTask.cancel();
  for(const row of gradeRows)for(const slot of row.slots)clearCrop(slot);
  if(gradeModel)clearCrop(gradeModel);
  gradeRows=[];gradeModel=null;
  $('grade-list').replaceChildren();$('grade-model-image').replaceChildren();
}
function makeCrop(container,label,record,page,region,large=false){
  const node=el('div');node.className='crop-slot';node.dataset.renderState='idle';
  const canvas=el('canvas');canvas.width=0;canvas.height=0;canvas.setAttribute('aria-label',label);
  const note=el('span','表示待ち');note.className='crop-note';node.append(canvas,note);container.append(node);
  const slot={node,canvas,note,label,record,page,region,token:0,state:'idle',wanted:false,large};
  if(!large){const b=el('button',label.startsWith('解答欄 ')?'拡大（SPACE）':'拡大');b.className='crop-zoom';b.type='button';b.setAttribute('aria-label',label+'を拡大');b.onclick=()=>openCropZoom(slot);node.append(b);}
  return slot;
}
function openCropZoom(slot){
  if(slot.state!=='ready'||!gradeOpen||state.busy||$('crop-dialog').open)return;
  clearGradeZoom();
  zoomSlot=makeCrop($('crop-large'),slot.label,slot.record,slot.page,slot.region,true);
  $('crop-dialog').showModal();zoomSlot.wanted=true;enqueueCrop(zoomSlot);
}
function clearGradeZoom(){
  if(zoomSlot){zoomSlot.wanted=false;clearCrop(zoomSlot);zoomSlot=null;}
  $('crop-large').replaceChildren();
}
function enqueueCrop(slot){
  if(!slot.wanted||slot.state!=='idle')return;
  slot.state='queued';slot.node.dataset.renderState='queued';
  gradeQueue.push({slot,epoch:gradeEpoch,token:slot.token});
  void runGradeQueue();
}
async function runGradeQueue(){
  if(gradeRunning)return;gradeRunning=true;
  try{
    while(gradeQueue.length){
      const {slot,epoch,token}=gradeQueue.shift();
      const live=()=>gradeOpen&&epoch===gradeEpoch&&token===slot.token&&slot.wanted;
      if(!live())continue;
      slot.state='loading';slot.node.dataset.renderState='loading';slot.note.textContent='描画中…';
      let page=null,temp=null;
      try{
        page=await slot.record.doc.getPage(slot.page);
        if(!live())continue;
        if(!sameGeometry(slot.region,geometryOf(page)))throw Error('ページ形状不一致');
        const base=page.getViewport({scale:1});
        const a=base.convertToViewportPoint(slot.region.rect[0],slot.region.rect[1]),b=base.convertToViewportPoint(slot.region.rect[2],slot.region.rect[3]);
        const w=Math.abs(a[0]-b[0]),h=Math.abs(a[1]-b[1]);
        if(!Number.isFinite(w*h)||w<=0||h<=0)throw Error('範囲寸法不正');
        const scale=slot.large?Math.min(4,1800/w,1200/h,Math.sqrt(2160000/(w*h))):Math.min(2,1000/w,600/h,Math.sqrt(600000/(w*h)));
        const vp=page.getViewport({scale});
        const p=vp.convertToViewportPoint(slot.region.rect[0],slot.region.rect[1]),q=vp.convertToViewportPoint(slot.region.rect[2],slot.region.rect[3]);
        const x=Math.min(p[0],q[0]),y=Math.min(p[1],q[1]);
        temp=el('canvas');temp.width=Math.max(1,Math.ceil(Math.abs(p[0]-q[0])));temp.height=Math.max(1,Math.ceil(Math.abs(p[1]-q[1])));
        const ctx=temp.getContext('2d');
        // Render only the selected region into a bounded canvas, translating the PDF viewport.
        const task=page.render({canvas:temp,canvasContext:ctx,viewport:vp,transform:[1,0,0,1,-x,-y],annotationMode:pdfjs.AnnotationMode.DISABLE});
        gradeTask=task;try{await task.promise;}finally{if(gradeTask===task)gradeTask=null;}
        if(!live())continue;
        slot.canvas.width=temp.width;slot.canvas.height=temp.height;slot.canvas.getContext('2d').drawImage(temp,0,0);
        slot.state='ready';slot.node.dataset.renderState='ready';slot.note.textContent='';updateScoreControls();
      }catch(e){
        if(live()){slot.state='error';slot.node.dataset.renderState='error';slot.note.textContent='表示失敗：'+String(e.message||e);}
      }finally{if(temp){temp.width=0;temp.height=0;}if(page)page.cleanup();}
    }
  }finally{gradeRunning=false;if(gradeQueue.length)void runGradeQueue();}
}
function gradeAvailability(){
  if(state.busy)return '取り込み・照合処理中です。完了後に表示します。';
  if(!state.ready||!$('synthetic').checked)return '架空データ専用の確認とPDFエンジンの起動が必要です。';
  if(!state.students.length||!state.model)return '答案と模範解答PDFを取り込んでください。';
  if(!verified)return '採点設定で全答案のページ形状を照合してください。';
  if(!template.questions.length)return '問題を登録してください。';
  return '';
}
function updateGradeReviewCount(){
  const count=state.students.filter(s=>s.reviewed).length;
  const total=roster?roster.filter(p=>!p.absent).length:state.students.length;
  $('grade-review-count').textContent=count+' / '+total+' 人照合済み';
  $('title-unconfirmed').textContent=count<total?'未確認 '+(total-count)+' 人':'';
  $('grade-start').disabled=!identityReady();
  updateIdentityButtons();
}
function focusGradeRow(row){
  if(!row)return;
  if(!gradeReview&&lastGradeStudent!==row.index)$('desk-points').value='';
  lastGradeStudent=row.index;
  if(!gradeReview)syncGradePair(row);
  row.tr.focus({preventScroll:true});
  $('grade-scroll').scrollTop=gradePairMode?0:Math.max(0,row.tr.offsetTop-$('grade-list').offsetTop);
}
function openGradeView({review}={}){
  stopGradeView();
  const unavailable=gradeAvailability();
  $('grade-content').hidden=!!unavailable;
  $('grade-empty').hidden=!unavailable;
  $('grade-empty').textContent=unavailable;
  if(unavailable){gradeStatus(unavailable);return;}
  gradeOpen=true;
  const select=$('grade-question');select.replaceChildren();
  for(const q of template.questions){const o=el('option',q.label+'（'+q.max+'点）');o.value=q.id;select.append(o);}
  if(!template.questions.some(q=>q.id===gradeQuestionId))gradeQuestionId=template.questions[0].id;
  select.value=gradeQuestionId;
  const q=template.questions.find(q=>q.id===gradeQuestionId),index=template.questions.indexOf(q);
  gradeReview=review===true||!identityReady();
  identityIndex=Math.min(identityIndex,state.students.length-1);
  $('grade-content').classList.toggle('grade-review-mode',gradeReview);
  $('grade-select-heading').textContent=gradeReview?'本人照合済':'選択';$('grade-name-heading').textContent=gradeReview?'氏名':'氏名欄画像';
  $('grade-review-actions').hidden=!gradeReview;
  $('grade-desk').hidden=gradeReview;
  $('grade-question-panel').hidden=gradeReview;
  $('grade-shortcuts').hidden=gradeReview;
  $('grade-scroll').classList.toggle('hide-names',!gradeReview&&$('grade-hide-name').checked);
  $('grade-start').textContent=q.label+'の採点へ進む';
  updateGradeReviewCount();
  $('grade-prev').disabled=index===0;$('grade-next').disabled=index===template.questions.length-1;
  $('grade-meta').textContent=q.label+' ／ '+q.max+'点満点 ／ '+q.criterion;
  $('grade-rubric').textContent=q.rubric||'部分点基準なし';
  $('grade-count').textContent=(index+1)+' / '+template.questions.length+' 問・全 '+state.students.length+' 人';
  const missing=state.students.filter(s=>!s.id.trim()).length,dupes=validateIds();
  gradeStatus(missing||dupes?'学籍番号の未入力 '+missing+' 人・重複 '+dupes+' 種類。PDF取り込み画面で修正してください。':
    gradeReview?'学籍番号と氏名欄の画像を見比べ、確認できたら Z（本人）、不一致なら X（修正）を押してください。':'位置ずれや内容は目視で確認してください。');
  if(!gradeReview){
    gradeModel=makeCrop($('grade-model-image'),'模範解答',state.model,q.regions.model.page,q.regions.model);
    gradeModel.wanted=true;enqueueCrop(gradeModel);
  }
  for(const [i,s] of state.students.entries()){
    const tr=el('tr');tr.dataset.studentIndex=String(i);
    tr.tabIndex=0;const selectCell=cell(tr);selectCell.className='grade-selection';
    const id=cell(tr,s.id||'未入力');id.append(el('small','仮番号 '+(i+1)));
    const record=state.answers[s.doc],nr=offsetRegion(template.regions.name,s),ir=offsetRegion(template.regions.studentId,s);
    const idCrop=makeCrop(id,'学籍番号欄 '+(i+1),record,s.start+ir.page-1,ir);
    const reviewLabel=el('label');reviewLabel.className='review-check';const review=el('input');review.type='checkbox';review.checked=!!s.reviewed;review.setAttribute('aria-label','本人照合 '+(i+1));reviewLabel.append(review);
    if(gradeReview)selectCell.append(reviewLabel);
    const nameCell=cell(tr);if(gradeReview)nameCell.append(el('p',s.name||'氏名未入力'));
    const name=makeCrop(nameCell,'氏名欄 '+(i+1),record,s.start+nr.page-1,nr);
    const row={tr,index:i,slots:[name,idCrop],review};gradeRows.push(row);
    if(!gradeReview){
      const ar=offsetRegion(q.regions.answer,s);
      row.answer=makeCrop(cell(tr),'解答欄 '+(i+1),record,s.start+ar.page-1,ar);
      row.slots.push(row.answer);
      const batchLabel=el('label');batchLabel.className='batch-check';const batch=el('input');batch.type='checkbox';batch.setAttribute('aria-label','選択 '+(i+1));batchLabel.append(batch);selectCell.append(batchLabel);
      row.batch=batch;batch.onchange=updateBatchControls;
      makeScoreControls(row,q,cell(tr));
    }
    $('grade-list').append(tr);
    review.onchange=()=>{
      if(!rowImagesReady(row)||!gradeReview){review.checked=!!s.reviewed;return;}
      s.reviewed=review.checked;markBackupDirty();updateGradeReviewCount();updateScoreControls();refreshExportStudents();
    };
    tr.onkeydown=e=>{
      if(e.target!==tr||e.altKey||e.ctrlKey||e.metaKey||e.repeat||state.busy||e.isComposing)return;
      const key=e.key.toLowerCase();
      if(key==='enter'||key==='arrowdown'||key==='arrowup'){
        const previous=key==='arrowup'||(key==='enter'&&e.shiftKey);
        e.preventDefault();moveGradeStudent(row,previous?-1:1);return;
      }
      if(gradeReview){
        if(!e.shiftKey&&(key==='z'||key==='x')&&!row.tr.hidden){
          e.preventDefault();identityIndex=row.index;updateIdentityButtons();
          $(key==='z'?'identity-match':'identity-mismatch').click();
        }
        return;
      }
      if(e.shiftKey)return;
      if(key==='n'||key==='p'){e.preventDefault();moveGradeQuestion(key==='n'?1:-1);return;}
      if(key===' '){e.preventDefault();openCropZoom(row.answer);return;}
      if(!scoreRowReady(row))return;
      const digit=/^[1-9]$/.test(key)?Number(key):null;
      const shortcuts={z:q.max,x:0,c:Math.round(q.max/2)};
      const points=digit??shortcuts[key];
      if(!Number.isInteger(points))return;
      e.preventDefault();
      if(digit!==null&&points>=q.max){gradeStatus('部分点は満点未満を入力してください。',true);return;}
      if(row.score.apply(points))moveGradeStudent(row,1);
    };
  }
  applyGradeFilter(false);
  $('grade-scroll').scrollTop=0;
  const target=restoreGradeStudent??gradePositions.get(gradeQuestionId)??0;restoreGradeStudent=null;
  const targetRow=gradeRows.find(r=>r.index>=target&&!r.tr.hidden)??gradeRows.find(r=>!r.tr.hidden);
  if(gradeReview)focusGradeRow(gradeRows[identityIndex]);
  else if(targetRow)focusGradeRow(targetRow);else lastGradeStudent=0;
  const epoch=gradeEpoch,byNode=new Map(gradeRows.map(row=>[row.tr,row]));
  gradeObserver=new IntersectionObserver(entries=>{
    if(epoch!==gradeEpoch||!gradeOpen||gradePairMode)return;
    for(const entry of entries){
      const row=byNode.get(entry.target);if(!row||row.tr.hidden)continue;
      for(const slot of row.slots){
        if(entry.isIntersecting){slot.wanted=true;enqueueCrop(slot);}
        else{slot.wanted=false;clearCrop(slot);}
      }
    }
  },{root:$('grade-scroll'),rootMargin:'100px 0px',threshold:0});
  if(!gradePairMode)for(const row of gradeRows)if(!row.tr.hidden)gradeObserver.observe(row.tr);
  refreshScoreProgress();
}
function applyGradeFilter(refresh=true){
  const q=template.questions.find(q=>q.id===gradeQuestionId);if(!q)return;
  for(const row of gradeRows){
    const hide=gradeReview&&roster?row.index!==identityIndex:!gradeReview&&!gradeFilterMatches(scorebook.get(row.index,q.id),q.max,$('grade-filter').value);
    if(row.tr.hidden===hide)continue;
    row.tr.hidden=hide;
    if(hide){gradeObserver?.unobserve(row.tr);if(row.batch)row.batch.checked=false;for(const slot of row.slots){slot.wanted=false;clearCrop(slot,false);}}
    else if(!gradePairMode)gradeObserver?.observe(row.tr);
  }
  if(refresh)updateScoreControls();
}
function moveGradeStudent(row,delta){
  const next=adjacentGradeRow(row,delta);
  if(!next)return;
  focusGradeRow(next);
  if(!gradeReview){gradePositions.set(gradeQuestionId,next.index);markBackupDirty();}
  updateScoreControls();
}
function adjacentGradeRow(row,delta){
  const visible=gradeRows.filter(candidate=>!candidate.tr.hidden);
  if(!row)return visible[0];
  return delta>0?visible.find(candidate=>candidate.index>row.index):visible.findLast(candidate=>candidate.index<row.index);
}
function activeGradeRow(){
  return gradeRows.find(row=>row.index===lastGradeStudent&&!row.tr.hidden)??gradeRows.find(row=>!row.tr.hidden);
}
function gradeRowPresented(row){
  return gradeReview||$('grade-all-rows').checked||row===activeGradeRow();
}
// Keep the current crop pinned in the three-stage view. IntersectionObserver is
// only for the full list: CSS-hidden or clipped rows must not clear the active image.
function syncGradePair(row){
  const paired=gradeOpen&&!gradeReview&&!$('grade-all-rows').checked;
  const modeChanged=paired!==gradePairMode,activeChanged=row!==gradePairRow;
  gradePairMode=paired;gradePairRow=paired?row:null;
  $('grade-content').classList.toggle('grade-pair-mode',paired);
  for(const id of ['grade-previous','grade-current-label','grade-next-answer'])$(id).hidden=!paired;
  if(modeChanged||activeChanged){
    for(const r of gradeRows)r.tr.classList.toggle('grade-active',r===row);
    if(modeChanged){
      gradeObserver?.disconnect();gradeObserver?.takeRecords();
    }
    if(paired){
      for(const r of gradeRows)if(r!==row)for(const slot of r.slots){
        if(slot.wanted||slot.state!=='idle'){slot.wanted=false;clearCrop(slot,false);}
      }
    }else if(modeChanged){
      for(const r of gradeRows)if(!r.tr.hidden)gradeObserver?.observe(r.tr);
    }
  }
  if(paired&&row)for(const slot of row.slots){slot.wanted=true;enqueueCrop(slot);}
  const q=template.questions.find(q=>q.id===gradeQuestionId);
  $('grade-current-label').textContent=row?'採点中　学籍番号 '+state.students[row.index].id:'採点中　表示対象なし';
  const last=paired&&row&&q?scorebook.previousGrade(row.index,gradeQuestionId):null;
  const next=paired&&row&&q?adjacentGradeRow(row,1):null;
  const prevKey=last?gradeQuestionId+':'+last.student+':'+last.score:'none';
  const nextKey=next?gradeQuestionId+':'+next.index:'none';
  if(previousGradeKey!==prevKey){
    previousGradeKey=prevKey;
    if(previousGradeSlot){previousGradeSlot.wanted=false;clearCrop(previousGradeSlot,false);}
    previousGradeSlot=null;$('grade-previous-image').replaceChildren();
    $('grade-previous-label').textContent=last?'学籍番号 '+state.students[last.student].id+' ／ '+grade(last.score,q.max).mark+' '+last.score+' / '+q.max+' 点':'前の回答はありません';
    if(last)previousGradeSlot=makeGradeReference('grade-previous-image','前回の解答欄',last.student,q);
  }
  if(nextGradeKey!==nextKey){
    nextGradeKey=nextKey;
    if(nextGradeSlot){nextGradeSlot.wanted=false;clearCrop(nextGradeSlot,false);}
    nextGradeSlot=null;$('grade-next-image').replaceChildren();
    $('grade-next-label').textContent=next?'学籍番号 '+state.students[next.index].id:'次の回答はありません';
    if(next)nextGradeSlot=makeGradeReference('grade-next-image','次の解答欄',next.index,q);
  }
}
function makeGradeReference(container,label,index,q){
  const s=state.students[index],region=offsetRegion(q.regions.answer,s),record=state.answers[s.doc];
  const slot=makeCrop($(container),label,record,s.start+region.page-1,region);
  slot.wanted=true;enqueueCrop(slot);return slot;
}
function updateGradeDesk(){
  if(!gradeOpen||gradeReview)return;
  const row=activeGradeRow(),question=template.questions.find(q=>q.id===gradeQuestionId);
  syncGradePair(row);
  const enabled=!!row&&scoreRowReady(row)&&scorebook.remaining()>0;
  $('desk-student').textContent=row?'学籍番号 '+state.students[row.index].id+' ・ '+(row.index+1)+' / '+state.students.length:'表示対象なし';
  $('desk-prev').disabled=!row||state.busy||!adjacentGradeRow(row,-1);
  $('desk-next').disabled=!row||state.busy||!adjacentGradeRow(row,1);
  $('desk-full').disabled=$('desk-zero').disabled=!enabled;
  $('desk-points').disabled=$('desk-partial').disabled=!enabled||question.max===1;
  $('desk-points').max=String(question.max-1);
  $('desk-save').disabled=!backupSaveReady();
  $('desk-pdf').disabled=!row||!exportStudentReady(row.index);
  $('desk-zip').disabled=$('export-zip').disabled;
}
function deskScore(value){
  const row=activeGradeRow();
  if(row?.score.apply(value)){
    $('desk-points').value='';
    if(adjacentGradeRow(row,1))moveGradeStudent(row,1);
    else if(!row.tr.hidden)focusGradeRow(row);
  }
}
function moveGradeQuestion(delta){
  const index=template.questions.findIndex(q=>q.id===gradeQuestionId)+delta;
  if(index<0||index>=template.questions.length)return;
  captureGradePosition();markBackupDirty();gradeQuestionId=template.questions[index].id;openGradeView({review:false});
}
function updateIdentityButtons(){
  const row=gradeRows[identityIndex];
  $('identity-prev').disabled=!gradeReview||state.busy||identityIndex===0;
  $('identity-match').disabled=!gradeOpen||!gradeReview||!row||row.tr.hidden||!rowImagesReady(row);
  $('identity-mismatch').disabled=!gradeOpen||!gradeReview||state.busy||!row||row.tr.hidden;
}
function initGradeUI(){
  $('identity-edit').onclick=()=>tab('import');
  $('identity-prev').onclick=()=>{if(gradeOpen&&gradeReview&&!state.busy&&identityIndex>0){identityIndex--;openGradeView({review:true});}};
  $('identity-match').onclick=()=>{
    const row=gradeRows[identityIndex];
    if(!gradeReview||!row||row.tr.hidden||!rowImagesReady(row))return;
    state.students[identityIndex].reviewed=true;markBackupDirty();
    if(identityIndex+1<state.students.length)identityIndex++;
    openGradeView({review:true});
  };
  $('identity-mismatch').onclick=()=>{
    if(!gradeOpen||!gradeReview||state.busy||!state.students[identityIndex]||gradeRows[identityIndex]?.tr.hidden)return;
    state.students[identityIndex].reviewed=false;markBackupDirty();tab('import');
    $('student-list').rows[identityIndex]?.querySelector('select,input')?.focus();
  };
  $('grade-all-rows').onchange=()=>{if(!gradeOpen||gradeReview)return;captureGradePosition();const row=activeGradeRow();syncGradePair(row);if(row)focusGradeRow(row);updateScoreControls();};
  $('grade-filter').onchange=()=>{captureGradePosition();applyGradeFilter();};
  $('grade-question').onchange=()=>{captureGradePosition();markBackupDirty();gradeQuestionId=$('grade-question').value;openGradeView({review:false});};
  for(const [id,delta] of [['grade-prev',-1],['grade-next',1]])$(id).onclick=()=>moveGradeQuestion(delta);
  $('grade-review').onclick=()=>tab('identity');
  $('grade-start').onclick=()=>{if(identityReady())tab('grade');};
  $('desk-prev').onclick=()=>moveGradeStudent(activeGradeRow(),-1);
  $('desk-next').onclick=()=>moveGradeStudent(activeGradeRow(),1);
  $('desk-full').onclick=()=>deskScore(template.questions.find(q=>q.id===gradeQuestionId).max);
  $('desk-zero').onclick=()=>deskScore(0);
  $('desk-partial').onclick=()=>{
    const input=$('desk-points'),value=Number(input.value);
    if(!input.value||!Number.isInteger(value)||value<1||value>Number(input.max)){input.reportValidity();return;}
    deskScore(value);
  };
  $('desk-points').required=true;
  $('desk-points').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('desk-partial').click();}};
  $('desk-save').onclick=()=>void saveBackup('zip');
  $('desk-pdf').onclick=()=>void runExport('pdf',activeGradeRow()?.index);
  $('desk-zip').onclick=()=>void runExport('zip');
  $('grade-list').addEventListener('focusin',e=>{
    const index=e.target.closest('tr')?.dataset.studentIndex;
    if(gradeReview){if(index!==undefined&&!gradeRows[Number(index)]?.tr.hidden){identityIndex=Number(index);updateIdentityButtons();}return;}
    if(index===undefined)return;
    if(lastGradeStudent!==Number(index))$('desk-points').value='';
    lastGradeStudent=Number(index);updateScoreControls();
  });
  $('crop-dialog').addEventListener('keydown',e=>{
    if(e.key===' '){e.preventDefault();if(!e.repeat)$('crop-dialog').close();}
  });
  $('grade-hide-name').onchange=()=>{markBackupDirty();$('grade-scroll').classList.toggle('hide-names',$('grade-hide-name').checked);};
}
