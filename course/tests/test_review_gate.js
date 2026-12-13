'use strict';
const assert=require('node:assert/strict');
const E=require('../source/engineering-path.js'),G=require('../source/growth-path.js'),T=require('../source/training-evidence.js');
const definition={id:'counter',title:'Counter',criteria:['reproduce the race','repair and explain the invariant']};
const moduleDefinition={id:'runtime',title:'Runtime',checkpoints:[definition],exercises:[]},modules=[moduleDefinition];
const row=()=>({...E.checkpoint({},definition),artifact:'counter.py plus run-17.log',checks:[true,true],completedAt:100,feedback:[]});
const structured=()=>({version:2,reviewer:'Peer',comment:'Replayed the race and the repair.',verdict:'ready',artifact:row().artifact,submittedAt:100,at:200,
 evaluation:definition.criteria.map(criterion=>({criterion,level:2,evidence:'run-17.log: before=1, after=2; the lock protects both operations.'})),
 defense:{prompt:'Increase concurrency from 2 to 8 workers.',response:'Repeat the barrier schedule and measure lock wait.',observation:'The learner reproduced all schedules and explained the bottleneck.'}});
const state=()=>{const s=E.initial('dsa',modules);s.projects.runtime={checkpoints:{counter:row()},exercises:{}};return s;};
let groups=0;function test(name,fn){fn();groups++;console.log('PASS '+name);}
test('legacy ready comments stay readable and cannot award a formal review',()=>{
 const s=state(),legacy={format:'engineering-feedback',version:1,course:'dsa',project:'runtime',checkpoint:'counter',reviewer:'Earlier peer',comment:'Please keep this old comment.',verdict:'ready',artifact:row().artifact,submittedAt:100};
 assert.equal(E.receiveFeedback(s,legacy,'dsa',modules,200).current,true);
 const saved=E.restore(s,'dsa',modules).projects.runtime.checkpoints.counter;
 assert.equal(saved.feedback[0].comment,legacy.comment);assert.equal(E.latestFeedback(saved).verdict,'ready');assert.equal(E.reviewEvidence(saved,definition).ready,false);assert.equal(G.checkpointStatus(saved,definition).kind,'submitted');assert.equal(G.checkpointStatus(saved).needsRubric,true);
});
test('a version-two label without observations and changed-constraint defense never passes',()=>{
 for(const changes of [{evaluation:[]},{evaluation:{}},{defense:null},{defense:{prompt:'New load',response:'',observation:'Observed'}},{comment:''},{reviewer:''},{evaluation:structured().evaluation.slice(0,1)}]){
  const saved={...row(),feedback:[{...structured(),...changes}]};assert.equal(E.reviewEvidence(saved,definition).ready,false);assert.equal(G.checkpointStatus(saved,definition).kind,'submitted');
 }
});
test('formal review uses the exact criterion and requires independent rubric levels',()=>{
 const good={...row(),feedback:[structured()]};assert.equal(E.reviewEvidence(good,definition).ready,true);assert.equal(G.checkpointStatus(good,definition).kind,'reviewed');
 for(const changes of [{criterion:'unrelated criterion'},{level:1},{evidence:''}]){const feedback=structured();feedback.evaluation[0]={...feedback.evaluation[0],...changes};assert.equal(E.reviewEvidence({...row(),feedback:[feedback]},definition).ready,false);}
});
test('stored full rubric evidence remains valid when an older serializer omitted packet version',()=>{
 const full=structured();delete full.version;const s=state();s.projects.runtime.checkpoints.counter.feedback=[full];
 const restored=E.restore(s,'dsa',modules).projects.runtime.checkpoints.counter;
 assert.deepEqual(restored.feedback[0].evaluation,full.evaluation);assert.deepEqual(restored.feedback[0].defense,full.defense);assert.equal(E.reviewEvidence(restored,definition).ready,true);assert.equal(G.checkpointStatus(restored,definition).kind,'reviewed');
});
test('adoption checkpoints require actual handover observations where specified',()=>{
 const required={...moduleDefinition,reviewChallenges:[{prompt:'Hand over the rollout.',application:'Observe another person operating it.'}]};
 const saved={...row(),feedback:[structured()]};assert.equal(E.reviewEvidence(saved,definition,required).ready,false);
 saved.feedback[0].application={setting:'project',observation:'Another engineer paused rollout at the threshold.',nextStep:'Repeat the drill next Friday.'};assert.equal(E.reviewEvidence(saved,definition,required).ready,true);
 saved.feedback[0].application.observation='';assert.equal(E.reviewEvidence(saved,definition,required).ready,false);
});
test('current artifact and submission identity remain mandatory',()=>{
 const saved={...row(),feedback:[structured()]};for(const changed of [{artifact:'new version'},{completedAt:101},{completedAt:0}])assert.equal(E.reviewEvidence({...saved,...changed},definition).ready,false);
 const edit=E.updateCheckpoint(saved,{evidence:{procedure:'new command',observation:'new result',decision:'new tradeoff'}},300);assert.equal(E.reviewEvidence(edit,definition).ready,false);assert.equal(edit.feedback.length,1);
});
const data={stages:()=>[{tasks:[{course:'dsa',project:'runtime',step:'counter',label:'Counter'}]}],projectSteps:{dsa:{runtime:[definition]}}};
test('stage evidence independently refuses a legacy ready comment even with an overoptimistic classifier',()=>{
 const legacy={...structured(),version:1};delete legacy.evaluation;delete legacy.defense;
 const result=T.stageEvidence({role:'swe',level:0},data,()=>({...row(),feedback:[legacy]}),()=>({kind:'reviewed',label:'old UI status'}),{dsa:[],sd:[]},300);
 assert.equal(result.reviewed,0);assert.equal(result.submitted,1);assert.equal(result.ready,false);
});
test('complete current criterion evidence can satisfy the review part of a stage',()=>{
 const result=T.stageEvidence({role:'swe',level:0},data,()=>({...row(),feedback:[structured()]}),r=>G.checkpointStatus(r,definition),{dsa:[],sd:[]},300);
 assert.equal(result.reviewed,1);assert.equal(result.ready,true);
});
test('delivery completion allows progress while delayed retention remains a separate outcome',()=>{
 const done={...row(),feedback:[structured()]},goal={role:'swe',level:0},lookup=()=>done,classify=r=>G.checkpointStatus(r,definition);
 const immediate=T.stageEvidence(goal,data,lookup,classify,{dsa:[],sd:[]},300);
 assert.equal(immediate.ready,true);assert.equal(immediate.retainedReady,false);assert.equal(immediate.revisited,0);
 done.revisits=[{at:100+7*T.DAY,text:'Repeated the schedule under a new concurrency limit.'}];
 const early=T.stageEvidence(goal,data,lookup,classify,{dsa:[],sd:[]},100+7*T.DAY-1);
 assert.equal(early.ready,true);assert.equal(early.retainedReady,false);
 const delayed=T.stageEvidence(goal,data,lookup,classify,{dsa:[],sd:[]},100+7*T.DAY);
 assert.equal(delayed.ready,true);assert.equal(delayed.retainedReady,true);assert.equal(delayed.revisited,1);
});
console.log(JSON.stringify({suite:'formal-review-gate',groups}));
