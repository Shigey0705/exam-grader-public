// Synthetic JPEG scan stress probe; not a production grading UI.
let extendedSaved;
globalThis.runExtended = async (japaneseFont) => {
  const started=performance.now();
  const sourceDoc=await lib.PDFDocument.create();
  const imageCanvas=document.createElement('canvas');
  imageCanvas.width=900;imageCanvas.height=1200;
  const ctx=imageCanvas.getContext('2d');
  for(let i=0;i<120;i++){
    ctx.fillStyle='white';ctx.fillRect(0,0,900,1200);
    ctx.fillStyle='black';ctx.font='36px sans-serif';ctx.fillText('SYNTHETIC '+(i+1),50,75);
    if(japaneseFont){ctx.font='36px '+JSON.stringify(japaneseFont);ctx.fillText('物理 模擬答案 氏名',50,140);}
    ctx.strokeStyle='black';ctx.lineWidth=4;ctx.strokeRect(45,195,810,180);
    ctx.font='42px sans-serif';ctx.fillText('F = ma',80,270);
    ctx.fillRect(80,300,50,50);
    // Distinct raster identity, not student information.
    for(let b=0;b<7;b++)if((i+1)&(1<<b))ctx.fillRect(200+b*35,300,22,40);
    const img=await sourceDoc.embedJpg(imageCanvas.toDataURL('image/jpeg',0.85));
    sourceDoc.addPage([450,600]).drawImage(img,{x:0,y:0,width:450,height:600});
  }
  const source=await sourceDoc.save(), original=source.slice();
  const {doc,task}=await load(source);
  const output=await lib.PDFDocument.load(source);
  assert(doc.numPages===120,'120-page import');
  const renderStart=performance.now();
  let peakCanvasPixels=0, verified=0;
  for(let i=0;i<120;i++){
    const page=await doc.getPage(i+1);
    const {canvas,viewport}=await render(page,1);
    peakCanvasPixels=Math.max(peakCanvasPixels,canvas.width*canvas.height);
    const context=canvas.getContext('2d');
    const black=context.getImageData(52,162,1,1).data;
    assert(black[0]<50&&black[1]<50&&black[2]<50,'JPEG scan crop page '+i);
    for(let b=0;b<7;b++){
      const px=context.getImageData(105+b*17.5,160,1,1).data;
      assert(((i+1)&(1<<b))?px[0]<70:px[0]>200,'page identity '+i+' bit '+b);
    }
    mark(output.getPage(i),viewport,'circle',350,120);
    textAt(output.getPage(i),viewport,'5',365,125);
    textAt(output.getPage(i),viewport,'5/5',350,65);
    if(i===0){
      const preview=document.getElementById('preview');
      preview.width=canvas.width;preview.height=canvas.height;
      preview.style.width='315px';preview.style.height='420px';
      preview.style.touchAction='none';preview.style.outline='1px solid black';
      preview.getContext('2d').drawImage(canvas,0,0);
      let start=null;
      const loc=e=>{const r=preview.getBoundingClientRect();return [Math.max(0,Math.min(viewport.width,(e.clientX-r.left)*viewport.width/r.width)),Math.max(0,Math.min(viewport.height,(e.clientY-r.top)*viewport.height/r.height))];};
      preview.onpointerdown=e=>{start=loc(e);preview.setPointerCapture(e.pointerId);};
      preview.onpointercancel=()=>{start=null;};
      preview.onpointerup=e=>{
        if(!start)return;
        const end=loc(e),a=points(viewport,...start),b=points(viewport,...end);
        globalThis.dragResult=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1])];
        start=null;
      };
    }
    canvas.width=0;canvas.height=0;page.cleanup();verified++;
  }
  const renderMs=Math.round(performance.now()-renderStart);
  extendedSaved=await output.save();
  assert(source.length===original.length&&source.every((v,i)=>v===original[i]),'source bytes');
  const {doc:checked,task:outTask}=await load(extendedSaved);
  assert(checked.numPages===120,'export page count');
  for(const index of [0,59,119]){
    const page=await checked.getPage(index+1),{canvas}=await render(page);
    assert(redCount(canvas,338,108,24,24)>3,'red mark '+index);
    assert(redCount(canvas,365,110,18,20)>3,'red score '+index);
    assert(redCount(canvas,350,50,40,20)>3,'red total '+index);
    const black=canvas.getContext('2d').getImageData(52,162,1,1).data;
    assert(black[0]<50,'original scan retained '+index);
    canvas.width=0;canvas.height=0;page.cleanup();
  }
  await outTask.destroy();await task.destroy();
  const button=document.getElementById('save-pdf');button.disabled=false;
  button.onclick=()=>{
    const url=URL.createObjectURL(new Blob([extendedSaved],{type:'application/pdf'}));
    const a=document.createElement('a');a.href=url;a.download='synthetic-graded.pdf';a.click();
    // Keep URL alive until the user navigates away; only this synthetic probe.
  };
  const digest=await crypto.subtle.digest('SHA-256',extendedSaved);
  return {pages:verified,sourceBytes:source.length,outputBytes:extendedSaved.length,sha256:Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join(''),renderAndMarkMs:renderMs,totalMs:Math.round(performance.now()-started),peakSingleRenderCanvasPixels:peakCanvasPixels,japaneseRasterFont:japaneseFont||null};
};
