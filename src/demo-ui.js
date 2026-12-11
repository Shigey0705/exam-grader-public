// Built-in synthetic training data only. Never reads external files or uses a real roster.
function demoAllowed(){return state.ready&&!state.busy&&$('synthetic').checked&&!state.answers.length&&!state.model&&!scorebook.locked();}
function updateDemoControls(){for(const id of ['demo-start','demo-files'])$(id).disabled=!demoAllowed();}
async function demoData(){
  await loadExportLibs();const L=exportLib,W=595,H=842;
  const reg=rect=>({page:1,rect,view:[0,0,W,H],rotation:0,userUnit:1});
  const t={schemaVersion:1,regions:{studentId:reg([35,765,165,820]),name:reg([175,765,385,820]),total:reg([430,765,560,820])},questions:[
    {id:'q-1',label:'問1',max:5,criterion:'知識・技能',rubric:'正しい立式と答えで5点。部分点は2点。',regions:{answer:reg([35,530,390,710]),mark:reg([430,570,560,660]),model:reg([35,530,390,710])}},
    {id:'q-2',label:'問2',max:5,criterion:'思考・判断・表現',rubric:'正しい説明と答えで5点。部分点は2点。',regions:{answer:reg([35,260,390,450]),mark:reg([430,300,560,390]),model:reg([35,260,390,450])}}
  ]};validateTemplate(t);checkMarkLayout(t);
  async function make(rows,model=false){
    const doc=await L.PDFDocument.create();const font=await doc.embedFont(L.StandardFonts.Helvetica);
    for(const [id,name,a,b] of rows){
      const p=doc.addPage([W,H]);
      const text=(s,x,y,size=16)=>p.drawText(s,{x,y,size,font,color:L.rgb(0,0,0)});
      text('SYNTHETIC TEST ONLY - NO REAL STUDENT DATA',35,830,11);
      text(model?'MODEL':id,50,790);text(name,190,790);
      text('Q1: F = ma; m = 2 kg, a = 3 m/s2',45,730,13);
      text(a,50,620,22);
      text('Q2: v = at; a = 2 m/s2, t = 4 s',45,470,13);
      text(b,50,350,22);
      for(const [x,y,X,Y] of [t.regions.total.rect,...t.questions.flatMap(q=>[q.regions.answer.rect,q.regions.mark.rect])]){
        // Border is outside the exact grading rectangle; no original ink inside mark.
        p.drawRectangle({x:x-3,y:y-3,width:X-x+6,height:Y-y+6,borderWidth:0.6,borderColor:L.rgb(.55,.55,.55)});
      }
      text('TOTAL',430,750,12);text('MARK',430,675,12);text('MARK',430,405,12);
    }
    return doc.save({updateFieldAppearances:false});
  }
  const rows=[['0001','SYNTHETIC A','F = 6 N','v = 8 m/s'],['0002','SYNTHETIC B','F = 5 N','v = 8 m/s'],['0003','SYNTHETIC C','F = 6 N','v = 2 m/s']];
  return {t,rows,answers:await make(rows),model:await make([['0000','ANSWER KEY','F = 6 N','v = 8 m/s']],true)};
}
async function runDemo(kind){
  if(!demoAllowed())return;
  beginOperation();state.busy=true;updateControls();status('demo-status','架空データを生成中');
  try{
    const d=await demoData();checkOperation();
    if(kind==='files'){
      const zip=new zipLib();zip.file('synthetic-answers.pdf',d.answers);zip.file('synthetic-model.pdf',d.model);zip.file('grading-template.json',JSON.stringify(d.t,null,2)+'\n');
      const b=await zip.generateAsync({type:'uint8array',compression:'STORE'});checkOperation();downloadExport(b,'synthetic-inputs.zip','application/zip');
      status('demo-status','架空答案3人分・模範解答・テンプレートを生成しました。通常の取り込み練習に使用できます。');return;
    }
    // Use the same checkpoint ZIP validation and restore path as user backups.
    const desc=(name,b,pages)=>({name,size:b.length,pages,sha256:null});
    const a=desc('synthetic-answers.pdf',d.answers,3),m=desc('synthetic-model.pdf',d.model,1);
    a.sha256=await digestBytes(d.answers);m.sha256=await digestBytes(d.model);
    const data={schemaVersion:2,appVersion:'step10-v2',savedAt:new Date().toISOString(),exam:{name:'架空検証用考査',subject:'物理'},template:d.t,answers:[a],model:m,
      students:d.rows.map(([id,name],i)=>({doc:0,start:i+1,end:i+1,id,name,dx:0,dy:0,reviewed:false})),scores:d.rows.map(()=>({})),history:[],position:{questionId:'q-1',studentIndex:0,hideName:false}};
    validateBackup(data);const zip=new zipLib();zip.file('grading.json',JSON.stringify(data)+'\n');zip.file('answer-001.pdf',d.answers);zip.file('model.pdf',d.model);
    const bytes=await zip.generateAsync({type:'uint8array',compression:'STORE'});checkOperation();
    endOperation();state.busy=false;updateControls();
    await restoreBackup('zip',new File([bytes],'synthetic-demo.zip',{type:'application/zip'}));
    if(state.students.length===3&&verified){markBackupDirty();status('demo-status','架空データを準備しました。本人照合後、採点を試してください。');}
    else status('demo-status','架空データの準備に失敗しました。復元メッセージを確認してください。',true);
  }catch(e){status('demo-status','生成失敗：'+String(e.message||e),true);}
  finally{endOperation();state.busy=false;updateControls();}
}
function initDemoUI(){$('demo-start').onclick=()=>void runDemo('start');$('demo-files').onclick=()=>void runDemo('files');}
