import {validateRegion,templateRegions,displayRect,hasSeparateScore,makeRegion,sameGeometry} from './template.mjs';
import {exportRegions,regionOverlap} from './export-data.mjs';
export function offsetRegion(r,student){
  const dx=student?.dx??0,dy=student?.dy??0;
  if(!Number.isFinite(dx)||!Number.isFinite(dy)||Math.abs(dx)>50||Math.abs(dy)>50)throw Error('補正値は±50 PDFポイント以内');
  const rect=r.rect.map((v,i)=>v+(i%2?dy:dx));
  const result={...r,rect};validateRegion(result);return result;
}
export function partitionPages(records,lines){
  if(lines.length!==records.length)throw Error('PDF数と分割行数が一致しません');
  const result=[];
  for(const [doc,record] of records.entries()){
    const ends=lines[doc].split(',').map(v=>v.trim());
    if(!ends.length||ends.some(v=>!/^\d{1,3}$/.test(v)))throw Error('各行は終了ページをカンマ区切りで指定');
    let start=1;
    for(const endText of ends){
      const end=Number(endText);
      if(end<start||end>record.doc.numPages||end-start+1>20)throw Error('分割ページの重複・欠落・上限を確認してください');
      result.push({doc,start,end,id:'',name:'',dx:0,dy:0,reviewed:false});start=end+1;
    }
    if(start!==record.doc.numPages+1)throw Error('最後のページまで指定してください');
  }
  if(result.length>120)throw Error('120人を超えています');
  return result;
}
export function checkMarkLayout(t){
  const marks=exportRegions(t);
  const protectedRegions=[t.regions.studentId,t.regions.name,...t.questions.map(q=>q.regions.answer)].filter(Boolean);
  for(const item of marks){
    if(protectedRegions.some(r=>regionOverlap(r,item.region)))throw Error('記入欄が答案・氏名・学籍番号欄と重複：'+item.label);
    checkWritingSize(item);
  }
}
function checkWritingSize({region,label,kind,max}){
  const [x,y,X,Y]=region.rect,rotated=region.rotation%180!==0;
  const w=(rotated?Y-y:X-x)*region.userUnit,h=(rotated?X-x:Y-y)*region.userUnit;
  if(w<8||h<8)throw Error('採点記入欄が小さすぎます：'+label);
  if(kind==='mark')return;
  const pad=Math.min(2,w*.06,h*.06),innerW=w-2*pad,innerH=h-2*pad;
  const text=kind==='total'?String(max)+'/'+String(max):String(max);
  const symbol=kind==='combined'?Math.min(innerH*.85,innerW*.40):0;
  // Conservative standard-font width budget (digit and slash under .7 em).
  if(Math.min(18,innerH*.65,(innerW-symbol)/(.7*text.length)*.9)<4)throw Error('得点記入欄が小さすぎます：'+label);
}
export function suggestWritingRegions(t,q,viewport,student,students){
  if(q.regions.mark&&!hasSeparateScore(q.regions))return {};
  const a=q.regions.answer;
  const box=displayRect(viewport,offsetRegion(a,student));
  const page=displayRect(viewport,{rect:a.view});
  const scale=viewport.scale;
  const gap=4*scale,height=18*scale,markWidth=18*scale,scoreWidth=Math.max(22,String(q.max).length*6+4)*scale;
  const markLeft=box.x+box.w+gap,scoreLeft=markLeft+markWidth+gap;
  const occupied=templateRegions(t).filter(x=>x.scope==='answer'&&x.region?.page===a.page).map(x=>x.region);
  const added={};
  for(const [kind,left,width] of [['mark',markLeft,markWidth],['score',scoreLeft,scoreWidth]]){
    if(q.regions[kind])continue;
    if(left+width>page.x+page.w||box.y+height>page.y+page.h)throw Error('右側の余白が足りません');
    const visible=makeRegion(viewport,a,a.page,[left,box.y],[left+width,box.y+height]);
    const region=offsetRegion(visible,{dx:-(student?.dx||0),dy:-(student?.dy||0)});
    if(occupied.some(r=>!sameGeometry(r,region)||regionOverlap(r,region)))throw Error('同じページの登録範囲と重複、またはページ形状が異なります');
    for(const s of students)offsetRegion(region,s);
    checkWritingSize({region,label:q.label,kind,max:q.max});
    occupied.push(region);
    added[kind]=region;
  }
  return added;
}
export function gradeFilterMatches(value,max,filter){
  return filter==='all'||(filter==='ungraded'&&value===null)||(filter==='partial'&&value!==null&&value>0&&value<max);
}
