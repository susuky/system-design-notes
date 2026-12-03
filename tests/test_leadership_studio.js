'use strict';
const assert=require('node:assert/strict');
const core=require('../source/leadership-studio.js');
const data=require('../source/leadership-data.js');
let checks=0;const test=(name,run)=>{run();checks++;console.log('PASS '+name);};
const roundTrip=(state,id)=>core.restore(JSON.parse(JSON.stringify(state)),id);
function submitted(c,state=core.initial(c.id),wrong=false){
 state.choice=c.choices[state.round%3].id;state.message='我的首次承諾 '+state.round;
 state=core.reveal(c,state);
 const lesson=core.lessonRound(c,state),answer=q=>wrong?q.options.find(o=>o.id!==q.answer).id:q.answer;
 state.solo.challenge.reply='我會先確認對方承擔的限制。';state.solo.challenge.answer=answer(lesson.challenge.question);
 state=core.submitChallenge(c,state,11);state=core.startCritique(state);
 state.solo.critique.note='把尚未取得資源的承諾改成有邊界的取證。';
 for(const q of lesson.review.questions)state.solo.critique[q.id]=answer(q);
 state=core.submitCritique(c,state,12);state=core.startRevision(state);
 state.revision='新限制到來後，改變範圍與決策安排。';state.followup='由對應負責人依使用結果重議。';
 state=core.submitRevision(state,13);
 state.solo.transfer.recall='把需要共同決定的成本和結果說清楚。';state.solo.transfer.answer=answer(lesson.transfer.question);state.solo.transfer.reason='我會先處理新情境中的具體限制，再約定觀察。';
 return core.submitTransfer(c,state,14);
}
test('six themes retain their three branches and add eighteen evidence reviews and transfer cases',()=>{
 assert.equal(data.scenarios.length,6);
 for(const c of data.scenarios){
  assert.equal(c.variants.length,3);assert.equal(c.choices.length,3);assert.equal(c.criteria.length,3);
  assert.equal(new Set(c.choices.map(x=>x.event)).size,3);assert.equal(new Set(c.variants.map(x=>x.twist)).size,3);
  assert.equal(c.solo.reviews.length,3);assert.equal(c.solo.transfers.length,3);assert.equal(c.solo.labels.length,3);
  assert.equal(new Set(c.solo.transfers.map(x=>x.context)).size,3);
  for(let i=0;i<3;i++){const r=c.solo.reviews[i];assert.equal(r.proposals.length,2);assert.equal(r.facts.length,3);
   for(const q of [c.solo.challenge.question,...r.questions,c.solo.transfers[i].question]){
    assert.equal(new Set(q.options.map(o=>o.id)).size,q.options.length);assert(q.options.some(o=>o.id===q.answer));
    assert(q.options.every(o=>o.feedback&&o.text));assert(q.reasoning);assert(q.criterion>=0&&q.criterion<3);
   }
  }
 }
});
test('the first decision is committed before the stakeholder response',()=>{
 const c=data.scenarios[0],s=core.initial(c.id);assert.throws(()=>core.reveal(c,s));s.choice=c.choices[0].id;assert.throws(()=>core.reveal(c,s));
 s.message='原始訊息';const next=core.reveal(c,s);assert.equal(next.phase,'revision');assert.equal(next.solo.stage,'challenge');assert.equal(s.first,null);
 next.message='後來改過';assert.equal(next.first.message,'原始訊息');assert.deepEqual(core.reveal(c,next),next);
});
test('each original choice still changes the simulated consequence',()=>{
 for(const c of data.scenarios){const events=c.choices.map(choice=>core.outcome(c,core.reveal(c,{...core.initial(c.id),choice:choice.id,message:'提案'})).event);assert.equal(new Set(events).size,3);}
});
test('steps require their own submitted evidence and cannot be skipped to completion',()=>{
 const c=data.scenarios[1];let s=core.reveal(c,{...core.initial(c.id),choice:c.choices[0].id,message:'先定判準'});
 assert.throws(()=>core.startCritique(s));assert.throws(()=>core.startRevision(s));assert.throws(()=>core.submitRevision(s));assert.throws(()=>core.finish(c,s));
 s.solo.challenge.reply='';s.solo.challenge.answer=c.solo.challenge.question.answer;assert.throws(()=>core.submitChallenge(c,s));
 s.solo.challenge.reply='請你提出退款反例。';s=core.submitChallenge(c,s);s=core.startCritique(s);
 s.solo.critique.note='改寫提案';s.solo.critique.verdict='not-an-option';assert.throws(()=>core.submitCritique(c,s));
});
test('all eighteen cases restore each active step and finish without peer review',()=>{
 for(const c of data.scenarios)for(let round=0;round<3;round++){
  let s=core.reveal(c,{...core.initial(c.id,round),choice:c.choices[round].id,message:'首次決定'}),r=core.lessonRound(c,s);
  assert.deepEqual(roundTrip(s,c.id),s);
  s.solo.challenge.reply='回應追問';s.solo.challenge.answer=r.challenge.question.answer;s=core.submitChallenge(c,s,1);assert.deepEqual(roundTrip(s,c.id),s);assert.equal(core.progress(s,c.id).completedSteps,2);
  s=core.startCritique(roundTrip(s,c.id));s.solo.critique.note='指出具體承諾';for(const q of r.review.questions)s.solo.critique[q.id]=q.answer;
  s=core.submitCritique(c,s,2);assert.deepEqual(roundTrip(s,c.id),s);assert.equal(core.progress(s,c.id).completedSteps,3);
  s=core.startRevision(s);s.revision='依新限制改範圍';s.followup='說清責任與觀察';assert.deepEqual(roundTrip(s,c.id),s);
  s=core.submitRevision(s,3);assert.equal(core.progress(s,c.id).completedSteps,4);assert.deepEqual(roundTrip(s,c.id),s);
  s.solo.transfer.recall='先取回原則';s.solo.transfer.answer=r.transfer.question.answer;s.solo.transfer.reason='再回應新案例';s=core.submitTransfer(c,s,4);
  assert.deepEqual(roundTrip(s,c.id),s);s=core.finish(c,s,5);assert.deepEqual(roundTrip(s,c.id),s);
  const p=core.progress(s,c.id);assert(p.currentDone);assert.equal(p.completedRounds,1);assert.equal(p.completedSteps,5);assert.equal(p.lastCompletedAt,5);
  assert.deepEqual(p.criteria.map(x=>[x.answered,x.matched]),[[1,1],[2,2],[1,1]]);
 }
});
test('first submitted judgments stay fixed after feedback and repeated submits',()=>{
 const c=data.scenarios[2];let s=core.reveal(c,{...core.initial(c.id),choice:c.choices[0].id,message:'提案'});
 const q=c.solo.challenge.question,wrong=q.options.find(o=>o.id!==q.answer).id;s.solo.challenge.reply='原先回覆';s.solo.challenge.answer=wrong;s=core.submitChallenge(c,s,1);
 s.solo.challenge.reply='看到回饋後修改';s.solo.challenge.answer=q.answer;s=core.submitChallenge(c,s,2);
 assert.equal(s.solo.challenge.locked.reply,'原先回覆');assert.equal(s.solo.challenge.locked.answer,wrong);assert.equal(s.solo.challenge.locked.at,1);
 assert.equal(core.progress(s,c.id).criteria[0].matched,0);
});
test('a wrong first judgment can finish learning while its exact feedback remains visible',()=>{
 for(const c of data.scenarios){const s=core.finish(c,submitted(c,core.initial(c.id),true),20),p=core.progress(s,c.id);assert(p.currentDone);assert.equal(p.completedRounds,1);assert.equal(p.criteria.reduce((sum,x)=>sum+x.matched,0),0);assert(core.artifact(c,s).includes('首次選擇：'));assert(core.artifact(c,s).includes(c.solo.challenge.question.reasoning));}
});
test('completion is idempotent and starting another condition retains finished history',()=>{
 const c=data.scenarios[3];let s=core.finish(c,submitted(c),50),first=JSON.stringify(s.attempts[0]);
 s=core.finish(c,s,51);assert.equal(s.attempts.length,1);assert.equal(s.attempts[0].at,50);
 const next=core.nextRound(s);assert.equal(next.round,1);assert.equal(next.phase,'proposal');assert.equal(next.solo.stage,'proposal');assert.equal(JSON.stringify(next.attempts[0]),first);
 assert.equal(core.progress(next,c.id).completedRounds,1);assert.equal(core.progress(next,c.id).completedSteps,0);
});
test('all three rounds keep independent first answers and distinct transfer work',()=>{
 for(const c of data.scenarios){let s=core.initial(c.id);for(let i=0;i<3;i++){s=core.finish(c,submitted(c,s,i%2===1),100+i);if(i<2)s=core.nextRound(s);}assert.equal(core.progress(s,c.id).completedRounds,3);assert.equal(new Set(s.attempts.map(a=>a.round)).size,3);assert(s.attempts[0].first.message.endsWith('0'));assert(s.attempts[1].first.message.endsWith('1'));}
});
test('legacy completed and unfinished drafts preserve their original messages and revisions',()=>{
 const c=data.scenarios[4],legacy={version:1,checkpoint:c.id,round:0,phase:'done',choice:c.choices[0].id,message:'舊訊息',revision:'舊修訂',followup:'舊交接',usedExample:true,first:{choice:c.choices[0].id,message:'舊首次決定',round:0},attempts:[]};
 legacy.attempts.push({round:0,first:{...legacy.first},revision:legacy.revision,followup:legacy.followup,usedExample:true,at:10});
 const done=core.restore(legacy,c.id);assert.equal(done.solo.stage,'legacy');assert.equal(core.progress(done,c.id).completedRounds,0);assert.deepEqual(done.attempts,legacy.attempts);assert(core.exportPractice(data.project,c.id,done).includes('舊首次決定'));
 const resume=core.restore({...legacy,phase:'revision'},c.id);assert.equal(resume.solo.stage,'challenge');assert.equal(resume.revision,'舊修訂');assert.equal(resume.followup,'舊交接');assert.equal(core.nextRound(done).attempts.length,1);
});
test('free writing is retained without keyword or length-based judgments',()=>{
 const c=data.scenarios[5],short=submitted(c),long=roundTrip(short,c.id);
 short.first.message='x';long.first.message='清楚責任 承擔風險 主任工程師 '.repeat(100);
 assert.deepEqual(core.progress(short,c.id).criteria,core.progress(long,c.id).criteria);
 assert(core.artifact(c,short).includes('\nx\n'));assert(core.artifact(c,long).includes(long.first.message));
});
test('the exported artifact carries committed reply, critique, revision, retrieval and worked reasoning',()=>{
 const c=data.scenarios[0],s=core.finish(c,submitted(c),90),text=core.artifact(c,s);
 for(const value of [s.first.message,s.solo.challenge.locked.reply,s.solo.critique.locked.note,s.solo.revision.revision,s.solo.revision.followup,s.solo.transfer.locked.recall,s.solo.transfer.locked.reason,c.solo.transfers[0].context,c.solo.transfers[0].question.reasoning])assert(text.includes(value));
 const exported=core.exportPractice(data.project,c.id,s);assert(exported.includes(text));assert.equal(core.exportPractice('other',c.id,s),'');
});
console.log(checks+' leadership behavior checks passed');

