// Synthetic Japanese text PDF (non-embedded CID font) and inert action probe.
function makeJapanesePDF(){
  const stream='BT /F1 32 Tf 25 110 Td <72697406> Tj ET'; // 物理
  const objs=[
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 160] /Resources << /Font << /F1 4 0 R >> >> /Contents 7 0 R >>',
    '<< /Type /Font /Subtype /Type0 /BaseFont /HeiseiKakuGo-W5 /Encoding /UniJIS-UTF16-H /DescendantFonts [5 0 R] >>',
    '<< /Type /Font /Subtype /CIDFontType0 /BaseFont /HeiseiKakuGo-W5 /CIDSystemInfo << /Registry (Adobe) /Ordering (Japan1) /Supplement 6 >> /FontDescriptor 6 0 R /DW 1000 >>',
    '<< /Type /FontDescriptor /FontName /HeiseiKakuGo-W5 /Flags 4 /FontBBox [-125 -300 1100 1000] /ItalicAngle 0 /Ascent 880 /Descent -120 /CapHeight 700 /StemV 90 >>',
    '<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream'
  ];
  let pdf='%PDF-1.4\n';const offsets=[0];
  for(const [i,obj] of objs.entries()){offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+obj+'\nendobj\n';}
  const xref=pdf.length;
  pdf+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n';
  for(const offset of offsets.slice(1))pdf+=String(offset).padStart(10,'0')+' 00000 n \n';
  pdf+='trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
  return new TextEncoder().encode(pdf);
}
function blackPattern(canvas,x,y,w,h){
  const p=canvas.getContext('2d').getImageData(x,y,w,h).data;
  let count=0,pattern='';
  for(let i=0;i<p.length;i+=4){const black=p[i]<100&&p[i+1]<100&&p[i+2]<100&&p[i+3]>150;count+=Number(black);pattern+=black?'1':'0';}
  return {count,pattern};
}
globalThis.runJapanese = async ()=>{
  const before=assetReads.length;
  const bytes=makeJapanesePDF();
  const {doc,task}=await load(bytes);
  try{
    const p=await doc.getPage(1);
    const text=(await p.getTextContent()).items.map(i=>i.str??'').join('');
    assert(text==='物理','Japanese text extraction: '+text);
    const {canvas}=await render(p,2);
    const left=blackPattern(canvas,48,30,64,100),right=blackPattern(canvas,112,30,64,100);
    assert(left.count>100&&right.count>100&&left.pattern!==right.pattern,'distinct rendered Japanese glyphs');
    const reads=assetReads.slice(before);
    assert(reads.some(x=>x.startsWith('cmaps/')),'CMap read');
    const out=await lib.PDFDocument.load(bytes);
    const viewport=p.getViewport({scale:1});
    mark(out.getPage(0),viewport,'circle',150,50);
    textAt(out.getPage(0),viewport,'5',165,55);
    const saved=await out.save();
    const checked=await load(saved);
    try {
      const page=await checked.doc.getPage(1);
      const t=(await page.getTextContent()).items.map(i=>i.str??'').join('');
      assert(t.includes('物理'),'Japanese text preserved');
      const {canvas}=await render(page,2);
      const l=blackPattern(canvas,48,30,64,100),r=blackPattern(canvas,112,30,64,100);
      assert(l.pattern===left.pattern&&r.pattern===right.pattern,'Japanese glyphs unchanged');
      assert(redCount(canvas,278,76,46,48)>3,'red marking');
    } finally {await checked.task.destroy();}
    return {text,blackPixels:[left.count,right.count],cmapReads:reads};
  } finally {await task.destroy();}
};
globalThis.runActionProbe=async()=>{
  const source=await lib.PDFDocument.create();
  source.addPage([200,160]);
  source.addJavaScript('inert-test','globalThis.__syntheticPdfActionExecuted = true;');
  const {doc,task}=await load(await source.save());
  try{
    const detected=await doc.hasJSActions();
    assert(detected===true,'fixture must contain JS action');
    await render(await doc.getPage(1));
    assert(globalThis.__syntheticPdfActionExecuted!==true,'PDF JS ran in window');
    return {jsActionDetected:detected,windowMarkerAbsent:true};
  }finally{await task.destroy();}
};
