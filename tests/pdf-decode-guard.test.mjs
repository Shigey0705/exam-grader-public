import test from 'node:test';
import assert from 'node:assert/strict';
import {installPdfDecodeGuard} from '../src/pdf-decode-guard.mjs';
function fixture(){
  let calls=0,parse;
  class Decode{
    constructor(){this.buffer=new Uint8Array(0);this.minBufferLength=512;}
    ensureBuffer(n){calls++;if(n<=this.buffer.length)return this.buffer;let size=this.minBufferLength;while(size<n)size*=2;const next=new Uint8Array(size);next.set(this.buffer);this.buffer=next;return next;}
  }
  class Filter extends Decode{}
  const L={PDFContext:{create:()=>({obj:x=>x})},PDFRawStream:{of:(dict,bytes)=>({dict,bytes})},decodePDFRawStream:()=>new Filter(),PDFDocument:{load:async(...args)=>parse(...args)}};
  return {L,Decode,Filter,calls:()=>calls,parse:fn=>parse=fn};
}
const setup=()=>{const f=fixture();return {...f,guard:installPdfDecodeGuard(f.L,{streamLimit:2048,loadLimit:4096})};};
test('normal growth, buffer reuse and bytes retained',()=>{const f=setup(),d=new f.Filter();const b=d.ensureBuffer(1);b[0]=17;assert.equal(d.ensureBuffer(512),b);assert.equal(d.ensureBuffer(513).length,1024);assert.equal(d.buffer[0],17);});
test('limit reached exactly; oversized request never calls original',()=>{const f=setup(),d=new f.Filter();assert.equal(d.ensureBuffer(2048).length,2048);const calls=f.calls();assert.throws(()=>d.ensureBuffer(2049),/展開上限/);assert.equal(f.calls(),calls);});
test('reject non-integers and invalid decoder state before allocation',()=>{const f=setup(),d=new f.Filter(),calls=f.calls();for(const n of [-1,NaN,Infinity,1.5])assert.throws(()=>d.ensureBuffer(n),/展開上限/);d.minBufferLength=4096;assert.throws(()=>d.ensureBuffer(1),/展開上限/);assert.equal(f.calls(),calls);});
test('reject growth rounding past the limit before allocation',()=>{const f=fixture();installPdfDecodeGuard(f.L,{streamLimit:1536,loadLimit:4096});const d=new f.Filter(),calls=f.calls();assert.throws(()=>d.ensureBuffer(1536),/展開上限/);assert.equal(f.calls(),calls);});
test('all allocations count per load, even when parser catches a refusal',async()=>{const f=setup();f.parse(()=>{new f.Filter().ensureBuffer(2048);new f.Filter().ensureBuffer(2048);try{new f.Filter().ensureBuffer(1);}catch{}return 'recovered';});await assert.rejects(f.guard.load(new Uint8Array(0),{}),/展開上限/);f.parse(()=>new f.Filter().ensureBuffer(1024).length);assert.equal(await f.guard.load(new Uint8Array(0),{}),1024);});
test('normal options, errors and reset',async()=>{const f=setup(),bytes=new Uint8Array(2),opts={throwOnInvalidObject:true};f.parse((b,o)=>{assert.equal(b,bytes);assert.equal(o,opts);return 7;});assert.equal(await f.guard.load(bytes,opts),7);f.parse(()=>{throw Error('parse error');});await assert.rejects(f.guard.load(bytes,opts),/parse error/);f.parse(()=>8);assert.equal(await f.guard.load(bytes,opts),8);});
test('reject concurrent load without corrupting first load',async()=>{const f=setup();let resolve;f.parse(()=>new Promise(r=>resolve=r));const first=f.guard.load(new Uint8Array(0),{});await assert.rejects(f.guard.load(new Uint8Array(0),{}),/同時実行/);resolve(5);assert.equal(await first,5);});
test('fail closed on unknown ABI',()=>{const f=fixture();f.L.decodePDFRawStream=()=>({ensureBuffer(){}});assert.throws(()=>installPdfDecodeGuard(f.L),/初期化/);});
