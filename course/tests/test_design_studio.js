'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const studio=require('../source/design-studio.js');
const practice=require('../source/practice-data.js');
let checks=0;
function test(name,fn){fn();checks++;console.log('PASS '+name);}
function near(a,b,eps=1e-8){assert.ok(Math.abs(a-b)<=eps,a+' != '+b);}
function get(r,id){return r.checks.find(x=>x.id===id);}
test('twenty distinct scenarios and all three stages have a feasible reference',()=>{
  assert.equal(studio.scenarios.length,20);
  for(const s of studio.scenarios)for(const stage of studio.stages){
    const r=studio.evaluate(s.id,s.reference,stage.id);
    assert.equal(r.valid,true,s.id+' '+stage.id+' '+r.error);
    assert.equal(r.passed,true,s.id+' '+stage.id+' '+JSON.stringify(r.checks.filter(c=>!c.pass)));
    assert.equal(r.score,1);assert.ok(r.metrics.every(m=>Number.isFinite(m.value)));
  }
});
test('starters expose meaningful engineering failures',()=>{
  for(const s of studio.scenarios){const r=studio.evaluate(s.id,studio.defaults(s.id),'failure');assert.equal(r.valid,true,s.id);assert.equal(r.passed,false,s.id);assert.ok(r.checks.some(c=>!c.pass&&c.fix&&c.lesson));}
});
test('every field rejects missing, nonfinite, out of range and invalid step',()=>{
  for(const s of studio.scenarios)for(const f of s.fields){
    for(const invalid of ['',null,undefined,'NaN',Infinity,-Infinity]){
      const r=studio.evaluate(s.id,{...s.reference,[f.key]:invalid});assert.equal(r.valid,false,s.id+'/'+f.key+'/'+invalid);assert.equal(r.score,0);assert.equal(r.field,f.key);
    }
    if(f.options)assert.equal(studio.evaluate(s.id,{...s.reference,[f.key]:9999}).valid,false);
    else {assert.equal(studio.evaluate(s.id,{...s.reference,[f.key]:f.max+f.step}).valid,false);assert.equal(studio.evaluate(s.id,{...s.reference,[f.key]:f.min+f.step/2}).valid,false);}
  }
  assert.equal(studio.evaluate('llm',studio.defaults('llm'),'unknown').valid,false);
});
test('all valid input boundaries produce finite scores and no NaN metrics',()=>{
  for(const s of studio.scenarios)for(const f of s.fields)for(const value of f.options?f.options.map(o=>o.value):[f.min,f.max]){
    for(const stage of studio.stages){const r=studio.evaluate(s.id,{...s.reference,[f.key]:value},stage.id);assert.equal(r.valid,true);assert.ok(Number.isFinite(r.score)&&r.score>=0&&r.score<=1);assert.ok(r.metrics.every(m=>!Number.isNaN(m.value)));}
  }
});
test('alternative compliant designs are accepted',()=>{
  const alternatives={
    redirect:{...studio.scenarios.find(s=>s.id==='redirect').reference,db:4,hit:90},
    orders:{...studio.scenarios.find(s=>s.id==='orders').reference,workers:8,partitions:8},
    rag:{...studio.scenarios.find(s=>s.id==='rag').reference,replicas:4,k:32,chunk:300,context:4096},
    llm:{...studio.scenarios.find(s=>s.id==='llm').reference,replicas:63},
    training:{...studio.scenarios.find(s=>s.id==='training').reference,mfu:40},
    recommendation:{...studio.scenarios.find(s=>s.id==='recommendation').reference,parallel:16}
  };
  for(const [id,values]of Object.entries(alternatives))for(const stage of studio.stages){const r=studio.evaluate(id,values,stage.id);assert.equal(r.passed,true,id+' '+stage.id+' '+JSON.stringify(r.checks.filter(c=>!c.pass)));}
});
test('short URL revocation checks deadline and worst AZ capacity',()=>{
  const v=studio.scenarios.find(s=>s.id==='redirect').reference;
  assert.equal(get(studio.evaluate('redirect',{...v,invalidate:0,ttl:5},'failure'),'revocation').pass,true);
  assert.equal(get(studio.evaluate('redirect',{...v,invalidate:0,ttl:6},'failure'),'revocation').pass,false);
  assert.equal(get(studio.evaluate('redirect',{...v,db:1},'failure'),'db').pass,false);
  near(studio.evaluate('redirect',v,'failure').metrics.find(m=>m.label==='DB 讀取').value,600);
});
test('queue drain uses net service capacity and accepts exact 120-second boundary',()=>{
  const v={...studio.scenarios.find(s=>s.id==='orders').reference,workers:8,partitions:8};
  const r=studio.evaluate('orders',v,'failure');near(r.metrics.find(m=>m.label==='回復時間').value,120);assert.equal(get(r,'drain').pass,true);
  const slow=studio.evaluate('orders',{...v,workers:6},'failure');near(slow.metrics.find(m=>m.label==='回復時間').value,300);assert.equal(get(slow,'drain').pass,false);
  assert.equal(get(studio.evaluate('orders',{...v,dedup:0}),'dedup').pass,false);
});
test('RAG recall, context selection, ACL and deletion are separate acceptance gates',()=>{
  const v=studio.scenarios.find(s=>s.id==='rag').reference;
  assert.equal(get(studio.evaluate('rag',{...v,k:14}),'evidence').pass,false);
  assert.equal(get(studio.evaluate('rag',{...v,context:1024}),'evidence').pass,false);
  assert.equal(get(studio.evaluate('rag',{...v,acl:1}),'acl').pass,false);
  assert.equal(get(studio.evaluate('rag',{...v,lag:31}),'fresh').pass,false);
  assert.equal(get(studio.evaluate('rag',{...v,rerank:0}),'evidence').pass,false);
});
test('LLM peak capacity uses discrete AZ loss, separately checks KV and output promise',()=>{
  const v=studio.scenarios.find(s=>s.id==='llm').reference;
  const p=studio.evaluate('llm',{...v,replicas:63},'failure');
  assert.equal(p.metrics.find(m=>m.label==='存活 replicas').value,42);assert.equal(get(p,'decode').pass,true);
  assert.equal(get(studio.evaluate('llm',{...v,replicas:62},'failure'),'decode').pass,false);
  assert.equal(get(studio.evaluate('llm',{...v,context:32768},'failure'),'kv').pass,false);
  assert.equal(get(studio.evaluate('llm',{...v,output:250}),'contract').pass,false);
  const uncached=studio.evaluate('llm',{...v,prefix:0},'peak'),cached=studio.evaluate('llm',{...v,prefix:60},'peak');
  near(uncached.metrics.find(m=>m.label==='Decode 利用率').value,cached.metrics.find(m=>m.label==='Decode 利用率').value);
  assert.ok(uncached.metrics.find(m=>m.label==='Prefill 利用率').value>cached.metrics.find(m=>m.label==='Prefill 利用率').value);
});
test('distributed training includes memory, topology and lost progress',()=>{
  const v=studio.scenarios.find(s=>s.id==='training').reference,r=studio.evaluate('training',v);
  near(r.metrics.find(m=>m.label==='每 GPU 記憶體').value,67);
  assert.equal(get(studio.evaluate('training',{...v,shards:16}),'memory').pass,false);
  assert.equal(get(studio.evaluate('training',{...v,gpus:1056},'failure'),'layout').pass,false);
  const fault=studio.evaluate('training',v,'failure');
  assert.ok(fault.metrics.find(m=>m.label==='預估完成時間').value>r.metrics.find(m=>m.label==='預估完成時間').value);
  assert.equal(get(studio.evaluate('training',{...v,interval:10,bandwidth:1}),'overhead').pass,false);
});
test('recommendation failure isolation and rank waves affect the calculated outcome',()=>{
  const v=studio.scenarios.find(s=>s.id==='recommendation').reference;
  assert.equal(get(studio.evaluate('recommendation',{...v,fallback:0},'failure'),'latency').pass,false);
  assert.equal(get(studio.evaluate('recommendation',{...v,candidates:900}),'candidates').pass,false);
  assert.equal(get(studio.evaluate('recommendation',{...v,freshness:150}),'freshness').pass,false);
  near(studio.evaluate('recommendation',v).metrics.find(m=>m.label==='精排本身耗時').value,6.4);
});
test('question coverage and all links point to actual lessons',()=>{
  assert.ok(practice.questions.length>=134);assert.equal(new Set(practice.questions.map(q=>q.chapter)).size,24);
  assert.equal(new Set(practice.questions.map(q=>q.id)).size,practice.questions.length);
  const html=fs.readdirSync(path.join(__dirname,'../chapters')).filter(f=>f.endsWith('.html')).map(f=>fs.readFileSync(path.join(__dirname,'../chapters',f),'utf8')).join('');
  const exists=id=>html.includes('id="'+id+'"');
  for(const q of practice.questions){assert.ok(exists(q.lesson),q.lesson);assert.ok(q.prompt&&q.explanation&&q.hint);if(q.type==='choice'){assert.ok(q.answer>=0&&q.answer<q.choices.length);assert.ok(q.choices.every(x=>x.text&&x.feedback));}else assert.ok(Number.isFinite(q.answer));}
  for(const s of studio.scenarios){assert.ok(exists(s.lesson));for(const r of Object.values(studio.allStages(s.id,s.reference)))for(const c of r.checks)assert.ok(exists(c.lesson),c.lesson);}
});
test('export contains test state, actual constraints and the learner rationale',()=>{
  const s=studio.scenarios.find(s=>s.id==='llm');
  const md=studio.exportMarkdown('llm',s.reference,studio.allStages('llm',s.reference),'保留 AZ 故障餘裕，下一步驗證混合 context。');
  assert.ok(md.includes('正常流量 | 通過'));assert.ok(md.includes('尖峰中故障 | 通過'));assert.ok(md.includes('保留 AZ 故障餘裕'));assert.ok(md.includes('Decode 餘裕'));assert.ok(md.includes('#c24-capstone-requirements'));
  assert.ok(studio.exportMarkdown('llm',s.reference,{},'').includes('尚未測試'));
});
test('unmounted snapshot reads valid saved state without sharing references',()=>{
  const original=globalThis.localStorage;
  try{
    const stored={selected:'rag',drafts:{rag:{values:studio.defaults('rag'),notes:'尚未開啟工作室的草稿'}}};
    globalThis.localStorage={getItem:key=>key===studio.storageKey?JSON.stringify(stored):null};
    const first=studio.snapshot();assert.equal(first.drafts.rag.notes,stored.drafts.rag.notes);
    first.drafts.rag.notes='changed';assert.equal(studio.snapshot().drafts.rag.notes,stored.drafts.rag.notes);
    globalThis.localStorage={getItem:()=>'{broken'};
    assert.deepEqual(studio.snapshot(),{selected:'redirect',drafts:{}});
    globalThis.localStorage={getItem:()=>{throw Error('blocked');}};
    assert.deepEqual(studio.snapshot(),{selected:'redirect',drafts:{}});
  }finally{if(original===undefined)delete globalThis.localStorage;else globalThis.localStorage=original;}
});
test('twenty cases cover every chapter through meaningful related prerequisites',()=>{
 const related=new Set(studio.scenarios.flatMap(s=>s.relatedChapters));
 for(let i=1;i<=24;i++)assert.ok(related.has('chapter-'+String(i).padStart(2,'0')),i);
 for(const s of studio.scenarios.filter(s=>!['redirect','orders','rag','llm','training','recommendation'].includes(s.id))){
  assert.ok(s.sources.length&&s.sources.every(r=>r.url.startsWith('https://')));
  assert.ok(s.notes.length>=3);assert.ok(s.fields.length>=5);
 }
});
test('each added product case rejects its characteristic architectural mistake',()=>{
 const mistakes=[
  ['chat',{sequence:0},'sequence'],['chat',{ack:0},'ack'],['chat',{gateways:4},'connections'],
  ['feed',{fanout:0},'capacity'],['feed',{cursor:0},'cursor'],['feed',{ttl:11},'deletion'],
  ['collab',{merge:0},'merge'],['collab',{snapshot:100000},'recovery'],['collab',{persist:0},'persist'],
  ['search',{shards:1},'latency'],['search',{refresh:11},'freshness'],['search',{version:0},'version'],
  ['pipeline',{atomic:0},'atomic'],['pipeline',{lateness:110},'late'],['pipeline',{retention:1},'retention'],
  ['video',{hit:90},'origin'],['video',{segment:4},'latency'],['video',{bitrate:3},'quality'],
  ['filesync',{resume:0},'retry'],['filesync',{version:0},'version'],['filesync',{publish:0},'publish'],
  ['rate-limit',{scope:0},'rate'],['rate-limit',{failure:0},'failure'],['rate-limit',{burst:210},'burst'],
  ['ticketing',{transaction:0},'transaction'],['ticketing',{fence:0},'fence'],['ticketing',{hold:210},'hold'],
  ['payments',{atomic:0},'ledger'],['payments',{key:0},'idempotency'],['payments',{outbox:0},'outbox'],
  ['webhooks',{timeout:20},'drain'],['webhooks',{dedup:0},'dedup'],['webhooks',{isolate:0},'isolation'],
  ['observability',{labels:100},'ram'],['observability',{scrape:60},'detect'],['observability',{days:6},'retention'],
  ['scheduler',{lease:120},'lease'],['scheduler',{fencing:0},'fencing'],['scheduler',{idempotent:0},'idempotent'],
  ['geo',{neighbors:0},'coverage'],['geo',{update:11},'freshness'],['geo',{copies:1},'hotspot']
 ];
 for(const [id,changes,gate]of mistakes){const v=studio.scenarios.find(s=>s.id===id).reference,r=studio.evaluate(id,{...v,...changes},'failure');assert.equal(r.valid,true,id);assert.equal(get(r,gate).pass,false,id+' '+gate);assert.equal(r.passed,false,id);}
});
test('new scenarios use distinguishable units and quantitative effects',()=>{
 const ref=id=>studio.scenarios.find(s=>s.id===id).reference,metric=(r,label)=>r.metrics.find(m=>m.label===label).value;
 near(metric(studio.evaluate('feed',ref('feed'),'peak'),'收件匣寫入'),120000);
 near(metric(studio.evaluate('feed',{...ref('feed'),fanout:0},'peak'),'收件匣寫入'),1120000);
 near(metric(studio.evaluate('pipeline',ref('pipeline'),'failure'),'追平時間'),1800000/38000);
 near(metric(studio.evaluate('video',ref('video'),'peak'),'總 egress'),200);
 near(metric(studio.evaluate('filesync',ref('filesync'),'peak'),'上傳流量'),12000);
 near(metric(studio.evaluate('observability',ref('observability'),'peak'),'時序數'),2000000);
 near(metric(studio.evaluate('geo',ref('geo'),'peak'),'位置最長位移'),150);
});
test('structured reasoning is saved in the portfolio and exported without invented grading',()=>{
 const id='chat',values=studio.scenarios.find(s=>s.id===id).reference,reasoning={requirements:'20 萬連線',estimate:'200000 / 25000 = 8 台存活',decisions:'房間序號',failure:'ACK 遺失沿用 ID 重送',validation:'停掉一個 AZ 並補收'};
 const results=studio.allStages(id,values),state={drafts:{chat:{values,results,notes:reasoning.decisions,reasoning,assisted:false,updatedAt:123}}};
 const entry=studio.portfolio(state)[0];assert.deepEqual(entry.reasoning,reasoning);assert.equal(entry.updatedAt,123);
 entry.reasoning.requirements='changed';assert.equal(state.drafts.chat.reasoning.requirements,'20 萬連線');
 const review=studio.critique(id,values,results,reasoning);assert.equal(review.failed.length,0);assert.equal(review.missing.length,0);assert.equal(review.tested,3);assert.equal('score'in review,false);
 const missing=studio.critique(id,values,{},{});assert.equal(missing.missing.length,5);assert.equal(missing.tested,0);
 const markdown=studio.exportMarkdown(id,values,results,reasoning.decisions,reasoning);assert.ok(markdown.includes(reasoning.failure));assert.ok(markdown.includes('https://kafka.apache.org/design/'));
});
test('architecture display normalizes form and imported numeric strings',()=>{
 for(const scenario of studio.scenarios)for(const values of [studio.defaults(scenario.id),scenario.reference]){
  const text=Object.fromEntries(Object.entries(values).map(([k,v])=>[k,String(v)]));
  assert.deepEqual(studio.architecture(scenario.id,text),scenario.architecture(values),scenario.id);
 }
 assert.ok(studio.architecture('chat',{...studio.defaults('chat'),ack:'0',resume:'0'}).includes('記憶體 ACK'));
 assert.ok(studio.architecture('rag',{...studio.defaults('rag'),acl:'2'}).includes('目前 ACL 過濾'));
});
console.log(JSON.stringify({suite:'design-studio',groups:checks,scenarios:studio.scenarios.length,stages:studio.scenarios.length*studio.stages.length,questions:practice.questions.length,numeric:practice.questions.filter(q=>q.type==='number').length,choices:practice.questions.filter(q=>q.type==='choice').length}));
