// Development-only PDF export. Conservative rejection, not a comprehensive PDF sanitizer.
let exportLib,zipLib,pdfDecodeGuard;
async function loadExportLibs(){
  if(exportLib&&zipLib)return;
  for(const [data,name] of [[embedded.pdflib,'PDFLib'],[embedded.jszip,'JSZip']]){
    if(!globalThis[name]){const url=moduleUrl(data);try{await new Promise((resolve,reject)=>{const s=el('script');s.src=url;s.onload=resolve;s.onerror=()=>reject(Error('出力ライブラリの起動失敗'));document.head.append(s);});}finally{URL.revokeObjectURL(url);}}
    if(!globalThis[name])throw Error('出力ライブラリがありません');
  }
  pdfDecodeGuard=installPdfDecodeGuard(globalThis.PDFLib);
  exportLib=globalThis.PDFLib;zipLib=globalThis.JSZip;
}
async function digestBytes(bytes){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');}
function rejectActivePdf(doc){
  const L=exportLib,seen=new Set();
  const blockedKeys=new Set(['OPI','A','AA','OpenAction','JS','JavaScript','Annots','AcroForm','XFA','EmbeddedFiles','EF','AF','RichMedia','Launch','URI','SubmitForm','ImportData','Collection','Names','Perms','Encrypt']);
  const blockedNames=new Set(['Crypt','JPXDecode','JBIG2Decode','BrotliDecode','JavaScript','Launch','GoToR','GoToE','URI','SubmitForm','ImportData','Rendition','RichMedia','Movie','Sound','FileAttachment','EmbeddedFile','Filespec','Action','Widget','Link','Screen','3D']);
  let count=0;
  function walk(obj,depth=0){
    if(!obj||seen.has(obj))return;
    if(depth>100||++count>1000000)throw Error('PDF構造が複雑すぎます');
    if(obj instanceof L.PDFName){if(obj.decodeText()==='ICCBased')throw Error('ICCカラープロファイルは未対応です');if(blockedNames.has(obj.decodeText()))throw Error('未対応または危険なPDF要素：'+obj.decodeText());return;}
    if(obj instanceof L.PDFRef)return; // all indirect objects are scanned separately
    seen.add(obj);
    if(obj instanceof L.PDFDict){
      const subtype=obj.lookup(L.PDFName.of('Subtype'));
      if(subtype instanceof L.PDFName&&subtype.decodeText()==='Image'){
        const w=obj.lookup(L.PDFName.of('Width')),h=obj.lookup(L.PDFName.of('Height'));
        if(!(w instanceof L.PDFNumber)||!(h instanceof L.PDFNumber)||!Number.isSafeInteger(w.asNumber())||!Number.isSafeInteger(h.asNumber())||w.asNumber()<=0||h.asNumber()<=0||w.asNumber()>10000||h.asNumber()>10000||w.asNumber()*h.asNumber()>12000000)throw Error('画像寸法が上限外です');
        const filter=obj.lookup(L.PDFName.of('Filter'));const filters=filter instanceof L.PDFArray?filter.asArray():[filter];
        if(filters.some(f=>f instanceof L.PDFName&&['JPXDecode','JBIG2Decode','BrotliDecode','Crypt'].includes(f.decodeText())))throw Error('未対応の画像形式');
      }
      for(const [k,v] of obj.entries()){const key=k.decodeText();if(key==='OutputIntents')throw Error('ICC出力インテントは未対応です');if(key==='Annots'){const a=doc.context.lookup(v);if(a instanceof L.PDFArray&&a.size()===0)continue;}if(blockedKeys.has(key))throw Error('未対応または危険なPDF要素：'+key);walk(v,depth+1);}
    }else if(obj instanceof L.PDFArray){for(let i=0;i<obj.size();i++)walk(obj.get(i),depth+1);}
    else if(obj.dict instanceof L.PDFDict){if(['F','FFilter','FDecodeParms'].some(k=>obj.dict.has(L.PDFName.of(k))))throw Error('外部ストリームは未対応です');walk(obj.dict,depth+1);}
  }
  for(const [,obj] of doc.context.enumerateIndirectObjects())walk(obj);
  walk(doc.catalog);
  if(doc.isEncrypted)throw Error('暗号化PDFは出力できません');
}
async function checkPdfJsActive(doc){
  const attachments=await doc.getAttachments();
  if(await doc.hasJSActions()||(attachments&&Object.keys(attachments).length))throw Error('アクティブコンテンツのあるPDFは出力できません');
  const action=await doc.getOpenAction();if(action&&(action.dest||action.action))throw Error('自動アクションのあるPDFは出力できません');
  for(let i=1;i<=doc.numPages;i++){const p=await doc.getPage(i);if((await p.getAnnotations()).length)throw Error('注釈付きPDFは出力できません');}
}
function displayRect(viewport,r){
  const a=viewport.convertToViewportPoint(r.rect[0],r.rect[1]),b=viewport.convertToViewportPoint(r.rect[2],r.rect[3]);
  return {x:Math.min(a[0],b[0]),y:Math.min(a[1],b[1]),w:Math.abs(a[0]-b[0]),h:Math.abs(a[1]-b[1])};
}
// Shared placement math for drawing and conservative preflight.
function gradePlacement(box,mark,text,font){
  const {x,y,w,h}=box;
  if(w<8||h<8)throw Error('採点記入欄が小さすぎます');
  const pad=Math.min(2,w*.06,h*.06),innerW=w-2*pad,innerH=h-2*pad;
  const symbol=mark?Math.min(innerH*.85,innerW*(text?0.40:0.9)):0;
  const cx=x+pad+symbol/2,cy=y+h/2,rad=symbol*.4,thickness=Math.min(1.8,symbol*.12);
  let visualSize=0,left=0,baseline=0,textWidth=0;
  if(text){
    const available=innerW-symbol,unitWidth=font.widthOfTextAtSize(text,1);
    visualSize=Math.min(18,innerH*.65,available/unitWidth*.9);
    if(visualSize<4)throw Error('得点記入欄が小さすぎます');
    textWidth=unitWidth*visualSize;
    const spare=available-textWidth;
    left=x+pad+symbol+(mark?Math.min(1,spare/2):spare/2);baseline=y+h/2+visualSize*.32;
  }
  return {cx,cy,rad,thickness,visualSize,left,baseline,textWidth};
}
function protectedPixelInBox(bytes,w,h,box,scale,padding=2){
  const x0=Math.max(0,Math.floor(box.x*scale)-padding),y0=Math.max(0,Math.floor(box.y*scale)-padding);
  const x1=Math.min(w,Math.ceil((box.x+box.w)*scale)+padding),y1=Math.min(h,Math.ceil((box.y+box.h)*scale)+padding);
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const i=(y*w+x)*4;
    if(Math.min(bytes[i],bytes[i+1],bytes[i+2])<100&&bytes[i+3]>200)return true;
  }
  return false;
}
function chooseGradeBox(box,mark,text,font,bytes,w,h,scale){
  const g=gradePlacement(box,mark,text,font);
  const occupied=[];
  if(mark){const radius=g.rad+g.thickness/2;occupied.push({x:g.cx-radius,y:g.cy-radius,w:2*radius,h:2*radius});}
  if(text)occupied.push({x:g.left-g.visualSize*.15,y:g.baseline-g.visualSize,w:g.textWidth+g.visualSize*.4,h:g.visualSize*1.25});
  if(!occupied.some(b=>protectedPixelInBox(bytes,w,h,b,scale)))return box;
  // Candidates stay within the registered box and clear of protected source pixels.
  // If no candidate fits, retain the usual placement and the exact fail-closed final check.
  for(const [wf,hf] of [[.85,1],[1,.85],[.8,1],[1,.8],[.75,1],[1,.75],[.73,1],[1,.73],[.85,.85],[.8,.85],[.85,.8],[.75,.75],[.73,.73]]){
    const bw=box.w*wf,bh=box.h*hf;
    for(const [ax,ay] of [[1,.5],[0,.5],[.5,1],[.5,0],[1,1],[0,0],[1,0],[0,1],[.5,.5]]){
      const candidate={x:box.x+(box.w-bw)*ax,y:box.y+(box.h-bh)*ay,w:bw,h:bh};
      let next;try{next=gradePlacement(candidate,mark,text,font);}catch{continue;}
      if((mark&&next.rad<g.rad*.7)||(text&&next.visualSize<g.visualSize*.7))continue;
      if(!protectedPixelInBox(bytes,w,h,candidate,scale))return candidate;
    }
  }
  return box;
}
function drawGrade(page,viewport,region,mark,text,font,box=displayRect(viewport,region)){
  const L=exportLib,u=region.userUnit,red=L.rgb(.9,0,0);
  const {cx,cy,rad,thickness,visualSize,left,baseline}=gradePlacement(box,mark,text,font);
  // q/Q do not clear the current PDF path. Discard any unfinished source path
  // before stroking a mark, and isolate any deferred clipping from the source.
  page.pushOperators(L.pushGraphicsState(),L.endPath(),L.popGraphicsState());
  const point=(a,b)=>{const [X,Y]=viewport.convertToPdfPoint(a,b);return {x:X,y:Y};};
  const segments=[];
  const line=(a,b)=>{const start=point(...a),end=point(...b);segments.push([start,end]);page.drawLine({start,end,thickness:thickness/u,color:red});};
  if(mark==='○'){
    const pts=Array.from({length:33},(_,i)=>[cx+rad*Math.cos(i*Math.PI/16),cy+rad*Math.sin(i*Math.PI/16)]);
    for(let i=1;i<pts.length;i++)line(pts[i-1],pts[i]);
  }else if(mark==='△'){
    const a=[cx,cy-rad],b=[cx-rad,cy+rad],c=[cx+rad,cy+rad];line(a,b);line(b,c);line(c,a);
  }else if(mark==='×'){
    line([cx-rad,cy-rad],[cx+rad,cy+rad]);line([cx-rad,cy+rad],[cx+rad,cy-rad]);
  }
  if(text){
    const p=point(left,baseline),q=point(left+1,baseline);
    page.drawText(text,{x:p.x,y:p.y,font,size:visualSize/u,color:red,rotate:L.degrees(Math.atan2(q.y-p.y,q.x-p.x)*180/Math.PI)});
  }
  return segments;
}
async function verificationCanvas(page,scale){
  const viewport=page.getViewport({scale}),canvas=el('canvas');
  canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
  await page.render({canvas,canvasContext:canvas.getContext('2d'),viewport,annotationMode:pdfjs.AnnotationMode.DISABLE}).promise;
  return {canvas,viewport};
}
// Retain exact pixel equality and the existing protected-dark-pixel threshold.
function verifyGradePixels(before,after,w,h,regions,studentIndex,pageNumber){
  let protectedCount=0,first=null;const fields=new Set();
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4;
    if(before[i]===after[i]&&before[i+1]===after[i+1]&&before[i+2]===after[i+2]&&before[i+3]===after[i+3])continue;
    const hits=regions.filter(r=>x>=r.x-2&&x<=r.x+r.w+2&&y>=r.y-2&&y<=r.y+r.h+2);
    if(!hits.length)throw Error('採点範囲外に描画差分があります');
    if(Math.min(before[i],before[i+1],before[i+2])<100&&before[i+3]>200){
      protectedCount++;if(!first)first={x,y};for(const r of hits)fields.add(r.label);continue;
    }
    if(after[i]>120&&after[i+1]<100&&after[i+2]<100)for(const r of hits)r.count++;
  }
  if(protectedCount)throw Error('記入欄内の既存濃色画素が変更されています（仮番号 '+(studentIndex+1)+'、答案内 '+pageNumber+' ページ、'+[...fields].join('・')+'、'+protectedCount+' 画素、最初の差分 x='+first.x+' y='+first.y+'、検査画像 '+w+'×'+h+'）');
}
async function verifyGradedPDF(sourceDoc,student,bytes,marks,studentIndex){
  const task=pdfjs.getDocument({data:bytes.slice(),isEvalSupported:false,enableScripting:false,useWasm:false,useWorkerFetch:false,useSystemFonts:true,stopAtErrors:true,enableXfa:false,BinaryDataFactory:EmbeddedBinaryDataFactory,maxImageSize:12000000});
  try{
    const doc=await task.promise;
    if(doc.numPages!==student.end-student.start+1)throw Error('出力ページ数不一致');
    await checkPdfJsActive(doc);
    for(let n=1;n<=doc.numPages;n++){checkOperation();
      const original=await sourceDoc.getPage(student.start+n-1),output=await doc.getPage(n);
      if(!sameGeometry(geometryOf(original),geometryOf(output)))throw Error('出力ページ形状不一致');
      const base=original.getViewport({scale:1}),scale=Math.min(1.5,1200/Math.max(base.width,base.height));
      let a,b;
      try{
        a=await verificationCanvas(original,scale);b=await verificationCanvas(output,scale);
        const w=a.canvas.width,h=a.canvas.height;if(w!==b.canvas.width||h!==b.canvas.height)throw Error('描画寸法不一致');
        const before=a.canvas.getContext('2d').getImageData(0,0,w,h).data,after=b.canvas.getContext('2d').getImageData(0,0,w,h).data;
        const regions=marks.filter(m=>m.region.page===n).map(m=>({...displayRect(b.viewport,m.region),count:0,text:m.text,segments:m.segments||[],label:m.label}));
        verifyGradePixels(before,after,w,h,regions,studentIndex,n);
        if(regions.some(r=>r.count<2))throw Error('赤ペン描画を確認できません');
        for(const r of regions)for(const [a,z] of r.segments){
          const [x,y]=b.viewport.convertToViewportPoint((a.x+z.x)/2,(a.y+z.y)/2);
          let found=false;
          for(let yy=Math.max(0,Math.floor(y)-2);yy<Math.min(h,Math.ceil(y)+3);yy++)for(let xx=Math.max(0,Math.floor(x)-2);xx<Math.min(w,Math.ceil(x)+3);xx++){
            const i=(yy*w+xx)*4;if(after[i]>120&&after[i+1]<120&&after[i+2]<120&&before[i+1]>120)found=true;
          }
          if(!found)throw Error('採点記号の線分が確認できません');
        }
        const items=(await output.getTextContent()).items;
        for(const r of regions)if(r.text&&!items.some(i=>{
          if(typeof i.str!=='string'||i.str.trim()!==r.text||!i.transform)return false;
          const [x,y]=b.viewport.convertToViewportPoint(i.transform[4],i.transform[5]);return x>=r.x-2&&x<=r.x+r.w+2&&y>=r.y-2&&y<=r.y+r.h+2;
        }))throw Error('出力得点の照合に失敗：'+r.text);
      }finally{for(const v of [a,b])if(v){v.canvas.width=0;v.canvas.height=0;}original.cleanup();output.cleanup();}
    }
  }finally{await task.destroy().catch(()=>{});}
}
async function verifySourceUnchanged(record,source){
  if(!source||await digestBytes(source.bytes)!==source.hash||await digestBytes(await record.file.arrayBuffer())!==source.hash)throw Error('元PDFの保持検査に失敗しました');
}
async function generateStudentPDF(i,sourceCache){
  const s=state.students[i],summary=summarize(template.questions,scorebook.scores(i));
  if(!summary.complete)throw Error('未採点の生徒はPDF出力できません');
  checkMarkLayout(template);
  if(!s.reviewed)throw Error('学籍番号欄の目視照合が必要です');
  const record=state.answers[s.doc];
  if(!sourceCache.has(s.doc)){
    const bytes=new Uint8Array(await record.file.arrayBuffer()),hash=await digestBytes(bytes);
    if(hash!==record.sha256)throw Error('元PDFのSHA-256不一致');
    const doc=await pdfDecodeGuard.load(bytes,{throwOnInvalidObject:true,updateMetadata:false});
    rejectActivePdf(doc);await checkPdfJsActive(record.doc);
    if(doc.getPageCount()!==record.doc.numPages)throw Error('元PDFページ数不一致');
    sourceCache.set(s.doc,{bytes,hash,doc});
  }
  const source=sourceCache.get(s.doc),doc=await exportLib.PDFDocument.create();
  const pages=await doc.copyPages(source.doc,Array.from({length:s.end-s.start+1},(_,n)=>s.start+n-1));
  pages.forEach(p=>doc.addPage(p));
  const font=await doc.embedFont(exportLib.StandardFonts.HelveticaOblique);
  const marks=template.questions.map((q,index)=>{const v=grade(scorebook.get(i,q.id),q.max);return {region:offsetRegion(q.regions.mark,s),mark:v.mark,text:v.score===0?'':String(v.score),label:'採点欄 '+(index+1)};});
  marks.push({region:offsetRegion(template.regions.total,s),mark:null,text:summary.total+'/'+summary.max,label:'合計点欄'});
  // One bounded source raster per page; no output retry and no source mutation.
  for(let n=1;n<=pages.length;n++){
    checkOperation();const pageMarks=marks.filter(m=>m.region.page===n);if(!pageMarks.length)continue;
    const original=await record.doc.getPage(s.start+n-1),viewport=original.getViewport({scale:1});
    const scale=Math.min(1.5,1200/Math.max(viewport.width,viewport.height));let preflight;
    try{
      for(const m of pageMarks)if(!sameGeometry(m.region,geometryOf(original)))throw Error('採点欄のページ形状不一致');
      preflight=await verificationCanvas(original,scale);
      const w=preflight.canvas.width,h=preflight.canvas.height,bytes=preflight.canvas.getContext('2d').getImageData(0,0,w,h).data;
      for(const m of pageMarks){checkOperation();
        const box=chooseGradeBox(displayRect(viewport,m.region),m.mark,m.text,font,bytes,w,h,scale);
        m.segments=drawGrade(pages[n-1],viewport,m.region,m.mark,m.text,font,box);
      }
    }finally{if(preflight){preflight.canvas.width=0;preflight.canvas.height=0;}original.cleanup();}
  }
  const bytes=await doc.save({updateFieldAppearances:false});
  if(bytes.length>150*1024*1024)throw Error('出力PDF容量上限');
  rejectActivePdf(await pdfDecodeGuard.load(bytes,{throwOnInvalidObject:true,updateMetadata:false}));
  await verifyGradedPDF(record.doc,s,bytes,marks,i);
  // File objects are immutable; verify each source once after its last use, not per student.
  return bytes;
}
