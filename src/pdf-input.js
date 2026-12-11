// Local PDF input; original File is retained for immutable export.
const decode = s => Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const moduleUrl = s => URL.createObjectURL(new Blob([decode(s)],{type:'text/javascript'}));
let pdfjs;
class EmbeddedBinaryDataFactory {
  async fetch({kind,filename}){
    const dir=({cMapUrl:'cmaps',standardFontDataUrl:'standard_fonts'})[kind];
    const key=dir+'/'+filename;
    if(!dir||typeof filename!=='string'||!Object.hasOwn(embedded.assets,key))throw Error('未対応のPDF資産');
    return decode(embedded.assets[key]);
  }
}
async function initPdf(){
  pdfjs=await import(moduleUrl(embedded.pdfjs));
  if(pdfjs.version!=='6.5.438')throw Error('PDF.js版不一致');
  pdfjs.GlobalWorkerOptions.workerSrc=moduleUrl(embedded.worker);
}
const limits={files:120,bytes:100*1024*1024,pages:240,pixels:4000000};
async function openPdf(file){
  if(!file||file.size===0||file.size>limits.bytes)throw Error('PDF容量が範囲外です');
  const bytes=new Uint8Array(await file.arrayBuffer());
  if(new TextDecoder().decode(bytes.subarray(0,5))!=='%PDF-')throw Error('PDF形式ではありません');
  const tail=new TextDecoder('latin1').decode(bytes.subarray(Math.max(0,bytes.length-1024)));
  if(!/%%EOF[\x00\x09\x0a\x0c\x0d\x20]*$/.test(tail))throw Error('PDF終端が破損、または未対応の形式です');
  const sha256=await digestBytes(bytes);
  await loadExportLibs();
  const parsed=await exportLib.PDFDocument.load(bytes.slice(),{throwOnInvalidObject:true,updateMetadata:false});
  rejectActivePdf(parsed);
  const task=pdfjs.getDocument({data:bytes,isEvalSupported:false,enableScripting:false,useWasm:false,useWorkerFetch:false,useSystemFonts:true,stopAtErrors:true,enableXfa:false,BinaryDataFactory:EmbeddedBinaryDataFactory,maxImageSize:12000000});
  try{
    const doc=await task.promise;
    if(doc.numPages<1||doc.numPages>limits.pages)throw Error('ページ数が上限を超えています');
    if(parsed.getPageCount()!==doc.numPages)throw Error('PDFページ数不一致');
    await checkPdfJsActive(doc);
    for(let i=1;i<=doc.numPages;i++){checkOperation();const p=await doc.getPage(i);try{const vp=p.getViewport({scale:1});if(!Number.isFinite(vp.width*vp.height)||vp.width<=0||vp.height<=0||vp.width>10000||vp.height>10000)throw Error('ページ寸法が上限外です');}finally{p.cleanup();}}
    return {doc,task,name:file.name,size:file.size,file,sha256};
  }catch(e){await task.destroy().catch(()=>{});throw e;}
}
async function dispose(items){await Promise.all(items.map(x=>x.task.destroy().catch(()=>{})));}
async function previewPdf(record,n,canvas){
  const p=await record.doc.getPage(n);
  const base=p.getViewport({scale:1});
  if(!Number.isFinite(base.width*base.height)||base.width<=0||base.height<=0)throw Error('不正なページ寸法');
  const scale=Math.min(1.5,Math.sqrt(limits.pixels/(base.width*base.height)),2000/Math.max(base.width,base.height));
  const viewport=p.getViewport({scale});
  canvas.width=Math.max(1,Math.floor(viewport.width));canvas.height=Math.max(1,Math.floor(viewport.height));
  try{await p.render({canvas,canvasContext:canvas.getContext('2d'),viewport,annotationMode:pdfjs.AnnotationMode.DISABLE}).promise;return {viewport,geometry:{view:[...p.view],rotation:p.rotate,userUnit:p.userUnit}};}
  finally{p.cleanup();}
}
