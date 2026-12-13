// Local roster input. IDs remain strings, including Excel zero-padded IDs.
const rosterLimit=2*1024*1024;
function rosterRows(rows){
  if(rows[0]?.[0]?.trim()==='学籍番号'&&rows[0]?.[1]?.trim()==='氏名')rows=rows.slice(1);
  if(!rows.length||rows.length>120)throw Error('名簿は1〜120人です');
  const seen=new Set();
  return rows.map(([number='',name=''],i)=>{
    const id=number.trim();name=name.trim();
    if(!id||!name||id.length>40||name.length>80||/[\x00-\x1f\x7f]/.test(id+name))throw Error('名簿 '+(i+1)+' 人目の空欄または文字数・形式を確認してください');
    if(seen.has(id))throw Error('学籍番号が重複しています（'+(i+1)+' 人目）');
    seen.add(id);return {id,name,absent:false};
  });
}
function decodeRosterCSV(bytes){
  try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes);}
  catch{return new TextDecoder('shift_jis',{fatal:true}).decode(bytes);}
}
function parseRosterCSV(text){
  const rows=[];let row=[],pos=0;
  const field=/"(?:[^"]|"")*"|[^",\r\n]*/y;
  while(pos<text.length){
    field.lastIndex=pos;
    const value=field.exec(text)[0];pos+=value.length;
    row.push(value.startsWith('"')?value.slice(1,-1).replaceAll('""','"'):value);
    const separator=text[pos++];
    if(separator===','){if(pos===text.length)row.push('');continue;}
    if(separator==='\r'&&text[pos]==='\n')pos++;
    if(separator!==undefined&&separator!=='\r'&&separator!=='\n')throw Error('CSVの引用符または区切りが不正です');
    rows.push(row);row=[];
  }
  if(row.length)rows.push(row);
  return rosterRows(rows);
}
function rosterXML(text){
  if(/<!DOCTYPE|<!ENTITY/i.test(text))throw Error('未対応のExcel XMLです');
  const doc=new DOMParser().parseFromString(text,'application/xml');
  if(doc.getElementsByTagName('parsererror').length)throw Error('Excel XMLが破損しています');
  return doc;
}
const xmlElements=(node,name)=>[...node.getElementsByTagNameNS('*',name)];
async function parseRosterXlsx(bytes){
  const fail=()=>{throw Error('ExcelのZIP形式または容量が未対応です');};
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const short=i=>view.getUint16(i,true),long=i=>view.getUint32(i,true);
  let end=bytes.length-22;
  while(end>=0&&(long(end)!==0x06054b50||end+22+short(end+20)!==bytes.length))end--;
  if(end<0||short(end+4)||short(end+6)||short(end+8)!==short(end+10)||short(end+10)>256)fail();
  const start=long(end+16),entries=new Map();
  if(start+long(end+12)!==end)fail();
  const utf8=new TextDecoder('utf-8',{fatal:true});
  let pos=start;
  for(let i=0;i<short(end+10);i++){
    if(pos+46>end||long(pos)!==0x02014b50)fail();
    const flags=short(pos+8),method=short(pos+10),packed=long(pos+20),size=long(pos+24),n=short(pos+28),offset=long(pos+42);
    const next=pos+46+n+short(pos+30)+short(pos+32);
    if(next>end||offset+30>start||long(offset)!==0x04034b50||flags!==short(offset+6)||method!==short(offset+8)||short(offset+26)!==n)fail();
    const name=utf8.decode(bytes.subarray(pos+46,pos+46+n));
    const data=offset+30+n+short(offset+28);
    if(data+packed>start||entries.has(name)||utf8.decode(bytes.subarray(offset+30,offset+30+n))!==name)fail();
    entries.set(name,{flags,method,packed,size,data});pos=next;
  }
  if(pos!==end)fail();
  async function xml(name,required=true){
    const e=entries.get(name);
    if(!e&&!required)return null;
    if(!e||!e.size||e.size>rosterLimit||e.flags&~0x080e||![0,8].includes(e.method)||(e.method===0&&e.size!==e.packed))fail();
    const blob=new Blob([bytes.subarray(e.data,e.data+e.packed)]);
    const stream=e.method===8?blob.stream().pipeThrough(new DecompressionStream('deflate-raw')):blob.stream();
    const reader=stream.getReader(),chunks=[];let size=0;
    try{
      while(true){
        const {done,value}=await reader.read();if(done)break;
        size+=value.byteLength;if(size>e.size)fail();chunks.push(value);
      }
    }finally{await reader.cancel().catch(()=>{});}
    if(size!==e.size)fail();
    return rosterXML(utf8.decode(await new Blob(chunks).arrayBuffer()));
  }
  const workbook=await xml('xl/workbook.xml'),rels=await xml('xl/_rels/workbook.xml.rels');
  const sheet=xmlElements(workbook,'sheet')[0];
  const id=[...(sheet?.attributes??[])].find(a=>a.localName==='id')?.value;
  const rel=xmlElements(rels,'Relationship').find(r=>r.getAttribute('Id')===id);
  const target=rel?.getAttribute('Target')?.replace(/^\/?xl\//,'');
  if(!rel?.getAttribute('Type')?.endsWith('/worksheet')||rel.getAttribute('TargetMode')==='External'||!/^worksheets\/[A-Za-z0-9_-]+\.xml$/.test(target??''))throw Error('Excelの先頭シートを読み込めません');
  const strings=await xml('xl/sharedStrings.xml',false),style=await xml('xl/styles.xml',false);
  const shared=strings?xmlElements(strings,'si').map(c=>xmlElements(c,'t').map(t=>t.textContent).join('')):[];
  const formats=new Map(style?xmlElements(style,'numFmt').map(f=>[f.getAttribute('numFmtId'),f.getAttribute('formatCode')]):[]);
  const xfs=style?[...(xmlElements(style,'cellXfs')[0]?.children??[])]:[];
  const data=await xml('xl/'+target),rows=[];
  for(const row of xmlElements(data,'row')){
    const values=['',''];let present=false;
    for(const cell of xmlElements(row,'c')){
      const col=cell.getAttribute('r')?.match(/^([AB])\d+$/)?.[1];if(!col)continue;
      if(xmlElements(cell,'f').length)throw Error('名簿には数式でなく値を入力してください');
      const type=cell.getAttribute('t'),value=xmlElements(cell,'v')[0]?.textContent??'';
      let result;
      if(type==='s'){
        if(!/^\d+$/.test(value)||!Object.hasOwn(shared,Number(value)))throw Error('Excelの文字列参照が不正です');
        result=shared[Number(value)];
      }else if(type==='inlineStr')result=xmlElements(cell,'t').map(t=>t.textContent).join('');
      else if(type==='str'||!value)result=value;
      else if(col==='A'&&(!type||type==='n')&&/^\d{1,15}$/.test(value)){
        const format=formats.get(xfs[Number(cell.getAttribute('s'))]?.getAttribute('numFmtId'));
        result=/^0{1,40}$/.test(format??'')?value.padStart(format.length,'0'):value;
      }else throw Error('Excelの学籍番号・氏名は文字列で入力してください');
      values[col==='A'?0:1]=result;present=true;
    }
    if(present)rows.push({index:Number(row.getAttribute('r')),values});
  }
  if(rows.some((r,i)=>!Number.isSafeInteger(r.index)||r.index<1||(i>0&&r.index!==rows[i-1].index+1)))throw Error('Excelの名簿に空行または行番号の異常があります');
  return rosterRows(rows.map(r=>r.values));
}

let roster=null;
function assignRosterStudent(student,person){
  const id=person?.id??'',name=person?.name??'';
  if(student.id!==id||student.name!==name)Object.assign(student,{id,name,reviewed:false});
}
function assignRosterInOrder(){
  const present=roster.filter(p=>!p.absent);
  state.students.forEach((s,i)=>assignRosterStudent(s,present[i]));
}
function rosterAssignmentsReady(){
  if(!scoreIdsReady())return false;
  if(!roster)return true;
  const present=roster.filter(p=>!p.absent);
  const names=new Map(present.map(p=>[p.id,p.name]));
  return present.length===state.students.length&&state.students.every(s=>names.get(s.id)===s.name);
}
function identityReady(){
  return rosterAssignmentsReady()&&state.students.every(s=>s.reviewed);
}
function updateRosterStatus(){
  const count=roster?.filter(p=>!p.absent).length??0;
  const mismatch=!!roster&&count!==state.students.length;
  status('roster-status',roster?'出席 '+count+' 人／答案 '+state.students.length+' 件':'',mismatch);
}
function renderRoster(){
  const list=$('roster-list');list.replaceChildren();
  if(!roster){updateRosterStatus();return;}
  for(const person of roster){
    const label=el('label'),absent=el('input');absent.type='checkbox';absent.checked=person.absent;
    label.className='check';label.append(absent,el('span',person.id+' '+person.name+'（欠席）'));list.append(label);
    absent.onchange=()=>{
      if(state.busy||scorebook.locked()){absent.checked=person.absent;return;}
      person.absent=absent.checked;
      assignRosterInOrder();
      markBackupDirty();renderLists({geometry:false});
    };
  }
  updateRosterStatus();
}
function rosterSelect(student,index){
  const select=el('select');
  select.setAttribute('aria-label','答案 '+(index+1)+' の対応生徒');
  select.append(el('option','未割り当て'));select.firstChild.value='';
  for(const p of roster.filter(p=>!p.absent)){
    const option=el('option',p.id+' '+p.name);option.value=p.id;select.append(option);
  }
  select.value=student.id;
  select.onchange=()=>{
    if(state.busy||scorebook.locked()){select.value=student.id;return;}
    const next=roster.find(p=>p.id===select.value&&!p.absent);
    const other=next&&state.students.find(s=>s!==student&&s.id===next.id);
    // Selecting an assigned person swaps the two answers atomically.
    if(other)assignRosterStudent(other,roster.find(p=>p.id===student.id&&!p.absent));
    assignRosterStudent(student,next);markBackupDirty();renderLists({geometry:false});
    $('student-list').querySelectorAll('select')[index]?.focus();
  };
  return select;
}
function initRosterUI(){
  $('roster-file').onchange=async()=>{
    const input=$('roster-file'),file=input.files[0];input.value='';
    if(!file||state.busy||scorebook.locked()||!$('synthetic').checked)return;
    beginOperation();state.busy=true;updateControls();
    try{
      if(!file.size||file.size>rosterLimit)throw Error('名簿は2 MiB以内です');
      const bytes=new Uint8Array(await file.arrayBuffer());
      const next=/\.xlsx$/i.test(file.name)?await parseRosterXlsx(bytes):/\.csv$/i.test(file.name)?parseRosterCSV(decodeRosterCSV(bytes)):null;
      if(!next)throw Error('CSVまたはExcel（xlsx）を選択してください');
      checkOperation();roster=next;assignRosterInOrder();markBackupDirty();renderLists({geometry:false});
    }catch(e){status('roster-status','名簿読み込み失敗：'+String(e.message||e),true);}
    finally{endOperation();state.busy=false;updateControls();}
  };
}

// Manual numeric input only; preserve the legacy roster/backup format.
function normalizeStudentDigits(value){
  return value.replace(/[０-９]/g,c=>String(c.charCodeAt(0)-0xff10));
}
function planSequentialStudentIds(ids){
  const first=normalizeStudentDigits(ids[0]??'');
  if(!/^[0-9]{1,40}$/.test(first))throw Error('1人目の学籍番号を半角数字で入力してください');
  const start=BigInt(first);
  return ids.map((old,i)=>{
    const next=(start+BigInt(i)).toString().padStart(first.length,'0');
    if(next.length>40)throw Error('学籍番号の桁数上限を超えています');
    if(old&&old!==next)throw Error('既存の学籍番号と連番が一致しません。番号は変更していません');
    return next;
  });
}
