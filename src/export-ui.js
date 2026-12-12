const outputLimit=150*1024*1024;
function updateExportControls(){
  const enabled=state.ready&&!state.busy&&verified&&scoreIdsReady()&&template.questions.length>0&&$('synthetic').checked;
  const complete=enabled?scorebook.progress(template.questions,state.students.length,gradeQuestionId).complete:0;
  $('export-student').disabled=!complete;
  $('export-pdf').disabled=!complete||$('export-student').value==='';
  $('export-zip').disabled=!complete||complete!==state.students.length||!state.students.every(s=>s.reviewed);
  $('export-csv').disabled=!enabled||!state.students.every(s=>s.reviewed);
  updateGradeDesk();
}
function refreshExportStudents(){
  const select=$('export-student'),previous=select.value;select.replaceChildren();
  const first=el('option','出力する生徒を選択');first.value='';select.append(first);
  for(const [i,s] of state.students.entries()){
    if(!s.reviewed||!summarize(template.questions,scorebook.scores(i)).complete)continue;
    const o=el('option',s.id+'（仮番号 '+(i+1)+'）');o.value=String(i);select.append(o);
  }
  if(Array.from(select.options).some(o=>o.value===previous))select.value=previous;
  updateExportControls();
}
const downloadNameCounts=new Map();
function userDownloadName(canonical){
  const subject=$('subject').value,exam=$('exam-name').value,now=new Date();
  const base=formatDownloadName(subject,exam,canonical,now);if(base===canonical)return canonical;
  const count=(downloadNameCounts.get(base)||0)+1;downloadNameCounts.set(base,count);return formatDownloadName(subject,exam,canonical,now,count);
}
function downloadExport(bytes,name,type){
  const blob=new Blob([bytes],{type}),url=URL.createObjectURL(blob),a=el('a');
  a.href=url;a.download=userDownloadName(name);a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function exportStudentReady(i){
  const s=state.students[i];
  return !state.busy&&verified&&scoreIdsReady()&&$('synthetic').checked&&!!s?.reviewed&&summarize(template.questions,scorebook.scores(i)).complete;
}
async function runExport(kind,student=null){
  if(state.busy||!verified||!scoreIdsReady()||!$('synthetic').checked||!template.questions.length)return;
  const selected=student??$('export-student').value,i=Number(selected);
  if(kind==='pdf'&&(selected===''||!exportStudentReady(i)))return;
  if((kind==='zip'||kind==='csv')&&!state.students.every(s=>s.reviewed))return;
  if(kind==='zip'&&scorebook.progress(template.questions,state.students.length,gradeQuestionId).complete!==state.students.length)return;
  const message=$('panel-grade').hidden?'results-status':'grade-status';
  beginOperation();state.busy=true;updateControls();status(message,'出力を検証中');
  try{
    const csv=buildGradeCSV(template.questions,state.students,scorebook);
    if(kind==='csv'){downloadExport(csv,'grades.csv','text/csv;charset=utf-8');}
    else{
      await loadExportLibs();const cache=new Map();
      if(kind==='pdf'){
        const bytes=await generateStudentPDF(i,cache);
        const doc=state.students[i].doc;await verifySourceUnchanged(state.answers[doc],cache.get(doc));
        checkOperation();downloadExport(bytes,exportFilename(i,state.students[i].id.trim()),'application/pdf');
      }else{
        const zip=new zipLib(),expected=new Map();let size=0;
        for(let n=0;n<state.students.length;n++){
          checkOperation();status(message,'PDF検証 '+(n+1)+' / '+state.students.length);
          const bytes=await generateStudentPDF(n,cache),name=exportFilename(n,state.students[n].id.trim());
          size+=bytes.length;if(size>outputLimit)throw Error('一括出力容量の上限を超えています');
          zip.file(name,bytes);expected.set(name,await digestBytes(bytes));
          // The source is needed only until its final student.
          if(!state.students.slice(n+1).some(s=>s.doc===state.students[n].doc)){const doc=state.students[n].doc;await verifySourceUnchanged(state.answers[doc],cache.get(doc));cache.delete(doc);}
        }
        const csvBytes=new TextEncoder().encode(csv);zip.file('grades.csv',csvBytes);expected.set('grades.csv',await digestBytes(csvBytes));
        const bytes=await zip.generateAsync({type:'uint8array',compression:'STORE'});
        if(bytes.length>outputLimit)throw Error('ZIP容量上限');
        const checked=await zipLib.loadAsync(bytes,{checkCRC32:true});
        if(Object.keys(checked.files).length!==expected.size)throw Error('ZIP内容数不一致');
        for(const [name,hash] of expected){const entry=checked.file(name);if(!entry||await digestBytes(await entry.async('uint8array'))!==hash)throw Error('ZIP内容照合失敗');}
        checkOperation();downloadExport(bytes,'graded-answers.zip','application/zip');
      }
    }
    status(message,'出力ファイルを生成・検証しました（採点途中データの保存ではありません）');
  }catch(e){status(message,'出力失敗：'+String(e.message||e),true);}
  finally{endOperation();state.busy=false;updateControls();}
}
function initExportUI(){
  $('export-student').onchange=updateExportControls;
  for(const kind of ['pdf','zip','csv'])$('export-'+kind).onclick=()=>void runExport(kind);
}
