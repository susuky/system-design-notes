'use strict';
const peerEvidence={version:2,reviewer:'Peer',comment:'Observed the complete submitted artifact.',evaluation:[{criterion:'Reproduce and explain the outcome',level:2,evidence:'The reviewer ran the command and compared outputs.'}],defense:{prompt:'Double the concurrency.',response:'Replay the schedules and measure contention.',observation:'The learner explained the invariant and revised the plan.'}};
const assert = require('node:assert/strict');
const E = require('../source/training-evidence.js');
const G = require('../source/growth-path.js');
const data = require('../source/growth-data.js');
const D = E.DAY;
let passed=0;
function check(name,fn){fn();passed++;console.log('PASS '+name);}
const event=(id,day,correct=true,assisted=false,skill='binary')=>({id,when:day*D,correct,assisted,skill});
check('immediate repetition never becomes delayed retention',()=>{
 const r=E.retention({history:[event('a',1),event('a',1.1)]},9*D);
 assert.equal(r.week.eligible,1);assert.equal(r.week.tested,0);assert.deepEqual(r.week.due,['a']);
});
check('seven and twenty-eight day checks use real elapsed time',()=>{
 const r=E.retention({history:[event('a',1),event('a',8),event('b',1),event('b',29)]},37*D);
 assert.equal(r.week.passed,2);assert.equal(r.month.passed,1);assert.deepEqual(r.month.due,['a']);
});
check('immediate retries cannot replace a failed spaced first answer',()=>{
 const r=E.retention({history:[event('a',1),event('a',8,false),event('a',8.001),event('b',1),event('b',8,true,true)]},10*D);
 assert.equal(r.week.passed,0);assert.equal(r.week.tested,2);assert.deepEqual(r.week.due,[]);
});
check('after another full interval, a new independent answer can recover retention',()=>{
 const r=E.retention({history:[event('a',1),event('a',8,false),event('a',8.001),event('a',16)]},17*D);
 assert.equal(r.week.passed,1);assert.equal(r.week.tested,1);
});
check('future attempts and hinted first answers do not create retention',()=>{
 const r=E.retention({history:[event('a',1,true,true),event('a',2,true,true),event('b',50)]},30*D);
 assert.equal(r.week.eligible,0);assert.equal(r.transferredSkills,0);
});
check('transfer requires independent success on different questions',()=>{
 const r=E.retention({history:[event('a',1),event('a',2),event('b',2,true,true),event('c',2)]},3*D);
 assert.equal(r.transferredSkills,1);
});
const run=(project,stage,implementation='learner',ok=true,day=1,extra={})=>({project,stage,implementation,passed:ok,generatedAt:new Date(day*D).toISOString(),checks:(E.requiredChecks[project]?.[stage || 'evaluation'] || ['correctness']).map(name=>({name,passed:ok})),...extra});
check('reference and starter reports leave independent evidence empty',()=>{
 assert.equal(E.reportStatus('autograd-engine',[run('autograd-engine','gradients','reference'),run('autograd-engine','training','starter')]).filter(r=>r.passed).length,0);
});
check('latest generated run wins even when older results are imported later',()=>{
 const reports=[run('autograd-engine','gradients','learner',false,2),run('autograd-engine','gradients','learner',true,1)];
 assert.equal(E.reportStatus('autograd-engine',reports)[0].passed,false);
});
check('a future-dated success cannot hide a current failing run',()=>{
 const reports=[run('autograd-engine','gradients','learner',true,90000),run('autograd-engine','gradients','learner',false,2)];
 assert.equal(E.reportStatus('autograd-engine',reports,undefined,3*D)[0].passed,false);
 assert.equal(E.reportStatus('autograd-engine',[reports[0]],undefined,3*D)[0].future,true);
});
check('CPU profiling cannot satisfy a GPU kernel checkpoint',()=>{
 const r=run('research-stack','profiling','learner',true,1,{metrics:{device_type:'cpu',custom_ms:1,native_ms:2}});
 assert.equal(E.reportStatus('research-stack',[r]).find(r=>r.stage==='kernel').passed,false);
});
check('real GPU measurements can show a slowdown and still be valid evidence',()=>{
 const r=run('research-stack','kernel','learner',true,1,{metrics:{device_type:'cuda',custom_ms:4,native_ms:2}});
 assert.equal(E.reportStatus('research-stack',[r]).find(r=>r.stage==='kernel').passed,true);
});
check('a partial mixed-task run does not satisfy the full mixed project',()=>{
 const r=run('mixed-systems',undefined,'learner',true,1,{checks:[{name:'budget_route',passed:true}]});
 assert.equal(E.reportStatus('mixed-systems',[r])[0].passed,false);
 r.checks=['budget_route','reservation_profit','admit_events','dynamic_connections'].map(name=>({name,passed:true}));
 assert.equal(E.reportStatus('mixed-systems',[r])[0].passed,true);
});
check('a load-only worker run cannot replace correctness and crash tests',()=>{
 const r=run('reliable-worker',undefined,'learner',true,1,{checks:[{name:'all jobs durable',passed:true},{name:'99% completion SLO',passed:true}]});
 assert.equal(E.reportStatus('reliable-worker',[r])[0].passed,false);
});
const reviewed={artifact:'runnable project and analysis',completedAt:D,feedback:[{artifact:'runnable project and analysis',submittedAt:D,at:2*D,...peerEvidence,verdict:'ready',reviewer:'peer'}],revisits:[{at:8*D,text:'new constraints and counterexample'}]};
check('all fifteen role and level paths produce concrete checkpoints',()=>{
 for(const role of ['swe','ml','research'])for(let level=0;level<5;level++){
  const e=E.stageEvidence({role,level},data,()=>null,G.checkpointStatus,{dsa:[],sd:[]});
  assert.ok(e.total>0,role+'/'+level);assert.equal(e.ready,false);
  assert.equal(new Set(e.units.map(u=>u.course+'/'+u.project+'/'+u.step)).size,e.total);
 }
});
check('a training-only stage asks for training evidence, not unrelated GPU work',()=>{
 const e=E.stageEvidence({role:'research',level:2},data,()=>reviewed,G.checkpointStatus,{dsa:[],sd:[run('research-stack','training')]},10*D);
 assert.deepEqual(e.tests.map(t=>t.stage),['training']);assert.equal(e.ready,true);assert.equal(e.revisited,e.total);
});
check('editing a reviewed artifact reopens the stage',()=>{
 const e=E.stageEvidence({role:'research',level:2},data,()=>({...reviewed,artifact:'revised decision'}),G.checkpointStatus,{dsa:[],sd:[run('research-stack','training')]},10*D);
 assert.equal(e.reviewed,0);assert.equal(e.ready,false);
});
check('the exported stage brief contains actual tasks and review criteria',()=>{
 const goal={role:'ml',level:2},e=E.stageEvidence(goal,data,()=>null,G.checkpointStatus,{dsa:[],sd:[]});
 const text=E.brief(goal,data,e);assert.match(text,/Senior/);assert.match(text,/research-stack/);assert.match(text,/GPU/);assert.match(text,/隔週重做/);
});

