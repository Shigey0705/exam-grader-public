import {grade,summarize} from './grading.mjs';
export function exportFilename(index,id){
  if(!Number.isSafeInteger(index)||index<0||index>=120)throw Error('不正な出力番号');
  const safe=/^[A-Za-z0-9_-]{1,40}$/.test(id)?'-'+id:'';
  return 'student-'+String(index+1).padStart(3,'0')+safe+'.pdf';
}
export function csvCell(value){
  let s=value==null?'':String(value);
  // Spreadsheet formula protection, including leading whitespace / invisible controls.
  if(typeof value==='string'&&(/^[\s\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]*[=+\-@＝＋－＠]/u.test(s)||/^[\t\r\n]/.test(s)))s="'"+s;
  return '"'+s.replaceAll('"','""')+'"';
}
export function buildGradeCSV(questions,students,book){
  const criteria=[...new Set(questions.map(q=>q.criterion))];
  const rows=[['学籍番号','氏名',...criteria.flatMap(c=>[c,c+'満点']),'合計','満点',...questions.map(q=>'問題 '+q.label),'PDFファイル名']];
  students.forEach((s,i)=>{
    const r=summarize(questions,book.scores(i));
    rows.push([s.id.trim(),s.name??'',...criteria.flatMap(c=>{const d=r.byCriterion[c];return [d.graded===d.count?d.earned:null,d.max];}),r.total,r.max,...questions.map(q=>grade(book.get(i,q.id),q.max).score),r.complete?exportFilename(i,s.id.trim()):'']);
  });
  return '\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
export function regionOverlap(a,b){
  return a.page===b.page&&a.rect[0]<b.rect[2]&&b.rect[0]<a.rect[2]&&a.rect[1]<b.rect[3]&&b.rect[1]<a.rect[3];
}
export function exportRegions(template){
  const out=[{region:template.regions.total,label:'合計点'},...template.questions.map(q=>({region:q.regions.mark,label:q.label}))];
  for(const item of out)if(!item.region)throw Error('記入範囲が未設定：'+item.label);
  for(let i=0;i<out.length;i++)for(let j=i+1;j<out.length;j++)if(regionOverlap(out[i].region,out[j].region))throw Error('記入範囲が重複：'+out[i].label+' / '+out[j].label);
  return out;
}
