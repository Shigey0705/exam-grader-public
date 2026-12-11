import {grade,summarize} from './grading.mjs';
import {validateTemplate,templateRegions} from './template.mjs';
import {createScorebook,SCORE_HISTORY_LIMIT} from './scorebook.mjs';
export const BACKUP_JSON_LIMIT=16*1024*1024;
export const BACKUP_PDF_LIMIT=100*1024*1024;
export const BACKUP_ZIP_LIMIT=120*1024*1024;
export const backupAnswerPath=i=>'answer-'+String(i+1).padStart(3,'0')+'.pdf';
const backupExact=(x,keys)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const backupInt=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const backupText=(x,n)=>typeof x==='string'&&x.length<=n;
function backupDescriptor(d){
  if(!backupExact(d,['name','size','pages','sha256'])||!backupText(d.name,1024)||!d.name||!backupInt(d.size,1,BACKUP_PDF_LIMIT)||!backupInt(d.pages,1,240)||typeof d.sha256!=='string'||!/^[a-f0-9]{64}$/.test(d.sha256))throw Error('PDF識別情報が不正です');
}
export function validateBackup(data){
  const legacy=data?.schemaVersion===1&&data.appVersion==='step9-v1';
  if(!backupExact(data,['schemaVersion','appVersion','savedAt','exam','template','answers','model','students','scores','history','position',...(Object.hasOwn(data??{},'roster')?['roster']:[])])||(!legacy&&(data.schemaVersion!==2||data.appVersion!=='step10-v2'))||typeof data.savedAt!=='string'||!Number.isFinite(Date.parse(data.savedAt))||new Date(data.savedAt).toISOString()!==data.savedAt)throw Error('採点途中JSONの形式・版が不正です');
  if(!backupExact(data.exam,['name','subject'])||!backupText(data.exam.name,120)||!backupText(data.exam.subject,80))throw Error('考査情報が不正です');
  const t=validateTemplate(data.template);
  if(!t.questions.length||templateRegions(t).some(x=>!x.region))throw Error('採点テンプレートに未設定の範囲があります');
  if(!Array.isArray(data.answers)||!backupInt(data.answers.length,1,120))throw Error('答案PDF数が不正です');
  for(const d of [...data.answers,data.model])backupDescriptor(d);
  if(new Set(data.answers.map(d=>d.sha256)).size!==data.answers.length)throw Error('重複する元答案PDF');
  if([...data.answers,data.model].reduce((n,d)=>n+d.size,0)>BACKUP_PDF_LIMIT||[...data.answers,data.model].reduce((n,d)=>n+d.pages,0)>240)throw Error('PDF容量・ページ数上限');
  if(!Array.isArray(data.students)||!backupInt(data.students.length,1,120))throw Error('生徒数が不正です');
  const ids=new Set();let doc=0,next=1;
  for(const s of data.students){
    if(!backupExact(s,legacy?['doc','start','end','id','name']:['doc','start','end','id','name','dx','dy','reviewed'])||s.doc!==doc||!data.answers[doc]||s.start!==next||!backupInt(s.end,s.start,data.answers[doc].pages)||!backupText(s.id,40)||!s.id.trim()||ids.has(s.id.trim())||!backupText(s.name,80))throw Error('生徒・ページ対応が不正または重複しています');
    if(!legacy&&(!Number.isFinite(s.dx)||!Number.isFinite(s.dy)||Math.abs(s.dx)>50||Math.abs(s.dy)>50||typeof s.reviewed!=='boolean'))throw Error('答案補正・照合状態が不正です');
    ids.add(s.id.trim());next=s.end+1;
    if(next>data.answers[doc].pages){doc++;next=1;}
  }
  if(doc!==data.answers.length||next!==1)throw Error('答案ページの欠落');
  if(Object.hasOwn(data,'roster')){
    if(legacy||!Array.isArray(data.roster)||!backupInt(data.roster.length,1,120))throw Error('復元用の名簿が不正です');
    const people=new Map();
    for(const p of data.roster){
      if(!backupExact(p,['id','name','absent'])||!backupText(p.id,40)||!p.id||p.id!==p.id.trim()||!backupText(p.name,80)||!p.name||p.name!==p.name.trim()||typeof p.absent!=='boolean'||people.has(p.id))throw Error('復元用の名簿が不正です');
      people.set(p.id,p);
    }
    if(data.roster.filter(p=>!p.absent).length!==data.students.length||data.students.some(s=>!people.has(s.id)||people.get(s.id).absent||people.get(s.id).name!==s.name))throw Error('復元用の名簿と答案の対応が不正です');
  }
  const groups=data.students.reduce((m,s)=>(m[s.doc]=(m[s.doc]||0)+1,m),{});
  if(Object.values(groups).some(n=>n>1)){
    const per=data.students[0].end-data.students[0].start+1;
    if(legacy?(per>20||data.students.some(s=>s.end-s.start+1!==per)):data.students.some(s=>s.end-s.start+1>20))throw Error('未対応のページ分割');
  }
  if(!Array.isArray(data.scores)||data.scores.length!==data.students.length||!Array.isArray(data.history)||data.history.length>SCORE_HISTORY_LIMIT)throw Error('得点・履歴の形式または上限');
  const book=createScorebook(),questions=t.questions,qmap=new Map(questions.map(q=>[q.id,q]));
  for(const h of data.history){
    if(!backupExact(h,['student','q','before','after'])||!backupInt(h.student,0,data.students.length-1)||!qmap.has(h.q)||h.before===h.after)throw Error('採点履歴が不正です');
    grade(h.before,qmap.get(h.q).max);grade(h.after,qmap.get(h.q).max);
    if(book.get(h.student,h.q)!==h.before)throw Error('採点履歴の連続性が不正です');
    book.set(h.student,h.q,h.after,questions,data.students.length);
  }
  for(const [i,row] of data.scores.entries()){
    if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).length>questions.length)throw Error('得点形式が不正です');
    summarize(questions,row);
    const expected=book.scores(i);
    if(Object.keys(row).length!==Object.keys(expected).length||Object.keys(row).some(k=>row[k]===null||row[k]!==expected[k]))throw Error('得点と採点履歴が一致しません');
  }
  const p=data.position;
  if(!backupExact(p,['questionId','studentIndex','hideName'])||!qmap.has(p.questionId)||!backupInt(p.studentIndex,0,data.students.length-1)||typeof p.hideName!=='boolean')throw Error('作業位置が不正です');
  return book;
}
export function backupExpectedPaths(data){return ['grading.json','model.pdf',...data.answers.map((_,i)=>backupAnswerPath(i))];}
// Preflight strict STORE-only ZIPs generated by this application; no decompression before bounds checks.
export function inspectBackupZip(bytes){
  if(!(bytes instanceof Uint8Array)||bytes.length<22||bytes.length>BACKUP_ZIP_LIMIT)throw Error('ZIP容量・形式が不正です');
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const u16=o=>d.getUint16(o,true),u32=o=>d.getUint32(o,true),end=bytes.length-22;
  const fail=()=>{throw Error('未対応または不正なバックアップZIP（STORE形式のみ）');};
  if(u32(end)!==0x06054b50||u16(end+4)||u16(end+6)||u16(end+20))fail();
  const count=u16(end+10),size=u32(end+12),start=u32(end+16);
  if(count<3||count>122||u16(end+8)!==count||start+size!==end)fail();
  let pos=start,total=0;const entries=new Map(),spans=[];
  const nameAt=(o,n)=>{if(n<1||n>40||o+n>bytes.length)fail();return String.fromCharCode(...bytes.subarray(o,o+n));};
  for(let i=0;i<count;i++){
    if(pos+46>end||u32(pos)!==0x02014b50)fail();
    const flags=u16(pos+8),method=u16(pos+10),crc=u32(pos+16),packed=u32(pos+20),length=u32(pos+24),n=u16(pos+28),extra=u16(pos+30),comment=u16(pos+32),offset=u32(pos+42);
    if(flags!==0||method!==0||packed!==length||!length||extra||comment||u16(pos+34)||pos+46+n>end)fail();
    const name=nameAt(pos+46,n);
    if(!/^(grading\.json|model\.pdf|answer-[0-9]{3}\.pdf)$/.test(name)||entries.has(name)||length>(name==='grading.json'?BACKUP_JSON_LIMIT:BACKUP_PDF_LIMIT))fail();
    total+=length;if(total>BACKUP_JSON_LIMIT+BACKUP_PDF_LIMIT)fail();
    if(offset+30>start||u32(offset)!==0x04034b50||u16(offset+6)!==flags||u16(offset+8)!==method||u32(offset+14)!==crc||u32(offset+18)!==packed||u32(offset+22)!==length||u16(offset+26)!==n||u16(offset+28)!==0)fail();
    const payload=offset+30+n;
    if(payload+length>start||nameAt(offset+30,n)!==name)fail();
    entries.set(name,{offset:payload,length});spans.push([offset,payload+length]);pos+=46+n;
  }
  spans.sort((a,b)=>a[0]-b[0]);let cursor=0;
  for(const [a,b] of spans){if(a!==cursor)fail();cursor=b;}
  if(cursor!==start||pos!==end||!entries.has('grading.json')||!entries.has('model.pdf'))fail();
  return entries;
}
