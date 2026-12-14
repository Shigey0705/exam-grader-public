// Static compressed-data evidence only. Never execute dependency code.
import assert from 'node:assert/strict';
import {inflateSync} from 'node:zlib';
export const fontNames=Object.freeze(['Courier','Courier-Bold','Courier-Oblique','Courier-BoldOblique','Helvetica','Helvetica-Bold','Helvetica-Oblique','Helvetica-BoldOblique','Times-Roman','Times-Bold','Times-Italic','Times-BoldItalic','Symbol','ZapfDingbats']);
const names=[...fontNames,'all-encodings'];
export function auditFontData(bundle,readCandidate,onDecoded=()=>{}){
  assert.equal(typeof bundle,'string');
  return names.map(name=>{
    const candidates=['es','lib'].map(dir=>readCandidate(dir+'/'+name+'.compressed.json')).filter(x=>x!==null);
    if(!candidates.length)return {name,found:false,embedded:false,notice:false};
    const values=candidates.map(bytes=>{
      assert.ok(Buffer.isBuffer(bytes)&&bytes.length<=1024*1024,'invalid compressed data file');
      const b64=JSON.parse(bytes.toString('utf8'));
      assert.ok(typeof b64==='string'&&b64.length>0&&Buffer.from(b64,'base64').toString('base64')===b64,'noncanonical base64');
      return b64;
    });
    assert.ok(values.every(x=>x===values[0]),'candidate builds disagree');
    const b64=values[0],obj=JSON.parse(inflateSync(Buffer.from(b64,'base64'),{maxOutputLength:2*1024*1024}).toString('latin1'));
    assert.ok(obj&&typeof obj==='object'&&!Array.isArray(obj),'invalid compressed JSON');
    const isFont=name!=='all-encodings';
    if(isFont)assert.ok(obj.FontName===name&&Array.isArray(obj.CharMetrics)&&obj.CharMetrics.length>0,'font identity or metrics mismatch');
    else assert.ok(['symbol','zapfdingbats','win1252'].every(k=>Object.hasOwn(obj,k)&&obj[k]&&typeof obj[k]==='object'),'encoding groups missing');
    onDecoded(name,obj);
    const embedded=bundle.includes('"'+b64+'"')||bundle.includes("'"+b64+"'");
    const notice=isFont&&typeof obj.Notice==='string'&&/Copyright/i.test(obj.Notice)&&/Adobe Systems/i.test(obj.Notice);
    return {name,found:true,embedded,notice};
  });
}
export function summarizeFontData(rows){
  assert.ok(Array.isArray(rows)&&rows.length===names.length,'invalid font evidence inventory');
  for(const name of names){
    const matches=rows.filter(r=>r.name===name);assert.equal(matches.length,1,'missing or duplicate font evidence');
    const r=matches[0];assert.ok(['found','embedded','notice'].every(k=>typeof r[k]==='boolean'),'invalid font evidence flag');
    assert.ok(r.found||(!r.embedded&&!r.notice),'inconsistent font evidence');
    if(name==='all-encodings')assert.equal(r.notice,false);
  }
  return {expected:15,found:rows.filter(r=>r.found).length,embedded:rows.filter(r=>r.embedded).length,fontNoticeMarkers:rows.filter(r=>r.notice).length};
}
