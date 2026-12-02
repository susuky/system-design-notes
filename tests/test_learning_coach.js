'use strict';
const assert=require('node:assert/strict'),C=require('../source/training-core.js'),T=require('../source/progress-transfer.js');
const data=require('../source/practice-data.js'),course=data.course,day=C.DAY,now=new Date(2026,11,2,12).getTime();
let checks=0;function test(name,fn){fn();checks++;console.log('PASS '+name);}
const bank=[{id:'qa',chapter:'chapter-01',type:'number',answer:1},{id:'qb',chapter:'chapter-25',type:'number',answer:2}];
const task=(id,chapter,extra={})=>({id,title:id,chapter,chapters:[chapter],minutes:20,kind:'code',...extra});
const tasks=[task('code-base','chapter-01'),task('code-variant','chapter-01',{transferOf:'code-base'}),task('code-ai','chapter-25')];
const record=(s,id,when,passed=true,assisted=false)=>C.recordWork(s,{id,kind:id.startsWith('code-')?'code':'design',score:passed?1:.4,passed,assisted,chapter:'chapter-01'},when);
test('architecture attempts survive save, reload and progress merge',()=>{
 let a=record(C.initial(course),'architecture-rag',now),b=record(C.initial(course),'design-rag',now+1);
 const round=C.restore(JSON.parse(JSON.stringify(a)),course,bank);
 assert(round.work['architecture-rag']);assert.equal(round.workHistory.length,1);
 const merged=T.training(round,b,C,bank);assert(merged.work['architecture-rag']);assert(merged.work['design-rag']);
 assert.equal(merged.workHistory.length,2);
});
test('exploring a failing alternative preserves earned independent evidence and the latest failure',()=>{
 let s=record(C.initial(course),'code-base',now);s=record(s,'code-base',now+1,false);
 const e=C.workEvidence(s,tasks,now+2);assert.equal(e.independent,1);assert.equal(e.rows[0].latest.passed,false);
 assert.equal(e.rows[0].firstIndependent,now);
});
test('assisted retries preserve past independent evidence without awarding a spaced pass',()=>{
 let s=record(C.initial(course),'code-base',now);s=record(s,'code-base',now+8*day,true,true);
 const e=C.workEvidence(s,tasks,now+9*day);assert.equal(e.independent,1);assert.equal(e.revisited,0);
 assert.equal(e.rows[0].latest.assisted,true);
});
test('a week-later independent result earns a revisit while same-day repeats do not',()=>{
 let s=record(C.initial(course),'code-base',now);
 for(const t of [now+100,now+day,now+7*day-1])s=record(s,'code-base',t);
 assert.equal(C.workEvidence(s,tasks,now+7*day).revisited,0);
 s=record(s,'code-base',now+7*day);assert.equal(C.workEvidence(s,tasks,now+8*day).revisited,1);
});
test('a transfer requires independent success on both base and extension in order',()=>{
 let s=record(C.initial(course),'code-base',now,true,true);s=record(s,'code-variant',now+1);
 assert.equal(C.workEvidence(s,tasks,now+2).transferred,0);
 s=record(s,'code-base',now+2);assert.equal(C.workEvidence(s,tasks,now+3).transferred,0);
 s=record(s,'code-variant',now+4);assert.equal(C.workEvidence(s,tasks,now+5).transferred,1);
});
test('first assisted then independent is a visible learning transition',()=>{
 let s=record(C.initial(course),'code-base',now,true,true);s=record(s,'code-base',now+day);
 assert.equal(C.workEvidence(s,tasks,now+2*day).assistedToIndependent,1);
});
test('daily recommendations continue a failed task before unrelated new ones',()=>{
 let s=record(C.initial('dsa'),'code-ai',now,false);
 assert.equal(C.recommendWork(tasks,s,bank,{},now+1).id,'code-ai');
});
test('daily recommendations respect the AI track despite out-of-track failures',()=>{
 let s=record(C.initial('dsa'),'code-base',now,false);s.settings.track='ai';
 assert.equal(C.recommendWork(tasks,s,bank,{},now+1).id,'code-ai');
});
test('a completed lesson leads to a real task in the same chapter',()=>{
 const s=C.initial('dsa');
 assert.equal(C.recommendWork(tasks,s,bank,{chapters:['chapter-25']},now).id,'code-ai');
});
test('earned base recommends an unseen extension',()=>{
 const s=record(C.initial('dsa'),'code-base',now);
 assert.equal(C.recommendWork(tasks,s,bank,{},now+1).id,'code-variant');
});
test('independent work comes back after a week for retrieval',()=>{
 const s=record(C.initial('dsa'),'code-base',now);
 const next=C.recommendWork(tasks,s,bank,{},now+8*day);assert.equal(next.id,'code-base');assert.equal(next.revisit,true);
});
test('scoped quiz metrics exclude answers from other tracks',()=>{
 let s=C.record(C.initial(course),bank[0],{valid:true,correct:false,answer:0},now);
 s=C.record(s,bank[1],{valid:true,correct:true,answer:2},now);
 const result=C.summary([bank[1]],s,now);assert.equal(result.practiced,1);assert.equal(result.accuracy,100);assert.equal(result.repair,0);
});
test('overdue retention has the same earned count in summary and chapter views',()=>{
 let s=C.initial(course);for(const t of [now,now+day,now+4*day])s=C.record(s,bank[0],{valid:true,correct:true,answer:1},t);
 assert(C.retained(s.cards.qa));assert.equal(C.status(s.cards.qa,now+20*day),'due');assert.equal(C.summary(bank,s,now+20*day).retained,1);
});
test('unsubmitted drafts create no independent achievement',()=>{assert.equal(C.workEvidence(C.initial(course),tasks,now).independent,0);});
test('merging design notes preserves both devices without changing the newer architecture',()=>{
 const a={drafts:{chat:{updatedAt:10,notes:'依序號去重',reasoning:{requirements:'離線七天',decisions:'依序號去重'},architecture:{nodes:['old']}}}};
 const b={drafts:{chat:{updatedAt:20,notes:'保留游標',reasoning:{estimate:'每秒一萬筆',decisions:'保留游標'},architecture:{nodes:['new']}}}};
 const result=T.workshop(a,b),draft=result.drafts.chat;
 assert.equal(draft.reasoning.requirements,'離線七天');assert.equal(draft.reasoning.estimate,'每秒一萬筆');
 assert(draft.reasoning.decisions.includes('依序號去重'));assert(draft.reasoning.decisions.includes('保留游標'));
 assert.deepEqual(draft.architecture.nodes,['new']);
 assert.equal(T.workshop(result,b).drafts.chat.reasoning.decisions,draft.reasoning.decisions);
});
console.log(JSON.stringify({course,checks}));
