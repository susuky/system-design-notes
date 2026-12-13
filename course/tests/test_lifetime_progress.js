'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const C=require('../source/training-core.js'),P=require('../source/progress-transfer.js');
const course=path.basename(path.resolve(__dirname,'..'))==='system-design-notes'?'sd':'dsa';
const questions=[{id:'q1',type:'number',answer:1,chapter:'chapter-01',skill:'Bounds'},{id:'q2',type:'number',answer:2,chapter:'chapter-02',skill:'Queue'}];
const day=C.DAY,start=Date.UTC(2026,0,1,12);
const answer=(s,q,time,correct=true)=>C.record(s,q,{valid:true,correct,answer:correct?q.answer:99,assisted:false},time);
const work=(s,id,time,passed=true,assisted=false)=>C.recordWork(s,{id,kind:'code',score:passed?1:0,passed,assisted},time);
let groups=0;function test(name,fn){fn();groups++;console.log('PASS '+name);}
test('an early independent result survives 2000 later attempts and a current failure',()=>{
  let s=work(C.initial(course),'code-a',1);s=work(s,'code-a',2,false);
  for(let i=0;i<1999;i++)s=work(s,'code-b',3+i,false);
  const a=C.workEvidence(s,[],999999).rows.find(row=>row.id==='code-a');
  assert.equal(s.workHistory.length,2001);assert.equal(a.independent,true);assert.equal(a.firstIndependent,1);assert.equal(a.latest.passed,false);assert.equal(a.attempts,2);
});
let lifetime;
test('201 daily sessions retain every active day and every recorded answer',()=>{
  let s=C.initial(course);
  for(let d=0;d<201;d++)for(let n=0;n<10;n++)s=answer(s,questions[n%2],start+d*day+n);
  lifetime=s;assert.equal(s.history.length,2010);assert.equal(C.summary(questions,s,start+202*day).activeDays,201);
  assert.equal(s.history[0].when,start);assert.equal(s.cards.q1.attempts,1005);
});
const catalogue=[{id:'code-base',title:'Base'},{id:'code-transfer',title:'Transfer',transferOf:'code-base'}];
test('early assisted recovery, spaced revisit and transfer survive unrelated later work',()=>{
  let s=work(lifetime,'code-base',start,false,true);s=work(s,'code-base',start+day);s=work(s,'code-base',start+8*day);
  s=work(s,'code-transfer',start+9*day);s=work(s,'code-base',start+10*day,false);
  for(let i=0;i<2100;i++)s=work(s,'code-other',start+11*day+i,false);
  lifetime=s;const e=C.workEvidence(s,catalogue,start+202*day),base=e.rows.find(r=>r.id==='code-base'),transfer=e.rows.find(r=>r.id==='code-transfer');
  assert.equal(base.firstAssisted,start);assert.equal(base.firstIndependent,start+day);assert.equal(base.lastIndependent,start+8*day);assert.equal(base.revisited,true);assert.equal(base.latest.passed,false);assert.equal(transfer.transferred,true);assert.equal(e.assistedToIndependent,1);
});
test('JSON export and restore preserve full lifetime evidence rather than the newest 2000',()=>{
  const restored=C.restore(JSON.parse(JSON.stringify(lifetime)),course,questions);
  assert.equal(restored.history.length,2010);assert.equal(restored.workHistory.length,2105);
  assert.deepEqual(C.workEvidence(restored,catalogue,start+202*day),C.workEvidence(lifetime,catalogue,start+202*day));
  assert.equal(C.summary(questions,restored,start+202*day).activeDays,201);
});
test('overlapping device histories merge without truncation or double-counting and keep sessions',()=>{
  const left=C.restore(JSON.parse(JSON.stringify(lifetime)),course,questions);
  let right=C.restore(JSON.parse(JSON.stringify(lifetime)),course,questions);
  right=answer(right,questions[0],start+202*day,false);right=work(right,'code-transfer',start+203*day);
  left.session={ids:['q1'],cursor:0,mode:'daily',started:start,answers:{},draft:{response:'unfinished local',confidence:'unsure',hint:false}};
  right.session={ids:['q2'],cursor:0,mode:'lesson',started:start+1,answers:{},draft:{response:'unfinished remote',confidence:'sure',hint:true}};
  const merged=P.training(left,right,C,questions);
  assert.equal(merged.history.length,2011);assert.equal(merged.workHistory.length,2106);assert.equal(merged.cards.q1.attempts,1006);assert.equal(merged.cards.q1.lastScore,0);
  assert.equal(merged.session.draft.response,'unfinished local');assert.equal(merged.pausedSessions[0].draft.response,'unfinished remote');assert.equal(C.summary(questions,merged,start+204*day).activeDays,203);
  assert.equal(C.workEvidence(merged,catalogue,start+204*day).revisited,2);
  assert.deepEqual(P.training(merged,right,C,questions),merged);
});
test('different outcomes at the same time remain separate events',()=>{
  const a=answer(C.initial(course),questions[0],start,true),b=answer(C.initial(course),questions[0],start,false),m=P.training(a,b,C,questions);
  assert.equal(m.history.length,2);assert.equal(m.cards.q1.attempts,2);assert.equal(m.cards.q1.correct,1);assert.equal(m.cards.q1.lapses,1);
  assert.equal(P.training(m,b,C,questions).history.length,2);
});
test('a legacy latest-work fallback respects the requested observation time',()=>{
  const s=work(C.initial(course),'code-legacy',start);delete s.workHistory;
  assert.equal(C.workEvidence(s,[],start-1).independent,0);assert.equal(C.workEvidence(s,[],start).independent,1);
});
console.log(JSON.stringify({suite:'lifetime-progress',groups,course}));
