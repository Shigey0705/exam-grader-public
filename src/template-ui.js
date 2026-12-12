// Template editor. A template is a reusable draft until all imported page geometries match.
let template=newTemplate(),preview=null,selection=null,drag=null,verified=false;
const regionNames={studentId:'学籍番号欄',name:'氏名欄',total:'合計点欄',answer:'解答欄',mark:'○△×・得点欄',model:'模範解答欄'};
function templateMessage(message,error=false){status('template-status',message,error);}
function invalidateTemplate(message='未照合：全答案とのページ形状照合が必要です'){
  verified=false;$('template-verification').textContent=message;
}
function clearTemplatePreview(){
  preview=null;selection=null;drag=null;$('range-overlay').replaceChildren();updateTemplateControls();
}
function geometryOf(p){return {view:[...p.view],rotation:p.rotate,userUnit:p.userUnit};}
function setTemplatePreview(key,n,record,view){
  clearTemplatePreview();
  const group=key==='m'?null:state.students.find(s=>s.doc===Number(key.slice(1))&&n>=s.start&&n<=s.end);
  if(key!=='m'&&!group)return;
  preview={key,page:key==='m'?n:n-group.start+1,scope:key==='m'?'model':'answer',student:group,...view};
  drawRegions();updateTemplateControls();
}
function currentQuestion(){return template.questions.find(q=>q.id===$('question-select').value);}
function regionTarget(){
  const key=$('region-kind').value;
  const shared=$('same-layout').checked;
  if(GLOBAL_REGIONS.includes(key))return {owner:template.regions,key,scope:shared?'model':'answer'};
  const q=currentQuestion();return q?{owner:q.regions,key,scope:shared||key==='model'?'model':'answer'}:null;
}
function drawRegions(){
  const overlay=$('range-overlay');overlay.replaceChildren();if(!preview)return;
  const c=$('pdf-preview'),v=preview.viewport;
  const add=(r,label,draft=false)=>{
    if(!r||r.page!==preview.page||!sameGeometry(r,preview.geometry))return;
    const a=v.convertToViewportPoint(r.rect[0],r.rect[1]),b=v.convertToViewportPoint(r.rect[2],r.rect[3]);
    const node=el('div');node.className='range-box'+(draft?' draft':'');node.title=label;
    node.style.left=Math.min(a[0],b[0])/c.width*100+'%';node.style.top=Math.min(a[1],b[1])/c.height*100+'%';
    node.style.width=Math.abs(a[0]-b[0])/c.width*100+'%';node.style.height=Math.abs(a[1]-b[1])/c.height*100+'%';
    node.append(el('span',label));overlay.append(node);
  };
  for(const x of templateRegions(template))if(x.scope===preview.scope||($('same-layout').checked&&preview.scope==='model'&&x.scope==='answer')){
    if($('same-layout').checked&&preview.scope==='model'&&x.scope==='model'&&x.key.endsWith(':model')){
      const q=template.questions.find(q=>x.key===q.id+':model'),a=q?.regions.answer,m=x.region;
      if(a&&m&&a.page===m.page&&sameGeometry(a,m)&&a.rect.every((n,i)=>n===m.rect[i]))continue;
    }
    const [id,k]=x.key.split(':');const q=template.questions.find(q=>q.id===id);
    try{add(x.region&&preview.student?offsetRegion(x.region,preview.student):x.region,q?q.label+' '+regionNames[k]:regionNames[id]);}catch{ /* invalid corrected region is reported by geometry check */ }
  }
  add(selection,'選択中',true);
}
function updateTemplateControls(){
  const allowed=state.ready&&!state.busy&&$('synthetic').checked;
  for(const id of ['question-select','question-label','question-max','question-criterion','question-rubric','question-add','region-kind','template-load','template-save','template-check'])$(id).disabled=!allowed;
  for(const id of ['question-update','question-delete','question-up','question-down'])$(id).disabled=!allowed||!currentQuestion();
  $('same-layout').disabled=!allowed||scorebook.locked()||!state.model||!state.students.length;
  const t=regionTarget();
  $('region-save').disabled=!allowed||!selection||!t||!preview||t.scope!==preview.scope;
  $('region-clear').disabled=!allowed||!t||!t.owner[t.key];
  if(scorebook.locked())for(const id of ['question-label','question-max','question-criterion','question-rubric','question-add','question-update','question-delete','question-up','question-down','region-kind','region-save','region-clear','template-load'])$(id).disabled=true;
  $('pdf-preview').style.cursor=allowed&&preview&&!scorebook.locked()?'crosshair':'default';
}
function loadQuestionFields(){
  const q=currentQuestion();
  $('question-label').value=q?.label??'';$('question-max').value=String(q?.max??5);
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
    row.textContent=(q?q.label+' '+regionNames[k]:regionNames[id])+'：'+(x.region?'ページ '+x.region.page:'未設定');$('template-list').append(row);}
  drawRegions();updateTemplateControls();
}
function mutateTemplate(change,id){
  if(scorebook.locked()){templateMessage('得点を消去するまで設定を変更できません',true);return;}
  try{const candidate=structuredClone(template);change(candidate);validateTemplate(candidate);template=candidate;state.students.forEach(s=>s.reviewed=false);markBackupDirty();selection=null;invalidateTemplate();refreshTemplate(id);templateMessage('テンプレートを更新しました');}
  catch(e){templateMessage(e.message,true);}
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
    selection=null;invalidateTemplate();drawRegions();updateTemplateControls();
  };
  for(const k of TEMPLATE_CRITERIA){const o=el('option',k);o.value=k;$('question-criterion').append(o);}
  $('question-select').onchange=()=>{loadQuestionFields();selection=null;drawRegions();updateTemplateControls();};
  $('question-add').onclick=()=>{const id=nextQuestionId(template);mutateTemplate(t=>t.questions.push({id,...fields(),regions:{answer:null,mark:null,model:null}}),id);};
  $('question-update').onclick=()=>{const id=currentQuestion()?.id;if(id)mutateTemplate(t=>Object.assign(t.questions.find(q=>q.id===id),fields()),id);};
  $('question-delete').onclick=()=>{const id=currentQuestion()?.id;if(id&&confirm('この問題と登録範囲を削除しますか？'))mutateTemplate(t=>{t.questions=t.questions.filter(q=>q.id!==id);},'');};
  for(const [id,delta] of [['question-up',-1],['question-down',1]])$(id).onclick=()=>{const q=currentQuestion();if(q)mutateTemplate(t=>{const i=t.questions.findIndex(x=>x.id===q.id),j=i+delta;if(j>=0&&j<t.questions.length)[t.questions[i],t.questions[j]]=[t.questions[j],t.questions[i]];},q.id);};
  $('region-kind').onchange=()=>{selection=null;drawRegions();updateTemplateControls();};
  const c=$('pdf-preview');
  const loc=e=>{const b=c.getBoundingClientRect();return [Math.max(0,Math.min(c.width,(e.clientX-b.left)*c.width/b.width)),Math.max(0,Math.min(c.height,(e.clientY-b.top)*c.height/b.height))];};
  const choose=(a,b)=>{try{return makeRegion(preview.viewport,preview.geometry,preview.page,a,b);}catch{return null;}};
  c.onpointerdown=e=>{if(!preview||state.busy||scorebook.locked()||!$('synthetic').checked||!e.isPrimary||e.button!==0)return;e.preventDefault();drag={id:e.pointerId,start:loc(e)};selection=null;c.setPointerCapture(e.pointerId);drawRegions();updateTemplateControls();};
  c.onpointermove=e=>{if(drag?.id!==e.pointerId||!preview)return;selection=choose(drag.start,loc(e));drawRegions();};
  c.onpointerup=e=>{if(drag?.id!==e.pointerId||!preview)return;selection=choose(drag.start,loc(e));drag=null;drawRegions();updateTemplateControls();templateMessage(selection?'範囲を選択しました。対象を確認し登録してください':'範囲が小さすぎます',!selection);};
  c.onpointercancel=()=>{drag=null;selection=null;drawRegions();updateTemplateControls();};
  c.onlostpointercapture=()=>{if(drag){drag=null;selection=null;drawRegions();updateTemplateControls();}};
  $('region-save').onclick=()=>{
    const target=regionTarget();if(!target||!selection||!preview||target.scope!==preview.scope)return;
    const q=currentQuestion(),key=target.key;let r;try{r=preview.student?offsetRegion(selection,{dx:-(preview.student.dx||0),dy:-(preview.student.dy||0)}):structuredClone(selection);}catch(e){templateMessage(e.message,true);return;}
    mutateTemplate(t=>{const owner=GLOBAL_REGIONS.includes(key)?t.regions:t.questions.find(x=>x.id===q.id).regions;owner[key]=r;if($('same-layout').checked&&q&&(key==='answer'||key==='model')){owner.answer=structuredClone(r);owner.model=structuredClone(r);}},q?.id);
  };
  $('region-clear').onclick=()=>{const target=regionTarget();if(!target)return;const key=target.key,q=currentQuestion();mutateTemplate(t=>{const owner=GLOBAL_REGIONS.includes(key)?t.regions:t.questions.find(x=>x.id===q.id).regions;owner[key]=null;if($('same-layout').checked&&q&&(key==='answer'||key==='model')){owner.answer=null;owner.model=null;}},q?.id);};
  $('template-save').onclick=()=>{
    try{validateTemplate(template);const blob=new Blob([JSON.stringify(template,null,2)+'\n'],{type:'application/json'}),url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=userDownloadName('grading-template.json');a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);templateMessage('テンプレートJSONを書き出しました（答案・採点結果は含みません）');}catch(e){templateMessage(e.message,true);}
  };
  $('template-load').onchange=async()=>{
    const f=$('template-load').files[0];$('template-load').value='';if(!f||state.busy||scorebook.locked()||!$('synthetic').checked)return;
    state.busy=true;updateControls();
    try{if(f.size>4*1024*1024)throw Error('JSONが4 MiBを超えています');const candidate=validateTemplate(JSON.parse(await f.text()));template=candidate;$('same-layout').checked=false;state.students.forEach(s=>s.reviewed=false);markBackupDirty();selection=null;invalidateTemplate();refreshTemplate('');templateMessage('テンプレートJSONを読み込みました');}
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
