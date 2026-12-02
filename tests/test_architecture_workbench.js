'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const a=require('../source/architecture-workbench.js'),core=require('../source/training-core.js'),bank=require('../source/practice-data.js');
let groups=0;const test=(name,fn)=>{fn();groups++;console.log('PASS '+name);};
const check=(r,id)=>r.checks.find(c=>c.id===id);
test('all twenty open reference architectures complete real event sequences',()=>{for(const id of Object.keys(a.specs)){const s=a.initial(id,true),r=a.analyze(s,id);assert.equal(r.passed,true,id+' '+JSON.stringify(r.checks.filter(c=>!c.pass)));assert.equal(r.run.frames.length,120);assert.equal(r.run.completed,r.run.offered);assert.equal(r.run.duplicates,0);assert.equal(r.run.lost,0);assert.ok(r.run.frames.some(f=>f.events.length));}});
test('starters fail with actionable feedback instead of free passes',()=>{for(const id of Object.keys(a.specs)){const r=a.analyze(a.initial(id),id);assert.equal(r.passed,false);assert.ok(r.checks.filter(c=>!c.pass).every(c=>c.fix.length>10));}});
test('network flow counts shared capacity once',()=>{const s=a.initial('redirect',true);s.events=[];s.nodes.find(n=>n.id==='api').capacity=100;s.nodes.find(n=>n.id==='api').replicas=1;s.nodes.find(n=>n.id==='api').domains=1;s.nodes.push({id:'db2',label:'DB2',type:'database',capacity:100,replicas:3,domains:3,latency:5});s.edges.push({from:'api',to:'db2'});assert.equal(a.throughput(s,'redirect'),100);});
test('alternative parallel route restores capacity after single route deletion',()=>{const s=a.initial('redirect',true);s.nodes.push({id:'api2',label:'API2',type:'api',capacity:6000,replicas:6,domains:2,latency:10});s.edges=s.edges.filter(e=>e.to!=='api');s.edges.push({from:'client',to:'api2'},{from:'api2',to:'database'});assert.equal(a.analyze(s,'redirect').passed,true);});
test('API bypass and disconnected routes are rejected',()=>{const s=a.initial('redirect',true);s.edges.push({from:'client',to:'database'});assert.equal(check(a.analyze(s,'redirect'),'required-api').pass,false);s.edges=[];assert.equal(check(a.analyze(s,'redirect'),'route').pass,false);assert.equal(a.throughput(s,'redirect'),0);});
test('partition removes one failure domain and enforces majority',()=>{const s=a.initial('redirect',true);const n=s.nodes.find(n=>n.type==='database');n.capacity=300;n.replicas=2;n.domains=2;assert.equal(a.capacityAt(n,[{type:'partition'}],{quorum:true}),0);n.replicas=3;n.domains=3;assert.equal(a.capacityAt(n,[{type:'partition'}],{quorum:true}),600);});
test('duplicate replay creates repeated side effects when deduplication is removed',()=>{const s=a.initial('orders',true);s.policies.idempotent=false;const r=a.analyze(s,'orders');assert.equal(r.run.duplicates,30);assert.equal(check(r,'duplicate').pass,false);});
test('disabled commit quorum exposes partition writes',()=>{const s=a.initial('orders',true);s.policies.quorum=false;const r=a.analyze(s,'orders');assert.ok(r.run.unsafeWrites>0);assert.equal(check(r,'partition').pass,false);});
test('consumer lag builds FIFO backlog and recovers using net capacity',()=>{const s=a.initial('orders',true);s.rps=100;s.events=[{type:'lag',time:0,duration:10,target:'worker'}];const n=s.nodes.find(n=>n.type==='worker');n.capacity=100;n.replicas=2;n.domains=2;const r=a.simulate(s,'orders');assert.equal(r.frames[9].backlog,600);assert.equal(r.frames[15].backlog,0);assert.equal(r.completed,r.offered);});
test('disconnected queue cannot magically buffer traffic',()=>{const s=a.initial('redirect',true);s.nodes.find(n=>n.id==='api').capacity=10;s.nodes.push({id:'q',label:'Q',type:'queue',capacity:100,replicas:3,domains:3,latency:10});const r=a.simulate(s,'redirect');assert.equal(r.peakBacklog,0);assert.ok(r.rejected>0);});
test('non-durable queue loses accepted backlog during failure',()=>{const s=a.initial('orders',true);s.rps=100;s.events=[{type:'lag',time:0,duration:10,target:'worker'},{type:'dependency',time:5,duration:1,target:'queue'}];const n=s.nodes.find(n=>n.type==='worker');n.capacity=100;n.replicas=2;n.domains=2;s.policies.durable=false;assert.ok(a.simulate(s,'orders').lost>0);});
test('contract JSON, tenant key, primary index and service time affect verdict',()=>{for(const mutate of [s=>s.contracts.api='{',s=>{const j=JSON.parse(s.contracts.api);j.requestFields=['operation_id'];s.contracts.api=JSON.stringify(j);},s=>{const j=JSON.parse(s.contracts.data);j.indexes=[];s.contracts.data=JSON.stringify(j);},s=>s.nodes.find(n=>n.id==='api').latency=600]){const s=a.initial('redirect',true);mutate(s);assert.equal(a.analyze(s,'redirect').passed,false);}});
test('invalid editable values produce visible errors',()=>{for(const mutate of [s=>s.rps=NaN,s=>s.nodes[0].replicas=1.5,s=>s.nodes[0].domains=10,s=>s.edges.push({from:'missing',to:'api'}),s=>s.events[0].time=-1]){const s=a.initial('redirect',true);mutate(s);assert.equal(a.analyze(s,'redirect').valid,false);}});
test('all current learning units have substantive retrievable questions',()=>{const lessons=[];for(const f of fs.readdirSync(path.join(__dirname,'../chapters'))){const content=fs.readFileSync(path.join(__dirname,'../chapters',f),'utf8');for(const match of content.matchAll(/<h3[^>]*id="([^"]+)"/g))lessons.push(match[1]);}assert.equal(lessons.length,122);for(const lesson of lessons)assert.ok(bank.questions.some(q=>q.lesson===lesson),lesson);assert.equal(new Set(bank.questions.map(q=>q.prompt)).size,bank.questions.length);for(const q of bank.questions){assert.equal(core.grade(q,q.answer).correct,true,q.id);assert.equal(core.grade(q,q.type==='choice'?(q.answer+1)%q.choices.length:q.answer+12345).correct,false,q.id);}});
test('new distributed-systems topics each have two independent variants',()=>{for(const id of ['c07-mvcc-isolation','c09-consensus-quorum','c09-vector-clocks','c09-saga-outbox-cdc','c04-schema-evolution','c03-multi-region','c16-rbac-abac','c18-nccl-topology'])assert.ok(bank.questions.filter(q=>q.lesson===id).length>=2,id);});
test('public GET redirects accept 302 without tenant or mutation keys',()=>{const s=a.initial('redirect',true);s.policies.idempotent=false;s.policies.authorization=false;s.policies.quorum=false;const r=a.analyze(s,'redirect');assert.equal(r.passed,true);assert.equal(r.run.unsafeWrites,0);assert.equal(r.run.duplicates,0);});
test('query scenarios do not turn partition reads into writes',()=>{for(const id of ['rag','llm','recommendation']){const s=a.initial(id,true);s.policies.quorum=false;s.policies.idempotent=false;const r=a.analyze(s,id);assert.equal(r.passed,true,id);assert.equal(r.run.unsafeWrites,0);assert.equal(r.run.duplicates,0);assert.ok(r.run.totalProcessed>r.run.completed);}});
test('retries use capacity and accumulate in a saturated durable queue',()=>{const s=a.initial('orders',true);s.rps=100;s.events=[{type:'duplicate',time:0,duration:10,target:''}];const n=s.nodes.find(n=>n.type==='worker');n.replicas=1;n.domains=1;n.capacity=100;s.policies.idempotent=false;const r=a.simulate(s,'orders');assert.equal(r.frames[9].backlog,100);assert.ok(r.frames[9].duplicates>0);assert.ok(r.frames[9].totalCompleted<1000);assert.equal(r.duplicates,100);assert.equal(r.totalProcessed,r.completed+100);});
test('a disconnected graph fails every required service gate',()=>{const s=a.initial('orders',true);s.edges=[];for(const c of a.analyze(s,'orders').checks.filter(c=>c.id.startsWith('required-')))assert.equal(c.pass,false,c.id);});
test('a worker failure cannot discard a healthy queue backlog',()=>{const s=a.initial('orders',true);s.rps=100;s.events=[{type:'lag',time:0,duration:10,target:'worker'},{type:'dependency',time:5,duration:1,target:'worker'}];const n=s.nodes.find(n=>n.type==='worker');n.capacity=100;n.replicas=2;n.domains=2;s.policies.durable=false;assert.equal(a.simulate(s,'orders').lost,0);});

test('six workloads use the stated units, normal rates and peak factors',()=>{
 const expected={redirect:[6000,2,'req/s'],orders:[60,3,'req/s'],rag:[20,2,'req/s'],llm:[10000000/86400,5,'req/s'],training:[1e12/(60*86400),1,'tokens/s'],recommendation:[1000,2.5,'req/s']};
 for(const [id,[base,peak,unit]] of Object.entries(expected)){const state=a.initial(id,true),r=a.analyze(state,id);assert.equal(state.rps,base,id);assert.equal(a.specs[id].unit,unit,id);assert.equal(r.rateUnit,unit);assert.equal(r.run.rateUnit,unit);assert.equal(state.quantityUnit,id==='training'?'tokens':'請求');assert.equal(Math.max(...r.run.frames.map(f=>f.incoming)),base*peak,id);assert.equal(check(r,'workload').pass,true,id);assert.equal(check(r,'failure-load').pass,true,id);}
 assert.equal(a.initial('orders',true).nodes.find(n=>n.type==='worker').capacity,20);
 assert.equal(a.initial('rag',true).nodes.find(n=>n.type==='search').capacity,30);
 assert.equal(a.initial('recommendation',true).nodes.find(n=>n.type==='model').capacity,200);
});
test('lowering offered load cannot pass the original scenario',()=>{for(const id of Object.keys(a.specs)){const state=a.initial(id,true);state.rps=Math.max(1,state.rps/10);const r=a.analyze(state,id);assert.equal(r.passed,false,id);assert.equal(check(r,'workload').pass,false,id);}});
test('legacy 1800 req/s redirect design fails the 6000 and 12000 workload',()=>{
 const state=a.initial('redirect',true);for(const n of state.nodes){n.capacity=n.type==='client'?5000:300;n.replicas=n.type==='client'?1:6;n.domains=n.type==='client'?1:3;}
 const r=a.analyze(state,'redirect');assert.equal(r.capacity,1800);assert.equal(r.passed,false);assert.equal(check(r,'throughput').pass,false);assert.ok(r.run.rejected>0);
 state.rps=120;const low=a.analyze(state,'redirect');assert.equal(check(low,'workload').pass,false);assert.equal(low.passed,false);
});
test('orders require the full one-minute peak and failure tests retain peak load',()=>{
 const orders=a.initial('orders',true);for(const e of orders.events)if(e.type==='peak')e.duration=10;assert.equal(check(a.analyze(orders,'orders'),'workload').pass,false);
 for(const id of ['redirect','rag','llm','recommendation']){const state=a.initial(id,true);state.events=state.events.filter(e=>e.type!=='partition'&&!(e.type==='peak'&&e.time===80));assert.equal(check(a.analyze(state,id),'failure-load').pass,false,id);}
});
test('training throughput derives from the 70B compute budget in tokens per second',()=>{
 const state=a.initial('training',true),gpu=state.nodes.find(n=>n.type==='worker');
 assert.equal(gpu.capacity,300e12*.45/(6*70e9));assert.equal(gpu.replicas,1024);
 assert.equal(a.capacityAt(gpu,[{type:'lag'}],state.policies,'training'),gpu.capacity*1024*.75);
 assert.equal(a.capacityAt(gpu,[{type:'region'}],state.policies,'training'),gpu.capacity*896);
 assert.equal(a.throughput(state,'training'),gpu.capacity*1024);
 state.edges=state.edges.filter(e=>e.to!=='worker');state.edges.push({from:'database',to:'worker'});assert.equal(a.throughput(state,'training'),0,'metadata control branch does not carry token workload');
});
test('RAG synchronous ACL dependency limits capacity and prevents responses while unavailable',()=>{
 const state=a.initial('rag',true),db=state.nodes.find(n=>n.id==='database');
 db.replicas=1;db.domains=1;
 const outage=state.events.find(e=>e.type==='dependency');outage.target='database';
 const run=a.analyze(state,'rag');
 assert.equal(run.run.frames[outage.time].capacity,0);
 assert.equal(run.run.frames[outage.time].completed,0);
 assert.ok(run.run.rejected>0);
 assert.equal(run.passed,false);
 const healthy=a.initial('rag',true);
 healthy.nodes.find(n=>n.id==='database').capacity=5;
 assert.equal(a.throughput(healthy,'rag'),15);
 healthy.edges=healthy.edges.filter(e=>e.to!=='database');
 assert.equal(a.throughput(healthy,'rag'),0);
});
test('RAG authorization latency counts before retrieval and generation',()=>{
 const state=a.initial('rag',true),db=state.nodes.find(n=>n.type==='database');
 assert.equal(check(a.analyze(state,'rag'),'service-time').pass,true);
 db.latency=1000;
 const result=a.analyze(state,'rag');
 assert.equal(result.passed,false);assert.equal(check(result,'service-time').pass,false);
 assert.ok(check(result,'service-time').detail.includes('1030'));
 state.edges=state.edges.filter(e=>e.to!==db.id);
 assert.equal(check(a.analyze(state,'rag'),'storage').pass,false);
 assert.equal(check(a.analyze(state,'rag'),'service-time').pass,false);
});
test('an unavailable durable queue cannot accept new work',()=>{
 const state=a.initial('orders',true),queue=state.nodes.find(n=>n.type==='queue');
 queue.replicas=1;queue.domains=1;
 state.events=[{type:'dependency',time:45,duration:5,target:'queue'}];
 const run=a.simulate(state,'orders');
 for(const f of run.frames.slice(45,50)){assert.equal(f.admissionCapacity,0);assert.equal(f.accepted,0);assert.equal(f.completed,0);}
 assert.equal(run.rejected,60*5);assert.equal(run.lost,0);
 assert.equal(run.completed+run.rejected+run.remaining,run.offered);
});
test('healthy persistence accepts backlog during worker outage and drains after recovery',()=>{
 const state=a.initial('orders',true),worker=state.nodes.find(n=>n.type==='worker');
 worker.replicas=1;worker.domains=1;worker.capacity=200;
 state.events=[{type:'dependency',time:0,duration:5,target:'worker'}];
 const run=a.simulate(state,'orders');
 assert.equal(run.frames[4].backlog,300);assert.equal(run.frames[4].accepted,60);
 assert.ok(run.frames[4].admissionCapacity>0);assert.equal(run.frames[4].capacity,0);
 assert.equal(run.frames[7].backlog,0);assert.equal(run.completed,run.offered);
});
test('API outage blocks new admission while accepted queue work continues',()=>{
 const state=a.initial('orders',true),worker=state.nodes.find(n=>n.type==='worker'),api=state.nodes.find(n=>n.type==='api');
 state.rps=100;worker.replicas=2;worker.domains=2;worker.capacity=100;
 api.replicas=1;api.domains=1;
 state.events=[{type:'lag',time:0,duration:10,target:'worker'},{type:'dependency',time:10,duration:5,target:'api'}];
 const run=a.simulate(state,'orders');
 assert.equal(run.frames[9].backlog,600);
 assert.equal(run.frames[10].admissionCapacity,0);assert.equal(run.frames[10].accepted,0);
 assert.equal(run.frames[10].completed,200);assert.equal(run.frames[10].backlog,400);
 assert.equal(run.frames[12].backlog,0);assert.equal(run.rejected,500);
 assert.equal(run.completed+run.rejected+run.remaining,run.offered);
});
test('search authorization is a live dependency and workload units follow the case',()=>{
 const state=a.initial('search',true);state.nodes.find(n=>n.type==='database').latency=1000;
 assert.equal(check(a.analyze(state,'search'),'service-time').pass,false);
 const db=state.nodes.find(n=>n.type==='database');db.latency=10;db.replicas=1;db.domains=1;
 state.events=[{time:0,duration:5,type:'dependency',target:'database'}];
 const run=a.simulate(state,'search');assert.equal(run.frames[0].completed,0);assert.ok(run.rejected>0);
 assert.equal(a.specs.video.rps,5000);assert.equal(a.specs.video.unit,'segments/s');
 assert.equal(a.specs.observability.rps,1000*200*5/15);assert.equal(a.specs.observability.unit,'samples/s');
 assert.equal(a.specs['rate-limit'].writes,true);
});
console.log(JSON.stringify({groups,scenarios:Object.keys(a.specs).length,questions:bank.questions.length,units:122}));
