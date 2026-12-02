'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const C = require('../source/training-core.js');
const data = require('../source/practice-data.js');
let checks = 0;
function check(name, run) { run(); checks++; console.log('PASS ' + name); }
const day = C.DAY, now = new Date(2026, 11, 2, 12).getTime();
const choice = {id:'q1', chapter:'chapter-01', skill:'邊界', type:'choice', choices:[{text:'A'},{text:'B'}], answer:1, difficulty:1};
const num = {id:'q2', chapter:'chapter-02', skill:'容量', type:'number', answer:42, tolerance:.01, difficulty:2};
const bank = [choice, num];
check('choice rejects missing answer, grades actual selection', () => {
 assert.equal(C.grade(choice,'').valid,false);
 assert.equal(C.grade(choice,'0').correct,false);
 assert.equal(C.grade(choice,'1').correct,true);
 assert.equal(C.grade(choice,'2').valid,false);
});
check('number accepts zero and scientific notation; rejects empty, Infinity and trailing text', () => {
 assert.equal(C.grade({...num,answer:0},'0').correct,true);
 assert.equal(C.grade(num,'4.2e1').correct,true);
 assert.equal(C.grade(num,'42.005').correct,true);
 for(const bad of ['', ' ', '42foo', 'NaN','Infinity','0x2a']) assert.equal(C.grade(num,bad).valid,false,bad);
});
check('invalid answer creates no progress', () => {
 const s=C.initial('dsa'); assert.equal(C.record(s,num,{valid:false},now),s);
});
check('first independent success is due tomorrow', () => {
 const s=C.record(C.initial('dsa'),choice,{valid:true,correct:true,answer:1},now);
 assert.equal(s.cards.q1.stage,1); assert.equal(s.cards.q1.due,now+day);
 assert.equal(C.status(s.cards.q1,now),'learning');
});
check('repeat clicks on the same day do not inflate mastery or move the due date', () => {
 let s=C.record(C.initial('dsa'),choice,{valid:true,correct:true,answer:1},now);
 for(let i=1;i<20;i++)s=C.record(s,choice,{valid:true,correct:true,answer:1},now+i*1000);
 assert.equal(s.cards.q1.stage,1); assert.equal(s.cards.q1.due,now+day);
});
check('early review on another day does not skip scheduled intervals', () => {
 let s=C.record(C.initial('dsa'),choice,{valid:true,correct:true,answer:1},now);
 s=C.record(s,choice,{valid:true,correct:true,answer:1},now+day);
 assert.equal(s.cards.q1.stage,2);
 const due=s.cards.q1.due;
 s=C.record(s,choice,{valid:true,correct:true,answer:1},now+2*day);
 assert.equal(s.cards.q1.stage,2);assert.equal(s.cards.q1.due,due);
});
check('three spaced independent retrievals earn retained status', () => {
 let s=C.initial('dsa');
 for(const t of [now,now+day,now+4*day])s=C.record(s,choice,{valid:true,correct:true,answer:1},t);
 assert.equal(s.cards.q1.stage,3);
 assert.equal(C.summary(bank,s,now+4*day).retained,1);
 assert.equal(C.status(s.cards.q1,now+11*day),'due');
});
check('wrong answer schedules ten-minute relearning and removes retained status', () => {
 let s=C.initial('dsa');
 for(const t of [now,now+day,now+4*day])s=C.record(s,choice,{valid:true,correct:true,answer:1},t);
 s=C.record(s,choice,{valid:true,correct:false,answer:0},now+5*day);
 assert.equal(s.cards.q1.due,now+5*day+600000);
 assert.equal(C.summary(bank,s,now+5*day).retained,0);
 assert.equal(s.cards.q1.lapses,1);
});
check('correct after hint is tracked as assisted and receives short review', () => {
 const s=C.record(C.initial('dsa'),choice,{valid:true,correct:true,answer:1,assisted:true},now);
 assert.equal(s.cards.q1.stage,0);assert.equal(s.cards.q1.due,now+600000);
 assert.equal(C.summary(bank,s,now).accuracy,null);
});
check('successful relearning on same day schedules tomorrow without earning retention', () => {
 let s=C.record(C.initial('dsa'),choice,{valid:true,correct:false,answer:0},now);
 s=C.record(s,choice,{valid:true,correct:true,answer:1},now+600000);
 assert.equal(s.cards.q1.stage,1);assert.equal(s.cards.q1.due,now+600000+day);
 assert.equal(C.summary(bank,s,now).retained,0);
});
check('due and wrong queues select real evidence, not unattempted cards', () => {
 let s=C.record(C.initial('dsa'),choice,{valid:true,correct:false,answer:0},now);
 assert.deepEqual(C.select(bank,s,{mode:'wrong'},now),['q1']);
 assert.deepEqual(C.select(bank,s,{mode:'due'},now),[]);
 assert.deepEqual(C.select(bank,s,{mode:'due'},now+600000),['q1']);
});
check('adaptive queue brings weak chapters forward and respects time budget', () => {
 const extra={...num,id:'q3',chapter:'chapter-01'};
 let s=C.record(C.initial('dsa'),choice,{valid:true,correct:false,answer:0},now);
 assert.deepEqual(C.select([num,extra,choice],s,{minutes:5},now+600000),['q1','q3']);
});
check('AI track and chapter filter are deterministic', () => {
 assert.equal(C.matchesTrack({...num,chapter:'chapter-17'},'sd','ai'),true);
 assert.equal(C.matchesTrack({...num,chapter:'chapter-16'},'sd','ai'),false);
 assert.equal(C.matchesTrack({...num,chapter:'chapter-25'},'dsa','ai'),true);
 assert.deepEqual(C.select(bank,C.initial('dsa'),{chapter:'chapter-02'},now),['q2']);
});
check('diagnostic samples distinct chapters', () => {
 const all=Array.from({length:25},(_,i)=>({...choice,id:'q'+i,chapter:'chapter-'+String(i+1).padStart(2,'0')}));
 const ids=C.select(all,C.initial('dsa'),{mode:'diagnostic'},now);
 assert.equal(ids.length,8);assert.equal(new Set(ids).size,8);
});
check('engineering attempt records score zero and distinguishes assisted passes', () => {
 let s=C.recordWork(C.initial('dsa'),{id:'code-zero',kind:'code',score:0,passed:false},now);
 assert.equal(s.work['code-zero'].score,0);
 s=C.recordWork(s,{id:'code-zero',kind:'code',score:1,passed:true,assisted:true},now);
 assert.equal(C.summary(bank,s,now).projects,0);
 s=C.recordWork(s,{id:'code-zero',kind:'code',score:1,passed:true},now);
 assert.equal(C.summary(bank,s,now).projects,1);
 s=C.recordWork(s,{id:'code-zero',kind:'code',score:.5,passed:false},now);
 assert.equal(C.summary(bank,s,now).projects,0);
 assert.equal(s.work['code-zero'].bestScore,1);
});
check('export and restore preserve schedule, notes, attempts and active question draft', () => {
 let s=C.record(C.initial('dsa'),choice,{valid:true,correct:true,answer:1},now);
 s.notes['c01-example']='O(n) 的反例';
 s.session={ids:['q1','q2'],cursor:1,mode:'daily',started:now,answers:{q1:{correct:true,response:1,assisted:false}},draft:{response:'42',confidence:'sure',hint:true}};
 const restored=C.restore(JSON.parse(JSON.stringify(s)),'dsa',bank);
 assert.equal(restored.cards.q1.due,s.cards.q1.due);assert.equal(restored.notes['c01-example'],s.notes['c01-example']);
 assert.equal(restored.session.cursor,1);assert.equal(restored.session.draft.response,'42');
 assert.equal(restored.session.draft.hint,true);
});
check('wrong course and invalid review state are rejected', () => {
 assert.throws(()=>C.restore(C.initial('sd'),'dsa',bank));
 const s=C.initial('dsa');s.cards.q1={attempts:1,stage:99,due:now,last:now};
 assert.throws(()=>C.restore(s,'dsa',bank));
});
check('course bank covers every chapter with real feedback and valid anchors', () => {
 const count=data.course==='dsa'?25:24, ids=new Set();
 assert(data.questions.length>=count*2);
 for(let n=1;n<=count;n++)assert(data.questions.filter(q=>q.chapter==='chapter-'+String(n).padStart(2,'0')).length>=2);
 for(const q of data.questions){
  assert(!ids.has(q.id),'duplicate '+q.id);ids.add(q.id);
  assert(q.prompt.length>=12);assert(q.explanation.length>=12);assert(q.hint.length>=8);
  assert([1,2,3].includes(q.difficulty));
  const chapter=fs.readFileSync(path.join(__dirname,'../chapters',q.chapter.slice(-2)+'.html'),'utf8');
  assert(chapter.includes('id="'+q.lesson+'"'),q.id+' invalid lesson '+q.lesson);
  if(q.type==='choice'){
   assert(q.choices.length>=3);assert(Number.isInteger(q.answer)&&q.answer>=0&&q.answer<q.choices.length);
   for(const choice of q.choices){assert(choice.text.length>0);assert(choice.feedback.length>=8,q.id);}
  }else{assert.equal(q.type,'number');assert(Number.isFinite(q.answer));}
  assert.equal(C.grade(q,q.answer).correct,true,q.id);
 }
});
check('engineering submissions on different days keep both activities', () => {
 let s=C.initial('dsa');
 s=C.recordWork(s,{id:'code-cache',kind:'code',score:.5,passed:false},now);
 s=C.recordWork(s,{id:'code-cache',kind:'code',score:1,passed:true},now+day);
 assert.equal(s.workHistory.length,2);
 assert.equal(C.summary(bank,s,now+day).activeDays,2);
 const restored=C.restore(JSON.parse(JSON.stringify(s)),'dsa',bank);
 assert.equal(restored.workHistory.length,2);
});
check('option shuffling preserves all original indices and resumes in order', () => {
 const order=C.choiceOrder(4,()=>0);
 assert.notDeepEqual(order,[0,1,2,3]);assert.deepEqual([...order].sort(),[0,1,2,3]);
 const s=C.initial('dsa');s.session={ids:['q1'],cursor:0,answers:{},orders:{q1:[1,0]}};
 assert.deepEqual(C.restore(s,'dsa',bank).session.orders.q1,[1,0]);
});

