import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {checkSyntheticPdf,classifyQpdf} from '../scripts/check-synthetic-pdf.mjs';
const bytes=Buffer.from('%PDF-1.7\nsynthetic');
for(const [result,expected] of [
  [{status:0},null],[{status:3,stderr:'warning'},'QPDF_WARNING'],[{status:2,stderr:'error'},'QPDF_ERROR'],
  [{status:3,stderr:'WARNING: xref table'},'QPDF_XREF'],[{status:2,stderr:'unable to open synthetic.pdf'},'QPDF_FILE'],
  [{status:3,stderr:'stream length'},'QPDF_STREAM'],[{status:2,stderr:'page tree'},'QPDF_PAGE'],
  [{error:{code:'ETIMEDOUT'},status:null},'QPDF_TIMEOUT'],[{error:{code:'ENOENT'},status:null},'QPDF_TOOL'],
  [{status:null,signal:'SIGTERM'},'QPDF_TOOL'],[{status:1},'QPDF_UNKNOWN']
])test('strict status '+(expected||'PASS'),()=>assert.equal(classifyQpdf(result),expected));
test('exact bytes and cleanup, strict warning failure',()=>{
  let path;const phases=[];
  assert.throws(()=>checkSyntheticPdf(bytes,p=>phases.push(p),{runner:(cmd,args)=>{
    assert.equal(cmd,'qpdf');assert.equal(args[0],'--check');path=args[1];assert.deepEqual(readFileSync(path),bytes);return {status:3,stderr:'warning'};
  }}),/Strict synthetic qpdf check failed/);
  assert.deepEqual(phases,['QPDF_WARNING']);assert.equal(existsSync(path),false);
});
test('JSON inspection must also succeed and cleanup',()=>{
  let path;const phases=[],calls=[];
  assert.throws(()=>checkSyntheticPdf(bytes,p=>phases.push(p),{structure:true,runner:(cmd,args,options)=>{
    calls.push(cmd);if(calls.length===1){path=args[1];return {status:0};}
    if(calls.length===2){assert.deepEqual(args,['--json=2','--json-key=qpdf','--json-stream-data=none',path]);return {status:0,stdout:'{}'};}
    assert.equal(options.input,'{}');return {status:1};
  }}),/Independent PDF structure check failed/);
  assert.deepEqual(calls,['qpdf','qpdf','python3']);assert.deepEqual(phases,['QPDF_JSON','QPDF_STRUCTURE']);assert.equal(existsSync(path),false);
});
test('strict success preserves bytes and removes temporary PDF',()=>{
  let path;checkSyntheticPdf(bytes,()=>assert.fail('unexpected phase'),{runner:(cmd,args)=>{path=args[1];assert.deepEqual(readFileSync(path),bytes);return {status:0};}});assert.equal(existsSync(path),false);
});
