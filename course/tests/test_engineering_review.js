'use strict';
const assert=require('node:assert/strict');
const E=require('../source/engineering-path.js');
const proof={procedure:'python tests/test_runtime.py --seed 17',observation:'兩個執行緒各增量一次，觀察值由 1 修正為 2。',decision:'以鎖保護臨界區；若吞吐不足改比較分片計數。'};
const now=1700000000000,course='sd';let groups=0;
const definition={id:'handoff',title:'讓另一人做決定',deliverable:'授權與回應',criteria:['說明決策邊界','另一人能獨立操作'],reviewChallenges:[{prompt:'你明天休假，客戶要求提前切流。',questions:['哪些決策可由對方直接做？'],application:'觀察另一人如何接手與驗證結果。'}]};
const modules=[{id:'leadership',title:'工程領導',checkpoints:[definition,{id:'next',criteria:['下一項']}],exercises:[]}];
function test(name,run){run();groups++;console.log('PASS '+name);}
function state(){const result=E.initial(course,modules);result.projects.leadership={checkpoints:{handoff:E.complete({...E.checkpoint({},definition),artifact:'先試點，超出門檻即暫停。',evidence:proof,checks:[true,true]},now)},exercises:{}};return result;}
function packet(overrides={}){return {format:'engineering-feedback',version:2,course,project:'leadership',checkpoint:'handoff',artifact:'先試點，超出門檻即暫停。',submittedAt:now,reviewer:'Lin',comment:'將切流權限寫入交接。',verdict:'ready',evaluation:definition.criteria.map(criterion=>({criterion,level:2,evidence:'接手者依文件完成試點，解釋了暫停門檻。'})),defense:{prompt:'客戶要求明天擴大。',response:'保持試點，先驗證一個完整結算週期。',observation:'能回應期限變動並說明代價。'},application:{setting:'simulation',observation:'接手者先確認退款 cohort。',nextStep:'週五由 Lin 重演高風險切流。'},at:now+1,...overrides};}
test('criterion review rejects incomplete evidence and unsupported ready verdicts',()=>{
  for(const override of [{evaluation:[]},{evaluation:[{criterion:definition.criteria[0],level:1,evidence:'靠提示'},packet().evaluation[1]]},{evaluation:[{criterion:'另一個版本',level:3,evidence:'有輸出'},packet().evaluation[1]]},{defense:{prompt:'變更',response:'',observation:'尚未回應'}},{application:null}])assert.throws(()=>E.receiveFeedback(state(),packet(override),course,modules,now+2));
  const revision=packet({verdict:'revise',evaluation:definition.criteria.map(criterion=>({criterion,level:1,evidence:'需要提醒檢查回退條件。'}))});assert.equal(E.receiveFeedback(state(),revision,course,modules,now+2).current,true);
});
test('all rubric levels and explicit application contexts retain their meaning',()=>{
  for(const level of [0,1,2,3]){const s=state();E.receiveFeedback(s,packet({verdict:level<2?'revise':'ready',evaluation:definition.criteria.map(criterion=>({criterion,level,evidence:'現場操作與說明'}))}),course,modules,now+2);assert.equal(s.projects.leadership.checkpoints.handoff.feedback[0].evaluation[0].level,level);}
  for(const setting of ['simulation','project','workplace'])assert.equal(E.receiveFeedback(state(),packet({application:{setting,observation:'觀察',nextStep:'下週回看'}}),course,modules,now+2).current,true);
  assert.throws(()=>E.receiveFeedback(state(),packet({application:{setting:'certified',observation:'觀察',nextStep:'下週'}}),course,modules,now+2));
});
test('review evidence survives progress export, import and repeated merge',()=>{
  const s=state();E.receiveFeedback(s,packet(),course,modules,now+2);const restored=E.restore(JSON.parse(JSON.stringify(s)),course,modules),row=restored.projects.leadership.checkpoints.handoff;
  assert.deepEqual(row.feedback[0].evaluation,packet().evaluation);assert.deepEqual(row.feedback[0].defense,packet().defense);assert.deepEqual(row.feedback[0].application,packet().application);assert.deepEqual(E.merge(restored,restored,course,modules),restored);
});
test('old reviews stay with their artifact and criterion feedback cannot promote a revision',()=>{
  const s=state();E.receiveFeedback(s,packet(),course,modules,now+2);const current=s.projects.leadership.checkpoints.handoff;s.projects.leadership.checkpoints.handoff=E.updateCheckpoint(current,{artifact:'改成先完成退款驗證。'},now+3);
  assert.equal(E.latestFeedback(s.projects.leadership.checkpoints.handoff),null);assert.equal(s.projects.leadership.checkpoints.handoff.feedback[0].evaluation.length,2);
  E.receiveFeedback(s,packet({at:now+4}),course,modules,now+4);assert.equal(E.matchingFeedback(s.projects.leadership.checkpoints.handoff).length,0);
});
test('revision is the next project action and a newer ready review resolves it',()=>{
  const s=state();E.receiveFeedback(s,packet({verdict:'revise'}),course,modules,now+2);assert.equal(E.nextAction(s,modules,now+3).kind,'revise');assert.equal(E.nextAction(s,modules,now+3).checkpoint.id,'handoff');
  E.receiveFeedback(s,packet({at:now+4,comment:'修訂已於答辯驗證。'}),course,modules,now+4);assert.equal(E.latestFeedback(s.projects.leadership.checkpoints.handoff).verdict,'ready');assert.equal(E.nextAction(s,modules,now+5).checkpoint.id,'next');
});
test('existing version-one feedback remains readable and importable',()=>{
  const s=state(),p=packet({version:1});delete p.evaluation;delete p.defense;delete p.application;E.receiveFeedback(s,p,course,modules,now+2);
  const r=E.restore(s,course,modules).projects.leadership.checkpoints.handoff;assert.equal(r.feedback[0].version,1);assert.equal(E.latestFeedback(r).verdict,'ready');
});
test('scenario practice merges separately from the submitted artifact and later reviews',()=>{
  const a=state(),b=state();a.projects.leadership.checkpoints.handoff=E.updateCheckpoint(a.projects.leadership.checkpoints.handoff,{practice:{round:2,choices:['listen'],messages:['先問採用成本。']},practiceAt:now+20},now+20);
  E.receiveFeedback(b,packet({at:now+30}),course,modules,now+30);const combined=E.merge(a,b,course,modules),row=combined.projects.leadership.checkpoints.handoff;
  assert.deepEqual(row.practice,a.projects.leadership.checkpoints.handoff.practice);assert.equal(row.feedback.length,1);assert.equal(row.completedAt,now);assert.deepEqual(E.merge(b,a,course,modules),combined);
  const reset=E.restore(combined,course,modules);reset.projects.leadership.checkpoints.handoff=E.updateCheckpoint(row,{practice:null,practiceAt:now+40},now+40);assert.equal(E.merge(combined,reset,course,modules).projects.leadership.checkpoints.handoff.practice,null);
});
test('offline review page contains useful challenge and rubric fields and escapes submitted work',()=>{
  const row={...state().projects.leadership.checkpoints.handoff,artifact:'<script>globalThis.pwned=true</script> & "quotes"'};
  const html=E.reviewPage(course,modules[0],definition,row);
  assert.equal((html.match(/<script>/g)||[]).length,1);assert.equal((html.match(/<\/script>/g)||[]).length,1);assert(html.includes('&lt;script&gt;globalThis.pwned=true&lt;/script&gt;'));assert(html.includes('id="level-0"'));assert(html.includes('id="defense-response"'));assert(html.includes('id="application-observation"'));assert(html.includes('你明天休假'));
});
test('markdown feedback preserves criterion evidence, defense and adoption result',()=>{
  const markdown=E.feedbackMarkdown(packet()).join('\n');assert(markdown.includes('獨立完成並解釋'));assert(markdown.includes(packet().defense.response));assert(markdown.includes('角色扮演'));assert(markdown.includes(packet().application.nextStep));
});
console.log(JSON.stringify({suite:'engineering-review',groups}));
