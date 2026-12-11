const status = document.getElementById('status');
const blobModule = data => URL.createObjectURL(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:'text/javascript'}));
const assert = (condition,message) => { if (!condition) throw new Error(message); };
const points = (vp,x,y)=>vp.convertToPdfPoint(x,y);
const close = (a,b)=>Math.abs(a-b)<1e-6;
let pdfjs, lib;
async function init(){
  const url=blobModule(embedded.pdflib);
  await new Promise((resolve,reject)=>{
    const s=document.createElement('script');s.src=url;s.onload=resolve;s.onerror=()=>reject(new Error('pdf-lib load'));document.head.append(s);
  });
  lib=globalThis.PDFLib;
  pdfjs=await import(blobModule(embedded.pdfjs));
  pdfjs.GlobalWorkerOptions.workerSrc=blobModule(embedded.worker);
  assert(lib && pdfjs.version==='6.5.438','libraries');
}
const assetReads=[];
class EmbeddedBinaryDataFactory {
  async fetch({kind,filename}){
    const dir=({cMapUrl:'cmaps',standardFontDataUrl:'standard_fonts'})[kind];
    if(!dir||typeof filename!=='string'||!Object.hasOwn(embedded.assets,dir+'/'+filename)){
      throw new Error('Unbundled PDF resource: '+kind+'/'+filename);
    }
    assetReads.push(dir+'/'+filename);
    return Uint8Array.from(atob(embedded.assets[dir+'/'+filename]),c=>c.charCodeAt(0));
  }
}
async function load(bytes){
  const task=pdfjs.getDocument({data:bytes.slice(),isEvalSupported:false,enableScripting:false,useWasm:false,useWorkerFetch:false,useSystemFonts:true,stopAtErrors:true,enableXfa:false,BinaryDataFactory:EmbeddedBinaryDataFactory});
  return {doc:await task.promise,task};
}
async function render(page,scale=1){
  const viewport=page.getViewport({scale});
  const canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
  await page.render({canvas,canvasContext:canvas.getContext('2d'),viewport,annotationMode:pdfjs.AnnotationMode.DISABLE}).promise;
  return {canvas,viewport};
}
function redCount(canvas,x,y,w,h){
  const p=canvas.getContext('2d').getImageData(x,y,w,h).data;let n=0;
  for(let i=0;i<p.length;i+=4) if(p[i]>150&&p[i+1]<100&&p[i+2]<100&&p[i+3]>150)n++;
  return n;
}
function line(page,vp,a,b){
  const [x,y]=points(vp,...a),[xx,yy]=points(vp,...b);
  page.drawLine({start:{x,y},end:{x:xx,y:yy},thickness:2,color:lib.rgb(0.9,0,0)});
}
function mark(page,vp,kind,x,y){
  const path = kind==='circle'?Array.from({length:33},(_,i)=>[x+9*Math.cos(i*Math.PI/16),y+9*Math.sin(i*Math.PI/16)]):kind==='triangle'?[[x,y-10],[x-10,y+9],[x+10,y+9],[x,y-10]]:[[x-8,y-8],[x+8,y+8]];
  for(let i=1;i<path.length;i++)line(page,vp,path[i-1],path[i]);
  if(kind==='cross')line(page,vp,[x+8,y-8],[x-8,y+8]);
}
function textAt(page,vp,text,x,y){
  const [px,py]=points(vp,x,y),[qx,qy]=points(vp,x+1,y);
  page.drawText(text,{x:px,y:py,size:12,rotate:lib.degrees(Math.atan2(qy-py,qx-px)*180/Math.PI),color:lib.rgb(0.9,0,0)});
}
globalThis.makeSynthetic=async()=>{
  const doc=await lib.PDFDocument.create();
  for(const r of [0,90,180,270]){
    const p=doc.addPage([300,400]);p.setCropBox(20,30,260,340);p.setRotation(lib.degrees(r));
    p.drawRectangle({x:60,y:90,width:30,height:30,color:lib.rgb(0,0,0)});
  }
  return Array.from(await doc.save());
};
async function probe(file){
  const source=new Uint8Array(await file.arrayBuffer()), original=source.slice();
  const {doc,task}=await load(source);assert(doc.numPages===4,'page count');
  const output=await lib.PDFDocument.load(source);
  for(let i=0;i<4;i++){
    const page=await doc.getPage(i+1);assert(page.rotate===i*90,'rotation '+i);
    const {canvas,viewport}=await render(page);
    const zoom=page.getViewport({scale:2});
    for(const [x,y] of [[20,30],[140,100],[viewport.width-10,viewport.height-10]]){
      const p=points(viewport,x,y), back=viewport.convertToViewportPoint(...p), scaled=zoom.convertToViewportPoint(...p);
      assert(close(back[0],x)&&close(back[1],y)&&close(scaled[0],2*x)&&close(scaled[1],2*y),'coordinate roundtrip '+i);
    }
    assert(redCount(canvas,10,10,150,75)===0,'original no red');
    const [cx,cy]=viewport.convertToViewportPoint(75,105);
    const crop=document.createElement('canvas');crop.width=20;crop.height=20;
    const ctx=crop.getContext('2d');ctx.drawImage(canvas,cx-10,cy-10,20,20,0,0,20,20);
    const pixel=ctx.getImageData(10,10,1,1).data;
    assert(pixel[0]<30&&pixel[1]<30&&pixel[2]<30&&pixel[3]===255,'crop content');
    const p=output.getPage(i);mark(p,viewport,'circle',30,30);mark(p,viewport,'triangle',70,30);mark(p,viewport,'cross',110,30);
    textAt(p,viewport,'5',42,35);textAt(p,viewport,'2',82,35);textAt(p,viewport,'7/10',20,65);
  }
  const saved=await output.save();assert(source.every((v,i)=>v===original[i]),'source changed');
  const {doc:checked,task:checkedTask}=await load(saved);assert(checked.numPages===4,'export pages');
  for(let i=0;i<4;i++){
    const {canvas}=await render(await checked.getPage(i+1));
    for(const [x,y,w,h] of [[18,18,24,24],[58,18,24,24],[98,18,24,24],[40,22,15,18],[80,22,15,18],[18,50,40,20]]) assert(redCount(canvas,x,y,w,h)>3,'red placement page '+i+' box '+x+','+y);
    if(i===0){const prev=document.getElementById('preview');prev.width=canvas.width;prev.height=canvas.height;prev.getContext('2d').drawImage(canvas,0,0);}
  }
  await checkedTask.destroy();await task.destroy();
  globalThis.probeResult={ok:true,pages:4,rotations:[0,90,180,270],sourceUnchanged:true};
  status.textContent='PASS: '+JSON.stringify(globalThis.probeResult);
}
try{
  await init();
  document.getElementById('answer').addEventListener('change',async e=>{
    try{await probe(e.target.files[0]);}catch(error){globalThis.probeResult={ok:false,error:String(error)};status.textContent='FAIL: '+error;console.error(error);}
  });
  globalThis.probeReady=true;status.textContent='ready';
}catch(error){globalThis.probeResult={ok:false,error:String(error)};status.textContent='FAIL: '+error;console.error(error);}