check('research primitives require all eight independently checked capabilities',()=>{
 const names=['source groups and leakage','BPE and UTF-8','LayerNorm values and gradients','causal attention and gradients','masked token mean','AdamW multi-step parity','uneven DDP weighting','cached decoder parity'];
 const report=run('research-stack','primitives','learner',true,1,{checks:names.map(name=>({name,passed:true}))});
 assert.equal(E.reportStatus('research-stack',[report]).find(r=>r.stage==='primitives').passed,true);
 for(const omitted of names){
  const partial={...report,checks:report.checks.filter(c=>c.name!==omitted)};
  const status=E.reportStatus('research-stack',[partial]).find(r=>r.stage==='primitives');
  assert.equal(status.passed,false,omitted);assert.ok(status.missing.includes(omitted));
 }
 const repeated={...report,checks:names.map(()=>({name:names[0],passed:true}))};
 assert.equal(E.reportStatus('research-stack',[repeated]).find(r=>r.stage==='primitives').passed,false);
});
check('parallel project requires topology as well as four executed distributed modes',()=>{
 const names=['tensor-parallel forward and backward','pipeline uneven microbatch gradients','expert forward backward and optimizer','uneven-token data-parallel gradients','topology communication memory and bubbles'];
 const report=run('parallel-training','distributed','learner',true,1,{checks:names.map(name=>({name,passed:true}))});
 assert.equal(E.reportStatus('parallel-training',[report])[0].passed,true);
 for(const omitted of names){
  const status=E.reportStatus('parallel-training',[{...report,checks:report.checks.filter(c=>c.name!==omitted)}])[0];
  assert.equal(status.passed,false,omitted);assert.ok(status.missing.includes(omitted));
 }
});
check('serving does not graduate after page allocation alone',()=>{
 const names=['logical pages and tenant isolation','ragged cache attention equals full causal model','continuous arrivals and output parity','EOS cancellation admission and block recovery','allocation failure preserves live request'];
 const full=run('inference-engine','serving','learner',true,1,{checks:names.map(name=>({name,passed:true}))});
 assert.equal(E.reportStatus('inference-engine',[full])[0].passed,true);
 assert.equal(E.reportStatus('inference-engine',[{...full,checks:full.checks.slice(0,1)}])[0].passed,false);
});
check('autograd training retains the held-out loss and accuracy gates',()=>{
 const names=['runner-owned nonlinear task and independent loss oracle','held-out loss decreased','held-out accuracy >= 0.80'];
 const full=run('autograd-engine','training','learner',true,1,{checks:names.map(name=>({name,passed:true}))});
 assert.equal(E.reportStatus('autograd-engine',[full]).find(r=>r.stage==='training').passed,true);
 const partial={...full,checks:full.checks.slice(0,1)};
 assert.equal(E.reportStatus('autograd-engine',[partial]).find(r=>r.stage==='training').passed,false);
});
check('every reported stage requires its own named checks and does not fill neighbouring stages',()=>{
 for(const [project,stages] of Object.entries(E.reportStages))for(const stage of stages){
  assert.ok(E.requiredChecks[project]?.[stage]?.length,project+'/'+stage);
  const metrics=stage==='kernel'?{device_type:'cuda',backend:'kernel_learner',custom_ms:2,native_ms:1}:{};
  const full=run(project,stage,'learner',true,1,{metrics});
  const statuses=E.reportStatus(project,[full]);
  assert.equal(statuses.find(r=>r.stage===stage).passed,true,project+'/'+stage);
  assert.ok(statuses.filter(r=>r.stage!==stage).every(r=>!r.passed),project+'/'+stage);
  const omitted={...full,checks:full.checks.slice(1)};
  assert.equal(E.reportStatus(project,[omitted]).find(r=>r.stage===stage).passed,false,project+'/'+stage);
 }
});
check('new CUDA reports must include every strided row and scale, including equal-logit vectors',()=>{
 const full=run('research-stack','kernel','learner',true,1,{metrics:{device_type:'cuda',backend:'kernel_learner',custom_ms:2,native_ms:1}});
 assert.equal(E.reportStatus('research-stack',[full]).find(r=>r.stage==='kernel').passed,true);
 for(const column of [1,31,129,1003])for(const scale of ['0.0','1.0','100.0']){
  const name='strided row '+column+', scale '+scale;
  const partial={...full,checks:full.checks.filter(c=>c.name!==name)};
  assert.equal(E.reportStatus('research-stack',[partial]).find(r=>r.stage==='kernel').passed,false,name);
 }
});
check('complete legacy CUDA exports still count and incomplete legacy exports do not',()=>{
 const legacy=run('research-stack','kernel','learner',true,1,{checks:[1,31,129,1003].map(n=>({name:'strided row '+n,passed:true})),metrics:{device:'NVIDIA CUDA device',backend:'kernel_cuda_learner',custom_ms:2,native_ms:1}});
 assert.equal(E.reportStatus('research-stack',[legacy]).find(r=>r.stage==='kernel').passed,true);
 assert.equal(E.reportStatus('research-stack',[{...legacy,checks:legacy.checks.slice(0,1)}]).find(r=>r.stage==='kernel').passed,false);
 assert.equal(E.reportStatus('research-stack',[{...legacy,implementation:'reference'}]).find(r=>r.stage==='kernel').passed,false);
});


check('stage brief names missing checks only for an attempted partial report',()=>{
 const goal={role:'research',level:1};
 const partial=run('research-stack','primitives','learner',true,1,{checks:[{name:'source groups and leakage',passed:true}]});
 const evidence=E.stageEvidence(goal,data,()=>null,G.checkpointStatus,{dsa:[],sd:[partial]},10*D);
 const text=E.brief(goal,data,evidence);
 assert.match(text,/缺少 7 項測試/);assert.match(text,/  - BPE and UTF-8/);assert.ok(!text.includes('  - source groups and leakage'));
 const unstarted=E.brief(goal,data,E.stageEvidence(goal,data,()=>null,G.checkpointStatus,{dsa:[],sd:[]},10*D));
 assert.ok(!unstarted.includes('缺少 '));
 const failed=run('research-stack','primitives','learner',false);
 const failedText=E.brief(goal,data,E.stageEvidence(goal,data,()=>null,G.checkpointStatus,{dsa:[],sd:[failed]},10*D));
 assert.match(failedText,/需修正/);assert.ok(!failedText.includes('缺少 '),'executed failing checks are not missing checks');
});

console.log(passed+' training evidence groups passed');