check('early retries preserve the scheduled 10-minute retrieval; on-time review advances', () => {
 let s=C.record(C.initial('dsa'),choice,{valid:true,correct:false,answer:0},now);
 const due=s.cards.q1.due;
 s=C.record(s,choice,{valid:true,correct:true,answer:1},now+1000);
 assert.equal(s.cards.q1.stage,0);assert.equal(s.cards.q1.due,due);
 assert(!C.select(bank,s,{mode:'daily'},now+2000).includes('q1'));
 assert(C.select(bank,s,{mode:'due'},due).includes('q1'));
 s=C.record(s,choice,{valid:true,correct:true,answer:1},due);
 assert.equal(s.cards.q1.stage,1);assert.equal(s.cards.q1.due,due+day);
 s=C.record(s,choice,{valid:true,correct:true,answer:1},due+day-1000);
 assert.equal(s.cards.q1.stage,1);
 s=C.record(s,choice,{valid:true,correct:true,answer:1},due+day);
 assert.equal(s.cards.q1.stage,2);
});
check('paused practice sessions round-trip with answers, choice order and draft', () => {
 const s=C.initial('dsa');
 s.pausedSessions=[{ids:['q1','q2'],cursor:1,mode:'diagnostic',started:now,answers:{q1:{correct:true,response:1}},orders:{q1:[1,0]},draft:{response:'42',confidence:'sure',hint:true}}];
 const restored=C.restore(JSON.parse(JSON.stringify(s)),'dsa',bank);
 assert.equal(restored.pausedSessions.length,1);
 assert.equal(restored.pausedSessions[0].cursor,1);
 assert.equal(restored.pausedSessions[0].draft.response,'42');
 assert.deepEqual(restored.pausedSessions[0].orders.q1,[1,0]);
 assert.equal(restored.pausedSessions[0].answers.q1.correct,true);
 assert.deepEqual(C.restore({...s,pausedSessions:[{ids:['invalid'],cursor:0}]},'dsa',bank).pausedSessions,[]);
});


check('Principal self-review survives restore without inflating independent engineering work', () => {
 const id='principal-inference-budget-inference-budget-baseline';
 const draft=C.recordWork(C.initial('sd'),{id,kind:'design',score:1,passed:true,assisted:false},now);
 const restored=C.restore(draft,'sd',[]);
 assert.equal(restored.work[id].assessment,'objective-with-self-review');
 assert.equal(restored.workHistory.length,1);
 assert.equal(restored.workHistory[0].assessment,'objective-with-self-review');
 assert.equal(C.workEvidence(restored,[],now).independent,0);
 const withCode=C.recordWork(restored,{id:'design-orders',kind:'design',score:1,passed:true,assisted:false},now+1);
 assert.equal(C.workEvidence(withCode,[],now+1).independent,1);
});

console.log(JSON.stringify({checks,questions:data.questions.length,chapters:new Set(data.questions.map(q=>q.chapter)).size}));
