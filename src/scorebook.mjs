import {grade,summarize} from './grading.mjs';
// Scorebook indexed by the locked import-session student position, not editable names or IDs.
export const SCORE_HISTORY_LIMIT=100000;
export function createScorebook(){
  const rows=new Map(),history=[],redoStack=[];
  const get=(student,q)=>rows.get(student)?.[q]??null;
  function put(student,q,value){
    if(value===null){const row=rows.get(student);if(row){delete row[q];if(!Object.keys(row).length)rows.delete(student);}}
    else{if(!rows.has(student))rows.set(student,Object.create(null));rows.get(student)[q]=value;}
  }
  return {
    get,
    scores(student){return {...rows.get(student)};},
    locked(){return rows.size>0||history.length>0||redoStack.length>0;},
    nextRedo(){return redoStack.length?{...redoStack.at(-1)}:null;},
    last(){return history.length?{...history.at(-1)}:null;},
    history(){return history.map(h=>({...h}));},
    previousGrade(student,q){
      for(let i=history.length-1;i>=0;i--){
        const h=history[i];
        if(h.q===q&&h.student!==student&&h.after!==null&&get(h.student,q)!==null)return {student:h.student,score:get(h.student,q)};
      }
      return null;
    },
    remaining(){return SCORE_HISTORY_LIMIT-history.length;},
    set(student,q,value,questions,count){
      if(!Number.isSafeInteger(student)||student<0||student>=count)throw Error('不正な生徒番号');
      const question=questions.find(x=>x.id===q);if(!question)throw Error('不明な問題');
      grade(value,question.max);
      const before=get(student,q);if(before===value)return false;
      if(history.length>=SCORE_HISTORY_LIMIT)throw Error('採点履歴上限。取消で履歴を減らしてください');
      redoStack.length=0;put(student,q,value);history.push({student,q,before,after:value});return true;
    },
    setMany(changes,questions,count){
      const seen=new Set(),pending=[];
      for(const {student,q,value} of changes){
        if(!Number.isSafeInteger(student)||student<0||student>=count)throw Error('不正な生徒番号');
        const question=questions.find(x=>x.id===q),key=student+':'+q;
        if(!question||seen.has(key))throw Error('問題または一括採点の重複');
        seen.add(key);grade(value,question.max);
        const before=get(student,q);if(before!==value)pending.push({student,q,before,after:value});
      }
      if(pending.length>SCORE_HISTORY_LIMIT-history.length)throw Error('採点履歴上限');
      if(pending.length)redoStack.length=0;
      for(const h of pending){put(h.student,h.q,h.after);history.push(h);}
      return pending.length;
    },
    undo(){const h=history.pop();if(!h)return null;put(h.student,h.q,h.before);redoStack.push(h);return {...h};},
    redo(){const h=redoStack.at(-1);if(!h)return null;if(history.length>=SCORE_HISTORY_LIMIT||get(h.student,h.q)!==h.before)throw Error('採点履歴の不整合');redoStack.pop();put(h.student,h.q,h.after);history.push(h);return {...h};},
    reset(){rows.clear();history.length=0;redoStack.length=0;},
    progress(questions,count,q){
      let graded=0,current=0,complete=0;
      for(let i=0;i<count;i++){
        const s=summarize(questions,rows.get(i)||{});
        graded+=s.graded;complete+=Number(s.complete);current+=Number(get(i,q)!==null);
      }
      return {graded,total:count*questions.length,current,count,complete};
    }
  };
}
