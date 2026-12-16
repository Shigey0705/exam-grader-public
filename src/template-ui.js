// Template editor. A template is a reusable draft until all imported page geometries match.
let template=newTemplate(),preview=null,selection=null,drag=null,verified=false;
let continuous=null,editing=false,rangeUndo=null;
let gridSpacing=12;
const regionNames={studentId:'学籍番号欄',name:'氏名欄',total:'合計点欄',answer:'解答欄',mark:'○△×・得点欄',score:'得点欄',model:'模範解答欄'};
function templateMessage(message,error=false){status('template-status',message,error);}
function invalidateTemplate(message='未照合：全答案とのページ形状照合が必要です'){
  verified=false;$('template-verification').textContent=message;
}
function clearTemplatePreview(){
  preview=null;selection=null;drag=null;editing=false;
  $('grid-overlay').hidden=true;$('range-overlay').replaceChildren();updateTemplateControls();
}
function geometryOf(p){return {view:[...p.view],rotation:p.rotate,userUnit:p.userUnit};}
function setTemplatePreview(key,n,view){
  clearTemplatePreview();
  const group=key==='m'?null:state.students.find(s=>s.doc===Number(key.slice(1))&&n>=s.start&&n<=s.end);
  if(key!=='m'&&!group)return;
  preview={key,page:key==='m'?n:n-group.start+1,scope:key==='m'?'model':'answer',student:group,...view};
  if(continuous&&regionTarget()?.scope!==preview.scope)stopRangeMode();
  drawGrid();drawRegions();updateTemplateControls();
}
function currentQuestion(){return template.questions.find(q=>q.id===$('question-select').value);}
function regionTarget(){
  const key=$('region-kind').value;
  const shared=$('same-layout').checked;
  if(GLOBAL_REGIONS.includes(key))return {owner:template.regions,key,scope:shared?'model':'answer'};
  const q=currentQuestion();
  return q?{owner:q.regions,key,scope:shared||key==='model'?'model':'answer',id:q.id}:null;
}
function displayRegion(r){
  if(!r||!preview||r.page!==preview.page||!sameGeometry(r,preview.geometry))return null;
  try{return preview.student?offsetRegion(r,preview.student):r;}catch{return null;}
}
function drawGrid(){
  const grid=$('grid-overlay');
  grid.hidden=!preview||!$('pdf-grid').checked;
  if(grid.hidden)return;
  const c=$('pdf-preview'),size=c.getBoundingClientRect();
  if(!size.width||!size.height)return;
  const {x,y,dx,dy}=gridMetrics(preview.viewport,preview.geometry,gridSpacing);
  const stepX=dx*size.width/c.width,stepY=dy*size.height/c.height;
  if(!Number.isFinite(stepX+stepY)||stepX<=0||stepY<=0)return;
  grid.style.backgroundImage='linear-gradient(to right, #235ba265 '+Math.min(1,stepX/6)+'px, transparent 0), linear-gradient(to bottom, #235ba265 '+Math.min(1,stepY/6)+'px, transparent 0)';
  grid.style.backgroundSize=stepX+'px '+stepY+'px';
  grid.style.backgroundPosition=(x*size.width/c.width)+'px '+(y*size.height/c.height)+'px';
}
function fieldLabel(key,q){
  return key==='mark'&&q&&hasSeparateScore(q.regions)?'○△×欄':regionNames[key];
}
function drawRegions(){
  const overlay=$('range-overlay');overlay.replaceChildren();if(!preview)return;
  const c=$('pdf-preview'),v=preview.viewport;
  const add=(r,label,draft=false,editable=false)=>{
    if(!r)return;
    const {x,y,w,h}=displayRect(v,r);
    const node=el('div');node.className='range-box'+(draft?' draft':'')+(editable?' editable':'');node.title=label;
    node.style.left=x/c.width*100+'%';node.style.top=y/c.height*100+'%';
    node.style.width=w/c.width*100+'%';node.style.height=h/c.height*100+'%';
    node.append(el('span',label));overlay.append(node);
  };
  const target=regionTarget(),targetKey=target?.id?target.id+':'+target.key:target?.key;
  const shared=$('same-layout').checked&&preview.scope==='model';
  for(const x of templateRegions(template))if(x.scope===preview.scope||shared){
    const [id,k]=x.key.split(':'),q=template.questions.find(q=>q.id===id);
    if(shared&&k==='model'&&target?.key!=='model'){
      const a=q.regions.answer,m=x.region;
      if(a&&m&&a.page===m.page&&sameGeometry(a,m)&&a.rect.every((n,i)=>n===m.rect[i]))continue;
    }
    if(shared&&k==='answer'&&target?.key==='model'){
      const a=x.region,m=q.regions.model;
      if(a&&m&&a.page===m.page&&sameGeometry(a,m)&&a.rect.every((n,i)=>n===m.rect[i]))continue;
    }
    add(displayRegion(x.region),q?q.label+' '+fieldLabel(k,q):regionNames[id],false,editing&&x.key===targetKey);
  }
  add(selection,'選択中',true);
}
function updateTemplateControls(){
  const allowed=state.ready&&!state.busy&&$('synthetic').checked;
  const writable=allowed&&!scorebook.locked();
  const q=currentQuestion(),t=regionTarget(),kind=$('region-kind').value;
  const onPage=!!preview&&t?.scope===preview.scope;
  $('region-kind').querySelector('[value=mark]').textContent=q&&hasSeparateScore(q.regions)?'○△×欄':'○△×・得点欄（兼用）';
  for(const id of ['question-select','template-save','template-check','pdf-grid','grid-spacing','grid-snap'])$(id).disabled=!allowed;
  for(const id of ['question-label','question-max','question-criterion','question-rubric','question-add','region-kind','template-load','auto-writing-regions'])$(id).disabled=!writable;
  for(const id of ['question-update','question-delete','question-up','question-down'])$(id).disabled=!writable||!q;
  $('same-layout').disabled=!writable||!state.model||!state.students.length;
  $('region-save').disabled=!writable||!selection||!onPage||!!continuous||editing;
  $('region-clear').disabled=!writable||!t?.owner[t.key]||!!continuous;
  $('region-edit').disabled=!writable||!onPage||!displayRegion(t.owner[t.key])||!!continuous;
  $('region-edit').setAttribute('aria-pressed',String(editing));
  $('region-undo').disabled=!writable||rangeUndo?.after!==template;
  $('region-start').hidden=!!continuous;
  $('region-start').disabled=!writable||!onPage||!q||rangeIsSet(q,kind)||!['answer','model'].includes(kind);
  $('region-stop').hidden=!continuous;
  $('pdf-preview').style.cursor=writable&&preview?(editing?'move':'crosshair'):'default';
  const mode=continuous?'連続登録':editing?'移動・サイズ変更':'個別登録';
  const label=(q&&!GLOBAL_REGIONS.includes(kind)?q.label+' の ':'')+fieldLabel(kind,q);
  let tip='PDF上でドラッグし、選択範囲を登録';
  if(!t)tip='問題を選択してください';
  else if(!onPage)tip=(t.scope==='model'?'模範解答':'答案')+'PDFを表示してください';
  else if(continuous)tip='ドラッグで登録';
  else if(editing)tip='枠内で移動、右下の角でサイズ変更';
  $('region-mode').textContent=mode+' ｜ '+label+' ｜ '+tip;
}
function stopRangeMode(){
  continuous=null;editing=false;drag=null;selection=null;drawRegions();updateTemplateControls();
}
function loadQuestionFields(){
  const q=currentQuestion();
  $('question-label').value=q?.label??'';$('question-max').value=String(q?.max??2);
  $('question-criterion').value=q?.criterion??TEMPLATE_CRITERIA[0];$('question-rubric').value=q?.rubric??'';
}
function refreshTemplate(id=$('question-select').value){
  const select=$('question-select');select.replaceChildren();
  const first=el('option','新しい問題');first.value='';select.append(first);
  for(const q of template.questions){const o=el('option',q.label+'（'+q.max+'点）');o.value=q.id;select.append(o);}
  select.value=template.questions.some(q=>q.id===id)?id:'';
  loadQuestionFields();
  const all=templateRegions(template),n=all.filter(x=>x.region).length;
  $('template-summary').textContent=template.questions.length+' 問 / '+template.questions.reduce((a,q)=>a+q.max,0)+' 点 / 範囲 '+n+' / '+all.length;
  $('template-list').replaceChildren();
  for(const x of all){const row=el('li');const [id,k]=x.key.split(':');const q=template.questions.find(q=>q.id===id);
    row.textContent=(q?q.label+' '+fieldLabel(k,q):regionNames[id])+'：'+(x.region?'ページ '+x.region.page:'未設定');$('template-list').append(row);}
  drawRegions();updateTemplateControls();
}
function mutateTemplate(change,id,rangeChange=null){
  if(state.busy||scorebook.locked()||!$('synthetic').checked)return false;
  try{
    const before=template,candidate=structuredClone(before);
    change(candidate);validateTemplate(candidate);
    rangeUndo=rangeChange?{before,after:candidate,...rangeChange}:null;
    if(!rangeChange)stopRangeMode();
    template=candidate;state.students.forEach(s=>s.reviewed=false);markBackupDirty();
    selection=null;invalidateTemplate();refreshTemplate(id);templateMessage('テンプレートを更新しました');
    return true;
  }catch(e){templateMessage(e.message,true);return false;}
}
function isSharedRange(key){
  return $('same-layout').checked&&(key==='answer'||key==='model');
}
function rangeIsSet(q,key){
  return !!q.regions[key]||(isSharedRange(key)&&!!(q.regions.answer||q.regions.model));
}
function registerRange({generate=false}={}){
  const target=regionTarget();
  if(!target||!selection||!preview||target.scope!==preview.scope)return;
  const {id,key}=target,wasContinuous=continuous;
  let warning='',fallback='mark';
  const applied=mutateTemplate(t=>{
    const q=t.questions.find(x=>x.id===id),owner=id?q.regions:t.regions;
    const s=preview.student;
    owner[key]=s?offsetRegion(selection,{dx:-(s.dx||0),dy:-(s.dy||0)}):structuredClone(selection);
    const shared=isSharedRange(key);
    if(shared){
      owner.answer=structuredClone(owner[key]);
      owner.model=structuredClone(owner[key]);
    }
    if((key==='answer'||shared)&&generate&&$('auto-writing-regions').checked){
      try{Object.assign(owner,suggestWritingRegions(t,q,preview.viewport,s,state.students));}
      catch(e){
        fallback=owner.mark?'score':'mark';
        if(!hasSeparateScore(owner))owner.score=null;
        warning='○△×欄・得点欄の自動配置ができません。'+e.message+'。未設定の欄を個別に登録してください。';
      }
    }
  },id,{id,key});
  if(!applied)return;
  if(warning){
    $('region-kind').value=fallback;stopRangeMode();templateMessage(warning,true);
  }else if(wasContinuous){
    const next=template.questions.slice(template.questions.findIndex(q=>q.id===id)+1).find(q=>!rangeIsSet(q,key));
    if(next)refreshTemplate(next.id);
    else{stopRangeMode();templateMessage('登録しました。連続登録を終了しました');}
  }
}
function fields(){return {label:$('question-label').value.trim(),max:Number($('question-max').value),criterion:$('question-criterion').value,rubric:$('question-rubric').value};}
function initTemplateUI(){
  $('same-layout').onchange=()=>{
    if($('same-layout').checked){
      if(scorebook.locked()||!state.model||!state.students.length||state.students.some(s=>s.end-s.start+1!==state.model.doc.numPages)){
        $('same-layout').checked=false;templateMessage('全答案と模範解答のページ数が一致する場合のみ利用できます',true);updateTemplateControls();return;
      }
      $('preview-doc').value='m';$('preview-page').value='1';schedulePreview();
    }
    stopRangeMode();invalidateTemplate();
  };
  for(const k of TEMPLATE_CRITERIA){const o=el('option',k);o.value=k;$('question-criterion').append(o);}
  $('question-select').onchange=()=>{loadQuestionFields();stopRangeMode();};
  $('question-add').onclick=()=>{const id=nextQuestionId(template);mutateTemplate(t=>t.questions.push({id,...fields(),regions:{answer:null,mark:null,model:null}}),id);};
  $('question-update').onclick=()=>{const id=currentQuestion()?.id;if(id)mutateTemplate(t=>Object.assign(t.questions.find(q=>q.id===id),fields()),id);};
  $('question-delete').onclick=()=>{const id=currentQuestion()?.id;if(id&&confirm('この問題と登録範囲を削除しますか？'))mutateTemplate(t=>{t.questions=t.questions.filter(q=>q.id!==id);},'');};
  for(const [id,delta] of [['question-up',-1],['question-down',1]])$(id).onclick=()=>{const q=currentQuestion();if(q)mutateTemplate(t=>{const i=t.questions.findIndex(x=>x.id===q.id),j=i+delta;if(j>=0&&j<t.questions.length)[t.questions[i],t.questions[j]]=[t.questions[j],t.questions[i]];},q.id);};
  $('region-kind').onchange=stopRangeMode;
  $('pdf-grid').onchange=drawGrid;
  $('grid-spacing').oninput=()=>{
    const field=$('grid-spacing');
    if(field.validity.valid&&field.value){gridSpacing=field.valueAsNumber;drawGrid();}
  };
  $('grid-spacing').onchange=()=>{$('grid-spacing').value=String(gridSpacing);};
  new ResizeObserver(drawGrid).observe($('pdf-preview'));
  $('region-start').onclick=()=>{
    if($('region-start').disabled)return;
    stopRangeMode();continuous=$('region-kind').value;updateTemplateControls();
  };
  $('region-stop').onclick=stopRangeMode;
  $('region-edit').onclick=()=>{
    const enable=!editing;
    stopRangeMode();editing=enable;drawRegions();updateTemplateControls();
  };
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!$('panel-setup').hidden&&!$('error-dialog').open&&(continuous||editing||selection||drag)){
      e.preventDefault();stopRangeMode();
    }
  });
  const c=$('pdf-preview');
  const loc=e=>{
    const b=c.getBoundingClientRect();
    return [Math.max(0,Math.min(c.width,(e.clientX-b.left)*c.width/b.width)),Math.max(0,Math.min(c.height,(e.clientY-b.top)*c.height/b.height))];
  };
  const snap=point=>$('grid-snap').checked?snapGridPoint(point,gridMetrics(preview.viewport,preview.geometry,gridSpacing)):point;
  const choose=end=>{
    let a,b;
    if(drag.box){
      const {x,y,w,h}=drag.box;
      const dx=end[0]-drag.start[0],dy=end[1]-drag.start[1];
      if(drag.resize){
        a=[x,y];b=snap([x+w+dx,y+h+dy]);
        if(b[0]<=x||b[1]<=y)return null;
      }else{
        const [left,top]=snap([x+dx,y+dy]);
        a=[Math.max(0,Math.min(c.width-w,left)),Math.max(0,Math.min(c.height-h,top))];
        b=[a[0]+w,a[1]+h];
      }
    }else{a=snap(drag.start);b=snap(end);}
    try{return makeRegion(preview.viewport,preview.geometry,preview.page,a,b);}catch{return null;}
  };
  c.onpointerdown=e=>{
    const t=regionTarget();
    if(!preview||state.busy||scorebook.locked()||!$('synthetic').checked||!e.isPrimary||e.button!==0)return;
    const start=loc(e);
    let box,resize=false;
    if(editing){
      const r=t&&displayRegion(t.owner[t.key]);
      if(!r)return;
      box=displayRect(preview.viewport,r);
      const {x,y,w,h}=box;
      if(start[0]<x||start[0]>x+w||start[1]<y||start[1]>y+h)return;
      const size=c.getBoundingClientRect();
      resize=x+w-start[0]<=Math.min(w/3,12*c.width/size.width)&&y+h-start[1]<=Math.min(h/3,12*c.height/size.height);
    }
    e.preventDefault();drag={id:e.pointerId,start,box,resize};selection=null;
    c.setPointerCapture(e.pointerId);drawRegions();updateTemplateControls();
  };
  c.onpointermove=e=>{if(drag?.id!==e.pointerId||!preview)return;selection=choose(loc(e));drawRegions();};
  c.onpointerup=e=>{
    if(drag?.id!==e.pointerId||!preview)return;
    const end=loc(e),moved=end.some((x,i)=>Math.abs(x-drag.start[i])>1);
    selection=moved?choose(end):null;drag=null;drawRegions();updateTemplateControls();
    if(selection&&(continuous||editing))registerRange({generate:!editing});
    else templateMessage(selection?'範囲を選択しました。対象を確認し登録してください':'範囲が小さすぎます',!selection);
  };
  c.onpointercancel=c.onlostpointercapture=e=>{
    if(drag?.id!==e.pointerId)return;
    drag=null;selection=null;drawRegions();updateTemplateControls();
  };
  $('region-save').onclick=()=>registerRange({generate:true});
  $('region-clear').onclick=()=>{
    const target=regionTarget();if(!target?.owner[target.key])return;
    const {key,id}=target;
    stopRangeMode();
    mutateTemplate(t=>{
      const owner=id?t.questions.find(x=>x.id===id).regions:t.regions;
      owner[key]=null;
      if(isSharedRange(key)){owner.answer=null;owner.model=null;}
    },id,{id,key});
  };
  $('region-undo').onclick=()=>{
    if($('region-undo').disabled)return;
    const {before,id,key}=rangeUndo;
    stopRangeMode();rangeUndo=null;template=before;
    state.students.forEach(s=>s.reviewed=false);markBackupDirty();invalidateTemplate();
    $('region-kind').value=key;refreshTemplate(id);templateMessage('直前の範囲変更を取り消しました');
  };
  $('template-save').onclick=()=>{
    try{validateTemplate(template);const blob=new Blob([JSON.stringify(template,null,2)+'\n'],{type:'application/json'}),url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=userDownloadName('grading-template.json');a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);templateMessage('テンプレートJSONを書き出しました（答案・採点結果は含みません）');}catch(e){templateMessage(e.message,true);}
  };
  $('template-load').onchange=async()=>{
    const f=$('template-load').files[0];$('template-load').value='';if(!f||state.busy||scorebook.locked()||!$('synthetic').checked)return;
    state.busy=true;updateControls();
    try{if(f.size>4*1024*1024)throw Error('JSONが4 MiBを超えています');const candidate=validateTemplate(JSON.parse(await f.text()));stopRangeMode();rangeUndo=null;template=candidate;$('same-layout').checked=false;state.students.forEach(s=>s.reviewed=false);markBackupDirty();invalidateTemplate();refreshTemplate('');templateMessage('テンプレートJSONを読み込みました');}
    catch(e){templateMessage('読み込み失敗：'+e.message,true);}
    finally{endOperation();state.busy=false;updateControls();}
  };
  $('template-check').onclick=async()=>{
    if(state.busy)return;beginOperation();state.busy=true;updateControls();invalidateTemplate();
    try{
      if(!state.students.length||!state.model)throw Error('答案と模範解答PDFが必要です');
      validateTemplate(template);checkMarkLayout(template);
      const all=templateRegions(template);if(!template.questions.length||all.some(x=>!x.region))throw Error('未設定の範囲があります');
      if($('same-layout').checked){
        if(state.students.some(s=>s.end-s.start+1!==state.model.doc.numPages))throw Error('答案と模範解答のページ数が一致しません');
        for(const q of template.questions){const a=q.regions.answer,m=q.regions.model;if(a.page!==m.page||!sameGeometry(a,m)||a.rect.some((n,i)=>n!==m.rect[i]))throw Error('共通範囲が一致しません：'+q.label);}
      }
      const cache=new Map();
      async function check(record,page,r,key){checkOperation();
        if(page<1||page>record.doc.numPages)throw Error('対象ページが存在しません：'+key);
        const id=state.answers.indexOf(record)+':'+page;
        if(!cache.has(id)){const p=await record.doc.getPage(page);cache.set(id,geometryOf(p));p.cleanup();}
        if(!sameGeometry(r,cache.get(id)))throw Error('ページ形状不一致：'+key);
      }
      for(const x of all){
        if(x.scope==='model')await check(state.model,x.region.page,x.region,x.key);
        else for(const [i,s] of state.students.entries()){
          const page=s.start+x.region.page-1;if(page>s.end)throw Error('答案 '+(i+1)+' の対象ページがありません：'+x.key);
          await check(state.answers[s.doc],page,offsetRegion(x.region,s),'答案 '+(i+1)+' '+x.key);
        }
      }
      checkOperation();verified=true;$('template-verification').textContent='形状照合済み：'+state.students.length+' 人・模範解答（位置ずれや内容は未確認）';templateMessage('ページ形状照合に成功しました');
    }catch(e){invalidateTemplate('形状照合失敗：'+e.message);templateMessage(e.message,true);}
    finally{endOperation();state.busy=false;updateControls();}
  };
  refreshTemplate('');
}
