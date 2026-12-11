// CI-only synthetic PDF checks. Never print filenames, PDF contents or raw diagnostics.
import {spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';

export function classifyQpdf(result){
  if(result.error?.code==='ETIMEDOUT')return 'QPDF_TIMEOUT';
  if(result.error||result.signal||!Number.isInteger(result.status))return 'QPDF_TOOL';
  if(result.status===0)return null;
  const s=String(result.stderr||'');
  if(/unable to find (?:the )?xref|xref table|cross-reference|file is damaged|reconstruct.*cross.reference/i.test(s))return 'QPDF_XREF';
  if(/stream length|endstream|error decoding|decode stream|flate.*error/i.test(s))return 'QPDF_STREAM';
  if(/page tree|invalid page|page dictionary/i.test(s))return 'QPDF_PAGE';
  if(/unable to open|can't open|cannot open|no such file|permission denied/i.test(s))return 'QPDF_FILE';
  return result.status===3?'QPDF_WARNING':result.status===2?'QPDF_ERROR':'QPDF_UNKNOWN';
}

export function checkSyntheticPdf(bytes,diagnostic,{runner=spawnSync,structure=false}={}){
  const dir=mkdtempSync(join(tmpdir(),'exam-grader-check-'));
  try{
    const path=join(dir,'synthetic.pdf');
    writeFileSync(path,bytes,{flag:'wx',mode:0o600});
    assert.deepEqual(readFileSync(path),Buffer.from(bytes),'inspection bytes differ');
    const options={encoding:'utf8',timeout:15000,maxBuffer:1024*1024,stdio:['ignore','pipe','pipe']};
    const result=runner('qpdf',['--check',path],options);
    const failure=classifyQpdf(result);
    if(failure){diagnostic(failure);throw Error('Strict synthetic qpdf check failed');}
    if(structure){
      diagnostic('QPDF_JSON');
      const json=runner('qpdf',['--json=2','--json-key=qpdf','--json-stream-data=none',path],{...options,maxBuffer:16*1024*1024});
      const failure=classifyQpdf(json);
      if(failure){diagnostic(failure);throw Error('Strict synthetic qpdf JSON failed');}
      const script="import sys; sys.path.insert(0, 'scripts'); from pdf_structure import check_structure; assert check_structure(sys.stdin.buffer.read())";
      const result=runner('python3',['-c',script],{...options,stdio:['pipe','pipe','pipe'],input:json.stdout});
      if(result.error||result.signal||result.status!==0){diagnostic('QPDF_STRUCTURE');throw Error('Independent PDF structure check failed');}
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
}
