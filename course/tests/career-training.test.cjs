const test = require('node:test');
const assert = require('node:assert/strict');
const c = require('../source/career-training.js');
const work = {artifact:'project/v1',command:'python run.py --target learner --milestone 1',result:'4/4 checks; duplicate cost remained 100',decision:'Reject conflicting IDs; preserve the old record.',english:'The old event is preserved; a new payload fails.',changedResult:'Changed cost from 100 to 101: ValueError, row count 1.'};
function submitted(){return c.submit(c.updateWork(c.initial('sd'),'contract',work,100),'contract',200);}
function packet(){return c.reviewPacket(submitted(),'contract');}
function assessment(){return {status:'reviewed',verdict:'ready',criteria:[1,2,3].map(n=>({id:`c${n}`,score:2,evidence:`test evidence ${n}`,feedback:`observed result ${n}`})),challenge:'cost 101 instead of 100',summary:'Replayed conflict and explained preserved record.',defense:{status:'passed',evidence:'Predicted ValueError; observed 1 row.',feedback:'Explained the transaction boundary.'}};}
function dialogue(p,a){return {sessions:[{review:p,turns:[{role:'assistant',source:'ai',content:'review',at:300,assessment:a}]}]};}

test('four roles reuse six real project steps; five levels change required evidence',()=>{
  assert.equal(c.roles.length,4);assert.equal(c.levels.length,5);assert.equal(c.milestones.length,6);
  for(const role of c.roles){assert.equal(role.links.length,6);for(const l of role.links){assert.ok(l.project);assert.ok(l.step);}}
  let s=c.initial();s.level='principal';assert.match(c.criteriaFor(s,'contract')[2],/接班/);
});
test('first next action is concrete and free; no AI review lock after submission',()=>{
  assert.equal(c.nextAction(c.initial(),'sd',100).id,'contract');
  assert.equal(c.nextAction(submitted(),'sd',201).id,'durability');
});
test('submission requires actual changed condition and English response',()=>{
  let s=c.updateWork(c.initial(),'contract',{...work,changedResult:''},100);
  assert.throws(()=>c.submit(s,'contract',200),/改題/);
  assert.equal(c.progress(submitted()).submitted,1);assert.equal(c.progress(submitted()).reviewed,0);
});
test('editing a submitted work archives the original and invalidates its report/self-review',()=>{
  let s=submitted();s=c.setSelf(s,'contract',0,'case 1 output',210);
  s=c.updateWork(s,'contract',{result:'New result'},220);
  const r=s.rows['swe:contract'];assert.equal(r.revision,2);assert.equal(r.submittedAt,0);
  assert.equal(r.history[0].work.result,work.result);assert.equal(r.self.length,0);assert.equal(r.report,null);
});
test('switching a role keeps the previous work',()=>{
  let s=submitted();s.role='native';s=c.updateWork(s,'contract',{artifact:'native/v1'},300);
  assert.equal(s.rows['swe:contract'].work.artifact,'project/v1');assert.equal(s.rows['native:contract'].work.artifact,'native/v1');
});
test('merge preserves competing draft as exportable history',()=>{
  let a=c.updateWork(c.initial(),'contract',{artifact:'A'},100),b=c.updateWork(c.initial(),'contract',{artifact:'B'},101);
  const m=c.merge(a,b);assert.equal(m.rows['swe:contract'].work.artifact,'B');
  assert.equal(m.rows['swe:contract'].history[0].work.artifact,'A');
  const retained=c.exportMarkdown(m).match(/### 保留版本 1\n([\s\S]*?)(?=\n## |\n# |$)/);
  assert.ok(retained,'the competing draft must have its own retained-version section');
  assert.match(retained[1],/### 作品與版本\n\nA\n/);
  assert.doesNotMatch(retained[1],/### 作品與版本\n\nB\n/);
  assert.equal(c.merge(m,b).rows['swe:contract'].history.length,1);
});
test('restore accepts only known keys and valid types',()=>{
  const s=c.restore({role:'x',level:'bogus',selected:'no',months:100,rows:{'swe:contract':{work:{artifact:123},self:[null],revision:0}}});
  assert.equal(s.role,'swe');assert.equal(s.level,'junior');assert.equal(s.months,6);assert.equal(s.rows['swe:contract'].work.artifact,'');
});
test('reports must be learner reports with all cumulative checks and consistent results',()=>{
  const checks=c.labChecks[0].map(id=>({id,passed:true,detail:'observed'}));
  const r={format:'career-lab-report',version:1,target:'learner',milestone:1,passed:true,checks};
  assert.equal(c.validateReport(r,'contract').passed,true);
  assert.throws(()=>c.validateReport({...r,target:'reference'},'contract'));
  assert.throws(()=>c.validateReport({...r,checks:checks.slice(1)},'contract'));
  assert.throws(()=>c.validateReport({...r,passed:false},'contract'));
  assert.throws(()=>c.validateReport(r,'durability'));
});
test('free self-review never creates an AI reviewed claim',()=>{
  let s=submitted();for(let i=0;i<3;i++)s=c.setSelf(s,'contract',i,`evidence ${i}`,210+i);
  assert.equal(c.progress(s).self,1);assert.equal(c.progress(s).reviewed,0);assert.equal(c.checkpointState(s.rows['swe:contract']),'已提交 · 自評完成');
});
test('review packet names its purpose and fixes submitted level',()=>{
  let s=submitted();s.level='principal';const p=c.reviewPacket(s,'contract');
  assert.equal(p.stage,'career-swe-contract');assert.equal(p.purpose,'career-training');assert.equal(p.level,'junior');assert.deepEqual(p.criterionIds,['c1','c2','c3']);
});
test('only complete provider assessment with observed defense is reviewed',()=>{
  const p=packet(),a=assessment();assert.ok(c.feedbackFor(submitted(),'contract',dialogue(p,a)));
  for(const invalid of [{...a,status:'needs_evidence'},{...a,criteria:a.criteria.slice(1)},{...a,criteria:[a.criteria[0],a.criteria[0],a.criteria[2]]},{...a,defense:{status:'pending',feedback:'answer next'}},{...a,criteria:a.criteria.map((v,i)=>i? v:{...v,evidence:''})}])assert.equal(c.feedbackFor(submitted(),'contract',dialogue(p,invalid)),null);
});
test('generic AI content, old submission and modified work do not count as reviewed',()=>{
  const s=submitted(),p=packet(),a=assessment();
  assert.equal(c.feedbackFor(s,'contract',dialogue(p,null)),null);
  assert.equal(c.feedbackFor(s,'contract',dialogue({...p,submittedAt:199},a)),null);
  assert.equal(c.feedbackFor(s,'contract',dialogue({...p,work:{...p.work,result:'different'}},a)),null);
  assert.equal(c.feedbackFor(c.updateWork(s,'contract',{result:'new'},400),'contract',dialogue(p,a)),null);
});
test('assessment revises when a criterion is below independent performance',()=>{
  const a=assessment();a.criteria[0].score=1;assert.equal(c.assessmentFor(packet(),a),null);
  a.verdict='revise';a.defense.status='revise';assert.ok(c.assessmentFor(packet(),a));
});
test('interview follows the actual previous answer and stores the transcript',()=>{
  let s=c.answerInterview(c.initial(),'contract','I made it faster.',100);
  assert.match(c.interviewQuestion(s,'contract'),/measured value/);
  s=c.answerInterview(s,'contract','It always takes 1 ms.',200);
  assert.match(c.interviewQuestion(s,'contract'),/counterexample/);
  s=c.answerInterview(s,'contract','A 5 ms deadline can fail under overload.',300);
  assert.notEqual(c.interviewQuestion(s,'contract'),c.milestones[0].english);
  assert.match(c.exportMarkdown(s),/It always takes 1 ms/);
});
test('all milestone reports use exact distinct check IDs',()=>{
  const ids=c.labChecks.flat();assert.equal(ids.length,23);assert.equal(new Set(ids).size,23);
});

test('interview answer becomes versioned English evidence',()=>{const s=c.answerInterview(submitted(),'contract','The 101 cost is rejected; 1 row remains.',400),r=s.rows['swe:contract'];assert.equal(r.revision,2);assert.equal(r.submittedAt,0);assert.match(r.work.english,/101 cost/);assert.equal(r.history[0].work.english,work.english);});


test('revision history and portfolio preserve the complete original learner report',()=>{
 const report={format:'career-lab-report',version:1,target:'learner',milestone:1,passed:true,environment:'Python fixture 3.x',command:'python run.py --target learner --milestone 1',checks:c.labChecks[0].map(id=>({id,passed:true,detail:'observed '+id}))};
 let s=c.importReport(submitted(),'contract',report,210);s=c.updateWork(s,'contract',{result:'Next version'},220);
 assert.deepEqual(s.rows['swe:contract'].history[0].report.data,report);
 const restored=c.restore(JSON.parse(JSON.stringify(s)));assert.deepEqual(restored.rows['swe:contract'].history[0].report.data,report);
 assert.match(c.exportMarkdown(s),/observed duplicate-conflict/);assert.match(c.exportMarkdown(s),/Python fixture 3.x/);
});
test('resubmission is stable; changing assessed level creates a distinct version',()=>{
 const first=submitted(),again=c.submit(first,'contract',300);assert.equal(again.rows['swe:contract'].submittedAt,200);
 again.level='principal';const higher=c.submit(again,'contract',400),r=higher.rows['swe:contract'];
 assert.equal(r.revision,2);assert.equal(r.level,'principal');assert.equal(r.history[0].level,'junior');assert.equal(r.history[0].submittedAt,200);
});
test('selected source is optional, versioned, and included in the AI packet',()=>{
 let s=c.updateWork(submitted(),'contract',{evidence:'### learner.py\nassert cost == 100'},300);
 assert.equal(s.rows['swe:contract'].revision,2);s=c.submit(s,'contract',400);
 assert.match(c.reviewPacket(s,'contract').work.evidence,/assert cost == 100/);
});
