// Reusable geometry-only template; no PDFs, student IDs, scores or file names.
export const TEMPLATE_CRITERIA=['知識・技能','思考・判断・表現','主体的に学習に取り組む態度','その他'];
export const GLOBAL_REGIONS=['studentId','name','total'];
const QUESTION_REGIONS=['answer','mark','model'];
const SPLIT_QUESTION_REGIONS=[...QUESTION_REGIONS,'score'];
export const hasSeparateScore=regions=>Object.hasOwn(regions,'score');
const questionRegionKeys=regions=>regions&&hasSeparateScore(regions)?SPLIT_QUESTION_REGIONS:QUESTION_REGIONS;
export const newTemplate=()=>({schemaVersion:1,regions:{studentId:null,name:null,total:null},questions:[]});
const exact=(x,keys)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const boundedText=(s,max,required=false)=>typeof s==='string'&&s.length<=max&&(!required||s.trim().length>0);
const finiteBox=b=>Array.isArray(b)&&b.length===4&&b.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e7)&&b[2]>b[0]&&b[3]>b[1];
export function validateRegion(r){
  if(r===null)return;
  if(!exact(r,['page','rect','view','rotation','userUnit'])||!integer(r.page,1,240)||!finiteBox(r.rect)||!finiteBox(r.view)||![0,90,180,270].includes(r.rotation)||!Number.isFinite(r.userUnit)||r.userUnit<=0||r.userUnit>75000)throw Error('不正な範囲情報');
  const [x,y,X,Y]=r.rect,[a,b,A,B]=r.view;
  if(x<a||y<b||X>A||Y>B||X-x<1||Y-y<1)throw Error('範囲がページ外、または小さすぎます');
}
export function validateTemplate(t){
  if(!exact(t,['schemaVersion','regions','questions'])||t.schemaVersion!==1||!exact(t.regions,GLOBAL_REGIONS)||!Array.isArray(t.questions)||t.questions.length>200)throw Error('未対応または不正なテンプレート');
  for(const key of GLOBAL_REGIONS)validateRegion(t.regions[key]);
  const ids=new Set(),labels=new Set();
  for(const q of t.questions){
    if(!exact(q,['id','label','max','criterion','rubric','regions'])||typeof q.id!=='string'||!/^q-[1-9][0-9]{0,8}$/.test(q.id)||ids.has(q.id)||!boundedText(q.label,80,true)||q.label!==q.label.trim()||labels.has(q.label)||!integer(q.max,1,1000)||!TEMPLATE_CRITERIA.includes(q.criterion)||!boundedText(q.rubric,2000)||!exact(q.regions,questionRegionKeys(q.regions)))throw Error('問題設定が不正または重複しています');
    ids.add(q.id);labels.add(q.label);
    for(const key of questionRegionKeys(q.regions))validateRegion(q.regions[key]);
  }
  return t;
}
export function templateRegions(t){
  return [...GLOBAL_REGIONS.map(k=>({key:k,scope:'answer',region:t.regions[k]})),...t.questions.flatMap(q=>questionRegionKeys(q.regions).map(k=>({key:q.id+':'+k,scope:k==='model'?'model':'answer',region:q.regions[k]})))];
}
export function sameGeometry(r,g){
  return r.rotation===g.rotation&&Math.abs(r.userUnit-g.userUnit)<1e-6&&r.view.every((v,i)=>Math.abs(v-g.view[i])<0.01);
}
export function nextQuestionId(t){
  const n=Math.max(0,...t.questions.map(q=>Number(q.id.slice(2))))+1;
  if(n>999999999)throw Error('問題IDの上限');
  return 'q-'+n;
}
export function makeRegion(viewport,geometry,page,a,b){
  const p=viewport.convertToPdfPoint(...a),q=viewport.convertToPdfPoint(...b);
  const [x,y,X,Y]=geometry.view;
  const rect=[Math.max(x,Math.min(p[0],q[0])),Math.max(y,Math.min(p[1],q[1])),Math.min(X,Math.max(p[0],q[0])),Math.min(Y,Math.max(p[1],q[1]))];
  const r={page,rect,view:[...geometry.view],rotation:geometry.rotation,userUnit:geometry.userUnit};
  validateRegion(r);return r;
}

export function displayRect(viewport,r){
  const a=viewport.convertToViewportPoint(r.rect[0],r.rect[1]),b=viewport.convertToViewportPoint(r.rect[2],r.rect[3]);
  return {x:Math.min(a[0],b[0]),y:Math.min(a[1],b[1]),w:Math.abs(a[0]-b[0]),h:Math.abs(a[1]-b[1])};
}
// Use the same page-relative lattice for the overlay and pointer coordinates.
export function gridMetrics(viewport,geometry,interval){
  const {x,y,w,h}=displayRect(viewport,{rect:geometry.view});
  const [left,bottom,right,top]=geometry.view;
  const rotated=geometry.rotation%180!==0;
  return {x,y,w,h,dx:w*interval/(rotated?top-bottom:right-left),dy:h*interval/(rotated?right-left:top-bottom)};
}
export function snapGridPoint([x,y],grid){
  const snap=(value,origin,span,step)=>{
    const relative=value-origin;
    const line=Math.max(0,Math.min(span,Math.round(relative/step)*step));
    return origin+(span-relative<Math.abs(line-relative)?span:line);
  };
  return [snap(x,grid.x,grid.w,grid.dx),snap(y,grid.y,grid.h,grid.dy)];
}
