// Bounded growth guard for the fixed pdf-lib 1.17.1 DecodeStream ABI.
// Not a process/heap limit; does not sandbox PDF.js or other library allocations.
export function installPdfDecodeGuard(L,{streamLimit=64*1024*1024,loadLimit=128*1024*1024}={}){
  const unavailable=()=>{throw Error('PDF解析の安全制限を初期化できません');};
  if(!Number.isSafeInteger(streamLimit)||streamLimit<1024||!Number.isSafeInteger(loadLimit)||loadLimit<streamLimit)unavailable();
  const context=L.PDFContext.create();
  const filters=['FlateDecode','LZWDecode','ASCII85Decode','ASCIIHexDecode','RunLengthDecode'];
  const samples=filters.map(Filter=>L.decodePDFRawStream(L.PDFRawStream.of(context.obj({Filter}),Uint8Array.of(0x78,0x9c,0x03,0,0,0,0,1))));
  function owner(sample){
    let p=Object.getPrototypeOf(sample);
    while(p&&!Object.hasOwn(p,'ensureBuffer'))p=Object.getPrototypeOf(p);
    return p;
  }
  const prototype=owner(samples[0]),descriptor=prototype&&Object.getOwnPropertyDescriptor(prototype,'ensureBuffer');
  if(!descriptor||typeof descriptor.value!=='function'||!descriptor.configurable||samples.some(s=>owner(s)!==prototype||s.ensureBuffer!==descriptor.value||!(s.buffer instanceof Uint8Array)||s.buffer.byteLength!==0||s.minBufferLength!==512))unavailable();
  const original=descriptor.value;
  let scope=null;
  function refuse(){if(scope)scope.refused=true;throw Error('PDF圧縮データの展開上限を超えています');}
  function bounded(requested){
    if(!Number.isSafeInteger(requested)||requested<0||requested>streamLimit||!(this.buffer instanceof Uint8Array)||this.buffer.byteLength>streamLimit||!Number.isSafeInteger(this.minBufferLength)||this.minBufferLength<1||this.minBufferLength>streamLimit)refuse();
    let allocation=0;
    if(requested>this.buffer.byteLength){
      allocation=this.minBufferLength;
      while(allocation<requested){allocation*=2;if(allocation>streamLimit)refuse();}
      if(scope){if(allocation>loadLimit-scope.allocated)refuse();scope.allocated+=allocation;}
    }
    const result=original.call(this,requested);
    if(!(result instanceof Uint8Array)||result!==this.buffer||result.byteLength>streamLimit||(allocation&&result.byteLength!==allocation))refuse();
    return result;
  }
  Object.defineProperty(prototype,'ensureBuffer',{...descriptor,value:bounded});
  try{
    // Exercise the actual pinned ABI on tiny buffers only. The over-limit call is rejected before allocation.
    for(const sample of samples){
      const small=sample.ensureBuffer(1);
      if(small.length!==512||sample.ensureBuffer(1)!==small)unavailable();
      small[0]=42;
      const next=sample.ensureBuffer(513);
      if(next.length!==1024||next[0]!==42)unavailable();
      let refused=false;
      try{sample.ensureBuffer(streamLimit+1);}catch(e){refused=e.message==='PDF圧縮データの展開上限を超えています';}
      if(!refused||sample.buffer!==next)unavailable();
    }
  }catch(e){Object.defineProperty(prototype,'ensureBuffer',descriptor);throw e;}
  return Object.freeze({
    async load(bytes,options){
      if(scope)throw Error('PDF解析の同時実行は未対応です');
      scope={allocated:0,refused:false};
      try{
        const result=await L.PDFDocument.load(bytes,options);
        // Parser recovery must not turn a refused allocation into a successful load.
        if(scope.refused)refuse();
        return result;
      }catch(e){if(scope.refused)refuse();throw e;}
      finally{scope=null;}
    }
  });
}
