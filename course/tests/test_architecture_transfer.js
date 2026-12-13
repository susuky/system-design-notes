'use strict';
const assert=require('node:assert/strict');
const workbench=require('../source/architecture-workbench.js');
const studio=require('../source/design-studio.js');
let groups=0;
const test=(name,fn)=>{fn();groups++;console.log('PASS '+name);};
const ref=id=>workbench.initial(id,true);
test('all workloads have twelve reproducible changes and valid simulations',()=>{
 for(const id of Object.keys(workbench.specs)){
  const ids=new Set();
  for(let round=0;round<12;round++){
   const scenario=workbench.challengeFor(id,round);
   ids.add(scenario.id);assert.deepEqual(scenario,workbench.challengeFor(id,round));
   const result=workbench.assessChallenge(ref(id),id,round);
   assert.equal(result.valid,true,id+'/'+round+': '+result.error);
   assert.equal(result.baseline.passed,true,id+'/'+round);
   assert.equal(result.run.frames.length,120);
   assert.ok(Number.isFinite(result.score));
   assert.equal(result.assessment,'transfer');
  }
  assert.equal(ids.size,12);
 }
});
test('growth exposes an actual capacity failure and accepts an independently changed topology',()=>{
 const state=ref('redirect'),before=JSON.stringify(state),failed=workbench.assessChallenge(state,'redirect',0);
 assert.equal(JSON.stringify(state),before,'assessment must preserve the editable draft');
 assert.equal(failed.baseline.passed,true);assert.equal(failed.passed,false);
 assert.equal(failed.changed.offered,failed.baseline.offered*1.25);
 assert.ok(failed.newFailures.includes('throughput'));assert.ok(failed.firstFailure);
 assert.ok(failed.firstFailure.capacity<failed.firstFailure.incoming);
 state.nodes.find(n=>n.type==='database').replicas=24;
 const repaired=workbench.assessChallenge(state,'redirect',0);
 assert.equal(repaired.passed,true);assert.equal(repaired.firstFailure,null);
});
test('measured capacity reduction targets the result service and can be repaired',()=>{
 const state=ref('redirect'),failed=workbench.assessChallenge(state,'redirect',1);
 assert.equal(failed.variant.capacityFactor,.9);assert.equal(failed.passed,false);
 assert.equal(failed.changed.offered,failed.baseline.offered);
 state.nodes.find(n=>n.type==='database').replicas=20;
 assert.equal(workbench.assessChallenge(state,'redirect',1).passed,true);
});
test('region recovery uses published duration and sustained peak while keeping the original event list',()=>{
 const state=ref('redirect'),before=JSON.stringify(state.events),r=workbench.assessChallenge(state,'redirect',11);
 const region=r.run.frames.filter(f=>f.events.includes(workbench.faults.region));
 assert.equal(region.length,50);assert.equal(region[0].time,60);assert.equal(region[49].time,109);
 assert.ok(region.every(f=>f.incoming===12000));
 assert.equal(JSON.stringify(state.events),before);
});
test('editing custom load or deleting faults cannot weaken the transfer challenge',()=>{
 const state=ref('redirect');
 state.rps=1;state.events=[];
 const r=workbench.assessChallenge(state,'redirect',0);
 assert.equal(r.baseline.offered,workbench.assessChallenge(ref('redirect'),'redirect',0).baseline.offered);
 assert.equal(r.passed,false);assert.ok(r.run.frames.some(f=>f.events.includes(workbench.faults.region)));
});
test('unavailable accepted work and duplicate effects remain failure gates in variants',()=>{
 const state=ref('orders');state.policies.idempotent=false;
 const r=workbench.assessChallenge(state,'orders',2);
 assert.equal(r.passed,false);assert.ok(r.changed.duplicates>0);
 assert.ok(r.changed.failures.some(f=>f.id==='duplicate'));
});
test('invalid drafts return actionable feedback without fabricated attempt scores',()=>{
 const state=ref('rag');state.nodes[0].replicas=1.5;
 const r=workbench.assessChallenge(state,'rag',1);
 assert.equal(r.valid,false);assert.ok(r.error.includes('整數'));assert.equal(r.score,0);
});
test('progress separates assisted work and independent passing variants',()=>{
 const state=ref('redirect');state.challengeHistory=[
  {variant:workbench.challengeFor('redirect',0),changed:{passed:true},assisted:true,at:100},
  {variant:workbench.challengeFor('redirect',1),changed:{passed:true},assisted:false,at:200},
  {variant:workbench.challengeFor('redirect',2),changed:{passed:false},assisted:false,at:300}
 ];
 assert.deepEqual({...workbench.challengeProgress(state),attempts:undefined},{total:12,attempted:3,passed:2,independent:1,withRationale:0,latest:300,attempts:undefined});
});
test('review export includes requirements, actual counterexample, authored decisions and reproducible design',()=>{
 const state=ref('redirect'),r=workbench.assessChallenge(state,'redirect',0);
 state.challenge={round:0,answers:{decision:'先增加 DB 讀取副本，比較每次查詢少一輪讀取。',evidence:'觀察 15,000 req/s，拒絕率大於 1% 就回退。'},result:{...r,assisted:true}};
 const md=workbench.exportChallenge(state,'redirect');
 assert.ok(md.includes('流量')||md.includes('工作量'));assert.ok(md.includes('第一個反例'));assert.ok(md.includes('曾看參考架構'));
 assert.ok(md.includes(state.challenge.answers.decision));assert.ok(md.includes('"scenario": "redirect"'));assert.ok(md.includes('"demandFactor": 1.25'));
 const portfolio=studio.portfolio({drafts:{redirect:{architecture:state}}});
 assert.equal(portfolio[0].architecture.challenge.round,0);
 portfolio[0].architecture.nodes[0].capacity=7;assert.notEqual(state.nodes[0].capacity,7);
});
test('RAG cost shows the actual over-budget amount and describes retrieval amortization',()=>{
 const r=studio.evaluate('rag',studio.defaults('rag')),budget=r.checks.find(c=>c.id==='budget');
 assert.equal(budget.pass,false);assert.equal(budget.actual,'$8.0046');
 assert.ok(r.metrics.find(m=>m.label==='每千題成本').value>8);
 const s=studio.scenarios.find(s=>s.id==='rag');
 assert.ok(s.assumptions.includes('$120'));assert.ok(s.assumptions.includes('30 天'));
 assert.equal(studio.evaluate('rag',s.reference).checks.find(c=>c.id==='budget').pass,true);
});
console.log(JSON.stringify({suite:'architecture-transfer',groups,scenarios:Object.keys(workbench.specs).length,variants:Object.keys(workbench.specs).length*12}));
